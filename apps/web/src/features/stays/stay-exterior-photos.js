import {
  findCommonsExteriorPhotos,
  findCommonsFileCredits,
  findPhotos,
} from '../destinations/world-photos.js';
import { findApprovedStayMedia } from './approved-stay-media.js';

/** @typedef {{ names: string[], street: string, alternateStreet?: string, locality?: string, houseNumbers?: string[], file: string|null, website: string|null }} CuratedStayEntry */

// Exact public property names and streets prevent a similar hotel or chain branch from matching.
// File titles come from Commons; licence and creator metadata are checked before display.
/** @type {CuratedStayEntry[]} */
const stockholm = [
  // The hotel occupies part of Kungsbrohuset at Västra Järnvägsgatan 17.
  {
    names: ['Kungsbron', 'Thon Hotel Kungsbron', 'Thon Partner Hotel Kungsbron'],
    street: 'Västra Järnvägsgatan',
    file: 'Kungsbrohuset (Schibstedhuset), Stockholm.jpg',
    website: 'https://www.thonhotels.com/hotels/sweden/stockholm/thon-hotel-kungsbron/',
  },
  // Historic building photograph at Kammakargatan 62, not the second Unique Hotel on Jungfrugatan.
  {
    names: ['Unique Hotel', 'Unique Hotel Kammakargatan'],
    street: 'Kammakargatan',
    file: 'Bergslagen 5, Stockholm.JPG',
    website: 'https://uniquehotel.se/unique-hotel-kammakargatan-62/',
  },
  // Barnhuset 25 is the verified building at Upplandsgatan 4, photographed before the Scandic Go rebrand.
  {
    names: ['Scandic Go Upplandsgatan', 'Scandic Go, Upplandsgatan 4'],
    street: 'Upplandsgatan',
    alternateStreet: 'Wallingatan',
    file: 'Barnhuset 25, Stockholm.JPG',
    website: 'https://www.scandichotels.com/en/hotels/scandic-go-upplandsgatan-4',
  },
  // The hotel occupies the former Philips building; the 2022 Commons photo shows its courtyard exterior.
  {
    names: ['Blique by Nobis'],
    street: 'Gävlegatan',
    file: 'Philipshuset, Gävlegatan, april 2022b.jpg',
    website: 'https://www.bliquebynobis.se/',
  },
  {
    names: ['Comfort Hotel Xpress Stockholm Central', 'Comfort Hotel Xpress'],
    street: 'Kungsbron',
    file: 'Comfort Hotel Xpress og World Trade Center, Stockholm 2024.jpg',
    website:
      'https://www.strawberryhotels.com/hotels/sweden/stockholm/comfort-hotel-xpress-stockholm-central/',
  },
  {
    names: ['Scandic Grand Central', 'Grand Central by Scandic'],
    street: 'Kungsgatan',
    file: 'Lundbergska huset August 2015 01.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-grand-central',
  },
  {
    names: ['Scandic Continental', 'Hotel Scandic Continental'],
    street: 'Vasagatan',
    file: 'Scandic Continental hotel, Stockholm 2024.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-continental',
  },
  {
    names: ['Elite Palace Hotel', 'Elite Palace Hotel Stockholm'],
    street: 'Sankt Eriksgatan',
    file: 'Elite Palace Hotel, Stockholm, april 2022.jpg',
    website: 'https://www.elite.se/en/hotels/stockholm/elite-palace-hotel-stockholm/',
  },
  {
    names: ['Radisson Blu Royal Viking Hotel', 'Radisson Blu Royal Viking Hotel Stockholm'],
    street: 'Vasagatan',
    file: 'Royal Viking Hotel01.jpg',
    website:
      'https://www.radissonhotels.com/en-us/hotels/radisson-blu-stockholm-royal-viking-net-zero',
  },
  {
    names: ['Haymarket by Scandic'],
    street: 'Hötorget',
    file: 'Haymarket by Scandic (hotel), Hötorget, Stockholm.jpg',
    website: 'https://www.scandichotels.com/en/hotels/haymarket-by-scandic',
  },
  {
    names: ['Scandic Victoria Tower'],
    street: 'Arne Beurlings torg',
    locality: 'Kista',
    file: 'Scandic Victoria Tower juli 2022.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-victoria-tower',
  },
  {
    names: ['Clarion Hotel Sign'],
    street: 'Östra Järnvägsgatan',
    file: 'Clarion Hotel Sign, Stockholm 2024.jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/stockholm/clarion-hotel-sign/',
  },
  {
    names: ['Amaranten', 'Clarion Hotel Amaranten'],
    street: 'Kungsholmsgatan',
    file: 'Clarion-hotel-amaranten-stockholm.jpg',
    website: 'https://www.strawberry.se/hotell/sverige/stockholm/clarion-hotel-amaranten/',
  },
  {
    names: ['Långholmen', 'Långholmen Hotell'],
    street: 'Långholmsmuren',
    file: 'Langholmen Hotel.jpg',
    website: 'https://langholmen.com/',
  },
  {
    names: ['Marriott Courtyard', 'Courtyard Stockholm Kungsholmen'],
    street: 'Drottningholmsvägen',
    file: 'Courtyard Marriot Hotell 2010a.jpg',
    website: 'https://www.marriott.com/en-us/hotels/stocy-courtyard-stockholm-kungsholmen/photos/',
  },
  {
    names: ['Waterfront Hotel', 'Radisson Blu Waterfront Hotel'],
    street: 'Nils Ericsons Plan',
    file: 'Radisson Blu Waterfront Hotel Stockholm - 2015 -Holmstad A.JPG',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-blu-stockholm-net-zero',
  },
  {
    names: ['Elite Hotel Carolina Tower'],
    street: 'Hagaplan',
    alternateStreet: 'Eugeniavägen',
    locality: 'Solna',
    file: 'Elite Hotel Carolina Tower, juni 2018a.jpg',
    website: 'https://www.elite.se/hotell/stockholm/elite-hotel-carolina-tower-stockholm/',
  },
  // Verified property websites are useful even when no reusable exterior is available.
  // A null file keeps the property in normal licensed photo discovery and never invents media.
  {
    names: ['Niro Apart Hotel', 'Niro Hotel Apartments'],
    street: 'Mariebergsgatan',
    file: null,
    website: 'https://www.niroapart.se/',
  },
  {
    names: ['Aiden by Best Western Stockholm City', 'Aiden Stockholm City'],
    street: 'Alströmergatan',
    file: null,
    website: 'https://www.aidenhotels.com/aiden-stockholm-city',
  },
  {
    names: ['Hotel Fridhem'],
    street: 'Sankt Eriksgatan',
    file: null,
    website: 'https://hotelfridhem.se/',
  },
  {
    names: ['Scandic Go, Sankt Eriksgatan 20'],
    street: 'Sankt Eriksgatan',
    file: null,
    website: 'https://www.scandichotels.com/en/hotels/scandic-go-sankt-eriksgatan-20',
  },
  {
    names: ['Sky Hotel Apartments', 'Sky Hotel Apartments, Stockholm', 'Vander Kungsholmen'],
    street: 'Lindhagensgatan',
    alternateStreet: 'Ulriksborgsgatan',
    file: null,
    website: 'https://skyhotelapartments.se/stockholm',
  },
  {
    names: ['Wasa Park', 'Wasa Park Hotel'],
    street: 'Sankt Eriksplan',
    file: null,
    website: 'https://www.wasaparkhotel.se/en/',
  },
  {
    names: ['Ibis Styles Stockholm Odenplan'],
    street: 'Västmannagatan',
    file: null,
    website: 'https://all.accor.com/hotel/8774/index.en.shtml',
  },
  {
    names: ['Hotel Villa Dahlia', 'Villa Dahlia'],
    street: 'Tegnérlunden',
    file: null,
    website: 'https://hotelvilladahlia.com/en/',
  },
  {
    names: ['Lilla Rådmannen', 'Hotel Lilla Rådmannen', 'Corner Hotel'],
    street: 'Rådmansgatan',
    file: null,
    website: 'https://www.freyshotels.com/corner/en/',
  },
  {
    names: ['Hotel C Stockholm'],
    street: 'Vasaplan',
    file: null,
    website: 'https://www.strawberryhotels.com/hotels/sweden/stockholm/hotel-c-stockholm/',
  },
];

