import { ProviderResponseError, ValidationError } from '../../errors/app-error.js';
import { flightSearchSchema } from '../../modules/flights/flights.schema.js';
import { createProviderHttpClient } from '../http/provider-http-client.js';
import { normalizeSandboxOffer } from './flights-normalizer.js';
import {
  baggageOptionSelectionsSchema,
  buildBaggagePricePreview,
} from './flight-baggage-preview.js';
import { validatePassengerDraft } from './flight-passenger-draft.js';

// Use the fixed Duffel air search endpoint and a bounded lifetime for optional-service inventory.
const ENDPOINT = 'https://api.duffel.com/air/offer_requests?return_offers=true';
const BAGGAGE_TTL_MS = 5 * 60_000;

// Assign anonymous slots once at search. Equal ages keep distinct supplier IDs.
// Positions follow the draft contract: adults first, then children in query order.
function passengerSlots(rows, query) {
  const count = query.adults + query.childAges.length;
  if (!Array.isArray(rows) || rows.length !== count) return null;
  const remaining = [...rows];
  const ids = [];
  for (let i = 0; i < count; i++) {
    const index = remaining.findIndex((row) =>
      i < query.adults
        ? row?.type === 'adult' && row.age == null
        : row?.age === query.childAges[i - query.adults] &&
          (row.type == null || row.type === 'child'),
    );
    if (index < 0) return null;
    const [row] = remaining.splice(index, 1);
    if (
      typeof row.id !== 'string' ||
      !/^pas_[A-Za-z0-9]{1,100}$/.test(row.id) ||
      ids.includes(row.id)
    ) {
      return null;
    }
    ids.push(row.id);
  }
  return ids;
}

// Preserve anonymous traveller assignments across refreshes only when their IDs and categories agree.
function assignedIds(snapshot, raw, baggage) {
  if (!baggage) return null;
  if (baggage.passengers.length === 1) return [baggage.passengers[0].id];
  const initial = snapshot.passengerIds;
  const refreshed = passengerSlots(raw.passengers, snapshot.query);
  if (!initial || !refreshed) return null;
  const category = (index) =>
    index < snapshot.query.adults
      ? 'adult'
      : snapshot.query.childAges[index - snapshot.query.adults];
  return initial.every(
    (id, i) => refreshed.includes(id) && category(i) === category(refreshed.indexOf(id)),
  )
    ? initial
    : null;
}

/** Keep only bounded, validated pricing fields, never raw provider passenger records. */
function captureBaggageInventory(raw, expectedPassengerCount, time) {
  if (raw?.passengers?.length !== expectedPassengerCount) return null;
  try {
    buildBaggagePricePreview(raw, [], time);
  } catch (error) {
    if (error instanceof ValidationError) return null;
    throw error;
  }

  return {
    live_mode: false,
    total_amount: raw.total_amount,
    total_currency: raw.total_currency,
    expires_at: raw.expires_at,
    passengers: raw.passengers.map((item) => ({ id: item.id })),
    slices: raw.slices.map((slice) => ({
      segments: slice.segments.map((item) => ({ id: item.id })),
    })),
    available_services: raw.available_services
      .filter((item) => item?.type === 'baggage')
      .map((item) => ({
        id: item.id,
        type: item.type,
        total_amount: item.total_amount,
        total_currency: item.total_currency,
        maximum_quantity: item.maximum_quantity,
        passenger_ids: [...item.passenger_ids],
        segment_ids: [...item.segment_ids],
      })),
  };
}

/**
 * Inactive, test-only adapter. No live token, order creation or public route.
 * The caller must supply a server-owned sandbox credential.
 * @param {{ token: string, fetchImpl?: typeof fetch, now?: () => number }} options
 */
