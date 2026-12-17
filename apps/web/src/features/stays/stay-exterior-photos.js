import {
  findCommonsExteriorPhotos,
  findCommonsFileCredits,
  findPhotos,
} from '../destinations/world-photos.js';
import { findApprovedStayMedia } from './approved-stay-media.js';

// Exact public property names and streets prevent a similar hotel or chain branch from matching.
// File titles come from Commons; licence and creator metadata are checked before display.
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

function normalize(value) {
  return String(value ?? '')
    .replaceAll('_', ' ')
    .normalize('NFC')
    .trim()
    .toLowerCase();
}

// The supplier can name a different entrance street for the same property.
function matchesStreet(entry, parts) {
  const streets = [entry.street, entry.alternateStreet].filter(Boolean).map(normalize);
  return streets.some((street) =>
    parts.some((part) => part === street || part.startsWith(`${street} `)),
  );
}

function matchStockholmStay(stay, country) {
  if (country !== 'SE' || stay.accommodationType !== 'HOTEL') return null;
  const address = normalize(stay.formattedAddress);
  // Check a separate locality component, not a city word embedded in the hotel name.
  const parts = address.split(',').map((part) => part.trim());
  const localities = parts.map((part) => part.replace(/^\d{3}\s?\d{2}\s+/u, ''));
  const central = localities.some((part) => /^stockholm(?: municipality)?$/u.test(part));
  const name = normalize(stay.name);
  return (
    stockholm.find(
      (entry) =>
        entry.names.some((alias) => normalize(alias) === name) &&
        (central || (entry.locality && localities.includes(normalize(entry.locality)))) &&
        matchesStreet(entry, parts),
    ) ?? null
  );
}

export function curatedExteriorFile(stay, country) {
  return matchStockholmStay(stay, country)?.file ?? null;
}

export function curatedStayWebsite(stay, country) {
  return matchStockholmStay(stay, country)?.website ?? null;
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