// Independently reviewed Gothenburg hotel exteriors (source and licence details in stay-photos.md).
// Do not match Upper House to Gothia Towers even though the hotels share a building complex.
/** @type {CuratedStayEntry[]} */
const gothenburg = [
  {
    names: ['Gothia Towers', 'Hotel Gothia Towers', 'Gothia Towers Hotel'],
    street: 'Mässans gata',
    houseNumbers: ['24'],
    file: 'Gothia Towers.jpg',
    website: 'https://en.gothiatowers.com/',
  },
  {
    names: ['Hôtel Eggers', 'Hotel Eggers', 'Hotell Eggers'],
    street: 'Drottningtorget',
    houseNumbers: ['2-4', '2', '4'],
    file: 'Façade of Hotel Eggers in Gothenburg 1.jpg',
    website: 'https://hoteleggers.se/en/about-us/how-to-find-us/',
  },
  {
    names: ['Clarion Hotel Post'],
    street: 'Drottningtorget',
    houseNumbers: ['10'],
    file: 'Entrance to Clarion Hotel Post in Gothenburg 1.jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/gothenburg/clarion-hotel-post/',
  },
  {
    names: ['Scandic Europa', 'Hotel Scandic Europa'],
    street: 'Nils Ericsonsgatan',
    houseNumbers: ['21'],
    file: 'Nils Ericsonsgatan 21-19 i Göteborg 01.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-europa',
  },
  {
    names: ['Scandic Opalen', 'Hotel Scandic Opalen'],
    street: 'Engelbrektsgatan',
    houseNumbers: ['73'],
    file: 'Goteborg Scandic Opalen.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-opalen',
  },
];