export function createDuffelSandboxProvider({
  token,
  fetchImpl = globalThis.fetch,
  now = Date.now,
}) {
  if (
    process.env.NODE_ENV !== 'test' ||
    typeof token !== 'string' ||
    !token.startsWith('duffel_test_') ||
    token.length > 512 ||
    /\s/.test(token) ||
    token.length <= 'duffel_test_'.length
  ) {
    throw new TypeError('An isolated Duffel sandbox credential is required.');
  }
  // Bound outbound work and reject redirects so sandbox credentials stay on the intended request.
  const client = createProviderHttpClient({
    provider: 'duffel-sandbox',
    fetchImpl: (url, options) => fetchImpl(url, { ...options, redirect: 'error' }),
    timeoutMs: 20_000,
    totalTimeoutMs: 25_000,
    retryMax: 0,
    maxConcurrent: 2,
    maxQueued: 4,
  });

  // Bind internal snapshots to server-issued object identities, not arbitrary client-supplied IDs.
  const issued = new WeakMap();
  const refreshedOffers = new WeakMap();

  // Reject expired inventory and earlier generations invalidated by a later offer refresh.
  function currentBaggage(review) {
    const snapshot = refreshedOffers.get(review);
    const time = now();
    if (
      !snapshot?.baggage ||
      snapshot.baggageExpiresAt <= time ||
      snapshot.generation !== snapshot.original.baggageGeneration
    ) {
      throw new ValidationError('A current server-owned baggage inventory is required.');
    }
    return snapshot;
  }

  return Object.freeze({
    // Translate a validated search into sandbox slices and anonymous traveller categories.
    async search(input) {
      const parsed = flightSearchSchema.safeParse(input);
      if (!parsed.success) throw new ValidationError('Invalid flight search.');
      const query = parsed.data;
      if (query.departureDate < new Date(now()).toISOString().slice(0, 10)) {
        throw new ValidationError('Departure cannot be in the past.');
      }
      const slices = [
        {
          origin: query.origin,
          destination: query.destination,
          departure_date: query.departureDate,
        },
      ];
      if (query.returnDate) {
        slices.push({
          origin: query.destination,
          destination: query.origin,
          departure_date: query.returnDate,
        });
      }
      // Send only adult categories and child ages for search; no names or birth dates are needed.
      const passengers = [
        ...Array.from({ length: query.adults }, () => ({ type: 'adult' })),
        ...query.childAges.map((age) => ({ age })),
      ];
      const response = await client.requestJson(ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Duffel-Version': 'v2' },
        body: { data: { slices, passengers, cabin_class: query.cabin } },
        retry: false,
      });
      const data = response?.data;
      if (data?.live_mode !== false || !Array.isArray(data.offers)) {
        throw new ProviderResponseError('Unexpected flight sandbox response.');
      }
      // Normalize and deduplicate a bounded set of provider results before issuing reviewable objects.
      const offers = [];
      const seen = new Set();
      for (const raw of data.offers.slice(0, 100)) {
        const offer = normalizeSandboxOffer(raw, slices, now());
        if (!offer || seen.has(offer.offerId)) continue;
        seen.add(offer.offerId);
        issued.set(offer, {
          id: offer.offerId,
          totalAmount: offer.totalAmount,
          currency: offer.currency,
          expiresAt: offer.expiresAt,
          itinerary: JSON.stringify(offer.slices),
          expectedSlices: slices,
          query,
          passengerIds: passengerSlots(raw.passengers, query),
          baggageGeneration: 0,
        });
        offers.push(offer);
      }
      return { provider: 'duffel', mode: 'TEST', bookable: false, offers };
    },

    // Refresh only an unexpired offer previously issued by this adapter.
    async refreshOffer(offer) {
      const snapshot = issued.get(offer);
      if (!snapshot || Date.parse(snapshot.expiresAt) <= now()) {
        throw new ValidationError('A current server-owned flight offer is required.');
      }
      // A new refresh invalidates optional-service prices from any earlier refresh.
      snapshot.baggageGeneration += 1;
      const generation = snapshot.baggageGeneration;
      const url = `https://api.duffel.com/air/offers/${snapshot.id}?return_available_services=true`;
      const response = await client.requestJson(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, 'Duffel-Version': 'v2' },
        retry: false,
      });
      const refreshed = normalizeSandboxOffer(response?.data, snapshot.expectedSlices, now());
      if (
        !refreshed ||
        refreshed.offerId !== snapshot.id ||
        refreshed.currency !== snapshot.currency ||
        JSON.stringify(refreshed.slices) !== snapshot.itinerary
      ) {
        throw new ProviderResponseError('Unexpected refreshed flight offer.');
      }
      // Report a changed fare explicitly without claiming guaranteed availability.
      const review = {
        ...refreshed,
        priceStatus: 'REFRESHED_TEST',
        previousTotalAmount: snapshot.totalAmount,
        priceChanged: Number(refreshed.totalAmount) !== Number(snapshot.totalAmount),
        availabilityGuaranteed: false,
      };
      const time = now();
      const expectedPassengerCount = snapshot.query.adults + snapshot.query.childAges.length;
      const baggage = captureBaggageInventory(response?.data, expectedPassengerCount, time);
      // Bound the optional-service lifetime by both offer expiries and the local inventory limit.
      const baggageExpiresAt = Math.min(
        Date.parse(snapshot.expiresAt),
        Date.parse(refreshed.expiresAt),
        time + BAGGAGE_TTL_MS,
      );
      refreshedOffers.set(review, {
        query: snapshot.query,
        expiresAt: refreshed.expiresAt,
        baggage,
        passengerIds: assignedIds(snapshot, response.data, baggage),
        baggageExpiresAt,
        original: snapshot,
        generation,
      });
      return review;
    },

    // Internal preview uses the validated snapshot rather than client-supplied prices.
    previewBaggage(review, selection) {
      const snapshot = currentBaggage(review);
      return buildBaggagePricePreview(snapshot.baggage, selection, now());
    },

    // Expose position-based options, hiding supplier passenger, segment and service identifiers.
    listBaggageOptions(review) {
      let snapshot;
      try {
        snapshot = currentBaggage(review);
      } catch (error) {
        if (error instanceof ValidationError) return null;
        throw error;
      }

      const inventory = snapshot.baggage;
      const passengers = snapshot.passengerIds;
      if (!passengers) return null;
      const segments = inventory.slices.flatMap((slice) => slice.segments);
      const segmentIds = segments.map((item) => item.id);
      return inventory.available_services.map((service, optionIndex) => ({
        optionIndex,
        unitAmount: service.total_amount,
        currency: service.total_currency,
        maximumQuantity: service.maximum_quantity,
        passengerPositions: service.passenger_ids.map((id) => passengers.indexOf(id) + 1),
        segmentPositions: service.segment_ids.map((id) => segmentIds.indexOf(id) + 1),
      }));
    },

    // Resolve selected positions back to validated inventory and require matching multi-person slots.
    previewBaggageOptions(review, selection, draft) {
      const snapshot = currentBaggage(review);
      const parsed = baggageOptionSelectionsSchema.safeParse(selection);
      if (!parsed.success) throw new ValidationError('Invalid baggage selection.');
      if (!snapshot.passengerIds) {
        throw new ValidationError('Passenger assignment unavailable.');
      }
      if (snapshot.passengerIds.length > 1) {
        validatePassengerDraft(draft, snapshot.query, now(), true);
      }
      const services = snapshot.baggage.available_services;
      const selected = parsed.data.map(({ optionIndex, quantity }) => {
        const service = services[optionIndex];
        if (!service) throw new ValidationError('Invalid baggage selection.');
        return { id: service.id, quantity };
      });
      return buildBaggagePricePreview(snapshot.baggage, selected, now());
    },

    // Local draft validation uses the original query tied to the refreshed server-owned review.
    validatePassengers(review, input) {
      const snapshot = refreshedOffers.get(review);
      if (!snapshot || Date.parse(snapshot.expiresAt) <= now()) {
        throw new ValidationError('A current server-owned flight review is required.');
      }
      return validatePassengerDraft(input, snapshot.query, now());
    },
  });
}
