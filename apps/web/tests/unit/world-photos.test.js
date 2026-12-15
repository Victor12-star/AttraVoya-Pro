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

it.each(['Museum, Sydney', 'Museum (Sydney)'])(
  'allows the exact city-qualified article %s',
  async (title) => {
    const venue = { ...place, name: 'Museum', city: 'Sydney' };
    const request = vi
      .fn()
      .mockResolvedValueOnce(reply([{ ...article, title }]))
      .mockResolvedValueOnce(reply([file(metadata)]));
    const results = await findPhotos([venue], 'museum', 'en', 'AU', undefined, request);
    expect(results.get(venue)?.file).toBe('Museum.jpg');
    expect(request.mock.calls[0][0].searchParams.get('titles')).toContain(title);
  },
);

it('rejects a matching name in a different city even for an article nearby', async () => {
  const request = vi.fn().mockResolvedValueOnce(reply([{ ...article, title: 'Museum (Sydney)' }]));
  const results = await findPhotos(
    [{ ...place, name: 'Museum', city: 'Melbourne' }],
    'museum',
    'en',
    'AU',
    undefined,
    request,
  );
  expect(results.size).toBe(0);
});

it('tries another language when the first photo has no credit', async () => {
  const alternate = { ...article, pageimage: 'Other.jpg' };
  const request = vi
    .fn()
    .mockResolvedValueOnce(reply([article]))
    .mockResolvedValueOnce(reply([alternate]))
    .mockResolvedValueOnce(reply([file({}), { ...file(metadata), title: 'File:Other.jpg' }]));
  const photos = await findPhotos([place], 'museum', 'sv', 'AU', undefined, request);
  expect(photos.get(place)?.file).toBe('Other.jpg');
  expect(request).toHaveBeenCalledTimes(3);
});

it.each([
  ['', -33.86, 1],
  ['History', -33.86, 0],
  ['', -34, 0],
])('checks redirect fragment %s and latitude %s', async (tofragment, lat, expected) => {
  const target = 'Sydney Museum';
  const request = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        query: {
          redirects: [{ from: place.name, to: target, tofragment }],
          pages: [{ ...article, title: target, coordinates: [{ lat, lon: 151.21 }] }],
        },
      }),
    })
    .mockResolvedValueOnce(reply([file(metadata)]));
  const photos = await findPhotos([place], 'museum', 'en', 'AU', undefined, request);
  expect(photos.size).toBe(expected);
});

it.each(['bars', 'nightclubs'])('rejects a same-name %s match two blocks away', async (kind) => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(reply([{ ...article, coordinates: [{ lat: -33.862, lon: 151.21 }] }]))
    .mockResolvedValueOnce(reply([file(metadata)]));
  expect((await findPhotos([place], kind, 'en', 'AU', undefined, request)).size).toBe(0);
});