// Malmö photo sources have individually checked reuse licences and exact property addresses.
// Mayfair's exterior is verified, but its advertised official site could not be opened.
/** @type {CuratedStayEntry[]} */
const malmo = [
  {
    names: ['Mayfair Hotel Tunneln', 'Mayfair Hotel', 'Hotel Mayfair Tunneln'],
    street: 'Adelgatan',
    houseNumbers: ['4'],
    file: 'Entrance to Tunneln hotel on Adelgatan, Malmö.jpg',
    website: null,
  },
  {
    names: [
      'Clarion Hotel Malmö Live',
      'Clarion Hotel Malmo Live',
      'Clarion Hotel & Congress Malmö Live',
    ],
    street: 'Dag Hammarskjölds torg',
    houseNumbers: ['2'],
    file: 'Clarion Hotel Malmö Live (17018821194).jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/malmo/clarion-hotel-malmo-live/',
  },
  {
    names: ['Scandic Triangeln', 'Hotel Scandic Triangeln', 'Scandic Triangeln Malmö'],
    street: 'Triangeln',
    houseNumbers: ['2'],
    file: 'Scandic Hotell Triangeln.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-triangeln',
  },
  {
    names: ['Scandic Kramer', 'Hotel Scandic Kramer', 'Hotel Kramer', 'Hotell Kramer'],
    street: 'Stortorget',
    houseNumbers: ['7'],
    file: 'Kramer4.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-kramer',
  },
  {
    names: ['Elite Hotel Savoy', 'Elite Hotel Savoy Malmö', 'Hotel Savoy'],
    street: 'Norra Vallgatan',
    houseNumbers: ['62'],
    file: 'Hotel Savoy, Malmö.jpg',
    website: 'https://www.elite.se/en/hotels/malmo/elite-hotel-savoy/',
  },
  {
    names: ['Elite Plaza Hotel', 'Elite Plaza Hotel Malmö', 'Elite Plaza Hotel Malmo'],
    street: 'Gustav Adolfs torg',
    houseNumbers: ['49'],
    file: 'Elite Plaza Hotel, Malmo.JPG',
    website: 'https://www.elite.se/en/hotels/malmo/elite-plaza-hotel-malmo/',
  },
  {
    names: ['Comfort Hotel Malmö', 'Comfort Hotel Malmo'],
    street: 'Carlsgatan',
    houseNumbers: ['10 c', '10c'],
    file: 'Comfort Hotel Malmö (02).jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/malmo/comfort-hotel-malmo/',
  },
  {
    names: [
      'Malmö Arena Hotel',
      'Malmo Arena Hotel',
      'Best Western Malmö Arena Hotel',
      'Best Western Malmo Arena Hotel',
    ],
    street: 'Hyllie Boulevard',
    houseNumbers: ['12'],
    file: 'Malmö Arena Hotel.jpg',
    website: 'https://malmoarenahotel.com/en/practical-information/',
  },
  {
    names: ['Home Hotel Temperance', 'Clarion Collection Hotel Temperance'],
    street: 'Engelbrektsgatan',
    houseNumbers: ['16'],
    file: 'Clarion Collection Hotel Temperance.jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/malmo/home-hotel-temperance/',
  },
];

