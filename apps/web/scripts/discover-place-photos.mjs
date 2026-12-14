/* global fetch, URL, URLSearchParams, AbortSignal, process */
import { pathToFileURL } from 'node:url';

// One public venue per invocation. Never send visitor searches or device locations.
export async function discover(language, name, latitude, longitude, request = fetch) {
  if (
    !/^[a-z]{2,3}(?:-[a-z]+)*$/u.test(language) ||
    !name?.trim() ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    throw new Error('Invalid venue or language');
  }
  const url = new URL(`https://${language}.wikipedia.org/w/api.php`);
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    generator: 'geosearch',
    ggscoord: `${latitude}|${longitude}`,
    ggsradius: '250',
    ggslimit: '50',
    prop: 'pageimages|coordinates',
    piprop: 'name',
    pilicense: 'free',
    pilimit: '50',
  }).toString();
  const response = await request(url, {
    headers: {
      'User-Agent': 'AttraVoyaPhotoReview/1.0 (https://github.com/Victor12-star/AttraVoya-Pro)',
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Search failed (${response.status})`);
  const result = await response.json();
  if (result.error) throw new Error(result.error.code);
  const normalize = (value) => value.trim().normalize('NFC').toLowerCase();
  return (result.query?.pages ?? [])
    .filter(
      (page) =>
        normalize(page.title) === normalize(name) && /\.jpe?g$/iu.test(page.pageimage ?? ''),
    )
    .map((page) => ({
      title: page.title,
      coordinates: page.coordinates,
      review: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(page.pageimage)}`,
    }));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [language, name, lat, lon] = process.argv.slice(2);
  const results = await discover(
    language,
    name,
    lat?.trim() ? Number(lat) : NaN,
    lon?.trim() ? Number(lon) : NaN,
  );
  process.stdout.write(`${JSON.stringify(results, null, 2)}\n`);
}
