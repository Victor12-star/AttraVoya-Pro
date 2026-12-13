import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { isValidTimestamp } from './affordability-evaluation.js';
import { normalizePlannerCategoryPricingEvidence } from './pricing-evidence.js';

function validDay(day) {
  return typeof day === 'string' && isValidTimestamp(`${day}T00:00:00Z`);
}

async function readQuote(response) {
  if (
    !response.ok ||
    !response.body ||
    response.headers.get('content-type')?.split(';')[0].trim() !== 'application/json'
  ) {
    await response.body?.cancel();
    throw new Error('Supplier quote unavailable.');
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16384) {
      await reader.cancel();
      throw new Error('Supplier quote too large.');
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

// The endpoint is a trusted internal quote gateway, never a URL from a planner request.
/** @param {{PLANNER_QUOTE_URL?:string, PLANNER_QUOTE_TOKEN?:string}} config */
export function supplierPricing({ PLANNER_QUOTE_URL: url, PLANNER_QUOTE_TOKEN: token }) {
  if (!url && !token) return {};
  if (!url || !token) throw new Error('Incomplete planner quote configuration.');
  const endpoint = new URL(url);
  if (
    endpoint.protocol !== 'https:' ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash
  ) {
    throw new Error('Invalid planner quote endpoint.');
  }
  function collector(category) {
    return {
      async collect({ destination, searchContext }) {
        const { origin, dates, travellers, budget } = searchContext;
        const { fixedDeparture: start, fixedReturn: end } = dates;
        if (
          dates.flexible !== false ||
          !validDay(start) ||
          !validDay(end) ||
          start >= end ||
          start < new Date().toISOString().slice(0, 10) ||
          !destination.cityId
        ) {
          return null;
        }
        const { adults, childrenAges } = travellers;
        if (
          !Number.isInteger(adults) ||
          adults < 1 ||
          !Array.isArray(childrenAges) ||
          adults + childrenAges.length > 20 ||
          childrenAges.some((age) => !Number.isInteger(age) || age < 0 || age > 17)
        ) {
          return null;
        }
        const flight = category === 'FLIGHTS';
        if (flight && !origin?.airportId && !origin?.cityId) return null;
        const query = {
          nonce: randomUUID(),
          category,
          cityId: destination.cityId,
          start,
          end,
          adults,
          childrenAges,
          currencyCode: budget.currencyCode,
          ...(flight
            ? origin.airportId
              ? { originAirportId: origin.airportId }
              : { originCityId: origin.cityId }
            : {}),
        };
        const response = await fetch(endpoint, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(4000),
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          body: JSON.stringify(query),
        });
        if (response.status === 204) return null;
        const quote = await readQuote(response);
        if (
          !isDeepStrictEqual(query, quote.query) ||
          quote.environment !== 'LIVE' ||
          quote.scope !== (flight ? 'ROUND_TRIP_ALL_TRAVELLERS' : 'ENTIRE_STAY_ALL_ROOMS') ||
          quote.includesTaxesAndFees !== true ||
          quote.currencyCode !== query.currencyCode ||
          !isValidTimestamp(quote.expiresAt)
        ) {
          throw new Error('Unmatched supplier quote.');
        }
        const evidence = normalizePlannerCategoryPricingEvidence(
          { ...quote, pricingBasis: 'LIVE', sourceExternalId: query.nonce },
          query.currencyCode,
          category,
        );
        const now = Date.now();
        if (
          Date.parse(quote.expiresAt) <= now ||
          now - Date.parse(evidence.sourceFetchedAt) > 900000 ||
          evidence.amountMin === '0.00'
        ) {
          return null;
        }
        return evidence;
      },
    };
  }
  return {
    plannerFlightPricingCollector: collector('FLIGHTS'),
    plannerAccommodationPricingCollector: collector('ACCOMMODATION'),
  };
}
