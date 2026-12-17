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
  return data.query ?? {};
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

function titlesFor(place, kind) {
  const { name, city } = place;
  const titles = [name];
  if (city && !/[|:\n]/u.test(city) && !normalize(name).includes(normalize(city))) {
    titles.push(`${name}, ${city}`, `${name} (${city})`);
  }
  // Some venues have disambiguated encyclopedia titles rather than their public business name.
  // These are exact alternatives, not fuzzy matches; the same coordinate checks still apply.
  if (kind === 'bars' && !/\((?:pub|bar)\)$/iu.test(name)) {
    titles.push(`${name} (pub)`, `${name} (bar)`);
  }
  return titles;
}

// Only public venue and city names are sent. Compare coordinates locally, never by title alone.
export async function findPhotos(places, kind, locale, country, signal, request = fetch) {
  const tightRadius = ['bars', 'nightclubs', 'stay-exterior'].includes(kind);
  const radius = kind === 'beach' ? 1200 : tightRadius ? 100 : 350;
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
  const variants = pending.map((place) => titlesFor(place, kind));
  const titles = new Set(pending.map((place) => place.name));
  for (let index = 1; index < 5 && titles.size < 50; index += 1) {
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
          redirects: '1',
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
    const aliases = batch.value.redirects ?? [];
    for (const page of batch.value.pages ?? []) {
      const file = page.pageimage;
      if (
        !file ||
        !/\.jpe?g$/iu.test(file) ||
        /logo|locator_map|flag_of|coat_of_arms|\|/iu.test(file)
      ) {
        continue;
      }
      // Accommodation covers must explicitly describe an exterior, not a room or lobby.
      if (kind === 'stay-exterior' && !isExteriorFilename(file)) continue;
      const names = new Set([normalize(page.title)]);
      for (const alias of aliases) {
        if (!alias.tofragment && alias.to === page.title) names.add(normalize(alias.from));
      }
      const candidates = pending.filter(
        (p) =>
          titlesFor(p, kind).some((title) => names.has(normalize(title))) &&
          nearby(p, page.coordinates?.[0], radius),
      );
      if (candidates.length !== 1) continue;
      const place = candidates[0];
      const options = matches.get(place) ?? new Set();
      if (options.size < 2) options.add(file);
      matches.set(place, options);
    }
  }
  const result = new Map();
  if (!matches.size) return result;
  // Two candidates per card keep the metadata request within 48 titles.
  const filenames = new Set();
  for (const options of matches.values()) {
    for (const name of options) filenames.add(name);
  }
  const files = await query(
    'commons.wikimedia',
    {
      titles: [...filenames].map((name) => `File:${name}`).join('|'),
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|Attribution|Restrictions',
    },
    signal,
    request,
  );
  const credits = new Map();
  for (const page of files.pages ?? []) {
    const credit = readCredit(page);
    if (credit) credits.set(normalize(credit.file), credit);
  }
  for (const [place, options] of matches) {
    for (const name of options) {
      const credit = credits.get(normalize(name));
      if (credit) {
        result.set(place, credit);
        break;
      }
    }
  }
  return result;
}

// A Wikipedia lead image may depict a room or logo. Only explicit exterior candidates qualify.
export function isExteriorFilename(file) {
  const exterior = /exterior|façade|facade|fassade|fasad|exteriör|entrance|front view|front building/iu;
  const interior = /interior|interiör|lobby|bedroom|guest.room|restaurant|logo|inside/iu;
  return exterior.test(file) && !interior.test(file);
}

// Curated, exact file titles still require valid live licence and author metadata.
export async function findCommonsFileCredits(names, signal, request = fetch) {
  const titles = [...new Set(names)].slice(0, 24);
  if (!titles.length) return new Map();
  const response = await query(
    'commons.wikimedia',
    {
      titles: titles.map((name) => `File:${name}`).join('|'),
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|Attribution|Restrictions',
    },
    signal,
    request,
  );
  const credits = new Map();
  for (const page of response.pages ?? []) {
    const credit = readCredit(page);
    if (credit && titles.some((title) => normalize(title) === normalize(credit.file))) {
      credits.set(normalize(credit.file), credit);
    }
  }
  return credits;
}
