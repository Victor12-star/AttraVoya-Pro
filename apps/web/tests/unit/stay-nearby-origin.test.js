import { describe, expect, it } from 'vitest';

import {
  buildStayNearbyHref,
  parseStayNearbyOrigin,
} from '../../src/features/destinations/stay-nearby-origin.js';

const destination = {
  name: 'Stockholm',
  countryCode: 'SE',
  latitude: 59.3293,
  longitude: 18.0686,
};

describe('property nearby origin', () => {
  it('round-trips property coordinates without replacing the city context', () => {
    const href = buildStayNearbyHref(destination, {
      name: 'Example & Hotel',
      coordinates: { latitude: 59.34, longitude: 18.07 },
    });
    const url = new URL(href, 'https://example.test');
    expect(url.pathname).toBe('/nearby');
    expect(url.searchParams.get('name')).toBe('Stockholm');
    expect(parseStayNearbyOrigin(Object.fromEntries(url.searchParams))).toEqual({
      status: 'valid',
      origin: { name: 'Example & Hotel', latitude: 59.34, longitude: 18.07 },
    });
  });

  it('keeps ordinary city searches unchanged', () => {
    expect(parseStayNearbyOrigin({})).toEqual({ status: 'absent', origin: null });
    expect(buildStayNearbyHref(destination, { name: 'No coordinates' })).toBeNull();
  });

  it.each([
    { nearName: 'Hotel', nearLat: '', nearLng: '18' },
    { nearName: 'Hotel', nearLat: '91', nearLng: '18' },
    { nearName: 'Hotel', nearLat: '59', nearLng: ['18', '19'] },
    { nearName: 'Hotel', nearLat: '59' },
  ])('rejects invalid or incomplete property parameters: %j', (params) => {
    expect(parseStayNearbyOrigin(params)).toEqual({ status: 'invalid', origin: null });
  });
});
