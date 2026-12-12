import { expect, it, vi } from 'vitest';

import { createSandboxItinerary } from './sandbox-itinerary.js';

const identity = { userId: 'owner', sessionId: 'session' };
const entry = {
  tripId: 'trip',
  expiresAt: 100,
  party: { adults: 1, childAges: [] },
  review: {
    currency: 'GBP',
    totalAmount: '120.00',
    slices: [
      {
        segments: [
          {
            origin: 'ARN',
            destination: 'LHR',
            departingAt: '2030-01-03T08:00:00',
            arrivingAt: '2030-01-03T10:00:00',
          },
        ],
      },
    ],
  },
};
const trip = {
  id: 'trip',
  userId: 'owner',
  startDate: new Date('2030-01-03'),
  endDate: new Date('2030-01-10'),
  budgetCurrency: { code: 'GBP' },
  items: [],
};
function fixture(change = {}) {
  let time = 1;
  const createMany = vi.fn(async ({ data }) => ({ count: data.length }));
  const findFirst = vi.fn(async () => ({ ...trip, ...change }));
  const tx = { trip: { findFirst }, tripItem: { createMany } };
  const client = { $transaction: vi.fn(async (run) => run(tx)) };
  const service = createSandboxItinerary(client, () => time);
  const reference = service.flight(identity, entry, null);
  const save = (who = identity, recheck = async () => {}) =>
    service.save(who, { reference, stayReference: undefined }, recheck);
  return {
    createMany,
    findFirst,
    save,
    expire: () => {
      time = 100;
    },
  };
}
it.each([
  { userId: 'foreign' },
  { id: 'other' },
  { items: [{ id: 'exists' }] },
  { budgetCurrency: { code: 'SEK' } },
  { startDate: new Date('2030-01-05') },
  { endDate: new Date('2030-01-02') },
])('blocks incompatible saved trips', async (change) => {
  const f = fixture(change);
  await expect(f.save()).rejects.toThrow();
  expect(f.createMany).not.toHaveBeenCalled();
});
it('does not consume another session’s reference and prevents duplicate writes', async () => {
  const f = fixture();
  await expect(f.save({ ...identity, sessionId: 'other' })).rejects.toThrow();
  expect(f.findFirst).not.toHaveBeenCalled();
  const results = await Promise.allSettled([f.save(), f.save()]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect(f.createMany).toHaveBeenCalledOnce();
  expect(f.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({ where: expect.objectContaining({ id: 'trip', userId: 'owner' }) }),
  );
});
it('rejects expiration before loading or during session revalidation', async () => {
  const f = fixture();
  f.expire();
  await expect(f.save()).rejects.toThrow();
  expect(f.findFirst).not.toHaveBeenCalled();
  const late = fixture();
  await expect(late.save(identity, async () => late.expire())).rejects.toThrow();
  expect(late.createMany).not.toHaveBeenCalled();
});
