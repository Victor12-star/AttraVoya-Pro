import { expect, it, vi } from 'vitest';

import { findCommonsExteriorPhotos } from '../../src/features/destinations/world-photos.js';
import { findStayExteriorPhotos } from '../../src/features/stays/stay-exterior-photos.js';

const place = { name: 'Example Apartments', latitude: 59.33, longitude: 18.06 };
const file = 'Example Apartments exterior.jpg';
const metadata = {
  Artist: { value: 'Photographer' },
  LicenseShortName: { value: 'CC BY-SA 4.0' },
  LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
};
const page = {
  ns: 6,
  title: `File:${file}`,
  coordinates: [{ lat: place.latitude, lon: place.longitude }],
  imageinfo: [
    {
      url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Example_Apartments_exterior.jpg',
      extmetadata: metadata,
    },
  ],
};
const reply = (pages) => ({ ok: true, json: async () => ({ query: { pages } }) });

it('finds a licensed exterior even when the property has no Wikipedia article', async () => {
  const request = vi.fn().mockResolvedValue(reply([page]));
  const result = await findCommonsExteriorPhotos([place], undefined, request);
  expect(result.get(place)?.file).toBe('Example_Apartments_exterior.jpg');
  expect(result.get(place)?.author).toBe('Photographer');
  const url = request.mock.calls[0][0];
  expect(url.hostname).toBe('commons.wikimedia.org');
  expect(url.searchParams.get('gsrnamespace')).toBe('6');
  expect(url.searchParams.get('gsrsearch')).toBe('intitle:"example apartments"');
  expect(url.href).not.toContain('59.33');
});

it.each([
  { title: 'File:Unrelated Apartments exterior.jpg' },
  { title: 'File:Example Apartments bedroom.jpg' },
  { title: 'File:OtherExample Apartments exterior.jpg' },
  { title: 'File:Example Apartments exterior logo.jpg' },
  { coordinates: [] },
  { coordinates: [{ lat: 59.34, lon: 18.06 }] },
  { imageinfo: [] },
  { ns: 0 },
])('rejects uncertain or unlicensed file metadata %j', async (change) => {
  const request = vi.fn().mockResolvedValue(reply([{ ...page, ...change }]));
  expect((await findCommonsExteriorPhotos([place], undefined, request)).size).toBe(0);
});

it('rejects a photograph that matches two nearby properties', async () => {
  const request = vi.fn().mockResolvedValue(reply([page]));
  const result = await findCommonsExteriorPhotos([place, { ...place }], undefined, request);
  expect(result.size).toBe(0);
});

it('limits extra file searches and avoids generic single-word property names', async () => {
  const request = vi.fn().mockResolvedValue(reply([]));
  const places = [
    { ...place, name: 'Hotel' },
    ...Array.from({ length: 10 }, (_, index) => ({ ...place, name: `Hotel ${index}` })),
  ];
  await findCommonsExteriorPhotos(places, undefined, request);
  expect(request).toHaveBeenCalledTimes(6);
  expect(request.mock.calls[0][0].searchParams.get('gsrsearch')).toBe('intitle:"hotel 0"');
});

it('stops additional searches after an upstream failure', async () => {
  const request = vi.fn().mockRejectedValue(new Error('Unavailable'));
  const other = { ...place, name: 'Another Apartment' };
  const result = await findCommonsExteriorPhotos([place, other], undefined, request);
  expect(result.size).toBe(0);
  expect(request).toHaveBeenCalledTimes(1);
});

it('publishes the initial results before direct file searches finish', async () => {
  const stay = {
    key: 'example',
    name: place.name,
    accommodationType: 'SHORT_TERM_RENTAL',
    coordinates: { latitude: place.latitude, longitude: place.longitude },
    photos: [],
  };
  const publish = vi.fn();
  const request = vi.fn().mockResolvedValueOnce(reply([]));
  request.mockImplementationOnce(() => {
    expect(publish).toHaveBeenCalledWith(new Map());
    return Promise.resolve(reply([page]));
  });
  const result = await findStayExteriorPhotos([stay], 'en', 'AU', undefined, request, publish);
  expect(publish).toHaveBeenCalledWith(new Map());
  expect(result.get(stay.key)?.file).toBe('Example_Apartments_exterior.jpg');
  expect(request).toHaveBeenCalledTimes(2);
});
