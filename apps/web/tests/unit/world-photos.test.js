import { expect, it, vi } from 'vitest';

import {
  findCommonsFileCredits,
  findPhotos,
} from '../../src/features/destinations/world-photos.js';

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

it.each(['pub', 'bar'])('matches nearby bars with an exact (%s) article title', async (suffix) => {
  const venue = { ...place, name: 'Example Tavern' };
  const title = `${venue.name} (${suffix})`;
  const request = vi
    .fn()
    .mockResolvedValueOnce(reply([{ ...article, title }]))
    .mockResolvedValueOnce(reply([file(metadata)]));
  const results = await findPhotos([venue], 'bars', 'en', 'AU', undefined, request);
  expect(results.get(venue)?.file).toBe('Museum.jpg');
  expect(request.mock.calls[0][0].searchParams.get('titles').split('|')).toContain(title);
});

it('rejects a disambiguated bar article outside the strict distance limit', async () => {
  const venue = { ...place, name: 'Example Tavern' };
  const distant = {
    ...article,
    title: 'Example Tavern (pub)',
    coordinates: [{ lat: -33.862, lon: 151.21 }],
  };
  const request = vi.fn().mockResolvedValue(reply([distant]));
  expect((await findPhotos([venue], 'bars', 'en', 'AU', undefined, request)).size).toBe(0);
  expect(request).toHaveBeenCalledTimes(1);
});

it('bounds title variants to 50 and includes every exact venue name', async () => {
  const venues = Array.from({ length: 24 }, (_, i) => ({
    ...place,
    name: `Example Tavern ${i + 1}`,
    city: 'Sydney',
  }));
  const request = vi.fn().mockResolvedValue(reply([]));
  await findPhotos(venues, 'bars', 'en', 'AU', undefined, request);
  const titles = request.mock.calls[0][0].searchParams.get('titles').split('|');
  expect(titles).toHaveLength(50);
  expect(titles).toEqual(expect.arrayContaining(venues.map((venue) => venue.name)));
});

const reviewedUlmFiles = ['Ulm Rabengasse 2 2021 09 25.jpg', 'Ulm Kronengasse 8 2011 09 15.jpg'];
const ulmMetadata = {
  ...metadata,
  Artist: { value: '<a>Andreas F. Borchert</a>' },
  Attribution: { value: 'Andreas F. Borchert' },
  Restrictions: { value: '' },
};

it.each(reviewedUlmFiles)('accepts the exact reviewed duplicate credit for %s', async (name) => {
  const page = { ...file(ulmMetadata), title: `File:${name}` };
  const photos = await findCommonsFileCredits(
    [name],
    undefined,
    vi.fn().mockResolvedValue(reply([page])),
  );
  expect([...photos.values()]).toEqual([
    {
      file: name.replaceAll(' ', '_'),
      directory: '1/12',
      author: 'Andreas F. Borchert',
      license: 'by-sa/4.0',
    },
  ]);
});

it.each([
  { Attribution: { value: 'Andreas F. Borchert – special requirements apply' } },
  { Attribution: { value: '<a>Andreas F. Borchert</a>' } },
  { Artist: { value: 'Different author' } },
  { Restrictions: { value: 'restricted' } },
  { LicenseShortName: { value: 'CC BY-NC 4.0' } },
  { LicenseUrl: { value: 'https://example.org/license' } },
])('fails closed when the reviewed attribution metadata changes: %j', async (override) => {
  const name = reviewedUlmFiles[0];
  const page = { ...file({ ...ulmMetadata, ...override }), title: `File:${name}` };
  const photos = await findCommonsFileCredits(
    [name],
    undefined,
    vi.fn().mockResolvedValue(reply([page])),
  );
  expect(photos.size).toBe(0);
});

it('does not accept duplicate custom attribution for an unreviewed file', async () => {
  const photos = await findCommonsFileCredits(
    ['Museum.jpg'],
    undefined,
    vi.fn().mockResolvedValue(reply([file(ulmMetadata)])),
  );
  expect(photos.size).toBe(0);
});

it('keeps the automatic photo lookup custom attribution rule unchanged', async () => {
  const name = reviewedUlmFiles[0];
  const request = vi
    .fn()
    .mockResolvedValueOnce(reply([{ ...article, pageimage: name }]))
    .mockResolvedValueOnce(reply([{ ...file(ulmMetadata), title: `File:${name}` }]));
  expect((await findPhotos([place], 'museum', 'en', 'AU', undefined, request)).size).toBe(0);
});

