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

// These exact, reviewed Commons files request the same plain-text credit we
// already display with the source and licence. Other custom credits stay rejected.
const reviewedDuplicateAttributionFiles = new Map([
  ['File:Ulm Rabengasse 2 2021 09 25.jpg', 'Andreas F. Borchert'],
  ['File:Ulm Kronengasse 8 2011 09 15.jpg', 'Andreas F. Borchert'],
  ['File:B^B Hotel am CentrO Oberhausen - panoramio.jpg', 'giggel'],
  ['File:Best Western Park Hotel Oberhausen - panoramio.jpg', 'giggel'],
]);

function readCredit(page, curated = false) {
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
  const attribution = meta?.Attribution?.value;
  const reviewedDuplicateAttribution =
    curated &&
    reviewedDuplicateAttributionFiles.has(page.title) &&
    author === reviewedDuplicateAttributionFiles.get(page.title) &&
    attribution === author;
  const licence = meta?.LicenseShortName?.value;
  const cc = licence?.match(/^CC (BY(?:-SA)?) (1\.0|2\.0|2\.5|3\.0|4\.0)$/u);
  if (
    !path ||
    !author ||
    author.length > 120 ||
    meta.Restrictions?.value ||
    (attribution && !reviewedDuplicateAttribution) ||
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
  const ext = /exterior|façade|facade|fassade|fasad|exteriör|entrance|front view|front building/iu;
  const interior = /interior|interiör|lobby|bedroom|guest.room|restaurant|logo|inside/iu;
  return ext.test(file) && !interior.test(file);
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
    const credit = readCredit(page, true);
    if (credit && titles.some((title) => normalize(title) === normalize(credit.file))) {
      credits.set(normalize(credit.file), credit);
    }
  }
  return credits;
}

// Search file titles directly when a property has no suitable encyclopedia lead image.
// Keep coordinates local and require a full multiword property name, an exterior label,
// proximity and acceptable reuse metadata. Camera coordinates alone do not identify a building.
function photoWords(value) {
  const words = normalize(value).replace(/[^\p{L}\p{N}]+/gu, ' ');
  return words.trim();
}

function matchesExteriorFile(place, page) {
  if (page.ns !== 6 || typeof page.title !== 'string' || !page.title.startsWith('File:')) {
    return false;
  }
  const file = page.title.slice(5);
  const title = ` ${photoWords(file)} `;
  const name = ` ${photoWords(place.name)} `;
  const isNearby = (point) => {
    return (!point.globe || point.globe === 'earth') && nearby(place, point, 100);
  };
  return (
    /\.jpe?g$/iu.test(file) &&
    isExteriorFilename(file.replaceAll('_', ' ')) &&
    title.includes(name) &&
    Array.isArray(page.coordinates) &&
    page.coordinates.some(isNearby)
  );
}

export async function findCommonsExteriorPhotos(places, signal, request = fetch) {
  const candidates = places
    .filter(
      (place) =>
        typeof place.name === 'string' &&
        place.name.length <= 100 &&
        photoWords(place.name).split(' ').length >= 2 &&
        Number.isFinite(place.latitude) &&
        Number.isFinite(place.longitude),
    )
    .slice(0, 24);
  const result = new Map();
  const usedFiles = new Set();

  // Bound the additional public API traffic. Requests are sequential and never retried.
  for (const place of candidates.slice(0, 6)) {
    if (signal?.aborted) break;
    try {
      const response = await query(
        'commons.wikimedia',
        {
          generator: 'search',
          gsrnamespace: '6',
          gsrsearch: `intitle:"${photoWords(place.name)}"`,
          gsrlimit: '8',
          prop: 'coordinates|imageinfo',
          coprimary: 'all',
          colimit: '50',
          iiprop: 'url|extmetadata',
          iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|Attribution|Restrictions',
        },
        signal,
        request,
      );
      if (signal?.aborted) break;
      for (const page of (response.pages ?? []).slice(0, 8)) {
        if (!matchesExteriorFile(place, page)) continue;
        // Ambiguous nearby listings and duplicate image assignments stay unmatched.
        if (candidates.filter((candidate) => matchesExteriorFile(candidate, page)).length !== 1) {
          continue;
        }
        const credit = readCredit(page);
        if (!credit || usedFiles.has(credit.file)) continue;
        result.set(place, credit);
        usedFiles.add(credit.file);
        break;
      }
    } catch {
      // A third-party search outage must not remove accommodation results.
      break;
    }
  }
  return result;
}
