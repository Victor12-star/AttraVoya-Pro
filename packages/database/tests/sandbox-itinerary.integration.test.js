import { randomUUID } from 'node:crypto';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { expect, it } from 'vitest';

import { createSandboxItinerary } from '../../../apps/server/src/modules/trips/sandbox-itinerary.js';

const databaseJob = process.env.GITHUB_ACTIONS === 'true' && process.env.GITHUB_JOB === 'database';
it.runIf(databaseJob)(
  'persists and manages isolated itinerary estimates in disposable PostgreSQL',
  async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('Missing CI database');
    const url = new URL(connectionString);
    if (url.hostname !== '127.0.0.1' || url.pathname !== '/attravoya_ci') {
      throw new Error('Disposable database required');
    }
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
    const id = randomUUID();
    const identity = { userId: id, sessionId: randomUUID() };
    const now = () => Date.parse('2030-01-01T10:00:00Z');
    const recheck = async () => {};
    try {
      await db.country.create({ data: { id, iso2: 'XZ', iso3: 'XZZ', name: id } });
      await db.city.create({
        data: {
          id,
          countryId: id,
          name: id,
          normalizedName: id,
          slug: id,
          latitude: '51.5',
          longitude: '-0.1',
        },
      });
      await db.destination.create({ data: { id, cityId: id, slug: id } });
      await db.user.create({
        data: { id, email: `${id}@example.invalid`, passwordHash: 'test-only' },
      });
      await db.currency.create({ data: { id, code: 'XZZ', name: 'Test currency' } });
      await db.trip.create({
        data: {
          id,
          userId: id,
          destinationId: id,
          title: 'Test itinerary',
          budgetCurrencyId: id,
          startDate: new Date('2030-02-01'),
          endDate: new Date('2030-02-05'),
        },
      });
      const service = createSandboxItinerary(db, now);
      const entry = {
        tripId: id,
        expiresAt: now() + 60000,
        party: { adults: 1, childAges: [] },
        review: {
          currency: 'XZZ',
          totalAmount: '153.95',
          slices: [
            {
              segments: [
                {
                  origin: 'ARN',
                  destination: 'LHR',
                  departingAt: '2030-02-01T10:00:00',
                  arrivingAt: '2030-02-01T12:00:00',
                },
              ],
            },
          ],
        },
      };
      const reference = service.flight(identity, entry, null);
      const stayReference = service.stay(
        identity,
        { ...entry, propertyName: 'Test stay', roomName: 'Twin' },
        {
          rateExpiresAt: new Date(entry.expiresAt).toISOString(),
          currency: 'XZZ',
          checkIn: '2030-02-01',
          checkOut: '2030-02-05',
          totalAmount: '850.00',
        },
      );
      await service.save(identity, { reference, stayReference }, recheck);
      const fresh = createSandboxItinerary(db, now);
      const list = { tripId: id, action: 'list' };
      const { items } = await fresh.manage(identity, list, recheck);
      expect(items).toHaveLength(2);
      await expect(fresh.manage({ ...identity, userId: 'other' }, list, recheck)).rejects.toThrow();
      const flight = items.find((item) => item.category === 'FLIGHT');
      expect(flight.amount).toBe('153.95');
      const edit = {
        tripId: id,
        itemId: flight.id,
        version: flight.version,
        action: 'note',
        note: 'Arrive early',
      };
      const updated = await fresh.manage(identity, edit, recheck);
      const changed = updated.items.find((item) => item.id === flight.id);
      expect(changed.note).toBe('Arrive early');
      await expect(
        fresh.manage(identity, { ...edit, action: 'remove' }, recheck),
      ).rejects.toThrow();
      const remaining = await fresh.manage(
        identity,
        { ...edit, version: changed.version, action: 'remove' },
        recheck,
      );
      expect(remaining.items).toMatchObject([{ category: 'ACCOMMODATION', amount: '850.00' }]);
      expect(await db.tripExpense.count({ where: { tripId: id } })).toBe(0);
    } finally {
      try {
        await db.trip.deleteMany({ where: { id } });
        await db.user.deleteMany({ where: { id } });
        await db.destination.deleteMany({ where: { id } });
        await db.city.deleteMany({ where: { id } });
        await db.country.deleteMany({ where: { id } });
        await db.currency.deleteMany({ where: { id } });
      } finally {
        await db.$disconnect();
      }
    }
  },
);