const reviewedOberhausenFile = 'B^B Hotel am CentrO Oberhausen - panoramio.jpg';
const oberhausenMetadata = {
  Artist: { value: '<a>giggel</a>' },
  Attribution: { value: 'giggel' },
  LicenseShortName: { value: 'CC BY 3.0' },
  LicenseUrl: { value: 'https://creativecommons.org/licenses/by/3.0' },
  Restrictions: { value: '' },
};

it('accepts the exact reviewed Oberhausen duplicate photographer credit', async () => {
  const page = { ...file(oberhausenMetadata), title: `File:${reviewedOberhausenFile}` };
  const photos = await findCommonsFileCredits(
    [reviewedOberhausenFile],
    undefined,
    vi.fn().mockResolvedValue(reply([page])),
  );
  expect([...photos.values()]).toEqual([
    {
      file: reviewedOberhausenFile.replaceAll(' ', '_'),
      directory: '1/12',
      author: 'giggel',
      license: 'by/3.0',
    },
  ]);
});

it.each([
  { Attribution: { value: 'giggel, special requirements' } },
  { Attribution: { value: '<a>giggel</a>' } },
  { Artist: { value: 'Different author' } },
  { Artist: { value: 'Other author' }, Attribution: { value: 'Other author' } },
  { Restrictions: { value: 'restricted' } },
  { LicenseShortName: { value: 'CC BY-NC 3.0' } },
  { LicenseUrl: { value: 'https://example.org/license' } },
])('fails closed when the reviewed Oberhausen attribution changes: %j', async (override) => {
  const page = {
    ...file({ ...oberhausenMetadata, ...override }),
    title: `File:${reviewedOberhausenFile}`,
  };
  const photos = await findCommonsFileCredits(
    [reviewedOberhausenFile],
    undefined,
    vi.fn().mockResolvedValue(reply([page])),
  );
  expect(photos.size).toBe(0);
});

it('does not accept duplicate custom giggel attribution on any other file', async () => {
  const photos = await findCommonsFileCredits(
    ['Museum.jpg'],
    undefined,
    vi.fn().mockResolvedValue(reply([file(oberhausenMetadata)])),
  );
  expect(photos.size).toBe(0);
});

const reviewedParkhotelFile = 'Best Western Park Hotel Oberhausen - panoramio.jpg';

it('accepts only the exact reviewed Parkhotel duplicate photographer credit', async () => {
  const page = { ...file(oberhausenMetadata), title: `File:${reviewedParkhotelFile}` };
  const photos = await findCommonsFileCredits(
    [reviewedParkhotelFile],
    undefined,
    vi.fn().mockResolvedValue(reply([page])),
  );
  expect([...photos.values()]).toEqual([
    {
      file: reviewedParkhotelFile.replaceAll(' ', '_'),
      directory: '1/12',
      author: 'giggel',
      license: 'by/3.0',
    },
  ]);
});

it.each([
  { Attribution: { value: 'giggel, additional conditions' } },
  { Attribution: { value: '<a>giggel</a>' } },
  { Artist: { value: 'Different author' } },
  { Artist: { value: 'Other author' }, Attribution: { value: 'Other author' } },
  { Restrictions: { value: 'restricted' } },
  { LicenseShortName: { value: 'CC BY-NC 3.0' } },
  { LicenseUrl: { value: 'https://example.org/license' } },
])('fails closed when the reviewed Parkhotel credit changes: %j', async (override) => {
  const page = {
    ...file({ ...oberhausenMetadata, ...override }),
    title: `File:${reviewedParkhotelFile}`,
  };
  const photos = await findCommonsFileCredits(
    [reviewedParkhotelFile],
    undefined,
    vi.fn().mockResolvedValue(reply([page])),
  );
  expect(photos.size).toBe(0);
});

it('does not automatically discover the Parkhotel using a custom attribution', async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(reply([{ ...article, pageimage: reviewedParkhotelFile }]))
    .mockResolvedValueOnce(
      reply([{ ...file(oberhausenMetadata), title: `File:${reviewedParkhotelFile}` }]),
    );
  expect((await findPhotos([place], 'museum', 'en', 'AU', undefined, request)).size).toBe(0);
});