// Berlin uses independently reviewed building photographs and exact hotel identities.
// The Hilton alternate street records the former Mohrenstraße name; Roomers was Hotel am Steinplatz.
/** @type {CuratedStayEntry[]} */
const berlin = [
  {
    names: ['Park Inn by Radisson Berlin Alexanderplatz', 'Park Inn Berlin Alexanderplatz'],
    street: 'Alexanderplatz',
    houseNumbers: ['7'],
    file: 'Park Inn by Radisson Berlin Alexanderplatz.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/park-inn-berlin-alexanderplatz',
  },
  {
    names: ['Hotel Adlon Kempinski Berlin', 'Hotel Adlon Kempinski', 'Hotel Adlon'],
    street: 'Unter den Linden',
    houseNumbers: ['77'],
    file: '(20250604) Hotel Adlon Berlin at Pariser Platz.jpg',
    website: 'https://www.kempinski.com/en/hotel-adlon/overview/hotel-information/location',
  },
  {
    names: ['Motel One Berlin-Alexanderplatz', 'Motel One Berlin Alexanderplatz'],
    street: 'Grunerstraße',
    houseNumbers: ['11'],
    file: 'Hotel Motel One Berlin-Alexanderplatz.jpg',
    website: 'https://www.motel-one.com/en/hotels/berlin/hotel-berlin-alexanderplatz/',
  },
  {
    names: [
      'Hampton by Hilton Berlin City Centre Alexanderplatz',
      'Hampton by Hilton Berlin Alexanderplatz',
    ],
    street: 'Otto-Braun-Straße',
    houseNumbers: ['69'],
    file: 'Hampton by Hilton Berlin City Centre Alexanderplatz Entrance (September 2022).jpg',
    website:
      'https://www.hilton.com/en/hotels/berhxhx-hampton-berlin-city-centre-alexanderplatz/hotel-location/',
  },
  {
    names: ['InterContinental Berlin', 'Hotel InterContinental Berlin'],
    street: 'Budapester Straße',
    houseNumbers: ['2'],
    file: '2022-07-26-Hotel-Interconti-Berlin.jpg',
    website:
      'https://www.ihg.com/intercontinental/hotels/us/en/berlin/berha/hoteldetail/directions',
  },
  {
    names: ['Steigenberger Hotel Am Kanzleramt', 'Steigenberger Hotel Am Kanzleramt Berlin'],
    street: 'Ella-Trebe-Straße',
    houseNumbers: ['5'],
    file: '2023 Steigenberger Hotel Berlin.jpg',
    website: 'https://hrewards.com/en/steigenberger-hotel-am-kanzleramt-berlin',
  },
  {
    names: [
      'Hotel Berlin, Berlin',
      'Hotel Berlin Berlin',
      'Hotel Berlin, Berlin, a member of Radisson Individuals',
    ],
    street: 'Lützowplatz',
    alternateStreet: 'Luetzowplatz',
    houseNumbers: ['17'],
    file: 'Luetzowplatz.Hotel.Berlin.Berlin.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-individuals-berlin',
  },
  {
    names: ['Hilton Berlin', 'Hilton Hotel Berlin'],
    street: 'Anton-Wilhelm-Amo-Straße',
    alternateStreet: 'Mohrenstraße',
    houseNumbers: ['30'],
    file: 'Berlin-Gendarmenmarkt, Hilton-Hotel.JPG',
    website: 'https://www.hilton.com/en/hotels/berhitw-hilton-berlin/hotel-location/',
  },
  {
    names: [
      'Roomers Berlin Steinplatz, Autograph Collection',
      'Roomers Berlin Steinplatz',
      'Hotel am Steinplatz',
      'Hotel am Steinplatz, Autograph Collection',
    ],
    street: 'Steinplatz',
    houseNumbers: ['4'],
    file: 'Charlottenburg Hotel am Steinplatz-001.JPG',
    website:
      'https://www.marriott.com/en-us/hotels/berak-roomers-berlin-steinplatz-autograph-collection/overview/',
  },
];

// Keep location aliases scoped by country. Additional cities can add independent catalogues.
const curatedCities = [
  { country: 'SE', localities: ['stockholm', 'stockholm municipality'], entries: stockholm },
  {
    country: 'SE',
    localities: ['göteborg', 'gothenburg', 'göteborgs kommun', 'gothenburg municipality'],
    entries: gothenburg,
  },
  {
    country: 'SE',
    localities: ['malmö', 'malmo', 'malmö kommun', 'malmö municipality', 'malmo municipality'],
    entries: malmo,
  },
  { country: 'DE', localities: ['berlin'], entries: berlin },
];

function normalize(value) {
  return String(value ?? '')
    .replaceAll('_', ' ')
    .normalize('NFC')
    .trim()
    .toLowerCase();
}

