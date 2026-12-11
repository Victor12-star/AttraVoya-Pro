import { ProviderResponseError, ProviderUnavailableError } from '../../errors/app-error.js';
import { mapProviderHttpError } from '../../integrations/http/provider-error-mapper.js';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const PROVIDER = 'open-meteo-geocoding';

function normalizeCoordinate(value, maximum) {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= maximum
    ? value
    : null;
}

/**
 * Origin suggestions are informational place names, not bookable airports.
 * This public provider keeps departure search independent of Geoapify quotas.
 * @param {{ query?: string, limit?: number, language?: string, countryCode?: string }} options
 */
export async function searchOriginCities({ query, limit = 8, language = 'en', countryCode } = {}) {
  const name = String(query ?? '').trim();
  if (name.length < 2 || name.length > 200) return [];
  const count = Number.isInteger(Number(limit)) ? Math.max(1, Math.min(Number(limit), 20)) : 8;
  const url = new URL(GEOCODING_URL);
  url.searchParams.set('name', name);
  url.searchParams.set('count', String(count));
  url.searchParams.set('language', /^[a-z]{2}$/.test(language) ? language : 'en');
  if (/^[A-Z]{2}$/.test(String(countryCode ?? ''))) {
    url.searchParams.set('countryCode', String(countryCode));
  }

  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
  } catch {
    throw new ProviderUnavailableError('Origin city lookup is temporarily unavailable.', {
      details: { provider: PROVIDER },
    });
  }
  if (!response.ok) {
    throw mapProviderHttpError({
      provider: PROVIDER,
      status: Number.isInteger(response.status) ? response.status : 503,
      retryAfter: undefined,
    });
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new ProviderResponseError('Origin city provider returned an invalid response.', {
      details: { provider: PROVIDER },
    });
  }
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    data.error === true ||
    (data.results !== undefined && !Array.isArray(data.results))
  ) {
    throw new ProviderResponseError('Origin city provider returned an invalid response.', {
      details: { provider: PROVIDER },
    });
  }

  const results = [];
  const seen = new Set();
  for (const place of (data.results ?? []).slice(0, 100)) {
    if (
      !Number.isSafeInteger(place?.id) ||
      place.id <= 0 ||
      typeof place.name !== 'string' ||
      !place.name.trim() ||
      typeof place.country !== 'string' ||
      !place.country.trim() ||
      seen.has(place.id)
    ) {
      continue;
    }
    const normalizedCountryCode =
      typeof place.country_code === 'string' && /^[A-Z]{2}$/.test(place.country_code)
        ? place.country_code
        : null;
    if (countryCode && normalizedCountryCode !== countryCode) continue;
    const latitude = normalizeCoordinate(place.latitude, 90);
    const longitude = normalizeCoordinate(place.longitude, 180);
    if (latitude === null || longitude === null) continue;
    const city = place.name.trim().slice(0, 200);
    const country = place.country.trim().slice(0, 200);
    const region = typeof place.admin1 === 'string' ? place.admin1.trim().slice(0, 200) : '';
    seen.add(place.id);
    results.push({
      provider: PROVIDER,
      externalId: String(place.id),
      name: city,
      formattedAddress: [city, region, country].filter(Boolean).join(', '),
      city,
      country,
      countryCode: normalizedCountryCode,
      latitude,
      longitude,
      resultType: 'city',
    });
    if (results.length >= count) break;
  }
  return results;
}
