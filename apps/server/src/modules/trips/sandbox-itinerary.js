import { randomBytes } from 'node:crypto';

import { ConflictError, NotFoundError, ValidationError } from '../../errors/app-error.js';

// Test-only bridge shared by both route plugins. Keep only the reviewed itinerary,
// never a passenger draft, session token, provider identifier or booking credential.
export function createSandboxItinerary(client, now = Date.now) {
  if (process.env.NODE_ENV !== 'test' || typeof client?.$transaction !== 'function') {
    throw new Error('Test trip store required.');
  }
  const entries = new Map();
  const notice = 'Test estimate only. No reservation or payment.';
  const scope = { provider: 'SANDBOX', category: { in: ['FLIGHT', 'ACCOMMODATION'] } };
  async function manage(identity, input, recheck) {
    const { tripId, action } = input;
    return client.$transaction(
      async (tx) => {
        const trip = await tx.trip.findFirst({
          where: { id: tripId, userId: identity.userId, status: { in: ['DRAFT', 'PLANNED'] } },
          select: { id: true, userId: true },
        });
        if (!trip || trip.id !== tripId || trip.userId !== identity.userId) {
          throw new NotFoundError();
        }
        const where = { ...scope, tripId };
        await recheck();
        if (action !== 'list') {
          const filter = { ...where, id: input.itemId, updatedAt: new Date(input.version) };
          const original = await tx.tripItem.findFirst({ where: filter, select: { notes: true } });
          if (!original) throw new ConflictError('Refresh the itinerary.');
          const header = original.notes?.split('\n')[0] ?? notice;
          const result =
            action === 'remove'
              ? await tx.tripItem.deleteMany({ where: filter })
              : await tx.tripItem.updateMany({
                  where: filter,
                  data: {
                    notes: [header, input.note].join('\n'),
                    updatedAt: new Date(Math.max(now(), filter.updatedAt.getTime() + 1)),
                  },
                });
          if (result.count !== 1) throw new ConflictError('Refresh the itinerary.');
        }
        const rows = await tx.tripItem.findMany({
          where,
          orderBy: [{ date: 'asc' }, { id: 'asc' }],
          take: 50,
          select: {
            id: true,
            title: true,
            date: true,
            category: true,
            notes: true,
            estimatedCost: true,
            updatedAt: true,
          },
        });
        const items = rows.map((row) => {
          const [header, note = ''] = (row.notes ?? '').split('\n');
          const currency = header.startsWith(`${notice} `) ? header.slice(notice.length + 1) : null;
          return {
            id: row.id,
            title: row.title,
            category: row.category,
            date: row.date?.toISOString().slice(0, 10),
            version: row.updatedAt.toISOString(),
            note,
            amount:
              currency && /^[A-Z]{3}$/.test(currency) && row.estimatedCost != null
                ? Number(row.estimatedCost).toFixed(2)
                : null,
            currency,
          };
        });
        return { mode: 'TEST', bookable: false, items };
      },
      { isolationLevel: 'Serializable' },
    );
  }
  function issue(identity, expiresAt, data) {
    const time = now();
    for (const [key, item] of entries) if (item.expiresAt <= time) entries.delete(key);
    if (!Number.isFinite(expiresAt) || expiresAt <= time || entries.size >= 1000) return undefined;
    const reference = randomBytes(32).toString('base64url');
    entries.set(reference, {
      userId: identity.userId,
      sessionId: identity.sessionId,
      expiresAt,
      ...data,
    });
    return reference;
  }
  function read(reference, identity, kind) {
    const entry = entries.get(reference);
    if (
      !entry ||
      entry.kind !== kind ||
      entry.userId !== identity.userId ||
      entry.sessionId !== identity.sessionId ||
      entry.expiresAt <= now()
    ) {
      throw new NotFoundError();
    }
    return entry;
  }
  function item(category, title, day, estimatedCost) {
    if (!/^\d{1,10}\.\d{2}$/.test(estimatedCost)) {
      throw new ValidationError('Unsupported estimate.');
    }
    return {
      category,
      title,
      date: new Date(`${day}T00:00:00Z`),
      estimatedCost,
      provider: 'SANDBOX',
      notes: notice,
    };
  }
  return {
    manage,
    flight(identity, entry, preview) {
      if (!entry.tripId) return undefined;
      const { slices, currency, totalAmount } = entry.review;
      const first = slices[0].segments[0];
      const last = slices[0].segments.at(-1);
      return issue(identity, entry.expiresAt, {
        kind: 'flight',
        tripId: entry.tripId,
        currency,
        party: entry.party,
        day: first.departingAt.slice(0, 10),
        arrival: last.arrivingAt.slice(0, 10),
        returnDay: slices[1]?.segments[0].departingAt.slice(0, 10),
        route: slices
          .map((slice) =>
            [
              slice.segments[0].origin,
              ...slice.segments.map((segment) => segment.destination),
            ].join(' → '),
          )
          .join(' / '),
        amount: preview?.previewTotal ?? totalAmount,
      });
    },
    stay(identity, entry, quote) {
      return issue(identity, Math.min(entry.expiresAt, Date.parse(quote.rateExpiresAt)), {
        kind: 'stay',
        currency: quote.currency,
        party: entry.party,
        day: quote.checkIn,
        end: quote.checkOut,
        title: [entry.propertyName, entry.roomName].join(' · '),
        amount: quote.totalAmount,
      });
    },
    async save(identity, { reference, stayReference }, recheck) {
      const flight = read(reference, identity, 'flight');
      const stay = stayReference ? read(stayReference, identity, 'stay') : null;
      if (
        stay &&
        (stay.currency !== flight.currency ||
          stay.day !== flight.arrival ||
          (flight.returnDay && flight.returnDay !== stay.end) ||
          JSON.stringify(stay.party) !== JSON.stringify(flight.party))
      ) {
        throw new ValidationError('Incompatible itinerary.');
      }
      const rows = [item('FLIGHT', flight.route, flight.day, flight.amount)];
      if (stay) {
        rows.push(
          item('ACCOMMODATION', `${stay.title} · ${stay.day} – ${stay.end}`, stay.day, stay.amount),
        );
      }
      entries.delete(reference);
      if (stay) entries.delete(stayReference);
      return client.$transaction(
        async (tx) => {
          const trip = await tx.trip.findFirst({
            where: {
              id: flight.tripId,
              userId: identity.userId,
              status: { in: ['DRAFT', 'PLANNED'] },
            },
            select: {
              id: true,
              userId: true,
              startDate: true,
              endDate: true,
              budgetCurrency: { select: { code: true } },
              items: {
                where: { category: { in: rows.map((row) => row.category) } },
                take: 1,
                select: { id: true },
              },
            },
          });
          if (!trip || trip.id !== flight.tripId || trip.userId !== identity.userId) {
            throw new NotFoundError();
          }
          if (trip.items.length) {
            throw new ConflictError('Trip already contains this itinerary category.');
          }
          const end = flight.returnDay ?? stay?.end ?? flight.arrival;
          if (
            trip.budgetCurrency?.code !== flight.currency ||
            trip.startDate.toISOString().slice(0, 10) > flight.day ||
            trip.endDate.toISOString().slice(0, 10) < end
          ) {
            throw new ValidationError('Trip dates or currency do not match.');
          }
          await recheck();
          if (flight.expiresAt <= now() || (stay && stay.expiresAt <= now())) {
            throw new NotFoundError();
          }
          const result = await tx.tripItem.createMany({
            data: rows.map((row) => ({
              ...row,
              notes: [notice, flight.currency].join(' '),
              tripId: trip.id,
            })),
          });
          if (result.count !== rows.length) throw new ConflictError('Incomplete itinerary.');
          return { mode: 'TEST', bookable: false, status: 'DRAFT_SAVED', itemCount: rows.length };
        },
        { isolationLevel: 'Serializable' },
      );
    },
  };
}