// The supplier can name a different entrance street for the same property.
/** @param {CuratedStayEntry} entry @param {string[]} parts @param {string} country */
function matchesStreet(entry, parts, country) {
  // German suppliers sometimes transliterate ß to ss; keep this equivalence country-scoped.
  /** @param {string} value */
  const streetSpelling = (value) => (country === 'DE' ? value.replaceAll('ß', 'ss') : value);
  const matchingParts = parts.map(streetSpelling);
  const streets = [entry.street, entry.alternateStreet]
    .filter(Boolean)
    .map(normalize)
    .map(streetSpelling);
  return streets.some((street) =>
    matchingParts.some((part) => {
      if (part === street) return true; // Some providers omit the house number.
      if (!part.startsWith(`${street} `)) return false;
      if (!entry.houseNumbers) return true; // Preserve the established Stockholm matches.
      const houseNumber = part.slice(street.length + 1).replace(/[–—]/gu, '-');
      return entry.houseNumbers.includes(houseNumber);
    }),
  );
}

function matchCuratedStay(stay, country) {
  if (stay.accommodationType !== 'HOTEL') return null;
  const address = normalize(stay.formattedAddress);
  // Check a separate locality component, not a city word embedded in the hotel name.
  const parts = address.split(',').map((part) => part.trim());
  const localities = parts.map((part) => part.replace(/^\d{3}\s?\d{2}\s+/u, ''));
  const name = normalize(stay.name);
  // Refuse ambiguous identities instead of choosing the first matching city or branch.
  const matches = curatedCities
    .filter((catalogue) => catalogue.country === country)
    .flatMap((catalogue) => {
      const central = catalogue.localities.some((locality) => localities.includes(locality));
      return catalogue.entries.filter(
        (entry) =>
          entry.names.some((alias) => normalize(alias) === name) &&
          (central || (entry.locality && localities.includes(normalize(entry.locality)))) &&
          matchesStreet(entry, parts, country),
      );
    });
  return matches.length === 1 ? matches[0] : null;
}

export function curatedExteriorFile(stay, country) {
  return matchCuratedStay(stay, country)?.file ?? null;
}

export function curatedStayWebsite(stay, country) {
  return matchCuratedStay(stay, country)?.website ?? null;
}

// Batch public venue names only. Do not send traveller details or destination coordinates.
// Coordinates are checked locally against encyclopedia entries for non-curated candidates.
export async function findStayExteriorPhotos(
  stays,
  locale,
  country,
  signal,
  request = fetch,
  onProgress = /** @type {((photos: Map<string, any>) => void)|undefined} */ (undefined),
) {
  const pending = stays
    .filter((stay) => !stay.photos?.some((photo) => photo.category === 'EXTERIOR'))
    .slice(0, 24);
  // Approved hotel media takes precedence over public photo discovery, but never
  // overrides an exterior supplied by the accommodation partner.
  const result = new Map();
  for (const stay of pending) {
    const credit = findApprovedStayMedia(stay, country);
    if (credit) result.set(stay.key, credit);
  }
  if (signal?.aborted) return new Map();
  if (result.size) onProgress?.(new Map(result));
  const remaining = pending.filter((stay) => !result.has(stay.key));
  const known = remaining
    .map((stay) => ({ stay, file: curatedExteriorFile(stay, country) }))
    .filter((item) => item.file);
  const candidates = remaining
    .filter((stay) => stay.coordinates)
    .map((stay) => ({
      name: stay.name,
      latitude: stay.coordinates.latitude,
      longitude: stay.coordinates.longitude,
      stay,
    }));

  const knownStays = new Set(known.map((item) => item.stay));
  const other = candidates.filter((candidate) => !knownStays.has(candidate.stay));

  const [curated, automatic] = await Promise.allSettled([
    findCommonsFileCredits(
      known.map((item) => item.file),
      signal,
      request,
    ),
    findPhotos(other, 'stay-exterior', locale, country, signal, request),
  ]);
  if (signal?.aborted) return new Map();
  if (curated.status === 'fulfilled') {
    for (const { stay, file } of known) {
      const credit = curated.value.get(normalize(file));
      if (credit) result.set(stay.key, credit);
    }
  }
  if (automatic.status === 'fulfilled') {
    for (const [candidate, credit] of automatic.value) {
      result.set(candidate.stay.key, credit);
    }
  }
  // Publish existing matches before the optional slower file search begins.
  onProgress?.(new Map(result));
  // A curated file can be removed or lose its reuse eligibility. Give those properties
  // the same direct file search opportunity without bypassing metadata checks.
  const unmatched = candidates.filter((candidate) => !result.has(candidate.stay.key));
  const files = await findCommonsExteriorPhotos(unmatched, signal, request);
  if (!signal?.aborted) {
    const used = new Set([...result.values()].map((credit) => credit.file));
    for (const [candidate, credit] of files) {
      if (used.has(credit.file)) continue;
      result.set(candidate.stay.key, credit);
      used.add(credit.file);
    }
  }
  return result;
}
