const languages = new Set('en sv es fr de it pt pl nl no da fi tr ar zh ja ko hi ca'.split(' '));
const localEditions = {
  BR: 'pt',
  PT: 'pt',
  FR: 'fr',
  IT: 'it',
  DE: 'de',
  AT: 'de',
  SE: 'sv',
  ES: 'es',
  NL: 'nl',
  PL: 'pl',
  NO: 'no',
  FI: 'fi',
  DK: 'da',
  JP: 'ja',
  KR: 'ko',
  TR: 'tr',
  CN: 'zh',
  MX: 'es',
  AR: 'es',
  CL: 'es',
  CO: 'es',
  EG: 'ar',
  TW: 'zh',
  PE: 'es',
  VE: 'es',
  ID: 'id',
  GR: 'el',
  TH: 'th',
  VN: 'vi',
  IL: 'he',
  UA: 'uk',
};

function normalize(text) {
  return text.replaceAll('_', ' ').trim().normalize('NFC').toLowerCase();
}

async function query(site, params, signal, request) {
  const url = new URL(`https://${site}.org/w/api.php`);
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    origin: '*',
    ...params,
  }).toString();
  const response = await request(url, {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers: { 'Api-User-Agent': 'AttraVoya/1.0 (https://github.com/Victor12-star/AttraVoya-Pro)' },
  });
  if (!response.ok) throw new Error('Photo lookup unavailable');
  const data = await response.json();
  if (data.error) throw new Error('Photo lookup unavailable');
  return data.query?.pages ?? [];
}

function nearby(place, point, radius) {
  if (!Number.isFinite(point?.lat) || !Number.isFinite(point?.lon)) return false;
  const latitude = point.lat - place.latitude;
  const longitude = (point.lon - place.longitude) * Math.cos((place.latitude * Math.PI) / 180);
  return Math.hypot(latitude, longitude) * 111195 <= radius;
}

function readCredit(page) {
  const info = page.imageinfo?.[0];
  const meta = info?.extmetadata;
  const path = info?.url?.match(
    /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([a-f0-9]\/[a-f0-9]{2})\//u,
  );
  const author = meta?.Artist?.value
    ?.replace(/<[^>]*>/gu, ' ')
    .replaceAll('&amp;', '&')
    .replace(/\s+/gu, ' ')
    .trim();
  const licence = meta?.LicenseShortName?.value;
  const cc = licence?.match(/^CC (BY(?:-SA)?) (1\.0|2\.0|2\.5|3\.0|4\.0)$/u);
  if (
    !path ||
    !author ||
    author.length > 120 ||
    meta.Restrictions?.value ||
    meta.Attribution?.value ||
    (!cc && licence !== 'CC0')
  ) {
    return null;
  }
  const license = cc ? `${cc[1].toLowerCase()}/${cc[2]}` : 'zero/1.0';
  if (
    cc &&
    !['http', 'https'].some(
      (protocol) =>
        meta.LicenseUrl?.value?.replace(/\/?$/u, '/') ===
        `${protocol}://creativecommons.org/licenses/${license}/`,
    )
  ) {
    return null;
  }
  return { directory: path[1], file: page.title.slice(5).replaceAll(' ', '_'), author, license };
}

function titlesFor(place) {
  const { name, city } = place;
  if (!city || /[|:\n]/u.test(city) || normalize(name).includes(normalize(city))) return [name];
  return [name, `${name}, ${city}`, `${name} (${city})`];
}

// Only public venue and city names are sent. Compare coordinates locally, never by title alone.
export async function findPhotos(places, kind, locale, country, signal, request = fetch) {
  const pending = places
    .filter(
      (p) =>
        p.name.length <= 100 &&
        !/[|:\n]/u.test(p.name) &&
        Number.isFinite(p.latitude) &&
        Number.isFinite(p.longitude),
    )
    .slice(0, 24);
  const matches = new Map();
  const editions = new Set([
    languages.has(locale) ? locale : 'en',
    Object.hasOwn(localEditions, country) ? localEditions[country] : undefined,
    country === 'ES' ? 'ca' : undefined,
    'en',
  ]);
  if (!pending.length) return new Map();
  // Keep the 50-title API limit and give each venue a chance before adding aliases.
  const variants = pending.map(titlesFor);
  const titles = new Set(pending.map((place) => place.name));
  for (const index of [1, 2]) {
    for (const options of variants) {
      if (options[index] && titles.size < 50) titles.add(options[index]);
    }
  }
  const batches = await Promise.allSettled(
    [...editions].filter(Boolean).map((edition) =>
      query(
        `${edition}.wikipedia`,
        {
          titles: [...titles].join('|'),
          prop: 'coordinates|pageimages',
          pilicense: 'free',
          piprop: 'name',
          pilimit: '50',
          colimit: '50',
        },
        signal,
        request,
      ),
    ),
  );
  for (const batch of batches) {
    if (batch.status !== 'fulfilled') continue;
    for (const page of batch.value) {
      const file = page.pageimage;
      if (
        !file ||
        !/\.jpe?g$/iu.test(file) ||
        /logo|locator_map|flag_of|coat_of_arms|\|/iu.test(file)
      ) {
        continue;
      }
      const candidates = pending.filter(
        (p) =>
          titlesFor(p).some((title) => normalize(title) === normalize(page.title)) &&
          nearby(p, page.coordinates?.[0], kind === 'beach' ? 1200 : 350),
      );
      if (candidates.length !== 1) continue;
      const place = candidates[0];
      matches.set(place, file);
      pending.splice(pending.indexOf(place), 1);
    }
  }
  const result = new Map();
  if (!matches.size) return result;
  const files = await query(
    'commons.wikimedia',
    {
      titles: [...new Set(matches.values())].map((name) => `File:${name}`).join('|'),
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|Attribution|Restrictions',
    },
    signal,
    request,
  );
  for (const page of files) {
    const credit = readCredit(page);
    if (!credit) continue;
    for (const [place, file] of matches) {
      if (normalize(file) === normalize(credit.file)) result.set(place, credit);
    }
  }
  return result;
}
