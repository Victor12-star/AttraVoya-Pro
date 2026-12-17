import { findCommonsFileCredits, findPhotos } from '../destinations/world-photos.js';

// Exact public property names and streets prevent a similar hotel or chain branch from matching.
// File titles come from Commons; licence and creator metadata are checked before display.
const stockholm = [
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
    street: 'Eriksgatan',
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
];

function normalize(value) {
  return String(value ?? '')
    .replaceAll('_', ' ')
    .normalize('NFC')
    .trim()
    .toLowerCase();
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
        parts.some(
          (part) =>
            part === normalize(entry.street) || part.startsWith(`${normalize(entry.street)} `),
        ),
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
export async function findStayExteriorPhotos(stays, locale, country, signal, request = fetch) {
  const pending = stays
    .filter((stay) => !stay.photos?.some((photo) => photo.category === 'EXTERIOR'))
    .slice(0, 24);
  const known = pending
    .map((stay) => ({ stay, file: curatedExteriorFile(stay, country) }))
    .filter((item) => item.file);
  const other = pending
    .filter((stay) => !known.some((item) => item.stay === stay))
    .filter((stay) => stay.coordinates)
    .map((stay) => ({
      name: stay.name,
      latitude: stay.coordinates.latitude,
      longitude: stay.coordinates.longitude,
      stay,
    }));

  const [curated, automatic] = await Promise.allSettled([
    findCommonsFileCredits(
      known.map((item) => item.file),
      signal,
      request,
    ),
    findPhotos(other, 'stay-exterior', locale, country, signal, request),
  ]);
  const result = new Map();
  if (signal?.aborted) return result;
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
  return result;
}
