import { ProviderResponseError, ValidationError } from '../../errors/app-error.js';
import { flightSearchSchema } from '../../modules/flights/flights.schema.js';
import { createProviderHttpClient } from '../http/provider-http-client.js';
import { normalizeSandboxOffer } from './flights-normalizer.js';
import { validatePassengerDraft } from './flight-passenger-draft.js';

const ENDPOINT = 'https://api.duffel.com/air/offer_requests?return_offers=true';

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
  const client = createProviderHttpClient({
    provider: 'duffel-sandbox',
    fetchImpl: (url, options) => fetchImpl(url, { ...options, redirect: 'error' }),
    timeoutMs: 20_000,
    totalTimeoutMs: 25_000,
    retryMax: 0,
    maxConcurrent: 2,
    maxQueued: 4,
  });

  const issued = new WeakMap();
  const refreshedOffers = new WeakMap();
  return Object.freeze({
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
        });
        offers.push(offer);
      }
      return { provider: 'duffel', mode: 'TEST', bookable: false, offers };
    },

    async refreshOffer(offer) {
      const snapshot = issued.get(offer);
      if (!snapshot || Date.parse(snapshot.expiresAt) <= now()) {
        throw new ValidationError('A current server-owned flight offer is required.');
      }
      const response = await client.requestJson(
        `https://api.duffel.com/air/offers/${snapshot.id}`,
        {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}`, 'Duffel-Version': 'v2' },
          retry: false,
        },
      );
      const refreshed = normalizeSandboxOffer(response?.data, snapshot.expectedSlices, now());
      if (
        !refreshed ||
        refreshed.offerId !== snapshot.id ||
        refreshed.currency !== snapshot.currency ||
        JSON.stringify(refreshed.slices) !== snapshot.itinerary
      ) {
        throw new ProviderResponseError('Unexpected refreshed flight offer.');
      }
      const review = {
        ...refreshed,
        priceStatus: 'REFRESHED_TEST',
        previousTotalAmount: snapshot.totalAmount,
        priceChanged: Number(refreshed.totalAmount) !== Number(snapshot.totalAmount),
        availabilityGuaranteed: false,
      };
      refreshedOffers.set(review, { query: snapshot.query, expiresAt: refreshed.expiresAt });
      return review;
    },

    validatePassengers(review, input) {
      const snapshot = refreshedOffers.get(review);
      if (!snapshot || Date.parse(snapshot.expiresAt) <= now()) {
        throw new ValidationError('A current server-owned flight review is required.');
      }
      return validatePassengerDraft(input, snapshot.query, now());
    },
  });
}
