import { expect, it, vi } from 'vitest';

import { findPhotos } from '../../src/features/destinations/world-photos.js';

const place = { name: 'Museum of Sydney', latitude: -33.86, longitude: 151.21 };
const article = {
  title: place.name,
  pageimage: 'Museum.jpg',
  coordinates: [{ lat: -33.86, lon: 151.21 }],
};
const metadata = {
  Artist: { value: '<a>Photographer</a>' },
  LicenseShortName: { value: 'CC BY-SA 4.0' },
  LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
};
const file = (meta) => ({
  title: 'File:Museum.jpg',
  imageinfo: [
    { url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Museum.jpg', extmetadata: meta },
  ],
});
const reply = (pages) => ({ ok: true, json: async () => ({ query: { pages } }) });

it('matches only the nearby venue with attribution and sends no coordinates', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(reply([article]))
    .mockResolvedValueOnce(reply([file(metadata)]));
  const photos = await findPhotos(
    [place, { ...place, latitude: 42 }],
    'museum',
    'en',
    'AU',
    undefined,
    request,
  );
  expect(photos.size).toBe(1);
  expect(photos.get(place)).toEqual({
    author: 'Photographer',
    file: 'Museum.jpg',
    directory: '1/12',
    license: 'by-sa/4.0',
  });
  expect(request.mock.calls[0][0].href).not.toContain('151.21');
});

it.each([
  { ...metadata, Artist: null },
  { ...metadata, LicenseShortName: { value: 'CC BY-NC 4.0' } },
  { ...metadata, Restrictions: { value: 'restricted' } },
])('ignores unsupported credits %j', async (meta) => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(reply([article]))
    .mockResolvedValueOnce(reply([file(meta)]));
  expect((await findPhotos([place], 'museum', 'en', 'AU', undefined, request)).size).toBe(0);
});

it('skips ambiguous nearby names', async () => {
  const request = vi.fn().mockResolvedValue(reply([article]));
  expect(
    (await findPhotos([place, { ...place }], 'beach', 'en', 'AU', undefined, request)).size,
  ).toBe(0);
  expect(request).toHaveBeenCalledTimes(1);
});
