import { expect, it, vi } from 'vitest';

import {
  curatedExteriorFile,
  curatedStayWebsite,
  findStayExteriorPhotos,
} from '../../src/features/stays/stay-exterior-photos.js';
import { isExteriorFilename } from '../../src/features/destinations/world-photos.js';

const hotel = {
  key: 'hotel',
  name: 'Comfort Hotel Xpress Stockholm Central',
  accommodationType: 'HOTEL',
  formattedAddress: 'Comfort Hotel Xpress Stockholm Central, Kungsbron, 111 64 Stockholm, Sweden',
  coordinates: { latitude: 59.332, longitude: 18.056 },
  photos: [],
};
const file = 'Comfort Hotel Xpress og World Trade Center, Stockholm 2024.jpg';
const metadata = {
  Artist: { value: '<a>Creator</a>' },
  LicenseShortName: { value: 'CC BY-SA 4.0' },
  LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
};
const reply = (pages) => ({ ok: true, json: async () => ({ query: { pages } }) });

it('matches the exact Comfort Hotel address and its official property page', () => {
  expect(curatedExteriorFile(hotel, 'SE')).toBe(file);
  expect(curatedStayWebsite(hotel, 'SE')).toBe(
    'https://www.strawberryhotels.com/hotels/sweden/stockholm/comfort-hotel-xpress-stockholm-central/',
  );
});

it.each([
  { name: 'Comfort Hotel Xpress Other Branch' },
  { formattedAddress: 'Kungsbron, Gothenburg, Sweden' },
  { formattedAddress: 'Stockholm, Wrong Street, Sweden' },
  { accommodationType: 'HOSTEL' },
])('rejects a mismatched property identity %j', (change) => {
  expect(curatedExteriorFile({ ...hotel, ...change }, 'SE')).toBeNull();
  expect(curatedStayWebsite({ ...hotel, ...change }, 'SE')).toBeNull();
});

it('does not use a Swedish match for another country', () => {
  expect(curatedExteriorFile(hotel, 'NO')).toBeNull();
});

it.each(['Hotel room.jpg', 'Hotel lobby.jpg', 'Hotel exterior interior.jpg', 'Hotel logo.jpg'])(
  'rejects non-exterior filenames %s',
  (name) => {
    expect(isExteriorFilename(name)).toBe(false);
  },
);

it('loads the curated image only with acceptable author and licence metadata', async () => {
  const request = vi.fn().mockResolvedValue(
    reply([
      {
        title: `File:${file}`,
        imageinfo: [
          {
            url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Hotel.jpg',
            extmetadata: metadata,
          },
        ],
      },
    ]),
  );
  const results = await findStayExteriorPhotos([hotel], 'en', 'SE', undefined, request);
  expect(results.get(hotel.key)?.author).toBe('Creator');
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  expect(request.mock.calls[0][0].href).not.toContain('59.332');
});

it('rejects an otherwise matched image without commercial reuse rights', async () => {
  const request = vi.fn().mockResolvedValue(
    reply([
      {
        title: `File:${file}`,
        imageinfo: [
          {
            url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Hotel.jpg',
            extmetadata: { ...metadata, LicenseShortName: { value: 'CC BY-NC 4.0' } },
          },
        ],
      },
    ]),
  );
  expect((await findStayExteriorPhotos([hotel], 'en', 'SE', undefined, request)).size).toBe(0);
});

it('checks exact article names and coordinates for worldwide exterior candidates', async () => {
  const venue = { ...hotel, name: 'Example Inn', formattedAddress: 'Sydney, Australia' };
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      reply([
        {
          title: venue.name,
          coordinates: [{ lat: 59.332, lon: 18.056 }],
          pageimage: 'Example Inn exterior.jpg',
        },
      ]),
    )
    .mockResolvedValueOnce(
      reply([
        {
          title: 'File:Example Inn exterior.jpg',
          imageinfo: [
            {
              url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Example_Inn_exterior.jpg',
              extmetadata: metadata,
            },
          ],
        },
      ]),
    );
  const results = await findStayExteriorPhotos([venue], 'en', 'AU', undefined, request);
  expect(results.get(venue.key)?.file).toBe('Example_Inn_exterior.jpg');
});

it('does not request third-party images when a supplier exterior already exists', async () => {
  const request = vi.fn();
  const supplied = { ...hotel, photos: [{ category: 'EXTERIOR' }] };
  expect((await findStayExteriorPhotos([supplied], 'en', 'SE', undefined, request)).size).toBe(0);
  expect(request).not.toHaveBeenCalled();
});

it.each([
  {
    name: 'Kungsbron',
    address: 'Kungsbron, Västra Järnvägsgatan, 111 64 Stockholm, Sweden',
    file: 'Kungsbrohuset (Schibstedhuset), Stockholm.jpg',
    website: 'https://www.thonhotels.com/hotels/sweden/stockholm/thon-hotel-kungsbron/',
  },
  {
    name: 'Thon Hotel Kungsbron',
    address: 'Västra Järnvägsgatan 17, 111 64 Stockholm, Sweden',
    file: 'Kungsbrohuset (Schibstedhuset), Stockholm.jpg',
    website: 'https://www.thonhotels.com/hotels/sweden/stockholm/thon-hotel-kungsbron/',
  },
  {
    name: 'Unique Hotel',
    address: 'Kammakargatan 62, 111 24 Stockholm, Sweden',
    file: 'Bergslagen 5, Stockholm.JPG',
    website: 'https://uniquehotel.se/unique-hotel-kammakargatan-62/',
  },
  {
    name: 'Scandic Go Upplandsgatan',
    address: 'Scandic Go Upplandsgatan, Wallingatan, 111 23 Stockholm, Sweden',
    file: 'Barnhuset 25, Stockholm.JPG',
    website: 'https://www.scandichotels.com/en/hotels/scandic-go-upplandsgatan-4',
  },
  {
    name: 'Scandic Go, Upplandsgatan 4',
    address: 'Upplandsgatan 4, Stockholm, Sweden',
    file: 'Barnhuset 25, Stockholm.JPG',
    website: 'https://www.scandichotels.com/en/hotels/scandic-go-upplandsgatan-4',
  },
  {
    name: 'Blique by Nobis',
    address: 'Gävlegatan 18, 113 30 Stockholm, Sweden',
    file: 'Philipshuset, Gävlegatan, april 2022b.jpg',
    website: 'https://www.bliquebynobis.se/',
  },
  {
    name: 'Haymarket by Scandic',
    address: 'Hötorget 13-15, Stockholm, Sweden',
    file: 'Haymarket by Scandic (hotel), Hötorget, Stockholm.jpg',
    website: 'https://www.scandichotels.com/en/hotels/haymarket-by-scandic',
  },
  {
    name: 'Scandic Victoria Tower',
    address: 'Arne Beurlings torg 3, 164 40 Kista, Sweden',
    file: 'Scandic Victoria Tower juli 2022.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-victoria-tower',
  },
])('matches the verified address and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'SE')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'SE')).toBe(entry.website);
  expect(curatedExteriorFile(stay, 'NO')).toBeNull();
});

it('does not use a central Stockholm property for an unrelated Kista listing', () => {
  const stay = { ...hotel, formattedAddress: 'Kungsbron 1, Kista, Sweden' };
  expect(curatedExteriorFile(stay, 'SE')).toBeNull();
});

it('rejects similar street names rather than matching a substring', () => {
  const stay = { ...hotel, formattedAddress: 'Kungsbronfake 1, Stockholm, Sweden' };
  expect(curatedExteriorFile(stay, 'SE')).toBeNull();
});

it.each([
  [
    'Elite Palace Hotel',
    'Sankt Eriksgatan, 100 31 Stockholm',
    'Elite Palace Hotel, Stockholm, april 2022.jpg',
  ],
  [
    'Clarion Hotel Sign',
    'Östra Järnvägsgatan, 111 23 Stockholm',
    'Clarion Hotel Sign, Stockholm 2024.jpg',
  ],
  ['Amaranten', 'Kungsholmsgatan, 112 28 Stockholm', 'Clarion-hotel-amaranten-stockholm.jpg'],
  ['Långholmen', 'Långholmsmuren, 117 37 Stockholm', 'Langholmen Hotel.jpg'],
  [
    'Marriott Courtyard',
    'Drottningholmsvägen, 112 19 Stockholm',
    'Courtyard Marriot Hotell 2010a.jpg',
  ],
  [
    'Waterfront Hotel',
    'Nils Ericsons Plan, 111 64 Stockholm',
    'Radisson Blu Waterfront Hotel Stockholm - 2015 -Holmstad A.JPG',
  ],
  [
    'Elite Hotel Carolina Tower',
    'Hagaplan, 113 68 Stockholm',
    'Elite Hotel Carolina Tower, juni 2018a.jpg',
  ],
  [
    'Elite Hotel Carolina Tower',
    'Eugeniavägen 6, 171 64 Solna',
    'Elite Hotel Carolina Tower, juni 2018a.jpg',
  ],
])('matches the live directory address for %s', (name, address, image) => {
  const stay = { ...hotel, name, formattedAddress: `${name}, ${address}, Sweden` };
  expect(curatedExteriorFile(stay, 'SE')).toBe(image);
  expect(curatedStayWebsite(stay, 'SE')).toMatch(/^https:\/\//u);
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Wrong Street, Stockholm' }, 'SE'),
  ).toBeNull();
});

it('searches for another licensed exterior if a curated file is unavailable', async () => {
  const alternate = 'Comfort Hotel Xpress Stockholm Central exterior.jpg';
  const page = {
    ns: 6,
    title: `File:${alternate}`,
    coordinates: [{ lat: 59.332, lon: 18.056 }],
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Alternate.jpg',
        extmetadata: metadata,
      },
    ],
  };
  const request = vi.fn().mockResolvedValueOnce(reply([]));
  request.mockResolvedValueOnce(reply([page]));
  const result = await findStayExteriorPhotos([hotel], 'en', 'SE', undefined, request);
  expect(result.get(hotel.key)?.file).toBe(alternate.replaceAll(' ', '_'));
  expect(request).toHaveBeenCalledTimes(2);
  expect(request.mock.calls[1][0].searchParams.get('generator')).toBe('search');
});

it('does not assign the former Philips building photo to another property', () => {
  const stay = {
    ...hotel,
    name: 'Blique by Nobis',
    formattedAddress: 'Gävlegatan 18, Stockholm, Sweden',
  };
  expect(curatedExteriorFile(stay, 'SE')).toBe('Philipshuset, Gävlegatan, april 2022b.jpg');
  expect(curatedExteriorFile({ ...stay, name: 'Nobis Hotel' }, 'SE')).toBeNull();
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Gävlegatan 18, Gothenburg' }, 'SE'),
  ).toBeNull();
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Another Street, Stockholm' }, 'SE'),
  ).toBeNull();
});

it('does not confuse other Unique or Scandic Go branches with the curated buildings', () => {
  const unique = {
    ...hotel,
    name: 'Unique Hotel',
    formattedAddress: 'Jungfrugatan 7A, Stockholm',
  };
  const scandic = {
    ...hotel,
    name: 'Scandic Go, Sankt Eriksgatan 20',
    formattedAddress: 'Sankt Eriksgatan 20, Stockholm',
  };
  expect(curatedExteriorFile(unique, 'SE')).toBeNull();
  expect(curatedStayWebsite(unique, 'SE')).toBeNull();
  expect(curatedExteriorFile(scandic, 'SE')).toBeNull();
  expect(
    curatedExteriorFile({ ...scandic, formattedAddress: 'Wallingatan, Stockholm' }, 'SE'),
  ).toBeNull();
  expect(
    curatedExteriorFile({ ...unique, formattedAddress: 'Kammakargatan 62, Gothenburg' }, 'SE'),
  ).toBeNull();
});

it('does not confuse Kungsbron with the nearby bridge or other hotels', () => {
  const stay = {
    ...hotel,
    name: 'Kungsbron',
    formattedAddress: 'Kungsbron, Stockholm, Sweden',
  };
  expect(curatedExteriorFile(stay, 'SE')).toBeNull();
  expect(curatedStayWebsite(stay, 'SE')).toBeNull();
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Västra Järnvägsgatan, Gothenburg' }, 'SE'),
  ).toBeNull();
});

// Website-only entries never replace an unavailable exterior with unrelated imagery.
it.each([
  {
    name: 'Niro Apart Hotel',
    address: 'Mariebergsgatan 26, 112 19 Stockholm, Sweden',
    website: 'https://www.niroapart.se/',
  },
  {
    name: 'Niro Hotel Apartments',
    address: 'Mariebergsgatan 26, 112 19 Stockholm, Sweden',
    website: 'https://www.niroapart.se/',
  },
  {
    name: 'Aiden by Best Western Stockholm City',
    address: 'Alströmergatan 39, 112 47 Stockholm, Sweden',
    website: 'https://www.aidenhotels.com/aiden-stockholm-city',
  },
  {
    name: 'Aiden Stockholm City',
    address: 'Alströmergatan 39, 112 47 Stockholm, Sweden',
    website: 'https://www.aidenhotels.com/aiden-stockholm-city',
  },
  {
    name: 'Hotel Fridhem',
    address: 'Sankt Eriksgatan 38, 112 34 Stockholm, Sweden',
    website: 'https://hotelfridhem.se/',
  },
  {
    name: 'Scandic Go, Sankt Eriksgatan 20',
    address: 'Sankt Eriksgatan 20, Stockholm, Sweden',
    website: 'https://www.scandichotels.com/en/hotels/scandic-go-sankt-eriksgatan-20',
  },
  {
    name: 'Sky Hotel Apartments',
    address: 'Lindhagensgatan 90, 112 18 Stockholm, Sweden',
    website: 'https://skyhotelapartments.se/stockholm',
  },
  {
    name: 'Sky Hotel Apartments, Stockholm',
    address: 'Lindhagensgatan 90, 112 18 Stockholm, Sweden',
    website: 'https://skyhotelapartments.se/stockholm',
  },
  {
    name: 'Vander Kungsholmen',
    address: 'Lindhagensgatan 90, 112 18 Stockholm, Sweden',
    website: 'https://skyhotelapartments.se/stockholm',
  },
  {
    name: 'Wasa Park',
    address: 'Sankt Eriksplan 1, 113 20 Stockholm, Sweden',
    website: 'https://www.wasaparkhotel.se/en/',
  },
  {
    name: 'Wasa Park Hotel',
    address: 'Sankt Eriksplan 1, 113 20 Stockholm, Sweden',
    website: 'https://www.wasaparkhotel.se/en/',
  },
  {
    name: 'Ibis Styles Stockholm Odenplan',
    address: 'Västmannagatan 61, 113 25 Stockholm, Sweden',
    website: 'https://all.accor.com/hotel/8774/index.en.shtml',
  },
  {
    name: 'Hotel Villa Dahlia',
    address: 'Tegnérlunden 8, 113 59 Stockholm, Sweden',
    website: 'https://hotelvilladahlia.com/en/',
  },
  {
    name: 'Villa Dahlia',
    address: 'Tegnérlunden 8, 113 59 Stockholm, Sweden',
    website: 'https://hotelvilladahlia.com/en/',
  },
  {
    name: 'Lilla Rådmannen',
    address: 'Rådmansgatan 69, 113 60 Stockholm, Sweden',
    website: 'https://www.freyshotels.com/corner/en/',
  },
  {
    name: 'Hotel Lilla Rådmannen',
    address: 'Rådmansgatan 69, 113 60 Stockholm, Sweden',
    website: 'https://www.freyshotels.com/corner/en/',
  },
  {
    name: 'Corner Hotel',
    address: 'Rådmansgatan 69, 113 60 Stockholm, Sweden',
    website: 'https://www.freyshotels.com/corner/en/',
  },
  {
    name: 'Hotel C Stockholm',
    address: 'Vasaplan 4, 111 20 Stockholm, Sweden',
    website: 'https://www.strawberryhotels.com/hotels/sweden/stockholm/hotel-c-stockholm/',
  },
  {
    name: 'Vander Kungsholmen',
    address: 'Ulriksborgsgatan 5, Stockholm, Sweden',
    website: 'https://skyhotelapartments.se/stockholm',
  },
])('links $name to its official property page without assigning a photo', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedStayWebsite(stay, 'SE')).toBe(entry.website);
  expect(curatedExteriorFile(stay, 'SE')).toBeNull();
  expect(curatedStayWebsite(stay, 'NO')).toBeNull();
  expect(
    curatedStayWebsite({ ...stay, formattedAddress: 'Wrong Street, Stockholm' }, 'SE'),
  ).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'SE')).toBeNull();
  const outsideStockholm = {
    ...stay,
    formattedAddress: entry.address.replace('Stockholm', 'Gothenburg'),
  };
  expect(curatedStayWebsite(outsideStockholm, 'SE')).toBeNull();
});

// A city catalogue is independent of the existing Stockholm matches.
it.each([
  {
    name: 'Gothia Towers',
    address: 'Mässans gata 24, 412 51 Göteborg, Sweden',
    file: 'Gothia Towers.jpg',
    website: 'https://en.gothiatowers.com/',
  },
  {
    name: 'Hôtel Eggers',
    address: 'Drottningtorget 2-4, 411 03 Göteborg, Sweden',
    file: 'Façade of Hotel Eggers in Gothenburg 1.jpg',
    website: 'https://hoteleggers.se/en/about-us/how-to-find-us/',
  },
  {
    name: 'Clarion Hotel Post',
    address: 'Drottningtorget 10, 411 03 Göteborg, Sweden',
    file: 'Entrance to Clarion Hotel Post in Gothenburg 1.jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/gothenburg/clarion-hotel-post/',
  },
  {
    name: 'Scandic Europa',
    address: 'Nils Ericsonsgatan 21, 411 06 Göteborg, Sweden',
    file: 'Nils Ericsonsgatan 21-19 i Göteborg 01.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-europa',
  },
  {
    name: 'Scandic Opalen',
    address: 'Engelbrektsgatan 73, 412 52 Göteborg, Sweden',
    file: 'Goteborg Scandic Opalen.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-opalen',
  },
])('matches the Gothenburg exterior and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'SE')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'SE')).toBe(entry.website);
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: entry.address.replace('Göteborg', 'Gothenburg') },
      'SE',
    ),
  ).toBe(entry.file);
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: entry.address.replace('Göteborg', 'Stockholm') },
      'SE',
    ),
  ).toBeNull();
  expect(curatedExteriorFile({ ...stay, accommodationType: 'HOSTEL' }, 'SE')).toBeNull();
});

it('does not confuse Eggers and Clarion Post on the same square', () => {
  const stay = { ...hotel, name: 'Hotel Eggers', formattedAddress: 'Drottningtorget 10, Göteborg' };
  expect(curatedExteriorFile(stay, 'SE')).toBeNull();
  expect(curatedStayWebsite(stay, 'SE')).toBeNull();
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Drottningtorget, Göteborg' }, 'SE'),
  ).toBe('Façade of Hotel Eggers in Gothenburg 1.jpg');
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Drottningtorget 2–4, Göteborg' }, 'SE'),
  ).toBe('Façade of Hotel Eggers in Gothenburg 1.jpg');
});

it('does not assign Gothia Towers photography to Upper House', () => {
  const stay = { ...hotel, name: 'Upper House', formattedAddress: 'Mässans gata 24, Göteborg' };
  expect(curatedExteriorFile(stay, 'SE')).toBeNull();
  expect(curatedStayWebsite(stay, 'SE')).toBeNull();
});

it('checks Gothenburg file credits before showing the property exterior', async () => {
  const stay = {
    ...hotel,
    name: 'Hotel Eggers',
    formattedAddress: 'Drottningtorget 2-4, Göteborg',
    coordinates: undefined,
  };
  const page = {
    title: 'File:Façade of Hotel Eggers in Gothenburg 1.jpg',
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/9/9c/Hotel.jpg',
        extmetadata: metadata,
      },
    ],
  };
  const request = vi.fn().mockResolvedValue(reply([page]));
  const result = await findStayExteriorPhotos([stay], 'sv', 'SE', undefined, request);
  expect(result.get(stay.key)?.author).toBe('Creator');
  expect(result.get(stay.key)?.file).toBe('Façade_of_Hotel_Eggers_in_Gothenburg_1.jpg');
  const restricted = vi.fn().mockResolvedValue(
    reply([
      {
        ...page,
        imageinfo: [
          {
            ...page.imageinfo[0],
            extmetadata: { ...metadata, Restrictions: { value: 'Restricted' } },
          },
        ],
      },
    ]),
  );
  expect((await findStayExteriorPhotos([stay], 'sv', 'SE', undefined, restricted)).size).toBe(0);
});

// The Malmö catalogue uses the same strict identity checks as Gothenburg.
it.each([
  {
    name: 'Mayfair Hotel Tunneln',
    address: 'Adelgatan 4, Malmö, Sweden',
    file: 'Entrance to Tunneln hotel on Adelgatan, Malmö.jpg',
    website: null,
  },
  {
    name: 'Clarion Hotel Malmö Live',
    address: 'Dag Hammarskjölds torg 2, Malmö, Sweden',
    file: 'Clarion Hotel Malmö Live (17018821194).jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/malmo/clarion-hotel-malmo-live/',
  },
  {
    name: 'Scandic Triangeln',
    address: 'Triangeln 2, Malmö, Sweden',
    file: 'Scandic Hotell Triangeln.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-triangeln',
  },
  {
    name: 'Scandic Kramer',
    address: 'Stortorget 7, Malmö, Sweden',
    file: 'Kramer4.jpg',
    website: 'https://www.scandichotels.com/en/hotels/scandic-kramer',
  },
  {
    name: 'Elite Hotel Savoy',
    address: 'Norra Vallgatan 62, Malmö, Sweden',
    file: 'Hotel Savoy, Malmö.jpg',
    website: 'https://www.elite.se/en/hotels/malmo/elite-hotel-savoy/',
  },
  {
    name: 'Elite Plaza Hotel',
    address: 'Gustav Adolfs torg 49, Malmö, Sweden',
    file: 'Elite Plaza Hotel, Malmo.JPG',
    website: 'https://www.elite.se/en/hotels/malmo/elite-plaza-hotel-malmo/',
  },
  {
    name: 'Comfort Hotel Malmö',
    address: 'Carlsgatan 10 c, Malmö, Sweden',
    file: 'Comfort Hotel Malmö (02).jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/malmo/comfort-hotel-malmo/',
  },
  {
    name: 'Malmö Arena Hotel',
    address: 'Hyllie Boulevard 12, Malmö, Sweden',
    file: 'Malmö Arena Hotel.jpg',
    website: 'https://malmoarenahotel.com/en/practical-information/',
  },
  {
    name: 'Home Hotel Temperance',
    address: 'Engelbrektsgatan 16, Malmö, Sweden',
    file: 'Clarion Collection Hotel Temperance.jpg',
    website: 'https://www.strawberryhotels.com/hotels/sweden/malmo/home-hotel-temperance/',
  },
])('matches the Malmö exterior and reviewed website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'SE')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'SE')).toBe(entry.website);
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: entry.address.replace(', Malmö', ', Malmo') },
      'SE',
    ),
  ).toBe(entry.file);
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: entry.address.replace(', Malmö', ', Gothenburg') },
      'SE',
    ),
  ).toBeNull();
  expect(curatedExteriorFile(stay, 'DK')).toBeNull();
  expect(curatedExteriorFile({ ...stay, accommodationType: 'HOSTEL' }, 'SE')).toBeNull();
});

it('does not confuse Scandic Kramer and Scandic Stortorget on the same square', () => {
  const stay = { ...hotel, name: 'Scandic Kramer', formattedAddress: 'Stortorget 7, Malmö' };
  expect(curatedExteriorFile(stay, 'SE')).toBe('Kramer4.jpg');
  expect(curatedExteriorFile({ ...stay, name: 'Scandic Stortorget' }, 'SE')).toBeNull();
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Stortorget 15, Malmö' }, 'SE'),
  ).toBeNull();
});

it('accepts verified Comfort Hotel Malmö house-number formats only', () => {
  const stay = { ...hotel, name: 'Comfort Hotel Malmo', formattedAddress: 'Carlsgatan 10C, Malmö' };
  expect(curatedExteriorFile(stay, 'SE')).toBe('Comfort Hotel Malmö (02).jpg');
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Carlsgatan 10 A, Malmö' }, 'SE'),
  ).toBeNull();
  expect(curatedExteriorFile({ ...stay, formattedAddress: 'Carlsgatan, Malmö' }, 'SE')).toBe(
    'Comfort Hotel Malmö (02).jpg',
  );
});

it('recognizes the Temperance rebrand only at its verified Malmö address', () => {
  const stay = {
    ...hotel,
    name: 'Clarion Collection Hotel Temperance',
    formattedAddress: 'Engelbrektsgatan 16, Malmö',
  };
  expect(curatedExteriorFile(stay, 'SE')).toBe('Clarion Collection Hotel Temperance.jpg');
  expect(curatedStayWebsite(stay, 'SE')).toBe(
    'https://www.strawberryhotels.com/hotels/sweden/malmo/home-hotel-temperance/',
  );
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Engelbrektsgatan 73, Göteborg' }, 'SE'),
  ).toBeNull();
});

it.each([
  [
    'Clarion Hotel Malmö Live',
    'Dag Hammarskjölds torg 2, Malmö',
    'Clarion Hotel Malmö Live (17018821194).jpg',
    'CC BY 2.0',
    'by/2.0',
  ],
  [
    'Elite Hotel Savoy',
    'Norra Vallgatan 62, Malmö',
    'Hotel Savoy, Malmö.jpg',
    'CC BY-SA 3.0',
    'by-sa/3.0',
  ],
  [
    'Mayfair Hotel Tunneln',
    'Adelgatan 4, Malmö',
    'Entrance to Tunneln hotel on Adelgatan, Malmö.jpg',
    'CC BY 4.0',
    'by/4.0',
  ],
])('checks commercial licence metadata for %s', async (name, address, filename, licence, path) => {
  const stay = { ...hotel, name, formattedAddress: address, coordinates: undefined };
  const page = {
    title: `File:${filename}`,
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Hotel.jpg',
        extmetadata: {
          ...metadata,
          LicenseShortName: { value: licence },
          LicenseUrl: { value: `https://creativecommons.org/licenses/${path}/` },
        },
      },
    ],
  };
  const request = vi.fn().mockResolvedValue(reply([page]));
  const results = await findStayExteriorPhotos([stay], 'sv', 'SE', undefined, request);
  expect(results.get(stay.key)?.license).toBe(path);
});

// The Berlin entries must not leak into unrelated countries, cities or hotel branches.
it.each([
  {
    name: 'Park Inn by Radisson Berlin Alexanderplatz',
    address: 'Alexanderplatz 7, Berlin, Germany',
    file: 'Park Inn by Radisson Berlin Alexanderplatz.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/park-inn-berlin-alexanderplatz',
  },
  {
    name: 'Hotel Adlon Kempinski Berlin',
    address: 'Unter den Linden 77, Berlin, Germany',
    file: '(20250604) Hotel Adlon Berlin at Pariser Platz.jpg',
    website: 'https://www.kempinski.com/en/hotel-adlon/overview/hotel-information/location',
  },
  {
    name: 'Motel One Berlin-Alexanderplatz',
    address: 'Grunerstraße 11, Berlin, Germany',
    file: 'Hotel Motel One Berlin-Alexanderplatz.jpg',
    website: 'https://www.motel-one.com/en/hotels/berlin/hotel-berlin-alexanderplatz/',
  },
  {
    name: 'Hampton by Hilton Berlin City Centre Alexanderplatz',
    address: 'Otto-Braun-Straße 69, Berlin, Germany',
    file: 'Hampton by Hilton Berlin City Centre Alexanderplatz Entrance (September 2022).jpg',
    website:
      'https://www.hilton.com/en/hotels/berhxhx-hampton-berlin-city-centre-alexanderplatz/hotel-location/',
  },
  {
    name: 'InterContinental Berlin',
    address: 'Budapester Straße 2, Berlin, Germany',
    file: '2022-07-26-Hotel-Interconti-Berlin.jpg',
    website:
      'https://www.ihg.com/intercontinental/hotels/us/en/berlin/berha/hoteldetail/directions',
  },
  {
    name: 'Steigenberger Hotel Am Kanzleramt',
    address: 'Ella-Trebe-Straße 5, Berlin, Germany',
    file: '2023 Steigenberger Hotel Berlin.jpg',
    website: 'https://hrewards.com/en/steigenberger-hotel-am-kanzleramt-berlin',
  },
  {
    name: 'Hotel Berlin, Berlin',
    address: 'Lützowplatz 17, Berlin, Germany',
    file: 'Luetzowplatz.Hotel.Berlin.Berlin.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-individuals-berlin',
  },
  {
    name: 'Hilton Berlin',
    address: 'Anton-Wilhelm-Amo-Straße 30, Berlin, Germany',
    file: 'Berlin-Gendarmenmarkt, Hilton-Hotel.JPG',
    website: 'https://www.hilton.com/en/hotels/berhitw-hilton-berlin/hotel-location/',
  },
  {
    name: 'Roomers Berlin Steinplatz, Autograph Collection',
    address: 'Steinplatz 4, Berlin, Germany',
    file: 'Charlottenburg Hotel am Steinplatz-001.JPG',
    website:
      'https://www.marriott.com/en-us/hotels/berak-roomers-berlin-steinplatz-autograph-collection/overview/',
  },
])('matches the Berlin exterior and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'DE')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'DE')).toBe(entry.website);
  expect(curatedExteriorFile(stay, 'SE')).toBeNull();
  expect(curatedStayWebsite(stay, 'SE')).toBeNull();
  expect(curatedExteriorFile({ ...stay, accommodationType: 'HOSTEL' }, 'DE')).toBeNull();
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: entry.address.replace(', Berlin', ', Hamburg') },
      'DE',
    ),
  ).toBeNull();
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: entry.address.replace(/\d+, Berlin/u, '999, Berlin') },
      'DE',
    ),
  ).toBeNull();
});

it.each(['Anton-Wilhelm-Amo-Straße', 'Anton-Wilhelm-Amo-Strasse', 'Mohrenstraße', 'Mohrenstrasse'])(
  'matches the Hilton only at its reviewed address on %s',
  (street) => {
    const stay = {
      ...hotel,
      name: 'Hilton Berlin',
      formattedAddress: `${street} 30, 10117 Berlin, Germany`,
    };
    expect(curatedExteriorFile(stay, 'DE')).toBe('Berlin-Gendarmenmarkt, Hilton-Hotel.JPG');
    expect(
      curatedExteriorFile({ ...stay, formattedAddress: `${street} 31, Berlin` }, 'DE'),
    ).toBeNull();
    expect(curatedExteriorFile({ ...stay, name: 'Hampton by Hilton Berlin' }, 'DE')).toBeNull();
  },
);

it('recognizes the previous Hotel am Steinplatz name at the correct building only', () => {
  const stay = {
    ...hotel,
    name: 'Hotel am Steinplatz',
    formattedAddress: 'Steinplatz 4, 10623 Berlin, Germany',
  };
  expect(curatedExteriorFile(stay, 'DE')).toBe('Charlottenburg Hotel am Steinplatz-001.JPG');
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Steinplatz 7, Berlin' }, 'DE'),
  ).toBeNull();
});

it('preserves public domain credits and rejects restricted Berlin exterior files', async () => {
  const stay = {
    ...hotel,
    name: 'Hampton by Hilton Berlin City Centre Alexanderplatz',
    formattedAddress: 'Otto-Braun-Strasse 69, 10178 Berlin',
    coordinates: undefined,
  };
  const page = {
    title: 'File:Hampton by Hilton Berlin City Centre Alexanderplatz Entrance (September 2022).jpg',
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Hotel.jpg',
        extmetadata: {
          Artist: { value: 'Benoît Prieur' },
          LicenseShortName: { value: 'CC0' },
          LicenseUrl: { value: 'https://creativecommons.org/publicdomain/zero/1.0/' },
        },
      },
    ],
  };
  const request = vi.fn().mockResolvedValue(reply([page]));
  const result = await findStayExteriorPhotos([stay], 'de', 'DE', undefined, request);
  expect(result.get(stay.key)?.license).toBe('zero/1.0');
  expect(result.get(stay.key)?.author).toBe('Benoît Prieur');
  const restricted = vi.fn().mockResolvedValue(
    reply([
      {
        ...page,
        imageinfo: [
          {
            ...page.imageinfo[0],
            extmetadata: {
              ...page.imageinfo[0].extmetadata,
              Restrictions: { value: 'Restricted' },
            },
          },
        ],
      },
    ]),
  );
  expect((await findStayExteriorPhotos([stay], 'de', 'DE', undefined, restricted)).size).toBe(0);
});

// Dutch postcode components and hotel identity are independently checked.
it.each([
  {
    name: 'Hotel Jakarta Amsterdam',
    address: 'Javakade 766, 1019 SH Amsterdam, Netherlands',
    file: 'Hotel Jakarta Amsterdam.jpg',
    website: 'https://hoteljakarta.com/contact-and-accessibility/',
  },
  {
    name: 'Anantara Grand Hotel Krasnapolsky Amsterdam',
    address: 'Dam 9, 1012 JS Amsterdam, Netherlands',
    file: 'Hotel Krasnapolsky Amsterdam 2018.jpg',
    website: 'https://www.anantara.com/en/grand-hotel-krasnapolsky-amsterdam?lang=en',
  },
  {
    name: 'InterContinental Amstel Amsterdam',
    address: 'Professor Tulpplein 1, 1018 GX Amsterdam, Netherlands',
    file: 'Amstel Hotel 20150911.jpg',
    website:
      'https://www.ihg.com/intercontinental/hotels/us/en/amsterdam/amsha/hoteldetail/directions',
  },
  {
    name: 'Park Plaza Victoria Amsterdam',
    address: 'Damrak 1-5, 1012 LG Amsterdam, Netherlands',
    file: 'Victoria Hotel Amsterdam.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/park-plaza-victoria-amsterdam',
  },
  {
    name: "De L'Europe Amsterdam",
    address: 'Nieuwe Doelenstraat 2-14, 1012 CP Amsterdam, Netherlands',
    file: "Hôtel de l'Europe.jpg",
    website: 'https://www.deleurope.com/contact/',
  },
  {
    name: 'ibis Amsterdam Centre',
    address: 'Stationsplein 49, 1012 AB Amsterdam, Netherlands',
    file: 'Hotel Ibis, Amsterdam.jpg',
    website: 'https://all.accor.com/hotel/1556/index.en.shtml',
  },
  {
    name: 'ibis Amsterdam Centre Stopera',
    address: 'Valkenburgerstraat 68, 1011 LZ Amsterdam, Netherlands',
    file: 'Ibis Amsterdam Centre Stopera.jpg',
    website: 'https://all.accor.com/hotel/3044/index.en.shtml',
  },
  {
    name: 'Hotel Okura Amsterdam',
    address: 'Ferdinand Bolstraat 333, 1072 LH Amsterdam, Netherlands',
    file: 'Hotel Okura Amsterdam - Amstel Canal.jpg',
    website: 'https://www.okura.nl/contact',
  },
  {
    name: 'Mövenpick Hotel Amsterdam City Centre',
    address: 'Piet Heinkade 11, 1019 BR Amsterdam, Netherlands',
    file: 'Mövenpick Hotel Amsterdam (Q111410214) - 5.jpg',
    website: 'https://movenpick.accor.com/en/hotels/amsterdam/B4I7.html',
  },
  {
    name: 'DoubleTree by Hilton Amsterdam - NDSM Wharf',
    address: 'NDSM-Plein 28, 1033 WB Amsterdam, Netherlands',
    file: 'DoubleTree by Hilton Hotel Amsterdam - NDSM Wharf.jpg',
    website: 'https://www.hilton.com/en/hotels/amsaddi-doubletree-amsterdam-ndsm-wharf/',
  },
  {
    name: 'NH Collection Amsterdam Barbizon Palace',
    address: 'Prins Hendrikkade 59-72, 1012 AD Amsterdam, Netherlands',
    file: 'Barbizon Palace - Amsterdam (NL32) - 2024-11-28 - 1.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-amsterdam-barbizon-palace',
  },
])('matches the Amsterdam exterior and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'NL')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'NL')).toBe(entry.website);
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  expect(curatedExteriorFile({ ...stay, accommodationType: 'HOSTEL' }, 'NL')).toBeNull();
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: entry.address.replace(' Amsterdam,', ' Rotterdam,') },
      'NL',
    ),
  ).toBeNull();
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: entry.address.replace(/\d+(?:-\d+)?,/u, '999,') },
      'NL',
    ),
  ).toBeNull();
});
it('accepts a Dutch postcode without a space and separated street number, but not a conflicting number', () => {
  const stay = {
    ...hotel,
    name: 'NH Collection Amsterdam Barbizon Palace',
    formattedAddress: 'Prins Hendrikkade, 59–72, 1012AD Amsterdam, Netherlands',
  };
  expect(curatedExteriorFile(stay, 'NL')).toBe(
    'Barbizon Palace - Amsterdam (NL32) - 2024-11-28 - 1.jpg',
  );
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: 'Prins Hendrikkade, 999, 1012 AD Amsterdam' },
      'NL',
    ),
  ).toBeNull();
  expect(
    curatedStayWebsite({ ...stay, formattedAddress: 'Prins Hendrikkade, 999, Amsterdam' }, 'NL'),
  ).toBeNull();
});
it('cannot confuse the two ibis properties or a different Hilton branch', () => {
  const stay = {
    ...hotel,
    name: 'ibis Amsterdam Centre',
    formattedAddress: 'Stationsplein 49, 1012 AB Amsterdam',
  };
  expect(curatedExteriorFile(stay, 'NL')).toBe('Hotel Ibis, Amsterdam.jpg');
  expect(curatedExteriorFile({ ...stay, name: 'ibis Amsterdam Centre Stopera' }, 'NL')).toBeNull();
  expect(
    curatedExteriorFile(
      { ...stay, formattedAddress: 'Valkenburgerstraat 68, 1011 LZ Amsterdam' },
      'NL',
    ),
  ).toBeNull();
  const ndsm = {
    ...hotel,
    name: 'DoubleTree by Hilton Amsterdam - NDSM Wharf',
    formattedAddress: 'NDSM-Plein 28, Amsterdam',
  };
  expect(curatedExteriorFile(ndsm, 'NL')).toBe(
    'DoubleTree by Hilton Hotel Amsterdam - NDSM Wharf.jpg',
  );
  expect(
    curatedExteriorFile({ ...ndsm, name: 'DoubleTree by Hilton Amsterdam Centraal Station' }, 'NL'),
  ).toBeNull();
});
it('retains the rebranded Krasnapolsky property identity without matching other NH properties', () => {
  const stay = {
    ...hotel,
    name: 'NH Collection Amsterdam Grand Hotel Krasnapolsky',
    formattedAddress: 'Dam 9, Amsterdam',
  };
  expect(curatedExteriorFile(stay, 'NL')).toBe('Hotel Krasnapolsky Amsterdam 2018.jpg');
  expect(
    curatedExteriorFile({ ...stay, name: 'NH Collection Amsterdam Barbizon Palace' }, 'NL'),
  ).toBeNull();
});
it('checks Amsterdam photo licence and author before display', async () => {
  const stay = {
    ...hotel,
    name: 'Mövenpick Hotel Amsterdam City Centre',
    formattedAddress: 'Piet Heinkade 11, 1019 BR Amsterdam',
    coordinates: undefined,
  };
  const page = {
    title: 'File:Mövenpick Hotel Amsterdam (Q111410214) - 5.jpg',
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Hotel.jpg',
        extmetadata: {
          Artist: { value: 'Hay Kranen' },
          LicenseShortName: { value: 'CC BY 4.0' },
          LicenseUrl: { value: 'https://creativecommons.org/licenses/by/4.0/' },
        },
      },
    ],
  };
  const request = vi.fn().mockResolvedValue(reply([page]));
  const result = await findStayExteriorPhotos([stay], 'nl', 'NL', undefined, request);
  expect(result.get(stay.key)?.license).toBe('by/4.0');
  expect(result.get(stay.key)?.author).toBe('Hay Kranen');
  const restricted = vi.fn().mockResolvedValue(
    reply([
      {
        ...page,
        imageinfo: [
          {
            ...page.imageinfo[0],
            extmetadata: {
              ...page.imageinfo[0].extmetadata,
              Restrictions: { value: 'Restricted' },
            },
          },
        ],
      },
    ]),
  );
  expect((await findStayExteriorPhotos([stay], 'nl', 'NL', undefined, restricted)).size).toBe(0);
});

// Rotterdam must match only the reviewed property in its own city, including website-only entries.
it.each([
  {
    name: 'Hotel New York',
    address: 'Koninginnenhoofd 1, 3072 AD Rotterdam, Netherlands',
    file: 'Hotel New York (Rotterdam) - 2025.jpg',
    website: 'https://hotelnewyork.com/contact/',
  },
  {
    name: 'Hilton Rotterdam',
    address: 'Weena 10, 3012 CM Rotterdam, Netherlands',
    file: 'Rotterdam Hilton 2023 2.jpg',
    website: 'https://www.hilton.com/en/hotels/rtmhitw-hilton-rotterdam/',
  },
  {
    name: 'citizenM Rotterdam',
    address: 'Gelderseplein 50, 3011 WZ Rotterdam, Netherlands',
    file: 'Citizen M hotel @ Rotterdam (30582346335).jpg',
    website: 'https://www.marriott.com/en-us/hotels/rtmcm-citizenm-rotterdam/overview/',
  },
  {
    name: 'NH Atlanta Rotterdam',
    address: 'Aert van Nesstraat 4, 3012 CA Rotterdam, Netherlands',
    file: 'Rotterdam (03.08.2025) 13.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-atlanta-rotterdam',
  },
  {
    name: 'Novotel Rotterdam Brainpark',
    address: 'K.P. van der Mandelelaan 150, 3062 MB Rotterdam, Netherlands',
    file: 'Hotel Novotel Rotterdam Brainpark.jpg',
    website: 'https://all.accor.com/hotel/1134/index.en.shtml',
  },
  {
    name: 'nhow Rotterdam',
    address: 'Wilhelminakade 137, 3072 AP Rotterdam, Netherlands',
    file: 'De Rotterdam, September 2019 - 01.jpg',
    website: 'https://www.nhow-hotels.com/en/nhow-rotterdam/contact',
  },
  {
    name: 'Rotterdam Marriott Hotel',
    address: 'Weena 686, 3012 CN Rotterdam, Netherlands',
    file: 'Millennium Tower aan het Weena in Rotterdam.jpg',
    website: 'https://www.marriott.com/en-us/hotels/rtmmn-rotterdam-marriott-hotel/overview/',
  },
  {
    name: 'DoubleTree by Hilton Rotterdam Centre',
    address: 'Leuvehaven 80, 3011 EA Rotterdam, Netherlands',
    file: 'Inntel Hotels Rotterdam Centre @ Rotterdam (30528104926).jpg',
    website: 'https://www.hilton.com/en/hotels/rtmdtdi-doubletree-rotterdam-centre/',
  },
  {
    name: 'Suite Hotel Pincoffs',
    address: 'Stieltjesstraat 34, 3071 JX Rotterdam, Netherlands',
    file: '2025 Stieltjesstraat, Rotterdam vanaf Halfrond naar Stieltjesplein met Suite Hotel Pincoffs Rotterdam op de hoek.jpg',
    website: 'https://www.hotelpincoffs.nl/en/contact',
  },
  {
    name: 'Room Mate Bruno',
    address: 'Wilhelminakade 52, 3072 AR Rotterdam, Netherlands',
    file: 'Pakhuismeesteren Wilhelminapier Rotterdam 2020.jpg',
    website: 'https://room-matehotels.com/gb/hotel-bruno-rotterdam/',
  },
  {
    name: 'ss Rotterdam',
    address: '3e Katendrechtsehoofd 25, 3072 AM Rotterdam, Netherlands',
    file: 'Rotterdam (ship, 1959) as Hotel.jpg',
    website: 'https://ssrotterdam.com/directions-contact/directions/',
  },
  {
    name: 'Bilderberg Parkhotel Rotterdam',
    address: 'Westersingel 70, 3015 LB Rotterdam, Netherlands',
    file: 'Rotterdam-Parkhotel, Mecanoo 1.jpg',
    website: 'https://www.bilderberg.nl/en/rotterdam/parkhotel-rotterdam/route-contact/',
  },
  {
    name: 'Haven Hotel Rotterdam',
    address: 'Leuvehaven 77, 3011 EA Rotterdam, Netherlands',
    file: null,
    website: 'https://www.hilton.com/en/hotels/rtmccqq-haven-hotel-rotterdam/',
  },
  {
    name: 'Leonardo Hotel Rotterdam Savoy',
    address: 'Hoogstraat 81, 3011 PJ Rotterdam, Netherlands',
    file: null,
    website: 'https://www.leonardo-hotels.com/rotterdam/leonardo-hotel-rotterdam-savoy',
  },
  {
    name: 'Hotel Breitner',
    address: 'Breitnerstraat 23, 3015 XA Rotterdam, Netherlands',
    file: null,
    website: 'https://hotelbreitner.nl/?lang=en',
  },
])('matches the Rotterdam record and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'NL')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'NL')).toBe(entry.website);
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'NL')).toBeNull();
  const wrongCity = {
    ...stay,
    formattedAddress: entry.address.replace(' Rotterdam,', ' Amsterdam,'),
  };
  expect(curatedExteriorFile(wrongCity, 'NL')).toBeNull();
  expect(curatedStayWebsite(wrongCity, 'NL')).toBeNull();
  const wrongNumber = { ...stay, formattedAddress: entry.address.replace(/\d+,/u, '999,') };
  expect(curatedExteriorFile(wrongNumber, 'NL')).toBeNull();
  expect(curatedStayWebsite(wrongNumber, 'NL')).toBeNull();
});

it('does not confuse the two rebranded hotels on Leuvehaven', () => {
  const inntel = {
    ...hotel,
    name: 'Inntel Hotels Rotterdam Centre',
    formattedAddress: 'Leuvehaven 80, 3011 EA Rotterdam',
  };
  const mainport = {
    ...hotel,
    name: 'Mainport Hotel Rotterdam',
    formattedAddress: 'Leuvehaven 77, 3011 EA Rotterdam',
  };
  expect(curatedExteriorFile(inntel, 'NL')).toBe(
    'Inntel Hotels Rotterdam Centre @ Rotterdam (30528104926).jpg',
  );
  expect(curatedStayWebsite(inntel, 'NL')).toBe(
    'https://www.hilton.com/en/hotels/rtmdtdi-doubletree-rotterdam-centre/',
  );
  expect(curatedExteriorFile(mainport, 'NL')).toBeNull();
  expect(curatedStayWebsite(mainport, 'NL')).toBe(
    'https://www.hilton.com/en/hotels/rtmccqq-haven-hotel-rotterdam/',
  );
  expect(
    curatedStayWebsite({ ...mainport, formattedAddress: inntel.formattedAddress }, 'NL'),
  ).toBeNull();
  expect(
    curatedExteriorFile({ ...inntel, formattedAddress: mainport.formattedAddress }, 'NL'),
  ).toBeNull();
});
it('does not confuse Hilton and Marriott on Weena or the two hotels on Wilhelminakade', () => {
  const hilton = { ...hotel, name: 'Hilton Rotterdam', formattedAddress: 'Weena 10, Rotterdam' };
  expect(curatedExteriorFile(hilton, 'NL')).toBe('Rotterdam Hilton 2023 2.jpg');
  expect(
    curatedExteriorFile({ ...hilton, formattedAddress: 'Weena 686, Rotterdam' }, 'NL'),
  ).toBeNull();
  const nhow = {
    ...hotel,
    name: 'nhow Rotterdam',
    formattedAddress: 'Wilhelminakade, 137, 3072AP Rotterdam',
  };
  expect(curatedExteriorFile(nhow, 'NL')).toBe('De Rotterdam, September 2019 - 01.jpg');
  expect(
    curatedExteriorFile({ ...nhow, formattedAddress: 'Wilhelminakade, 52, Rotterdam' }, 'NL'),
  ).toBeNull();
  expect(curatedExteriorFile({ ...nhow, name: 'Room Mate Bruno' }, 'NL')).toBeNull();
});
it('matches only the moored ss Rotterdam hotel and preserves credit metadata', async () => {
  const stay = {
    ...hotel,
    name: 'ss Rotterdam',
    formattedAddress: '3e Katendrechtsehoofd 25, 3072 AM Rotterdam',
    coordinates: undefined,
  };
  const page = {
    title: 'File:Rotterdam (ship, 1959) as Hotel.jpg',
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Hotel.jpg',
        extmetadata: {
          Artist: { value: 'Thomas Dahlstrøm Nielsen' },
          LicenseShortName: { value: 'CC BY 4.0' },
          LicenseUrl: { value: 'https://creativecommons.org/licenses/by/4.0/' },
        },
      },
    ],
  };
  const request = vi.fn().mockResolvedValue(reply([page]));
  const result = await findStayExteriorPhotos([stay], 'nl', 'NL', undefined, request);
  expect(result.get(stay.key)?.license).toBe('by/4.0');
  expect(result.get(stay.key)?.author).toBe('Thomas Dahlstrøm Nielsen');
  expect(curatedExteriorFile({ ...stay, name: 'Rotterdam Cruise Terminal' }, 'NL')).toBeNull();
  expect(curatedExteriorFile({ ...stay, accommodationType: 'HOSTEL' }, 'NL')).toBeNull();
});

// Verify each reviewed property, official website, city boundary and address guard.
it.each([
  {
    name: 'NH Den Haag',
    address: 'Prinses Margrietplantsoen 100, 2595 BR The Hague, Netherlands',
    file: 'NH Den Haag Entrance.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-den-haag/map',
    locality: null,
  },
  {
    name: 'Leonardo Hotel Den Haag Babylon',
    address: 'Bezuidenhoutseweg 53, 2594 AC The Hague, Netherlands',
    file: 'Hampshire Hotel - Babylon Den Haag.jpg',
    website: 'https://www.leonardo-hotels.com/the-hague/leonardo-hotel-den-haag-babylon',
    locality: null,
  },
  {
    name: 'TRIBE Den Haag Centraal',
    address: 'Spui 180, 2511 BW The Hague, Netherlands',
    file: 'Mercure Hotel Spui The Hague 2020 2.jpg',
    website: 'https://all.accor.com/hotel/1317/index.en.shtml',
    locality: null,
  },
  {
    name: 'Hilton The Hague',
    address: 'Zeestraat 35, 2518 AA The Hague, Netherlands',
    file: 'Hilton Den Haag.JPG',
    website: 'https://www.hilton.com/en/hotels/amshhhi-hilton-the-hague/',
    locality: null,
  },
  {
    name: 'voco The Hague',
    address: 'Kneuterdijk 8, 2514 EN The Hague, Netherlands',
    file: 'Hotel Voco, Den Haag.jpg',
    website: 'https://thehague.vocohotels.com/',
    locality: null,
  },
  {
    name: 'Hotel Indigo The Hague - Palace Noordeinde',
    address: 'Noordeinde 33, 2514 GC The Hague, Netherlands',
    file: 'Noordeinde 33 The Hague 2020.jpg',
    website: 'https://thehague.hotelindigo.com/en/contact-en/',
    locality: null,
  },
  {
    name: 'Grand Hotel Amrâth Kurhaus',
    address: 'Gevers Deynootplein 30, 2586 CK The Hague, Netherlands',
    file: "Kurhaus Hotel in stadsdeel Scheveningen, 's-Gravenhage Augustus 2016 B.jpg",
    website: 'https://www.amrathkurhaus.com/en/contact',
    locality: 'Scheveningen',
  },
  {
    name: 'Hotel Des Indes',
    address: 'Lange Voorhout 54-56, 2514 EG The Hague, Netherlands',
    file: 'Hotel des Indes, The Hague.jpg',
    website: 'https://www.hoteldesindesthehague.com/about-us/contact',
    locality: null,
  },
  {
    name: 'Bilderberg Europa Hotel',
    address: 'Zwolsestraat 2, 2587 VJ The Hague, Netherlands',
    file: null,
    website: 'https://www.bilderberg.nl/en/den-haag/europa-hotel-scheveningen/route-contact/',
    locality: 'Scheveningen',
  },
  {
    name: 'Leonardo Royal Hotel Den Haag Promenade',
    address: 'Van Stolkweg 1, 2585 JL The Hague, Netherlands',
    file: null,
    website: 'https://www.leonardo-hotels.com/the-hague/leonardo-royal-hotel-den-haag-promenade',
    locality: null,
  },
  {
    name: 'ibis Den Haag City Centre',
    address: 'Jan Hendrikstraat 10, 2512 GL The Hague, Netherlands',
    file: null,
    website: 'https://all.accor.com/hotel/3701/index.en.shtml',
    locality: null,
  },
  {
    name: 'Inntel Hotels Den Haag Marina Beach',
    address: 'Strandweg 1, 2586 JK The Hague, Netherlands',
    file: null,
    website: 'https://www.inntelhotels.nl/denhaagmarinabeach/en/contact-location/',
    locality: 'Scheveningen',
  },
])('matches the Hague record and website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'NL')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'NL')).toBe(entry.website);
  for (const city of ['Den Haag', "'s-Gravenhage", '’s-Gravenhage', 's-Gravenhage']) {
    expect(
      curatedStayWebsite(
        { ...stay, formattedAddress: entry.address.replace('The Hague', city) },
        'NL',
      ),
    ).toBe(entry.website);
    expect(
      curatedExteriorFile(
        { ...stay, formattedAddress: entry.address.replace('The Hague', city) },
        'NL',
      ),
    ).toBe(entry.file);
  }
  expect(
    curatedStayWebsite(
      { ...stay, formattedAddress: entry.address.replace('The Hague', 'Scheveningen') },
      'NL',
    ),
  ).toBe(entry.locality ? entry.website : null);
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'NL')).toBeNull();
  const wrongCity = { ...stay, formattedAddress: entry.address.replace('The Hague', 'Rotterdam') };
  expect(curatedExteriorFile(wrongCity, 'NL')).toBeNull();
  expect(curatedStayWebsite(wrongCity, 'NL')).toBeNull();
  const wrongNumber = {
    ...stay,
    formattedAddress: entry.address.replace(/\d+(?:-\d+)?,/u, '999,'),
  };
  expect(curatedExteriorFile(wrongNumber, 'NL')).toBeNull();
  expect(curatedStayWebsite(wrongNumber, 'NL')).toBeNull();
});

it('keeps the Mercure and TRIBE names scoped to the verified Spui property', () => {
  const stay = {
    ...hotel,
    name: 'Mercure Hotel Den Haag Central',
    formattedAddress: 'Spui, 180, 2511BW Den Haag',
  };
  expect(curatedExteriorFile(stay, 'NL')).toBe('Mercure Hotel Spui The Hague 2020 2.jpg');
  expect(curatedStayWebsite(stay, 'NL')).toBe('https://all.accor.com/hotel/1317/index.en.shtml');
  expect(curatedExteriorFile({ ...stay, formattedAddress: 'Spui 181, Den Haag' }, 'NL')).toBeNull();
});

// Match each reviewed Utrecht property independently, including website-only entries.
it.each([
  {
    name: 'NH Utrecht',
    address: 'Jaarbeursplein 24, 3521 AR Utrecht, Netherlands',
    file: 'NH Hotel Utrecht in november 2026.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-utrecht',
  },
  {
    name: 'Park Plaza Utrecht',
    address: 'Westplein 50, 3531 BL Utrecht, Netherlands',
    file: 'Park Plaza Hotel Utrecht.jpg',
    website: 'https://www.parkplazautrecht.com/contact/',
  },
  {
    name: 'Grand Hotel Karel V',
    address: 'Geertebolwerk 1, 3511 XA Utrecht, Netherlands',
    file: 'Grand-hotel-karel-V-utrecht-2025.jpg',
    website: 'https://www.karelv.nl/en/about-us/location',
  },
  {
    name: 'Hampton by Hilton Utrecht Central Station',
    address: 'Boven Catharijnepoort 4, 3511 WN Utrecht, Netherlands',
    file: 'Hampton Inn Utrecht.jpg',
    website:
      'https://www.hilton.com/en/hotels/amsunhx-hampton-utrecht-central-station/hotel-location/',
  },
  {
    name: 'Van der Valk Hotel Utrecht',
    address: 'Winthontlaan 4-6, 3526 KV Utrecht, Netherlands',
    file: 'VanDerValkUtrecht.jpg',
    website: 'https://www.vandervalkhotelutrecht.com/',
  },
  {
    name: 'Bunk Hotel Utrecht',
    address: 'Catharijnekade 9, 3511 RT Utrecht, Netherlands',
    file: 'Bunk Hotel Utrecht.jpg',
    website: 'https://wearebunk.com/contact/',
  },
  {
    name: 'NH Centre Utrecht',
    address: 'Janskerkhof 10, 3512 BL Utrecht, Netherlands',
    file: 'HotelDesPaysBas.Utrecht.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-centre-utrecht',
  },
  {
    name: 'Anne&Max Boutique Hotel',
    address: 'Domstraat 4, 3512 JB Utrecht, Netherlands',
    file: 'Domstraat 4.JPG',
    website: 'https://www.annemax.nl/en/annemax-boutique-hotel/',
  },
  {
    name: 'Mother Goose Hotel',
    address: 'Ganzenmarkt 26, 3512 GE Utrecht, Netherlands',
    file: 'Ubica Utrecht 2015.JPG',
    website: 'https://www.mothergoosehotel.com/en/contact',
  },
  {
    name: 'Inntel Hotels Utrecht Centre',
    address: 'Smakkelaarshoek 24, 3511 EC Utrecht, Netherlands',
    file: null,
    website: 'https://www.inntelhotels.nl/utrechtcentre/contact-locatie/',
  },
  {
    name: 'ibis Utrecht',
    address: 'Bizetlaan 1, 3533 KC Utrecht, Netherlands',
    file: null,
    website: 'https://www.accor-ena-groups.com/en/hotel/ibis-utrecht/',
  },
  {
    name: 'Eye Hotel',
    address: 'Wijde Begijnestraat 1-3, 3512 AW Utrecht, Netherlands',
    file: null,
    website: 'https://www.eyehotel.nl/en/contact',
  },
  {
    name: 'Court Hotel',
    address: 'Korte Nieuwstraat 14, 3512 NM Utrecht, Netherlands',
    file: null,
    website: 'https://www.courthotel.nl/en/contact',
  },
  {
    name: 'The Nox Hotel',
    address: 'Keistraat 8, 3512 HV Utrecht, Netherlands',
    file: null,
    website: 'https://www.thenoxhotel.com/en/contact',
  },
  {
    name: 'Hotel Beijers',
    address: 'Achter Sint Pieter 140, 3512 HT Utrecht, Netherlands',
    file: null,
    website: 'https://www.hotelbeijers.com/contact/',
  },
])('matches the Utrecht record and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'NL')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'NL')).toBe(entry.website);
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'NL')).toBeNull();
  const wrongCity = {
    ...stay,
    formattedAddress: entry.address.replace(' Utrecht,', ' Amsterdam,'),
  };
  expect(curatedExteriorFile(wrongCity, 'NL')).toBeNull();
  expect(curatedStayWebsite(wrongCity, 'NL')).toBeNull();
  const wrongNumber = {
    ...stay,
    formattedAddress: entry.address.replace(/\d+(?:-\d+)?,/u, '999,'),
  };
  expect(curatedExteriorFile(wrongNumber, 'NL')).toBeNull();
  expect(curatedStayWebsite(wrongNumber, 'NL')).toBeNull();
});

it('distinguishes the NH Utrecht hotels and preserves the verified address of renamed Hotel Simple', () => {
  const tower = {
    ...hotel,
    name: 'NH Utrecht',
    formattedAddress: 'Jaarbeursplein, 24, 3521AR Utrecht',
  };
  const centre = {
    ...hotel,
    name: 'NH Centre Utrecht',
    formattedAddress: 'Janskerkhof, 10, 3512BL Utrecht',
  };
  expect(curatedExteriorFile(tower, 'NL')).toBe('NH Hotel Utrecht in november 2026.jpg');
  expect(curatedExteriorFile(centre, 'NL')).toBe('HotelDesPaysBas.Utrecht.jpg');
  expect(
    curatedExteriorFile({ ...tower, formattedAddress: centre.formattedAddress }, 'NL'),
  ).toBeNull();
  expect(
    curatedExteriorFile({ ...centre, formattedAddress: tower.formattedAddress }, 'NL'),
  ).toBeNull();
  const renamed = { ...hotel, name: 'Hotel Simple', formattedAddress: 'Domstraat 4, Utrecht' };
  expect(curatedExteriorFile(renamed, 'NL')).toBe('Domstraat 4.JPG');
  expect(curatedStayWebsite(renamed, 'NL')).toBe(
    'https://www.annemax.nl/en/annemax-boutique-hotel/',
  );
  expect(
    curatedExteriorFile({ ...renamed, formattedAddress: 'Domplein 4, Utrecht' }, 'NL'),
  ).toBeNull();
});

// Italian records require the exact verified house number and a separate Rome locality.
it.each([
  {
    name: 'InterContinental Rome Ambasciatori Palace',
    address: 'Via Vittorio Veneto 62, 00187 Rome, Italy',
    street: 'Via Vittorio Veneto',
    number: '62',
    postal: '00187',
    file: 'Exterior - InterContinental Rome Ambasciatori Palace.jpg',
    website: 'https://www.ihg.com/intercontinental/hotels/us/en/rome/romra/hoteldetail/directions',
  },
  {
    name: 'Rome Marriott Grand Hotel Flora',
    address: 'Via Vittorio Veneto 191, 00187 Rome, Italy',
    street: 'Via Vittorio Veneto',
    number: '191',
    postal: '00187',
    file: 'Roma - Grand Hotel Flora (41068414830).jpg',
    website:
      'https://www.marriott.com/en-us/hotels/romdt-rome-marriott-grand-hotel-flora/overview/',
  },
  {
    name: 'Hotel de la Ville',
    address: 'Via Sistina 69, 00187 Rome, Italy',
    street: 'Via Sistina',
    number: '69',
    postal: '00187',
    file: 'Hotel De La Ville.jpg',
    website: 'https://www.roccofortehotels.com/hotels-and-resorts/hotel-de-la-ville/',
  },
  {
    name: 'The Westin Excelsior, Rome',
    address: 'Via Vittorio Veneto 125, 00187 Rome, Italy',
    street: 'Via Vittorio Veneto',
    number: '125',
    postal: '00187',
    file: 'Hotel Excelsior in Rome.jpg',
    website: 'https://www.marriott.com/en-us/hotels/romwi-the-westin-excelsior-rome/overview/',
  },
  {
    name: "Hotel d'Inghilterra",
    address: 'Via Bocca di Leone 14, 00187 Rome, Italy',
    street: 'Via Bocca di Leone',
    number: '14',
    postal: '00187',
    file: 'Rom, Häuser in der Straße Via Bocca di Leone.JPG',
    website: 'https://collezione.starhotels.com/en/our-hotels/hotel-d-inghilterra-rome/',
  },
  {
    name: 'Hotel Lunetta',
    address: 'Piazza del Paradiso 68, 00186 Rome, Italy',
    street: 'Piazza del Paradiso',
    number: '68',
    postal: '00186',
    file: 'Albergo Lunetta - Piazza del Paradiso - Rome, Italy - DSC09746.jpg',
    website: 'https://www.hotellunetta.com/location.php',
  },
  {
    name: 'Orient Express La Minerva',
    address: 'Piazza della Minerva 69, 00186 Rome, Italy',
    street: 'Piazza della Minerva',
    number: '69',
    postal: '00186',
    file: 'Minerva hotel in Rome.jpg',
    website:
      'https://www.orient-express.com/en/hotel/europe/italy/rome/la-minerva/orient-express-la-minerva',
  },
  {
    name: 'Hotel de Russie',
    address: 'Via del Babuino 9, 00187 Rome, Italy',
    street: 'Via del Babuino',
    number: '9',
    postal: '00187',
    file: null,
    website: 'https://www.roccofortehotels.com/hotels-and-resorts/hotel-de-russie/',
  },
  {
    name: 'Hassler Roma',
    address: 'Piazza della Trinità dei Monti 6, 00187 Rome, Italy',
    street: 'Piazza della Trinità dei Monti',
    number: '6',
    postal: '00187',
    file: null,
    website: 'https://www.hotelhasslerroma.com/faq/',
  },
  {
    name: 'Sina Bernini Bristol',
    address: 'Piazza Barberini 23, 00187 Rome, Italy',
    street: 'Piazza Barberini',
    number: '23',
    postal: '00187',
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/romab-sina-bernini-bristol-autograph-collection/overview/',
  },
  {
    name: "Boutique Hotel Campo de' Fiori",
    address: 'Via del Biscione 6, 00186 Rome, Italy',
    street: 'Via del Biscione',
    number: '6',
    postal: '00186',
    file: null,
    website: 'https://www.hotelcampodefiori.com/en/location/',
  },
  {
    name: 'Baglioni Hotel Regina',
    address: 'Via Vittorio Veneto 72, 00187 Rome, Italy',
    street: 'Via Vittorio Veneto',
    number: '72',
    postal: '00187',
    file: null,
    website: 'https://rome.baglionihotels.com/contact-us',
  },
  {
    name: 'Hotel Argentina',
    address: 'Via Cavour 47, 00184 Rome, Italy',
    street: 'Via Cavour',
    number: '47',
    postal: '00184',
    file: null,
    website: 'https://www.hotelargentinaroma.com/en/location/',
  },
  {
    name: 'Hotel Viminale',
    address: 'Via Cesare Balbo 31, 00184 Rome, Italy',
    street: 'Via Cesare Balbo',
    number: '31',
    postal: '00184',
    file: null,
    website: 'https://www.hotelviminalerome.com/',
  },
  {
    name: 'Hotel Prati',
    address: 'Via Crescenzio 89, 00193 Rome, Italy',
    street: 'Via Crescenzio',
    number: '89',
    postal: '00193',
    file: null,
    website: 'https://www.hotelprati.com/dove-siamo/?flag=EN',
  },
  {
    name: 'The St. Regis Rome',
    address: 'Via Vittorio Emanuele Orlando 3, 00185 Rome, Italy',
    street: 'Via Vittorio Emanuele Orlando',
    number: '3',
    postal: '00185',
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/romxr-the-st-regis-rome/overview/',
  },
  {
    name: 'Hotel Imperiale',
    address: 'Via Vittorio Veneto 24, 00187 Rome, Italy',
    street: 'Via Vittorio Veneto',
    number: '24',
    postal: '00187',
    file: null,
    website: 'https://www.hotelimperialeroma.it/en',
  },
  {
    name: 'FH55 Grand Hotel Palatino',
    address: 'Via Cavour 213/m, 00184 Rome, Italy',
    street: 'Via Cavour',
    number: '213/m',
    postal: '00184',
    file: null,
    website: 'https://www.fhhotelgroup.it/en/grand-hotel-palatino-roma/contact-us',
  },
])('matches the Rome record and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'IT')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'IT')).toBe(entry.website);
  for (const city of ['Roma', 'Roma RM', 'Rome (RM)', 'Roma Capitale']) {
    const split = {
      ...stay,
      formattedAddress: `${entry.street}, ${entry.number}, ${entry.postal} ${city}, Italy`,
    };
    expect(curatedExteriorFile(split, 'IT')).toBe(entry.file);
    expect(curatedStayWebsite(split, 'IT')).toBe(entry.website);
  }
  expect(curatedExteriorFile(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'IT')).toBeNull();
  for (const address of [
    `${entry.street} 999, Rome`,
    `${entry.street}, 999, Roma`,
    `${entry.street}, Roma`,
    `${entry.street} ${entry.number}, Milan`,
    `${entry.street} ${entry.number}, Metropolitan City of Rome`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
  }
});

it('separates the Via Veneto hotels at independently verified numbers', () => {
  const stay = {
    ...hotel,
    name: 'Rome Marriott Grand Hotel Flora',
    formattedAddress: 'Via Veneto, 191, Roma RM',
  };
  expect(curatedExteriorFile(stay, 'IT')).toBe('Roma - Grand Hotel Flora (41068414830).jpg');
  expect(
    curatedExteriorFile({ ...stay, formattedAddress: 'Via Veneto, 125, Roma RM' }, 'IT'),
  ).toBeNull();
  expect(curatedStayWebsite({ ...stay, name: 'The Westin Excelsior Rome' }, 'IT')).toBeNull();
});

it('does not make unreviewed Commons requests for Italy even when coordinates are present', async () => {
  const stay = { ...hotel, name: 'Hotel Prati', formattedAddress: 'Via Crescenzio 89, Roma' };
  const request = vi.fn();
  expect((await findStayExteriorPhotos([stay], 'it', 'IT', undefined, request)).size).toBe(0);
  expect(request).not.toHaveBeenCalled();
  expect(curatedStayWebsite(stay, 'IT')).toBe('https://www.hotelprati.com/dove-siamo/?flag=EN');
});

it('checks curated Italian credits without falling back to unreviewed discovery if metadata is invalid', async () => {
  const stay = { ...hotel, name: 'Hotel de la Ville', formattedAddress: 'Via Sistina 69, Roma' };
  const page = {
    title: 'File:Hotel De La Ville.jpg',
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Hotel.jpg',
        extmetadata: metadata,
      },
    ],
  };
  const request = vi.fn().mockResolvedValue(reply([page]));
  expect(
    (await findStayExteriorPhotos([stay], 'it', 'IT', undefined, request)).get(stay.key)?.license,
  ).toBe('by-sa/4.0');
  expect(request).toHaveBeenCalledTimes(1);
  request.mockClear();
  request.mockResolvedValue(
    reply([
      {
        ...page,
        imageinfo: [
          {
            ...page.imageinfo[0],
            extmetadata: { ...metadata, Restrictions: { value: 'Restricted' } },
          },
        ],
      },
    ]),
  );
  expect((await findStayExteriorPhotos([stay], 'it', 'IT', undefined, request)).size).toBe(0);
  expect(request).toHaveBeenCalledTimes(1);
});

// Milan must match the property name and exact address, and never broaden Italy discovery.
it.each([
  {
    name: 'Park Hyatt Milan',
    address: 'Via Tommaso Grossi 1, 20121 Milan, Italy',
    street: 'Via Tommaso Grossi',
    number: '1',
    postal: '20121',
    file: 'Park Hyatt Milan.JPG',
    website: 'https://www.hyatt.com/park-hyatt/en-US/milph-park-hyatt-milan/hotel-info',
  },
  {
    name: 'Grand Hotel et de Milan',
    address: 'Via Manzoni 29, 20121 Milan, Italy',
    street: 'Via Manzoni',
    number: '29',
    postal: '20121',
    file: null,
    website: 'https://www.grandhoteletdemilan.it/en/f/location-and-contacts.html',
  },
  {
    name: 'Excelsior Hotel Gallia',
    address: "Piazza Duca d'Aosta 9, 20124 Milan, Italy",
    street: "Piazza Duca d'Aosta",
    number: '9',
    postal: '20124',
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/millc-excelsior-hotel-gallia-a-luxury-collection-hotel-milan/overview/',
  },
  {
    name: 'Hotel Principe di Savoia',
    address: 'Piazza della Repubblica 17, 20124 Milan, Italy',
    street: 'Piazza della Repubblica',
    number: '17',
    postal: '20124',
    file: null,
    website: 'https://www.dorchestercollection.com/it/milan/hotel-principe-di-savoia',
  },
  {
    name: 'Palazzo Cordusio Gran Meliá',
    address: 'Piazza Cordusio 2, 20123 Milan, Italy',
    street: 'Piazza Cordusio',
    number: '2',
    postal: '20123',
    file: null,
    website: 'https://www.melia.com/en/hotels/italy/milan/palazzo-cordusio-gran-melia',
  },
  {
    name: 'Palazzo Touring Club Milan, A Radisson Collection Hotel',
    address: 'Corso Italia 10, 20122 Milan, Italy',
    street: 'Corso Italia',
    number: '10',
    postal: '20122',
    file: null,
    website:
      'https://www.radissonhotels.com/en-us/hotels/radisson-collection-milan-palazzo-touring-club',
  },
  {
    name: 'Casa Baglioni Milan',
    address: 'Via dei Giardini 21, 20121 Milan, Italy',
    street: 'Via dei Giardini',
    number: '21',
    postal: '20121',
    file: null,
    website: 'https://milan.baglionihotels.com/it/camere',
  },
  {
    name: 'Hotel Amico',
    address: 'Via Varesina 214, 20156 Milan, Italy',
    street: 'Via Varesina',
    number: '214',
    postal: '20156',
    file: null,
    website: 'https://www.hotelamicomilano.eu/',
  },
  {
    name: 'Hotel Auriga',
    address: 'Via Giovanni Battista Pirelli 7, 20124 Milan, Italy',
    street: 'Via Giovanni Battista Pirelli',
    number: '7',
    postal: '20124',
    file: null,
    website: 'https://www.auriga-milano.com/',
  },
  {
    name: 'Hotel Berna',
    address: 'Via Napo Torriani 18, 20124 Milan, Italy',
    street: 'Via Napo Torriani',
    number: '18',
    postal: '20124',
    file: null,
    website: 'https://uvethotels.com/hotelberna/en/contacts/',
  },
  {
    name: 'Hotel Regina',
    address: 'Via Cesare Correnti 13, 20123 Milan, Italy',
    street: 'Via Cesare Correnti',
    number: '13',
    postal: '20123',
    file: null,
    website: 'https://www.hotelregina.it/en/where-we-are/',
  },
  {
    name: 'Hotel Manzoni',
    address: 'Via Santo Spirito 20, 20121 Milan, Italy',
    street: 'Via Santo Spirito',
    number: '20',
    postal: '20121',
    file: null,
    website: 'https://hotelmanzoni.com/contatti/',
  },
  {
    name: 'Sina De La Ville',
    address: 'Via Hoepli 6, 20121 Milan, Italy',
    street: 'Via Hoepli',
    number: '6',
    postal: '20121',
    file: null,
    website: 'https://www.sinahotels.com/en/h/sina-de-la-ville-milan/location.html',
  },
  {
    name: 'Hotel Spadari al Duomo',
    address: 'Via Spadari 11, 20123 Milan, Italy',
    street: 'Via Spadari',
    number: '11',
    postal: '20123',
    file: null,
    website: 'https://www.spadarihotel.com/en/contact-us/',
  },
  {
    name: 'Rosa Grand Milano',
    address: 'Piazza Fontana 3, 20122 Milan, Italy',
    street: 'Piazza Fontana',
    number: '3',
    postal: '20122',
    file: null,
    website: 'https://collezione.starhotels.com/en/our-hotels/rosa-grand-milan/contacts.html',
  },
  {
    name: 'Tivoli President Milano',
    address: 'Largo Augusto 10, 20122 Milan, Italy',
    street: 'Largo Augusto',
    number: '10',
    postal: '20122',
    file: null,
    website: 'https://www.tivolihotels.com/en/tivoli-president-milano-hotel',
  },
  {
    name: 'The Westin Palace, Milan',
    address: 'Piazza della Repubblica 20, 20124 Milan, Italy',
    street: 'Piazza della Repubblica',
    number: '20',
    postal: '20124',
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/milwi-the-westin-palace-milan/overview/?EM=DNM_WESTINPALACEMILAN.COM',
  },
])('matches the Milan record and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'IT')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'IT')).toBe(entry.website);
  for (const city of ['Milano', 'Milano MI', 'Milan (MI)', 'Milan MI']) {
    const split = {
      ...stay,
      formattedAddress: `${entry.street}, ${entry.number}, ${entry.postal} ${city}, Italy`,
    };
    expect(curatedExteriorFile(split, 'IT')).toBe(entry.file);
    expect(curatedStayWebsite(split, 'IT')).toBe(entry.website);
  }
  expect(curatedExteriorFile(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'IT')).toBeNull();
  for (const address of [
    `${entry.street} 999, Milan`,
    `${entry.street}, 999, Milano`,
    `${entry.street}, Milano`,
    `${entry.street} ${entry.number}, Rome`,
    `${entry.street} ${entry.number}, Metropolitan City of Milan`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
  }
});

it('uses the verified new Tivoli website for the exact former NH Collection address', () => {
  const stay = {
    ...hotel,
    name: 'NH Collection Milano President',
    formattedAddress: 'Largo Augusto, 10, Milano MI',
  };
  expect(curatedStayWebsite(stay, 'IT')).toBe(
    'https://www.tivolihotels.com/en/tivoli-president-milano-hotel',
  );
  expect(curatedExteriorFile(stay, 'IT')).toBeNull();
  expect(
    curatedStayWebsite({ ...stay, formattedAddress: 'Largo Augusto, 11, Milano MI' }, 'IT'),
  ).toBeNull();
});

// Florence checks the exact city and building, preserving the existing Italian photo safeguards.
it.each([
  {
    name: 'Porta Rossa Hotel Firenze, Colbert Collection',
    address: 'Via Porta Rossa 19, 50123 Florence, Italy',
    street: 'Via Porta Rossa',
    number: '19',
    postal: '50123',
    file: 'Palazzo Bartolini Torrigiani, esterno 02.jpg',
    website: 'https://www.nh-collection.com/en/hotel/porta-rossa-hotel-firenze-colbert-collection',
  },
  {
    name: 'Helvetia & Bristol Firenze',
    address: 'Via dei Pescioni 2, 50123 Florence, Italy',
    street: 'Via dei Pescioni',
    number: '2',
    postal: '50123',
    file: "Via degli Strozzi angolo via dei pescioni 2, palazzo dell'hotel helvetia & bristol, 01.jpg",
    website:
      'https://collezione.starhotels.com/en/our-hotels/helvetia-and-bristol-florence/hotel.html',
  },
  {
    name: 'Hotel Roma',
    address: 'Piazza Santa Maria Novella 8, 50123 Florence, Italy',
    street: 'Piazza Santa Maria Novella',
    number: '8',
    postal: '50123',
    file: 'Firenze Hotel Roma Esterno.jpg',
    website:
      'https://www.hotelromaflorence.com/en/florence-hotel-4-stars-firenze-italy/4-star-hotel-historic-center-florence',
  },
  {
    name: 'Hotel Savoy',
    address: 'Piazza della Repubblica 7, 50123 Florence, Italy',
    street: 'Piazza della Repubblica',
    number: '7',
    postal: '50123',
    file: 'Piazza della repubblica 7, palazzo savoia 01.jpg',
    website: 'https://www.roccofortehotels.com/hotels-and-resorts/hotel-savoy/',
  },
  {
    name: 'Rivoli Boutique Hotel',
    address: 'Via della Scala 33, 50123 Florence, Italy',
    street: 'Via della Scala',
    number: '33',
    postal: '50123',
    file: 'Via della Scala 33, hotel rivoli, esterno 01.jpg',
    website: 'https://hotelrivoli.it/en/contacts/',
  },
  {
    name: 'Hotel Palazzo Guadagni',
    address: 'Piazza Santo Spirito 9, 50125 Florence, Italy',
    street: 'Piazza Santo Spirito',
    number: '9',
    postal: '50125',
    file: 'Piazza di Santo Spirito 9-10, casa e palazzo guadagni 01.jpg',
    website: 'https://www.palazzoguadagni.com/en/hotel-palazzo-guadagni-contact-en/',
  },
  {
    name: 'Hotel Palazzo dal Borgo',
    address: 'Via della Scala 6, 50123 Florence, Italy',
    street: 'Via della Scala',
    number: '6',
    postal: '50123',
    file: 'Via della scala 6, palazzo dal borgo, 01.jpg',
    website: 'https://www.hotelpalazzodalborgo.it/en/philosophy-palazzo-dal-borgo-florence/',
  },
  {
    name: 'Hotel Berchielli',
    address: 'Lungarno degli Acciaiuoli 14, 50123 Florence, Italy',
    street: 'Lungarno degli Acciaiuoli',
    number: '14',
    postal: '50123',
    file: 'Lungarno acciaiuoli 14, albergo berchielli 01.JPG',
    website: 'https://www.berchielli.it/en/hotel-lungarno-acciaiuoli',
  },
  {
    name: 'Hotel Santa Maria Novella',
    address: 'Piazza Santa Maria Novella 1, 50123 Florence, Italy',
    street: 'Piazza Santa Maria Novella',
    number: '1',
    postal: '50123',
    file: "Piazza Santa Maria Novella 1-2-3-4-5, palazzo dell'albergo Santa Maria Novella, 02.jpg",
    website: 'https://www.hotelsantamarianovella.it/en/hotel-florence/hotel-florence',
  },
  {
    name: 'Hotel Balestri',
    address: 'Piazza Mentana 7, 50122 Florence, Italy',
    street: 'Piazza Mentana',
    number: '7',
    postal: '50122',
    file: 'Firenze, piazza mentana, albergo balestri.jpg',
    website: 'https://www.hotel-balestri.it/en',
  },
  {
    name: 'Grand Hotel Baglioni',
    address: "Piazza dell'Unità Italiana 6, 50123 Florence, Italy",
    street: "Piazza dell'Unità Italiana",
    number: '6',
    postal: '50123',
    file: 'Grand Hotel Baglioni 775.JPG',
    website: 'https://www.hotelbaglioni.it/en/location-e-contacts.html',
  },
  {
    name: 'The Excelsior, a Luxury Collection Hotel, Florence',
    address: 'Piazza Ognissanti 3, 50123 Florence, Italy',
    street: 'Piazza Ognissanti',
    number: '3',
    postal: '50123',
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/flrhe-the-excelsior-a-luxury-collection-hotel-florence/overview/',
  },
  {
    name: 'Hotel degli Orafi',
    address: 'Lungarno degli Archibusieri 4, 50122 Florence, Italy',
    street: 'Lungarno degli Archibusieri',
    number: '4',
    postal: '50122',
    file: null,
    website: 'https://hotelorafi.it/contacts/',
  },
  {
    name: 'Grand Hotel Minerva',
    address: 'Piazza Santa Maria Novella 16, 50123 Florence, Italy',
    street: 'Piazza Santa Maria Novella',
    number: '16',
    postal: '50123',
    file: null,
    website: 'https://grandhotelminerva.com/art-at-grand-hotel-minerva/',
  },
  {
    name: 'Plaza Hotel Lucchesi',
    address: 'Lungarno della Zecca Vecchia 38, 50122 Florence, Italy',
    street: 'Lungarno della Zecca Vecchia',
    number: '38',
    postal: '50122',
    file: null,
    website: 'https://www.hotelplazalucchesi.it/en/',
  },
  {
    name: 'River Hotel & Spa',
    address: 'Lungarno della Zecca Vecchia 18, 50122 Florence, Italy',
    street: 'Lungarno della Zecca Vecchia',
    number: '18',
    postal: '50122',
    file: null,
    website: 'https://www.hotelriver.com/',
  },
  {
    name: "Hotel L'Orologio",
    address: 'Piazza Santa Maria Novella 24, 50123 Florence, Italy',
    street: 'Piazza Santa Maria Novella',
    number: '24',
    postal: '50123',
    file: null,
    website: 'https://www.hotelorologioflorence.com/',
  },
  {
    name: 'Brunelleschi Hotel',
    address: 'Piazza Santa Elisabetta 3, 50122 Florence, Italy',
    street: 'Piazza Santa Elisabetta',
    number: '3',
    postal: '50122',
    file: null,
    website: 'https://www.hotelbrunelleschi.it/contacts/',
  },
  {
    name: 'Hotel Croce di Malta',
    address: 'Via della Scala 7, 50123 Florence, Italy',
    street: 'Via della Scala',
    number: '7',
    postal: '50123',
    file: null,
    website: 'https://www.crocedimaltaflorence.com/location.php',
  },
  {
    name: 'B&B HOTEL Firenze Laurus al Duomo',
    address: "Via de' Cerretani 54/r, 50123 Florence, Italy",
    street: "Via de' Cerretani",
    number: '54/r',
    postal: '50123',
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/firenze-laurus-al-duomo',
  },
])('matches the Florence record and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'IT')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'IT')).toBe(entry.website);
  for (const city of ['Firenze', 'Firenze FI', 'Florence (FI)', 'Florence FI']) {
    const split = {
      ...stay,
      formattedAddress: `${entry.street}, ${entry.number}, ${entry.postal} ${city}, Italy`,
    };
    expect(curatedExteriorFile(split, 'IT')).toBe(entry.file);
    expect(curatedStayWebsite(split, 'IT')).toBe(entry.website);
  }
  expect(curatedExteriorFile(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'IT')).toBeNull();
  for (const address of [
    `${entry.street} 999, Florence`,
    `${entry.street}, 999, Florenceo`,
    `${entry.street}, Firenze`,
    `${entry.street} ${entry.number}, Rome`,
    `${entry.street} ${entry.number}, Metropolitan City of Florence`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
  }
});

it('does not confuse Florence red commercial numbering with black civic numbering', () => {
  const hotelWithPhoto = {
    ...hotel,
    name: 'Hotel Roma',
    formattedAddress: 'Piazza Santa Maria Novella 8r, Firenze FI',
  };
  expect(curatedExteriorFile(hotelWithPhoto, 'IT')).toBeNull();
  expect(curatedStayWebsite(hotelWithPhoto, 'IT')).toBeNull();
  const laurus = {
    ...hotel,
    name: 'Hotel Laurus al Duomo',
    formattedAddress: "Via de' Cerretani 54/r, Firenze FI",
  };
  expect(curatedStayWebsite(laurus, 'IT')).toBe(
    'https://www.hotel-bb.com/en/hotel/firenze-laurus-al-duomo',
  );
  expect(
    curatedStayWebsite({ ...laurus, formattedAddress: "Via de' Cerretani 54, Firenze FI" }, 'IT'),
  ).toBeNull();
  expect(
    curatedStayWebsite({ ...laurus, formattedAddress: 'Via Cerretani, 54r, Firenze FI' }, 'IT'),
  ).toBe('https://www.hotel-bb.com/en/hotel/firenze-laurus-al-duomo');
});
it('does not confuse the same square hotels in Florence', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Roma',
    formattedAddress: 'Piazza Santa Maria Novella, 1, Firenze',
  };
  expect(curatedExteriorFile(stay, 'IT')).toBeNull();
  expect(curatedStayWebsite(stay, 'IT')).toBeNull();
  expect(curatedExteriorFile({ ...stay, name: 'Hotel Santa Maria Novella' }, 'IT')).toBe(
    "Piazza Santa Maria Novella 1-2-3-4-5, palazzo dell'albergo Santa Maria Novella, 02.jpg",
  );
});

it.each([
  {
    name: 'Palazzo Marcello Hotel Al Sole',
    address: 'Santa Croce 134/136, 30135 Venice, Italy',
    street: 'Santa Croce',
    number: '134/136',
    postal: '30135',
    file: 'Palazzo Marcello (Venice).jpg',
    website: 'https://www.alsolehotels.com/en/contacts',
  },
  {
    name: "Ca' Maria Adele",
    address: 'Dorsoduro 111, 30123 Venice, Italy',
    street: 'Dorsoduro',
    number: '111',
    postal: '30123',
    file: 'Hotel Ca Maria Adele.JPG',
    website: 'https://www.camariaadele.it/contacts/',
  },
  {
    name: 'Hotel Colombina',
    address: 'Castello 4416, 30122 Venice, Italy',
    street: 'Castello',
    number: '4416',
    postal: '30122',
    file: 'Hotel colombina ponte del remedio.JPG',
    website: 'https://hotelcolombina.com/en/contatti/',
  },
  {
    name: 'Baglioni Hotel Luna',
    address: 'San Marco 1243, 30124 Venice, Italy',
    street: 'San Marco',
    number: '1243',
    postal: '30124',
    file: 'Hotel Luna Baglioni.JPG',
    website: 'https://venice.baglionihotels.com/contact-us',
  },
  {
    name: 'The Gritti Palace, a Luxury Collection Hotel, Venice',
    address: 'Campo Santa Maria del Giglio 2467, 30124 Venice, Italy',
    street: 'Campo Santa Maria del Giglio',
    number: '2467',
    postal: '30124',
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/vcegl-the-gritti-palace-a-luxury-collection-hotel-venice/overview/',
  },
  {
    name: "Ca' Sagredo Hotel",
    address: 'Campo Santa Sofia 4198/99, 30121 Venice, Italy',
    street: 'Campo Santa Sofia',
    number: '4198/99',
    postal: '30121',
    file: null,
    website: 'https://www.casagredohotel.com/location-contacts/',
  },
  {
    name: 'Aman Venice',
    address: 'Calle Tiepolo 1364, 30125 Venice, Italy',
    street: 'Calle Tiepolo',
    number: '1364',
    postal: '30125',
    file: null,
    website: 'https://www.aman.com/hotels/aman-venice',
  },
  {
    name: 'Palazzo Barocci',
    address: 'Corte de l’Albero 3878/a, 30124 Venice, Italy',
    street: 'Corte de l’Albero',
    number: '3878/a',
    postal: '30124',
    file: null,
    website: 'https://www.palazzobarocci.com/en/',
  },
  {
    name: 'CHC Continental, BW Premier Collection',
    address: 'Lista di Spagna 166, 30121 Venice, Italy',
    street: 'Lista di Spagna',
    number: '166',
    postal: '30121',
    file: null,
    website: 'https://www.hotelcontinentalvenice.com/en/contacts-hotel-location-venice/',
  },
  {
    name: 'Four Seasons Hotel Danieli, Venice',
    address: 'Riva degli Schiavoni 4196, 30122 Venice, Italy',
    street: 'Riva degli Schiavoni',
    number: '4196',
    postal: '30122',
    file: null,
    website: 'https://www.fourseasons.com/venice/',
  },
  {
    name: 'Londra Palace Venezia',
    address: 'Riva degli Schiavoni 4171, 30122 Venice, Italy',
    street: 'Riva degli Schiavoni',
    number: '4171',
    postal: '30122',
    file: null,
    website: 'https://www.londrapalace.com/en/location.html',
  },
  {
    name: 'Hotel Monaco & Grand Canal',
    address: 'San Marco 1332, 30124 Venice, Italy',
    street: 'San Marco',
    number: '1332',
    postal: '30124',
    file: null,
    website: 'https://www.hotelmonaco.it/en/contacts-hotel-monaco-venice/',
  },
  {
    name: 'Hotel Principe',
    address: 'Lista di Spagna 146, 30121 Venice, Italy',
    street: 'Lista di Spagna',
    number: '146',
    postal: '30121',
    file: null,
    website: 'https://www.hotelprincipevenice.it/',
  },
  {
    name: 'Hotel Rialto',
    address: 'San Marco 5149, 30124 Venice, Italy',
    street: 'San Marco',
    number: '5149',
    postal: '30124',
    file: null,
    website: 'https://www.rialtohotel.com/',
  },
  {
    name: 'Hotel Cavalletto & Doge Orseolo',
    address: 'Sotoportego del Cavalletto 1107, 30124 Venice, Italy',
    street: 'Sotoportego del Cavalletto',
    number: '1107',
    postal: '30124',
    file: null,
    website: 'https://www.hotelcavallettovenice.com/location/',
  },
  {
    name: 'Al Ponte Antico',
    address: 'Cannaregio 5768, 30131 Venice, Italy',
    street: 'Cannaregio',
    number: '5768',
    postal: '30131',
    file: null,
    website: 'https://www.alponteantico.com/map/',
  },
  {
    name: 'Liassidi Palace Hotel',
    address: 'Castello 3405, 30122 Venice, Italy',
    street: 'Castello',
    number: '3405',
    postal: '30122',
    file: null,
    website: 'https://www.liassidipalacehotel.com/en/',
  },
  {
    name: 'Hotel Palazzo Priuli',
    address: 'Castello 4979/b, 30122 Venice, Italy',
    street: 'Castello',
    number: '4979/b',
    postal: '30122',
    file: null,
    website: 'https://www.hotelpriuli.com/eng/hotel/',
  },
  {
    name: 'Ruzzini Palace Hotel',
    address: 'Castello 5866, 30122 Venice, Italy',
    street: 'Castello',
    number: '5866',
    postal: '30122',
    file: null,
    website: 'https://www.ruzzinipalace.com/contacts',
  },
])('matches the Venice record and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'IT')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'IT')).toBe(entry.website);
  for (const city of ['Venezia', 'Venezia VE', 'Venice (VE)', 'Venice VE']) {
    const split = {
      ...stay,
      formattedAddress: `${entry.street}, ${entry.number}, ${entry.postal} ${city}, Italy`,
    };
    expect(curatedExteriorFile(split, 'IT')).toBe(entry.file);
    expect(curatedStayWebsite(split, 'IT')).toBe(entry.website);
  }
  expect(curatedExteriorFile(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'IT')).toBeNull();
  for (const address of [
    `${entry.street} 999, Venice`,
    `${entry.street}, 999, Veniceo`,
    `${entry.street}, Venezia`,
    `${entry.street} ${entry.number}, Rome`,
    `${entry.street} ${entry.number}, Metropolitan City of Venice`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
  }
});

it('requires the correct Venice sestiere and exact civic number', () => {
  const stay = { ...hotel, name: "Ca' Maria Adele", formattedAddress: 'Dorsoduro 111, Venezia' };
  expect(curatedExteriorFile(stay, 'IT')).toBe('Hotel Ca Maria Adele.JPG');
  for (const formattedAddress of [
    'San Marco 111, Venezia',
    'Dorsoduro 111/A, Venezia',
    'Dorsoduro, Venezia',
    'Dorsoduro 111, Mestre',
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress }, 'IT')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress }, 'IT')).toBeNull();
  }
  const sagredo = {
    ...hotel,
    name: "Ca' Sagredo Hotel",
    formattedAddress: 'Campo Santa Sofia 4198/99, Venezia',
  };
  expect(curatedStayWebsite(sagredo, 'IT')).toBe(
    'https://www.casagredohotel.com/location-contacts/',
  );
  expect(
    curatedStayWebsite({ ...sagredo, formattedAddress: 'Campo Santa Sofia 4198, Venezia' }, 'IT'),
  ).toBeNull();
});

it.each([
  {
    name: 'Eurostars Hotel Excelsior',
    address: 'Via Partenope 48, 80121 Naples, Italy',
    street: 'Via Partenope',
    number: '48',
    postal: '80121',
    file: null,
    website: 'https://www.eurostarshotels.co.uk/eurostars-hotel-excelsior.html',
  },
  {
    name: 'Grand Hotel Santa Lucia',
    address: 'Via Partenope 46, 80121 Naples, Italy',
    street: 'Via Partenope',
    number: '46',
    postal: '80121',
    file: null,
    website: 'https://www.santalucia.it/en/location-and-contacts/',
  },
  {
    name: 'Grand Hotel Vesuvio',
    address: 'Via Partenope 45, 80121 Naples, Italy',
    street: 'Via Partenope',
    number: '45',
    postal: '80121',
    file: null,
    website: 'https://www.vesuvio.it/en/contacts/',
  },
  {
    name: 'UNA Hotels Napoli',
    address: 'Piazza Giuseppe Garibaldi 9, 80142 Naples, Italy',
    street: 'Piazza Giuseppe Garibaldi',
    number: '9',
    postal: '80142',
    file: null,
    website: 'https://www.unaitalianhospitality.com/en/hotels/una-hotels-napoli',
  },
  {
    name: "Grand Hotel Parker's",
    address: 'Corso Vittorio Emanuele 135, 80121 Naples, Italy',
    street: 'Corso Vittorio Emanuele',
    number: '135',
    postal: '80121',
    file: null,
    website: 'https://en.grandhotelparkers.it/parker-s',
  },
  {
    name: 'Renaissance Naples Hotel Mediterraneo',
    address: 'Via Ponte di Tappia 25, 80133 Naples, Italy',
    street: 'Via Ponte di Tappia',
    number: '25',
    postal: '80133',
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/napbr-renaissance-naples-hotel-mediterraneo/overview/',
  },
  {
    name: 'NH Napoli Panorama',
    address: 'Via Medina 70, 80133 Naples, Italy',
    street: 'Via Medina',
    number: '70',
    postal: '80133',
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-napoli-panorama',
  },
  {
    name: 'BW Signature Collection Hotel Paradiso',
    address: 'Via Catullo 11, 80122 Naples, Italy',
    street: 'Via Catullo',
    number: '11',
    postal: '80122',
    file: null,
    website: 'https://www.hotelparadisonapoli.it/en/map-directions.aspx',
  },
  {
    name: 'Palazzo Caracciolo Naples, Tapestry Collection by Hilton',
    address: 'Via Carbonara 112, 80139 Naples, Italy',
    street: 'Via Carbonara',
    number: '112',
    postal: '80139',
    file: null,
    website: 'https://www.hilton.com/en/hotels/napitup-palazzo-caracciolo-naples/hotel-location/',
  },
  {
    name: 'Hotel Piazza Bellini',
    address: 'Via S.M. di Costantinopoli 101, 80138 Naples, Italy',
    street: 'Via S.M. di Costantinopoli',
    number: '101',
    postal: '80138',
    file: null,
    website: 'https://www.hotelpiazzabellini.com/',
  },
  {
    name: 'Grand Hotel Oriente',
    address: 'Via Armando Diaz 44, 80134 Naples, Italy',
    street: 'Via Armando Diaz',
    number: '44',
    postal: '80134',
    file: null,
    website: 'https://www.grandhoteloriente.it/en/location-e-contacts/',
  },
  {
    name: 'Hotel San Francesco Al Monte',
    address: 'Corso Vittorio Emanuele 328, 80135 Naples, Italy',
    street: 'Corso Vittorio Emanuele',
    number: '328',
    postal: '80135',
    file: null,
    website: 'https://sanfrancescoalmonte.it/how-to-reach-us.html',
  },
  {
    name: 'Decumani Hotel de Charme',
    address: 'Via San Giovanni Maggiore Pignatelli 15, 80134 Naples, Italy',
    street: 'Via San Giovanni Maggiore Pignatelli',
    number: '15',
    postal: '80134',
    file: null,
    website: 'https://www.decumani.com/en/contacts/',
  },
  {
    name: 'Hotel Palazzo Alabardieri',
    address: 'Via Alabardieri 38, 80121 Naples, Italy',
    street: 'Via Alabardieri',
    number: '38',
    postal: '80121',
    file: null,
    website: 'https://www.palazzoalabardieri.it/en',
  },
  {
    name: 'Palazzo Salgar',
    address: 'Via Nuova Marina 120, 80133 Naples, Italy',
    street: 'Via Nuova Marina',
    number: '120',
    postal: '80133',
    file: null,
    website: 'https://www.palazzosalgar.com/en/contact-us/',
  },
  {
    name: 'Palazzo Turchini',
    address: 'Via Medina 21/22, 80132 Naples, Italy',
    street: 'Via Medina',
    number: '21/22',
    postal: '80132',
    file: null,
    website: 'https://www.palazzoturchini.it/en/contact-hotel-palazzo-turchini-in-naples/',
  },
  {
    name: 'Chiaja Hotel de Charme',
    address: 'Via Chiaia 216, 80121 Naples, Italy',
    street: 'Via Chiaia',
    number: '216',
    postal: '80121',
    file: null,
    website: 'https://www.hotelchiaja.it/en/',
  },
  {
    name: 'Starhotels Terminus',
    address: 'Piazza Garibaldi 91, 80142 Naples, Italy',
    street: 'Piazza Garibaldi',
    number: '91',
    postal: '80142',
    file: null,
    website: 'https://www.starhotels.com/en/our-hotels/terminus-naples/location.html',
  },
  {
    name: 'B&B Hotel Napoli',
    address: 'Piazza Garibaldi 32, 80142 Naples, Italy',
    street: 'Piazza Garibaldi',
    number: '32',
    postal: '80142',
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/napoli',
  },
])('matches the Naples record and official website for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  expect(curatedExteriorFile(stay, 'IT')).toBe(entry.file);
  expect(curatedStayWebsite(stay, 'IT')).toBe(entry.website);
  for (const city of ['Napoli', 'Napoli NA', 'Naples (NA)', 'Naples NA']) {
    const split = {
      ...stay,
      formattedAddress: `${entry.street}, ${entry.number}, ${entry.postal} ${city}, Italy`,
    };
    expect(curatedExteriorFile(split, 'IT')).toBe(entry.file);
    expect(curatedStayWebsite(split, 'IT')).toBe(entry.website);
  }
  expect(curatedExteriorFile(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'IT')).toBeNull();
  for (const address of [
    `${entry.street} 999, Naples`,
    `${entry.street}, 999, Napleso`,
    `${entry.street}, Napoli`,
    `${entry.street} ${entry.number}, Rome`,
    `${entry.street} ${entry.number}, Metropolitan City of Naples`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress: address }, 'IT')).toBeNull();
  }
});

it('distinguishes Naples hotels sharing the same street', () => {
  const stay = {
    ...hotel,
    name: 'Grand Hotel Santa Lucia',
    formattedAddress: 'Via Partenope 46, Naples',
  };
  expect(curatedStayWebsite(stay, 'IT')).toBe(
    'https://www.santalucia.it/en/location-and-contacts/',
  );
  for (const formattedAddress of [
    'Via Partenope 45, Napoli',
    'Via Partenope 48, Napoli',
    'Via Partenope, Napoli',
  ]) {
    expect(curatedStayWebsite({ ...stay, formattedAddress }, 'IT')).toBeNull();
  }
  expect(
    curatedStayWebsite(
      { ...stay, name: 'Grand Hotel Vesuvio', formattedAddress: 'Via Partenope 45, Napoli' },
      'IT',
    ),
  ).toBe('https://www.vesuvio.it/en/contacts/');
  expect(
    curatedStayWebsite(
      { ...stay, name: 'Palazzo Turchini', formattedAddress: 'Via Medina 21, Napoli' },
      'IT',
    ),
  ).toBeNull();
});

it.each([
  {
    name: 'NH Collection Brussels Centre',
    address: 'Boulevard Adolphe Max 7, 1000 Brussels, Belgium',
    street: 'Boulevard Adolphe Max',
    number: '7',
    postal: '1000',
    file: 'Belgique - Bruxelles - Hôtel Atlanta - 01.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-brussels-centre/map',
    alternate: 'Adolphe Maxlaan',
    locality: null,
  },
  {
    name: 'Corinthia Brussels',
    address: 'Rue Royale 103, 1000 Brussels, Belgium',
    street: 'Rue Royale',
    number: '103',
    postal: '1000',
    file: "Façade de l'Astoria, 2011.jpg",
    website: 'https://www.corinthia.com/en-gb/brussels/contact-us/',
    alternate: 'Koningsstraat',
    locality: null,
  },
  {
    name: 'Hotel Espérance',
    address: 'Rue du Finistère 1/3, 1000 Brussels, Belgium',
    street: 'Rue du Finistère',
    number: '1/3',
    postal: '1000',
    file: "Bruxelles - L'espérance - Façade.jpg",
    website: 'https://www.hotel-esperance.be/contact-uk/?lang=en',
    alternate: 'Finisterraestraat',
    locality: null,
  },
  {
    name: 'Hotel Fleur de Ville',
    address: 'Rue du Fossé aux Loups 46, 1000 Brussels, Belgium',
    street: 'Rue du Fossé aux Loups',
    number: '46',
    postal: '1000',
    file: "Caisse Générale d'Épargne et de Retraite 02.JPG",
    website: 'https://www.hotelfleurdeville.com/en/contact/',
    alternate: 'Wolvengracht',
    locality: null,
  },
  {
    name: 'The Hotel Brussels',
    address: 'Boulevard de Waterloo 38, 1000 Brussels, Belgium',
    street: 'Boulevard de Waterloo',
    number: '38',
    postal: '1000',
    file: 'The Hotel Brussels.jpg',
    website: 'https://thehotel-brussels.be/',
    alternate: 'Waterloolaan',
    locality: null,
  },
  {
    name: 'Hotel Amigo',
    address: "Rue de l'Amigo 1-3, 1000 Brussels, Belgium",
    street: "Rue de l'Amigo",
    number: '1-3',
    postal: '1000',
    file: 'Hotel Amigo, Brussels.jpg',
    website: 'https://www.roccofortehotels.com/hotels-and-resorts/hotel-amigo/',
    alternate: 'Vruntstraat',
    locality: null,
  },
  {
    name: 'Hotel Le Plaza',
    address: 'Boulevard Adolphe Max 118-126, 1000 Brussels, Belgium',
    street: 'Boulevard Adolphe Max',
    number: '118-126',
    postal: '1000',
    file: 'Belgique - Bruxelles - Hôtel Plaza - 01.jpg',
    website: 'https://www.leplaza-brussels.be/en/contact/',
    alternate: 'Adolphe Maxlaan',
    locality: null,
  },
  {
    name: 'Brussels Marriott Hotel Grand Place',
    address: 'Rue Auguste Orts 3-7, 1000 Brussels, Belgium',
    street: 'Rue Auguste Orts',
    number: '3-7',
    postal: '1000',
    file: 'Brussels Marriott Hotel Grand Place - View of the facade from Rue de la Bourse with pedestrian street traffic.jpg',
    website:
      'https://www.marriott.com/en-us/hotels/brudt-brussels-marriott-hotel-grand-place/overview/',
    alternate: 'Auguste Ortsstraat',
    locality: null,
  },
  {
    name: 'Radisson Collection Hotel, Grand Place Brussels',
    address: 'Rue du Fossé aux Loups 47, 1000 Brussels, Belgium',
    street: 'Rue du Fossé aux Loups',
    number: '47',
    postal: '1000',
    file: 'Radisson Collection Grand Place Hotel Brussels.01.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-collection-grand-place-brussels',
    alternate: 'Wolvengracht',
    locality: null,
  },
  {
    name: 'OPO Hotel',
    address: 'Rue Sainte-Catherine 1, 1000 Brussels, Belgium',
    street: 'Rue Sainte-Catherine',
    number: '1',
    postal: '1000',
    file: 'Anciens grands magasins « À La Vierge Noire », 21 novembre 2024 (01).jpg',
    website: 'https://www.opohotel.be/get-in-touch',
    alternate: 'Sint-Katelijnestraat',
    locality: null,
  },
  {
    name: 'NH Brussels EU Berlaymont',
    address: 'Boulevard Charlemagne 11-19, 1000 Brussels, Belgium',
    street: 'Boulevard Charlemagne',
    number: '11-19',
    postal: '1000',
    file: 'Silken Berlaymont Brussels.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-brussels-eu-berlaymont/map',
    alternate: 'Karel de Grotelaan',
    locality: null,
  },
  {
    name: 'Hotel Indigo Brussels - City',
    address: 'Place Charles Rogier 20, 1210 Brussels, Belgium',
    street: 'Place Charles Rogier',
    number: '20',
    postal: '1210',
    file: null,
    website: 'https://www.ihg.com/hotelindigo/hotels/gb/en/brussels/brupr/hoteldetail/directions',
    alternate: 'Karel Rogierplein',
    locality: 'Saint-Josse-ten-Noode',
  },
  {
    name: 'DoubleTree by Hilton Brussels City',
    address: 'Rue Gineste 3, 1210 Brussels, Belgium',
    street: 'Rue Gineste',
    number: '3',
    postal: '1210',
    file: null,
    website: 'https://www.hilton.com/en/hotels/brudtdi-doubletree-brussels-city/hotel-location/',
    alternate: 'Ginestestraat',
    locality: 'Saint-Josse-ten-Noode',
  },
  {
    name: 'ibis Styles Brussels Centre Rogier',
    address: 'Rue des Croisades 2, 1210 Brussels, Belgium',
    street: 'Rue des Croisades',
    number: '2',
    postal: '1210',
    file: null,
    website: 'https://all.accor.com/hotel/C3B7/index.en.shtml',
    alternate: 'Kruisvaartenstraat',
    locality: 'Saint-Josse-ten-Noode',
  },
  {
    name: 'Mercure Brussels Centre Rogier',
    address: 'Rue du Progres 9, 1210 Brussels, Belgium',
    street: 'Rue du Progres',
    number: '9',
    postal: '1210',
    file: null,
    website: 'https://all.accor.com/hotel/C3B9/index.en.shtml',
    alternate: 'Vooruitgangstraat',
    locality: 'Saint-Josse-ten-Noode',
  },
  {
    name: 'Hotel Le Dôme',
    address: 'Boulevard du Jardin Botanique 9-12-13, 1000 Brussels, Belgium',
    street: 'Boulevard du Jardin Botanique',
    number: '9-12-13',
    postal: '1000',
    file: null,
    website: 'https://www.hotel-le-dome.be/en/location/',
    alternate: 'Kruidtuinlaan',
    locality: null,
  },
  {
    name: 'Hilton Brussels Grand Place',
    address: "Carrefour de l'Europe 3, 1000 Brussels, Belgium",
    street: "Carrefour de l'Europe",
    number: '3',
    postal: '1000',
    file: null,
    website: 'https://www.hilton.com/en/hotels/brugrhi-hilton-brussels-grand-place/hotel-location/',
    alternate: 'Europakruispunt',
    locality: null,
  },
  {
    name: 'ibis Brussels City Centre',
    address: 'Rue Joseph Plateau 2, 1000 Brussels, Belgium',
    street: 'Rue Joseph Plateau',
    number: '2',
    postal: '1000',
    file: null,
    website: 'https://all.accor.com/hotel/1454/index.en.shtml',
    alternate: null,
    locality: null,
  },
  {
    name: 'Novotel Brussels City Centre',
    address: 'Rue de la Vierge Noire 32, 1000 Brussels, Belgium',
    street: 'Rue de la Vierge Noire',
    number: '32',
    postal: '1000',
    file: null,
    website: 'https://all.accor.com/hotel/2122/index.en.shtml',
    alternate: 'Zwarte Lievevrouwstraat',
    locality: null,
  },
  {
    name: 'Catalonia Brussels',
    address: 'Avenue du Haut-Pont 2, 1060 Brussels, Belgium',
    street: 'Avenue du Haut-Pont',
    number: '2',
    postal: '1060',
    file: null,
    website: 'https://www.cataloniahotels.com/en/hotel/catalonia-brussels',
    alternate: 'Hoge Bruglaan',
    locality: 'Saint-Gilles',
  },
  {
    name: 'Motel One Brussels',
    address: 'Rue Royale 120, 1000 Brussels, Belgium',
    street: 'Rue Royale',
    number: '120',
    postal: '1000',
    file: null,
    website: 'https://www.motel-one.com/en/hotels/brussels/hotel-brussels/',
    alternate: 'Koningsstraat',
    locality: null,
  },
  {
    name: 'ibis Brussels Centre Gare Midi',
    address: "Rue d'Angleterre 2-20, 1060 Brussels, Belgium",
    street: "Rue d'Angleterre",
    number: '2-20',
    postal: '1060',
    file: null,
    website: 'https://all.accor.com/hotel/3152/index.en.shtml',
    alternate: null,
    locality: 'Saint-Gilles',
  },
  {
    name: 'Hotel Hubert Grand Place',
    address: "Rue d'Arenberg 18, 1000 Brussels, Belgium",
    street: "Rue d'Arenberg",
    number: '18',
    postal: '1000',
    file: null,
    website: 'https://www.hotelhubert-brussels.be/contact-location',
    alternate: 'Rue Arenberg',
    locality: null,
  },
])('matches the Brussels hotel and exact Belgian street number for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  for (const city of ['Brussels', 'Bruxelles', 'Brussel', entry.locality].filter(Boolean)) {
    for (const street of [entry.street, entry.alternate].filter(Boolean)) {
      for (const formattedAddress of [
        `${street} ${entry.number}, ${entry.postal} ${city}, Belgium`,
        `${street}, ${entry.number}, B-${entry.postal} ${city}, Belgium`,
        `${entry.number} ${street}, ${entry.postal} ${city}`,
        `${street} ${entry.number}, ${city}`,
      ]) {
        expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBe(entry.file);
        expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBe(entry.website);
      }
    }
  }
  for (const formattedAddress of [
    `${entry.street}, Brussels`,
    `${entry.street} 999, Brussels`,
    `${entry.street} ${entry.number}, 9999 Brussels`,
    `${entry.street} ${entry.number}, Antwerp`,
    `${entry.street} ${entry.number}, Brussels-Capital Region`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBeNull();
  }
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'BE')).toBeNull();
});
it('does not confuse Brussels hotels on the same street or with similar names', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Fleur de Ville',
    formattedAddress: 'Rue du Fossé aux Loups 47, 1000 Bruxelles',
  };
  expect(curatedExteriorFile(stay, 'BE')).toBeNull();
  expect(curatedStayWebsite(stay, 'BE')).toBeNull();
  expect(
    curatedExteriorFile({ ...stay, name: 'Radisson Collection Hotel, Grand Place Brussels' }, 'BE'),
  ).toBe('Radisson Collection Grand Place Hotel Brussels.01.jpg');
  const indigo = {
    ...hotel,
    name: 'Hotel Indigo Brussels - City',
    formattedAddress: 'Karel Rogierplein 20, 1210 Sint-Joost-ten-Node',
  };
  expect(curatedStayWebsite(indigo, 'BE')).toBe(
    'https://www.ihg.com/hotelindigo/hotels/gb/en/brussels/brupr/hoteldetail/directions',
  );
  expect(
    curatedStayWebsite({ ...indigo, formattedAddress: 'Karel Rogierplein 20, 1000 Brussel' }, 'BE'),
  ).toBeNull();
});

it.each([
  {
    name: 'Botanic Sanctuary Antwerp',
    address: 'Leopoldstraat 26, 2000 Antwerp, Belgium',
    street: 'Leopoldstraat',
    number: '26',
    postal: '2000',
    file: 'Botanic Sanctuary Antwerp.jpg',
    website: 'https://www.botanicantwerp.be/contact/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hilton Antwerp Old Town',
    address: 'Groenplaats 32, 2000 Antwerp, Belgium',
    street: 'Groenplaats',
    number: '32',
    postal: '2000',
    file: 'Hilton Antwerp Old Town.jpg',
    website: 'https://www.hilton.com/en-gb/hotels/anrhitw-hilton-antwerp-old-town/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hyllit Hotel',
    address: 'De Keyserlei 28-30, 2018 Antwerp, Belgium',
    street: 'De Keyserlei',
    number: '28-30',
    postal: '2018',
    file: 'Hyllit Hotel Antwerp (2).jpg',
    website: 'https://www.hyllithotel.be/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Leonardo Hotel Antwerpen',
    address: 'De Keyserlei 59, 2018 Antwerp, Belgium',
    street: 'De Keyserlei',
    number: '59',
    postal: '2018',
    file: 'Leonardo Hotel Antwerpen (1).jpg',
    website: 'https://www.leonardo-hotels.com/antwerp/leonardo-hotel-antwerpen',
    alternate: null,
    locality: null,
  },
  {
    name: 'Radisson Blu Hotel, Antwerp City Centre',
    address: 'Koningin Astridplein 7, 2018 Antwerp, Belgium',
    street: 'Koningin Astridplein',
    number: '7',
    postal: '2018',
    file: 'Radisson Blu Astrid Hotel, Antwerp.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-blu-antwerp',
    alternate: null,
    locality: null,
  },
  {
    name: 'De Keyser Hotel',
    address: 'De Keyserlei 66-70, 2018 Antwerp, Belgium',
    street: 'De Keyserlei',
    number: '66-70',
    postal: '2018',
    file: 'View of the De Keyser Hotel in Antwerp.jpg',
    website: 'https://www.dekeyserhotel.be/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Park Inn by Radisson Antwerp City Centre',
    address: 'Koningin Astridplein 14, 2018 Antwerp, Belgium',
    street: 'Koningin Astridplein',
    number: '14',
    postal: '2018',
    file: 'Building at Koningin Astridplein.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/park-inn-antwerp',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel FRANQ',
    address: 'Kipdorp 10-12, 2000 Antwerp, Belgium',
    street: 'Kipdorp',
    number: '10-12',
    postal: '2000',
    file: null,
    website: 'https://www.hotelfranq.com/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Julien',
    address: 'Korte Nieuwstraat 24, 2000 Antwerp, Belgium',
    street: 'Korte Nieuwstraat',
    number: '24',
    postal: '2000',
    file: null,
    website: 'https://www.hotel-julien.com/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Rubens - Grote Markt',
    address: 'Oude Beurs 29, 2000 Antwerp, Belgium',
    street: 'Oude Beurs',
    number: '29',
    postal: '2000',
    file: null,
    website: 'https://www.hotelrubensantwerp.be/en',
    alternate: null,
    locality: null,
  },
  {
    name: 'Sapphire House Antwerp',
    address: 'Lange Nieuwstraat 20-24, 2000 Antwerp, Belgium',
    street: 'Lange Nieuwstraat',
    number: '20-24',
    postal: '2000',
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/anrak-sapphire-house-antwerp-autograph-collection/overview/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Lindner Hotel Antwerp',
    address: 'Lange Kievitstraat 125, 2018 Antwerp, Belgium',
    street: 'Lange Kievitstraat',
    number: '125',
    postal: '2018',
    file: null,
    website: 'https://www.lindnerhotels.com/en/hotels/lindner-hotel-antwerp',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hampton by Hilton Antwerp Central Station',
    address: 'Pelikaanstraat 10-16, 2018 Antwerp, Belgium',
    street: 'Pelikaanstraat',
    number: '10-16',
    postal: '2018',
    file: null,
    website: 'https://www.hilton.com/en/hotels/anrcshx-hampton-antwerp-central-station/',
    alternate: null,
    locality: null,
  },
  {
    name: 'NH Collection Antwerp Centre',
    address: 'Pelikaanstraat 84, 2018 Antwerp, Belgium',
    street: 'Pelikaanstraat',
    number: '84',
    postal: '2018',
    file: null,
    website: 'https://www.nh-collection.com/en/hotel/nh-collection-antwerp-centre',
    alternate: null,
    locality: null,
  },
  {
    name: 'ibis budget Antwerpen Centraal Station',
    address: 'Lange Kievitstraat 145, 2018 Antwerp, Belgium',
    street: 'Lange Kievitstraat',
    number: '145',
    postal: '2018',
    file: null,
    website: 'https://all.accor.com/hotel/6192/index.en.shtml',
    alternate: null,
    locality: null,
  },
  {
    name: 'B&B HOTEL Antwerpen Centrum',
    address: 'Frankrijklei 36, 2000 Antwerp, Belgium',
    street: 'Frankrijklei',
    number: '36',
    postal: '2000',
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/antwerpen-centrum',
    alternate: null,
    locality: null,
  },
  {
    name: 'Holiday Inn Express Antwerp - City Centre',
    address: 'Frankrijklei 4-6, 2000 Antwerp, Belgium',
    street: 'Frankrijklei',
    number: '4-6',
    postal: '2000',
    file: null,
    website: 'https://www.ihg.com/holidayinnexpress/hotels/gb/en/antwerp/anrcc/hoteldetail',
    alternate: null,
    locality: null,
  },
  {
    name: 'Mercure Antwerpen City Center',
    address: 'Frankrijklei 53, 2000 Antwerp, Belgium',
    street: 'Frankrijklei',
    number: '53',
    postal: '2000',
    file: null,
    website: 'https://all.accor.com/hotel/C7G0/index.en.shtml',
    alternate: null,
    locality: null,
  },
  {
    name: 'Moxy Antwerp',
    address: 'Jan Van Gentstraat 16, 2000 Antwerp, Belgium',
    street: 'Jan Van Gentstraat',
    number: '16',
    postal: '2000',
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/anrox-moxy-antwerp/overview/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Pilar',
    address: 'Leopold de Waelplaats 34, 2000 Antwerp, Belgium',
    street: 'Leopold de Waelplaats',
    number: '34',
    postal: '2000',
    file: null,
    website: 'https://www.hotelpilar.be/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel O Kathedral',
    address: 'Handschoenmarkt 3/7, 2000 Antwerp, Belgium',
    street: 'Handschoenmarkt',
    number: '3/7',
    postal: '2000',
    file: null,
    website: 'https://www.hotelokathedral.com/en',
    alternate: null,
    locality: null,
  },
  {
    name: 'Theater Hotel',
    address: 'Arenbergstraat 30, 2000 Antwerp, Belgium',
    street: 'Arenbergstraat',
    number: '30',
    postal: '2000',
    file: null,
    website: 'https://www.theater-hotel.be/en/',
    alternate: null,
    locality: null,
  },
])('matches the Antwerp hotel and exact Belgian street number for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  for (const city of ['Antwerp', 'Antwerpen', 'Anvers'].filter(Boolean)) {
    for (const street of [entry.street, entry.alternate].filter(Boolean)) {
      for (const formattedAddress of [
        `${street} ${entry.number}, ${entry.postal} ${city}, Belgium`,
        `${street}, ${entry.number}, B-${entry.postal} ${city}, Belgium`,
        `${entry.number} ${street}, ${entry.postal} ${city}`,
        `${street} ${entry.number}, ${city}`,
      ]) {
        expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBe(entry.file);
        expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBe(entry.website);
      }
    }
  }
  for (const formattedAddress of [
    `${entry.street}, Antwerp`,
    `${entry.street} 999, Antwerp`,
    `${entry.street} ${entry.number}, 9999 Antwerp`,
    `${entry.street} ${entry.number}, Brussels`,
    `${entry.street} ${entry.number}, Antwerp Province`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBeNull();
  }
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'BE')).toBeNull();
});
it('keeps neighbouring Antwerp hotels distinct and refuses the former Century Hotel identity', () => {
  const park = {
    ...hotel,
    name: 'Park Inn by Radisson Antwerp City Centre',
    formattedAddress: 'Koningin Astridplein 14, 2018 Antwerpen',
  };
  expect(curatedExteriorFile(park, 'BE')).toBe('Building at Koningin Astridplein.jpg');
  expect(
    curatedExteriorFile(
      { ...park, formattedAddress: 'Koningin Astridplein 7, 2018 Antwerpen' },
      'BE',
    ),
  ).toBeNull();
  expect(curatedExteriorFile({ ...park, name: 'Radisson Blu Astrid Hotel' }, 'BE')).toBeNull();
  expect(
    curatedStayWebsite(
      { ...park, name: 'Century Hotel', formattedAddress: 'Pelikaanstraat 20, 2018 Antwerpen' },
      'BE',
    ),
  ).toBeNull();
  const botanic = {
    ...hotel,
    name: 'Botanic Sanctuary Antwerp',
    formattedAddress: 'Leopoldstraat 45, 2000 Antwerp',
  };
  expect(curatedExteriorFile(botanic, 'BE')).toBeNull();
});

it.each([
  {
    name: 'NH Brugge',
    address: 'Boeveriestraat 2, 8000 Bruges, Belgium',
    street: 'Boeveriestraat',
    number: '2',
    postal: '8000',
    file: 'Brugge Boeveriestraat 2 Refugium Sint-Andriesabdij.JPG',
    website: 'https://www.nh-hotels.com/en/hotel/nh-brugge',
    alternate: null,
    locality: null,
  },
  {
    name: 'Relais Bourgondisch Cruyce',
    address: 'Wollestraat 41-47, 8000 Bruges, Belgium',
    street: 'Wollestraat',
    number: '41-47',
    postal: '8000',
    file: 'Belgium-6047 - Hotel Relais Bourgondisch Cruyce (13902353033).jpg',
    website: 'https://www.relaisbourgondischcruyce.be/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel De Orangerie',
    address: 'Kartuizerinnenstraat 10, 8000 Bruges, Belgium',
    street: 'Kartuizerinnenstraat',
    number: '10',
    postal: '8000',
    file: 'Bruges 20190109 042.jpg',
    website: 'https://hotelorangerie.be/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel De Tuilerieën',
    address: 'Dijver 7, 8000 Bruges, Belgium',
    street: 'Dijver',
    number: '7',
    postal: '8000',
    file: 'Hotel de Tuilerieën in Brügge 2019.jpg',
    website: 'https://www.hoteltuilerieen.com/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Duc de Bourgogne',
    address: 'Huidenvettersplein 12, 8000 Bruges, Belgium',
    street: 'Huidenvettersplein',
    number: '12',
    postal: '8000',
    file: 'Brugge Duc de Bourgogne R01.jpg',
    website: 'https://ducdebourgogne.be/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Navarra Bruges',
    address: 'Sint-Jakobsstraat 41, 8000 Bruges, Belgium',
    street: 'Sint-Jakobsstraat',
    number: '41',
    postal: '8000',
    file: '"Grand Hôtel du Commerce" of "Grand Hôtel", heden "Hotel Navarra" - Sint-Jakobsstraat 41 - Brugge - 29674.JPG',
    website: 'https://www.hotelnavarra.com/about-us',
    alternate: null,
    locality: null,
  },
  {
    name: 'Crowne Plaza Brugge',
    address: 'Burg 10, 8000 Bruges, Belgium',
    street: 'Burg',
    number: '10',
    postal: '8000',
    file: 'Crowne Plaza Brugge, September 2024 01.jpg',
    website: 'https://www.ihg.com/crowneplaza/hotels/us/en/brugge/ostbe/hoteldetail',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Dukes’ Palace',
    address: 'Prinsenhof 8, 8000 Bruges, Belgium',
    street: 'Prinsenhof',
    number: '8',
    postal: '8000',
    file: 'Prinsenhof (Palast) 1 Brügge.jpg',
    website: 'https://hoteldukespalace.com/contact/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Montanus',
    address: 'Nieuwe Gentweg 78, 8000 Bruges, Belgium',
    street: 'Nieuwe Gentweg',
    number: '78',
    postal: '8000',
    file: null,
    website: 'https://www.montanus.be/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Sablon',
    address: 'Kopstraat 10, 8000 Bruges, Belgium',
    street: 'Kopstraat',
    number: '10',
    postal: '8000',
    file: null,
    website: 'https://www.hotelsablon.be/en',
    alternate: null,
    locality: null,
  },
  {
    name: "Martin's Relais",
    address: 'Genthof 4a, 8000 Bruges, Belgium',
    street: 'Genthof',
    number: '4a',
    postal: '8000',
    file: null,
    website:
      'https://www.martinshotels.com/en/page/martins-relais/martins-relais-bruges-hotel-boutique-hotel.26630.html',
    alternate: null,
    locality: null,
  },
  {
    name: "Martin's Brugge",
    address: 'Oude Burg 5, 8000 Bruges, Belgium',
    street: 'Oude Burg',
    number: '5',
    postal: '8000',
    file: null,
    website:
      'https://www.martinshotels.com/en/page/martins-brugge/martins-brugge-3-hotel-bruges-official-website.26630.html',
    alternate: null,
    locality: null,
  },
  {
    name: 'Grand Hotel Casselbergh',
    address: 'Hoogstraat 6, 8000 Bruges, Belgium',
    street: 'Hoogstraat',
    number: '6',
    postal: '8000',
    file: null,
    website: 'https://www.grandhotelcasselbergh.be/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Aragon',
    address: 'Naaldenstraat 22, 8000 Bruges, Belgium',
    street: 'Naaldenstraat',
    number: '22',
    postal: '8000',
    file: null,
    website: 'https://www.aragon.be/',
    alternate: null,
    locality: null,
  },
  {
    name: "Dukes' Academie",
    address: 'Wijngaardstraat 7-9, 8000 Bruges, Belgium',
    street: 'Wijngaardstraat',
    number: '7-9',
    postal: '8000',
    file: null,
    website: 'https://www.dukesacademie.com/',
    alternate: null,
    locality: null,
  },
  {
    name: 'The Pand Hotel',
    address: 'Pandreitje 16, 8000 Bruges, Belgium',
    street: 'Pandreitje',
    number: '16',
    postal: '8000',
    file: null,
    website: 'https://pandhotel.com/',
    alternate: null,
    locality: null,
  },
  {
    name: 'ibis budget Brugge Centrum Station',
    address: 'Marie Popelinplantsoen 4, 8000 Bruges, Belgium',
    street: 'Marie Popelinplantsoen',
    number: '4',
    postal: '8000',
    file: null,
    website: 'https://all.accor.com/hotel/5046/index.en.shtml',
    alternate: null,
    locality: null,
  },
  {
    name: 'ibis Styles Brugge Centrum',
    address: 'Katelijnestraat 65a, 8000 Bruges, Belgium',
    street: 'Katelijnestraat',
    number: '65a',
    postal: '8000',
    file: null,
    website: 'https://all.accor.com/hotel/1047/index.en.shtml',
    alternate: null,
    locality: null,
  },
  {
    name: 'Novotel Brugge Centrum',
    address: 'Katelijnestraat 65b, 8000 Bruges, Belgium',
    street: 'Katelijnestraat',
    number: '65b',
    postal: '8000',
    file: null,
    website: 'https://all.accor.com/hotel/1033/index.en.shtml',
    alternate: null,
    locality: null,
  },
])('matches the Bruges hotel and exact Belgian street number for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  for (const city of ['Bruges', 'Brugge', 'Brügge'].filter(Boolean)) {
    for (const street of [entry.street, entry.alternate].filter(Boolean)) {
      for (const formattedAddress of [
        `${street} ${entry.number}, ${entry.postal} ${city}, Belgium`,
        `${street}, ${entry.number}, B-${entry.postal} ${city}, Belgium`,
        `${entry.number} ${street}, ${entry.postal} ${city}`,
        `${street} ${entry.number}, ${city}`,
      ]) {
        expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBe(entry.file);
        expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBe(entry.website);
      }
    }
  }
  for (const formattedAddress of [
    `${entry.street}, Bruges`,
    `${entry.street} 999, Bruges`,
    `${entry.street} ${entry.number}, 9999 Bruges`,
    `${entry.street} ${entry.number}, Brussels`,
    `${entry.street} ${entry.number}, Bruges Province`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBeNull();
  }
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'BE')).toBeNull();
});
it('does not reuse a shared hotel address or confuse nearby Bruges properties', () => {
  const ibis = {
    ...hotel,
    name: 'ibis Styles Brugge Centrum',
    formattedAddress: 'Katelijnestraat 65a, 8000 Brugge',
  };
  const novotel = {
    ...hotel,
    name: 'Novotel Brugge Centrum',
    formattedAddress: 'Katelijnestraat 65b, 8000 Brugge',
  };
  expect(curatedStayWebsite(ibis, 'BE')).toBe('https://all.accor.com/hotel/1047/index.en.shtml');
  expect(curatedStayWebsite(novotel, 'BE')).toBe('https://all.accor.com/hotel/1033/index.en.shtml');
  expect(
    curatedStayWebsite({ ...ibis, formattedAddress: novotel.formattedAddress }, 'BE'),
  ).toBeNull();
  expect(
    curatedStayWebsite({ ...novotel, formattedAddress: ibis.formattedAddress }, 'BE'),
  ).toBeNull();
  expect(
    curatedExteriorFile({ ...ibis, formattedAddress: 'Katelijnestraat 65, 8000 Bruges' }, 'BE'),
  ).toBeNull();
  expect(
    curatedExteriorFile({ ...novotel, formattedAddress: 'Katelijnestraat 65, 8000 Bruges' }, 'BE'),
  ).toBeNull();
  expect(
    curatedStayWebsite({ ...ibis, formattedAddress: 'Katelijnestraat 65, 8000 Bruges' }, 'BE'),
  ).toBe('https://all.accor.com/hotel/1047/index.en.shtml');
  expect(
    curatedStayWebsite({ ...novotel, formattedAddress: 'Katelijnestraat 65, 8000 Bruges' }, 'BE'),
  ).toBe('https://all.accor.com/hotel/1033/index.en.shtml');
  const palace = {
    ...hotel,
    name: "Hotel Dukes' Palace",
    formattedAddress: 'Prinsenhof 8, 8000 Brugge',
  };
  expect(curatedExteriorFile(palace, 'BE')).toBe('Prinsenhof (Palast) 1 Brügge.jpg');
  expect(curatedExteriorFile({ ...palace, name: "Dukes' Academie" }, 'BE')).toBeNull();
  expect(
    curatedStayWebsite(
      { ...palace, name: 'Hotel Sablon', formattedAddress: 'Noordzandstraat 21, 8000 Bruges' },
      'BE',
    ),
  ).toBeNull();
});

it.each([
  {
    name: 'Erasmus Hotel',
    address: 'Poel 25, 9000 Ghent, Belgium',
    street: 'Poel',
    number: '25',
    postal: '9000',
    file: 'Poel 25 Gent.jpg',
    website: 'https://www.erasmushotel.be/en',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Gravensteen',
    address: 'Jan Breydelstraat 35, 9000 Ghent, Belgium',
    street: 'Jan Breydelstraat',
    number: '35',
    postal: '9000',
    file: 'Gent Jan Breydelstraat 35 - 157254 - onroerenderfgoed.jpg',
    website: 'https://gravensteen.be/en/p/contact',
    alternate: null,
    locality: null,
  },
  {
    name: 'Novotel Gent Centrum',
    address: 'Goudenleeuwplein 5, 9000 Ghent, Belgium',
    street: 'Goudenleeuwplein',
    number: '5',
    postal: '9000',
    file: 'Hotel van Novotel - 385186 - onroerenderfgoed.jpg',
    website: 'https://all.accor.com/hotel/0840/index.en.shtml',
    alternate: null,
    locality: null,
  },
  {
    name: 'Ghent Marriott Hotel',
    address: 'Korenlei 10, 9000 Ghent, Belgium',
    street: 'Korenlei',
    number: '10',
    postal: '9000',
    file: 'Korenlei 9-10 Gent.jpg',
    website: 'https://www.marriott.com/en-us/hotels/gnemc-ghent-marriott-hotel/overview/',
    alternate: null,
    locality: null,
  },
  {
    name: 'NH Collection Gent',
    address: 'Hoogpoort 63, 9000 Ghent, Belgium',
    street: 'Hoogpoort',
    number: '63',
    postal: '9000',
    file: 'Gent - Hoekhuis Philips van Artevelde (48186962511).jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-gent',
    alternate: null,
    locality: null,
  },
  {
    name: '1898 The Post',
    address: 'Graslei 16, 9000 Ghent, Belgium',
    street: 'Graslei',
    number: '16',
    postal: '9000',
    file: 'Ghent De Post (52172521545).jpg',
    website: 'https://www.1898thepost.com/contact/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Ghent River Hotel',
    address: 'Waaistraat 5, 9000 Ghent, Belgium',
    street: 'Waaistraat',
    number: '5',
    postal: '9000',
    file: null,
    website: 'https://www.ghent-river-hotel.be/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Pillows Grand Boutique Hotel Reylof',
    address: 'Hoogstraat 36, 9000 Ghent, Belgium',
    street: 'Hoogstraat',
    number: '36',
    postal: '9000',
    file: null,
    website: 'https://www.pillowshotels.com/ghent/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Harmony',
    address: 'Kraanlei 37, 9000 Ghent, Belgium',
    street: 'Kraanlei',
    number: '37',
    postal: '9000',
    file: null,
    website: 'https://www.hotel-harmony.be/en',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel de Flandre',
    address: 'Poel 1-2, 9000 Ghent, Belgium',
    street: 'Poel',
    number: '1-2',
    postal: '9000',
    file: null,
    website: 'https://hoteldeflandre.be/en/p/hotel',
    alternate: null,
    locality: null,
  },
  {
    name: 'Monasterium PoortAckere',
    address: 'Oude Houtlei 56, 9000 Ghent, Belgium',
    street: 'Oude Houtlei',
    number: '56',
    postal: '9000',
    file: null,
    website: 'https://monasterium.be/en/p/hotel',
    alternate: null,
    locality: null,
  },
  {
    name: 'B&B HOTEL Gent Centrum',
    address: 'Voldersstraat 17, 9000 Ghent, Belgium',
    street: 'Voldersstraat',
    number: '17',
    postal: '9000',
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/gent-centrum',
    alternate: null,
    locality: null,
  },
  {
    name: 'ibis Gent Centrum St Baafs Kathedraal',
    address: 'Limburgstraat 2, 9000 Ghent, Belgium',
    street: 'Limburgstraat',
    number: '2',
    postal: '9000',
    file: null,
    website: 'https://all.accor.com/hotel/0961/index.en.shtml',
    alternate: null,
    locality: null,
  },
  {
    name: 'ibis Gent Centrum Opera',
    address: 'Nederkouter 24, 9000 Ghent, Belgium',
    street: 'Nederkouter',
    number: '24',
    postal: '9000',
    file: null,
    website: 'https://all.accor.com/hotel/1455/index.en.shtml',
    alternate: null,
    locality: null,
  },
  {
    name: 'Carlton Hotel',
    address: 'Koningin Astridlaan 138, 9000 Ghent, Belgium',
    street: 'Koningin Astridlaan',
    number: '138',
    postal: '9000',
    file: null,
    website: 'https://www.carltongent.be/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Astoria Hotel',
    address: 'Achilles Musschestraat 39, 9000 Ghent, Belgium',
    street: 'Achilles Musschestraat',
    number: '39',
    postal: '9000',
    file: null,
    website: 'https://www.astoria.be/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Chamade Hotel',
    address: 'Koningin Elisabethlaan 3, 9000 Ghent, Belgium',
    street: 'Koningin Elisabethlaan',
    number: '3',
    postal: '9000',
    file: null,
    website: 'https://www.chamade.be/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Orion',
    address: 'Krijgslaan 181, 9000 Ghent, Belgium',
    street: 'Krijgslaan',
    number: '181',
    postal: '9000',
    file: null,
    website: 'https://www.hotel-orion.be/en',
    alternate: null,
    locality: null,
  },
  {
    name: 'Hotel Den Briel',
    address: 'Abraham Voortmanstraat 2, 9000 Ghent, Belgium',
    street: 'Abraham Voortmanstraat',
    number: '2',
    postal: '9000',
    file: null,
    website: 'https://denbriel.be/en/p/home/hotel-den-briel',
    alternate: null,
    locality: null,
  },
  {
    name: 'Yalo Urban Boutique Hotel Gent',
    address: 'Brabantdam 33, 9000 Ghent, Belgium',
    street: 'Brabantdam',
    number: '33',
    postal: '9000',
    file: null,
    website: 'https://www.yalohotel.com/en/',
    alternate: null,
    locality: null,
  },
  {
    name: 'ibis budget Gent Centrum Dampoort',
    address: 'Koopvaardijlaan 29, 9000 Ghent, Belgium',
    street: 'Koopvaardijlaan',
    number: '29',
    postal: '9000',
    file: null,
    website: 'https://ibisbudgetgent.be/eng',
    alternate: null,
    locality: null,
  },
])('matches the Ghent hotel and exact Belgian street number for $name', (entry) => {
  const stay = { ...hotel, name: entry.name, formattedAddress: entry.address };
  for (const city of ['Ghent', 'Gent', 'Gand'].filter(Boolean)) {
    for (const street of [entry.street, entry.alternate].filter(Boolean)) {
      for (const formattedAddress of [
        `${street} ${entry.number}, ${entry.postal} ${city}, Belgium`,
        `${street}, ${entry.number}, B-${entry.postal} ${city}, Belgium`,
        `${entry.number} ${street}, ${entry.postal} ${city}`,
        `${street} ${entry.number}, ${city}`,
      ]) {
        expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBe(entry.file);
        expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBe(entry.website);
      }
    }
  }
  for (const formattedAddress of [
    `${entry.street}, Ghent`,
    `${entry.street} 999, Ghent`,
    `${entry.street} ${entry.number}, 9999 Ghent`,
    `${entry.street} ${entry.number}, Brussels`,
    `${entry.street} ${entry.number}, Ghent Province`,
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBeNull();
  }
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'BE')).toBeNull();
});
it('does not confuse different Ghent hotels, addresses or the nearby castle', () => {
  const hotelStay = {
    ...hotel,
    name: 'Hotel Gravensteen',
    formattedAddress: 'Jan Breydelstraat 35, 9000 Gent',
  };
  expect(curatedExteriorFile(hotelStay, 'BE')).toBe(
    'Gent Jan Breydelstraat 35 - 157254 - onroerenderfgoed.jpg',
  );
  expect(curatedExteriorFile({ ...hotelStay, name: 'Gravensteen' }, 'BE')).toBe(
    'Gent Jan Breydelstraat 35 - 157254 - onroerenderfgoed.jpg',
  );
  expect(
    curatedExteriorFile(
      { ...hotelStay, formattedAddress: 'Jan Breydelstraat 9-11, 9000 Gent' },
      'BE',
    ),
  ).toBeNull();
  const ibis = {
    ...hotel,
    name: 'ibis Gent Centrum Opera',
    formattedAddress: 'Nederkouter 24, 9000 Gent',
  };
  expect(curatedStayWebsite(ibis, 'BE')).toBe('https://all.accor.com/hotel/1455/index.en.shtml');
  expect(
    curatedStayWebsite({ ...ibis, formattedAddress: 'Nederkouter 28, 9000 Gent' }, 'BE'),
  ).toBeNull();
  const budget = {
    ...hotel,
    name: 'ibis budget Gent Centrum Dampoort',
    formattedAddress: 'Koopvaardijlaan 29, 9000 Gent',
  };
  expect(curatedStayWebsite(budget, 'BE')).toBe('https://ibisbudgetgent.be/eng');
  expect(
    curatedStayWebsite({ ...budget, name: 'Adagio Access Gent Centrum Dampoort' }, 'BE'),
  ).toBeNull();
  const novotel = {
    ...hotel,
    name: 'Novotel Gent Centrum',
    formattedAddress: 'Goudenleeuwplein 5, 9000 Gent',
  };
  expect(curatedExteriorFile(novotel, 'BE')).toBe(
    'Hotel van Novotel - 385186 - onroerenderfgoed.jpg',
  );
  expect(
    curatedExteriorFile({ ...novotel, formattedAddress: 'Goudenleeuwplein 52, 9000 Gent' }, 'BE'),
  ).toBeNull();
});

// Wikimedia can return one lead image for distinct encyclopedia articles. Test the hotel
// resolver with both discovery stages, including snapshots sent to the cards during loading.
const exteriorCredit = (name) => ({
  title: `File:${name}`,
  ns: 6,
  imageinfo: [
    {
      url: `https://upload.wikimedia.org/wikipedia/commons/1/12/${encodeURIComponent(name.replaceAll(' ', '_'))}`,
      extmetadata: metadata,
    },
  ],
});

const discoveredHotel = (key, name, latitude) => ({
  ...hotel,
  key,
  name,
  formattedAddress: 'Example Street 1, Example City',
  coordinates: { latitude, longitude: 18.056 },
});

const article = (stay, image) => ({
  title: stay.name,
  coordinates: [{ lat: stay.coordinates.latitude, lon: stay.coordinates.longitude }],
  pageimage: image,
});

it.each([false, true])(
  'withholds a lead image shared by two hotels before either progress or direct-search display (reverse=%s)',
  async (reverse) => {
    const first = discoveredHotel('first', 'Example Inn', 59.332);
    const second = discoveredHotel('second', 'Harbour Hotel', 59.34);
    const third = discoveredHotel('third', 'Garden Hotel', 59.35);
    const shared = 'Example Inn exterior.jpg';
    const unique = 'Garden Hotel exterior.jpg';
    const alternative = 'Harbour Hotel facade.jpg';
    const progress = vi.fn();
    const articles = [article(first, shared), article(second, shared), article(third, unique)];
    const request = vi.fn(async (url) => {
      if (url.hostname.endsWith('.wikipedia.org')) {
        return reply(reverse ? articles.reverse() : articles);
      }
      if (url.searchParams.has('generator')) {
        const name = url.searchParams.get('gsrsearch');
        if (name.includes(first.name.toLowerCase())) {
          return reply([
            { ...exteriorCredit(shared), coordinates: article(first, shared).coordinates },
          ]);
        }
        if (name.includes(second.name.toLowerCase())) {
          return reply([
            {
              ...exteriorCredit(alternative),
              coordinates: article(second, alternative).coordinates,
            },
          ]);
        }
        return reply([]);
      }
      return reply([exteriorCredit(shared), exteriorCredit(unique)]);
    });
    const results = await findStayExteriorPhotos(
      [first, second, third],
      'en',
      'AU',
      undefined,
      request,
      progress,
    );
    expect(results.has(first.key)).toBe(false);
    expect(results.get(second.key)?.file).toBe(alternative.replaceAll(' ', '_'));
    expect(results.get(third.key)?.file).toBe(unique.replaceAll(' ', '_'));
    expect(progress).toHaveBeenCalledTimes(1);
    expect([...progress.mock.calls[0][0].values()].map((credit) => credit.file)).toEqual([
      unique.replaceAll(' ', '_'),
    ]);
    expect(request.mock.calls.some(([url]) => url.searchParams.has('generator'))).toBe(true);
  },
);

it.each([false, true])(
  'reserves a curated file from automatic use by a different hotel (curated property present=%s)',
  async (includeCurated) => {
    const actual = {
      ...hotel,
      key: 'eggers',
      name: 'Hotel Eggers',
      formattedAddress: 'Drottningtorget 2-4, Göteborg',
    };
    const impostor = discoveredHotel('other', 'Hotel Eggers', 59.34);
    const photo = 'Façade of Hotel Eggers in Gothenburg 1.jpg';
    const progress = vi.fn();
    const request = vi.fn(async (url) => {
      if (url.hostname.endsWith('.wikipedia.org')) return reply([article(impostor, photo)]);
      if (url.searchParams.has('generator')) {
        return reply([
          { ...exteriorCredit(photo), coordinates: article(impostor, photo).coordinates },
        ]);
      }
      return reply([exteriorCredit(photo)]);
    });
    const results = await findStayExteriorPhotos(
      includeCurated ? [impostor, actual] : [impostor],
      'en',
      'SE',
      undefined,
      request,
      progress,
    );
    expect(results.has(impostor.key)).toBe(false);
    expect(results.size).toBe(includeCurated ? 1 : 0);
    expect(results.get(actual.key)?.file).toBe(
      includeCurated ? photo.replaceAll(' ', '_') : undefined,
    );
    expect(progress.mock.calls.every(([snapshot]) => !snapshot.has(impostor.key))).toBe(true);
  },
);

it('does not interpret the leading name 1898 The Post as a Belgian postcode', () => {
  const post = {
    ...hotel,
    name: '1898 The Post',
    formattedAddress: '1898 The Post, Graslei 16, 9000 Ghent, Belgium',
  };
  expect(curatedExteriorFile(post, 'BE')).toBe('Ghent De Post (52172521545).jpg');
  expect(curatedStayWebsite(post, 'BE')).toBe('https://www.1898thepost.com/contact/');
  for (const address of [
    '1898 The Post, Graslei 16, 1000 Ghent, Belgium',
    '1898 The Post, Graslei 17, 9000 Ghent, Belgium',
    '1899 Other Hotel, Graslei 16, 9000 Ghent, Belgium',
    '1898 The Post, Graslei 16, 9000 Ghent, 8000, Belgium',
  ]) {
    expect(curatedExteriorFile({ ...post, formattedAddress: address }, 'BE')).toBeNull();
    expect(curatedStayWebsite({ ...post, formattedAddress: address }, 'BE')).toBeNull();
  }
});

it('matches only the verified Gravensteen building, not the similarly named provider record at number 9', () => {
  const gravensteen = { ...hotel, name: 'Gravensteen' };
  const expected = 'Gent Jan Breydelstraat 35 - 157254 - onroerenderfgoed.jpg';
  for (const number of ['35', '35-37', '35;37']) {
    const stay = {
      ...gravensteen,
      formattedAddress: `Gravensteen, Jan Breydelstraat ${number}, 9000 Ghent, Belgium`,
    };
    expect(curatedExteriorFile(stay, 'BE')).toBe(expected);
    expect(curatedStayWebsite(stay, 'BE')).toBe('https://gravensteen.be/en/p/contact');
  }
  for (const number of ['9', '37', '35;99', '9;35', '']) {
    const stay = {
      ...gravensteen,
      formattedAddress: `Gravensteen, Jan Breydelstraat ${number}, 9000 Ghent, Belgium`,
    };
    expect(curatedExteriorFile(stay, 'BE')).toBeNull();
    expect(curatedStayWebsite(stay, 'BE')).toBeNull();
  }
});

// Central listings need an exact property name, city, and reviewed civic number.
it.each([
  {
    country: 'DE',
    names: ['The Westin Grand Berlin', 'Westin Grand Berlin'],
    street: 'Friedrichstraße',
    houseNumbers: ['158-164', '158', '164'],
    file: '2023 The Westin Grand Hotel Berlin.jpg',
    website: 'https://www.marriott.com/en-us/hotels/berwi-the-westin-grand-berlin/overview/',
  },
  {
    country: 'DE',
    names: ['Telegraphenamt', 'Hotel Telegraphenamt', 'Telegraphenamt Berlin'],
    street: 'Monbijoustraße',
    houseNumbers: ['11'],
    file: 'Mitte Monbijoustraße Hotel Telegraphenamt.jpg',
    website: 'https://www.telegraphenamt.com/en/location/',
  },
  {
    country: 'DE',
    names: ['Radisson Collection Hotel Berlin', 'Radisson Collection Hotel, Berlin'],
    street: 'Karl-Liebknecht-Straße',
    houseNumbers: ['3'],
    file: '2023 Radisson Collection Hotel Berlin.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-collection-berlin/contact',
  },
  {
    country: 'DE',
    names: ['Titanic Gendarmenmarkt Berlin', 'Titanic Gendarmenmarkt'],
    street: 'Französische Straße',
    houseNumbers: ['30'],
    file: null,
    website: 'https://www.titanic.com.tr/titanic-gendarmenmarkt-berlin/contact-location',
  },
  {
    country: 'NL',
    names: ['Die Port van Cleve', 'Hotel Die Port van Cleve'],
    street: 'Nieuwezijds Voorburgwal',
    houseNumbers: ['176', '176-180', '180'],
    file: 'Hotel Die Port Van Cleve Nieuwezijds Voorburgwal 176-180 1012 SJ Amsterdam Netherlands (2).jpg',
    website: 'https://www.dieportvancleve.com/contact',
  },
  {
    country: 'NL',
    names: ['De Roode Leeuw', 'Hotel Amsterdam De Roode Leeuw'],
    street: 'Damrak',
    houseNumbers: ['93-94', '93', '94'],
    file: 'Damrak 93-94, Amsterdam.JPG',
    website: 'https://hotelamsterdam.nl/en/about-us/contact/',
  },
  {
    country: 'NL',
    names: ['W Amsterdam'],
    street: 'Spuistraat',
    houseNumbers: ['175'],
    file: '2023 Spuistraat 175, Asd-Spuistraat (1).jpg',
    website: 'https://www.marriott.com/en-us/hotels/amswh-w-amsterdam/overview/',
  },
  {
    country: 'NL',
    names: ['Swissôtel', 'Swissôtel Amsterdam', 'Swissotel Amsterdam'],
    street: 'Damrak',
    houseNumbers: ['96'],
    file: null,
    website: 'https://www.swissotel.com/hotels/amsterdam/explore-hotel/',
  },
  {
    country: 'NL',
    names: ['INK Hotel Amsterdam'],
    street: 'Nieuwezijds Voorburgwal',
    houseNumbers: ['67'],
    file: null,
    website: 'https://www.ink-hotel-amsterdam.com/location/',
  },
])('reconciles central directory property $names', (entry) => {
  const city = entry.country === 'DE' ? 'Berlin' : 'Amsterdam';
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const street of [entry.street, entry.street.replaceAll('ß', 'ss')]) {
        for (const address of [`${street} ${number}, ${city}`, `${street}, ${number}, ${city}`]) {
          const stay = { ...hotel, name, formattedAddress: `${name}, ${address}` };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedExteriorFile(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, entry.country),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${city}`,
            `${street}, 999, ${city}`,
            `${street}, ${city}`,
            `${street} ${number}, Other City`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('does not assign the W Amsterdam photo to the ambiguous W provider record', () => {
  const stay = { ...hotel, name: 'W', formattedAddress: 'Spuistraat 175, Amsterdam' };
  expect(curatedExteriorFile(stay, 'NL')).toBeNull();
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
});

it('recognizes the current Anantara provider alias while retaining its location guard', () => {
  const stay = {
    ...hotel,
    name: 'Anantara Grand Hotel Krasnapolsky',
    formattedAddress: 'Dam 9, Amsterdam',
  };
  expect(curatedExteriorFile(stay, 'NL')).toBe('Hotel Krasnapolsky Amsterdam 2018.jpg');
  expect(curatedStayWebsite(stay, 'NL')).toBe(
    'https://www.anantara.com/en/grand-hotel-krasnapolsky-amsterdam?lang=en',
  );
  expect(curatedExteriorFile({ ...stay, formattedAddress: 'Dam 10, Amsterdam' }, 'NL')).toBeNull();
});

// Real central Rome and Brussels provider addresses retain exact building identity.
it.each([
  {
    country: 'IT',
    names: ['Hotel Forum', 'Hotel Forum Rome', 'Hotel Forum Roma'],
    street: "Via Tor de' Conti",
    houseNumbers: ['25'],
    file: 'Rom, Minervatempel, Kirche San Quirico e Giulitta und Hotel Forum.JPG',
    website: 'https://www.hotelforum.com/en/contact-hotel-forum/',
    alternateStreet: 'Via Tor de’ Conti',
  },
  {
    country: 'IT',
    names: ['Thompson Hotel', 'Thompson Rome'],
    street: 'Via delle Botteghe Oscure',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hyatt.com/thompson-hotels/en-US/romth-thompson-rome/hotel-info',
  },
  {
    country: 'IT',
    names: ['Hosianum Palace', 'Hosianum Palace Hotel'],
    street: 'Via dei Polacchi',
    houseNumbers: ['23'],
    file: null,
    website: 'https://www.hosianum.com/location.php',
  },
  {
    country: 'IT',
    names: ['Kolbe', 'Kolbe Hotel Rome'],
    street: 'Via di San Teodoro',
    houseNumbers: ['48'],
    file: null,
    website: 'https://www.kolbehotelrome.com/contact-us/',
  },
  {
    country: 'IT',
    names: ['Hotel Nerva', 'Nerva Boutique Hotel'],
    street: "Via Tor de' Conti",
    houseNumbers: ['3', '3/4', '4'],
    file: null,
    website: 'https://www.hotelnerva.com/en/contact/',
    alternateStreet: 'Via Tor de’ Conti',
  },
  {
    country: 'IT',
    names: [
      'Cosmopolita Rome Colosseum, Tapestry Collection by Hilton',
      'Cosmopolita Rome Colosseum',
    ],
    street: "Via di Sant'Eufemia",
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/ciataup-cosmopolita-rome-colosseum/hotel-location/',
    alternateStreet: 'Via di S. Eufemia',
  },
  {
    country: 'IT',
    names: ['47 Boutique Hotel'],
    street: 'Via Luigi Petroselli',
    houseNumbers: ['47'],
    file: null,
    website: 'https://www.fortysevenhotel.com/contacts/?lang=en',
  },
  {
    country: 'IT',
    names: ['Hotel Traiano', 'Hotel Traiano Roma'],
    street: 'Via Quattro Novembre',
    houseNumbers: ['154'],
    file: null,
    website: 'https://www.hoteltraiano.it/en/location-and-contacts/',
    alternateStreet: 'Via 4 Novembre',
  },
  {
    country: 'IT',
    names: ['Hotel Pace Helvetia', 'Pace Helvezia Hotel', 'Hotel Pace Helvezia'],
    street: 'Via Quattro Novembre',
    houseNumbers: ['104'],
    file: null,
    website: 'https://www.hotelpacehelveziaroma.it/en/contact/',
    alternateStreet: 'Via IV Novembre',
  },
  {
    country: 'IT',
    names: ['Hotel Romano'],
    street: 'Largo Corrado Ricci',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.hotelromano.it/location/',
  },
  {
    country: 'IT',
    names: ['Roma Luxus Hotel', 'Luxus Roma Hotel'],
    street: 'Largo Angelicum',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.romaluxushotel.com/en/contacts',
  },
  {
    country: 'IT',
    names: ['Hotel Bolivar', 'Bolivar Hotel'],
    street: 'Via della Cordonata',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.bolivarhotel.com/en/contacts.html',
  },
  {
    country: 'IT',
    names: ['Hotel Hiberia'],
    street: 'Via Ventiquattro Maggio',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.hotelhiberia.it/contact-us',
    alternateStreet: 'Via XXIV Maggio',
  },
  {
    country: 'BE',
    names: ['Hôtel des Galeries', 'Hotel des Galeries'],
    street: 'Rue des Bouchers',
    alternateStreet: 'Rue des Bouchers - Beenhouwersstraat',
    houseNumbers: ['36', '38', '36-38'],
    postalCode: '1000',
    file: 'Brussels Rue des Bouchers 36 Beenhouwerstraat 2013-07.jpg',
    website: 'https://hoteldesgaleries.be/contact/',
  },
])('matches central property $names', (entry) => {
  const locality = entry.country === 'IT' ? '00184 Rome RM, Italy' : '1000 Brussels, Belgium';
  const wrongLocality = entry.country === 'IT' ? '00184 Milan, Italy' : '1000 Ghent, Belgium';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, entry.country),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street}, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('limits Hôtel des Galeries to the verified numbered building and Belgian postal area', () => {
  const name = 'Hôtel des Galeries';
  const address =
    'Hôtel des Galeries, Rue des Bouchers - Beenhouwersstraat 36, 1000 Brussels, Belgium';
  const stay = { ...hotel, name, formattedAddress: address };
  expect(curatedExteriorFile(stay, 'BE')).toBe(
    'Brussels Rue des Bouchers 36 Beenhouwerstraat 2013-07.jpg',
  );
  for (const formattedAddress of [
    address.replace('1000 Brussels', '2000 Brussels'),
    address.replace('36,', '37,'),
    address.replace(' 36,', ','),
    address.replace('Rue des Bouchers - Beenhouwersstraat', 'Rue du Lombard - Lombardstraat'),
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress }, 'BE')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress }, 'BE')).toBeNull();
  }
});

// Central Milan and Antwerp provider identities must include exact reviewed civic addresses.
it.each([
  {
    names: ['Room Mate Giulia Hotel', 'Room Mate Giulia', 'Room Mate Collection Giulia'],
    street: 'Via Silvio Pellico',
    houseNumbers: ['4'],
    file: null,
    website: 'https://room-matehotels.com/gb/hotel-giulia-milan/',
    country: 'IT',
  },
  {
    names: ['ODSweet Hotel', 'ODSweet Hotel Milano', 'ODSweet Duomo Milano Hotel'],
    street: 'Via Giuseppe Mazzini',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.odsweethotel.com/en/contacts',
    alternateStreet: 'Via Mazzini',
    country: 'IT',
  },
  {
    names: ['Hotel Rio', 'Hotel Rio Milano', 'Hotel Rio Milan'],
    street: 'Via Giuseppe Mazzini',
    houseNumbers: ['8'],
    file: null,
    website: 'https://hotelriomilano.it/en/location-and-access/',
    alternateStreet: 'Via Mazzini',
    country: 'IT',
  },
  {
    names: ['Hotel La Madonnina', 'La Madonnina Hotel'],
    street: 'Via Giuseppe Mazzini',
    houseNumbers: ['10'],
    file: null,
    website: 'https://hotellamadonninamilano.it/en/location.php',
    alternateStreet: 'Via Mazzini',
    country: 'IT',
  },
  {
    names: ['Straf Hotel', 'STRAFhotel&bar', 'STRAF, Milan, a Member of Design Hotels'],
    street: 'Via San Raffaele',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.straf.it/en/',
    country: 'IT',
  },
  {
    names: ['Galleria Vik Milano', 'Galleria Vik Milano, an SLH Hotel'],
    street: 'Via Silvio Pellico',
    houseNumbers: ['8', '8a'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/mxpgvlx-galleria-vik-milano/hotel-location/',
    country: 'IT',
  },
  {
    names: ['The Gray', 'Sina The Gray'],
    street: 'Via San Raffaele',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.sinahotels.com/en/h/sina-the-gray-milan/location.html',
    country: 'IT',
  },
  {
    names: ['Victor Boutique Hotel'],
    street: 'Via Victor Hugo',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.victorboutiquehotel.com/en',
    country: 'IT',
  },
  {
    names: ['Matilde Boutique Hotel'],
    street: 'Via Spadari',
    houseNumbers: ['1'],
    file: null,
    website: 'https://matildeboutiquehotel.com/en/contact/',
    country: 'IT',
  },
  {
    names: ['The Street Milano Duomo', 'The Street Milano Duomo | a Design Boutique Hotel'],
    street: 'Via Santa Radegonda',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.thestreetmilano.com/',
    country: 'IT',
  },
  {
    names: ['M20 Boutique Hotel', 'M20 Milano'],
    street: 'Via Giuseppe Mazzini',
    houseNumbers: ['20'],
    file: null,
    website: 'https://m20milano.com/contact.html',
    alternateStreet: 'Via Mazzini',
    country: 'IT',
  },
  {
    names: ['P6 Antwerp', 'Hotel P6 Antwerp'],
    street: 'Blauwmoezelstraat',
    houseNumbers: ['6'],
    file: null,
    website: 'https://p6-antwerp.be/en/contact-us/',
    postalCode: '2000',
    country: 'BE',
  },
  {
    names: ['Hotel Matelote', 'Matelote'],
    street: 'Haarstraat',
    houseNumbers: ['11a'],
    file: null,
    website: 'https://www.hotel-matelote.be/index.html',
    postalCode: '2000',
    country: 'BE',
  },
  {
    names: ["'t Sandt", '’t Sandt', "Hotel 't Sandt", 'Hotel ’t Sandt', "Hotel 't Sandt Antwerpen"],
    street: 'Zand',
    houseNumbers: ['17-19', '17', '13-19', '13/19'],
    file: 'Antwerpen Zand 17-19 - 34710 - onroerenderfgoed.jpg',
    website: 'https://www.hotel-sandt.be/',
    postalCode: '2000',
    country: 'BE',
  },
  {
    names: ['Banks', 'Hotel Banks', 'Hotel BANKS Antwerp', 'Banks Antwerp'],
    street: 'Steenhouwersvest',
    houseNumbers: ['55'],
    file: null,
    website: 'https://www.banksantwerpen.be/en',
    postalCode: '2000',
    country: 'BE',
  },
  {
    names: [
      'Sina De La Ville',
      'Sina De La Ville Milan',
      'Sina De La Ville Milano',
      'Hotel De La Ville',
    ],
    street: 'Via Hoepli',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.sinahotels.com/en/h/sina-de-la-ville-milan/location.html',
    alternateStreet: 'Via Ulrico Hoepli',
    country: 'IT',
  },
  {
    names: ['Hotel O Kathedral', 'Hotel O Kathedral Antwerp', 'HotelO Kathedral'],
    street: 'Handschoenmarkt',
    houseNumbers: ['3/7', '3-7', '3'],
    file: null,
    website: 'https://www.hotelokathedral.com/en',
    postalCode: '2000',
    country: 'BE',
  },
])('matches audited central property $names', (entry) => {
  const locality = entry.country === 'IT' ? '20123 Milan MI, Italy' : '2000 Antwerp, Belgium';
  const wrongLocality = entry.country === 'IT' ? '20123 Rome, Italy' : '2000 Ghent, Belgium';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, entry.country),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street}, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
          if (entry.country === 'BE') {
            expect(
              curatedStayWebsite(
                {
                  ...stay,
                  formattedAddress: formattedAddress.replace('2000 Antwerp', '2100 Antwerp'),
                },
                entry.country,
              ),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('matches Matelote civic number with uppercase letter from the provider', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Matelote',
    formattedAddress: 'Hotel Matelote, Haarstraat 11A, 2000 Antwerp, Belgium',
  };
  expect(curatedStayWebsite(stay, 'BE')).toBe('https://www.hotel-matelote.be/index.html');
  expect(
    curatedStayWebsite(
      { ...stay, formattedAddress: stay.formattedAddress.replace('11A', '11') },
      'BE',
    ),
  ).toBeNull();
});

// Central Florence and Ghent provider identities retain strict reviewed civic addresses.
it.each([
  {
    names: ['Albergo Firenze'],
    street: 'Piazza dei Donati',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotelfirenze-fi.it/en/location/',
    alternateStreet: 'Piazza De’ Donati',
    country: 'IT',
  },
  {
    names: ['Hotel Davanzati'],
    street: 'Via Porta Rossa',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.hoteldavanzati.it/hotel-downtown-florence',
    country: 'IT',
  },
  {
    names: [
      'Hotel Cour Saint Georges',
      'Hotel Cour St Georges',
      'Cour Saint Georges',
      'Best Western Cour St Georges',
      'Best Western',
    ],
    street: 'Hoogpoort',
    houseNumbers: ['75', '77', '75-77'],
    file: 'Hoogpoort 75-77 - 132054 - onroerenderfgoed.jpg',
    website: 'https://www.hotelcoursaintgeorges.com/en/',
    postalCode: '9000',
    country: 'BE',
  },
  {
    names: ['Ganda Rooms & Suites'],
    street: 'Houtbriel',
    houseNumbers: ['18'],
    file: null,
    website: 'https://gandaroomsandsuites.be/en/contact-route-parking',
    postalCode: '9000',
    country: 'BE',
  },
  {
    names: ['City Garden rooms', 'City Garden Rooms Ghent', 'City Garden Ghent'],
    street: 'Drabstraat',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.citygardensghent.com/en/',
    postalCode: '9000',
    country: 'BE',
  },
  {
    names: ['Hotel Flandria', 'Flandria Hotel', 'Flandria Hotel Gent Centrum'],
    street: 'Barrestraat',
    houseNumbers: ['3', '3-7'],
    file: null,
    website: 'https://www.flandriahotel.be/en/',
    postalCode: '9000',
    country: 'BE',
  },
])('matches audited central Florence/Ghent property $names', (entry) => {
  const locality = entry.country === 'IT' ? '50122 Florence FI, Italy' : '9000 Ghent, Belgium';
  const wrongLocality = entry.country === 'IT' ? '50122 Rome, Italy' : '9000 Antwerp, Belgium';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, entry.country),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street}, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
          if (entry.country === 'BE') {
            expect(
              curatedStayWebsite(
                { ...stay, formattedAddress: formattedAddress.replace('9000 Ghent', '9050 Ghent') },
                entry.country,
              ),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('limits the former Best Western provider label to the documented Cour Saint Georges property', () => {
  const stay = {
    ...hotel,
    name: 'Best Western',
    formattedAddress: 'Best Western, Hoogpoort 75, 9000 Ghent, Belgium',
  };
  expect(curatedExteriorFile(stay, 'BE')).toBe('Hoogpoort 75-77 - 132054 - onroerenderfgoed.jpg');
  expect(curatedStayWebsite(stay, 'BE')).toBe('https://www.hotelcoursaintgeorges.com/en/');
  for (const address of [
    'Hoogpoort 73, 9000 Ghent, Belgium',
    'Hoogpoort 75, 1000 Brussels, Belgium',
    'Hoogpoort, 9000 Ghent, Belgium',
  ]) {
    expect(curatedExteriorFile({ ...stay, formattedAddress: address }, 'BE')).toBeNull();
    expect(curatedStayWebsite({ ...stay, formattedAddress: address }, 'BE')).toBeNull();
  }
});

it('does not accept an unverified additional Flandria civic number or a different building', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Flandria',
    formattedAddress: 'Hotel Flandria, Barrestraat 1;3;5;7, 9000 Ghent, Belgium',
  };
  expect(curatedExteriorFile(stay, 'BE')).toBeNull();
  expect(curatedStayWebsite(stay, 'BE')).toBeNull();
  expect(
    curatedStayWebsite({ ...stay, formattedAddress: 'Barrestraat 1, 9000 Ghent, Belgium' }, 'BE'),
  ).toBeNull();
});

it('does not match the red commercial number next to Hotel Davanzati', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Davanzati',
    formattedAddress: 'Via Porta Rossa 5/r, 50123 Florence FI, Italy',
  };
  expect(curatedStayWebsite(stay, 'IT')).toBeNull();
});

// Central Venice and Bruges provider records retain exact, independently verified addresses.
it.each([
  {
    names: ['Hotel San Luca', 'San Luca Hotel'],
    street: 'Calle dei Fabbri',
    houseNumbers: ['4671'],
    file: null,
    website: 'https://www.hotelsanlucavenezia.it/en/location/',
    country: 'IT',
  },
  {
    names: ['Hotel Alcyone', 'Alcyone Hotel'],
    street: 'Calle dei Fabbri',
    houseNumbers: ['4712'],
    file: null,
    website: 'https://bzarhotels.it/hotel/alcyone-hotel-venice/',
    country: 'IT',
  },
  {
    names: ['Hotel Al Codega', 'Al Codega Hotel'],
    street: 'Corte del Forno Vecio',
    houseNumbers: ['4435'],
    file: null,
    website: 'https://www.hotelalcodega.com/',
    alternateStreet: 'Corte del Forno Vecchio',
    country: 'IT',
  },
  {
    names: ['Hotel Bella Venezia', 'Bella Venezia Hotel'],
    street: 'Calle dei Fabbri',
    houseNumbers: ['4710'],
    file: null,
    website: 'https://www.bellaveneziahotel.it/location',
    country: 'IT',
  },
  {
    names: ['Malleberg', 'Hotel Malleberg'],
    street: 'Hoogstraat',
    houseNumbers: ['7'],
    file: null,
    website: 'https://hotelmalleberg.be/location/',
    postalCode: '8000',
    country: 'BE',
  },
  {
    names: ['Die Swaene', 'Hotel Die Swaene'],
    street: 'Steenhouwersdijk',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.dieswaene.be/en/',
    postalCode: '8000',
    country: 'BE',
  },
  {
    names: ['Botaniek', 'Hotel Botaniek'],
    street: 'Waalsestraat',
    houseNumbers: ['23'],
    file: null,
    website: 'https://www.botaniek.be/en/contact',
    postalCode: '8000',
    country: 'BE',
  },
  {
    names: ['Jan Brito', 'Hotel Jan Brito'],
    street: 'Freren Fonteinstraat',
    houseNumbers: ['1'],
    file: 'Brugge Freren Fonteinstraat 1 - 116873 - onroerenderfgoed.jpg',
    website: 'https://janbrito.com/contact',
    postalCode: '8000',
    country: 'BE',
  },
  {
    names: ['The Black Swan Hotel', 'Black Swan Hotel'],
    street: 'Riddersstraat',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.theblackswanhotel.com/contact',
    postalCode: '8000',
    country: 'BE',
  },
  {
    names: ['Patritius', 'Hotel Patritius'],
    street: 'Riddersstraat',
    houseNumbers: ['11'],
    file: 'Brugge Ridderstraat 11 - 115638 - onroerenderfgoed.jpg',
    website: 'https://www.hotelpatritius.be/en/p/contact',
    postalCode: '8000',
    country: 'BE',
  },
  {
    names: ['Heritage Hotel', 'Hotel Heritage', 'Relais & Châteaux Hotel Heritage'],
    street: 'Niklaas Desparsstraat',
    houseNumbers: ['11'],
    file: 'Niklaas Desparsstraat 11 Brügge.jpg',
    website: 'https://www.hotel-heritage.com/location/',
    postalCode: '8000',
    country: 'BE',
  },
  {
    names: ['De Orangerie'],
    street: 'Kartuizerinnenstraat',
    houseNumbers: ['10'],
    file: 'Bruges 20190109 042.jpg',
    website: 'https://hotelorangerie.be/',
    postalCode: '8000',
    country: 'BE',
  },
  {
    names: ['Pandhotel'],
    street: 'Pandreitje',
    houseNumbers: ['16'],
    file: null,
    website: 'https://pandhotel.com/',
    postalCode: '8000',
    country: 'BE',
  },
])('matches audited central Venice or Bruges property $names', (entry) => {
  const locality = entry.country === 'IT' ? '30124 Venice VE, Italy' : '8000 Bruges, Belgium';
  const wrongLocality = entry.country === 'IT' ? '30124 Florence FI, Italy' : '8000 Ghent, Belgium';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, entry.country),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street}, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
            `${number}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
          if (entry.country === 'BE') {
            expect(
              curatedStayWebsite(
                {
                  ...stay,
                  formattedAddress: formattedAddress.replace('8000 Bruges', '9000 Bruges'),
                },
                entry.country,
              ),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('keeps neighbouring Venice hotels distinct', () => {
  const alcyone = {
    ...hotel,
    name: 'Hotel Alcyone',
    formattedAddress: 'Hotel Alcyone, Calle dei Fabbri, 4710, 30124 Venice VE, Italy',
  };
  expect(curatedStayWebsite(alcyone, 'IT')).toBeNull();
  expect(
    curatedStayWebsite(
      {
        ...alcyone,
        name: 'Hotel Bella Venezia',
        formattedAddress: 'Hotel Bella Venezia, Calle dei Fabbri, 4712, 30124 Venice VE, Italy',
      },
      'IT',
    ),
  ).toBeNull();
});

it('rejects the unverified civic-number-only central Venice addresses', () => {
  for (const [name, number] of [
    ['Hotel Rialto', '5149'],
    ['Hotel Palazzo Bembo', '4793'],
  ]) {
    const stay = { ...hotel, name, formattedAddress: `${name}, ${number}, 30124 Venice VE, Italy` };
    expect(curatedExteriorFile(stay, 'IT')).toBeNull();
    expect(curatedStayWebsite(stay, 'IT')).toBeNull();
  }
});

// Match the exact live central Naples or Rotterdam listing, not a similar property or address.
it.each([
  {
    names: ['MH Design Hotel'],
    street: 'Via Chiaia',
    houseNumbers: ['238', '245'],
    file: null,
    website: 'https://www.mhhotel.it/en/how-to-reach-us/',
    country: 'IT',
    testLocality: '80132 Naples Naples, Italy',
  },
  {
    names: ['Hotel Matilde', 'Matilde Lifestyle Hotel'],
    street: 'Piazzetta Matilde Serao',
    houseNumbers: ['7', '7/piano1-interno1', '7/piano 1 - interno 1'],
    file: null,
    website: 'https://www.matildehotel.com/en/get-in-touch/',
    country: 'IT',
    testLocality: '80132 Naples Naples, Italy',
  },
  {
    names: [
      'Luxury Art Resort Galleria Umberto I',
      'Art Resort Galleria Umberto',
      'Art Resort Galleria Umberto I',
    ],
    street: 'Galleria Umberto I',
    houseNumbers: ['83'],
    file: null,
    website: 'https://www.artresortgalleriaumberto.com/en/resort-located-in-naples',
    country: 'IT',
    testLocality: '80132 Naples Naples, Italy',
  },
  {
    names: ['Aparthotel Plebiscito', 'Hotel Plebiscito ApartHotel', 'Hotel Plebiscito'],
    street: 'Via Chiaia',
    houseNumbers: ['79'],
    file: null,
    website: 'https://www.aparthotelplebiscito.eu/en/',
    country: 'IT',
    testLocality: '80121 Naples Naples, Italy',
  },
  {
    names: [
      'Postillion',
      'Postillion Hotel WTC Rotterdam',
      'Postillion Hotel Rotterdam City Centre',
    ],
    street: 'Meent',
    houseNumbers: ['110'],
    file: null,
    website: 'https://postillionhotels.com/en/rotterdam/',
    requireHouseNumber: true,
    country: 'NL',
    testLocality: '3011 JS Rotterdam, Netherlands',
  },
  {
    names: ['Teleport hotel', 'Rotterdam Teleport Hotel', 'Teleport Hotel Rotterdam'],
    street: 'Schiekade',
    houseNumbers: ['730'],
    file: null,
    website: 'https://rotterdam.teleporthotel.com/home/',
    requireHouseNumber: true,
    country: 'NL',
    testLocality: '3032 AL Rotterdam, Netherlands',
  },
  {
    names: ['Motto by Hilton Rotterdam City Centre', 'Motto by Hilton Rotterdam City Center'],
    street: 'Botersloot',
    houseNumbers: ['125'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/rtmblua-motto-rotterdam-city-centre/',
    requireHouseNumber: true,
    country: 'NL',
    testLocality: '3011 HE Rotterdam, Netherlands',
  },
  {
    names: ['easyHotel Rotterdam City Centre', 'easyHotel Rotterdam City Center'],
    street: 'Westblaak',
    houseNumbers: ['67'],
    file: null,
    website: 'https://www.easyhotel.com/nl/hotels/netherlands/rotterdam/rotterdam-city-centre',
    requireHouseNumber: true,
    country: 'NL',
    testLocality: '3012 KE Rotterdam, Netherlands',
  },
  {
    names: ['Emma Next', 'Hotel Emma Next'],
    street: 'Eendrachtsplein',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.hotelemmanext.nl/en/',
    requireHouseNumber: true,
    country: 'NL',
    testLocality: '3012 LA Rotterdam, Netherlands',
  },
  {
    names: ['Maurits Apartments & Suites'],
    street: 'Mauritsweg',
    houseNumbers: ['49'],
    file: null,
    website: 'https://www.mauritsapartments.nl/contact/',
    requireHouseNumber: true,
    country: 'NL',
    testLocality: '3012 JW Rotterdam, Netherlands',
  },
  {
    names: ['Rooms on Water'],
    street: 'Wolfshoek',
    houseNumbers: ['3'],
    file: null,
    website: 'https://roomsonwater.nl/en/contact-us/',
    requireHouseNumber: true,
    country: 'NL',
    testLocality: '3011 TK Rotterdam, Netherlands',
  },
  {
    names: ['Chiaia Hotel de Charme'],
    street: 'Via Chiaia',
    houseNumbers: ['216'],
    file: null,
    website: 'https://www.hotelchiaja.it/en/',
    country: 'IT',
    testLocality: '80132 Naples Naples, Italy',
  },
  {
    names: ['Marriott'],
    street: 'Weena',
    houseNumbers: ['686'],
    file: 'Millennium Tower aan het Weena in Rotterdam.jpg',
    website: 'https://www.marriott.com/en-us/hotels/rtmmn-rotterdam-marriott-hotel/overview/',
    requireHouseNumber: true,
    country: 'NL',
    testLocality: '3012 CN Rotterdam, Netherlands',
  },
])('matches audited central Naples or Rotterdam property $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality =
    entry.country === 'IT' ? '80132 Rome, Italy' : '3012 CN Amsterdam, Netherlands';
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const formattedAddress of [
        `${name}, ${entry.street} ${number}, ${locality}`,
        `${name}, ${entry.street}, ${number}, ${locality}`,
      ]) {
        const stay = { ...hotel, name, formattedAddress };
        expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
        expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
        expect(curatedStayWebsite(stay, 'SE')).toBeNull();
        expect(
          curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, entry.country),
        ).toBeNull();
        for (const bad of [
          `${entry.street} 999, ${locality}`,
          `${entry.street}, 999, ${locality}`,
          `${entry.street}, ${locality}`,
          `${entry.street} ${number}, ${wrongLocality}`,
          `Unrelated Street ${number}, ${locality}`,
          `${number}, ${locality}`,
        ]) {
          expect(curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country)).toBeNull();
          expect(curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country)).toBeNull();
        }
      }
    }
  }
});

it('matches only the documented Matilde civic number and suite when specified', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Matilde',
    formattedAddress:
      'Hotel Matilde, Piazzetta Matilde Serao, 7/piano 1 - interno 1, 80132 Naples Naples, Italy',
  };
  expect(curatedStayWebsite(stay, 'IT')).toBe('https://www.matildehotel.com/en/get-in-touch/');
  expect(
    curatedStayWebsite(
      { ...stay, formattedAddress: stay.formattedAddress.replace('interno 1', 'interno 2') },
      'IT',
    ),
  ).toBeNull();
});

it('does not promote a closed or unconfirmed Rotterdam hotel or use the wrong Emma property', () => {
  for (const [name, formattedAddress] of [
    ['Grand Hotel Central', 'Kruiskade 12, 3012 EH Rotterdam, Netherlands'],
    ['Hotel Bazar', 'Witte de Withstraat 16, 3012 BP Rotterdam, Netherlands'],
    ['Hotel Emma', 'Nieuwe Binnenweg 6, 3015 BA Rotterdam, Netherlands'],
    ['Emma Next', 'Nieuwe Binnenweg 6, 3015 BA Rotterdam, Netherlands'],
  ]) {
    const stay = { ...hotel, name, formattedAddress };
    expect(curatedExteriorFile(stay, 'NL')).toBeNull();
    expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  }
});

it('distinguishes the Postillion hotel and convention-centre addresses', () => {
  const stay = {
    ...hotel,
    name: 'Postillion',
    formattedAddress: 'Beursplein 37, 3011 AA Rotterdam, Netherlands',
  };
  expect(curatedStayWebsite(stay, 'NL')).toBeNull();
});

// Match reviewed central Dutch properties and reject nearby branches or missing identity.
it.each([
  {
    names: ['Corona', 'Boutique Hotel Corona', 'Hotel Corona'],
    street: 'Buitenhof',
    houseNumbers: ['39', '39-42'],
    file: 'Den Haag - Buitenhof 39-42.JPG',
    website: 'https://www.corona.nl/en/contact/',
    requireHouseNumber: true,
    testLocality: '2513 AH The Hague, Netherlands',
  },
  {
    names: ["'t Goude Hooft", "Hotel 't Goude Hooft"],
    street: 'Dagelijkse Groenmarkt',
    houseNumbers: ['13'],
    file: "'t Goude Hooft - de Haagse Herberg (8163065987).jpg",
    website: 'https://tgoudehooft.nl/en/hotel/',
    requireHouseNumber: true,
    testLocality: '2513 AL The Hague, Netherlands',
  },
  {
    names: ['Parkhotel Den Haag', 'Park Centraal Den Haag', 'Park Centraal The Hague'],
    street: 'Molenstraat',
    houseNumbers: ['53'],
    file: 'Park Hotel Molenstraat The Hague.jpg',
    website: 'https://www.parkcentraal.com/den-haag/contact/',
    requireHouseNumber: false,
    testLocality: '2513 BJ The Hague, Netherlands',
    postalCode: '2513bj',
  },
  {
    names: ['Staybridge Suites The Hague - Parliament', 'Staybridge Suites The Hague – Parliament'],
    street: 'Lange Vijverberg',
    houseNumbers: ['11', '10', '10-11', '10/11'],
    file: null,
    website: 'https://www.ihg.com/staybridge/hotels/us/en/the-hague/hagrl/hoteldetail',
    requireHouseNumber: true,
    testLocality: '2513 AC The Hague, Netherlands',
  },
  {
    names: ['Novotel Den Haag City Centre', 'Novotel The Hague City Centre'],
    street: 'Hofweg',
    houseNumbers: ['5', '5-7'],
    file: null,
    website: 'https://all.accor.com/hotel/1180/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '2511 AA The Hague, Netherlands',
  },
  {
    names: [
      'Ibis Styles',
      'ibis Styles Den Haag City Centre',
      'Berlage Hotel',
      'Berlage Hotel, BW Signature Collection',
    ],
    street: 'Kerkplein',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.bestwestern.com/en-us/book/hotel/92754',
    requireHouseNumber: true,
    testLocality: '2513 AZ The Hague, Netherlands',
  },
  {
    names: ['ARQ Paleis Hotel', 'Paleis Hotel'],
    street: 'Molenstraat',
    houseNumbers: ['26'],
    file: null,
    website: 'https://www.arqpaleishotel.nl/en/contact',
    requireHouseNumber: true,
    testLocality: '2513 BL The Hague, Netherlands',
  },
  {
    names: [
      'easy Hotel den Haag City Centre',
      'easyHotel The Hague City Centre',
      'easyHotel Den Haag City Centre',
    ],
    street: 'Parkstraat',
    houseNumbers: ['31'],
    file: null,
    website: 'https://www.easyhotel.com/hotels/netherlands/the-hague/the-hague-city-centre',
    requireHouseNumber: true,
    testLocality: '2514 JD The Hague, Netherlands',
  },
  {
    names: ['The Collector', 'The Collector Hotel'],
    street: 'Haagsche Bluf',
    houseNumbers: ['52'],
    file: null,
    website: 'https://www.thecollectorhotel.com/contact',
    requireHouseNumber: true,
    testLocality: '2511 CP The Hague, Netherlands',
  },
  {
    names: ['PLAZA Premium Den Haag City Center', 'PLAZA Premium The Hague City Center'],
    street: 'Grote Marktstraat',
    houseNumbers: ['36-40'],
    file: null,
    website: 'https://plazahotels.de/nl/hotel-den-haag-city',
    requireHouseNumber: true,
    testLocality: '2511 BJ The Hague, Netherlands',
  },
  {
    names: ['Mövenpick', 'Mövenpick Hotel The Hague', 'Movenpick Hotel The Hague'],
    street: 'Paleisstraat',
    houseNumbers: ['5'],
    file: null,
    website: 'https://movenpick.accor.com/en/hotels/the-hague/B4T5.html',
    requireHouseNumber: false,
    testLocality: '2514 JA The Hague, Netherlands',
    postalCode: '2514ja',
  },
  {
    names: ['Townhouse Hotel Den Haag', 'Townhouse Hotel The Hague'],
    street: 'Bleijenburg',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.townhousehotels.nl/en/the-hague',
    requireHouseNumber: true,
    testLocality: '2511 VC The Hague, Netherlands',
  },
  {
    names: ['De Salon van Fagel', 'Boutique Hotel De Salon van Fagel'],
    street: 'Noordeinde',
    houseNumbers: ['140c'],
    file: null,
    website: 'https://www.salonvanfagel.nl/en/contact',
    requireHouseNumber: true,
    testLocality: '2514 GP The Hague, Netherlands',
  },
  {
    names: ['The Ald', 'The ALD Boutique Hotel'],
    street: 'Fluwelen Burgwal',
    houseNumbers: ['42'],
    file: null,
    website: 'https://thealdhotel.com/en/location/',
    requireHouseNumber: true,
    testLocality: '2511 CJ The Hague, Netherlands',
  },
  {
    names: ['Petit Beijers', 'Logement Petit Beijers'],
    street: 'Vismarkt',
    houseNumbers: ['16-18', '16', '18'],
    file: null,
    website: 'https://petitbeijers.com/',
    requireHouseNumber: false,
    testLocality: '3511 KS Utrecht, Netherlands',
    postalCode: '3511ks',
  },
  {
    names: ['The Hunfeld', 'The Hunfeld Hotel'],
    street: 'Mariaplaats',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.thehunfeld.com/en/contact',
    requireHouseNumber: true,
    testLocality: '3511 LH Utrecht, Netherlands',
  },
  {
    names: ['Conscious Hotel', 'Conscious Hotel Oudegracht', 'Conscious Hotels Utrecht Oudegracht'],
    street: 'Oudegracht',
    houseNumbers: ['245'],
    file: null,
    website: 'https://conscioushotels.com/stay/oudegracht-utrecht',
    requireHouseNumber: true,
    testLocality: '3511 NL Utrecht, Netherlands',
  },
  {
    names: ['Hotel Domstad'],
    street: 'Parkstraat',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.hoteldomstad.nl/en/Contact.html',
    requireHouseNumber: true,
    testLocality: '3581 PA Utrecht, Netherlands',
  },
  {
    names: ['Leonardo Hotel Utrecht City Centre', 'Leonardo Hotel Utrecht City Center'],
    street: 'Vredenburg',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.leonardo-hotels.nl/utrecht/leonardo-hotel-utrecht-city-center',
    requireHouseNumber: true,
    testLocality: '3511 BA Utrecht, Netherlands',
  },
  {
    names: ['City Center Lodge Utrecht', 'City Centre Lodge Utrecht'],
    street: 'Wittevrouwensingel',
    houseNumbers: ['37'],
    file: null,
    website: 'https://www.citycenterlodgeutrecht.nl/',
    requireHouseNumber: true,
    testLocality: '3581 GD Utrecht, Netherlands',
  },
  {
    names: [
      'Crowne Plaza Utrecht Central Station',
      'Crowne Plaza Utrecht - Central Station',
      'Crowne Plaza Utrecht - Centraal Station',
    ],
    street: 'Catharijne Esplanade',
    houseNumbers: ['13'],
    file: null,
    website: 'https://www.ihg.com/crowneplaza/hotels/nl/nl/utrecht/utcur/hoteldetail',
    requireHouseNumber: true,
    testLocality: '3511 WK Utrecht, Netherlands',
  },
  {
    names: [
      'Ibis',
      'ibis Den Haag City Centre',
      'ibis The Hague City Centre',
      'ibis Den Haag City Center',
    ],
    street: 'Jan Hendrikstraat',
    houseNumbers: ['10'],
    file: null,
    website: 'https://all.accor.com/hotel/3701/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '2512 GL The Hague, Netherlands',
  },
])('matches audited Hague or Utrecht property $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/The Hague|Utrecht/u, 'Amsterdam');
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const formattedAddress of [
        `${name}, ${entry.street} ${number}, ${locality}`,
        `${name}, ${entry.street}, ${number}, ${locality}`,
      ]) {
        const stay = { ...hotel, name, formattedAddress };
        expect(curatedExteriorFile(stay, 'NL')).toBe(entry.file);
        expect(curatedStayWebsite(stay, 'NL')).toBe(entry.website);
        expect(curatedStayWebsite(stay, 'SE')).toBeNull();
        expect(curatedStayWebsite({ ...stay, accommodationType: 'HOSTEL' }, 'NL')).toBeNull();
        for (const bad of [
          `${entry.street} 999, ${locality}`,
          `${entry.street}, 999, ${locality}`,
          `${entry.street} ${number}, ${wrongLocality}`,
          `Unrelated Street ${number}, ${locality}`,
        ]) {
          expect(curatedExteriorFile({ ...stay, formattedAddress: bad }, 'NL')).toBeNull();
          expect(curatedStayWebsite({ ...stay, formattedAddress: bad }, 'NL')).toBeNull();
        }
      }
      const missing = { ...hotel, name, formattedAddress: `${entry.street}, ${locality}` };
      expect(curatedStayWebsite(missing, 'NL')).toBe(
        entry.requireHouseNumber ? null : entry.website,
      );
      expect(curatedExteriorFile(missing, 'NL')).toBe(entry.requireHouseNumber ? null : entry.file);
      if ('postalCode' in entry) {
        for (const bad of [
          locality.replace(/^\d{4}\s?[A-Z]{2}/u, '9999 ZZ'),
          locality.replace(/^\d{4}\s?[A-Z]{2}\s+/u, ''),
        ]) {
          expect(
            curatedStayWebsite({ ...missing, formattedAddress: `${entry.street}, ${bad}` }, 'NL'),
          ).toBeNull();
          expect(
            curatedStayWebsite(
              { ...missing, formattedAddress: `${entry.street} ${number}, ${bad}` },
              'NL',
            ),
          ).toBeNull();
          expect(
            curatedExteriorFile({ ...missing, formattedAddress: `${entry.street}, ${bad}` }, 'NL'),
          ).toBeNull();
        }
      }
    }
  }
});

it('does not accept inconsistent central Dutch provider addresses', () => {
  for (const [name, formattedAddress] of [
    ['Daen’s Hotel', 'Minrebroederstraat 1, 3512 GS Utrecht, Netherlands'],
    ['De Lola podshotel', 'Haagsche Bluf 41, 2511 CN The Hague, Netherlands'],
    [
      'Holiday Inn Express The Hague - Parliament',
      'Casuariestraat, 2511 VA The Hague, Netherlands',
    ],
    ['the velvet lodge', 'Fluwelen Burgwal, 2511 CH The Hague, Netherlands'],
    ['Ibis', 'Kerkplein 3, 2513 AZ The Hague, Netherlands'],
    ['Ibis Styles', 'Jan Hendrikstraat 10, 2512 GL The Hague, Netherlands'],
  ]) {
    const stay = { ...hotel, name, formattedAddress };
    expect(curatedExteriorFile(stay, 'NL')).toBeNull();
    expect(curatedStayWebsite(stay, 'NL')).toBeNull();
  }
});

// Match reviewed Bologna/Liège properties, never a similarly named branch or accommodation type.
it.each([
  {
    names: ['Hotel Roma'],
    street: "Via Massimo D'Azeglio",
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.hotelroma.biz/en',
    testLocality: '40121 Bologna BO, Italy',
    country: 'IT',
  },
  {
    names: ['Albergo delle Drapperie'],
    street: 'Via Drapperie',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.albergodrapperie.com/en/contatti-informazioni-hotel-bologna/',
    testLocality: '40124 Bologna BO, Italy',
    country: 'IT',
  },
  {
    names: ['Grand Hotel Majestic Già Baglioni'],
    street: "Via dell'Indipendenza",
    houseNumbers: ['8'],
    file: null,
    website:
      'https://grandhotelmajestic.duetorrihotels.com/en/luxury-hotel-italy-5-stars-bologna/contacts',
    testLocality: '40121 Bologna BO, Italy',
    country: 'IT',
  },
  {
    names: ['Hotel Panorama', 'Albergo Panorama'],
    street: 'Via Giovanni Livraghi',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.hotelpanoramabologna.it/',
    testLocality: '40121 Bologna BO, Italy',
    country: 'IT',
  },
  {
    names: ['Hotel Palace'],
    street: 'Via Monte Grappa',
    houseNumbers: ['9/2'],
    file: null,
    website: 'https://www.hotelpalacebologna.com/en/',
    testLocality: '40121 Bologna BO, Italy',
    country: 'IT',
  },
  {
    names: ["Corona d'Oro", "Hotel Corona d'Oro", "Hotel Corona d'Oro 1890"],
    street: 'Via Guglielmo Oberdan',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.hco.it/it/hotel-4-stelle-bologna-centro/contatti-e-posizione',
    testLocality: '40121 Bologna BO, Italy',
    country: 'IT',
  },
  {
    names: ['Residenza Due Torri', 'Residenza 2 Torri'],
    street: 'Via degli Usberti',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.albergocentralebologna.it/en/portfolio-articoli/triple-room-due-torri/',
    testLocality: '40121 Bologna BO, Italy',
    country: 'IT',
  },
  {
    names: ['Palazzo Bolognini - Casa Isolani', 'Casa Isolani Santo Stefano'],
    street: 'Piazza Santo Stefano',
    houseNumbers: ['16'],
    file: null,
    website: 'https://casaisolani.com/',
    testLocality: '40125 Bologna BO, Italy',
    country: 'IT',
  },
  {
    names: ['Hôtel Neuvice', 'Hotel Neuvice'],
    street: 'En Neuvice',
    houseNumbers: ['45'],
    file: null,
    website: 'https://www.hotelneuvice.be/en/contact',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: ['Chez mamy'],
    street: 'Rue de la Boucherie',
    houseNumbers: ['7'],
    file: null,
    website: 'https://chezmamy.be/reservation/',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: ['Radisson Hotel Liège City Centre', 'Radisson Liège City Centre'],
    street: 'Rue des Bons Enfants',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-liege-city-centre',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: ['Van der Valk Sélys', 'Van der Valk Hotel Liège Sélys'],
    street: 'Mont Saint-Martin',
    houseNumbers: ['11', '9-11'],
    file: null,
    website: 'https://www.hotelselys.be/en/contact',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: ["Hôtel Hors Chateau et Bistro'n Home", 'Hôtel Hors-Château', 'Hotel Hors Chateau'],
    street: 'Rue Hors-Château',
    houseNumbers: ['62'],
    file: 'LIEGE Rue Hors-Château 62 (1).JPG',
    website:
      'https://www.hors-chateau.be/index.php/en/home-2/presentation-de-l-hotel-hors-chateau-2',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: ['Pentahotel Liège', 'Pentahotel Liege'],
    street: 'Boulevard de la Sauvenière',
    houseNumbers: ['100'],
    file: null,
    website: 'https://www.ihg.com/spnd/hotels/gb/en/liege/brulg/hoteldetail',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: ['N°5 – Bed & Breakfast', 'N°5 - Bed & Breakfast'],
    street: 'Place Saint-Barthélemy',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.n5bednbreakfast.be/contact/',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: ['Hôtel les Acteurs', 'Hotel Les Acteurs'],
    street: 'Rue des Urbanistes',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.lesacteurs.be/',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: ['Auberge de Jeunesse Georges Simenon'],
    street: 'Rue Georges Simenon',
    houseNumbers: ['2'],
    file: null,
    website: 'https://lesaubergesdejeunesse.be/en/les-auberges/liege/',
    testLocality: '4020 Liège, Belgium',
    country: 'BE',
    postalCode: '4020',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Mercure Liege City Centre', 'Mercure Liège City Centre'],
    street: 'Rue Saint-Léonard',
    houseNumbers: ['182'],
    file: null,
    website: 'https://all.accor.com/hotel/B665/index.en.shtml',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
  {
    names: [
      'Congrès Hotel Liège van der valk',
      'Van der Valk Hotel Liège Congrès',
      'Van der Valk Congrès Hotel Liège',
    ],
    street: "Esplanade de l'Europe",
    houseNumbers: ['2'],
    file: '20180923 liege24.jpg',
    website: 'https://www.congreshotelliege.be/en/hotel-liege-belgium',
    testLocality: '4020 Liège, Belgium',
    country: 'BE',
    postalCode: '4020',
  },
  {
    names: ['Le Campanile', 'Campanile Liege Luik'],
    street: 'Rue Jean-Baptiste Juppin',
    houseNumbers: ['17', '17/18'],
    file: null,
    website: 'https://liege.campanile.com/en-us/',
    testLocality: '4000 Liège, Belgium',
    country: 'BE',
    postalCode: '4000',
  },
])('matches audited Bologna or Liège accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Bologna BO|Liège/u, 'Milan');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const formattedAddress of [
        `${name}, ${entry.street} ${number}, ${locality}`,
        `${name}, ${entry.street}, ${number}, ${locality}`,
      ]) {
        const stay = { ...hotel, name, accommodationType: type, formattedAddress };
        expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
        expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
        expect(curatedStayWebsite(stay, 'SE')).toBeNull();
        expect(
          curatedStayWebsite(
            { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
            entry.country,
          ),
        ).toBeNull();
        for (const bad of [
          `${entry.street} 999, ${locality}`,
          `${entry.street}, 999, ${locality}`,
          `${entry.street} ${number}, ${wrongLocality}`,
          `Unrelated Street ${number}, ${locality}`,
          `${entry.street}, ${locality}`,
        ]) {
          expect(curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country)).toBeNull();
          expect(curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country)).toBeNull();
        }
        if ('postalCode' in entry) {
          expect(
            curatedStayWebsite(
              { ...stay, formattedAddress: `${entry.street} ${number}, 9999 Liège, Belgium` },
              'BE',
            ),
          ).toBeNull();
        }
      }
    }
  }
});

it('does not assign a shared building, generic hostel or contradictory provider address', () => {
  for (const [name, formattedAddress, country] of [
    ['Alle Torri', 'Via Giovanni Livraghi 1, 40121 Bologna BO, Italy', 'IT'],
    ['Hotel Palace', 'Via Monte Grappa 9, 40121 Bologna BO, Italy', 'IT'],
    ['Albergo Centrale', 'Via della Zecca 2, 40121 Bologna BO, Italy', 'IT'],
    ['Albergo Centrale', 'Via Bertiera 7, 40126 Bologna BO, Italy', 'IT'],
    ['Hotel San Donato', 'Via del Carro 2, 40125 Bologna BO, Italy', 'IT'],
    ['Hôtel Ibis Styles Liège Guillemins', 'Rue des Guillemins 135, 4020 Liège, Belgium', 'BE'],
    ["L'Univers", 'Rue des Guillemins 116, 4020 Liège, Belgium', 'BE'],
  ]) {
    const stay = { ...hotel, name, formattedAddress };
    expect(curatedExteriorFile(stay, country)).toBeNull();
    expect(curatedStayWebsite(stay, country)).toBeNull();
  }
  expect(
    curatedStayWebsite(
      {
        ...hotel,
        name: 'Auberge de Jeunesse Georges Simenon',
        accommodationType: 'HOSTEL',
        formattedAddress: 'Rue Georges Simenon 4, 4020 Liège, Belgium',
      },
      'BE',
    ),
  ).toBeNull();
});

// Match reviewed Turin/Leuven properties, never a similarly named branch or accommodation type.
it.each([
  {
    names: ['Le Petit Hotel'],
    street: "Via San Francesco d'Assisi",
    houseNumbers: ['21'],
    file: null,
    website: 'https://www.lepetithotel.it/en/contacts/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Hilton Turin Centre'],
    street: "Via dell'Arcivescovado",
    houseNumbers: ['18'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/trnithi-hilton-turin-centre/hotel-location/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Hotel Victoria Torino'],
    street: 'Via Nino Costa',
    houseNumbers: ['4'],
    file: null,
    website: 'https://hotelvictoria-torino.com/en-us/booking',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Attic hostel', 'Attic Hostel Torino'],
    street: 'Piazza Pietro Paleocapa',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.attichostel.it/?lang=en',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Best Quality Hotel Gran Mogol'],
    street: 'Via Guarino Guarini',
    houseNumbers: ['2'],
    file: null,
    website: 'https://granmogol.bqhotel.it/en/le-camere/economy-double-room/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Astoria', 'Hotel Astoria Torino'],
    street: 'Via Venti Settembre',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotelastoriatorino.it/en/contacts/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Concord', 'Hotel Concord Torino'],
    street: 'Via Giuseppe Luigi Lagrange',
    houseNumbers: ['47'],
    file: null,
    website: 'https://www.hotelconcordtorino.com/en/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ["Artua'  & Solferino", "Artua' & Solferino", 'Hotel Artuà & Solferino'],
    street: 'Via Angelo Brofferio',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.hotelartuasolferino.it/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['NH Collection Piazza Carlina', 'NH Collection Torino Piazza Carlina'],
    street: 'Piazza Carlo Emanuele II',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-torino-piazza-carlina',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Hotel Bologna'],
    street: 'Corso Vittorio Emanuele II',
    houseNumbers: ['60'],
    file: null,
    website: 'https://hotelbolognasrl.it/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Starhotel Majestic', 'Starhotels Majestic'],
    street: 'Corso Vittorio Emanuele II',
    houseNumbers: ['54'],
    file: null,
    website: 'https://www.starhotels.com/en/our-hotels/majestic-turin/location.html',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Residenza dell’Opera', "Residenza dell'Opera"],
    street: 'Via San Massimo',
    houseNumbers: ['17'],
    file: null,
    website: 'https://residenzadellopera.com/en/contacts/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Hotel Genio', 'Best Western Hotel Genio'],
    street: 'Corso Vittorio Emanuele II',
    houseNumbers: ['47'],
    file: null,
    website: 'https://www.hotelgenio.it/en/contacts-hotel-turin/',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Dogana Vecchia', 'Hotel Antica Dogana'],
    street: "Via Corte d'Appello",
    houseNumbers: ['4'],
    file: null,
    website: 'https://hotelanticadogana.com/it/contatti.html',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['NH Collection Torino Santo Stefano'],
    street: 'Via Porta Palatina',
    houseNumbers: ['19'],
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-torino-santo-stefano/map',
    testLocality: '10121 Turin Turin, Italy',
    country: 'IT',
  },
  {
    names: ['Hotel Professor', 'Hotel De Professor'],
    street: 'Naamsestraat',
    houseNumbers: ['20'],
    file: 'Leuven Naamsestraat 20 - 121481 - onroerenderfgoed.jpg',
    website: 'https://hotelprofessor.be/',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
  {
    names: ['Ibis Leuven centrum'],
    street: 'Brusselsestraat',
    houseNumbers: ['52'],
    file: null,
    website: 'https://all.accor.com/hotel/1457/index.en.shtml',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
  {
    names: ['Pentahotel Leuven'],
    street: 'Alfons Smetsplein',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.ihg.com/spnd/hotels/gb/en/leuven/brule/hoteldetail',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
  {
    names: ['Getaway'],
    street: 'Vital Decosterstraat',
    houseNumbers: ['23'],
    file: null,
    website: 'https://www.getaway.be/nl/locaties/leuven',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
  {
    names: ["Martin's Klooster"],
    street: 'Onze-Lieve-Vrouwstraat',
    houseNumbers: ['18'],
    file: 'Predikherenstraat 22 Leuven (1).jpg',
    website:
      'https://www.martinshotels.com/nl/page/martins-klooster/martins-klooster-4-hotel-leuven-officiele-website.11057.html',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
  {
    names: ['Apartahotel Ambassador Suites', 'Ambassador Suites Leuven'],
    street: 'Sint-Maartenstraat',
    houseNumbers: ['12d'],
    file: null,
    website: 'https://www.be-housing.be/en/b/ambassador-suites-leuven',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
  {
    names: ['Hotel Ladeuze'],
    street: 'Bogaardenstraat',
    houseNumbers: ['27'],
    file: null,
    website: 'https://www.hotelladeuze.com/contact/',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
  {
    names: ['Leuven City Hostel'],
    street: 'Ravenstraat',
    houseNumbers: ['37'],
    file: null,
    website: 'https://www.leuvencityhostel.com/contact/',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Hotel Industrie'],
    street: 'Martelarenplein',
    houseNumbers: ['7'],
    file: null,
    website: 'https://hotel-industrie.be/contact',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
  {
    names: ['Hotel la Royale'],
    street: 'Martelarenplein',
    houseNumbers: ['6'],
    file: 'Louvain - Belgium (4650739086).jpg',
    website: 'https://www.lodge-hotels.be/en/hotels/b/la-royale-leuven',
    testLocality: '3000 Leuven, Belgium',
    country: 'BE',
    postalCode: '3000',
  },
])('matches audited Turin or Leuven accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Turin Turin|Leuven/u, 'Milan');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const formattedAddress of [
        `${name}, ${entry.street} ${number}, ${locality}`,
        `${name}, ${entry.street}, ${number}, ${locality}`,
      ]) {
        const stay = { ...hotel, name, accommodationType: type, formattedAddress };
        expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
        expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
        expect(curatedStayWebsite(stay, 'SE')).toBeNull();
        expect(
          curatedStayWebsite(
            { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
            entry.country,
          ),
        ).toBeNull();
        for (const bad of [
          `${entry.street} 999, ${locality}`,
          `${entry.street}, 999, ${locality}`,
          `${entry.street} ${number}, ${wrongLocality}`,
          `Unrelated Street ${number}, ${locality}`,
          `${entry.street}, ${locality}`,
        ]) {
          expect(curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country)).toBeNull();
          expect(curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country)).toBeNull();
        }
        if ('postalCode' in entry) {
          expect(
            curatedStayWebsite(
              { ...stay, formattedAddress: `${entry.street} ${number}, 9999 Leuven, Belgium` },
              'BE',
            ),
          ).toBeNull();
          expect(
            curatedStayWebsite(
              {
                ...stay,
                formattedAddress: `${entry.street} ${number}, 3000 Louvain-la-Neuve, Belgium`,
              },
              'BE',
            ),
          ).toBeNull();
        }
      }
    }
  }
});

it('does not assign Turin or Leuven photos or websites to wrong addresses or unverified properties', () => {
  for (const [name, formattedAddress, country] of [
    ['Hotel Bologna', 'Corso Vittorio Emanuele II 60, 40121 Bologna BO, Italy', 'IT'],
    ['Hotel Napoleon', 'Via Venti Settembre 5, 10121 Turin Turin, Italy', 'IT'],
    ['Grand Hotel Sitea', 'Via Carlo Alberto, 10123 Turin Turin, Italy', 'IT'],
    ['Theater Hotel', 'Bondgenotenlaan 16-18, 3000 Leuven, Belgium', 'BE'],
    ['Gasthof De Pastorij', 'Sint-Michielsstraat 3-5, 3000 Leuven, Belgium', 'BE'],
    ['The Shepherd', 'Schapenstraat 1;3;5, 3000 Leuven, Belgium', 'BE'],
    ['The Fourth', 'Grote Markt 5, 3000 Leuven, Belgium', 'BE'],
    ["Martin's Gasthuis", 'Onze-Lieve-Vrouwstraat 18, 3000 Leuven, Belgium', 'BE'],
    ['Hotel Industrie', 'Martelarenplein 6, 3000 Leuven, Belgium', 'BE'],
    ['Hotel la Royale', 'Martelarenplein 7, 3000 Leuven, Belgium', 'BE'],
    ['Apartahotel Ambassador Suites', 'Sint-Maartenstraat 12, 3000 Leuven, Belgium', 'BE'],
  ]) {
    const stay = { ...hotel, name, formattedAddress };
    expect(curatedExteriorFile(stay, country)).toBeNull();
    expect(curatedStayWebsite(stay, country)).toBeNull();
  }
});

// Match reviewed Munich/Genoa properties, not another branch or unverified civic address.
it.each([
  {
    names: ['Beyond by Geisel'],
    street: 'Marienplatz',
    houseNumbers: ['22'],
    file: null,
    website: 'https://www.geisel-privathotels.de/en/beyond/contact',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Louis', 'LOUIS Hotel'],
    street: 'Viktualienmarkt',
    houseNumbers: ['6'],
    file: 'Gebäude Viktualienmarkt 6 München mit Hotel Louis 2026-08-25.jpg',
    website: 'https://www.louis-hotel.com/en/hotel/',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['DO & CO Hotel', 'DO & CO Hotel Munich'],
    street: 'Filserbräugasse',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.docohotel.com/munich/en/contact/',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel am Markt'],
    street: 'Heiliggeiststraße',
    houseNumbers: ['6'],
    file: 'Heiliggeiststraße 6 (München).jpg',
    website: 'https://www.hotel-am-markt.eu/contact',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Schlicker'],
    street: 'Tal',
    houseNumbers: ['8'],
    file: null,
    website: 'https://hotel-schlicker.de/anreise/',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Lux'],
    street: 'Ledererstraße',
    houseNumbers: ['13'],
    file: null,
    website: 'https://hotel-lux-muenchen.de/en/',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Platzl Hotel'],
    street: 'Sparkassenstraße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.platzl.de/en',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Living Hotel', 'Living Hotel Das Viktualienmarkt'],
    street: 'Frauenstraße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.living-hotels.com/en/locations/munich/living-hotel-das-viktualienmarkt',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Blauer Bock'],
    street: 'Sebastiansplatz',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.hotelblauerbock.de/en/kontakt-und-anreise',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Mercure München Altstadt', 'Mercure München Altstadt'],
    street: 'Hotterstraße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://all.accor.com/hotel/3709/index.en.shtml',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Haus Im Tal'],
    street: 'Tal',
    houseNumbers: ['24'],
    file: null,
    website: 'https://www.anagram.world/locations/haus-im-tal',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel an der Oper'],
    street: 'Falkenturmstraße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.hotelanderoper.de/en/arrival',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Falkenturm Boutique Hotel', 'Hotel Falkenturm'],
    street: 'Falkenturmstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://hotel-falkenturm.de/kontakt/',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel am Viktualienmarkt'],
    street: 'Utzschneiderstraße',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.hotel-am-viktualienmarkt.de/en/lage',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Mandarin Oriental', 'Mandarin Oriental Munich'],
    street: 'Neuturmstraße',
    houseNumbers: ['1'],
    file: 'Mandarin Oriental Munich Exterior b.jpg',
    website: 'https://www.mandarinoriental.com/en/munich/altstadt',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Bayerischer Hof'],
    street: 'Promenadeplatz',
    houseNumbers: ['6', '2-6'],
    file: 'Hotel Bayerischer Hof 0439.jpg',
    website: 'https://www.bayerischerhof.de/en/location-and-directions.html',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Rosewood', 'Rosewood Munich'],
    street: 'Kardinal-Faulhaber-Straße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.rosewoodhotels.com/en/munich/overview/location',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Deutsche Eiche', 'Hotel Deutsche Eiche'],
    street: 'Reichenbachstraße',
    houseNumbers: ['13'],
    file: 'Reichenbachstr. 13 Deutsche Eiche Muenchen-1.jpg',
    website: 'https://www.deutsche-eiche.de/en/hotel/',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Maximilian', 'Maximilian Munich'],
    street: 'Hochbrückenstraße',
    houseNumbers: ['18'],
    file: null,
    website: 'https://www.maximilian-munich.com/en/contact/location-directions',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Torbräu', 'Hotel Torbräu'],
    street: 'Tal',
    houseNumbers: ['41'],
    file: 'Hotel Torbräu.jpg',
    website: 'https://www.torbraeu.de/79_how-to-find-us.htm',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Münchner Kindl', 'Münchner Kindl'],
    street: 'Damenstiftstraße',
    houseNumbers: ['16'],
    file: null,
    website: 'https://hotelmuenchnerkindl.de/',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: [
      'Hotel Vier Jahreszeiten Kempinski München',
      'Hotel Vier Jahreszeiten Kempinski Munich',
    ],
    street: 'Maximilianstraße',
    houseNumbers: ['17'],
    file: 'Hotel Vier Jahreszeiten Kempinski München 2026 3243.jpg',
    website:
      'https://www.kempinski.com/en/hotel-vier-jahreszeiten/overview/hotel-information/location',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Mio by Amano', 'MIO by AMANO'],
    street: 'Sendlinger Straße',
    houseNumbers: ['46'],
    file: null,
    website: 'https://www.amanogroup.com/en/hotels/munich-hotel-mio-by-amano',
    testLocality: '80331 Munich, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Colombo', 'Hotel Cristoforo Colombo'],
    street: 'Via di Porta Soprana',
    houseNumbers: ['27'],
    file: null,
    website: 'https://www.hotelcolombo.it/',
    testLocality: '16123 Genoa Genoa, Italy',
    country: 'IT',
  },
  {
    names: ['Hotel Bristol Palace'],
    street: 'Via Venti Settembre',
    alternateStreet: 'Via XX Settembre',
    houseNumbers: ['35'],
    file: null,
    website: 'https://www.hotelbristolpalace.it/en/luxury-hotel-5-stars-genoa-italy/contacts',
    testLocality: '16123 Genoa Genoa, Italy',
    country: 'IT',
  },
  {
    names: ['Albergo Doria', 'Hotel Doria'],
    street: 'Vico dei Garibaldi',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.hoteldoriagenova.com/en/',
    testLocality: '16123 Genoa Genoa, Italy',
    country: 'IT',
  },
  {
    names: ['BEST WESTERN City Hotel', 'Best Western Plus City Hotel'],
    street: 'Via San Sebastiano',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotelcitygenova.it/en/contacts/',
    testLocality: '16123 Genoa Genoa, Italy',
    country: 'IT',
  },
  {
    names: ['Locanda Palazzo Cicala'],
    street: 'Piazza delle Scuole Pie',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.palazzocicala.com/contatti',
    testLocality: '16123 Genoa Genoa, Italy',
    country: 'IT',
  },
  {
    names: ['Palazzo Grillo', 'Hotel Palazzo Grillo'],
    street: 'Piazza delle Vigne',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotelpalazzogrillo.it/index.php?lang=en',
    testLocality: '16123 Genoa Genoa, Italy',
    country: 'IT',
  },
  {
    names: ['Manena Hostel'],
    street: 'Vico della Chiesa della Maddalena',
    houseNumbers: ['9/1'],
    file: null,
    website: 'https://www.manenahostel.it/en/',
    testLocality: '16123 Genoa Genoa, Italy',
    country: 'IT',
    accommodationType: 'HOSTEL',
  },
])('matches audited Munich or Genoa accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Munich|Genoa Genoa/u, 'Hamburg');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, accommodationType: type, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite(
              { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
              entry.country,
            ),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
            `${street}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('does not assign reviewed Munich/Genoa property content to an adjacent or uncertain record', () => {
  for (const [name, formattedAddress, country, accommodationType = 'HOTEL'] of [
    ['Hotel an der Oper', 'Falkenturmstraße 3, 80331 Munich, Germany', 'DE'],
    ['Falkenturm Boutique Hotel', 'Falkenturmstraße 10, 80331 Munich, Germany', 'DE'],
    ['Hotel am Viktualienmarkt', 'Frauenstraße 4, 80469 Munich, Germany', 'DE'],
    ['Hotel Bayerischer Hof', 'Promenadeplatz 6, 10117 Berlin, Germany', 'DE'],
    ['Cortiina', 'Ledererstraße, 80331 Munich, Germany', 'DE'],
    ['Locanda di Palazzo Cicala', 'Piazza di San Lorenzo 16, 16123 Genoa Genoa, Italy', 'IT'],
    ['Teseo Room and Relax', 'Piazza di Soziglia 1, 16100 Genoa Genoa, Italy', 'IT'],
    [
      'OStellin Genova - Hostel',
      'Vico dei Parmigiani 1-3, 16123 Genoa Genoa, Italy',
      'IT',
      'HOSTEL',
    ],
    [
      'Manena Hostel',
      'Vico della Chiesa della Maddalena 9, 16124 Genoa Genoa, Italy',
      'IT',
      'HOSTEL',
    ],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, country)).toBeNull();
    expect(curatedStayWebsite(stay, country)).toBeNull();
  }
});

// Match reviewed Hamburg/Frankfurt properties, not another branch or unverified civic address.
it.each([
  {
    names: ['Henri Hotel', 'HENRI Hotel Hamburg'],
    street: 'Bugenhagenstraße',
    houseNumbers: ['21'],
    file: null,
    website: 'https://henri-hotels.com/hotels/hamburg.html',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Conrad Hamburg'],
    street: 'Bugenhagenstraße',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/hamshci-conrad-hamburg/',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Novotel Hamburg Central Station'],
    street: 'Steinstraße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://all.accor.com/hotel/B4C5/index.en.shtml',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['The Cloud One Hamburg-Kontorhaus', 'The Cloud One Hamburg Kontorhaus'],
    street: 'Willy-Brandt-Straße',
    houseNumbers: ['22', '20-22'],
    file: null,
    website: 'https://www.the-cloud-one.com/en/hotels/hamburg/hotel-hamburg-kontorhaus/',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Premier Inn Hamburg City (Zentrum)', 'Premier Inn Hamburg City Zentrum'],
    street: 'Willy-Brandt-Straße',
    houseNumbers: ['21'],
    file: null,
    website:
      'https://www.premierinn.com/de/de/hotels/deutschland/hamburg/hamburg/hamburg-city-zentrum.html',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Adina Apartment Hotel Hamburg Speicherstadt', 'Adina Hamburg Speicherstadt'],
    street: 'Willy-Brandt-Straße',
    houseNumbers: ['25'],
    file: 'Adina Apartment Hotel Hamburg Speicherstadt.jpg',
    website: 'https://adinahotels.com/en/apartments/hamburg-speicherstadt/',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['IntercityHotel Hamburg Hauptbahnhof', 'IntercityHotel Hamburg Central Station'],
    street: 'Glockengießerwall',
    houseNumbers: ['14-15', '14/15'],
    file: 'IntercityHotel Hamburg Hauptbahnhof.jpg',
    website: 'https://hrewards.com/en/intercityhotel-hamburg-hauptbahnhof',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Barceló Hamburg', 'Barceló Hamburg'],
    street: 'Ferdinandstraße',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.barcelo.com/en-us/barcelo-hamburg/',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['ibis budget Hamburg City'],
    street: 'Amsinckstraße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://all.accor.com/hotel/8741/index.en.shtml',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['ibis Hamburg City'],
    street: 'Amsinckstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://all.accor.com/hotel/8740/index.en.shtml',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Generator Hostel', 'Generator Hamburg'],
    street: 'Steintorplatz',
    houseNumbers: ['3'],
    file: 'Generator Hostel Hamburg.jpg',
    website: 'https://staygenerator.com/hostels/hamburg',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Fürst Bismarck', 'Hotel Fürst Bismarck'],
    street: 'Kirchenallee',
    houseNumbers: ['49'],
    file: null,
    website: 'https://www.fuerstbismarck.de/hotel_en/',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['A&O Hamburg Hauptbahnhof'],
    street: 'Amsinckstraße',
    houseNumbers: ['2-10'],
    file: 'A&O Hamburg-Hauptbahnhof.jpg',
    website: 'https://www.aohostels.com/de/hamburg/hamburg-hauptbahnhof/',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Hotel Lilienhof'],
    street: 'Ernst-Merck-Straße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotel-lilienhof.de/en.html',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Continental', 'Hotel Continental Hamburg'],
    street: 'Kirchenallee',
    houseNumbers: ['37'],
    file: null,
    website: 'https://www.novum-hotels.com/en/hotel-continental-hamburg',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Reichshof Hamburg', 'Hotel Reichshof Hamburg'],
    street: 'Kirchenallee',
    houseNumbers: ['35', '34-36'],
    file: 'Hamburg-St. Georg-Kirchenallee 34 1.jpg',
    website: 'https://reichshof-hotel-hamburg.de/en/location/',
    testLocality: '20095 Hamburg, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Miramar'],
    street: 'Berliner Straße',
    houseNumbers: ['31'],
    file: null,
    website: 'https://miramar-frankfurt.de/en/contact/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Spenerhaus'],
    street: 'Dominikanergasse',
    houseNumbers: ['5'],
    file: null,
    website: 'https://spenerhaus.de/kontakt/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['Expo', 'Hotel Expo Frankfurt City Centre'],
    street: 'Große Friedberger Straße',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.expo-hotel.de/en/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['Moxy Frankfurt City Center'],
    street: 'Thurn-und-Taxis-Platz',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/fraor-moxy-frankfurt-city-center/overview/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['Ruby Louise', 'Ruby Louise Hotel'],
    street: 'Neue Rothofstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.ihg.com/ruby-hotels/hotels/gb/en/frankfurt/fralu/hoteldetail',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['DJH - Jugendherberge Frankfurt', 'Youth hostel Frankfurt'],
    street: 'Deutschherrnufer',
    houseNumbers: ['12'],
    file: 'Jugendherberge, 1, Deutschherrnufer 12, Sachsenhausen, Frankfurt am Main.jpg',
    website: 'https://www.jugendherberge.de/en/youth-hostels/frankfurt/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['The Westin Grand Frankfurt'],
    street: 'Konrad-Adenauer-Straße',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/frawi-the-westin-grand-frankfurt/overview/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['City Hotel Frankfurt', 'City Hotel Frankfurt Central'],
    street: 'Allerheiligenstraße',
    houseNumbers: ['30'],
    file: null,
    website: 'https://www.cityhotel-frankfurt.com/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['Grand Hotel Dream'],
    street: 'Albusstraße',
    houseNumbers: ['9', '9-11'],
    file: null,
    website: 'https://dreamhotel-frankfurt.de/?page_id=19',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Scala'],
    street: 'Schäfergasse',
    houseNumbers: ['31'],
    file: null,
    website: 'https://hotelscala.de/en/contact/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Hübler'],
    street: 'Große Rittergasse',
    houseNumbers: ['91-93'],
    file: null,
    website: 'https://www.hotelhuebler.de/uk/contact',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ["Döpfner's im Maingau", 'Maingau Hotel'],
    street: 'Schifferstraße',
    houseNumbers: ['38', '38-40'],
    file: null,
    website: 'https://maingau.de/en/contact-information/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Royal'],
    street: 'Wallstraße',
    houseNumbers: ['17'],
    file: null,
    website: 'https://hotel-royal-frankfurt.net/impressum-agb-datenschutz/',
    testLocality: '60311 Frankfurt, Germany',
    country: 'DE',
  },
])('matches audited Hamburg or Frankfurt accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Hamburg|Frankfurt/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, accommodationType: type, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite(
              { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
              entry.country,
            ),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
            `${street}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('does not assign reviewed Hamburg/Frankfurt content to adjacent or uncertain records', () => {
  for (const [name, formattedAddress] of [
    ['ibis Hamburg City', 'Amsinckstraße 1, 20097 Hamburg, Germany'],
    ['ibis budget Hamburg City', 'Amsinckstraße 3, 20097 Hamburg, Germany'],
    ['Continental', 'Kirchenallee 35, 20099 Hamburg, Germany'],
    ['Reichshof Hamburg', 'Kirchenallee 37, 20099 Hamburg, Germany'],
    ['Europäischer Hof', 'Kirchenallee 45, 20099 Hamburg, Germany'],
    ['Centro Hotel Hamburg', 'Kirchenallee 53, 20099 Hamburg, Germany'],
    ['Steigenberger Frankfurter Hof', 'Bethmannstraße, 60311 Frankfurt, Germany'],
    ['JW Marriott Hotel Frankfurt', '2, 60313 Frankfurt, Germany'],
    ['Hotel My Main', 'Schöne Aussicht 14, 60311 Frankfurt, Germany'],
    ['Hotel Schopenhauer Hof', 'Schöne Aussicht 14, 60311 Frankfurt, Germany'],
    ['Flemings Hotel Frankfurt Main-Riverside', 'Lange Straße 5-9, 60311 Frankfurt, Germany'],
    ['Hyatt House Frankfurt Goetheplatz', 'Große Gallusstraße 10, 60311 Frankfurt, Germany'],
    ['Hotel Miramar', 'Berliner Straße 31, 15230 Frankfurt an der Oder, Germany'],
    ['DJH - Jugendherberge Frankfurt', 'Deutschherrnufer 12, 60594 Frankfurt, Germany'],
  ]) {
    const stay = { ...hotel, name, formattedAddress };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  }
});

// Match reviewed Cologne/Dusseldorf properties, not another branch or unverified civic address.
it.each([
  {
    names: ['Legend Hotel'],
    street: 'Bürgerstraße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.legendhotel.de/en/contact/direction.html',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Zum Kostbaren Blut', 'KONCEPT HOTEL Zum Kostbaren Blut'],
    street: 'Unter Käster',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.koncepthotels.com/en/zum-kostbaren-blut-cologne/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Stern am Rathaus', 'Hotel Stern am Rathaus'],
    street: 'Bürgerstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.stern-am-rathaus.com/contact-directions/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Lint Hotel Köln', 'Lint Hotel'],
    street: 'Lintgasse',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.lint-hotel.de/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Bürgerhof'],
    street: 'Bürgerstraße',
    houseNumbers: ['16-18'],
    file: null,
    website: 'https://www.buergerhof-hotel.de/en',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['CityClass Hotel Alter Markt'],
    street: 'Alter Markt',
    houseNumbers: ['55'],
    file: null,
    website: 'https://cityclass.de/en/our-hotels/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Sion'],
    street: 'Kleine Budengasse',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.hotel-sion.de/en/hotel-sion/index.html',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Am Museum'],
    street: 'Unter Taschenmacher',
    houseNumbers: ['18-20'],
    file: null,
    website: 'https://hotel-am-museum.de/en/imprint/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Kunibert der Fiese', 'Hotel Kunibert der Fiese'],
    street: 'Am Bollwerk',
    houseNumbers: ['1-5'],
    file: 'Köln Am Bollwerk 1-5.jpg',
    website: null,
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['CityClass Hotel am Dom'],
    street: 'Am Hof',
    houseNumbers: ['38-46', '38 - 46'],
    file: null,
    website: 'https://cityclass.de/en/our-hotels/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Rhein-Hotel Sankt Martin', 'Rhein-Hotel St. Martin'],
    street: 'Frankenwerft',
    houseNumbers: ['31'],
    file: null,
    website: 'https://www.rheinhotel-koeln.de/en/contact',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel an der Philhamonie', 'Hotel an der Philharmonie'],
    street: 'Große Neugasse',
    houseNumbers: ['36', '36-38'],
    file: null,
    website: 'https://www.hadpc.com/en/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['CityClass Hotel am Heumarkt'],
    street: 'Auf dem Rothenberg',
    houseNumbers: ['7-9'],
    file: null,
    website: 'https://cityclass.de/en/our-hotels/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Römerhafen'],
    street: 'Am Bollwerk',
    houseNumbers: ['9-11'],
    file: null,
    website: 'https://hotel-roemerhafen.de/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Der Löwenbräu', 'Löwenbräu Köln'],
    street: 'Frankenwerft',
    houseNumbers: ['21'],
    file: 'DER LOWENBRAU KOLN ALT STADT GERMANY JULY 2012 (7690779102).jpg',
    website: 'https://loewenbraeu-koeln.com/en/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Mondial am Dom Cologne MGallery'],
    street: 'Kurt-Hackenberg-Platz',
    houseNumbers: ['1'],
    file: null,
    website: 'https://all.accor.com/hotel/1306/index.en.shtml',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Drei Kronen', 'Hotel Drei Kronen'],
    street: 'Auf dem Brand',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotel-drei-kronen.de/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Hayk'],
    street: 'Frankenwerft',
    houseNumbers: ['9'],
    file: 'Köln - Hotel Hayk.JPG',
    website: 'https://www.haykhotel.com/en/hotel/',
    testLocality: '50667 Cologne, Germany',
    country: 'DE',
  },
  {
    names: ['Breidenbacher Hof'],
    street: 'Königsallee',
    houseNumbers: ['11'],
    file: 'Breidenbacher Hof, Königsallee 11, Theodor-Körner-Straße, Düsseldorf (01).jpg',
    website: 'https://breidenbacherhof.com/en/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel St. Georg', 'Altstadt Hotel St. Georg'],
    street: 'Hunsrückenstraße',
    houseNumbers: ['22'],
    file: null,
    website: 'https://www.altstadthotel-stgeorg.de/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Altstadt Hotel Barcelona', 'Hotel Barcelona Bed and Breakfast'],
    street: 'Hunsrückenstraße',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.altstadthotelbarcelona.de/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Steigenberger Parkhotel', 'Steigenberger Icon Parkhotel'],
    street: 'Königsallee',
    houseNumbers: ['1a'],
    file: 'Steigenberger Düsseldorf IMG 0226.jpg',
    website: 'https://hrewards.com/en/steigenberger-icon-parkhotel-duesseldorf',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Derag Livinghotel De Medici', 'Living Hotel De Medici'],
    street: 'Mühlenstraße',
    houseNumbers: ['31'],
    file: null,
    website: 'https://www.living-hotels.com/en/locations/dusseldorf/living-hotel-de-medici',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Favor', 'Hotel Favor'],
    street: 'Schadowplatz',
    houseNumbers: ['7'],
    file: 'Hotel Favor, Düsseldorf, April 2025.jpg',
    website: 'https://www.hotel-favor.de/en/contact.html',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Haus Rheinblick', 'Rheinblick Hotel Düsseldorf'],
    street: 'Mühlenstraße',
    houseNumbers: ['15', '15-17'],
    file: null,
    website: 'https://www.rheinblick-hotel.com/en/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['The Wellem, Dusseldorf', 'The Wellem, Düsseldorf', 'The Wellem'],
    street: 'Mühlenstraße',
    houseNumbers: ['34'],
    file: 'The Wellem Hotel, Düsseldorf, 2021-09-15.jpg',
    website: 'https://thewellem.com/en/contact-us/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Ruby Luna', 'Ruby Luna'],
    street: 'Kasernenstraße',
    houseNumbers: ['39'],
    file: 'Ruby Luna Hotel.jpg',
    website: 'https://www.ihg.com/ruby-hotels/hotels/gb/en/dusseldorf/duslu/hoteldetail',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Carls Hotel', 'Das Carls Hotel'],
    street: 'Benrather Straße',
    houseNumbers: ['7a'],
    file: null,
    website: 'https://www.carls-hotel.de/en/contact/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['The Cloud One Hotel KöBogen', 'The Cloud One Hotel Düsseldorf-KöBogen'],
    street: 'Joachim-Erwin-Platz',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.the-cloud-one.com/en/hotels/dusseldorf/hotel-dusseldorf-koebogen/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Orangerie', 'Boutique-Hotel Orangerie'],
    street: 'Bäckergasse',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.hotel-orangerie.de/lage/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Kö59', 'Hotel Kö59 Düsseldorf'],
    street: 'Königsallee',
    houseNumbers: ['59'],
    file: null,
    website: 'https://hotel-koe59-duesseldorf.hommage-hotels.com/en/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Townhouse Düsseldorf'],
    street: 'Bilker Straße',
    houseNumbers: ['36'],
    file: null,
    website: 'https://stadthotel-duesseldorf.de/en/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['BLK Hostel'],
    street: 'Immermannstraße',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.blkhostel.de/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Max Brown Düsseldorf', 'Max Brown Midtown Düsseldorf'],
    street: 'Kreuzstraße',
    houseNumbers: ['19a'],
    file: null,
    website: 'https://maxbrownhotels.com/midtown-dusseldorf/contact/',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
  {
    names: ['Limehome Düsseldorf Stresemannstraße'],
    street: 'Stresemannstraße',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.limehome.com/suites?property=302',
    testLocality: '40213 Dusseldorf, Germany',
    country: 'DE',
  },
])('matches audited Cologne or Dusseldorf accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Cologne|Dusseldorf/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, accommodationType: type, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite(
              { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
              entry.country,
            ),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
            `${street}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('does not assign Cologne or Dusseldorf content to adjacent, unnumbered or uncertain records', () => {
  for (const [name, formattedAddress] of [
    ['CityClass Hotel Alter Markt', 'Am Hof 38-46, 50667 Cologne, Germany'],
    ['CityClass Hotel am Dom', 'Alter Markt 55, 50667 Cologne, Germany'],
    ['Am Hof 46', 'Am Hof 46, 50667 Cologne, Germany'],
    ['Hotel Hayk', 'Frankenwerft 13, 50667 Cologne, Germany'],
    ['Enteresan', 'Frankenwerft 13, 50667 Cologne, Germany'],
    ['Hotel Römerhafen', 'Am Bollwerk 1-5, 50667 Cologne, Germany'],
    ['XII Apostel Albergo Hotel', 'Heumarkt, 50667 Cologne, Germany'],
    ['Hotel Altstadt Bräu', 'Unter Taschenmacher, 50667 Cologne, Germany'],
    ['Prevôt', 'Am Bollwerk, 50667 Cologne, Germany'],
    ['Hotel St. Georg', 'Hunsrückenstraße 5, 40213 Dusseldorf, Germany'],
    ['Breidenbacher Hof', 'Königsallee 1a, 40212 Dusseldorf, Germany'],
    ['Steigenberger Parkhotel', 'Königsallee 11, 40212 Dusseldorf, Germany'],
    ['Neues Hotel an der Oper', 'Heinrich-Heine-Allee 15, 40213 Dusseldorf, Germany'],
    ['BLK Hostel', 'Immermannstraße 7, 40210 Dusseldorf, Germany'],
    ['Hotel Favor', 'Schadowplatz 7, 50667 Cologne, Germany'],
  ]) {
    const stay = { ...hotel, name, formattedAddress };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  }
});

// Match reviewed Stuttgart/Dresden properties, not another branch or unverified civic address.
it.each([
  {
    names: ['Motel One Stuttgart-Mitte'],
    street: 'Lautenschlagerstraße',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/stuttgart/hotel-stuttgart-mitte/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Unger'],
    street: 'Kronenstraße',
    houseNumbers: ['17'],
    file: null,
    website: 'https://www.hotel-unger.de/en/service/directions/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['EmiLu Hotel', 'EmiLu Design Hotel'],
    street: 'Nadlerstraße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.emilu-hotel.com/en/contact/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Steigenberger Graf Zeppelin'],
    street: 'Arnulf-Klett-Platz',
    houseNumbers: ['7'],
    file: '20241215 Hotel Steigenberger, Stuttgart - A6401844.jpg',
    website: 'https://hrewards.com/en/steigenberger-graf-zeppelin-stuttgart',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Der Zauberlehrling'],
    street: 'Rosenstraße',
    houseNumbers: ['38'],
    file: null,
    website: 'https://en.zauberlehrling.de/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['PLAZA INN Rieker Stuttgart Hauptbahnhof'],
    street: 'Friedrichstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://plazahotels.de/en/hotels/plaza-rieker-stuttgart',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Olgaeck', 'Hotel Garni am Olgaeck'],
    street: 'Olgastraße',
    houseNumbers: ['39'],
    file: null,
    website: 'https://www.hotel-olgaeck.de/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Astoria'],
    street: 'Hospitalstraße',
    houseNumbers: ['29'],
    file: null,
    website: 'https://astoria-hotel-stuttgart.de/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Wartburg'],
    street: 'Lange Straße',
    houseNumbers: ['49'],
    file: 'Straßenansichten vom Hospitalviertel 05.jpg',
    website: 'https://hotel-wartburg-stuttgart.de/contact-hotel-wartburg-stuttgart/?lang=en',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['City-Hotel', 'City Hotel Stuttgart'],
    street: 'Uhlandstraße',
    houseNumbers: ['18'],
    file: null,
    website: 'https://cityhotel-stuttgart.de/imprint/en',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Motel One Stuttgart Hauptbahnhof', 'Motel One Stuttgart-Hauptbahnhof'],
    street: 'Kriegsbergstraße',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/stuttgart/hotel-stuttgart-hauptbahnhof/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Wirt am Berg'],
    street: 'Gaisburgstraße',
    houseNumbers: ['12a'],
    file: '20170304 -Stuttgart - Gaisburgstraße 12a.jpg',
    website: null,
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Gästehaus Ziegler', 'Hotel Gästehaus Ziegler'],
    street: 'Blumenstraße',
    houseNumbers: ['29'],
    file: null,
    website: 'https://www.hotel-ziegler.com/home/en/double-room/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['JUNGLE N°5'],
    street: 'Weberstraße',
    houseNumbers: ['5a'],
    file: null,
    website: 'https://jungle5.de/en/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Novum Hotel Boulevard', 'Hotel Boulevard'],
    street: 'Marienstraße',
    houseNumbers: ['3b'],
    file: null,
    website: 'https://www.novum-hotels.com/en/hotel-boulevard-stuttgart',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Royal'],
    street: 'Sophienstraße',
    houseNumbers: ['35'],
    file: null,
    website: 'https://royalstuttgart.de/en/hotel/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Kronen-Hotel', 'Kronenhotel Stuttgart'],
    street: 'Kronenstraße',
    houseNumbers: ['48'],
    file: null,
    website: 'https://www.kronenhotel-stuttgart.de/about-us.html',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['Jugendherberge Stuttgart International', 'Youth Hostel Stuttgart International'],
    street: 'Haußmannstraße',
    houseNumbers: ['27'],
    file: null,
    website: 'https://www.jugendherberge.de/en/youth-hostels/stuttgart-international/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Hotel am Wilhelmsplatz'],
    street: 'Wilhelmsplatz',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.hotelamwilhelmsplatz.de/',
    testLocality: '70173 Stuttgart, Germany',
    country: 'DE',
  },
  {
    names: ['NH Collection Dresden Altmarkt'],
    street: 'An der Kreuzkirche',
    houseNumbers: ['2'],
    file: '20121018106DR Dresden Altmarkt Südseite.jpg',
    website: 'https://www.nh-collection.com/en/hotel/nh-collection-dresden-altmarkt',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Star G Hotel Premium', 'Star G Hotel Premium Dresden Altmarkt'],
    street: 'Altmarkt',
    houseNumbers: ['4'],
    file: 'Dresden, Altmarkt 4, Star G Hotel, 17.6.2.40-060449.jpg',
    website: 'https://www.starghotels.com/en/star-g-hotel-premium-dresden-altmarkt/',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Premier Inn Dresden City Zentrum', 'Premier Inn Dresden City Centre'],
    street: 'Dr.-Külz-Ring',
    houseNumbers: ['15a'],
    file: null,
    website:
      'https://www.premierinn.com/gb/en/hotels/germany/saxony/dresden/dresden-city-centre.html?cid=YEXT_DRECIT',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['ibis budget Dresden City'],
    street: 'Wilsdruffer Straße',
    houseNumbers: ['25'],
    file: null,
    website: 'https://all.accor.com/hotel/7514/index.en.shtml',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Gewandhaus Hotel', 'Gewandhaus Dresden'],
    street: 'Ringstraße',
    houseNumbers: ['1'],
    file: 'Dresden Gewandhaus 1.jpg',
    website: 'https://www.gewandhaus-hotel.de/',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Aparthotel „Am Schloss”', 'Aparthotel Am Schloss'],
    street: 'Schössergasse',
    houseNumbers: ['16'],
    file: '20120914122MDR Dresden Neumarktgebiet Schössergasse Ecke Sporergasse 7.jpg',
    website: 'https://www.aparthotels-frauenkirche.de/aparthotel-am-schloss-en.html',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Felix Suiten', 'Felix im Staycity Dresden'],
    street: 'Kleine Brüdergasse',
    houseNumbers: ['1-5'],
    file: null,
    website: 'https://dein-felix.de/dresden/kontakt',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Hampton by Hilton Dresden City Centre'],
    street: 'Ringstraße',
    houseNumbers: ['4'],
    file: null,
    website:
      'https://www.hilton.com/en/hotels/drscchx-hampton-dresden-city-centre/?SEO_id=OTHR-EMEA-HX-DRSCCHX',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Taschenbergpalais Kempinski', 'Hotel Taschenbergpalais Kempinski Dresden'],
    street: 'Taschenberg',
    houseNumbers: ['3'],
    file: 'Taschenbergpalais Dresden 2025-12-04 01.jpg',
    website:
      'https://www.kempinski.com/en/hotel-taschenbergpalais/overview/hotel-information/our-hotel',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['The Cloud One', 'The Cloud One Hotel Dresden-Frauenkirche'],
    street: 'Neumarkt',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.the-cloud-one.com/en/hotels/dresden/hotel-dresden-frauenkirche/',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Suitess'],
    street: 'Rampische Straße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.suitess-hotel.com/access.html',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Hilton Dresden'],
    street: 'An der Frauenkirche',
    houseNumbers: ['5'],
    file: 'Hotel Hilton Dresden.JPG',
    website: 'https://www.hilton.com/en/hotels/drshitw-hilton-dresden/',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Innside Dresden'],
    street: 'Salzgasse',
    houseNumbers: ['4'],
    file: 'INNSIDE Hotel Dresden (2).jpg',
    website: 'https://www.melia.com/en/hotels/germany/dresden/innside-dresden',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
  {
    names: ['Premier Inn Dresden City Prager Straße'],
    street: 'Ferdinandstraße',
    houseNumbers: ['14'],
    file: null,
    website:
      'https://www.premierinn.com/gb/en/hotels/germany/saxony/dresden/dresden-city-prager-strasse.html?cid=GLBC_DREPRA',
    testLocality: '01067 Dresden, Germany',
    country: 'DE',
  },
])('matches audited Stuttgart or Dresden accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Stuttgart|Dresden/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, accommodationType: type, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite(
              { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
              entry.country,
            ),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
            `${street}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('does not assign Stuttgart or Dresden photos or websites to ambiguous or incorrect properties', () => {
  for (const [name, formattedAddress, accommodationType = 'HOTEL'] of [
    ['Numa', 'Rotebühlplatz 4, 70173 Stuttgart, Germany'],
    ['Motel One Stuttgart-Mitte', 'Kriegsbergstraße 32, 70174 Stuttgart, Germany'],
    ['Hotel Wirt am Berg', 'Gaisburgstraße 12, 70182 Stuttgart, Germany'],
    ['Alex 30 Hostel', 'Alexanderstraße 30, 70184 Stuttgart, Germany', 'HOSTEL'],
    ['Jugendherberge Stuttgart International', 'Haußmannstraße 27, 70188 Stuttgart, Germany'],
    ['Amedia Plaza Dresden', 'Jüdenhof, 01067 Dresden, Germany'],
    ['Hapimag Stadtresidenz Dresden', 'Landhausstraße, 01067 Dresden, Germany'],
    ['Premier Inn Dresden City Zentrum', 'Ferdinandstraße 14, 01069 Dresden, Germany'],
    ['Aparthotel Am Schloss', 'Schössergasse 23, 01067 Dresden, Germany'],
    ['Hotel Suitess', 'Rampische Straße, 01067 Dresden, Germany'],
    ['Ferienwohnung Altmarkt', 'Altmarkt 24, 01067 Dresden, Germany', 'APARTMENT'],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  }
});

// Match reviewed Leipzig/Nuremberg properties, not another branch or unverified civic address.
it.each([
  {
    names: ['Steigenberger Grandhotel Handelshof', 'Steigenberger Icon Grandhotel Handelshof'],
    street: 'Salzgäßchen',
    houseNumbers: ['6'],
    file: 'Steigenberger Grandhotel Handelshof.jpg',
    website: 'https://hrewards.com/de/steigenberger-icon-grandhotel-handelshof-leipzig',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Fregehaus', 'Hotel Fregehaus'],
    street: 'Katharinenstraße',
    houseNumbers: ['11'],
    file: '1 Katharinenstraße 11.jpg',
    website: 'https://hotel-fregehaus.de/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Hostel & Hotel Five Elements', 'Five Elements Hostel Leipzig'],
    street: 'Kleine Fleischergasse',
    houseNumbers: ['8'],
    file: null,
    website: 'https://5elementshostel.de/leipzig/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Groners Hostel', 'GRONERS Leipzig'],
    street: 'Katharinenstraße',
    houseNumbers: ['13'],
    file: 'Katharinenstraße 13 Leipzig.jpg',
    website: 'https://www.groners.com/en/groners-hospitality/groners-urban/hostel-leipzig/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Motel One Leipzig-Nikolaikirche'],
    street: 'Nikolaistraße',
    houseNumbers: ['23'],
    file: 'Motel One Leipzig-Nikolaikirche.JPG',
    website: 'https://www.motel-one.com/en/hotels/leipzig/hotel-leipzig-nikolaikirche/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Brera Serviced Appartments', 'Brera Serviced Apartments'],
    street: 'Große Fleischergasse',
    houseNumbers: ['19'],
    file: null,
    website: 'https://brera.de/serviced-apartments-leipzig/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['ibis Leipzig City'],
    street: 'Reichsstraße',
    houseNumbers: ['17'],
    file: null,
    website: 'https://all.accor.com/hotel/9008/index.en.shtml',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Elaya Hotel Leipzig City Center'],
    street: 'Hainstraße',
    houseNumbers: ['21'],
    file: null,
    website: 'https://www.elaya-hotels.com/en/leipzig-city-center/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Townhouse Vagabond Club', 'Townhouse Leipzig'],
    street: 'Thomaskirchhof',
    houseNumbers: ['13/14'],
    file: 'Thomaskirchhof 13-14 in Leipzig.jpg',
    website: 'https://vagabondclub.com/leipzig/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Best Western Premier Royal Blue', 'Best Western Premier Hotel Royal Blue'],
    street: 'Grimmaische Straße',
    houseNumbers: ['19'],
    file: null,
    website:
      'https://www.bestwestern.de/en/hotels/Leipzig/Best-Western-Premier-Hotel-Royal-Blue/locations-directions',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['ibis budget Leipzig City'],
    street: 'Reichsstraße',
    houseNumbers: ['19'],
    file: null,
    website: 'https://all.accor.com/hotel/8000/index.en.shtml',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['INNSIDE by Meliá', 'INNSIDE Leipzig'],
    street: 'Gottschedstraße',
    houseNumbers: ['1'],
    file: 'Gottschedstraße 1.jpg',
    website: 'https://www.melia.com/de/hotels/deutschland/leipzig/innside-leipzig',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['B&B Hotel', 'B&B Hotel Leipzig-City'],
    street: 'Nikolaistraße',
    houseNumbers: ['34'],
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/leipzig-city',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Adina Apartment Hotel Leipzig'],
    street: 'Brühl',
    houseNumbers: ['50'],
    file: null,
    website: 'https://adinahotels.com/de/apartments/leipzig/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Motel One Leipzig-Augustusplatz'],
    street: 'Ritterstraße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/leipzig/hotel-leipzig-augustusplatz/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['SchlafGut Pension', 'SchlafGut Boardinghouse'],
    street: 'Brühl',
    houseNumbers: ['64-66'],
    file: null,
    website: 'https://schlafgut-leipzig.de/en/boardinghouse/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Marriott', 'Leipzig Marriott Hotel'],
    street: 'Am Hallischen Tor',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/lejdt-leipzig-marriott-hotel/overview/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Royal International', 'Hotel Royal International'],
    street: 'Richard-Wagner-Straße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.royal-leipzig.de/kontakt/',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['Apartmenthotel Quartier M', 'Quartier M'],
    street: 'Markgrafenstraße',
    houseNumbers: ['10'],
    file: 'Leipzig - Markgrafenstraße - 10 01 ies.jpg',
    website: 'https://www.apartment-leipzig.de/quartier-m',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['NH Leipzig Zentrum'],
    street: 'Burgplatz',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.nh-hotels.com/de/hotel/nh-leipzig-zentrum',
    testLocality: '04109 Leipzig, Germany',
    country: 'DE',
  },
  {
    names: ['SORAT Hotel Saxx', 'SORAT Hotel Saxx Nürnberg'],
    street: 'Hauptmarkt',
    houseNumbers: ['17'],
    file: 'Hauptmarkt Nürnberg 016.jpg',
    website: 'https://www.sorat-hotels.com/en/hotel/nuernberg.html',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Karl August', 'Karl August a Neighborhood Hotel'],
    street: 'Augustinerhof',
    houseNumbers: ['1'],
    file: null,
    website: 'https://karlaugust.de/en/contact/',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Five'],
    street: 'Obstmarkt',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.hotelfive.de/en/',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Central', 'Hotel Central Nürnberg'],
    street: 'Augustinerstraße',
    houseNumbers: ['2'],
    file: 'Hotel Central Nürnberg.JPG',
    website: 'https://www.hotel-central-nuernberg.de/en/',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['das PAUL', 'dasPAUL Hotel'],
    street: 'Kaiserstraße',
    houseNumbers: ['22'],
    file: null,
    website: 'https://www.daspaul.com/',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Aparthotel by dasPaul'],
    street: 'Adlerstraße',
    houseNumbers: ['28'],
    file: null,
    website: 'https://www.daspaul.com/en/contact-directions',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Agneshof', 'SORAT Hotel Agneshof'],
    street: 'Agnesgasse',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.sorat-hotels.com/en/hotel/agneshof-nuernberg.html',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Burghotel', 'Burghotel Nürnberg'],
    street: 'Lammsgasse',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.burghotel-nuernberg.de/en-gb',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Avenue'],
    street: 'Josephsplatz',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.avenuehotelnuremberg.com/EN/contact-and-map.html',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Hauser'],
    street: 'Unschlittplatz',
    houseNumbers: ['7'],
    file: 'D-5-64-000-1968 Unschlittplatz 7 Nürnberg 20250112 0001.jpg',
    website: 'https://hotel-hauser.eu/en/contact/',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Dürer-Hotel'],
    street: 'Neutormauer',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.duerer-hotel.de/?lang=en',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Jugendherberge Nürnberg', 'Youth Hostel Nuremberg'],
    street: 'Burg',
    houseNumbers: ['2'],
    file: 'Jugendherberge 1.jpg',
    website: 'https://www.jugendherberge.de/en/youth-hostels/nuernberg/gastinfo/',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Melter', 'Melter Hotel & Apartments'],
    street: 'Königstraße',
    houseNumbers: ['41'],
    file: null,
    website: 'https://www.melter-hotel-apartments.com/contact/',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Gideon', 'Gideon Hotel'],
    street: 'Königstraße',
    houseNumbers: ['45'],
    file: null,
    website: 'https://gideonhotels.de/contact/?lang=en',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Garden Hotel'],
    street: 'Vordere Ledergasse',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.gardenhotel-nuernberg.de/kontakt',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Elch', 'Hotel Elch History'],
    street: 'Irrerstraße',
    houseNumbers: ['9'],
    file: 'Irrerstr. 9-11 Nuernberg-1.jpg',
    website: 'https://hotel-elch.de/',
    testLocality: '90403 Nuremberg, Germany',
    country: 'DE',
  },
])('matches audited Leipzig or Nuremberg accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Leipzig|Nuremberg/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, accommodationType: type, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite(
              { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
              entry.country,
            ),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
            `${street}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('withholds Leipzig and Nuremberg content from adjacent or less certain accommodation records', () => {
  for (const [name, formattedAddress, accommodationType = 'HOTEL'] of [
    ['Motel One Leipzig-Nikolaikirche', 'Ritterstraße 4, 04109 Leipzig, Germany'],
    ['Motel One Leipzig-Augustusplatz', 'Grimmaischer Steinweg 1, 04103 Leipzig, Germany'],
    ['ibis Leipzig City', 'Reichsstraße 19, 04109 Leipzig, Germany'],
    ['ibis budget Leipzig City', 'Reichsstraße 17, 04109 Leipzig, Germany'],
    ['Fregehaus', 'Katharinenstraße 13, 04109 Leipzig, Germany'],
    ['Groners Hostel', 'Katharinenstraße 11, 04109 Leipzig, Germany', 'HOSTEL'],
    ['Hotel Elch Boutique', 'Irrerstraße 11, 90403 Nürnberg, Germany'],
    ['Burghotel Stammhaus', 'Schildgasse 14, 90403 Nürnberg, Germany'],
    ['Trafford Sky Homes', 'Nikolaistraße 20, 04109 Leipzig, Germany'],
    ['No Shoes', 'Nonnengasse 8 - 10, 90402 Nuremberg, Germany'],
    ['White Pearl Hostel', 'Bergstraße 17, 90403 Nuremberg, Germany', 'HOSTEL'],
    ['Aparthotel by dasPaul', 'Kaiserstraße 22, 90403 Nuremberg, Germany'],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  }
});

it('matches the Nuremberg hostel under equivalent German city spellings', () => {
  for (const town of ['Nürnberg', 'Nuernberg', 'Nuremberg']) {
    const stay = {
      ...hotel,
      name: 'Jugendherberge Nürnberg',
      accommodationType: 'HOSTEL',
      formattedAddress: `Burg 2, 90403 ${town}, Germany`,
    };
    expect(curatedExteriorFile(stay, 'DE')).toBe('Jugendherberge 1.jpg');
  }
});

// Match reviewed Hanover/Bremen properties, not another branch or unverified civic address.
it.each([
  {
    names: ['Grand Hotel Mussmann'],
    street: 'Ernst-August-Platz',
    houseNumbers: ['7'],
    file: 'Grand Hotel Mussmann, Hannover.jpg',
    website: 'https://www.grandhotel.de/en/directions/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Central-Hotel KAISERHOF', 'Central Hotel Kaiserhof'],
    street: 'Ernst-August-Platz',
    houseNumbers: ['4'],
    file: 'Hotel Kaiserhof mit dem Restaurant Brunnenhof und der Café-Bar Centrale in Hannover.jpg',
    website: 'https://centralhotel.de/Kontakt',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Intercity Hotel', 'IntercityHotel Hannover'],
    street: 'Rosenstraße',
    houseNumbers: ['1'],
    file: '2019-07-13-Intercity-Hotel-Hannover.jpg',
    website: 'https://hrewards.com/en/intercityhotel-hannover',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['City Hotel Hannover', 'CVJM City Hotel Hannover'],
    street: 'Limburgstraße',
    houseNumbers: ['3'],
    file: 'CVJM City Hotel Hannover, Limburgstrasse 3 in 30159 Hannover.jpg',
    website: 'https://cityhotelhannover.de/common/info/kontakt.html',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Central'],
    street: 'Seilwinderstraße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://hotel-central-hannover.de/kontakt.html',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel an der Marktkirche'],
    street: 'Grupenstraße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://hotel-an-der-marktkirche.de/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['June Six Hotel', 'June Six Hotel Hannover City'],
    street: 'Kurt-Schumacher-Straße',
    houseNumbers: ['14-16', '14/16'],
    file: null,
    website: 'https://june-hotels.com/en/hotels/hanover-city/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Cityhotel Thüringer Hof'],
    street: 'Osterstraße',
    houseNumbers: ['37'],
    file: 'Cityhotel Thüringer Hof, Hannover.jpg',
    website: 'https://www.thueringerhof.de/en/contact',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Hanns-Lilje-Haus'],
    street: 'Knochenhauerstraße',
    houseNumbers: ['33'],
    file: 'Hanns-Lilje-Haus Hotel.jpg',
    website: 'https://www.hanns-lilje-haus.de/meta/kontakt',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel am Thielenplatz', 'Cityhotel am Thielenplatz'],
    street: 'Thielenplatz',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.smartcityhotel-thielenplatz.de/en/contact',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Zentrum Hotel', 'Hotel Zentrum Hannover'],
    street: 'Odeonstraße',
    houseNumbers: ['18'],
    file: 'Hotel Zentrum, Odeonstraße 18, 30159 Hannover.jpg',
    website: 'https://hotelzentrum-hannover.de/kontakt-hotel-zentrum-hannover/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Concorde Hotel Am Leineschloss'],
    street: 'Am Markte',
    houseNumbers: ['12'],
    file: 'Concorde Hotel am Leineschloss, gesehen von der Dammstr. 2.jpg',
    website: 'https://concordehotel-am-leineschloss.de/en/contact/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['City Panorama', 'Hotel City Panorama'],
    street: 'Münzstraße',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.hannover-city-panorama.de/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Novotel Suitehotel Hannover', 'Novotel Suites Hannover City'],
    street: 'Rundestraße',
    houseNumbers: ['9'],
    file: 'Novotel Suites Hannover 0484.jpg',
    website: 'https://all.accor.com/hotel/3755/index.en.shtml',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Grand Palace Hotel', 'Grand Palace Hotel Hannover'],
    street: 'Lavesstraße',
    houseNumbers: ['77'],
    file: 'Lavesstraße77-78.jpg',
    website: 'https://grand-palace-hannover.de/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Alexander Business Hotel'],
    street: 'Goethestraße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.alexander-business-hotel.de/kontakt.html',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Ibis Budget', 'ibis budget Hannover Hauptbahnhof'],
    street: 'Rundestraße',
    houseNumbers: ['7'],
    file: 'Ibis budget Hotel Hannover.jpg',
    website: 'https://all.accor.com/hotel/3518/index.en.shtml',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['B&D Hotel'],
    street: 'Lützowstraße',
    houseNumbers: ['1'],
    file: 'B&D-Hotel Lützowstraße 1, 30159 Hannover, Ecke Goethestraße.jpg',
    website: 'https://www.bd-hotel-hannover.de/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Yors', 'YORS Hotel Hannover City Center'],
    street: 'Fernroder Straße',
    houseNumbers: ['9'],
    file: null,
    website: 'https://yors-hotels.de/yors-hannover.html',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel elaya', 'elaya hotel hannover city'],
    street: 'Friedrichswall',
    houseNumbers: ['21'],
    file: null,
    website: 'https://www.elaya-hotels.com/en/hannover-city/',
    testLocality: '30159 Hanover, Germany',
    country: 'DE',
  },
  {
    names: ['Classico', 'Hotel Classico'],
    street: 'Hinter dem Schütting',
    houseNumbers: ['1a'],
    file: null,
    website: 'https://classico-bremen.com/hotel/',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['H+ Hotel Bremen'],
    street: 'Wachtstraße',
    houseNumbers: ['27-29'],
    file: null,
    website: 'https://www.wyndhamhotels.com/de-de/trademark/bremen-germany/hplus-bremen/overview',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Radisson Blu Hotel', 'Radisson Blu Hotel Bremen'],
    street: 'Böttcherstraße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-blu-bremen',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Alexander von Humboldt – Das Schiff', 'Alexander von Humboldt - Das Schiff'],
    street: 'Schlachte',
    houseNumbers: ['1a'],
    file: 'Bremen, summer 2025.jpg',
    website: 'https://alex-das-schiff.de/',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Hanseatic', 'City Hotel Hanseatic Bremen'],
    street: 'Glockengang',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotel-hanseatic-bremen.de/en/kontakt/',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Hochzeitshaus', 'Hochzeitshaus Bremen'],
    street: 'Wüstestätte',
    houseNumbers: ['5'],
    file: 'Wüstestätte 5, Bremen 02.JPG',
    website: 'https://www.hochzeitshaus-bremen.de/kontakt-anfrage/',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Hotelschiff Perle', 'Perle Hotelship Bremen'],
    street: 'Schlachte',
    houseNumbers: ['103a'],
    file: null,
    website: 'https://www.hotelschiff-perle-bremen.de/en/kontakt/',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Kangarooms', 'Kangarooms Boutique Hotel Bremen'],
    street: 'Schlachte',
    houseNumbers: ['30a'],
    file: null,
    website: 'https://kangarooms.de/',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Dorint City-Hotel Bremen', 'Dorint Hotel Bremen'],
    street: 'Hillmannplatz',
    houseNumbers: ['20'],
    file: 'Dorint Hotel Bremen, Hillmannplatz, 2025-11.jpg',
    website: 'https://hotel-bremen-city.dorint.com/en/arrival',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Achat', 'ACHAT Hotel Bremen City'],
    street: 'Birkenstraße',
    houseNumbers: ['15'],
    file: null,
    website: 'https://achat-hotels.com/en/hotels/bremen-city',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Nena', 'Nena Hotel Bremen'],
    street: 'Langenstraße',
    houseNumbers: ['72'],
    file: null,
    website: 'https://nena-hotels.de/',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Aventura', 'MS Aventura'],
    street: 'Schlachte Anleger',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.aventura-online.de/uebernachtung.html',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['DORMERO Hotel', 'DORMERO Hotel Bremen'],
    street: 'Breitenweg',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.dormero.de/hotel-bremen/',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Arthotel Ana Liberty'],
    street: 'Rembertistraße',
    houseNumbers: ['11'],
    file: null,
    website:
      'https://www.wyndhamhotels.com/trademark/breman-germany/arthotel-ana-liberty-trademark-collection',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
  {
    names: ['Garner Hotel Bremen City'],
    street: 'Bürgermeister-Smidt-Straße',
    houseNumbers: ['24-30'],
    file: null,
    website: 'https://www.ihg.com/garner-hotels/hotels/us/en/bremen/brebm/hoteldetail',
    testLocality: '28195 Bremen, Germany',
    country: 'DE',
  },
])('matches audited Hanover or Bremen accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Hanover|Bremen/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, accommodationType: type, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite(
              { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
              entry.country,
            ),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
            `${street}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('withholds uncertain Hanover and Bremen records and preserves the existing noncurated photo path', () => {
  for (const [name, formattedAddress, accommodationType = 'HOTEL'] of [
    ['Kastens Hotel Luisenhof', 'Luisenstraße 1-3, 30159 Hanover, Germany'],
    ['Motel One', 'Georgsplatz 52, 30159 Hanover, Germany'],
    ['Premier Inn', 'Hamburger Allee, 30161 Hanover, Germany'],
    ['Centrum Hotel Mitte', 'Osterstraße 30, 30159 Hanover, Germany'],
    ['Intercity Hotel', 'Andreas-Hermes-Platz 1, 30161 Hannover, Germany'],
    ['Ibis Budget', 'Rundestraße 9, 30161 Hannover, Germany'],
    ['Novotel Suitehotel Hannover', 'Rundestraße 7, 30161 Hannover, Germany'],
    ['Atlantic Grand Hotel', 'Bredenstraße 23, 28195 Bremen, Germany'],
    ['Motel One', 'Am Brill 8;10;12;14;16, 28195 Bremen, Germany'],
    ['Stayery', 'Am Wall, 28195 Bremen, Germany'],
    ['adagio apart hotel', 'Bahnhofsplatz, 28195 Bremen, Germany'],
    ['Pension Isabel I', 'Süderstraße 12-16, 28199 Bremen, Germany', 'HOSTEL'],
    ['Hochzeitshaus', 'Wüstestätte 4, 28195 Bremen, Germany'],
    ['Alexander von Humboldt – Das Schiff', 'Schlachte 103a, 28195 Bremen, Germany'],
    ['Hotelschiff Perle', 'Schlachte 1a, 28195 Bremen, Germany'],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  }
});

it('matches Hanover hotel content under the German and English city spellings', () => {
  for (const city of ['Hannover', 'Hanover']) {
    const stay = {
      ...hotel,
      name: 'Grand Hotel Mussmann',
      formattedAddress: `Ernst-August-Platz 7, 30159 ${city}, Germany`,
    };
    expect(curatedExteriorFile(stay, 'DE')).toBe('Grand Hotel Mussmann, Hannover.jpg');
  }
});

// Exact civic and locality matching prevents branch mix-ups in both German directories.
it.each([
  {
    names: ['Sternhotel', 'ACHAT Sternhotel Bonn'],
    street: 'Markt',
    houseNumbers: ['8'],
    file: 'Hôtel Stern - Bonn (DEA2) - 2026-09-29 - 1.jpg',
    website: 'https://achat-hotels.com/hotels/sternhotel-bonn',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Löhndorf'],
    street: 'Stockenstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotel-loehndorf-bonn.de/',
    testLocality: '53113 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Beethoven Hotel Dreesen', 'Beethoven Hotel'],
    street: 'Bonngasse',
    houseNumbers: ['17'],
    file: 'Beethoven Hotel - Bonn.JPG',
    website: 'https://www.beethovenhoteldreesen.de/de',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Savoy'],
    street: 'Berliner Freiheit',
    houseNumbers: ['17'],
    file: null,
    website: 'https://hotelsavoybonn.de/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Rheinland', 'Rheinland Hotel'],
    street: 'Berliner Freiheit',
    houseNumbers: ['11'],
    file: null,
    website: 'https://www.rheinland-hotel.de/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Motel One Bonn-Beethoven'],
    street: 'Berliner Freiheit',
    houseNumbers: ['36'],
    file: null,
    website: 'https://www.motel-one.com/de/hotels/bonn/hotel-bonn-beethoven/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel 83', 'Hotel83'],
    street: 'Sandkaule',
    houseNumbers: ['3a'],
    file: null,
    website: 'https://hotel-83-bonn.de/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Dorint Hotel Bonn'],
    street: 'Berliner Freiheit',
    houseNumbers: ['2'],
    file: null,
    website: 'https://hotel-bonn.dorint.com/de',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Königshof', 'AMERON Bonn Hotel Königshof'],
    street: 'Adenauerallee',
    houseNumbers: ['9'],
    file: 'Bonn Hotel Königshof Rheinufer.jpg',
    website: 'https://www.ameroncollection.com/de/bonn-hotel-koenigshof',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Europa'],
    street: 'Thomas-Mann-Straße',
    houseNumbers: ['7-9'],
    file: null,
    website: 'https://www.hotel-europa-bonn.de/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hostel 45', 'Hostel45'],
    street: 'Kölnstraße',
    houseNumbers: ['45'],
    file: null,
    website: 'https://hostel45.de/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Hotel Deutsches Haus'],
    street: 'Kasernenstraße',
    houseNumbers: ['19-21'],
    file: null,
    website: 'https://www.deutscheshaus-bonn.de/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Motel One', 'Motel One Bonn-Hauptbahnhof'],
    street: 'Am Hauptbahnhof',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/bonn/hotel-bonn-hauptbahnhof/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Prizeotel Bonn-City', 'Prize by Radisson, Bonn City'],
    street: 'Erzbergerufer',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.radissonhotels.com/en-us/hotels/prize-by-radisson-bonn-city',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Mercedes'],
    street: 'Maarflach',
    houseNumbers: ['17a'],
    file: null,
    website: 'https://www.hotel-mercedes-bonn.de/',
    testLocality: '53113 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['InterCityHotel Bonn'],
    street: 'Quantiusstraße',
    houseNumbers: ['22'],
    file: 'InterCityHotel Bonn.jpg',
    website: 'https://hrewards.com/en/intercityhotel-bonn',
    testLocality: '53115 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Aigner'],
    street: 'Dorotheenstraße',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.hotel-aigner-bonn.de/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Collegium Leoninum', 'Collegium Leoninum'],
    street: 'Noeggerathstraße',
    houseNumbers: ['34'],
    file: 'Collegium Leoninum Bonn Entrance.jpg',
    website: 'https://www.leoninum-bonn.de/',
    testLocality: '53111 Bonn, Germany',
    country: 'DE',
  },
  {
    names: ['Goldene Rose', 'Hotel Goldene Rose'],
    street: 'Sankt-Anna-Gasse',
    houseNumbers: ['7'],
    file: null,
    website: 'https://hotel-goldene-rose.de/',
    testLocality: '69117 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Heidelberger Hof', 'Hotel Heidelberger Hof'],
    street: 'Plöck',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.hotel-heidelbergerhof.de/',
    testLocality: '69117 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['PLAZA Premium Heidelberg'],
    street: 'Sofienstraße',
    houseNumbers: ['6-8'],
    file: null,
    website: 'https://plazahotels.de/en/hotels/hotel-heidelberg',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Europäischer Hof', 'Hotel Europäischer Hof'],
    street: 'Friedrich-Ebert-Anlage',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.europaeischerhof.com/en/contact/',
    testLocality: '69117 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Tannhäuser', 'Hotel Tannhäuser'],
    street: 'Bergheimer Straße',
    houseNumbers: ['6'],
    file: 'Heidelberg - Hotel Tannhauser.JPG',
    website: 'https://hotel-tannhaeuser.net/',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Bayrischer Hof', 'Hotel Bayrischer Hof'],
    street: 'Rohrbacher Straße',
    houseNumbers: ['2'],
    file: 'Hotel Bayrischer Hof HD.JPG',
    website: null,
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ["Hemingway's Hostel", 'Hemingways Hostel'],
    street: 'Fahrtgasse',
    houseNumbers: ['1'],
    file: null,
    website: 'https://hemingways-heidelberg.de/hostel/',
    testLocality: '69117 Heidelberg, Germany',
    country: 'DE',
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Regina', 'Hotel Regina'],
    street: 'Luisenstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://hotel-regina.de/en/',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Panorama', 'Hotel Panorama'],
    street: 'Bismarckstraße',
    houseNumbers: ['19'],
    file: 'Heidelberg Hotel Panorama.JPG',
    website: 'https://panorama-heidelberg.de/',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Anlage'],
    street: 'Friedrich-Ebert-Anlage',
    houseNumbers: ['32'],
    file: 'Heidelberg - Friedrich-Ebert-Anlage 32 - Hotel Anlage - 2018-09-11 11-44-25.jpg',
    website: 'https://www.hotel-anlage.de/',
    testLocality: '69117 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Hilton Heidelberg'],
    street: 'Kurfürsten-Anlage',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/hdbbwhi-hilton-heidelberg/',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Bergheim 41', 'Bergheim41'],
    street: 'Bergheimer Straße',
    houseNumbers: ['41'],
    file: null,
    website: 'https://bergheim41.de/en/',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Perkeo', 'Hotel Perkeo'],
    street: 'Hauptstraße',
    houseNumbers: ['75'],
    file: 'Heidelberg Hauptstraße 75.jpg',
    website: 'https://www.hotels-in-heidelberg.de/hotel-perkeo-hotels-in-heidelberg/',
    testLocality: '69117 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Exzellenz Hotel', 'The Exzellenz Hotel'],
    street: 'Rohrbacher Straße',
    houseNumbers: ['29'],
    file: null,
    website: 'https://www.the-heidelberg.de/',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Mille Stelle', 'Mille Stelle Hotel Heidelberg - City'],
    street: 'Goethestraße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.millestelle.de/en/the-hotel/',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
  {
    names: ['Leonardo Hotel', 'Leonardo Hotel Heidelberg City Center'],
    street: 'Bergheimer Straße',
    houseNumbers: ['63'],
    file: null,
    website: 'https://www.leonardo-hotels.com/heidelberg/leonardo-hotel-heidelberg-city-center',
    testLocality: '69115 Heidelberg, Germany',
    country: 'DE',
  },
])('matches audited Bonn or Heidelberg accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Bonn|Heidelberg/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const street of [entry.street, entry.alternateStreet].filter(Boolean)) {
      for (const number of entry.houseNumbers) {
        for (const formattedAddress of [
          `${name}, ${street} ${number}, ${locality}`,
          `${name}, ${street}, ${number}, ${locality}`,
        ]) {
          const stay = { ...hotel, name, accommodationType: type, formattedAddress };
          expect(curatedExteriorFile(stay, entry.country)).toBe(entry.file);
          expect(curatedStayWebsite(stay, entry.country)).toBe(entry.website);
          expect(curatedStayWebsite(stay, 'SE')).toBeNull();
          expect(
            curatedStayWebsite(
              { ...stay, accommodationType: type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL' },
              entry.country,
            ),
          ).toBeNull();
          for (const bad of [
            `${street} 999, ${locality}`,
            `${street}, 999, ${locality}`,
            `${street} ${number}, ${wrongLocality}`,
            `Unrelated Street ${number}, ${locality}`,
            `${street}, ${locality}`,
          ]) {
            expect(
              curatedExteriorFile({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
            expect(
              curatedStayWebsite({ ...stay, formattedAddress: bad }, entry.country),
            ).toBeNull();
          }
        }
      }
    }
  }
});

it('withholds Bonn and Heidelberg records with unresolved or adjacent property identities', () => {
  for (const [name, formattedAddress, accommodationType = 'HOTEL'] of [
    ['Motel One', 'Berliner Freiheit 36, 53111 Bonn, Germany'],
    ['Motel One Bonn-Beethoven', 'Am Hauptbahnhof 12, 53111 Bonn, Germany'],
    ['Hotel Rheinland', 'Berliner Freiheit 17, 53111 Bonn, Germany'],
    ['Belmont Classic', 'Oxfordstraße 14-16, 53111 Bonn, Germany'],
    ['Hotel Eden', 'Am Hofgarten 6, 53113 Bonn, Germany'],
    ['Goldene Rose', 'Sankt-Anna-Gasse 9, 69117 Heidelberg, Germany'],
    ['Altstadt Hotel', 'Sankt-Anna-Gasse 7, 69117 Heidelberg, Germany'],
    ['Tannhäuser', 'Bergheimer Straße 8, 69115 Heidelberg, Germany'],
    ['Leonardo Hotel', 'Pleikartsförster Straße 101, 69124 Heidelberg, Germany'],
    ['Schönberger Hof', 'Untere Neckarstraße 54, 69117 Heidelberg, Germany'],
    ['Hostel 45', 'Kölnstraße 45, 53111 Bonn, Germany', 'HOTEL'],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  }
});

it.each([
  {
    names: ['Hotel am Rathaus'],
    street: 'Rathausgasse',
    houseNumbers: ['6', '4-8'],
    file: null,
    website: 'https://hotel-rathaus-freiburg.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Colombi-Hotel', 'Colombi Hotel'],
    street: 'Rotteckring',
    houseNumbers: ['16'],
    file: 'Rotteckring 14 Freiburg 02.jpg',
    website: 'https://www.colombi.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Central-Hotel', 'Central Hotel Freiburg'],
    street: 'Wasserstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.central-freiburg.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['City Hotel', 'City Hotel Freiburg'],
    street: 'Weberstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://cityhotel-freiburg.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Oberkirch', 'Hotel Oberkirchs Weinstuben'],
    street: 'Münsterplatz',
    houseNumbers: ['22'],
    file: 'Gastronomiebetriebe am Münsterplatz in Freiburg im Breisgau (2025).jpg',
    website: 'https://www.hotel-oberkirch.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Rappen'],
    street: 'Münsterplatz',
    houseNumbers: ['13'],
    file: null,
    website: 'https://hotel-rappen-freiburg.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Das Viertel'],
    street: 'Augustinerplatz',
    houseNumbers: ['2a'],
    file: null,
    website: 'https://www.das-viertel.com/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Victoria'],
    street: 'Eisenbahnstraße',
    houseNumbers: ['54'],
    file: null,
    website: 'https://www.hotel-victoria.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Park Hotel Post'],
    street: 'Eisenbahnstraße',
    houseNumbers: ['35-37', '35/37'],
    file: null,
    website: 'https://www.park-hotel-post.de/de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Motel One', 'Motel One Freiburg'],
    street: 'Friedrichring',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/freiburg/hotel-freiburg/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Barbara'],
    street: 'Poststraße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://hotel-barbara.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Minerva'],
    street: 'Poststraße',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.minerva-freiburg.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Gasthaus Löwen'],
    street: 'Herrenstraße',
    houseNumbers: ['47'],
    file: 'Herrenstraße 47 Freiburg 01.jpg',
    website: 'https://www.hotelloewen.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Schwarzwälder Hof'],
    street: 'Herrenstraße',
    houseNumbers: ['43'],
    file: null,
    website: 'https://www.schwarzwaelder-hof.com/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Mercure am Münster', 'Mercure Hotel Freiburg am Münster'],
    street: 'Auf der Zinnen',
    houseNumbers: ['1'],
    file: 'Leopoldring mit Karlsbau & Hotel Mercure in Freiburg i. Br. (2025).jpg',
    website: 'https://all.accor.com/hotel/0492/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Sichelschmiede', 'Hotel Sichelschmiede'],
    street: 'Insel',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.sichelschmiede.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Zum Roten Bären', 'Hotel Zum Roten Bären'],
    street: 'Oberlinden',
    houseNumbers: ['12'],
    file: 'Hotel Bären, Oberlinden 12 in Freiburg im Br. (2025).jpg',
    website: 'https://www.roter-baeren.de/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Courtyard', 'Courtyard by Marriott Freiburg'],
    street: 'Bismarckallee',
    houseNumbers: ['6'],
    file: 'Hotel Courtyard by Marriott im Komplex der Freiburger Volksbankzentrale an der Eisenbahnstraße.jpg',
    website: 'https://www.marriott.com/en-us/hotels/bslfr-courtyard-freiburg/overview/',
    requireHouseNumber: true,
    testLocality: '79098 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Stadthotel Freiburg - Kolping', 'Stadthotel Freiburg'],
    street: 'Karlstraße',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.hotel-freiburg.de/de/services/kontakt/',
    requireHouseNumber: true,
    testLocality: '79104 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['The Alex Hotel'],
    street: 'Rheinstraße',
    houseNumbers: ['29'],
    file: null,
    website: 'https://www.the-alex-hotel.de/',
    requireHouseNumber: true,
    testLocality: '79104 Freiburg im Breisgau, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Busche', 'Hotel Busche am Dom'],
    street: 'Bogenstraße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.hotel-busche.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Central Hotel', 'Central Hotel Münster'],
    street: 'Aegidiistraße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://central-ms.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel International am Theater'],
    street: 'Neubrückenstraße',
    houseNumbers: ['12-14'],
    file: null,
    website: 'https://www.hotel-international-am-theater.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Stadthotel Münster'],
    street: 'Aegidiistraße',
    houseNumbers: ['21'],
    file: null,
    website: 'https://stadthotel-muenster.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Feldmann', 'Hotel Feldmann'],
    street: 'An der Clemenskirche',
    houseNumbers: ['14'],
    file: 'Hotel Feldmann, Münster, Juli 2025 (1).jpg',
    website: 'https://feldmann-muenster.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Martinihof', 'Hotel Martinihof'],
    street: 'Hörsterstraße',
    houseNumbers: ['25'],
    file: null,
    website: 'https://www.martinihof.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Windthorst'],
    street: 'Windthorststraße',
    houseNumbers: ['19'],
    file: null,
    website: 'https://www.hotel-windthorst.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Kaiserhof', 'Hotel Kaiserhof'],
    street: 'Bahnhofstraße',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.kaiserhof-muenster.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Sleep Station', 'Sleep Station Hostel'],
    street: 'Wolbecker Straße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://sleep-station.de/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
    testLocality: '48155 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Atlantic', 'ATLANTIC Hotel Münster'],
    street: 'Engelstraße',
    houseNumbers: ['39'],
    file: null,
    website: 'https://www.atlantic-hotels.de/hotel-muenster/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Conti'],
    street: 'Berliner Platz',
    houseNumbers: ['2'],
    file: null,
    website: 'https://hotel-conti-muenster.de/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Trip Inn Münster City', 'Trip Inn Hotel Münster City'],
    street: 'Berliner Platz',
    houseNumbers: ['24', '24-28'],
    file: null,
    website: 'https://tripinn-hotels.com/muenster/',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Ibis', 'ibis Münster City', 'ibis Muenster City'],
    street: 'Engelstraße',
    houseNumbers: ['53'],
    file: null,
    website: 'https://all.accor.com/hotel/2206/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['ibis budget', 'ibis budget Münster City', 'ibis budget Muenster City'],
    street: 'Herwarthstraße',
    houseNumbers: ['8'],
    file: null,
    website: 'https://all.accor.com/hotel/A220/index.de.shtml',
    requireHouseNumber: true,
    testLocality: '48143 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Nordstern', 'Nordstern Hostel'],
    street: 'Hoyastraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://nordstern-hostel.de/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
    testLocality: '48147 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Agora', 'Hotel Agora'],
    street: 'Bismarckallee',
    houseNumbers: ['5'],
    file: null,
    website: 'https://agora-muenster.de/',
    requireHouseNumber: true,
    testLocality: '48151 Münster, Germany',
    country: 'DE',
  },
  {
    names: ['Flowers', 'Flowers Hotel Münster'],
    street: 'Wolbecker Straße',
    houseNumbers: ['16a'],
    file: null,
    website: 'https://flowershotels.de/flowers-hotel-muenster/kontakt-anreise/',
    requireHouseNumber: true,
    testLocality: '48155 Münster, Germany',
    country: 'DE',
  },
])('matches audited Freiburg or Münster accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Freiburg im Breisgau|Münster/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const formattedAddress of [
        `${name}, ${entry.street} ${number}, ${locality}`,
        `${name}, ${entry.street}, ${number}, ${locality}`,
      ]) {
        const stay = { ...hotel, name, accommodationType: type, formattedAddress };
        expect(curatedExteriorFile(stay, 'DE')).toBe(entry.file);
        expect(curatedStayWebsite(stay, 'DE')).toBe(entry.website);
        expect(curatedExteriorFile(stay, 'SE')).toBeNull();
        expect(curatedStayWebsite(stay, 'SE')).toBeNull();
        for (const otherType of [type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL', 'SHORT_TERM_RENTAL']) {
          expect(curatedExteriorFile({ ...stay, accommodationType: otherType }, 'DE')).toBeNull();
          expect(curatedStayWebsite({ ...stay, accommodationType: otherType }, 'DE')).toBeNull();
        }
        for (const bad of [
          `${entry.street} 999, ${locality}`,
          `${entry.street}, 999, ${locality}`,
          `${entry.street} ${number}, ${wrongLocality}`,
          `Unrelated Street ${number}, ${locality}`,
          `${entry.street}, ${locality}`,
        ]) {
          expect(curatedExteriorFile({ ...stay, formattedAddress: bad }, 'DE')).toBeNull();
          expect(curatedStayWebsite({ ...stay, formattedAddress: bad }, 'DE')).toBeNull();
        }
      }
    }
  }
});

it('matches the 48 observed Freiburg and Münster records without borrowing another property photo or website', () => {
  for (const [name, formattedAddress, accommodationType, expectedFile, expectedWebsite] of [
    [
      'Hotel am Rathaus',
      'Hotel am Rathaus, Rathausgasse 6, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://hotel-rathaus-freiburg.de/',
    ],
    [
      'Franziskanerstraße 11',
      'Franziskanerstraße 11, 79098 Freiburg im Breisgau, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    [
      'Colombi-Hotel',
      'Colombi-Hotel, Rotteckring 16, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      'Rotteckring 14 Freiburg 02.jpg',
      'https://www.colombi.de/',
    ],
    [
      'Central-Hotel',
      'Central-Hotel, Wasserstraße 6, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.central-freiburg.de/',
    ],
    [
      'City Hotel',
      'City Hotel, Weberstraße 3, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://cityhotel-freiburg.de/',
    ],
    [
      'Hotel Oberkirch',
      'Hotel Oberkirch, Münsterplatz 22, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      'Gastronomiebetriebe am Münsterplatz in Freiburg im Breisgau (2025).jpg',
      'https://www.hotel-oberkirch.de/',
    ],
    [
      'Hotel Rappen',
      'Hotel Rappen, Münsterplatz 13, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://hotel-rappen-freiburg.de/',
    ],
    [
      'Das Viertel',
      'Das Viertel, Augustinerplatz 2A, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.das-viertel.com/',
    ],
    [
      'Hotel Victoria',
      'Hotel Victoria, Eisenbahnstraße 54, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.hotel-victoria.de/',
    ],
    [
      'Freiburg Apartments Friedrichring',
      'Freiburg Apartments Friedrichring, Friedrichring 37, 79098 Freiburg im Breisgau, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    [
      'Boutique Aparthotel Friedrich',
      'Boutique Aparthotel Friedrich, Röderstraße, 79104 Freiburg im Breisgau, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    [
      'Park Hotel Post',
      'Park Hotel Post, Eisenbahnstraße 35-37, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.park-hotel-post.de/de/',
    ],
    [
      'StayInn Freiburg',
      'StayInn Freiburg, Fischerau 30, 79098 Freiburg im Breisgau, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    [
      'Motel One',
      'Motel One, Friedrichring 1, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.motel-one.com/en/hotels/freiburg/hotel-freiburg/',
    ],
    [
      'Hotel Barbara',
      'Hotel Barbara, Poststraße 4, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://hotel-barbara.de/',
    ],
    [
      'Hotel Minerva',
      'Hotel Minerva, Poststraße 8, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.minerva-freiburg.de/',
    ],
    [
      'Gasthaus Löwen',
      'Gasthaus Löwen, Herrenstraße 47, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      'Herrenstraße 47 Freiburg 01.jpg',
      'https://www.hotelloewen.de/',
    ],
    [
      'Hotel Schwarzwälder Hof',
      'Hotel Schwarzwälder Hof, Herrenstraße 43, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.schwarzwaelder-hof.com/',
    ],
    [
      'Mercure am Münster',
      'Mercure am Münster, Auf der Zinnen 1, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      'Leopoldring mit Karlsbau & Hotel Mercure in Freiburg i. Br. (2025).jpg',
      'https://all.accor.com/hotel/0492/index.en.shtml',
    ],
    [
      'Sichelschmiede',
      'Sichelschmiede, Insel 1, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.sichelschmiede.de/',
    ],
    [
      'Zum Roten Bären',
      'Zum Roten Bären, Oberlinden 12, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      'Hotel Bären, Oberlinden 12 in Freiburg im Br. (2025).jpg',
      'https://www.roter-baeren.de/',
    ],
    [
      'Courtyard',
      'Courtyard, Bismarckallee 6, 79098 Freiburg im Breisgau, Germany',
      'HOTEL',
      'Hotel Courtyard by Marriott im Komplex der Freiburger Volksbankzentrale an der Eisenbahnstraße.jpg',
      'https://www.marriott.com/en-us/hotels/bslfr-courtyard-freiburg/overview/',
    ],
    [
      'Stadthotel Freiburg - Kolping',
      'Stadthotel Freiburg - Kolping, Karlstraße 7, 79104 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.hotel-freiburg.de/de/services/kontakt/',
    ],
    [
      'The Alex Hotel',
      'The Alex Hotel, Rheinstraße 29, 79104 Freiburg im Breisgau, Germany',
      'HOTEL',
      null,
      'https://www.the-alex-hotel.de/',
    ],
    [
      'Hotel Busche',
      'Hotel Busche, Bogenstraße 10, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://www.hotel-busche.de/',
    ],
    [
      'Central Hotel',
      'Central Hotel, Aegidiistraße 1, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://central-ms.de/',
    ],
    [
      'Hotel International am Theater',
      'Hotel International am Theater, Neubrückenstraße 12-14, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://www.hotel-international-am-theater.de/',
    ],
    [
      'Stadthotel Münster',
      'Stadthotel Münster, Aegidiistraße 21, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://stadthotel-muenster.de/',
    ],
    ['H4 Hotel', 'H4 Hotel, Stubengasse 33, 48143 Münster, Germany', 'HOTEL', null, null],
    [
      'Feldmann',
      'Feldmann, An der Clemenskirche 14, 48143 Münster, Germany',
      'HOTEL',
      'Hotel Feldmann, Münster, Juli 2025 (1).jpg',
      'https://feldmann-muenster.de/',
    ],
    [
      "stories by Grimm's",
      "stories by Grimm's, Verspoel 1, 48143 Münster, Germany",
      'HOSTEL',
      null,
      null,
    ],
    [
      'Martinihof',
      'Martinihof, Hörsterstraße 25, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://www.martinihof.de/',
    ],
    [
      'Boardinghouse Münster',
      'Boardinghouse Münster, Sonnenstraße 43, 48143 Münster, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    ['Mauritzhof', 'Mauritzhof, Eisenbahnstraße 15, 48143 Münster, Germany', 'HOTEL', null, null],
    [
      'Hotel Windthorst',
      'Hotel Windthorst, Windthorststraße 19, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://www.hotel-windthorst.de/',
    ],
    [
      'Kaiserhof',
      'Kaiserhof, Bahnhofstraße 14, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://www.kaiserhof-muenster.de/',
    ],
    [
      'Sleep Station',
      'Sleep Station, Wolbecker Straße 1, 48155 Münster, Germany',
      'HOSTEL',
      null,
      'https://sleep-station.de/',
    ],
    [
      'Hotel Atlantic',
      'Hotel Atlantic, Engelstraße 39, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://www.atlantic-hotels.de/hotel-muenster/',
    ],
    [
      'Hotel Conti',
      'Hotel Conti, Berliner Platz 2, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://hotel-conti-muenster.de/',
    ],
    [
      'Trip Inn Münster City',
      'Trip Inn Münster City, Berliner Platz 24, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://tripinn-hotels.com/muenster/',
    ],
    [
      'Ibis',
      'Ibis, Engelstraße 53, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://all.accor.com/hotel/2206/index.en.shtml',
    ],
    [
      'ibis budget',
      'ibis budget, Herwarthstraße 8, 48143 Münster, Germany',
      'HOTEL',
      null,
      'https://all.accor.com/hotel/A220/index.de.shtml',
    ],
    [
      'Nordstern',
      'Nordstern, Hoyastraße 3, 48147 Münster, Germany',
      'HOSTEL',
      null,
      'https://nordstern-hostel.de/',
    ],
    ['Novotel', 'Novotel, Herwarthstraße, 48143 Münster, Germany', 'HOTEL', null, null],
    ['Coerdestraße 36', 'Coerdestraße 36, 48147 Münster, Germany', 'SHORT_TERM_RENTAL', null, null],
    [
      'Agora',
      'Agora, Bismarckallee 5, 48151 Münster, Germany',
      'HOTEL',
      null,
      'https://agora-muenster.de/',
    ],
    [
      'Flowers',
      'Flowers, Wolbecker Straße 16a, 48155 Münster, Germany',
      'HOTEL',
      null,
      'https://flowershotels.de/flowers-hotel-muenster/kontakt-anreise/',
    ],
    ['Marco Polo', 'Marco Polo, Bremer Platz 26, 48155 Münster, Germany', 'HOTEL', null, null],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
  }
});

it.each([
  {
    names: ['Hotel 3 Könige'],
    street: 'Büchel',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.h3k-aachen.de/en/',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Boarding House am Hühnerdieb'],
    street: 'Rommelsgasse',
    houseNumbers: ['2-3'],
    file: null,
    website: 'https://www.hausamhuehnerdieb.de/en/home',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Aquis Grana', 'Aquis Grana City Hotel'],
    street: 'Büchel',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.hotel-aquis-grana.de/en',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['B&B Hotel Aachen-City'],
    street: 'Großkölnstraße',
    houseNumbers: ['57-63'],
    file: null,
    website: 'https://www.hotel-bb.com/de/hotel/aachen-city',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Mercure Hotel Aachen am Dom'],
    street: 'Peterstraße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://all.accor.com/hotel/5326/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Minx City Hotels'],
    street: 'Seilgraben',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.minx-hotels.de/en/',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Motel One', 'Motel One Aachen'],
    street: 'Kapuzinergraben',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/aachen/hotel-aachen/',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Suite’s Aix la Chapelle'],
    street: 'Alexanderstraße',
    houseNumbers: ['35'],
    file: null,
    website: 'https://suites-aachen.de/',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['INNSIDE by Melia', 'INNSiDE Aachen'],
    street: 'Sandkaulstraße',
    houseNumbers: ['20'],
    file: null,
    website: 'https://www.melia.com/en/hotels/germany/aachen/innside-aachen',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Best Western Plus Hotel Regence'],
    street: 'Peterstraße',
    houseNumbers: ['71'],
    file: null,
    website:
      'https://www.bestwestern.com/en-us/book/hotel/aachen/best-western-plus-hotel-regence/95132',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Ibis Budget Aachen City'],
    street: 'Schumacherstraße',
    houseNumbers: ['12'],
    file: '20190628 aachen106.jpg',
    website: 'https://all.accor.com/hotel/8027/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Novotel Aachen City'],
    street: 'Peterstraße',
    houseNumbers: ['66'],
    file: 'Novotel Aachen - Flickr - tm-md.jpg',
    website: 'https://all.accor.com/hotel/3557/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Lousberg'],
    street: 'Saarstraße',
    houseNumbers: ['108'],
    file: null,
    website: 'https://hotel-lousberg.de/',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Das Loft Apartments'],
    street: 'Stiftstraße',
    houseNumbers: ['39-43'],
    file: null,
    website: 'https://www.dasloft.info/en/',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Quellenhof', 'Parkhotel Quellenhof'],
    street: 'Monheimsallee',
    houseNumbers: ['52'],
    file: '2025 Aachen, Quellenhof (01).jpg',
    website: 'https://www.parkhotel-quellenhof.de/',
    requireHouseNumber: true,
    testLocality: '52062 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Cityhotel Kaiser Karl'],
    street: 'Jülicher Straße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://hotel-kaiserkarl.de/kontakt/',
    requireHouseNumber: true,
    testLocality: '52070 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Baccara'],
    street: 'Turmstraße',
    houseNumbers: ['174'],
    file: null,
    website: 'https://www.hotel-baccara.de/en/index.html',
    requireHouseNumber: true,
    testLocality: '52064 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['B&B Hotel Aachen City-Ost'],
    street: 'Jülicher Straße',
    houseNumbers: ['10-12'],
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/aachen-city-ost',
    requireHouseNumber: true,
    testLocality: '52070 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['bensons hotel'],
    street: 'Bahnhofstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.bensons.de/',
    requireHouseNumber: true,
    testLocality: '52064 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel am Marschiertor'],
    street: 'Wallstraße',
    houseNumbers: ['1-7'],
    file: 'Hôtel Marschiertor - Aix-la-Chapelle (DEA2) - 2026-09-28 - 3.jpg',
    website: 'https://hotelammarschiertor.de/en/en-home/',
    requireHouseNumber: true,
    testLocality: '52064 Aachen, Germany',
    country: 'DE',
  },
  {
    names: ['Kaiserhof', 'Hotel Kaiserhof'],
    street: 'Karl-Friedrich-Straße',
    houseNumbers: ['12'],
    file: null,
    website: 'https://hotelkaiserhof-ka.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Trip Inn Hotel Blankenburg', 'Hotel Blankenburg'],
    street: 'Kriegsstraße',
    houseNumbers: ['90'],
    file: 'Karlsruhe-Kriegsstr-02-2006-gje (crop Kriegsstraße 90).jpg',
    website: 'https://hotelblankenburg-karlsruhe.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel am Markt'],
    street: 'Kaiserstraße',
    houseNumbers: ['76'],
    file: 'Karlsruhe, das Hotel "am Markt".JPG',
    website: 'https://www.hotelammarkt.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Motel One Karlsruhe'],
    street: 'Kriegsstraße',
    houseNumbers: ['23-25'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/karlsruhe/hotel-karlsruhe/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Novotel Karlsruhe City'],
    street: 'Festplatz',
    houseNumbers: ['2'],
    file: null,
    website: 'https://all.accor.com/hotel/5400/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '76137 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Pension Stadtmitte Garni'],
    street: 'Zähringerstraße',
    houseNumbers: ['72'],
    file: null,
    website: 'https://pensionstadtmitte.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Seeger Living Classic East'],
    street: 'Kriegsstraße',
    houseNumbers: ['5'],
    file: null,
    website: 'https://seeger-living.de/en/classic-east-english',
    requireHouseNumber: true,
    testLocality: '76137 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Erbprinzenhof'],
    street: 'Erbprinzenstraße',
    houseNumbers: ['26'],
    file: null,
    website: 'https://www.hotel-erbprinzenhof.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['The Q Quadro Hotel', 'The Q - Quadro City Hotel'],
    street: 'Rüppurrer Straße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://plazahotels.de/en/hotels/hotel-karlsruhe-city',
    requireHouseNumber: true,
    testLocality: '76137 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['133 Boutique Hotel Karlsruhe'],
    street: 'Karlstraße',
    houseNumbers: ['34'],
    file: null,
    website: 'https://www.133hotel.com/buchung.html',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Gästehaus Kaiserpassage'],
    street: 'Kaiserpassage',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.gaestehaus-kaiserpassage.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Seeger Living'],
    street: 'Karlstraße',
    houseNumbers: ['42-44'],
    file: null,
    website: 'https://seeger-living.de/comfort-downtown',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Leonardo Hotel Karlsruhe'],
    street: 'Ettlinger Straße',
    houseNumbers: ['23'],
    file: null,
    website: 'https://www.leonardo-hotels.com/karlsruhe/leonardo-hotel-karlsruhe',
    requireHouseNumber: true,
    testLocality: '76137 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Barbarossa'],
    street: 'Luisenstraße',
    houseNumbers: ['36-38'],
    file: null,
    website: 'https://www.hotel-barbarossa-karlsruhe.de/index_en.html',
    requireHouseNumber: true,
    testLocality: '76137 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Cinema City Hotel Karlsruhe'],
    street: 'Kaiserstraße',
    houseNumbers: ['152-154'],
    file: null,
    website: 'https://cinema-city-hotel.de/en/cinema-city-hotel-karlsruhe-english/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Astoria'],
    street: 'Mathystraße',
    houseNumbers: ['22'],
    file: null,
    website: 'https://www.hotelastoria-karlsruhe.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Berliner Hof'],
    street: 'Douglasstraße',
    houseNumbers: ['7'],
    file: null,
    website: 'https://en.hotel-berliner-hof.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Space Hotel'],
    street: 'Kaiserstraße',
    houseNumbers: ['170'],
    file: null,
    website: 'https://spacehotel-karlsruhe.de/',
    requireHouseNumber: true,
    testLocality: '76133 Karlsruhe, Germany',
    country: 'DE',
  },
  {
    names: ['Arthotel ANA Eden'],
    street: 'Bahnhofstraße',
    houseNumbers: ['15-19'],
    file: null,
    website:
      'https://www.wyndhamhotels.com/trademark/karlsruhe-germany/arthotel-ana-eden-karlsruhe-trademark-collection',
    requireHouseNumber: true,
    testLocality: '76137 Karlsruhe, Germany',
    country: 'DE',
  },
])('matches audited Aachen or Karlsruhe accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Aachen|Karlsruhe/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const formattedAddress of [
        `${name}, ${entry.street} ${number}, ${locality}`,
        `${name}, ${entry.street}, ${number}, ${locality}`,
      ]) {
        const stay = { ...hotel, name, accommodationType: type, formattedAddress };
        expect(curatedExteriorFile(stay, 'DE')).toBe(entry.file);
        expect(curatedStayWebsite(stay, 'DE')).toBe(entry.website);
        expect(curatedExteriorFile(stay, 'SE')).toBeNull();
        expect(curatedStayWebsite(stay, 'SE')).toBeNull();
        for (const otherType of [type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL', 'SHORT_TERM_RENTAL']) {
          expect(curatedExteriorFile({ ...stay, accommodationType: otherType }, 'DE')).toBeNull();
          expect(curatedStayWebsite({ ...stay, accommodationType: otherType }, 'DE')).toBeNull();
        }
        for (const bad of [
          `${entry.street} 999, ${locality}`,
          `${entry.street}, 999, ${locality}`,
          `${entry.street} ${number}, ${wrongLocality}`,
          `Unrelated Street ${number}, ${locality}`,
          `${entry.street}, ${locality}`,
        ]) {
          expect(curatedExteriorFile({ ...stay, formattedAddress: bad }, 'DE')).toBeNull();
          expect(curatedStayWebsite({ ...stay, formattedAddress: bad }, 'DE')).toBeNull();
        }
      }
    }
  }
});

it('matches the 48 observed Aachen and Karlsruhe records without borrowing another property photo or website', () => {
  for (const [name, formattedAddress, accommodationType, expectedFile, expectedWebsite] of [
    [
      'Hotel 3 Könige',
      'Hotel 3 Könige, Büchel 5, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.h3k-aachen.de/en/',
    ],
    [
      'Boarding House am Hühnerdieb',
      'Boarding House am Hühnerdieb, Rommelsgasse 2-3, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.hausamhuehnerdieb.de/en/home',
    ],
    [
      'Aquis Grana',
      'Aquis Grana, Büchel 32, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.hotel-aquis-grana.de/en',
    ],
    [
      'B&B Hotel Aachen-City',
      'B&B Hotel Aachen-City, Großkölnstraße 57-63, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.hotel-bb.com/de/hotel/aachen-city',
    ],
    [
      'Mercure Hotel Aachen am Dom',
      'Mercure Hotel Aachen am Dom, Peterstraße 1, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://all.accor.com/hotel/5326/index.en.shtml',
    ],
    [
      'Minx City Hotels',
      'Minx City Hotels, Seilgraben 2, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.minx-hotels.de/en/',
    ],
    [
      'Motel One',
      'Motel One, Kapuzinergraben 10, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.motel-one.com/en/hotels/aachen/hotel-aachen/',
    ],
    [
      'Suite’s Aix la Chapelle',
      'Suite’s Aix la Chapelle, Alexanderstraße 35, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://suites-aachen.de/',
    ],
    [
      'INNSIDE by Melia',
      'INNSIDE by Melia, Sandkaulstraße 20, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.melia.com/en/hotels/germany/aachen/innside-aachen',
    ],
    [
      'Best Western Plus Hotel Regence',
      'Best Western Plus Hotel Regence, Peterstraße 71, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.bestwestern.com/en-us/book/hotel/aachen/best-western-plus-hotel-regence/95132',
    ],
    [
      'Ibis Budget Aachen City',
      'Ibis Budget Aachen City, Schumacherstraße 12, 52062 Aachen, Germany',
      'HOTEL',
      '20190628 aachen106.jpg',
      'https://all.accor.com/hotel/8027/index.en.shtml',
    ],
    [
      'Novotel Aachen City',
      'Novotel Aachen City, Peterstraße 66, 52062 Aachen, Germany',
      'HOTEL',
      'Novotel Aachen - Flickr - tm-md.jpg',
      'https://all.accor.com/hotel/3557/index.en.shtml',
    ],
    [
      'City Apartments Regence',
      'City Apartments Regence, Alexanderstraße 89,93, 52062 Aachen, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Hotel Lousberg',
      'Hotel Lousberg, Saarstraße 108, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://hotel-lousberg.de/',
    ],
    [
      'Das Loft Apartments',
      'Das Loft Apartments, Stiftstraße 39-43, 52062 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.dasloft.info/en/',
    ],
    [
      'Quellenhof',
      'Quellenhof, Monheimsallee 52, 52062 Aachen, Germany',
      'HOTEL',
      '2025 Aachen, Quellenhof (01).jpg',
      'https://www.parkhotel-quellenhof.de/',
    ],
    [
      'Klenkes Appartements',
      'Klenkes Appartements, Heinrichsallee 46, 52062 Aachen, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Cityhotel Kaiser Karl',
      'Cityhotel Kaiser Karl, Jülicher Straße 1, 52070 Aachen, Germany',
      'HOTEL',
      null,
      'https://hotel-kaiserkarl.de/kontakt/',
    ],
    ['Hotel Marx', 'Hotel Marx, Hubertusstraße 33, 52064 Aachen, Germany', 'HOTEL', null, null],
    [
      'Baccara',
      'Baccara, Turmstraße 174, 52064 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.hotel-baccara.de/en/index.html',
    ],
    [
      'B&B Hotel Aachen City-Ost',
      'B&B Hotel Aachen City-Ost, Jülicher Straße 10-12, 52070 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.hotel-bb.com/en/hotel/aachen-city-ost',
    ],
    [
      'bensons hotel',
      'bensons hotel, Bahnhofstraße 3, 52064 Aachen, Germany',
      'HOTEL',
      null,
      'https://www.bensons.de/',
    ],
    [
      'Gästehaus am Salvatorberg',
      'Gästehaus am Salvatorberg, Salvatorberg 1, 52070 Aachen, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Hotel am Marschiertor',
      'Hotel am Marschiertor, Wallstraße 1-7, 52064 Aachen, Germany',
      'HOTEL',
      'Hôtel Marschiertor - Aix-la-Chapelle (DEA2) - 2026-09-28 - 3.jpg',
      'https://hotelammarschiertor.de/en/en-home/',
    ],
    [
      'Kaiserhof',
      'Kaiserhof, Karl-Friedrich-Straße 12, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://hotelkaiserhof-ka.de/',
    ],
    [
      'Trip Inn Hotel Blankenburg',
      'Trip Inn Hotel Blankenburg, Kriegsstraße 90, 76133 Karlsruhe, Germany',
      'HOTEL',
      'Karlsruhe-Kriegsstr-02-2006-gje (crop Kriegsstraße 90).jpg',
      'https://hotelblankenburg-karlsruhe.de/',
    ],
    [
      'Hotel am Markt',
      'Hotel am Markt, Kaiserstraße 76, 76133 Karlsruhe, Germany',
      'HOTEL',
      'Karlsruhe, das Hotel "am Markt".JPG',
      'https://www.hotelammarkt.de/',
    ],
    [
      'Motel One Karlsruhe',
      'Motel One Karlsruhe, Kriegsstraße 23-25, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://www.motel-one.com/en/hotels/karlsruhe/hotel-karlsruhe/',
    ],
    [
      'Novotel Karlsruhe City',
      'Novotel Karlsruhe City, Festplatz 2, 76137 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://all.accor.com/hotel/5400/index.en.shtml',
    ],
    [
      'Pension Stadtmitte Garni',
      'Pension Stadtmitte Garni, Zähringerstraße 72, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://pensionstadtmitte.de/',
    ],
    [
      'Seeger Living Classic East',
      'Seeger Living Classic East, Kriegsstraße 5, 76137 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://seeger-living.de/en/classic-east-english',
    ],
    [
      'Hotel Erbprinzenhof',
      'Hotel Erbprinzenhof, Erbprinzenstraße 26, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://www.hotel-erbprinzenhof.de/',
    ],
    [
      'The Q Quadro Hotel',
      'The Q Quadro Hotel, Rüppurrer Straße 2, 76137 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://plazahotels.de/en/hotels/hotel-karlsruhe-city',
    ],
    ['ALFA Hotel', 'ALFA Hotel, Blumenstraße, 76133 Karlsruhe, Germany', 'HOTEL', null, null],
    [
      '133 Boutique Hotel Karlsruhe',
      '133 Boutique Hotel Karlsruhe, Karlstraße 34, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://www.133hotel.com/buchung.html',
    ],
    [
      'Gästehaus Kaiserpassage',
      'Gästehaus Kaiserpassage, Kaiserpassage 10, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://www.gaestehaus-kaiserpassage.de/',
    ],
    [
      'Seeger Living',
      'Seeger Living, Karlstraße 42-44, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://seeger-living.de/comfort-downtown',
    ],
    ['Zi', 'Zi, Karlstraße 46b, 76133 Karlsruhe, Germany', 'HOTEL', null, null],
    [
      'Hotel am Karlstor',
      'Hotel am Karlstor, Karlstraße 46b, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Pension Central',
      'Pension Central, Sophienstraße 6, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Leonardo Hotel Karlsruhe',
      'Leonardo Hotel Karlsruhe, Ettlinger Straße 23, 76137 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://www.leonardo-hotels.com/karlsruhe/leonardo-hotel-karlsruhe',
    ],
    [
      'Hotel Barbarossa',
      'Hotel Barbarossa, Luisenstraße 36-38, 76137 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://www.hotel-barbarossa-karlsruhe.de/index_en.html',
    ],
    [
      'Cinema City Hotel Karlsruhe',
      'Cinema City Hotel Karlsruhe, Kaiserstraße 152-154, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://cinema-city-hotel.de/en/cinema-city-hotel-karlsruhe-english/',
    ],
    [
      'Hotel Astoria',
      'Hotel Astoria, Mathystraße 22, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://www.hotelastoria-karlsruhe.de/',
    ],
    [
      'Hotel Berliner Hof',
      'Hotel Berliner Hof, Douglasstraße 7, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://en.hotel-berliner-hof.de/',
    ],
    [
      'Space Hotel',
      'Space Hotel, Kaiserstraße 170, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://spacehotel-karlsruhe.de/',
    ],
    [
      'Allvitalis Traumhotel',
      'Allvitalis Traumhotel, Stephanienstraße 38,40, 76133 Karlsruhe, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Arthotel ANA Eden',
      'Arthotel ANA Eden, Bahnhofstraße 15-19, 76137 Karlsruhe, Germany',
      'HOTEL',
      null,
      'https://www.wyndhamhotels.com/trademark/karlsruhe-germany/arthotel-ana-eden-karlsruhe-trademark-collection',
    ],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
  }
});

it.each([
  {
    names: ['Coffee Fellows Hotel'],
    street: 'Schwarze-Brüder-Straße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.coffee-fellows-hotels.com/en/hotel/dortmund',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Jugendgästehaus Adolph Kolping'],
    street: 'Silberstraße',
    houseNumbers: ['24-26'],
    file: null,
    website: 'https://www.jugendherberge.de/jugendherbergen/dortmund/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Mercure Hotel Dortmund Centrum'],
    street: 'Olpe',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.mercure-dortmund-centrum.de/en/location/',
    requireHouseNumber: true,
    testLocality: '44135 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Carlton'],
    street: 'Lütge Brückstraße',
    houseNumbers: ['5-7'],
    file: null,
    website: 'https://www.ffe-hotels.com/impressum-carlton.html',
    requireHouseNumber: true,
    testLocality: '44135 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['NP Hotel Königshof'],
    street: 'Königswall',
    houseNumbers: ['4-6'],
    file: 'Hotel Königshof.jpg',
    website: 'https://www.koenigshof-dortmund.com/',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['A&O Hostel'],
    street: 'Königswall',
    houseNumbers: ['2'],
    file: 'AO Dortmund Fassade2.jpg',
    website: 'https://www.aohostels.com/de/dortmund/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['prizeotel Dortmund-City'],
    street: 'Hövelstraße',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.radissonhotels.com/en-us/hotels/prize-by-radisson-dortmund-city',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['IntercityHotel Dortmund'],
    street: 'Katharinenstraße',
    houseNumbers: ['9'],
    file: null,
    website: 'https://hrewards.com/en/intercityhotel-dortmund',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['NH Dortmund'],
    street: 'Königswall',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-dortmund',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Leonardo Hotel Dortmund'],
    street: 'Burgwall',
    houseNumbers: ['11-13'],
    file: null,
    website: 'https://www.leonardo-hotels.com/dortmund/leonardo-hotel-dortmund',
    requireHouseNumber: true,
    testLocality: '44135 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['B&B Hotel Dortmund-City'],
    street: 'Burgwall',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/dortmund-city',
    requireHouseNumber: true,
    testLocality: '44135 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Esplanade'],
    street: 'Burgwall',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.esplanade-dortmund.de/en/kontakt',
    requireHouseNumber: true,
    testLocality: '44135 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['The Grey Hotel'],
    street: 'Schmiedingstraße',
    houseNumbers: ['11-13'],
    file: null,
    website: 'https://thegrey-hotel.de/',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Livinn'],
    street: 'Königswall',
    houseNumbers: ['24'],
    file: null,
    website: 'https://www.livinndortmund.com/',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Neuhaus'],
    street: 'Agnes-Neuhaus-Straße',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.dasneuhaus.de/en/location-hotel-dortmund.html',
    requireHouseNumber: true,
    testLocality: '44135 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Unique Novum'],
    street: 'Hoher Wall',
    houseNumbers: ['38'],
    file: 'Unique Hotel Dortmund (2).jpg',
    website: 'https://www.novum-hotels.com/en/hotel-unique-dortmund',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Moxy'],
    street: 'Annelise-Kretschmer-Straße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.marriott.com/de/hotels/dtmod-moxy-dortmund-city/overview/',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Fürst Garden'],
    street: 'Beurhausstraße',
    houseNumbers: ['57'],
    file: null,
    website: 'https://www.hotelfuerstgarden.de/',
    requireHouseNumber: true,
    testLocality: '44137 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['Drei Kronen'],
    street: 'Münsterstraße',
    houseNumbers: ['70'],
    file: null,
    website: 'https://www.drei-kronen-do.de/',
    requireHouseNumber: true,
    testLocality: '44145 Dortmund, Germany',
    country: 'DE',
  },
  {
    names: ['NH Hotel'],
    street: 'Am Porscheplatz',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-essen',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Ambassador'],
    street: 'Viehofer Straße',
    houseNumbers: ['22'],
    file: null,
    website: 'https://www.novum-hotels.com/en/hotel-ambassador-essen',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Ramada by Wyndham Essen'],
    street: 'Schützenbahn',
    houseNumbers: ['58'],
    file: null,
    website: 'https://ramadaessen.com/en/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Ruhrtropolis Hostel'],
    street: 'Kastanienallee',
    houseNumbers: ['16'],
    file: null,
    website: 'https://ruhrtropolis-hostel.com/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Motel One'],
    street: 'Kennedyplatz',
    houseNumbers: ['3'],
    file: 'Motel One in Essen.jpg',
    website: 'https://www.motel-one.com/en/hotels/essen/hotel-essen/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Moxy'],
    street: 'Gildehofstraße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/dusox-moxy-essen-city/overview/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['WG-Hotel im Unperfekthaus'],
    street: 'Friedrich-Ebert-Straße',
    houseNumbers: ['18'],
    file: null,
    website: 'https://www.wg-hotel.de/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Essener Hof'],
    street: 'Am Handelshof',
    houseNumbers: ['5'],
    file: 'Hotel Essener Hof, Essen Stadtkern.jpg',
    website: 'https://www.essener-hof.com/en/hotel',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['B&B'],
    street: 'Hollestraße',
    houseNumbers: ['50'],
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/essen-hbf',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Handelshof'],
    street: 'Am Handelshof',
    houseNumbers: ['2'],
    file: 'Essen-Hotel Handelshof-4091352.jpg',
    website: 'https://www.ihg.com/garner-hotels/hotels/us/en/essen/esshb/hoteldetail',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Premier Inn Essen City Centre'],
    street: 'Am Hauptbahnhof',
    houseNumbers: ['3'],
    file: null,
    website:
      'https://www.premierinn.com/gb/en/hotels/germany/north-rhine-westphalia/essen/essen-city-centre.html',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Nordstern'],
    street: 'Stoppenberger Straße',
    houseNumbers: ['20'],
    file: null,
    website: 'https://www.stadt-hostel-nordstern.de/kontakt-und-buchung/',
    requireHouseNumber: true,
    testLocality: '45141 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Boutique Essen City'],
    street: 'Hoffnungstraße',
    houseNumbers: ['19'],
    file: null,
    website: 'https://tripinn-hotels.com/essen-boutique/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Spark by Hilton Essen City Center'],
    street: 'Hachestraße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/dussepe-spark-essen-city-centre/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['FOUR Essen City Centre'],
    street: 'Frohnhauser Straße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/dusep-four-essen-city-centre/overview/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Stay Hotel'],
    street: 'Hindenburgstraße',
    houseNumbers: ['8'],
    file: null,
    website: 'https://stay-in-essen.de/kontakt/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
  {
    names: ['Center Hotel Essen'],
    street: 'Hachestraße',
    houseNumbers: ['30'],
    file: null,
    website: 'https://www.center-hotel-essen.de/',
    requireHouseNumber: true,
    testLocality: '45127 Essen, Germany',
    country: 'DE',
  },
])('matches audited Dortmund or Essen accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Dortmund|Essen/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const formattedAddress of [
        `${name}, ${entry.street} ${number}, ${locality}`,
        `${name}, ${entry.street}, ${number}, ${locality}`,
      ]) {
        const stay = { ...hotel, name, accommodationType: type, formattedAddress };
        expect(curatedExteriorFile(stay, 'DE')).toBe(entry.file);
        expect(curatedStayWebsite(stay, 'DE')).toBe(entry.website);
        expect(curatedExteriorFile(stay, 'SE')).toBeNull();
        expect(curatedStayWebsite(stay, 'SE')).toBeNull();
        for (const otherType of [type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL', 'SHORT_TERM_RENTAL']) {
          expect(curatedExteriorFile({ ...stay, accommodationType: otherType }, 'DE')).toBeNull();
          expect(curatedStayWebsite({ ...stay, accommodationType: otherType }, 'DE')).toBeNull();
        }
        for (const bad of [
          `${entry.street} 999, ${locality}`,
          `${entry.street}, 999, ${locality}`,
          `${entry.street} ${number}, ${wrongLocality}`,
          `Unrelated Street ${number}, ${locality}`,
          `${entry.street}, ${locality}`,
        ]) {
          expect(curatedExteriorFile({ ...stay, formattedAddress: bad }, 'DE')).toBeNull();
          expect(curatedStayWebsite({ ...stay, formattedAddress: bad }, 'DE')).toBeNull();
        }
      }
    }
  }
});

it('matches the 48 observed Dortmund and Essen records without borrowing another property photo or website', () => {
  for (const [name, formattedAddress, accommodationType, expectedFile, expectedWebsite] of [
    [
      'Coffee Fellows Hotel',
      'Coffee Fellows Hotel, Schwarze-Brüder-Straße 1, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.coffee-fellows-hotels.com/en/hotel/dortmund',
    ],
    [
      'Mercure Hotel Dortmund City',
      'Mercure Hotel Dortmund City, Kampstraße 35-37, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Jugendgästehaus Adolph Kolping',
      'Jugendgästehaus Adolph Kolping, Silberstraße 24-26, 44137 Dortmund, Germany',
      'HOSTEL',
      null,
      'https://www.jugendherberge.de/jugendherbergen/dortmund/',
    ],
    [
      'Mercure Hotel Dortmund Centrum',
      'Mercure Hotel Dortmund Centrum, Olpe 2, 44135 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.mercure-dortmund-centrum.de/en/location/',
    ],
    [
      'Hotel Carlton',
      'Hotel Carlton, Lütge Brückstraße 5-7, 44135 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.ffe-hotels.com/impressum-carlton.html',
    ],
    [
      'City Pension',
      'City Pension, Stiftstraße 5, 44135 Dortmund, Germany',
      'GUEST_HOUSE',
      null,
      null,
    ],
    [
      'NP Hotel Königshof',
      'NP Hotel Königshof, Königswall 4-6, 44137 Dortmund, Germany',
      'HOTEL',
      'Hotel Königshof.jpg',
      'https://www.koenigshof-dortmund.com/',
    ],
    [
      'A&O Hostel',
      'A&O Hostel, Königswall 2, 44137 Dortmund, Germany',
      'HOSTEL',
      'AO Dortmund Fassade2.jpg',
      'https://www.aohostels.com/de/dortmund/',
    ],
    [
      'prizeotel Dortmund-City',
      'prizeotel Dortmund-City, Hövelstraße 8, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.radissonhotels.com/en-us/hotels/prize-by-radisson-dortmund-city',
    ],
    [
      'IntercityHotel Dortmund',
      'IntercityHotel Dortmund, Katharinenstraße 9, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      'https://hrewards.com/en/intercityhotel-dortmund',
    ],
    [
      'NH Dortmund',
      'NH Dortmund, Königswall 1, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.nh-hotels.com/en/hotel/nh-dortmund',
    ],
    [
      'Leonardo Hotel Dortmund',
      'Leonardo Hotel Dortmund, Burgwall 11-13, 44135 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.leonardo-hotels.com/dortmund/leonardo-hotel-dortmund',
    ],
    [
      'B&B Hotel Dortmund-City',
      'B&B Hotel Dortmund-City, Burgwall 5, 44135 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.hotel-bb.com/en/hotel/dortmund-city',
    ],
    [
      'Esplanade',
      'Esplanade, Burgwall 3, 44135 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.esplanade-dortmund.de/en/kontakt',
    ],
    [
      'The Grey Hotel',
      'The Grey Hotel, Schmiedingstraße 11-13, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      'https://thegrey-hotel.de/',
    ],
    [
      'Livinn',
      'Livinn, Königswall 24, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.livinndortmund.com/',
    ],
    [
      'Boutique 102 Dortmund City',
      'Boutique 102 Dortmund City, Kampstraße 102, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Cityhotel Dortmund',
      'Cityhotel Dortmund, Grafenhof 6, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Hotel Neuhaus',
      'Hotel Neuhaus, Agnes-Neuhaus-Straße 5, 44135 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.dasneuhaus.de/en/location-hotel-dortmund.html',
    ],
    ['Annis', 'Annis, Zimmerstraße 6, 44145 Dortmund, Germany', 'HOTEL', null, null],
    [
      'Hotel Unique Novum',
      'Hotel Unique Novum, Hoher Wall 38, 44137 Dortmund, Germany',
      'HOTEL',
      'Unique Hotel Dortmund (2).jpg',
      'https://www.novum-hotels.com/en/hotel-unique-dortmund',
    ],
    [
      'Moxy',
      'Moxy, Annelise-Kretschmer-Straße 1, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.marriott.com/de/hotels/dtmod-moxy-dortmund-city/overview/',
    ],
    [
      'Hotel Fürst Garden',
      'Hotel Fürst Garden, Beurhausstraße 57, 44137 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.hotelfuerstgarden.de/',
    ],
    [
      'Drei Kronen',
      'Drei Kronen, Münsterstraße 70, 44145 Dortmund, Germany',
      'HOTEL',
      null,
      'https://www.drei-kronen-do.de/',
    ],
    [
      'NH Hotel',
      'NH Hotel, Am Porscheplatz 9, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.nh-hotels.com/en/hotel/nh-essen',
    ],
    [
      'Ambassador',
      'Ambassador, Viehofer Straße 22, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.novum-hotels.com/en/hotel-ambassador-essen',
    ],
    [
      'Ramada by Wyndham Essen',
      'Ramada by Wyndham Essen, Schützenbahn 58, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://ramadaessen.com/en/',
    ],
    [
      'Ruhrtropolis Hostel',
      'Ruhrtropolis Hostel, Kastanienallee 16, 45127 Essen, Germany',
      'HOSTEL',
      null,
      'https://ruhrtropolis-hostel.com/',
    ],
    [
      'Motel One',
      'Motel One, Kennedyplatz 3, 45127 Essen, Germany',
      'HOTEL',
      'Motel One in Essen.jpg',
      'https://www.motel-one.com/en/hotels/essen/hotel-essen/',
    ],
    [
      'City Hotel Essen',
      'City Hotel Essen, Viehofer Platz 5, 45127 Essen, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Moxy',
      'Moxy, Gildehofstraße 10, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.marriott.com/en-us/hotels/dusox-moxy-essen-city/overview/',
    ],
    [
      'Residence Inn',
      'Residence Inn, Gildehofstraße 10, 45127 Essen, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    [
      'WG-Hotel im Unperfekthaus',
      'WG-Hotel im Unperfekthaus, Friedrich-Ebert-Straße 18, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.wg-hotel.de/',
    ],
    [
      'Unperfekthotel',
      'Unperfekthotel, Friedrich-Ebert-Straße 24 - 26, 45127 Essen, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Essener Hof',
      'Essener Hof, Am Handelshof 5, 45127 Essen, Germany',
      'HOTEL',
      'Hotel Essener Hof, Essen Stadtkern.jpg',
      'https://www.essener-hof.com/en/hotel',
    ],
    ['Lindenhof', 'Lindenhof, Logenstraße 18, 45127 Essen, Germany', 'HOTEL', null, null],
    ['Moyo - Essen', 'Moyo - Essen, Lindenallee 4, 45127 Essen, Germany', 'HOTEL', null, null],
    [
      'B&B',
      'B&B, Hollestraße 50, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.hotel-bb.com/en/hotel/essen-hbf',
    ],
    [
      'Hotel Handelshof',
      'Hotel Handelshof, Am Handelshof 2, 45127 Essen, Germany',
      'HOTEL',
      'Essen-Hotel Handelshof-4091352.jpg',
      'https://www.ihg.com/garner-hotels/hotels/us/en/essen/esshb/hoteldetail',
    ],
    [
      'Premier Inn Essen City Centre',
      'Premier Inn Essen City Centre, Am Hauptbahnhof 3, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.premierinn.com/gb/en/hotels/germany/north-rhine-westphalia/essen/essen-city-centre.html',
    ],
    [
      'Nordstern',
      'Nordstern, Stoppenberger Straße 20, 45141 Essen, Germany',
      'HOTEL',
      null,
      'https://www.stadt-hostel-nordstern.de/kontakt-und-buchung/',
    ],
    [
      'Hotel Boutique Essen City',
      'Hotel Boutique Essen City, Hoffnungstraße 19, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://tripinn-hotels.com/essen-boutique/',
    ],
    [
      'Spark by Hilton Essen City Center',
      'Spark by Hilton Essen City Center, Hachestraße 10, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.hilton.com/en/hotels/dussepe-spark-essen-city-centre/',
    ],
    [
      'FOUR Essen City Centre',
      'FOUR Essen City Centre, Frohnhauser Straße 6, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.marriott.com/en-us/hotels/dusep-four-essen-city-centre/overview/',
    ],
    [
      'Stay Hotel',
      'Stay Hotel, Hindenburgstraße 8, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://stay-in-essen.de/kontakt/',
    ],
    [
      'Center Hotel Essen',
      'Center Hotel Essen, Hachestraße 30, 45127 Essen, Germany',
      'HOTEL',
      null,
      'https://www.center-hotel-essen.de/',
    ],
    [
      'Art Hotel Körschen',
      'Art Hotel Körschen, Hindenburgstraße 6, 45127 Essen, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Gästearpartment Dahl',
      'Gästearpartment Dahl, Steeler Straße 126, 45139 Essen, Germany',
      'HOTEL',
      null,
      null,
    ],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
  }
});

it.each([
  {
    names: ['Town Hotel'],
    street: 'Spiegelgasse',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.townhotel.de/english/contact/',
    requireHouseNumber: true,
    testLocality: '65183 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Jägerhof'],
    street: 'Bahnhofstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://jaegerhof-wiesbaden.de/kontakt.html',
    requireHouseNumber: true,
    testLocality: '65185 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Radisson Blu Schwarzer Bock'],
    street: 'Kranzplatz',
    houseNumbers: ['12'],
    file: 'Schwarzer Bock Wiesbaden 2024-10-05 03.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-blu-wiesbaden-schwarzer-bock',
    requireHouseNumber: true,
    testLocality: '65183 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Mercure Wiesbaden City'],
    street: 'Bahnhofstraße',
    houseNumbers: ['10-12'],
    file: 'Mercure Hotel Wiesbaden City.jpg',
    website: 'https://all.accor.com/hotel/9753/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '65185 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Select Hotel Wiesbaden City'],
    street: 'Georg-August-Zinn-Straße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.novum-hotels.com/garner-hotel-wiesbaden-city',
    requireHouseNumber: true,
    testLocality: '65183 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['City Hotel'],
    street: 'Wellritzstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://cityhotelwiesbaden.de/kontakt/',
    requireHouseNumber: true,
    testLocality: '65183 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Hansa'],
    street: 'Bahnhofstraße',
    houseNumbers: ['23'],
    file: 'BD-Hansa Hotel-20140309-IMG 9619.jpg',
    website: 'https://www.staraparthansa.de/en/about-the-hansa-hotel/',
    requireHouseNumber: true,
    testLocality: '65185 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Adina Apartement Hotel Wiesbaden'],
    street: 'Taunusstraße',
    houseNumbers: ['1a'],
    file: null,
    website: 'https://adinahotels.com/en/apartments/wiesbaden/',
    requireHouseNumber: true,
    testLocality: '65183 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Oranien'],
    street: 'Platter Straße',
    houseNumbers: ['2'],
    file: 'Platter Straße 2-Hotel Oranien 02.JPG',
    website: 'https://www.hotel-oranien.de/en/location/',
    requireHouseNumber: true,
    testLocality: '65193 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Ring Hotel'],
    street: 'Bleichstraße',
    houseNumbers: ['29'],
    file: null,
    website: 'https://ring-hotel.de/kontakt/',
    requireHouseNumber: true,
    testLocality: '65183 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Alexander'],
    street: 'Rheinstraße',
    houseNumbers: ['72'],
    file: null,
    website: 'https://www.hotel-alexander.de/contact-us.html',
    requireHouseNumber: true,
    testLocality: '65185 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Klemm'],
    street: 'Kapellenstraße',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.hotel-klemm.de/en/contact',
    requireHouseNumber: true,
    testLocality: '65193 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Das kleine Hotel'],
    street: 'Feldstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.smallhotel-wiesbaden.de/kontakt.php',
    requireHouseNumber: true,
    testLocality: '65183 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Dorint Pallas Wiesbaden'],
    street: 'Auguste-Viktoria-Straße',
    houseNumbers: ['15'],
    file: 'Wiesbaden Auguste-Viktoria-Straße 15 Dorinthotel.jpg',
    website: 'https://hotel-wiesbaden.dorint.com/en/how-to-get-here-contact-details',
    requireHouseNumber: true,
    testLocality: '65185 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel am Landeshaus'],
    street: 'Moritzstraße',
    houseNumbers: ['51'],
    file: null,
    website: 'https://www.hotel-am-landeshaus.de/ihr-weg-zu-uns/',
    requireHouseNumber: true,
    testLocality: '65189 Wiesbaden, Germany',
    country: 'DE',
  },
  {
    names: ['Hof Ehrenfels'],
    street: 'Grebenstraße',
    houseNumbers: ['5-7'],
    file: null,
    website: 'https://www.hof-ehrenfels.de/en/',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Havana'],
    street: 'Rheinstraße',
    houseNumbers: ['49'],
    file: 'Hotel Havana nach Weihnachten.jpg',
    website: 'https://hotel-havana.eu/anfahrt/',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Erbacher Hof'],
    street: 'Grebenstraße',
    houseNumbers: ['24-26'],
    file: 'Erbacher Hof Mainz 3.jpg',
    website: 'https://bistummainz.de/haus/erbacher-hof/gaestehaus/die-zimmer/index.html',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Hilton Mainz'],
    street: 'Rheinstraße',
    houseNumbers: ['68'],
    file: 'Mainz - Hilton - 2018-05-06 17-04-31.jpg',
    website: 'https://www.hilton.com/en/hotels/qmzhitw-hilton-mainz/',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Brunfels Hotel - The Unbound Collection by Hyatt'],
    street: 'Münsterstraße',
    houseNumbers: ['11'],
    file: null,
    website: 'https://www.hyatt.com/unbound-collection/en-US/fraum-brunfels-hotel',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Hyatt Regency Mainz'],
    street: 'Templerstraße',
    houseNumbers: ['6'],
    file: 'Mainz. das „Fort Malakoff“ und das Hyatt Regency Hotel.jpg',
    website: 'https://www.hyatt.com/hyatt-regency/en-US/mainz-hyatt-regency-mainz/hotel-info',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['ibis Hotel Mainz City'],
    street: 'Holzhofstraße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://all.accor.com/hotel/1084/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['GuestHouse Mainz'],
    street: 'Kaiserstraße',
    houseNumbers: ['20'],
    file: null,
    website: 'https://www.guesthouse-mz.de/en/contact.html',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Leonardo Hotel Mainz'],
    street: 'Augustusstraße',
    houseNumbers: ['6'],
    file: 'Mainz, Augustusstraße, Leonardo-Hotel, Hofseite zum Kästrich.jpg',
    website: 'https://www.leonardo-hotels.com/mainz/leonardo-hotel-mainz',
    requireHouseNumber: true,
    testLocality: '55131 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Schottenhof'],
    street: 'Schottstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotelschottenhof.de/en',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Mercure Hotel Mainz City Center'],
    street: 'Kaiserstraße',
    houseNumbers: ['7'],
    file: null,
    website: 'https://all.accor.com/hotel/B829/index.en.shtml',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Königshof'],
    street: 'Schottstraße',
    houseNumbers: ['1'],
    file: 'HotelKönigshof-Mainz-01.jpg',
    website: 'https://www.hotel-koenigshof-mainz.de/en/approach/',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Hotel Hammer'],
    street: 'Bahnhofplatz',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotel-hammer.com/contact',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['AC Hotel Mainz'],
    street: 'Bahnhofplatz',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.marriott.com/de/hotels/framz-ac-hotel-mainz/overview/',
    requireHouseNumber: true,
    testLocality: '55116 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['IntercityHotel Mainz'],
    street: 'Binger Straße',
    houseNumbers: ['21'],
    file: null,
    website: 'https://hrewards.com/en/intercityhotel-mainz',
    requireHouseNumber: true,
    testLocality: '55131 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Römerwallhotel'],
    street: 'Römerwall',
    houseNumbers: ['51-55'],
    file: 'Villa Römerwall 51.JPG',
    website: 'https://www.roemerwallhotel.de/kontakt/',
    requireHouseNumber: true,
    testLocality: '55131 Mainz, Germany',
    country: 'DE',
  },
  {
    names: ['Me and All Hotel Mainz'],
    street: 'Binger Straße',
    houseNumbers: ['23'],
    file: null,
    website:
      'https://www.hyatt.com/me-and-all-hotels/en-US/frajm-me-and-all-hotel-mainz/hotel-info',
    requireHouseNumber: true,
    testLocality: '55131 Mainz, Germany',
    country: 'DE',
  },
])('matches audited Wiesbaden or Mainz accommodation $names', (entry) => {
  const locality = entry.testLocality;
  const wrongLocality = locality.replace(/Wiesbaden|Mainz/u, 'Berlin');
  const type = entry.accommodationType ?? 'HOTEL';
  for (const name of entry.names) {
    for (const number of entry.houseNumbers) {
      for (const formattedAddress of [
        `${name}, ${entry.street} ${number}, ${locality}`,
        `${name}, ${entry.street}, ${number}, ${locality}`,
      ]) {
        const stay = { ...hotel, name, accommodationType: type, formattedAddress };
        expect(curatedExteriorFile(stay, 'DE')).toBe(entry.file);
        expect(curatedStayWebsite(stay, 'DE')).toBe(entry.website);
        expect(curatedExteriorFile(stay, 'SE')).toBeNull();
        expect(curatedStayWebsite(stay, 'SE')).toBeNull();
        for (const otherType of [type === 'HOSTEL' ? 'HOTEL' : 'HOSTEL', 'SHORT_TERM_RENTAL']) {
          expect(curatedExteriorFile({ ...stay, accommodationType: otherType }, 'DE')).toBeNull();
          expect(curatedStayWebsite({ ...stay, accommodationType: otherType }, 'DE')).toBeNull();
        }
        for (const bad of [
          `${entry.street} 999, ${locality}`,
          `${entry.street}, 999, ${locality}`,
          `${entry.street} ${number}, ${wrongLocality}`,
          `Unrelated Street ${number}, ${locality}`,
          `${entry.street}, ${locality}`,
        ]) {
          expect(curatedExteriorFile({ ...stay, formattedAddress: bad }, 'DE')).toBeNull();
          expect(curatedStayWebsite({ ...stay, formattedAddress: bad }, 'DE')).toBeNull();
        }
      }
    }
  }
});

it('matches the 48 observed Wiesbaden and Mainz records without borrowing another property photo or website', () => {
  for (const [name, formattedAddress, accommodationType, expectedFile, expectedWebsite] of [
    [
      'cosy Appartment in Wiesbaden',
      'cosy Appartment in Wiesbaden, Friedrichstraße 12, 65185 Wiesbaden, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    [
      'citta trüffel hotel',
      'citta trüffel hotel, Webergasse 6-8, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Hotel Luisenhof',
      'Hotel Luisenhof, Bahnhofstraße, 65185 Wiesbaden, Germany',
      'HOTEL',
      null,
      null,
    ],
    ['Drei Lilien', 'Drei Lilien, Spiegelgasse 3, 65183 Wiesbaden, Germany', 'HOTEL', null, null],
    [
      'Achat Premium City-Wiesbaden',
      'Achat Premium City-Wiesbaden, Mauritiusstraße 7, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Town Hotel',
      'Town Hotel, Spiegelgasse 5, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://www.townhotel.de/english/contact/',
    ],
    [
      'Jägerhof',
      'Jägerhof, Bahnhofstraße 6, 65185 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://jaegerhof-wiesbaden.de/kontakt.html',
    ],
    [
      'Business Hostel Wiesbaden PRIME',
      'Business Hostel Wiesbaden PRIME, Luisenstraße, 65185 Wiesbaden, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Hotel Nassauer Hof',
      'Hotel Nassauer Hof, Kaiser-Friedrich-Platz 3-4, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Radisson Blu Schwarzer Bock',
      'Radisson Blu Schwarzer Bock, Kranzplatz 12, 65183 Wiesbaden, Germany',
      'HOTEL',
      'Schwarzer Bock Wiesbaden 2024-10-05 03.jpg',
      'https://www.radissonhotels.com/en-us/hotels/radisson-blu-wiesbaden-schwarzer-bock',
    ],
    [
      'Mercure Wiesbaden City',
      'Mercure Wiesbaden City, Bahnhofstraße 10-12, 65185 Wiesbaden, Germany',
      'HOTEL',
      'Mercure Hotel Wiesbaden City.jpg',
      'https://all.accor.com/hotel/9753/index.en.shtml',
    ],
    [
      'Select Hotel Wiesbaden City',
      'Select Hotel Wiesbaden City, Georg-August-Zinn-Straße 2, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://www.novum-hotels.com/garner-hotel-wiesbaden-city',
    ],
    [
      'City Hotel',
      'City Hotel, Wellritzstraße 6, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://cityhotelwiesbaden.de/kontakt/',
    ],
    [
      'Hotel Hansa',
      'Hotel Hansa, Bahnhofstraße 23, 65185 Wiesbaden, Germany',
      'HOTEL',
      'BD-Hansa Hotel-20140309-IMG 9619.jpg',
      'https://www.staraparthansa.de/en/about-the-hansa-hotel/',
    ],
    [
      'Adina Apartement Hotel Wiesbaden',
      'Adina Apartement Hotel Wiesbaden, Taunusstraße 1a, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://adinahotels.com/en/apartments/wiesbaden/',
    ],
    [
      'Hotel Oranien',
      'Hotel Oranien, Platter Straße 2, 65193 Wiesbaden, Germany',
      'HOTEL',
      'Platter Straße 2-Hotel Oranien 02.JPG',
      'https://www.hotel-oranien.de/en/location/',
    ],
    [
      'Hotel am Kochbrunnen',
      'Hotel am Kochbrunnen, Taunusstraße 15, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Ring Hotel',
      'Ring Hotel, Bleichstraße 29, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://ring-hotel.de/kontakt/',
    ],
    [
      'Hotel Alexander',
      'Hotel Alexander, Rheinstraße 72, 65185 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://www.hotel-alexander.de/contact-us.html',
    ],
    [
      'Hotel Klemm',
      'Hotel Klemm, Kapellenstraße 9, 65193 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://www.hotel-klemm.de/en/contact',
    ],
    [
      'Das kleine Hotel',
      'Das kleine Hotel, Feldstraße 6, 65183 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://www.smallhotel-wiesbaden.de/kontakt.php',
    ],
    ['Aurora', 'Aurora, Untere Albrechtstraße, 65185 Wiesbaden, Germany', 'HOTEL', null, null],
    [
      'Dorint Pallas Wiesbaden',
      'Dorint Pallas Wiesbaden, Auguste-Viktoria-Straße 15, 65185 Wiesbaden, Germany',
      'HOTEL',
      'Wiesbaden Auguste-Viktoria-Straße 15 Dorinthotel.jpg',
      'https://hotel-wiesbaden.dorint.com/en/how-to-get-here-contact-details',
    ],
    [
      'Hotel am Landeshaus',
      'Hotel am Landeshaus, Moritzstraße 51, 65189 Wiesbaden, Germany',
      'HOTEL',
      null,
      'https://www.hotel-am-landeshaus.de/ihr-weg-zu-uns/',
    ],
    ['Hotel Schwan', 'Hotel Schwan, Liebfrauenstraße 7, 55116 Mainz, Germany', 'HOTEL', null, null],
    [
      'Hof Ehrenfels',
      'Hof Ehrenfels, Grebenstraße 5-7, 55116 Mainz, Germany',
      'HOTEL',
      null,
      'https://www.hof-ehrenfels.de/en/',
    ],
    [
      'Hotel Havana',
      'Hotel Havana, Rheinstraße 49, 55116 Mainz, Germany',
      'HOTEL',
      'Hotel Havana nach Weihnachten.jpg',
      'https://hotel-havana.eu/anfahrt/',
    ],
    [
      'Erbacher Hof',
      'Erbacher Hof, Grebenstraße 24-26, 55116 Mainz, Germany',
      'HOTEL',
      'Erbacher Hof Mainz 3.jpg',
      'https://bistummainz.de/haus/erbacher-hof/gaestehaus/die-zimmer/index.html',
    ],
    [
      'Kolpinghaus Mainz',
      'Kolpinghaus Mainz, Holzstraße 19, 55116 Mainz, Germany',
      'HOSTEL',
      null,
      null,
    ],
    [
      'Hilton Mainz',
      'Hilton Mainz, Rheinstraße 68, 55116 Mainz, Germany',
      'HOTEL',
      'Mainz - Hilton - 2018-05-06 17-04-31.jpg',
      'https://www.hilton.com/en/hotels/qmzhitw-hilton-mainz/',
    ],
    [
      'EJ9 Boardinghaus Mainz',
      'EJ9 Boardinghaus Mainz, Emmerich-Josef-Straße 9, 55116 Mainz, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Brunfels Hotel - The Unbound Collection by Hyatt',
      'Brunfels Hotel - The Unbound Collection by Hyatt, Münsterstraße 11, 55116 Mainz, Germany',
      'HOTEL',
      null,
      'https://www.hyatt.com/unbound-collection/en-US/fraum-brunfels-hotel',
    ],
    [
      'Hyatt Regency Mainz',
      'Hyatt Regency Mainz, Templerstraße 6, 55116 Mainz, Germany',
      'HOTEL',
      'Mainz. das „Fort Malakoff“ und das Hyatt Regency Hotel.jpg',
      'https://www.hyatt.com/hyatt-regency/en-US/mainz-hyatt-regency-mainz/hotel-info',
    ],
    [
      'Hyatt Regency Mainz',
      'Hyatt Regency Mainz, Templerstraße 6, 55116 Mainz, Germany',
      'HOTEL',
      'Mainz. das „Fort Malakoff“ und das Hyatt Regency Hotel.jpg',
      'https://www.hyatt.com/hyatt-regency/en-US/mainz-hyatt-regency-mainz/hotel-info',
    ],
    [
      'ibis Hotel Mainz City',
      'ibis Hotel Mainz City, Holzhofstraße 2, 55116 Mainz, Germany',
      'HOTEL',
      null,
      'https://all.accor.com/hotel/1084/index.en.shtml',
    ],
    [
      'GuestHouse Mainz',
      'GuestHouse Mainz, Kaiserstraße 20, 55116 Mainz, Germany',
      'HOTEL',
      null,
      'https://www.guesthouse-mz.de/en/contact.html',
    ],
    [
      'Leonardo Hotel Mainz',
      'Leonardo Hotel Mainz, Augustusstraße 6, 55131 Mainz, Germany',
      'HOTEL',
      'Mainz, Augustusstraße, Leonardo-Hotel, Hofseite zum Kästrich.jpg',
      'https://www.leonardo-hotels.com/mainz/leonardo-hotel-mainz',
    ],
    [
      'Schottenhof',
      'Schottenhof, Schottstraße 6, 55116 Mainz, Germany',
      'HOTEL',
      null,
      'https://www.hotelschottenhof.de/en',
    ],
    [
      'Mercure Hotel Mainz City Center',
      'Mercure Hotel Mainz City Center, Kaiserstraße 7, 55116 Mainz, Germany',
      'HOTEL',
      null,
      'https://all.accor.com/hotel/B829/index.en.shtml',
    ],
    ['Terminus', 'Terminus, Alicenstraße 4, 55116 Mainz, Germany', 'HOTEL', null, null],
    [
      'Hotel Königshof',
      'Hotel Königshof, Schottstraße 1, 55116 Mainz, Germany',
      'HOTEL',
      'HotelKönigshof-Mainz-01.jpg',
      'https://www.hotel-koenigshof-mainz.de/en/approach/',
    ],
    [
      'Hotel Hammer',
      'Hotel Hammer, Bahnhofplatz 6, 55116 Mainz, Germany',
      'HOTEL',
      null,
      'https://www.hotel-hammer.com/contact',
    ],
    [
      'AC Hotel Mainz',
      'AC Hotel Mainz, Bahnhofplatz 8, 55116 Mainz, Germany',
      'HOTEL',
      null,
      'https://www.marriott.com/de/hotels/framz-ac-hotel-mainz/overview/',
    ],
    [
      'Hotel Mainzer Hof',
      'Hotel Mainzer Hof, Kaiserstraße, 55116 Mainz, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'IntercityHotel Mainz',
      'IntercityHotel Mainz, Binger Straße 21, 55131 Mainz, Germany',
      'HOTEL',
      null,
      'https://hrewards.com/en/intercityhotel-mainz',
    ],
    [
      'Römerwallhotel',
      'Römerwallhotel, Römerwall 51-55, 55131 Mainz, Germany',
      'HOTEL',
      'Villa Römerwall 51.JPG',
      'https://www.roemerwallhotel.de/kontakt/',
    ],
    [
      'Me and All Hotel Mainz',
      'Me and All Hotel Mainz, Binger Straße 23, 55131 Mainz, Germany',
      'HOTEL',
      null,
      'https://www.hyatt.com/me-and-all-hotels/en-US/frajm-me-and-all-hotel-mainz/hotel-info',
    ],
    ['Saarstraße 2', 'Saarstraße 2, 55122 Mainz, Germany', 'SHORT_TERM_RENTAL', null, null],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
  }
});

// Exact provider rows captured from the Augsburg and Regensburg staging directories.
it('matches the 48 reviewed Augsburg and Regensburg listings without guessing', () => {
  for (const [name, formattedAddress, accommodationType, expectedFile, expectedWebsite] of [
    [
      'Hotel am Rathaus',
      'Hotel am Rathaus, Am Hinteren Perlachberg 1, 86150 Augsburg, Germany',
      'HOTEL',
      'GER Augsburg, Am Hinteren Perlachberg 0001.jpg',
      'https://www.hotel-am-rathaus-augsburg.de/en-hotel.html',
    ],
    [
      'Hotel Lochbrunner',
      'Hotel Lochbrunner, Karlstraße 15, 86150 Augsburg, Germany',
      'HOTEL',
      null,
      'https://www.hotel-lochbrunner.de/en/html/contact.html',
    ],
    [
      'Nonstop Hostel',
      'Nonstop Hostel, Karlstraße 4, 86150 Augsburg, Germany',
      'HOSTEL',
      null,
      null,
    ],
    [
      "Henry's Sleeping",
      "Henry's Sleeping, Judenberg 2, 86150 Augsburg, Germany",
      'HOTEL',
      null,
      null,
    ],
    [
      'Augsburg Apartments',
      'Augsburg Apartments, Auf dem Rain 1, 86150 Augsburg, Germany',
      'GUEST_HOUSE',
      null,
      null,
    ],
    [
      'Hotel Augusta',
      'Hotel Augusta, Ludwigstraße 2, 86152 Augsburg, Germany',
      'HOTEL',
      null,
      'https://www.bestwestern.de/en/hotels/Augsburg/Best-Western-Hotel-Augusta/hotel',
    ],
    [
      'Maxim Suites by Elias Holl',
      'Maxim Suites by Elias Holl, Maximilianstraße 39, 86150 Augsburg, Germany',
      'HOTEL',
      null,
      'https://www.gsh-hotels.com/en/augsburg-maxim-suites/',
    ],
    [
      'Arthotel ANA Living',
      'Arthotel ANA Living, Vorderer Lech 14, 86150 Augsburg, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'City Hotel - Ost am Kö',
      'City Hotel - Ost am Kö, Fuggerstraße 4-6, 86150 Augsburg, Germany',
      'HOTEL',
      null,
      'https://www.ostamkoe.de/en',
    ],
    [
      "Hotel Maximilian's",
      "Hotel Maximilian's, Maximilianstraße 40, 86150 Augsburg, Germany",
      'HOTEL',
      'Augsburg Hotel 3 Mohren Fassade.JPG',
      'https://www.hotelmaximilians.com/en/',
    ],
    [
      'Altstadt Appartements',
      'Altstadt Appartements, Drittes Quergäßchen 1, 86152 Augsburg, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    [
      'City Hostel',
      'City Hostel, Jakoberstraße 39, 86152 Augsburg, Germany',
      'HOSTEL',
      null,
      'https://www.jakoberhof.de/en-gb/city-hostel',
    ],
    [
      'Hotel Jakober Hof',
      'Hotel Jakober Hof, Jakoberstraße 41, 86152 Augsburg, Germany',
      'HOTEL',
      'Jakoberstrasse 41 Augsburg 1.jpg',
      'https://www.jakoberhof.de/',
    ],
    [
      'DJH Jugendherberge Augsburg',
      'DJH Jugendherberge Augsburg, Unterer Graben 6, 86152 Augsburg, Germany',
      'HOSTEL',
      null,
      'https://www.jugendherberge.de/jugendherbergen/augsburg/',
    ],
    [
      'Hostel SLEPS',
      'Hostel SLEPS, Unterer Graben 6, 86152 Augsburg, Germany',
      'GUEST_HOUSE',
      null,
      null,
    ],
    [
      'Dom Hotel Augsburg',
      'Dom Hotel Augsburg, Frauentorstraße 8, 86152 Augsburg, Germany',
      'HOTEL',
      'Augsburg, Frauentorstraße 8, 001.jpg',
      'https://www.augsburg-domhotel.com/contact-route',
    ],
    [
      'Pilgerunterkunft',
      'Pilgerunterkunft, Bei der Jakobskirche 4, 86152 Augsburg, Germany',
      'HOSTEL',
      null,
      null,
    ],
    [
      'Altstadthotel Augsburg',
      'Altstadthotel Augsburg, Kapuzinergasse 6, 86150 Augsburg, Germany',
      'HOTEL',
      'Kapuzinergasse 6 Augsburg 2021.jpg',
      'https://www.altstadthotelaugsburg.de/',
    ],
    ['rwa ug', 'rwa ug, Vogelmauer 19, 86152 Augsburg, Germany', 'HOSTEL', null, null],
    [
      'ibis Augsburg Hauptbahnhof',
      'ibis Augsburg Hauptbahnhof, Halderstraße 25, 86150 Augsburg, Germany',
      'HOTEL',
      null,
      'https://www.gsh-hotels.com/en/augsburg-ibis/',
    ],
    [
      'Hotel Augsburger Hof',
      'Hotel Augsburger Hof, Auf dem Kreuz 2, 86152 Augsburg, Germany',
      'HOTEL',
      null,
      'https://www.augsburger-hof.de/en/contact/',
    ],
    ['Dede', 'Dede, Gallusplatz 11, 86152 Augsburg, Germany', 'HOTEL', null, null],
    [
      'Rugs Hotel Augsburg',
      'Rugs Hotel Augsburg, Halderstraße 29, 86150 Augsburg, Germany',
      'HOTEL',
      null,
      'https://www.wyndhamhotels.com/en-uk/trademark/augsburg-germany/rugs-hotel-augsburg-trademark-collection',
    ],
    [
      'Maison Viktoria Augsburg',
      'Maison Viktoria Augsburg, Viktoriastraße 4, 86150 Augsburg, Germany',
      'HOTEL',
      null,
      'https://hotels-maison.com/viktoria-augsburg/kontakt/',
    ],
    [
      'Kaiserhof',
      'Kaiserhof, Kramgasse 10-12, 93047 Regensburg, Germany',
      'HOTEL',
      'Regensburg Kramgasse 12 2013.jpg',
      'https://www.kaiserhof-am-dom.de/',
    ],
    [
      'Bischofshof',
      'Bischofshof, Krauterermarkt 3, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://www.hotel-bischofshof.de/',
    ],
    [
      'Goliath am Dom',
      'Goliath am Dom, Goliathstraße 10, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://www.hotel-goliath.de/',
    ],
    [
      'Domresidenz Apartments',
      'Domresidenz Apartments, Tändlergasse 6, 93047 Regensburg, Germany',
      'SHORT_TERM_RENTAL',
      null,
      null,
    ],
    [
      'Münchner Hof',
      'Münchner Hof, Tändlergasse 9, 93047 Regensburg, Germany',
      'HOTEL',
      'Tändlergasse 9 Regensburg 2013.JPG',
      'https://muenchner-hof.de/anfahrt',
    ],
    [
      'Hotel Orphée - Kleines Haus',
      'Hotel Orphée - Kleines Haus, Wahlenstraße 1, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://hotel-orphee.de/hotel',
    ],
    [
      'Herzogshof',
      'Herzogshof, Domplatz 3, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://herzogshof.com/',
    ],
    [
      'Altstadthotel Am Pach',
      'Altstadthotel Am Pach, Untere Bachgasse 9, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://derpatrizier.de/zimmer-preise',
    ],
    ['Elements', 'Elements, Alter Kornmarkt 3, 93047 Regensburg, Germany', 'HOTEL', null, null],
    [
      'Hotel David',
      'Hotel David, Goldene-Bären-Straße 7, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://www.hotel-david.de/en/contact.html',
    ],
    [
      'Hotel Orphée - Großes Haus',
      'Hotel Orphée - Großes Haus, Untere Bachgasse 8, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://hotel-orphee.de/hotel',
    ],
    [
      'Aufhauser Hof',
      'Aufhauser Hof, Erhardigasse 11, 93047 Regensburg, Germany',
      'COTTAGE',
      null,
      null,
    ],
    [
      'Little 7 Boutique Hotel',
      'Little 7 Boutique Hotel, Sankt-Georgen-Platz 8, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Altstadthotel Arch',
      'Altstadthotel Arch, Haidplatz 2-4, 93047 Regensburg, Germany',
      'HOTEL',
      'Haidplatz 3-4 Regensburg-1.jpg',
      'https://www.altstadthotel-arch.com/en/faqs',
    ],
    [
      'Roter Hahn',
      'Roter Hahn, Rote-Hahnen-Gasse 10, 93047 Regensburg, Germany',
      'HOTEL',
      'Rote-Hahnen-Gasse 10 Regensburg 2011.JPG',
      'https://roter-hahn.com/',
    ],
    [
      'Kolping Hotel',
      'Kolping Hotel, Adolph-Kolping-Straße 1, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://kolpinghaus-regensburg.de/preiswert-uebernachten/',
    ],
    [
      'Rote 19',
      'Rote 19, Obermünsterstraße 19, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://www.hotel-rote19.de/',
    ],
    [
      'Goldenes Kreuz',
      'Goldenes Kreuz, Haidplatz 7, 93047 Regensburg, Germany',
      'HOTEL',
      'Kaiserherberge Goldenes Kreuz Regensburg Haidplatz 7 D-3-62-000-543 04.jpg',
      'https://www.hotel-goldeneskreuz.com/contact',
    ],
    [
      'Hotel zum Blauen Krebs',
      'Hotel zum Blauen Krebs, Krebsgasse 6, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      null,
    ],
    [
      'Das Regensburg Hotel',
      'Das Regensburg Hotel, Jesuitenplatz 1, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://das-regensburg.de/',
    ],
    [
      'Ostello',
      'Ostello, Schäffnerstraße 20, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://www.ostello-regensburg.de/kontakt',
    ],
    [
      'Sorat Insel-Hotel Regensburg',
      'Sorat Insel-Hotel Regensburg, Müllerstraße 7, 93059 Regensburg, Germany',
      'HOTEL',
      'Regensburg Sorat Insel Hotel.jpg',
      'https://www.sorat-hotels.com/en/hotel/regensburg.html',
    ],
    [
      'Bohemian',
      'Bohemian, Gesandtenstraße 12, 93047 Regensburg, Germany',
      'HOTEL',
      null,
      'https://chin-chin.de/en/',
    ],
    [
      'Hotel am Peterstor',
      'Hotel am Peterstor, Fröhliche-Türken-Straße 12, 93047 Regensburg, Germany',
      'GUEST_HOUSE',
      null,
      null,
    ],
  ]) {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  }
});

it.each([
  ['Hotel Jakober Hof', 'Jakoberstraße 39, 86152 Augsburg, Germany', 'HOTEL'],
  ['City Hostel', 'Jakoberstraße 41, 86152 Augsburg, Germany', 'HOSTEL'],
  ["Hotel Maximilian's", 'Maximilianstraße 39, 86150 Augsburg, Germany', 'HOTEL'],
  ['Maxim Suites by Elias Holl', 'Maximilianstraße 40, 86150 Augsburg, Germany', 'HOTEL'],
  ['Kaiserhof', 'Kramgasse, 93047 Regensburg, Germany', 'HOTEL'],
  ['Kaiserhof', 'Kramgasse 10-12, 86150 Augsburg, Germany', 'HOTEL'],
  ['Hotel Orphée - Kleines Haus', 'Untere Bachgasse 8, 93047 Regensburg, Germany', 'HOTEL'],
  ['Hotel Orphée - Großes Haus', 'Wahlenstraße 1, 93047 Regensburg, Germany', 'HOTEL'],
  ['Goldenes Kreuz', 'Haidplatz 7, 93047 Regensburg, Germany', 'GUEST_HOUSE'],
  ['Goliath am Dom', 'Goliathstraße 4, 93047 Regensburg, Germany', 'HOTEL'],
])(
  'rejects a wrong Augsburg or Regensburg property identity: %s %s',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

// Snapshot the current provider rows, including unreviewed and unsupported properties.
it.each([
  [
    'B&B Hotel Kiel-Holstenbrücke',
    'B&B Hotel Kiel-Holstenbrücke, Willestraße 8-10, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/en/hotel/kiel-holstenbruecke',
  ],
  [
    'Holiday Inn the niu Welly',
    'Holiday Inn the niu Welly, Andreas-Gayk-Straße 10, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://www.ihg.com/holidayinn/hotels/de/de/kiel/kelwk/hoteldetail',
  ],
  [
    'Hotel Kiel-Schwedenkai',
    'Hotel Kiel-Schwedenkai, Holstenbrücke 26, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://www.motel-one.com/en/hotels/kiel/hotel-kiel-schwedenkai/',
  ],
  [
    'Astor',
    'Astor, Holstenplatz 1, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://astor-kiel.campanile.com/en-us/',
  ],
  [
    'Am Kieler Schloss',
    'Am Kieler Schloss, Schloßstraße, 24103 Kiel, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'City Hostel Kiel',
    'City Hostel Kiel, Kleiner Kuhberg 32-34, 24103 Kiel, Germany',
    'HOSTEL',
    null,
    'https://www.cityhostel-kiel.de/kontakt/',
  ],
  [
    'Basic Hotel Ostseehalle',
    'Basic Hotel Ostseehalle, Lange Reihe 5, 24103 Kiel, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Flämischer Hof',
    'Flämischer Hof, Flämische Straße 4, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://www.flaemischer-hof.de/kontakt',
  ],
  [
    'Hostel am Hafen',
    'Hostel am Hafen, Wall 58, 24103 Kiel, Germany',
    'HOSTEL',
    null,
    'https://hostel-am-hafen.de/',
  ],
  [
    'Hampton by Hilton Kiel',
    'Hampton by Hilton Kiel, Exerzierplatz 5, 24103 Kiel, Germany',
    'HOTEL',
    'Hampton by Hilton in Kiel bei Nacht .jpg',
    'https://www.hilton.com/en/hotels/kelshhx-hampton-kiel-city-centre/hotel-location/',
  ],
  [
    'Centro Hotel Consul',
    'Centro Hotel Consul, Walkerdamm 11, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://consul-kiel.de/',
  ],
  [
    'Steigenberger Conti Hansa',
    'Steigenberger Conti Hansa, Schloßgarten 7, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://hrewards.com/en/steigenberger-conti-hansa-kiel',
  ],
  [
    'Unique',
    'Unique, Kaistraße 30, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://www.unique-atlantic.de/en/hotel-kiel/stay/arrival-and-parking',
  ],
  [
    'tom Kyle',
    'tom Kyle, Langer Segen 5a, 24105 Kiel, Germany',
    'HOTEL',
    null,
    'https://hotel-tomkyle.de/en/kontakt/',
  ],
  [
    'Atlantic Hotel',
    'Atlantic Hotel, Raiffeisenstraße 2, 24103 Kiel, Germany',
    'HOTEL',
    'Kiel IMG 3774 atlantic hotel.JPG',
    'https://www.atlantic-hotels.de/en/hotel-kiel/location-arrival/',
  ],
  [
    'Liegeplatz 13',
    'Liegeplatz 13, Königsweg 13, 24103 Kiel, Germany',
    'HOTEL',
    null,
    'https://liegeplatz-13-kiel.premiereclasse.com/en-us/',
  ],
  [
    'InterCityHotel Kiel',
    'InterCityHotel Kiel, Kaistraße 54, 24114 Kiel, Germany',
    'HOTEL',
    null,
    'https://hrewards.com/en/intercityhotel-kiel',
  ],
  [
    'Hotel Berliner Hof by Coffee Fellows Hotels',
    'Hotel Berliner Hof by Coffee Fellows Hotels, Ringstraße 6, 24103 Kiel, Germany',
    'HOTEL',
    'In der Ringstraße (09) (53149945636).jpg',
    'https://www.coffee-fellows-hotels.com/en/hotel/kiel',
  ],
  [
    "Rabe's Hotel",
    "Rabe's Hotel, Ringstraße 30, 24103 Kiel, Germany",
    'HOTEL',
    null,
    'https://rabes-hotel.de/en/contact/',
  ],
  [
    'Hotel Wiking',
    'Hotel Wiking, Schützenwall 1-3, 24114 Kiel, Germany',
    'HOTEL',
    null,
    'https://hotel-wiking.com/en/',
  ],
  [
    'DJH Jugendherberge Kiel',
    'DJH Youth Hostel Kiel, Johannesstraße 1, 24143 Kiel, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/en/youth-hostels/kiel/',
  ],
  [
    'B&B Hotel Kiel-City',
    'B&B Hotel Kiel-City, Kaistraße 70, 24114 Kiel, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/en/hotel/kiel-city',
  ],
  [
    'Me and All Hotel Kiel',
    'Me and All Hotel Kiel, Kaistraße 80, 24114 Kiel, Germany',
    'HOTEL',
    'Me and all hotels in Kiel.jpg',
    'https://www.hyatt.com/me-and-all-hotels/en-US/keljk-me-and-all-hotel-kiel/hotel-info',
  ],
  [
    'Hotel Runge',
    'Hotel Runge, Elisabethstraße 16, 24143 Kiel, Germany',
    'HOTEL',
    null,
    'https://www.hotel-runge.de/anreise',
  ],
  [
    'Motel One Lübeck',
    'Motel One Lübeck, Schüsselbuden 15, 23552 Lübeck, Germany',
    'HOTEL',
    'Motel One HL 3688.jpg',
    'https://www.motel-one.com/en/hotels/lubeck/hotel-lubeck/',
  ],
  [
    'ATLANTIC Hotel Lübeck',
    'ATLANTIC Hotel Lübeck, Schmiedestraße 9-15, 23552 Lübeck, Germany',
    'HOTEL',
    null,
    'https://www.atlantic-hotels.de/en/hotel-luebeck/location-arrival/',
  ],
  ['CVJM', 'CVJM, Große Petersgrube 11, 23552 Lübeck, Germany', 'HOTEL', null, null],
  [
    'Hotel an der Marienkirche',
    'Hotel an der Marienkirche, Schüsselbuden 4, 23552 Lübeck, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'The Layhead B&B',
    'The Layhead B&B, Fischstraße 22, 23552 Lübeck, Germany',
    'HOTEL',
    null,
    'https://thelayhead.de/en/',
  ],
  [
    'Hotel Jensen am Holstentor',
    'Hotel Jensen am Holstentor, An der Obertrave 4, 23552 Lübeck, Germany',
    'HOTEL',
    null,
    'https://www.hotel-jensen.de/en/index.php',
  ],
  [
    'Anno 1216',
    'Anno 1216, Alfstraße 38, 23552 Lübeck, Germany',
    'HOTEL',
    'Hotel anno 1216, Alfstraße 38 in Lübeck (1).jpg',
    null,
  ],
  [
    'DJH Jugendherberge Lübeck "Altstadt"',
    'DJH Jugendherberge Lübeck "Altstadt", Mengstraße 33, 23552 Lübeck, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/jugendherbergen/luebeck-altstadt/?path=%2Fportraet%2F',
  ],
  [
    'Appartement Domblick',
    'Appartement Domblick, Dankwartsgrube 34, 23552 Lübeck, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Radisson Blu Senator Hotel',
    'Radisson Blu Senator Hotel, Willy-Brandt-Allee 6, 23554 Lübeck, Germany',
    'HOTEL',
    'Lübeck, das Radisson Blu Senator Hotel.JPG',
    'https://www.senatorhotel.de/en/contact',
  ],
  [
    'Hotel Alter Speicher',
    'Hotel Alter Speicher, Beckergrube 89-91, 23552 Lübeck, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel am Dom - CVJM Lübeck',
    'Hotel am Dom - CVJM Lübeck, Dankwartsgrube, 23552 Lübeck, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Klassik Altstadt Hotel',
    'Klassik Altstadt Hotel, Fischergrube 52, 23552 Lübeck, Germany',
    'HOTEL',
    null,
    'https://www.klassik-altstadt-hotel.de/en/',
  ],
  [
    'schickSAAL',
    'schickSAAL, Clemensstraße 7, 23552 Lübeck, Germany',
    'HOSTEL',
    null,
    'https://schicksaal.net/kontakt/',
  ],
  [
    'Park Inn',
    'Park Inn, Willy-Brandt-Allee 1-5, 23554 Lübeck, Germany',
    'HOTEL',
    null,
    'https://www.radissonhotels.com/en-us/hotels/park-inn-luebeck/contact',
  ],
  [
    'Pilgerherberge an der Jakobikirche',
    'Pilgerherberge an der Jakobikirche, Jakobikirchhof 5, 23552 Lübeck, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    "Hotel Fisher's Loft",
    "Hotel Fisher's Loft, Fischergrube 83, 23552 Lübeck, Germany",
    'HOTEL',
    null,
    'https://fishersloft-hotel.de/en/contact/',
  ],
  [
    'Engelsgrube 25',
    'Engelsgrube 25, Engelsgrube 25, 23552 Lübeck, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Zur Alten Stadtmauer',
    'Zur Alten Stadtmauer, An der Mauer 57, 23552 Lübeck, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Arved Apartments',
    'Arved Apartments, Königstraße 1-3, 23552 Lübeck, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Engelsgrube 38-42',
    'Engelsgrube 38-42, Engelsgrube 38-42, 23552 Lübeck, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  ['Achteckhaus', 'Achteckhaus, Hafenbahn, 23554 Lübeck, Germany', 'GUEST_HOUSE', null, null],
  [
    'KO15',
    'KO15, Koberg 12-15, 23552 Lübeck, Germany',
    'HOTEL',
    'Koberg 12 Lübeck 2021-08-20 4.jpg',
    'https://ko15.de/',
  ],
  [
    'Boardinghouse Refugium',
    'Boardinghouse Refugium, Weiter Lohberg 2, 23552 Lübeck, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
])(
  'matches the reviewed Kiel or Lübeck listing: %s %s',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

it.each([
  ['B&B Hotel Kiel-Holstenbrücke', 'Willestraße 999, 24103 Kiel, Germany', 'HOTEL'],
  ['B&B Hotel Kiel-Holstenbrücke', 'Willestraße, 24103 Kiel, Germany', 'HOTEL'],
  ['B&B Hotel Kiel-Holstenbrücke', 'Willestraße 8-10, 24103 Kiel, Germany', 'HOSTEL'],
  ['B&B Hotel Kiel-Holstenbrücke', 'Willestraße 8-10, 10115 Berlin, Germany', 'HOTEL'],
  ['Holiday Inn the niu Welly', 'Andreas-Gayk-Straße 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Holiday Inn the niu Welly', 'Andreas-Gayk-Straße, 24103 Kiel, Germany', 'HOTEL'],
  ['Holiday Inn the niu Welly', 'Andreas-Gayk-Straße 10, 24103 Kiel, Germany', 'HOSTEL'],
  ['Holiday Inn the niu Welly', 'Andreas-Gayk-Straße 10, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Kiel-Schwedenkai', 'Holstenbrücke 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Hotel Kiel-Schwedenkai', 'Holstenbrücke, 24103 Kiel, Germany', 'HOTEL'],
  ['Hotel Kiel-Schwedenkai', 'Holstenbrücke 26, 24103 Kiel, Germany', 'HOSTEL'],
  ['Hotel Kiel-Schwedenkai', 'Holstenbrücke 26, 10115 Berlin, Germany', 'HOTEL'],
  ['Astor', 'Holstenplatz 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Astor', 'Holstenplatz, 24103 Kiel, Germany', 'HOTEL'],
  ['Astor', 'Holstenplatz 1, 24103 Kiel, Germany', 'HOSTEL'],
  ['Astor', 'Holstenplatz 1, 10115 Berlin, Germany', 'HOTEL'],
  ['City Hostel Kiel', 'Kleiner Kuhberg 999, 24103 Kiel, Germany', 'HOSTEL'],
  ['City Hostel Kiel', 'Kleiner Kuhberg, 24103 Kiel, Germany', 'HOSTEL'],
  ['City Hostel Kiel', 'Kleiner Kuhberg 32-34, 24103 Kiel, Germany', 'HOTEL'],
  ['City Hostel Kiel', 'Kleiner Kuhberg 32-34, 10115 Berlin, Germany', 'HOSTEL'],
  ['Flämischer Hof', 'Flämische Straße 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Flämischer Hof', 'Flämische Straße, 24103 Kiel, Germany', 'HOTEL'],
  ['Flämischer Hof', 'Flämische Straße 4, 24103 Kiel, Germany', 'HOSTEL'],
  ['Flämischer Hof', 'Flämische Straße 4, 10115 Berlin, Germany', 'HOTEL'],
  ['Hostel am Hafen', 'Wall 999, 24103 Kiel, Germany', 'HOSTEL'],
  ['Hostel am Hafen', 'Wall, 24103 Kiel, Germany', 'HOSTEL'],
  ['Hostel am Hafen', 'Wall 58, 24103 Kiel, Germany', 'HOTEL'],
  ['Hostel am Hafen', 'Wall 58, 10115 Berlin, Germany', 'HOSTEL'],
  ['Hampton by Hilton Kiel', 'Exerzierplatz 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Hampton by Hilton Kiel', 'Exerzierplatz, 24103 Kiel, Germany', 'HOTEL'],
  ['Hampton by Hilton Kiel', 'Exerzierplatz 5, 24103 Kiel, Germany', 'HOSTEL'],
  ['Hampton by Hilton Kiel', 'Exerzierplatz 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Centro Hotel Consul', 'Walkerdamm 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Centro Hotel Consul', 'Walkerdamm, 24103 Kiel, Germany', 'HOTEL'],
  ['Centro Hotel Consul', 'Walkerdamm 11, 24103 Kiel, Germany', 'HOSTEL'],
  ['Centro Hotel Consul', 'Walkerdamm 11, 10115 Berlin, Germany', 'HOTEL'],
  ['Steigenberger Conti Hansa', 'Schloßgarten 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Steigenberger Conti Hansa', 'Schloßgarten, 24103 Kiel, Germany', 'HOTEL'],
  ['Steigenberger Conti Hansa', 'Schloßgarten 7, 24103 Kiel, Germany', 'HOSTEL'],
  ['Steigenberger Conti Hansa', 'Schloßgarten 7, 10115 Berlin, Germany', 'HOTEL'],
  ['Unique', 'Kaistraße 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Unique', 'Kaistraße, 24103 Kiel, Germany', 'HOTEL'],
  ['Unique', 'Kaistraße 30, 24103 Kiel, Germany', 'HOSTEL'],
  ['Unique', 'Kaistraße 30, 10115 Berlin, Germany', 'HOTEL'],
  ['tom Kyle', 'Langer Segen 999, 24105 Kiel, Germany', 'HOTEL'],
  ['tom Kyle', 'Langer Segen, 24105 Kiel, Germany', 'HOTEL'],
  ['tom Kyle', 'Langer Segen 5a, 24105 Kiel, Germany', 'HOSTEL'],
  ['tom Kyle', 'Langer Segen 5a, 10115 Berlin, Germany', 'HOTEL'],
  ['Atlantic Hotel', 'Raiffeisenstraße 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Atlantic Hotel', 'Raiffeisenstraße, 24103 Kiel, Germany', 'HOTEL'],
  ['Atlantic Hotel', 'Raiffeisenstraße 2, 24103 Kiel, Germany', 'HOSTEL'],
  ['Atlantic Hotel', 'Raiffeisenstraße 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Liegeplatz 13', 'Königsweg 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Liegeplatz 13', 'Königsweg, 24103 Kiel, Germany', 'HOTEL'],
  ['Liegeplatz 13', 'Königsweg 13, 24103 Kiel, Germany', 'HOSTEL'],
  ['Liegeplatz 13', 'Königsweg 13, 10115 Berlin, Germany', 'HOTEL'],
  ['InterCityHotel Kiel', 'Kaistraße 999, 24114 Kiel, Germany', 'HOTEL'],
  ['InterCityHotel Kiel', 'Kaistraße, 24114 Kiel, Germany', 'HOTEL'],
  ['InterCityHotel Kiel', 'Kaistraße 54, 24114 Kiel, Germany', 'HOSTEL'],
  ['InterCityHotel Kiel', 'Kaistraße 54, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Berliner Hof by Coffee Fellows Hotels', 'Ringstraße 999, 24103 Kiel, Germany', 'HOTEL'],
  ['Hotel Berliner Hof by Coffee Fellows Hotels', 'Ringstraße, 24103 Kiel, Germany', 'HOTEL'],
  ['Hotel Berliner Hof by Coffee Fellows Hotels', 'Ringstraße 6, 24103 Kiel, Germany', 'HOSTEL'],
  ['Hotel Berliner Hof by Coffee Fellows Hotels', 'Ringstraße 6, 10115 Berlin, Germany', 'HOTEL'],
  ["Rabe's Hotel", 'Ringstraße 999, 24103 Kiel, Germany', 'HOTEL'],
  ["Rabe's Hotel", 'Ringstraße, 24103 Kiel, Germany', 'HOTEL'],
  ["Rabe's Hotel", 'Ringstraße 30, 24103 Kiel, Germany', 'HOSTEL'],
  ["Rabe's Hotel", 'Ringstraße 30, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Wiking', 'Schützenwall 999, 24114 Kiel, Germany', 'HOTEL'],
  ['Hotel Wiking', 'Schützenwall, 24114 Kiel, Germany', 'HOTEL'],
  ['Hotel Wiking', 'Schützenwall 1-3, 24114 Kiel, Germany', 'HOSTEL'],
  ['Hotel Wiking', 'Schützenwall 1-3, 10115 Berlin, Germany', 'HOTEL'],
  ['DJH Jugendherberge Kiel', 'Johannesstraße 999, 24143 Kiel, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Kiel', 'Johannesstraße, 24143 Kiel, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Kiel', 'Johannesstraße 1, 24143 Kiel, Germany', 'HOTEL'],
  ['DJH Jugendherberge Kiel', 'Johannesstraße 1, 10115 Berlin, Germany', 'HOSTEL'],
  ['B&B Hotel Kiel-City', 'Kaistraße 999, 24114 Kiel, Germany', 'HOTEL'],
  ['B&B Hotel Kiel-City', 'Kaistraße, 24114 Kiel, Germany', 'HOTEL'],
  ['B&B Hotel Kiel-City', 'Kaistraße 70, 24114 Kiel, Germany', 'HOSTEL'],
  ['B&B Hotel Kiel-City', 'Kaistraße 70, 10115 Berlin, Germany', 'HOTEL'],
  ['Me and All Hotel Kiel', 'Kaistraße 999, 24114 Kiel, Germany', 'HOTEL'],
  ['Me and All Hotel Kiel', 'Kaistraße, 24114 Kiel, Germany', 'HOTEL'],
  ['Me and All Hotel Kiel', 'Kaistraße 80, 24114 Kiel, Germany', 'HOSTEL'],
  ['Me and All Hotel Kiel', 'Kaistraße 80, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Runge', 'Elisabethstraße 999, 24143 Kiel, Germany', 'HOTEL'],
  ['Hotel Runge', 'Elisabethstraße, 24143 Kiel, Germany', 'HOTEL'],
  ['Hotel Runge', 'Elisabethstraße 16, 24143 Kiel, Germany', 'HOSTEL'],
  ['Hotel Runge', 'Elisabethstraße 16, 10115 Berlin, Germany', 'HOTEL'],
  ['Motel One Lübeck', 'Schüsselbuden 999, 23552 Lübeck, Germany', 'HOTEL'],
  ['Motel One Lübeck', 'Schüsselbuden, 23552 Lübeck, Germany', 'HOTEL'],
  ['Motel One Lübeck', 'Schüsselbuden 15, 23552 Lübeck, Germany', 'HOSTEL'],
  ['Motel One Lübeck', 'Schüsselbuden 15, 10115 Berlin, Germany', 'HOTEL'],
  ['ATLANTIC Hotel Lübeck', 'Schmiedestraße 999, 23552 Lübeck, Germany', 'HOTEL'],
  ['ATLANTIC Hotel Lübeck', 'Schmiedestraße, 23552 Lübeck, Germany', 'HOTEL'],
  ['ATLANTIC Hotel Lübeck', 'Schmiedestraße 9-15, 23552 Lübeck, Germany', 'HOSTEL'],
  ['ATLANTIC Hotel Lübeck', 'Schmiedestraße 9-15, 10115 Berlin, Germany', 'HOTEL'],
  ['The Layhead B&B', 'Fischstraße 999, 23552 Lübeck, Germany', 'HOTEL'],
  ['The Layhead B&B', 'Fischstraße, 23552 Lübeck, Germany', 'HOTEL'],
  ['The Layhead B&B', 'Fischstraße 22, 23552 Lübeck, Germany', 'HOSTEL'],
  ['The Layhead B&B', 'Fischstraße 22, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Jensen am Holstentor', 'An der Obertrave 999, 23552 Lübeck, Germany', 'HOTEL'],
  ['Hotel Jensen am Holstentor', 'An der Obertrave, 23552 Lübeck, Germany', 'HOTEL'],
  ['Hotel Jensen am Holstentor', 'An der Obertrave 4, 23552 Lübeck, Germany', 'HOSTEL'],
  ['Hotel Jensen am Holstentor', 'An der Obertrave 4, 10115 Berlin, Germany', 'HOTEL'],
  ['Anno 1216', 'Alfstraße 999, 23552 Lübeck, Germany', 'HOTEL'],
  ['Anno 1216', 'Alfstraße, 23552 Lübeck, Germany', 'HOTEL'],
  ['Anno 1216', 'Alfstraße 38, 23552 Lübeck, Germany', 'HOSTEL'],
  ['Anno 1216', 'Alfstraße 38, 10115 Berlin, Germany', 'HOTEL'],
  ['DJH Jugendherberge Lübeck "Altstadt"', 'Mengstraße 999, 23552 Lübeck, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Lübeck "Altstadt"', 'Mengstraße, 23552 Lübeck, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Lübeck "Altstadt"', 'Mengstraße 33, 23552 Lübeck, Germany', 'HOTEL'],
  ['DJH Jugendherberge Lübeck "Altstadt"', 'Mengstraße 33, 10115 Berlin, Germany', 'HOSTEL'],
  ['Radisson Blu Senator Hotel', 'Willy-Brandt-Allee 999, 23554 Lübeck, Germany', 'HOTEL'],
  ['Radisson Blu Senator Hotel', 'Willy-Brandt-Allee, 23554 Lübeck, Germany', 'HOTEL'],
  ['Radisson Blu Senator Hotel', 'Willy-Brandt-Allee 6, 23554 Lübeck, Germany', 'HOSTEL'],
  ['Radisson Blu Senator Hotel', 'Willy-Brandt-Allee 6, 10115 Berlin, Germany', 'HOTEL'],
  ['Klassik Altstadt Hotel', 'Fischergrube 999, 23552 Lübeck, Germany', 'HOTEL'],
  ['Klassik Altstadt Hotel', 'Fischergrube, 23552 Lübeck, Germany', 'HOTEL'],
  ['Klassik Altstadt Hotel', 'Fischergrube 52, 23552 Lübeck, Germany', 'HOSTEL'],
  ['Klassik Altstadt Hotel', 'Fischergrube 52, 10115 Berlin, Germany', 'HOTEL'],
  ['schickSAAL', 'Clemensstraße 999, 23552 Lübeck, Germany', 'HOSTEL'],
  ['schickSAAL', 'Clemensstraße, 23552 Lübeck, Germany', 'HOSTEL'],
  ['schickSAAL', 'Clemensstraße 7, 23552 Lübeck, Germany', 'HOTEL'],
  ['schickSAAL', 'Clemensstraße 7, 10115 Berlin, Germany', 'HOSTEL'],
  ['Park Inn', 'Willy-Brandt-Allee 999, 23554 Lübeck, Germany', 'HOTEL'],
  ['Park Inn', 'Willy-Brandt-Allee, 23554 Lübeck, Germany', 'HOTEL'],
  ['Park Inn', 'Willy-Brandt-Allee 1-5, 23554 Lübeck, Germany', 'HOSTEL'],
  ['Park Inn', 'Willy-Brandt-Allee 1-5, 10115 Berlin, Germany', 'HOTEL'],
  ["Hotel Fisher's Loft", 'Fischergrube 999, 23552 Lübeck, Germany', 'HOTEL'],
  ["Hotel Fisher's Loft", 'Fischergrube, 23552 Lübeck, Germany', 'HOTEL'],
  ["Hotel Fisher's Loft", 'Fischergrube 83, 23552 Lübeck, Germany', 'HOSTEL'],
  ["Hotel Fisher's Loft", 'Fischergrube 83, 10115 Berlin, Germany', 'HOTEL'],
  ['KO15', 'Koberg 999, 23552 Lübeck, Germany', 'HOTEL'],
  ['KO15', 'Koberg, 23552 Lübeck, Germany', 'HOTEL'],
  ['KO15', 'Koberg 12-15, 23552 Lübeck, Germany', 'HOSTEL'],
  ['KO15', 'Koberg 12-15, 10115 Berlin, Germany', 'HOTEL'],
])(
  'rejects a wrong Kiel or Lübeck property identity: %s %s %s',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'Hampton by Hilton Kiel',
    formattedAddress: 'Exerzierplatz 5, 24103 Kiel, Germany',
    file: 'Hampton by Hilton in Kiel bei Nacht .jpg',
    author: 'Michael Brandtner',
    license: 'CC BY-SA 4.0',
    directory: '8/8a',
  },
  {
    name: 'Atlantic Hotel',
    formattedAddress: 'Raiffeisenstraße 2, 24103 Kiel, Germany',
    file: 'Kiel IMG 3774 atlantic hotel.JPG',
    author: 'Bjoertvedt',
    license: 'CC BY-SA 3.0',
    directory: '2/23',
  },
  {
    name: 'Hotel Berliner Hof by Coffee Fellows Hotels',
    formattedAddress: 'Ringstraße 6, 24103 Kiel, Germany',
    file: 'In der Ringstraße (09) (53149945636).jpg',
    author: 'Rüdiger Stehn',
    license: 'CC BY-SA 2.0',
    directory: '8/8b',
  },
  {
    name: 'Me and All Hotel Kiel',
    formattedAddress: 'Kaistraße 80, 24114 Kiel, Germany',
    file: 'Me and all hotels in Kiel.jpg',
    author: 'simmmox',
    license: 'CC BY-SA 4.0',
    directory: '4/4b',
  },
  {
    name: 'Motel One Lübeck',
    formattedAddress: 'Schüsselbuden 15, 23552 Lübeck, Germany',
    file: 'Motel One HL 3688.jpg',
    author: 'Kresspahl',
    license: 'CC BY-SA 4.0',
    directory: '9/98',
  },
  {
    name: 'Anno 1216',
    formattedAddress: 'Alfstraße 38, 23552 Lübeck, Germany',
    file: 'Hotel anno 1216, Alfstraße 38 in Lübeck (1).jpg',
    author: 'Pauli-Pirat',
    license: 'CC BY-SA 4.0',
    directory: '5/50',
  },
  {
    name: 'Radisson Blu Senator Hotel',
    formattedAddress: 'Willy-Brandt-Allee 6, 23554 Lübeck, Germany',
    file: 'Lübeck, das Radisson Blu Senator Hotel.JPG',
    author: 'Dguendel',
    license: 'CC BY 4.0',
    directory: '6/60',
  },
  {
    name: 'KO15',
    formattedAddress: 'Koberg 12-15, 23552 Lübeck, Germany',
    file: 'Koberg 12 Lübeck 2021-08-20 4.jpg',
    author: 'Z thomas',
    license: 'CC BY-SA 4.0',
    directory: '2/26',
  },
])(
  'checks credited Commons metadata for $name',
  async ({ name, formattedAddress, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

// Snapshot the current Potsdam and Trier provider listings, including ineligible accommodation types.
it.each([
  [
    'Altstadt Pension',
    'Altstadt Pension, Charlottenstraße 89, 14467 Potsdam, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Kleines Glück',
    'Kleines Glück, Gutenbergstraße 85, 14467 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Apartmenthaus zum Hofmaler',
    'Apartmenthaus zum Hofmaler, Gutenbergstraße 78, 14467 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Le doux Souvenir',
    'Le doux Souvenir, Friedrich-Ebert-Straße 88, 14467 Potsdam, Germany',
    'HOTEL',
    null,
    'https://le-doux-souvenir.de/en/',
  ],
  [
    'Hotel zum Hofmaler',
    'Hotel zum Hofmaler, Gutenbergstraße 73, 14467 Potsdam, Germany',
    'HOTEL',
    'Gutenbergstrasse 73 Potsdam.jpg',
    'https://hofmaler-hotel-potsdam.de/kontakt/',
  ],
  ["jad's", "jad's, Benkertstraße 19, 14467 Potsdam, Germany", 'SHORT_TERM_RENTAL', null, null],
  [
    'Gästehaus Urban',
    'Gästehaus Urban, Charlottenstraße 97, 14467 Potsdam, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Das Grüne Apartment der Mitte',
    'Das Grüne Apartment der Mitte, Charlottenstraße 98, 14467 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Apartmenthaus im Holländischen Viertel',
    'Apartmenthaus im Holländischen Viertel, Mittelstraße 29, 14467 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Kornblume',
    'Kornblume, Hebbelstraße 56, 14467 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Design Apartments Potsdam',
    'Design Apartments Potsdam, Kurfürstenstraße 15, 14467 Potsdam, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Am Kanal 15, 14467 Potsdam, Germany',
    'HOTEL',
    null,
    'https://www.ihg.com/holidayinnexpress/hotels/gb/en/potsdam/xxpsd/hoteldetail',
  ],
  [
    'Altstadt Hotel',
    'Altstadt Hotel, Dortustraße 9, 14467 Potsdam, Germany',
    'HOTEL',
    'Potsdam Dortustraße 9 621.jpg',
    'https://altstadt-hotel-potsdam.de/kontakt/',
  ],
  [
    'Altstadt Hotel',
    'Altstadt Hotel, Dortustraße 10, 14467 Potsdam, Germany',
    'HOTEL',
    'Potsdam Dortustraße 9 621.jpg',
    'https://altstadt-hotel-potsdam.de/kontakt/',
  ],
  [
    'Hotel Walhalla',
    'Hotel Walhalla, Dortustraße 5, 14467 Potsdam, Germany',
    'HOTEL',
    'Dortustraße 5 09-2012.jpg',
    'https://walhalla-potsdam.de/kontakt/',
  ],
  [
    'cosa apart',
    'cosa apart, Lindenstraße 58, 14467 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Ferienapartement Potsdam',
    'Ferienapartement Potsdam, Lindenstraße 65, 14467 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hotel am Jägertor',
    'Hotel am Jägertor, Hegelallee 11, 14467 Potsdam, Germany',
    'HOTEL',
    '20231217 xl 1219-Hotel am Jägertor.jpg',
    'https://www.potsdam-hotel-am-jaegertor.de/en/contact',
  ],
  [
    'Bett-Point',
    'Bett-Point, Friedrich-Ebert-Straße 78, 14469 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Pension am Holländischen Viertel',
    'Pension am Holländischen Viertel, Leiblstraße 12, 14467 Potsdam, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Boarding-House Lindenstraße',
    'Boarding-House Lindenstraße, Lindenstraße 41, 14467 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Pension Sanssouci Holidays',
    'Pension Sanssouci Holidays, Hegelallee 17, 14467 Potsdam, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Boarding Haus Potsdam',
    'Boarding Haus Potsdam, Helene-Lange-Straße 18/18a, 14469 Potsdam, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hotel am Großen Waisenhaus',
    'Hotel am Großen Waisenhaus, Lindenstraße 29, 14467 Potsdam, Germany',
    'HOTEL',
    null,
    'https://hotelwaisenhaus.de/kontakt-anreise/',
  ],
  ['Z&B Hotel', 'Z&B Hotel, Simeonstraße 1, 54290 Trier, Germany', 'HOTEL', null, null],
  [
    'Hotel Porta Nigra Victus',
    'Hotel Porta Nigra Victus, Porta-Nigra-Platz 6, 54290 Trier, Germany',
    'HOTEL',
    'Roemischer Kaiser Hotel (3756413954).jpg',
    'https://porta-nigra-victus.de/kontakt/',
  ],
  [
    'Mercure',
    'Mercure, Porta-Nigra-Platz 1, 54292 Trier, Germany',
    'HOTEL',
    '2010-Mercure-Hotel-Spielbank-Trier.jpg',
    'https://all.accor.com/hotel/5356/index.de.shtml',
  ],
  [
    'Altstadt Hotel',
    'Altstadt Hotel, Christophstraße 27, 54290 Trier, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Porta Nigra',
    'Hotel Porta Nigra, Paulinstraße 7, 54292 Trier, Germany',
    'HOTEL',
    null,
    'https://hotel-portanigra.de/',
  ],
  ['Casa Chiara', 'Casa Chiara, Engelstraße 8, 54292 Trier, Germany', 'HOTEL', null, null],
  [
    'Hotel Paulin',
    'Hotel Paulin, Paulinstraße 13, 54292 Trier, Germany',
    'HOTEL',
    null,
    'https://www.hotel-paulin-trier.de/contact/?lang=en',
  ],
  [
    'Romantikhotel zur Glocke',
    'Romantikhotel zur Glocke, Glockenstraße 11, 54290 Trier, Germany',
    'HOTEL',
    'Trier, Gebäude Glockenstraße 11 20260222.jpg',
    'https://www.romantikhotel-zur-glocke.de/en/contact/contact-persons/',
  ],
  [
    'Gästehaus NADABEI',
    'Gästehaus NADABEI, Moselstraße 9-10, 54290 Trier, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    "Rick's City Hotel",
    "Rick's City Hotel, Stockplatz 1, 54290 Trier, Germany",
    'HOTEL',
    null,
    null,
  ],
  [
    'Astoria Hotel',
    'Astoria Hotel, Bruchhausenstraße 4, 54290 Trier, Germany',
    'HOTEL',
    null,
    'https://www.astoria-hotel.de/contact/?lang=en',
  ],
  [
    'Kolpinghaus Warsberger Hof',
    'Kolpinghaus Warsberger Hof, Dietrichstraße 42, 54290 Trier, Germany',
    'HOSTEL',
    null,
    'https://kolpinghaus-warsberger-hof.de/kontakt-anfahrt/',
  ],
  [
    'Hotel Frankenturm',
    'Hotel Frankenturm, Dietrichstraße 3, 54290 Trier, Germany',
    'HOTEL',
    null,
    'https://www.restaurant-frankenturm-trier.de/kontakt',
  ],
  [
    'ante porta - DAS STADTHOTEL',
    'ante porta - DAS STADTHOTEL, Paulinstraße 66, 54292 Trier, Germany',
    'HOTEL',
    null,
    'https://hotel-anteporta.de/kontakt/',
  ],
  [
    'Hotel Deutschherrenhof',
    'Hotel Deutschherrenhof, Deutschherrenstraße 32, 54290 Trier, Germany',
    'HOTEL',
    'Trier, Hotel Deutschherrenhof 20221117.jpg',
    null,
  ],
  [
    'Park Plaza Hotel Trier',
    'Park Plaza Hotel Trier, Nikolaus-Koch-Platz 1, 54290 Trier, Germany',
    'HOTEL',
    null,
    'https://www.radissonhotels.com/en-us/hotels/park-plaza-trier/contact',
  ],
  [
    'Gästehaus Barmherzigen Brüder Trier',
    'Gästehaus Barmherzigen Brüder Trier, Nordallee 1, 54292 Trier, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  ['Hotel Vinum', 'Hotel Vinum, Bahnhofsplatz 7, 54292 Trier, Germany', 'HOTEL', null, null],
  [
    'Ferienwohnung Große Eulenpfütz',
    'Ferienwohnung Große Eulenpfütz, Große Eulenpfütz 5, 54290 Trier, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Ferienwohnung An der Schellenmauer',
    'Ferienwohnung An der Schellenmauer, Mustorstraße 7, 54290 Trier, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  ['MEA Hotel', 'MEA Hotel, Hosenstraße, 54290 Trier, Germany', 'HOTEL', null, null],
  [
    'Evergreen Hostel',
    'Evergreen Hostel, Gartenfeldstraße 7, 54295 Trier, Germany',
    'HOSTEL',
    null,
    null,
  ],
  [
    'Aulmann',
    'Aulmann, Jakobsspitälchen 1, 54290 Trier, Germany',
    'HOTEL',
    null,
    'https://www.stadthotel.me/anfahrt',
  ],
  [
    'B&B Hotel Trier',
    'B&B Hotel Trier, Güterstraße 66, 54295 Trier, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/en/hotel/trier',
  ],
])(
  'matches the reviewed Potsdam or Trier listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

it.each([
  ['Le doux Souvenir', 'Friedrich-Ebert-Straße 999, 14467 Potsdam, Germany', 'HOTEL'],
  ['Le doux Souvenir', 'Friedrich-Ebert-Straße, 14467 Potsdam, Germany', 'HOTEL'],
  [
    'Le doux Souvenir',
    'Le doux Souvenir, Friedrich-Ebert-Straße 88, 14467 Potsdam, Germany',
    'HOSTEL',
  ],
  ['Le doux Souvenir', 'Friedrich-Ebert-Straße 88, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel zum Hofmaler', 'Gutenbergstraße 999, 14467 Potsdam, Germany', 'HOTEL'],
  ['Hotel zum Hofmaler', 'Gutenbergstraße, 14467 Potsdam, Germany', 'HOTEL'],
  [
    'Hotel zum Hofmaler',
    'Hotel zum Hofmaler, Gutenbergstraße 73, 14467 Potsdam, Germany',
    'HOSTEL',
  ],
  ['Hotel zum Hofmaler', 'Gutenbergstraße 73, 10115 Berlin, Germany', 'HOTEL'],
  ['Holiday Inn Express', 'Am Kanal 999, 14467 Potsdam, Germany', 'HOTEL'],
  ['Holiday Inn Express', 'Am Kanal, 14467 Potsdam, Germany', 'HOTEL'],
  ['Holiday Inn Express', 'Holiday Inn Express, Am Kanal 15, 14467 Potsdam, Germany', 'HOSTEL'],
  ['Holiday Inn Express', 'Am Kanal 15, 10115 Berlin, Germany', 'HOTEL'],
  ['Altstadt Hotel', 'Dortustraße 999, 14467 Potsdam, Germany', 'HOTEL'],
  ['Altstadt Hotel', 'Dortustraße, 14467 Potsdam, Germany', 'HOTEL'],
  ['Altstadt Hotel', 'Altstadt Hotel, Dortustraße 9, 14467 Potsdam, Germany', 'HOSTEL'],
  ['Altstadt Hotel', 'Dortustraße 9, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Walhalla', 'Dortustraße 999, 14467 Potsdam, Germany', 'HOTEL'],
  ['Hotel Walhalla', 'Dortustraße, 14467 Potsdam, Germany', 'HOTEL'],
  ['Hotel Walhalla', 'Hotel Walhalla, Dortustraße 5, 14467 Potsdam, Germany', 'HOSTEL'],
  ['Hotel Walhalla', 'Dortustraße 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel am Jägertor', 'Hegelallee 999, 14467 Potsdam, Germany', 'HOTEL'],
  ['Hotel am Jägertor', 'Hegelallee, 14467 Potsdam, Germany', 'HOTEL'],
  ['Hotel am Jägertor', 'Hotel am Jägertor, Hegelallee 11, 14467 Potsdam, Germany', 'HOSTEL'],
  ['Hotel am Jägertor', 'Hegelallee 11, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel am Großen Waisenhaus', 'Lindenstraße 999, 14467 Potsdam, Germany', 'HOTEL'],
  ['Hotel am Großen Waisenhaus', 'Lindenstraße, 14467 Potsdam, Germany', 'HOTEL'],
  [
    'Hotel am Großen Waisenhaus',
    'Hotel am Großen Waisenhaus, Lindenstraße 29, 14467 Potsdam, Germany',
    'HOSTEL',
  ],
  ['Hotel am Großen Waisenhaus', 'Lindenstraße 29, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Porta Nigra Victus', 'Porta-Nigra-Platz 999, 54290 Trier, Germany', 'HOTEL'],
  ['Hotel Porta Nigra Victus', 'Porta-Nigra-Platz, 54290 Trier, Germany', 'HOTEL'],
  [
    'Hotel Porta Nigra Victus',
    'Hotel Porta Nigra Victus, Porta-Nigra-Platz 6, 54290 Trier, Germany',
    'HOSTEL',
  ],
  ['Hotel Porta Nigra Victus', 'Porta-Nigra-Platz 6, 10115 Berlin, Germany', 'HOTEL'],
  ['Mercure', 'Porta-Nigra-Platz 999, 54292 Trier, Germany', 'HOTEL'],
  ['Mercure', 'Porta-Nigra-Platz, 54292 Trier, Germany', 'HOTEL'],
  ['Mercure', 'Mercure, Porta-Nigra-Platz 1, 54292 Trier, Germany', 'HOSTEL'],
  ['Mercure', 'Porta-Nigra-Platz 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Porta Nigra', 'Paulinstraße 999, 54292 Trier, Germany', 'HOTEL'],
  ['Hotel Porta Nigra', 'Paulinstraße, 54292 Trier, Germany', 'HOTEL'],
  ['Hotel Porta Nigra', 'Hotel Porta Nigra, Paulinstraße 7, 54292 Trier, Germany', 'HOSTEL'],
  ['Hotel Porta Nigra', 'Paulinstraße 7, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Paulin', 'Paulinstraße 999, 54292 Trier, Germany', 'HOTEL'],
  ['Hotel Paulin', 'Paulinstraße, 54292 Trier, Germany', 'HOTEL'],
  ['Hotel Paulin', 'Hotel Paulin, Paulinstraße 13, 54292 Trier, Germany', 'HOSTEL'],
  ['Hotel Paulin', 'Paulinstraße 13, 10115 Berlin, Germany', 'HOTEL'],
  ['Romantikhotel zur Glocke', 'Glockenstraße 999, 54290 Trier, Germany', 'HOTEL'],
  ['Romantikhotel zur Glocke', 'Glockenstraße, 54290 Trier, Germany', 'HOTEL'],
  [
    'Romantikhotel zur Glocke',
    'Romantikhotel zur Glocke, Glockenstraße 11, 54290 Trier, Germany',
    'HOSTEL',
  ],
  ['Romantikhotel zur Glocke', 'Glockenstraße 11, 10115 Berlin, Germany', 'HOTEL'],
  ['Astoria Hotel', 'Bruchhausenstraße 999, 54290 Trier, Germany', 'HOTEL'],
  ['Astoria Hotel', 'Bruchhausenstraße, 54290 Trier, Germany', 'HOTEL'],
  ['Astoria Hotel', 'Astoria Hotel, Bruchhausenstraße 4, 54290 Trier, Germany', 'HOSTEL'],
  ['Astoria Hotel', 'Bruchhausenstraße 4, 10115 Berlin, Germany', 'HOTEL'],
  ['Kolpinghaus Warsberger Hof', 'Dietrichstraße 999, 54290 Trier, Germany', 'HOSTEL'],
  ['Kolpinghaus Warsberger Hof', 'Dietrichstraße, 54290 Trier, Germany', 'HOSTEL'],
  [
    'Kolpinghaus Warsberger Hof',
    'Kolpinghaus Warsberger Hof, Dietrichstraße 42, 54290 Trier, Germany',
    'HOTEL',
  ],
  ['Kolpinghaus Warsberger Hof', 'Dietrichstraße 42, 10115 Berlin, Germany', 'HOSTEL'],
  ['Hotel Frankenturm', 'Dietrichstraße 999, 54290 Trier, Germany', 'HOTEL'],
  ['Hotel Frankenturm', 'Dietrichstraße, 54290 Trier, Germany', 'HOTEL'],
  ['Hotel Frankenturm', 'Hotel Frankenturm, Dietrichstraße 3, 54290 Trier, Germany', 'HOSTEL'],
  ['Hotel Frankenturm', 'Dietrichstraße 3, 10115 Berlin, Germany', 'HOTEL'],
  ['ante porta - DAS STADTHOTEL', 'Paulinstraße 999, 54292 Trier, Germany', 'HOTEL'],
  ['ante porta - DAS STADTHOTEL', 'Paulinstraße, 54292 Trier, Germany', 'HOTEL'],
  [
    'ante porta - DAS STADTHOTEL',
    'ante porta - DAS STADTHOTEL, Paulinstraße 66, 54292 Trier, Germany',
    'HOSTEL',
  ],
  ['ante porta - DAS STADTHOTEL', 'Paulinstraße 66, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Deutschherrenhof', 'Deutschherrenstraße 999, 54290 Trier, Germany', 'HOTEL'],
  ['Hotel Deutschherrenhof', 'Deutschherrenstraße, 54290 Trier, Germany', 'HOTEL'],
  [
    'Hotel Deutschherrenhof',
    'Hotel Deutschherrenhof, Deutschherrenstraße 32, 54290 Trier, Germany',
    'HOSTEL',
  ],
  ['Hotel Deutschherrenhof', 'Deutschherrenstraße 32, 10115 Berlin, Germany', 'HOTEL'],
  ['Park Plaza Hotel Trier', 'Nikolaus-Koch-Platz 999, 54290 Trier, Germany', 'HOTEL'],
  ['Park Plaza Hotel Trier', 'Nikolaus-Koch-Platz, 54290 Trier, Germany', 'HOTEL'],
  [
    'Park Plaza Hotel Trier',
    'Park Plaza Hotel Trier, Nikolaus-Koch-Platz 1, 54290 Trier, Germany',
    'HOSTEL',
  ],
  ['Park Plaza Hotel Trier', 'Nikolaus-Koch-Platz 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Aulmann', 'Jakobsspitälchen 999, 54290 Trier, Germany', 'HOTEL'],
  ['Aulmann', 'Jakobsspitälchen, 54290 Trier, Germany', 'HOTEL'],
  ['Aulmann', 'Aulmann, Jakobsspitälchen 1, 54290 Trier, Germany', 'HOSTEL'],
  ['Aulmann', 'Jakobsspitälchen 1, 10115 Berlin, Germany', 'HOTEL'],
  ['B&B Hotel Trier', 'Güterstraße 999, 54295 Trier, Germany', 'HOTEL'],
  ['B&B Hotel Trier', 'Güterstraße, 54295 Trier, Germany', 'HOTEL'],
  ['B&B Hotel Trier', 'B&B Hotel Trier, Güterstraße 66, 54295 Trier, Germany', 'HOSTEL'],
  ['B&B Hotel Trier', 'Güterstraße 66, 10115 Berlin, Germany', 'HOTEL'],
])(
  'rejects a wrong Potsdam or Trier property identity: %s %s %s',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'Hotel zum Hofmaler',
    formattedAddress: 'Hotel zum Hofmaler, Gutenbergstraße 73, 14467 Potsdam, Germany',
    file: 'Gutenbergstrasse 73 Potsdam.jpg',
    author: 'Clemensfranz',
    license: 'CC BY-SA 3.0',
    directory: 'e/ef',
  },
  {
    name: 'Altstadt Hotel',
    formattedAddress: 'Altstadt Hotel, Dortustraße 9, 14467 Potsdam, Germany',
    file: 'Potsdam Dortustraße 9 621.jpg',
    author: 'GFreihalter',
    license: 'CC BY-SA 4.0',
    directory: '0/0d',
  },
  {
    name: 'Hotel Walhalla',
    formattedAddress: 'Hotel Walhalla, Dortustraße 5, 14467 Potsdam, Germany',
    file: 'Dortustraße 5 09-2012.jpg',
    author: 'Giorgio Michele',
    license: 'CC BY-SA 3.0',
    directory: 'f/f2',
  },
  {
    name: 'Hotel am Jägertor',
    formattedAddress: 'Hotel am Jägertor, Hegelallee 11, 14467 Potsdam, Germany',
    file: '20231217 xl 1219-Hotel am Jägertor.jpg',
    author: 'Molgreen',
    license: 'CC BY-SA 4.0',
    directory: 'b/bb',
  },
  {
    name: 'Hotel Porta Nigra Victus',
    formattedAddress: 'Hotel Porta Nigra Victus, Porta-Nigra-Platz 6, 54290 Trier, Germany',
    file: 'Roemischer Kaiser Hotel (3756413954).jpg',
    author: 'Francisco Anzola',
    license: 'CC BY 2.0',
    directory: '0/0d',
  },
  {
    name: 'Mercure',
    formattedAddress: 'Mercure, Porta-Nigra-Platz 1, 54292 Trier, Germany',
    file: '2010-Mercure-Hotel-Spielbank-Trier.jpg',
    author: 'Gunnar Klack',
    license: 'CC BY-SA 4.0',
    directory: 'e/e4',
  },
  {
    name: 'Romantikhotel zur Glocke',
    formattedAddress: 'Romantikhotel zur Glocke, Glockenstraße 11, 54290 Trier, Germany',
    file: 'Trier, Gebäude Glockenstraße 11 20260222.jpg',
    author: 'P170',
    license: 'CC BY-SA 4.0',
    directory: '1/1c',
  },
  {
    name: 'Hotel Deutschherrenhof',
    formattedAddress: 'Hotel Deutschherrenhof, Deutschherrenstraße 32, 54290 Trier, Germany',
    file: 'Trier, Hotel Deutschherrenhof 20221117.jpg',
    author: 'P170',
    license: 'CC BY-SA 4.0',
    directory: '7/71',
  },
])(
  'checks Potsdam or Trier credited Commons metadata for $name',
  async ({ name, formattedAddress, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

// Reviewed Würzburg and Bamberg provider snapshots, including unsupported property types.
it.each([
  [
    'Hotel Zum Winzermännle',
    'Hotel Zum Winzermännle, Domstraße 32, 97070 Würzburg, Germany',
    'HOTEL',
    'Hotel Zum Winzermännle.jpg',
    null,
  ],
  [
    'The Barthels Boutique',
    'The Barthels Boutique, Martinstraße 21, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://thebarthels.de/kontakt-buchung/',
  ],
  ['Motel One', 'Motel One, Paradeplatz, 97070 Würzburg, Germany', 'HOTEL', null, null],
  [
    'Chase Appartments',
    'Chase Appartments, Bockgasse 3, 97070 Würzburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Franziskaner',
    'Franziskanerplatz 2, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-franziskaner.de/en/',
  ],
  [
    'Greifensteiner Hof',
    'Greifensteiner Hof, Dettelbachergasse 2, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://greifensteiner-hof.de/kontakt-anfahrt/',
  ],
  [
    'Hotel Rebstock',
    'Hotel Rebstock, Neubaustraße 7, 97070 Würzburg, Germany',
    'HOTEL',
    'Hotel Rebstock Würzburg.jpg',
    'https://www.rebstock.com/contact.html',
  ],
  [
    'Alter Kranen',
    'Alter Kranen, Kärrnergasse 11, 97070 Würzburg, Germany',
    'HOTEL',
    'Hotel Alter Kranen Würzburg.jpg',
    'https://hotel-alter-kranen.de/en/imprint.html',
  ],
  [
    'Hotel Urlaub',
    'Hotel Urlaub, Bronnbachergasse 4, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Dortmunder Hof',
    'Hotel Dortmunder Hof, Innerer Graben 22, 97070 Würzburg, Germany',
    'HOTEL',
    'Hotel Dortmunder Hof.jpg',
    'https://hotel-dortmunder-hof.de/Startseite/',
  ],
  [
    'Till Eulenspiegel',
    'Till Eulenspiegel, Sanderstraße 1a, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-till-eulenspiegel.de/index.php/kontakt-anreise',
  ],
  [
    'Altstadt Hotel',
    'Altstadt Hotel, Theaterstraße 7, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'City Partner Hotel Strauss',
    'City Partner Hotel Strauss, Juliuspromenade 5, 97070 Würzburg, Germany',
    'HOTEL',
    'Hotel Strauss Würzburg.jpg',
    'https://www.hotel-strauss.de/en/contact.htm',
  ],
  ['Schönleber', 'Schönleber, Theaterstraße 5, 97070 Würzburg, Germany', 'HOTEL', null, null],
  [
    'Residence',
    'Residence, Juliuspromenade 1, 97070 Würzburg, Germany',
    'HOTEL',
    'Hotel Residence Würzburg.jpg',
    'https://www.residence-wuerzburg.de/en/contact',
  ],
  [
    'Central Hotel',
    'Central Hotel, Koellikerstraße 1, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://centralhotel-wuerzburg.com/en/contact/',
  ],
  [
    'Würzburger Hof',
    'Würzburger Hof, Barbarossaplatz 2, 97070 Würzburg, Germany',
    'HOTEL',
    'Hotel Würzbuger Hof.jpg',
    'https://hotel-wuerzburgerhof.de/en/',
  ],
  [
    'Hotel Barbarossa',
    'Hotel Barbarossa, Theaterstraße 2, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Zum Walfisch',
    'Zum Walfisch, Am Pleidenturm 5, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-walfisch.de/en/the-approach/',
  ],
  [
    'Hotel Kunterbunt',
    'Hotel Kunterbunt, Textorstraße 17, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-kunterbunt.de/',
  ],
  [
    'Vier Jahreszeiten',
    'Vier Jahreszeiten, Haugerpfarrgasse 3, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://vierjahreszeiten-wuerzburg.de/',
  ],
  [
    'Boutique Hotel CANEL',
    'Boutique Hotel CANEL, Pleichertorstraße 8, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-canel.de/kontakt/',
  ],
  [
    'City Hotel Würzburg',
    'City Hotel Würzburg, Semmelstraße 28+30, 97070 Würzburg, Germany',
    'HOTEL',
    null,
    'https://cityhotel-wuerzburg.de/en/contact',
  ],
  [
    'Hotel Stadt Mainz',
    'Hotel Stadt Mainz, Semmelstraße 39, 97070 Würzburg, Germany',
    'HOTEL',
    '20230105 Hotel Zur Stadt Mainz.jpg',
    'https://www.hotel-zurstadtmainz.de/',
  ],
  [
    'Hotel Casa Italia',
    'Hotel Casa Italia, Dominikanerstraße 3, 96049 Bamberg, Germany',
    'HOTEL',
    'Bamberg, Dominikanerstraße 3, 20150925, 001.jpg',
    null,
  ],
  [
    'Hoy Bamberg Boutique Hotel',
    'Hoy Bamberg Boutique Hotel, Schranne 1, 96049 Bamberg, Germany',
    'HOTEL',
    'Bamberg, Schranne 1-20170103-001.jpg',
    'https://hoy-hotel.de/en/contact/',
  ],
  [
    'Little Venezia',
    'Little Venezia, Herrenstraße 2, 96049 Bamberg, Germany',
    'HOTEL',
    null,
    'https://www.little-venezia.de/',
  ],
  [
    'Altstadt Hotel Weierich',
    'Altstadt Hotel Weierich, Lugbank 5, 96049 Bamberg, Germany',
    'HOTEL',
    'Bamberg, Lugbank 5-20170103-001.jpg',
    'https://hotel-weierich.de/kontakt/',
  ],
  [
    'Alt Ringlein',
    'Alt Ringlein, Dominikanerstraße 9, 96049 Bamberg, Germany',
    'HOTEL',
    'Bamberg, Dominikanerstraße 9-20170102-001.jpg',
    'https://www.alt-ringlein.com/hotel/',
  ],
  [
    'Hotel Palais Schrottenberg',
    'Hotel Palais Schrottenberg, Kasernstraße 1, 96049 Bamberg, Germany',
    'HOTEL',
    'Bamberg, Kasernstraße 1-20170102-001.jpg',
    'https://palais-schrottenberg.de/index.php/en/contact.html',
  ],
  ['Domherrenhof', 'Domherrenhof, Karolinenstraße 24, 96049 Bamberg, Germany', 'HOTEL', null, null],
  [
    'Alt Bamberg',
    'Alt Bamberg, Habergasse 11, 96047 Bamberg, Germany',
    'HOTEL',
    'Habergasse 11 Bamberg 20190830 001.jpg',
    'https://www.hotel-alt-bamberg.de/kontakt-anreise',
  ],
  [
    'Hotel Am Dom',
    'Hotel Am Dom, Katzenberg 5, 96049 Bamberg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-am-dom.com/kontakt-anreise',
  ],
  [
    'Graupner',
    'Graupner, Lange Straße 5, 96047 Bamberg, Germany',
    'HOTEL',
    null,
    'https://hotel-graupner.de/kontakt-anfahrt/',
  ],
  [
    'Pension General 1',
    'Pension General 1, Generalsgasse 1, 96047 Bamberg, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Zum Schwarzen Stiefel',
    'Zum Schwarzen Stiefel, Obere Sandstraße 12, 96049 Bamberg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Wilde Rose',
    'Wilde Rose, Keßlerstraße 7, 96047 Bamberg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-wilde-rose.de/index.php/en/contact-en',
  ],
  [
    'Hotel Martin am Dom',
    'Hotel Martin am Dom, Vorderer Bach 4, 96049 Bamberg, Germany',
    'HOTEL',
    'Bamberg Vorderer Bach4 Barockhotel.jpg',
    'https://www.hotel-martin-bamberg.de/',
  ],
  [
    'Hotel Le Baldinger',
    'Hotel Le Baldinger, Lange Straße 22, 96047 Bamberg, Germany',
    'HOTEL',
    null,
    'https://lebaldinger.de/?lang=en',
  ],
  [
    'Hotel Villa Geyerswörth',
    'Hotel Villa Geyerswörth, Geyerswörthstraße 15, 96047 Bamberg, Germany',
    'HOTEL',
    null,
    'https://villageyerswoerth.de/en/requests/',
  ],
  [
    'Hotel Nepomuk',
    'Hotel Nepomuk, Obere Mühlbrücke 5, 96049 Bamberg, Germany',
    'HOTEL',
    'Bamberg, Obere Mühlbrücke 5-20161114-001.jpg',
    'https://www.hotel-nepomuk.de/en/kontakt-info',
  ],
  [
    'Altstadthotel Molitor',
    'Altstadthotel Molitor, Obere Mühlbrücke 2, 96049 Bamberg, Germany',
    'HOTEL',
    'Bamberg, Obere Mühlbrücke 2-20161114-001.jpg',
    'https://www.hotel-molitor-bamberg.de/',
  ],
  [
    'Ibis',
    'Ibis, Theatergassen 10, 96047 Bamberg, Germany',
    'HOTEL',
    null,
    'https://www.ibis-bamberg.de/en/',
  ],
  [
    'Ibis Styles Bamberg',
    'Ibis Styles Bamberg, Lange Straße 29, 96047 Bamberg, Germany',
    'HOTEL',
    null,
    'https://www.accor-ena-groups.com/en/hotel/ibis-styles-bamberg/',
  ],
  [
    'Ferienwohnung Bamberg Ambiente Klein Venedig',
    'Ferienwohnung Bamberg Ambiente Klein Venedig, Fischerei 27, 96047 Bamberg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'wohnbar',
    'wohnbar, Stangsstraße 3, 96047 Bamberg, Germany',
    'HOTEL',
    null,
    'https://www.wohnbar-bamberg.de/',
  ],
  [
    'Gästehaus Hölle 13',
    'Gästehaus Hölle 13, Hölle 13, 96049 Bamberg, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Romantik Hotel Restaurant Weinhaus Messerschmitt',
    'Romantik Hotel Restaurant Weinhaus Messerschmitt, Lange Straße 41, 96047 Bamberg, Germany',
    'HOTEL',
    'Bamberg, Lange Straße 41-20170103-001.jpg',
    'https://hotel-messerschmitt.de/impressum/',
  ],
])(
  'matches the reviewed Würzburg or Bamberg listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['Hotel Zum Winzermännle', 'Domstraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Hotel Zum Winzermännle', 'Domstraße, 97070 Würzburg, Germany', 'HOTEL'],
  [
    'Hotel Zum Winzermännle',
    'Hotel Zum Winzermännle, Domstraße 32, 97070 Würzburg, Germany',
    'HOSTEL',
  ],
  ['Hotel Zum Winzermännle', 'Domstraße 32, 10115 Berlin, Germany', 'HOTEL'],
  ['The Barthels Boutique', 'Martinstraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['The Barthels Boutique', 'Martinstraße, 97070 Würzburg, Germany', 'HOTEL'],
  [
    'The Barthels Boutique',
    'The Barthels Boutique, Martinstraße 21, 97070 Würzburg, Germany',
    'HOSTEL',
  ],
  ['The Barthels Boutique', 'Martinstraße 21, 10115 Berlin, Germany', 'HOTEL'],
  ['Franziskaner', 'Franziskanerplatz 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Franziskaner', 'Franziskanerplatz, 97070 Würzburg, Germany', 'HOTEL'],
  ['Franziskaner', 'Franziskanerplatz 2, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Franziskaner', 'Franziskanerplatz 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Greifensteiner Hof', 'Dettelbachergasse 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Greifensteiner Hof', 'Dettelbachergasse, 97070 Würzburg, Germany', 'HOTEL'],
  [
    'Greifensteiner Hof',
    'Greifensteiner Hof, Dettelbachergasse 2, 97070 Würzburg, Germany',
    'HOSTEL',
  ],
  ['Greifensteiner Hof', 'Dettelbachergasse 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Rebstock', 'Neubaustraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Hotel Rebstock', 'Neubaustraße, 97070 Würzburg, Germany', 'HOTEL'],
  ['Hotel Rebstock', 'Hotel Rebstock, Neubaustraße 7, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Hotel Rebstock', 'Neubaustraße 7, 10115 Berlin, Germany', 'HOTEL'],
  ['Alter Kranen', 'Kärrnergasse 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Alter Kranen', 'Kärrnergasse, 97070 Würzburg, Germany', 'HOTEL'],
  ['Alter Kranen', 'Alter Kranen, Kärrnergasse 11, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Alter Kranen', 'Kärrnergasse 11, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Dortmunder Hof', 'Innerer Graben 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Hotel Dortmunder Hof', 'Innerer Graben, 97070 Würzburg, Germany', 'HOTEL'],
  [
    'Hotel Dortmunder Hof',
    'Hotel Dortmunder Hof, Innerer Graben 22, 97070 Würzburg, Germany',
    'HOSTEL',
  ],
  ['Hotel Dortmunder Hof', 'Innerer Graben 22, 10115 Berlin, Germany', 'HOTEL'],
  ['Till Eulenspiegel', 'Sanderstraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Till Eulenspiegel', 'Sanderstraße, 97070 Würzburg, Germany', 'HOTEL'],
  ['Till Eulenspiegel', 'Till Eulenspiegel, Sanderstraße 1a, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Till Eulenspiegel', 'Sanderstraße 1a, 10115 Berlin, Germany', 'HOTEL'],
  ['City Partner Hotel Strauss', 'Juliuspromenade 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['City Partner Hotel Strauss', 'Juliuspromenade, 97070 Würzburg, Germany', 'HOTEL'],
  [
    'City Partner Hotel Strauss',
    'City Partner Hotel Strauss, Juliuspromenade 5, 97070 Würzburg, Germany',
    'HOSTEL',
  ],
  ['City Partner Hotel Strauss', 'Juliuspromenade 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Residence', 'Juliuspromenade 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Residence', 'Juliuspromenade, 97070 Würzburg, Germany', 'HOTEL'],
  ['Residence', 'Residence, Juliuspromenade 1, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Residence', 'Juliuspromenade 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Central Hotel', 'Koellikerstraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Central Hotel', 'Koellikerstraße, 97070 Würzburg, Germany', 'HOTEL'],
  ['Central Hotel', 'Central Hotel, Koellikerstraße 1, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Central Hotel', 'Koellikerstraße 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Würzburger Hof', 'Barbarossaplatz 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Würzburger Hof', 'Barbarossaplatz, 97070 Würzburg, Germany', 'HOTEL'],
  ['Würzburger Hof', 'Würzburger Hof, Barbarossaplatz 2, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Würzburger Hof', 'Barbarossaplatz 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Zum Walfisch', 'Am Pleidenturm 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Zum Walfisch', 'Am Pleidenturm, 97070 Würzburg, Germany', 'HOTEL'],
  ['Zum Walfisch', 'Zum Walfisch, Am Pleidenturm 5, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Zum Walfisch', 'Am Pleidenturm 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Kunterbunt', 'Textorstraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Hotel Kunterbunt', 'Textorstraße, 97070 Würzburg, Germany', 'HOTEL'],
  ['Hotel Kunterbunt', 'Hotel Kunterbunt, Textorstraße 17, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Hotel Kunterbunt', 'Textorstraße 17, 10115 Berlin, Germany', 'HOTEL'],
  ['Vier Jahreszeiten', 'Haugerpfarrgasse 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Vier Jahreszeiten', 'Haugerpfarrgasse, 97070 Würzburg, Germany', 'HOTEL'],
  ['Vier Jahreszeiten', 'Vier Jahreszeiten, Haugerpfarrgasse 3, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Vier Jahreszeiten', 'Haugerpfarrgasse 3, 10115 Berlin, Germany', 'HOTEL'],
  ['Boutique Hotel CANEL', 'Pleichertorstraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Boutique Hotel CANEL', 'Pleichertorstraße, 97070 Würzburg, Germany', 'HOTEL'],
  [
    'Boutique Hotel CANEL',
    'Boutique Hotel CANEL, Pleichertorstraße 8, 97070 Würzburg, Germany',
    'HOSTEL',
  ],
  ['Boutique Hotel CANEL', 'Pleichertorstraße 8, 10115 Berlin, Germany', 'HOTEL'],
  ['City Hotel Würzburg', 'Semmelstraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['City Hotel Würzburg', 'Semmelstraße, 97070 Würzburg, Germany', 'HOTEL'],
  [
    'City Hotel Würzburg',
    'City Hotel Würzburg, Semmelstraße 28+30, 97070 Würzburg, Germany',
    'HOSTEL',
  ],
  ['City Hotel Würzburg', 'Semmelstraße 28+30, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Stadt Mainz', 'Semmelstraße 999, 97070 Würzburg, Germany', 'HOTEL'],
  ['Hotel Stadt Mainz', 'Semmelstraße, 97070 Würzburg, Germany', 'HOTEL'],
  ['Hotel Stadt Mainz', 'Hotel Stadt Mainz, Semmelstraße 39, 97070 Würzburg, Germany', 'HOSTEL'],
  ['Hotel Stadt Mainz', 'Semmelstraße 39, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Casa Italia', 'Dominikanerstraße 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Casa Italia', 'Dominikanerstraße, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Casa Italia', 'Hotel Casa Italia, Dominikanerstraße 3, 96049 Bamberg, Germany', 'HOSTEL'],
  ['Hotel Casa Italia', 'Dominikanerstraße 3, 10115 Berlin, Germany', 'HOTEL'],
  ['Hoy Bamberg Boutique Hotel', 'Schranne 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hoy Bamberg Boutique Hotel', 'Schranne, 96049 Bamberg, Germany', 'HOTEL'],
  [
    'Hoy Bamberg Boutique Hotel',
    'Hoy Bamberg Boutique Hotel, Schranne 1, 96049 Bamberg, Germany',
    'HOSTEL',
  ],
  ['Hoy Bamberg Boutique Hotel', 'Schranne 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Little Venezia', 'Herrenstraße 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Little Venezia', 'Herrenstraße, 96049 Bamberg, Germany', 'HOTEL'],
  ['Little Venezia', 'Little Venezia, Herrenstraße 2, 96049 Bamberg, Germany', 'HOSTEL'],
  ['Little Venezia', 'Herrenstraße 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Altstadt Hotel Weierich', 'Lugbank 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Altstadt Hotel Weierich', 'Lugbank, 96049 Bamberg, Germany', 'HOTEL'],
  [
    'Altstadt Hotel Weierich',
    'Altstadt Hotel Weierich, Lugbank 5, 96049 Bamberg, Germany',
    'HOSTEL',
  ],
  ['Altstadt Hotel Weierich', 'Lugbank 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Alt Ringlein', 'Dominikanerstraße 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Alt Ringlein', 'Dominikanerstraße, 96049 Bamberg, Germany', 'HOTEL'],
  ['Alt Ringlein', 'Alt Ringlein, Dominikanerstraße 9, 96049 Bamberg, Germany', 'HOSTEL'],
  ['Alt Ringlein', 'Dominikanerstraße 9, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Palais Schrottenberg', 'Kasernstraße 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Palais Schrottenberg', 'Kasernstraße, 96049 Bamberg, Germany', 'HOTEL'],
  [
    'Hotel Palais Schrottenberg',
    'Hotel Palais Schrottenberg, Kasernstraße 1, 96049 Bamberg, Germany',
    'HOSTEL',
  ],
  ['Hotel Palais Schrottenberg', 'Kasernstraße 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Alt Bamberg', 'Habergasse 999, 96047 Bamberg, Germany', 'HOTEL'],
  ['Alt Bamberg', 'Habergasse, 96047 Bamberg, Germany', 'HOTEL'],
  ['Alt Bamberg', 'Alt Bamberg, Habergasse 11, 96047 Bamberg, Germany', 'HOSTEL'],
  ['Alt Bamberg', 'Habergasse 11, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Am Dom', 'Katzenberg 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Am Dom', 'Katzenberg, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Am Dom', 'Hotel Am Dom, Katzenberg 5, 96049 Bamberg, Germany', 'HOSTEL'],
  ['Hotel Am Dom', 'Katzenberg 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Graupner', 'Lange Straße 999, 96047 Bamberg, Germany', 'HOTEL'],
  ['Graupner', 'Lange Straße, 96047 Bamberg, Germany', 'HOTEL'],
  ['Graupner', 'Graupner, Lange Straße 5, 96047 Bamberg, Germany', 'HOSTEL'],
  ['Graupner', 'Lange Straße 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Wilde Rose', 'Keßlerstraße 999, 96047 Bamberg, Germany', 'HOTEL'],
  ['Wilde Rose', 'Keßlerstraße, 96047 Bamberg, Germany', 'HOTEL'],
  ['Wilde Rose', 'Wilde Rose, Keßlerstraße 7, 96047 Bamberg, Germany', 'HOSTEL'],
  ['Wilde Rose', 'Keßlerstraße 7, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Martin am Dom', 'Vorderer Bach 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Martin am Dom', 'Vorderer Bach, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Martin am Dom', 'Hotel Martin am Dom, Vorderer Bach 4, 96049 Bamberg, Germany', 'HOSTEL'],
  ['Hotel Martin am Dom', 'Vorderer Bach 4, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Le Baldinger', 'Lange Straße 999, 96047 Bamberg, Germany', 'HOTEL'],
  ['Hotel Le Baldinger', 'Lange Straße, 96047 Bamberg, Germany', 'HOTEL'],
  ['Hotel Le Baldinger', 'Hotel Le Baldinger, Lange Straße 22, 96047 Bamberg, Germany', 'HOSTEL'],
  ['Hotel Le Baldinger', 'Lange Straße 22, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Villa Geyerswörth', 'Geyerswörthstraße 999, 96047 Bamberg, Germany', 'HOTEL'],
  ['Hotel Villa Geyerswörth', 'Geyerswörthstraße, 96047 Bamberg, Germany', 'HOTEL'],
  [
    'Hotel Villa Geyerswörth',
    'Hotel Villa Geyerswörth, Geyerswörthstraße 15, 96047 Bamberg, Germany',
    'HOSTEL',
  ],
  ['Hotel Villa Geyerswörth', 'Geyerswörthstraße 15, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Nepomuk', 'Obere Mühlbrücke 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Nepomuk', 'Obere Mühlbrücke, 96049 Bamberg, Germany', 'HOTEL'],
  ['Hotel Nepomuk', 'Hotel Nepomuk, Obere Mühlbrücke 5, 96049 Bamberg, Germany', 'HOSTEL'],
  ['Hotel Nepomuk', 'Obere Mühlbrücke 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Altstadthotel Molitor', 'Obere Mühlbrücke 999, 96049 Bamberg, Germany', 'HOTEL'],
  ['Altstadthotel Molitor', 'Obere Mühlbrücke, 96049 Bamberg, Germany', 'HOTEL'],
  [
    'Altstadthotel Molitor',
    'Altstadthotel Molitor, Obere Mühlbrücke 2, 96049 Bamberg, Germany',
    'HOSTEL',
  ],
  ['Altstadthotel Molitor', 'Obere Mühlbrücke 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Ibis', 'Theatergassen 999, 96047 Bamberg, Germany', 'HOTEL'],
  ['Ibis', 'Theatergassen, 96047 Bamberg, Germany', 'HOTEL'],
  ['Ibis', 'Ibis, Theatergassen 10, 96047 Bamberg, Germany', 'HOSTEL'],
  ['Ibis', 'Theatergassen 10, 10115 Berlin, Germany', 'HOTEL'],
  ['Ibis Styles Bamberg', 'Lange Straße 999, 96047 Bamberg, Germany', 'HOTEL'],
  ['Ibis Styles Bamberg', 'Lange Straße, 96047 Bamberg, Germany', 'HOTEL'],
  ['Ibis Styles Bamberg', 'Ibis Styles Bamberg, Lange Straße 29, 96047 Bamberg, Germany', 'HOSTEL'],
  ['Ibis Styles Bamberg', 'Lange Straße 29, 10115 Berlin, Germany', 'HOTEL'],
  ['wohnbar', 'Stangsstraße 999, 96047 Bamberg, Germany', 'HOTEL'],
  ['wohnbar', 'Stangsstraße, 96047 Bamberg, Germany', 'HOTEL'],
  ['wohnbar', 'wohnbar, Stangsstraße 3, 96047 Bamberg, Germany', 'HOSTEL'],
  ['wohnbar', 'Stangsstraße 3, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Romantik Hotel Restaurant Weinhaus Messerschmitt',
    'Lange Straße 999, 96047 Bamberg, Germany',
    'HOTEL',
  ],
  [
    'Romantik Hotel Restaurant Weinhaus Messerschmitt',
    'Lange Straße, 96047 Bamberg, Germany',
    'HOTEL',
  ],
  [
    'Romantik Hotel Restaurant Weinhaus Messerschmitt',
    'Romantik Hotel Restaurant Weinhaus Messerschmitt, Lange Straße 41, 96047 Bamberg, Germany',
    'HOSTEL',
  ],
  [
    'Romantik Hotel Restaurant Weinhaus Messerschmitt',
    'Lange Straße 41, 10115 Berlin, Germany',
    'HOTEL',
  ],
])(
  'rejects unverified Würzburg or Bamberg identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it('matches only the verified City Hotel Würzburg civic number range and locality aliases', () => {
  const name = 'City Hotel Würzburg';
  const address = 'https://cityhotel-wuerzburg.de/en/contact';
  for (const city of ['Würzburg', 'Wuerzburg', 'Wurzburg']) {
    for (const houseNumber of ['28+30', '28-30', '28–30']) {
      const stay = {
        ...hotel,
        name,
        formattedAddress: `Semmelstraße ${houseNumber}, 97070 ${city}, Germany`,
      };
      expect(curatedStayWebsite(stay, 'DE')).toBe(address);
      expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    }
  }
  expect(
    curatedStayWebsite(
      { ...hotel, name, formattedAddress: 'Semmelstraße 28, 97070 Würzburg, Germany' },
      'DE',
    ),
  ).toBeNull();
});
it.each([
  {
    name: 'Hotel Zum Winzermännle',
    formattedAddress: 'Hotel Zum Winzermännle, Domstraße 32, 97070 Würzburg, Germany',
    file: 'Hotel Zum Winzermännle.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    directory: '1/1c',
  },
  {
    name: 'Hotel Rebstock',
    formattedAddress: 'Hotel Rebstock, Neubaustraße 7, 97070 Würzburg, Germany',
    file: 'Hotel Rebstock Würzburg.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    directory: 'b/b6',
  },
  {
    name: 'Alter Kranen',
    formattedAddress: 'Alter Kranen, Kärrnergasse 11, 97070 Würzburg, Germany',
    file: 'Hotel Alter Kranen Würzburg.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    directory: 'e/ea',
  },
  {
    name: 'Hotel Dortmunder Hof',
    formattedAddress: 'Hotel Dortmunder Hof, Innerer Graben 22, 97070 Würzburg, Germany',
    file: 'Hotel Dortmunder Hof.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    directory: '1/1b',
  },
  {
    name: 'City Partner Hotel Strauss',
    formattedAddress: 'City Partner Hotel Strauss, Juliuspromenade 5, 97070 Würzburg, Germany',
    file: 'Hotel Strauss Würzburg.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    directory: 'a/af',
  },
  {
    name: 'Residence',
    formattedAddress: 'Residence, Juliuspromenade 1, 97070 Würzburg, Germany',
    file: 'Hotel Residence Würzburg.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    directory: '9/9a',
  },
  {
    name: 'Würzburger Hof',
    formattedAddress: 'Würzburger Hof, Barbarossaplatz 2, 97070 Würzburg, Germany',
    file: 'Hotel Würzbuger Hof.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    directory: '0/0f',
  },
  {
    name: 'Hotel Stadt Mainz',
    formattedAddress: 'Hotel Stadt Mainz, Semmelstraße 39, 97070 Würzburg, Germany',
    file: '20230105 Hotel Zur Stadt Mainz.jpg',
    author: 'Flocci Nivis',
    license: 'CC BY 4.0',
    directory: '1/14',
  },
  {
    name: 'Hotel Casa Italia',
    formattedAddress: 'Hotel Casa Italia, Dominikanerstraße 3, 96049 Bamberg, Germany',
    file: 'Bamberg, Dominikanerstraße 3, 20150925, 001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 3.0',
    directory: 'c/c6',
  },
  {
    name: 'Hoy Bamberg Boutique Hotel',
    formattedAddress: 'Hoy Bamberg Boutique Hotel, Schranne 1, 96049 Bamberg, Germany',
    file: 'Bamberg, Schranne 1-20170103-001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: 'c/ca',
  },
  {
    name: 'Altstadt Hotel Weierich',
    formattedAddress: 'Altstadt Hotel Weierich, Lugbank 5, 96049 Bamberg, Germany',
    file: 'Bamberg, Lugbank 5-20170103-001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: '7/7f',
  },
  {
    name: 'Alt Ringlein',
    formattedAddress: 'Alt Ringlein, Dominikanerstraße 9, 96049 Bamberg, Germany',
    file: 'Bamberg, Dominikanerstraße 9-20170102-001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: '2/2d',
  },
  {
    name: 'Hotel Palais Schrottenberg',
    formattedAddress: 'Hotel Palais Schrottenberg, Kasernstraße 1, 96049 Bamberg, Germany',
    file: 'Bamberg, Kasernstraße 1-20170102-001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: '6/65',
  },
  {
    name: 'Alt Bamberg',
    formattedAddress: 'Alt Bamberg, Habergasse 11, 96047 Bamberg, Germany',
    file: 'Habergasse 11 Bamberg 20190830 001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: 'e/ea',
  },
  {
    name: 'Hotel Martin am Dom',
    formattedAddress: 'Hotel Martin am Dom, Vorderer Bach 4, 96049 Bamberg, Germany',
    file: 'Bamberg Vorderer Bach4 Barockhotel.jpg',
    author: 'Andreas Praefcke',
    license: 'CC BY 3.0',
    directory: '9/92',
  },
  {
    name: 'Hotel Nepomuk',
    formattedAddress: 'Hotel Nepomuk, Obere Mühlbrücke 5, 96049 Bamberg, Germany',
    file: 'Bamberg, Obere Mühlbrücke 5-20161114-001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: 'c/c6',
  },
  {
    name: 'Altstadthotel Molitor',
    formattedAddress: 'Altstadthotel Molitor, Obere Mühlbrücke 2, 96049 Bamberg, Germany',
    file: 'Bamberg, Obere Mühlbrücke 2-20161114-001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: 'd/d6',
  },
  {
    name: 'Romantik Hotel Restaurant Weinhaus Messerschmitt',
    formattedAddress:
      'Romantik Hotel Restaurant Weinhaus Messerschmitt, Lange Straße 41, 96047 Bamberg, Germany',
    file: 'Bamberg, Lange Straße 41-20170103-001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: '9/90',
  },
])(
  'checks Würzburg or Bamberg credited Commons metadata for $name',
  async ({ name, formattedAddress, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

// Reviewed Koblenz and Erfurt provider snapshots, including unsupported property types.
it.each([
  [
    'Hotel Brenner',
    'Hotel Brenner, Rizzastraße 20, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://hotel-brenner.de/en/kontakt/',
  ],
  [
    'Jan van Werth',
    'Jan van Werth, Von-Werth-Straße 9, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://www.hoteljanvanwerth.de/kontakt',
  ],
  [
    'Hotel National',
    'Hotel National, Roonstraße 47, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://nationalhotel.de/en/contact/',
  ],
  [
    'Hotel, früher Ibis Koblenz City',
    'Hotel, früher Ibis Koblenz City, Rizzastraße 42, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Hohenstaufen',
    'Hotel Hohenstaufen, Emil-Schüller-Straße 41, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://hohenstaufen.de/kontakt/',
  ],
  [
    'Hotel Garni Reinhard',
    'Hotel Garni Reinhard, Bahnhofstraße 60, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Continental',
    'Hotel Continental, Bahnhofplatz 1, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://www.bestpricehotel.de/hotels/bestprice-hotel-koblenz/',
  ],
  [
    'Mercure Hotel',
    'Mercure Hotel, Julius-Wegeler-Straße, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hozo 10 - Exklusivaparent der Roze Living',
    'Hozo 10 - Exklusivaparent der Roze Living, Hohenzollernstraße 52, 56068 Koblenz, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hozo 1 - Exklusivaparent der Roze Living',
    'Hozo 1 - Exklusivaparent der Roze Living, Hohenzollernstraße 52, 56068 Koblenz, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hozo 2 - Exklusivaparent der Roze Living',
    'Hozo 2 - Exklusivaparent der Roze Living, Hohenzollernstraße 52, 56068 Koblenz, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Top Hotel Krämer',
    'Top Hotel Krämer, Kardinal-Krementz-Straße, 56073 Koblenz, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Four Points Flex by Sheraton',
    'Four Points Flex by Sheraton, Neversstraße 15, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://cotp.group/en/hotel/four-points-flex-by-sheraton-koblenz/',
  ],
  [
    'Hotel Kleiner Riesen',
    'Hotel Kleiner Riesen, Januarius-Zick-Straße 11, 56068 Koblenz, Germany',
    'HOTEL',
    'Koblenz, Hotel "Kleiner Riesen", Biergarten Kaiserin Augusta Anlagen.jpg',
    'https://www.hotel-kleinerriesen.de/en/',
  ],
  [
    'sander Hotel',
    'sander Hotel, Casinostraße 17, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://www.sander-hotel.com/kontakt',
  ],
  [
    'Trierer Hof',
    'Trierer Hof, Clemensstraße 1, 56068 Koblenz, Germany',
    'HOTEL',
    'Koblenz, Deinhardplatz, Hotel "Trierer Hof", Clemensbrunnen und Theater.jpg',
    'https://triererhof.de/',
  ],
  [
    'Super 8 by Wyndham Koblenz',
    'Super 8 by Wyndham Koblenz, Clemensstraße 32, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'B&B Hotel Koblenz',
    'B&B Hotel Koblenz, Bardelebenstraße 6, 56073 Koblenz, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/en/hotel/koblenz-city',
  ],
  [
    'Hotel Hamm',
    'Hotel Hamm, St.-Josef-Straße 32, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://tripinn-hotels.com/koblenz/',
  ],
  [
    'Altstadt Hotel',
    'Altstadt Hotel, Jesuitenplatz 1-3, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://www.altstadt-hotel-koblenz.de/en/',
  ],
  [
    'Cityhotel Kurfürst Balduin',
    'Cityhotel Kurfürst Balduin, Hohenfelder Straße 12, 56068 Koblenz, Germany',
    'HOTEL',
    null,
    'https://cityhotel-koblenz.de/kontakt/',
  ],
  ['Kornpforte', 'Kornpforte, Kornpfortstraße, 56068 Koblenz, Germany', 'HOTEL', null, null],
  ['Apart Hotel', 'Apart Hotel, Paradies, 56068 Koblenz, Germany', 'HOTEL', null, null],
  [
    'Hotel Morjan',
    'Hotel Morjan, Rheinzollstraße 14, 56068 Koblenz, Germany',
    'HOTEL',
    'Koblenz, das Hotel Morjan.jpg',
    'https://hotel-haus-morjan.de/kontakt/',
  ],
  [
    'Zur güldenen Schaar',
    'Zur güldenen Schaar, Marktstraße 4, 99084 Erfurt, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Am Breitstrom',
    'Am Breitstrom, Kürschnergasse 4, 99084 Erfurt, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Haus Maximilian',
    'Haus Maximilian, Michaelisstraße 40, 99084 Erfurt, Germany',
    'HOTEL',
    'Michaeliststraße 40 Erfurt 20250427 0002.jpg',
    'https://www.pension-haus-maximilian.de/',
  ],
  [
    'Krämerhaus',
    'Krämerhaus, Krämerbrücke 15, 99084 Erfurt, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  ['Nashi Rooms', 'Nashi Rooms, Wenigemarkt, 99084 Erfurt, Germany', 'HOTEL', null, null],
  [
    'Markthof am Dom',
    'Markthof am Dom, Marktstraße 34, 99084 Erfurt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Krämerbrücke',
    'Hotel Krämerbrücke, Schottengasse, 99084 Erfurt, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Pension Domblick',
    'Pension Domblick, Domplatz 20, 99084 Erfurt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Schildchensmühle',
    'Schildchensmühle, Schildgasse, 99084 Erfurt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Altstadtpension am Dom',
    'Altstadtpension am Dom, Pergamentergasse 42, 99084 Erfurt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'ibis Erfurt Altstadt',
    'ibis Erfurt Altstadt, Barfüßerstraße 9, 99084 Erfurt, Germany',
    'HOTEL',
    '2021-07-27 Erfurter Hotels 1DX 8821 by Stepro.jpg',
    'https://all.accor.com/hotel/1648/index.de.shtml',
  ],
  [
    'Pension am Dom',
    'Pension am Dom, Lange Brücke 57, 99084 Erfurt, Germany',
    'HOTEL',
    'Erfurt budynek Lange Brucke 57.jpg',
    'https://www.dompension.de/',
  ],
  [
    'Hotel am Kaisersaal',
    'Hotel am Kaisersaal, Futterstraße 8, 99084 Erfurt, Germany',
    'HOTEL',
    'Futterstraße 8 Erfurt 20250427 0001.jpg',
    'https://www.hotel-am-kaisersaal.de/en/contact/',
  ],
  [
    'Hotel Domizil Erfurt',
    'Hotel Domizil Erfurt, Pergamentergasse, 99084 Erfurt, Germany',
    'HOTEL',
    null,
    null,
  ],
  ['Waidhaus', 'Waidhaus, Comthurgasse, 99084 Erfurt, Germany', 'GUEST_HOUSE', null, null],
  [
    'Altstadtperle',
    'Altstadtperle, Michaelisstraße 92, 99084 Erfurt, Germany',
    'HOTEL',
    null,
    null,
  ],
  ['Georgenburse', 'Georgenburse, Augustinerstraße, 99084 Erfurt, Germany', 'HOSTEL', null, null],
  [
    'Gästehaus Nikolai',
    'Gästehaus Nikolai, Augustinerstraße 30, 99084 Erfurt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel ALMA am Anger',
    'Hotel ALMA am Anger, Anger 50-51, 99084 Erfurt, Germany',
    'HOTEL',
    'Erfurt Anger50-53.jpg',
    'https://www.hotel-alma-erfurt.com/',
  ],
  [
    'Hotel Garni',
    'Hotel Garni, Andreasstraße 29, 99084 Erfurt, Germany',
    'HOTEL',
    'Andreasstraße 29 Erfurt 20211003 0001.jpg',
    'https://www.hotel-garni-erfurt.com/en/',
  ],
  [
    'Altstadt Ferienwohnung',
    'Altstadt Ferienwohnung, Marbacher Gasse 19, 99084 Erfurt, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Bärliner Hotel',
    'Bärliner Hotel, Andreasstraße 26, 99084 Erfurt, Germany',
    'HOTEL',
    'Andreasstraße 26 Erfurt 20211003 0001.jpg',
    'https://www.baerlinerhotel.de/',
  ],
  [
    'Mercure Hotel',
    'Mercure Hotel, Meienbergstraße 26/27, 99084 Erfurt, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/5375/index.de.shtml',
  ],
  [
    'Haus zur Pfauen',
    'Haus zur Pfauen, Marbacher Gasse 12/13, 99084 Erfurt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
])(
  'matches the reviewed Koblenz or Erfurt listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['Hotel Brenner', 'Rizzastraße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Brenner', 'Rizzastraße, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Brenner', 'Hotel Brenner, Rizzastraße 20, 56068 Koblenz, Germany', 'HOSTEL'],
  ['Hotel Brenner', 'Rizzastraße 20, 10115 Berlin, Germany', 'HOTEL'],
  ['Jan van Werth', 'Von-Werth-Straße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Jan van Werth', 'Von-Werth-Straße, 56068 Koblenz, Germany', 'HOTEL'],
  ['Jan van Werth', 'Jan van Werth, Von-Werth-Straße 9, 56068 Koblenz, Germany', 'HOSTEL'],
  ['Jan van Werth', 'Von-Werth-Straße 9, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel National', 'Roonstraße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel National', 'Roonstraße, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel National', 'Hotel National, Roonstraße 47, 56068 Koblenz, Germany', 'HOSTEL'],
  ['Hotel National', 'Roonstraße 47, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Hohenstaufen', 'Emil-Schüller-Straße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Hohenstaufen', 'Emil-Schüller-Straße, 56068 Koblenz, Germany', 'HOTEL'],
  [
    'Hotel Hohenstaufen',
    'Hotel Hohenstaufen, Emil-Schüller-Straße 41, 56068 Koblenz, Germany',
    'HOSTEL',
  ],
  ['Hotel Hohenstaufen', 'Emil-Schüller-Straße 41, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Continental', 'Bahnhofplatz 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Continental', 'Bahnhofplatz, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Continental', 'Hotel Continental, Bahnhofplatz 1, 56068 Koblenz, Germany', 'HOSTEL'],
  ['Hotel Continental', 'Bahnhofplatz 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Four Points Flex by Sheraton', 'Neversstraße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Four Points Flex by Sheraton', 'Neversstraße, 56068 Koblenz, Germany', 'HOTEL'],
  [
    'Four Points Flex by Sheraton',
    'Four Points Flex by Sheraton, Neversstraße 15, 56068 Koblenz, Germany',
    'HOSTEL',
  ],
  ['Four Points Flex by Sheraton', 'Neversstraße 15, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Kleiner Riesen', 'Januarius-Zick-Straße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Kleiner Riesen', 'Januarius-Zick-Straße, 56068 Koblenz, Germany', 'HOTEL'],
  [
    'Hotel Kleiner Riesen',
    'Hotel Kleiner Riesen, Januarius-Zick-Straße 11, 56068 Koblenz, Germany',
    'HOSTEL',
  ],
  ['Hotel Kleiner Riesen', 'Januarius-Zick-Straße 11, 10115 Berlin, Germany', 'HOTEL'],
  ['sander Hotel', 'Casinostraße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['sander Hotel', 'Casinostraße, 56068 Koblenz, Germany', 'HOTEL'],
  ['sander Hotel', 'sander Hotel, Casinostraße 17, 56068 Koblenz, Germany', 'HOSTEL'],
  ['sander Hotel', 'Casinostraße 17, 10115 Berlin, Germany', 'HOTEL'],
  ['Trierer Hof', 'Clemensstraße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Trierer Hof', 'Clemensstraße, 56068 Koblenz, Germany', 'HOTEL'],
  ['Trierer Hof', 'Trierer Hof, Clemensstraße 1, 56068 Koblenz, Germany', 'HOSTEL'],
  ['Trierer Hof', 'Clemensstraße 1, 10115 Berlin, Germany', 'HOTEL'],
  ['B&B Hotel Koblenz', 'Bardelebenstraße 999, 56073 Koblenz, Germany', 'HOTEL'],
  ['B&B Hotel Koblenz', 'Bardelebenstraße, 56073 Koblenz, Germany', 'HOTEL'],
  ['B&B Hotel Koblenz', 'B&B Hotel Koblenz, Bardelebenstraße 6, 56073 Koblenz, Germany', 'HOSTEL'],
  ['B&B Hotel Koblenz', 'Bardelebenstraße 6, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Hamm', 'St.-Josef-Straße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Hamm', 'St.-Josef-Straße, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Hamm', 'Hotel Hamm, St.-Josef-Straße 32, 56068 Koblenz, Germany', 'HOSTEL'],
  ['Hotel Hamm', 'St.-Josef-Straße 32, 10115 Berlin, Germany', 'HOTEL'],
  ['Altstadt Hotel', 'Jesuitenplatz 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Altstadt Hotel', 'Jesuitenplatz, 56068 Koblenz, Germany', 'HOTEL'],
  ['Altstadt Hotel', 'Altstadt Hotel, Jesuitenplatz 1-3, 56068 Koblenz, Germany', 'HOSTEL'],
  ['Altstadt Hotel', 'Jesuitenplatz 1-3, 10115 Berlin, Germany', 'HOTEL'],
  ['Cityhotel Kurfürst Balduin', 'Hohenfelder Straße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Cityhotel Kurfürst Balduin', 'Hohenfelder Straße, 56068 Koblenz, Germany', 'HOTEL'],
  [
    'Cityhotel Kurfürst Balduin',
    'Cityhotel Kurfürst Balduin, Hohenfelder Straße 12, 56068 Koblenz, Germany',
    'HOSTEL',
  ],
  ['Cityhotel Kurfürst Balduin', 'Hohenfelder Straße 12, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Morjan', 'Rheinzollstraße 999, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Morjan', 'Rheinzollstraße, 56068 Koblenz, Germany', 'HOTEL'],
  ['Hotel Morjan', 'Hotel Morjan, Rheinzollstraße 14, 56068 Koblenz, Germany', 'HOSTEL'],
  ['Hotel Morjan', 'Rheinzollstraße 14, 10115 Berlin, Germany', 'HOTEL'],
  ['Haus Maximilian', 'Michaelisstraße 999, 99084 Erfurt, Germany', 'HOTEL'],
  ['Haus Maximilian', 'Michaelisstraße, 99084 Erfurt, Germany', 'HOTEL'],
  ['Haus Maximilian', 'Haus Maximilian, Michaelisstraße 40, 99084 Erfurt, Germany', 'HOSTEL'],
  ['Haus Maximilian', 'Michaelisstraße 40, 10115 Berlin, Germany', 'HOTEL'],
  ['ibis Erfurt Altstadt', 'Barfüßerstraße 999, 99084 Erfurt, Germany', 'HOTEL'],
  ['ibis Erfurt Altstadt', 'Barfüßerstraße, 99084 Erfurt, Germany', 'HOTEL'],
  [
    'ibis Erfurt Altstadt',
    'ibis Erfurt Altstadt, Barfüßerstraße 9, 99084 Erfurt, Germany',
    'HOSTEL',
  ],
  ['ibis Erfurt Altstadt', 'Barfüßerstraße 9, 10115 Berlin, Germany', 'HOTEL'],
  ['Pension am Dom', 'Lange Brücke 999, 99084 Erfurt, Germany', 'HOTEL'],
  ['Pension am Dom', 'Lange Brücke, 99084 Erfurt, Germany', 'HOTEL'],
  ['Pension am Dom', 'Pension am Dom, Lange Brücke 57, 99084 Erfurt, Germany', 'HOSTEL'],
  ['Pension am Dom', 'Lange Brücke 57, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel am Kaisersaal', 'Futterstraße 999, 99084 Erfurt, Germany', 'HOTEL'],
  ['Hotel am Kaisersaal', 'Futterstraße, 99084 Erfurt, Germany', 'HOTEL'],
  ['Hotel am Kaisersaal', 'Hotel am Kaisersaal, Futterstraße 8, 99084 Erfurt, Germany', 'HOSTEL'],
  ['Hotel am Kaisersaal', 'Futterstraße 8, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel ALMA am Anger', 'Anger 999, 99084 Erfurt, Germany', 'HOTEL'],
  ['Hotel ALMA am Anger', 'Anger, 99084 Erfurt, Germany', 'HOTEL'],
  ['Hotel ALMA am Anger', 'Hotel ALMA am Anger, Anger 50-51, 99084 Erfurt, Germany', 'HOSTEL'],
  ['Hotel ALMA am Anger', 'Anger 50-51, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Garni', 'Andreasstraße 999, 99084 Erfurt, Germany', 'HOTEL'],
  ['Hotel Garni', 'Andreasstraße, 99084 Erfurt, Germany', 'HOTEL'],
  ['Hotel Garni', 'Hotel Garni, Andreasstraße 29, 99084 Erfurt, Germany', 'HOSTEL'],
  ['Hotel Garni', 'Andreasstraße 29, 10115 Berlin, Germany', 'HOTEL'],
  ['Bärliner Hotel', 'Andreasstraße 999, 99084 Erfurt, Germany', 'HOTEL'],
  ['Bärliner Hotel', 'Andreasstraße, 99084 Erfurt, Germany', 'HOTEL'],
  ['Bärliner Hotel', 'Bärliner Hotel, Andreasstraße 26, 99084 Erfurt, Germany', 'HOSTEL'],
  ['Bärliner Hotel', 'Andreasstraße 26, 10115 Berlin, Germany', 'HOTEL'],
  ['Mercure Hotel', 'Meienbergstraße 999, 99084 Erfurt, Germany', 'HOTEL'],
  ['Mercure Hotel', 'Meienbergstraße, 99084 Erfurt, Germany', 'HOTEL'],
  ['Mercure Hotel', 'Mercure Hotel, Meienbergstraße 26/27, 99084 Erfurt, Germany', 'HOSTEL'],
  ['Mercure Hotel', 'Meienbergstraße 26/27, 10115 Berlin, Germany', 'HOTEL'],
])(
  'rejects unverified Koblenz or Erfurt identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it.each([
  {
    name: 'Hotel Brenner',
    street: 'Rizzastraße',
    houseNumbers: ['20', '20-22'],
    city: 'Koblenz',
    postcode: '56068',
    website: 'https://hotel-brenner.de/en/kontakt/',
  },
  {
    name: 'Hotel Hohenstaufen',
    street: 'Emil-Schüller-Straße',
    houseNumbers: ['41', '41-43'],
    city: 'Koblenz',
    postcode: '56068',
    website: 'https://hohenstaufen.de/kontakt/',
  },
  {
    name: 'Mercure Hotel',
    street: 'Meienbergstraße',
    houseNumbers: ['26/27', '26-27'],
    city: 'Erfurt',
    postcode: '99084',
    website: 'https://all.accor.com/hotel/5375/index.de.shtml',
  },
])(
  'accepts verified civic number variants for $name',
  ({ name, street, houseNumbers, city, postcode, website }) => {
    for (const number of houseNumbers) {
      for (const houseNumber of [number, number.replace('-', '–')]) {
        const stay = {
          ...hotel,
          name,
          formattedAddress: `${street} ${houseNumber}, ${postcode} ${city}, Germany`,
        };
        expect(curatedStayWebsite(stay, 'DE')).toBe(website);
      }
    }
  },
);
it.each([
  {
    name: 'Hotel Kleiner Riesen',
    formattedAddress: 'Hotel Kleiner Riesen, Januarius-Zick-Straße 11, 56068 Koblenz, Germany',
    file: 'Koblenz, Hotel "Kleiner Riesen", Biergarten Kaiserin Augusta Anlagen.jpg',
    author: 'Dguendel',
    license: 'CC BY 3.0',
    directory: 'f/fb',
  },
  {
    name: 'Trierer Hof',
    formattedAddress: 'Trierer Hof, Clemensstraße 1, 56068 Koblenz, Germany',
    file: 'Koblenz, Deinhardplatz, Hotel "Trierer Hof", Clemensbrunnen und Theater.jpg',
    author: 'Dguendel',
    license: 'CC BY 3.0',
    directory: 'a/a7',
  },
  {
    name: 'Hotel Morjan',
    formattedAddress: 'Hotel Morjan, Rheinzollstraße 14, 56068 Koblenz, Germany',
    file: 'Koblenz, das Hotel Morjan.jpg',
    author: 'Dguendel',
    license: 'CC BY 3.0',
    directory: '5/50',
  },
  {
    name: 'Haus Maximilian',
    formattedAddress: 'Haus Maximilian, Michaelisstraße 40, 99084 Erfurt, Germany',
    file: 'Michaeliststraße 40 Erfurt 20250427 0002.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: '4/49',
  },
  {
    name: 'ibis Erfurt Altstadt',
    formattedAddress: 'ibis Erfurt Altstadt, Barfüßerstraße 9, 99084 Erfurt, Germany',
    file: '2021-07-27 Erfurter Hotels 1DX 8821 by Stepro.jpg',
    author: 'Steffen Prößdorf',
    license: 'CC BY-SA 4.0',
    directory: '9/9b',
  },
  {
    name: 'Pension am Dom',
    formattedAddress: 'Pension am Dom, Lange Brücke 57, 99084 Erfurt, Germany',
    file: 'Erfurt budynek Lange Brucke 57.jpg',
    author: 'Andrzej Otrębski',
    license: 'CC BY-SA 4.0',
    directory: '4/4f',
  },
  {
    name: 'Hotel am Kaisersaal',
    formattedAddress: 'Hotel am Kaisersaal, Futterstraße 8, 99084 Erfurt, Germany',
    file: 'Futterstraße 8 Erfurt 20250427 0001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: '1/18',
  },
  {
    name: 'Hotel ALMA am Anger',
    formattedAddress: 'Hotel ALMA am Anger, Anger 50-51, 99084 Erfurt, Germany',
    file: 'Erfurt Anger50-53.jpg',
    author: 'Andreas Praefcke',
    license: 'CC BY 3.0',
    directory: '7/72',
  },
  {
    name: 'Hotel Garni',
    formattedAddress: 'Hotel Garni, Andreasstraße 29, 99084 Erfurt, Germany',
    file: 'Andreasstraße 29 Erfurt 20211003 0001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: '3/33',
  },
  {
    name: 'Bärliner Hotel',
    formattedAddress: 'Bärliner Hotel, Andreasstraße 26, 99084 Erfurt, Germany',
    file: 'Andreasstraße 26 Erfurt 20211003 0001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: '1/1a',
  },
])(
  'checks Koblenz or Erfurt credited Commons metadata for $name',
  async ({ name, formattedAddress, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

// Reviewed provider snapshot: Ingolstadt and Osnabrück, 28 December 2026.
it.each([
  [
    'MO Hotel',
    'MO Hotel, Moritzstraße 15, 85049 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://mo-hotel.com/',
  ],
  [
    'Hotel zum Anker',
    'Hotel zum Anker, Tränktorstraße 1, 85049 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://hotel-restaurant-anker.de/index.php/de/zum-anker',
  ],
  [
    'Villa Viktoria',
    'Villa Viktoria, Tränktorstraße 13, 85049 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://www.villaviktoria.de/villa-viktoria-1/',
  ],
  [
    'Hotel Adler',
    'Hotel Adler, Theresienstraße 22, 85049 Ingolstadt, Germany',
    'HOTEL',
    'GER Ingolstadt Theresienstraße 004.jpg',
    'https://www.hotel-adler-ingolstadt.de/',
  ],
  [
    'Bayerischer Hof',
    'Bayerischer Hof, Münzbergstraße 12, 85049 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://www.bayerischer-hof-ingolstadt.de/hotel/index.php',
  ],
  [
    'Altstadthotel',
    'Altstadthotel, Gymnasiumstraße 9, 85049 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://www.altstadthotel-ingolstadt.de/kontakt/',
  ],
  [
    'Maritim Hotel + Congress Centrum Ingolstadt',
    'Maritim Hotel + Congress Centrum Ingolstadt, Schloßlände 24, 85049 Ingolstadt, Germany',
    'HOTEL',
    'Maritim Hotel - Ingolstadt 001.jpg',
    'https://www.maritim.de/de/hotels/deutschland/hotel-ingolstadt/anfahrt',
  ],
  [
    'Jugendherberge Ingolstadt',
    'Jugendherberge Ingolstadt, Friedhofstraße 4 1/2, 85049 Ingolstadt, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/jugendherbergen/ingolstadt/',
  ],
  [
    'Enso',
    'Enso, Bei der Arena 1, 85053 Ingolstadt, Germany',
    'HOTEL',
    'GER Ingolstadt, Bei der Arena 001.jpg',
    'https://enso-hotel.de/',
  ],
  [
    'Donauhotel',
    'Donauhotel, Münchener Straße 10, 85051 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://donauhotelin.com/',
  ],
  [
    'ING Hotel',
    'ING Hotel, Neuburger Straße 17, 85057 Ingolstadt, Germany',
    'HOTEL',
    'GER Ingolstadt, Neuburger Straße 0015.jpg',
    'https://inghotel.de/',
  ],
  [
    'Pension Sonntag',
    'Pension Sonntag, Neuburger Straße 31, 85057 Ingolstadt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Pension Festner',
    'Pension Festner, Schumannstraße, 85057 Ingolstadt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Bavaria',
    'Bavaria, Feldkirchener Straße 67, 85055 Ingolstadt, Germany',
    'HOTEL',
    'GER Ingolstadt, Feldkirchener Straße 0002.jpg',
    'https://www.bavariahotel-ingolstadt.de/kontakt/',
  ],
  [
    'Domizil',
    'Domizil, Feldkirchener Straße 69, 85055 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://hoteldomizil.de/kontakt/',
  ],
  [
    'Hecht',
    'Hecht, Regensburger Straße 77, 85055 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://hotelhecht.de/',
  ],
  [
    'Gästehaus zur Linde',
    'Gästehaus zur Linde, Geibelstraße 6, 85055 Ingolstadt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'pension Torkel Stube',
    'pension Torkel Stube, Feselenstraße 52, 85053 Ingolstadt, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    "Art' Hotel Pfeffermühle",
    "Art' Hotel Pfeffermühle, Manchinger Straße 68, 85053 Ingolstadt, Germany",
    'HOTEL',
    'GER Ingolstadt, Manchinger Straße 0005.jpg',
    'https://www.arthotel-ingolstadt.de/',
  ],
  [
    'Ara Hotel',
    'Ara Hotel, Theodor-Heuss-Straße 30, 85055 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://www.ara-hotel.de/kontakt.html',
  ],
  [
    'Baumann Boardinghouse',
    'Baumann Boardinghouse, Haunwöhrer Straße, 85051 Ingolstadt, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Roomreich',
    'Roomreich, Gundekarstraße 4, 85057 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://www.hotel-roomreich.de/',
  ],
  [
    'Apart Ebner',
    'Apart Ebner, Manchinger Straße 78, 85053 Ingolstadt, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Kult Hotel',
    'Kult Hotel, Theodor-Heuss-Straße 25, 85055 Ingolstadt, Germany',
    'HOTEL',
    null,
    'https://kult-hotel.de/',
  ],
  [
    'CSF Meyer',
    'CSF Meyer, Johannisstraße 58/59, 49074 Osnabrück, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Stayery Osnabrück',
    'Stayery Osnabrück, Johannisstraße 41-42, 49074 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://www.stayery.com/de/osnabrueck/',
  ],
  [
    'Prize by Radisson Osnabrück',
    'Prize by Radisson Osnabrück, Johannisstraße 41-44, 49074 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://www.radissonhotels.com/de-de/hotels/prize-by-radisson-osnabruck',
  ],
  [
    'Cross Inn',
    'Cross Inn, Neuer Graben 39, 49074 Osnabrück, Germany',
    'HOTEL',
    'Arcona LIVING Hotel.jpg',
    'https://hackmann-hotels.de/cross-inn-osnabrueck',
  ],
  [
    'Boardinghouse Villa Il Paradiso',
    'Boardinghouse Villa Il Paradiso, Klusstraße 10, 49074 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://villailparadiso.de/',
  ],
  [
    'Bergmann Boardinghouse',
    'Bergmann Boardinghouse, Schwedenstraße, 49074 Osnabrück, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Dom-Hotel',
    'Dom-Hotel, Kleine Domsfreiheit 5, 49074 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://www.dom-hotel-osnabrueck.de/de/',
  ],
  [
    'Holiday Inn Osnabrück',
    'Holiday Inn Osnabrück, Niedersachsenstraße 5, 49074 Osnabrück, Germany',
    'HOTEL',
    '20231110 093632 Holiday Inn.jpg',
    'https://www.ihg.com/holidayinn/hotels/de/de/osnabruck/zpeex/hoteldetail',
  ],
  [
    'Best Western Hotel Hohenzollern',
    'Best Western Hotel Hohenzollern, Theodor-Heuss-Platz 5, 49074 Osnabrück, Germany',
    'HOTEL',
    '20240107 154431 Hotel Hohenzollern.jpg',
    'https://www.hotel-osnabrueck.de/',
  ],
  [
    'Ibis Budget',
    'Ibis Budget, Möserstraße 51, 49074 Osnabrück, Germany',
    'HOTEL',
    'Hotel ibis budget Osnabrueck City2.jpg',
    'https://all.accor.com/hotel/8375/index.de.shtml',
  ],
  [
    'Romantikhotel Walhalla',
    'Romantikhotel Walhalla, Bierstraße 24, 49074 Osnabrück, Germany',
    'HOTEL',
    'Osnabrück, Hotel Walhalla.jpg',
    'https://www.hotel-walhalla.de/',
  ],
  [
    'Hotel Westermann',
    'Hotel Westermann, Koksche Straße 1, 49080 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://westermann-hotel.de/de/kontakt-contact.html',
  ],
  [
    'Bergmann Boardinghouse',
    'Bergmann Boardinghouse, Lotter Straße 9, 49078 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://bergmann-boardinghouse.de/kontakt/',
  ],
  [
    'Adelhoff',
    'Adelhoff, An der Petersburg 2, 49082 Osnabrück, Germany',
    'HOTEL',
    '20231115 113850 Hotel Adelhoff 01.jpg',
    'https://adelhoff.com/',
  ],
  [
    'Hotel Remarque',
    'Hotel Remarque, Natruper-Tor-Wall 1, 49076 Osnabrück, Germany',
    'HOTEL',
    'Steigenberger Hotel Remarque.jpg',
    'https://www.hotel-remarque.de/kontakt',
  ],
  [
    'B&B Osnabrück',
    'B&B Osnabrück, Hamburger Straße 10, 49084 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/de/hotel/osnabrueck',
  ],
  [
    'Haus auf dem Klushügel',
    'Haus auf dem Klushügel, Humboldtstraße 34, 49074 Osnabrück, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Manfred-Horstmann-Haus der Internationalen Begegnung',
    'Osnabrück University Guest House, Lürmannstraße 33, 49076 Osnabrück, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Neustadt',
    'Hotel Neustadt, Miquelstraße 34, 49082 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://www.hotel-neustadt.com/kontakt.html',
  ],
  [
    'Gasthof Sieme',
    'Gasthof Sieme, Meller Straße 113, 49084 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://www.hotel-sieme.de/kontakt/',
  ],
  [
    'DJH Jugendherberge Osnabrück',
    'DJH Jugendherberge Osnabrück, Iburger Straße 183a, 49082 Osnabrück, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/jugendherbergen/osnabrueck/',
  ],
  [
    'Yellow House',
    'Yellow House, Berghoffstraße 25, 49090 Osnabrück, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Grillstation/Pension Sonnenblume',
    'Grillstation/Pension Sonnenblume, Knollstraße 155, 49088 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://pension-sonnenblume.net/',
  ],
  [
    'Garner Hotel Osnabrück',
    'Garner Hotel Osnabrück, Blumenhaller Weg 152, 49078 Osnabrück, Germany',
    'HOTEL',
    null,
    'https://www.ihg.com/garner-hotels/hotels/de/de/osnabrueck/zpebw/hoteldetail/directions',
  ],
])(
  'matches the reviewed Ingolstadt or Osnabrück listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['MO Hotel', 'Moritzstraße 999, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['MO Hotel', 'Moritzstraße, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['MO Hotel', 'MO Hotel, Moritzstraße 15, 85049 Ingolstadt, Germany', 'HOSTEL'],
  ['MO Hotel', 'Moritzstraße 15, 10115 Berlin, Germany', 'HOTEL'],
  ['MO Hotel unrelated', 'MO Hotel, Moritzstraße 15, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Hotel zum Anker', 'Tränktorstraße 999, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Hotel zum Anker', 'Tränktorstraße, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Hotel zum Anker', 'Hotel zum Anker, Tränktorstraße 1, 85049 Ingolstadt, Germany', 'HOSTEL'],
  ['Hotel zum Anker', 'Tränktorstraße 1, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel zum Anker unrelated',
    'Hotel zum Anker, Tränktorstraße 1, 85049 Ingolstadt, Germany',
    'HOTEL',
  ],
  ['Villa Viktoria', 'Tränktorstraße 999, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Villa Viktoria', 'Tränktorstraße, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Villa Viktoria', 'Villa Viktoria, Tränktorstraße 13, 85049 Ingolstadt, Germany', 'HOSTEL'],
  ['Villa Viktoria', 'Tränktorstraße 13, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Villa Viktoria unrelated',
    'Villa Viktoria, Tränktorstraße 13, 85049 Ingolstadt, Germany',
    'HOTEL',
  ],
  ['Hotel Adler', 'Theresienstraße 999, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Hotel Adler', 'Theresienstraße, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Hotel Adler', 'Hotel Adler, Theresienstraße 22, 85049 Ingolstadt, Germany', 'HOSTEL'],
  ['Hotel Adler', 'Theresienstraße 22, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Adler unrelated', 'Hotel Adler, Theresienstraße 22, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Bayerischer Hof', 'Münzbergstraße 999, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Bayerischer Hof', 'Münzbergstraße, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Bayerischer Hof', 'Bayerischer Hof, Münzbergstraße 12, 85049 Ingolstadt, Germany', 'HOSTEL'],
  ['Bayerischer Hof', 'Münzbergstraße 12, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Bayerischer Hof unrelated',
    'Bayerischer Hof, Münzbergstraße 12, 85049 Ingolstadt, Germany',
    'HOTEL',
  ],
  ['Altstadthotel', 'Gymnasiumstraße 999, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Altstadthotel', 'Gymnasiumstraße, 85049 Ingolstadt, Germany', 'HOTEL'],
  ['Altstadthotel', 'Altstadthotel, Gymnasiumstraße 9, 85049 Ingolstadt, Germany', 'HOSTEL'],
  ['Altstadthotel', 'Gymnasiumstraße 9, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Altstadthotel unrelated',
    'Altstadthotel, Gymnasiumstraße 9, 85049 Ingolstadt, Germany',
    'HOTEL',
  ],
  [
    'Maritim Hotel + Congress Centrum Ingolstadt',
    'Schloßlände 999, 85049 Ingolstadt, Germany',
    'HOTEL',
  ],
  [
    'Maritim Hotel + Congress Centrum Ingolstadt',
    'Schloßlände, 85049 Ingolstadt, Germany',
    'HOTEL',
  ],
  [
    'Maritim Hotel + Congress Centrum Ingolstadt',
    'Maritim Hotel + Congress Centrum Ingolstadt, Schloßlände 24, 85049 Ingolstadt, Germany',
    'HOSTEL',
  ],
  ['Maritim Hotel + Congress Centrum Ingolstadt', 'Schloßlände 24, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Maritim Hotel + Congress Centrum Ingolstadt unrelated',
    'Maritim Hotel + Congress Centrum Ingolstadt, Schloßlände 24, 85049 Ingolstadt, Germany',
    'HOTEL',
  ],
  ['Jugendherberge Ingolstadt', 'Friedhofstraße 999, 85049 Ingolstadt, Germany', 'HOSTEL'],
  ['Jugendherberge Ingolstadt', 'Friedhofstraße, 85049 Ingolstadt, Germany', 'HOSTEL'],
  [
    'Jugendherberge Ingolstadt',
    'Jugendherberge Ingolstadt, Friedhofstraße 4 1/2, 85049 Ingolstadt, Germany',
    'HOTEL',
  ],
  ['Jugendherberge Ingolstadt', 'Friedhofstraße 4 1/2, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'Jugendherberge Ingolstadt unrelated',
    'Jugendherberge Ingolstadt, Friedhofstraße 4 1/2, 85049 Ingolstadt, Germany',
    'HOSTEL',
  ],
  ['Enso', 'Bei der Arena 999, 85053 Ingolstadt, Germany', 'HOTEL'],
  ['Enso', 'Bei der Arena, 85053 Ingolstadt, Germany', 'HOTEL'],
  ['Enso', 'Enso, Bei der Arena 1, 85053 Ingolstadt, Germany', 'HOSTEL'],
  ['Enso', 'Bei der Arena 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Enso unrelated', 'Enso, Bei der Arena 1, 85053 Ingolstadt, Germany', 'HOTEL'],
  ['Donauhotel', 'Münchener Straße 999, 85051 Ingolstadt, Germany', 'HOTEL'],
  ['Donauhotel', 'Münchener Straße, 85051 Ingolstadt, Germany', 'HOTEL'],
  ['Donauhotel', 'Donauhotel, Münchener Straße 10, 85051 Ingolstadt, Germany', 'HOSTEL'],
  ['Donauhotel', 'Münchener Straße 10, 10115 Berlin, Germany', 'HOTEL'],
  ['Donauhotel unrelated', 'Donauhotel, Münchener Straße 10, 85051 Ingolstadt, Germany', 'HOTEL'],
  ['ING Hotel', 'Neuburger Straße 999, 85057 Ingolstadt, Germany', 'HOTEL'],
  ['ING Hotel', 'Neuburger Straße, 85057 Ingolstadt, Germany', 'HOTEL'],
  ['ING Hotel', 'ING Hotel, Neuburger Straße 17, 85057 Ingolstadt, Germany', 'HOSTEL'],
  ['ING Hotel', 'Neuburger Straße 17, 10115 Berlin, Germany', 'HOTEL'],
  ['ING Hotel unrelated', 'ING Hotel, Neuburger Straße 17, 85057 Ingolstadt, Germany', 'HOTEL'],
  ['Bavaria', 'Feldkirchener Straße 999, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Bavaria', 'Feldkirchener Straße, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Bavaria', 'Bavaria, Feldkirchener Straße 67, 85055 Ingolstadt, Germany', 'HOSTEL'],
  ['Bavaria', 'Feldkirchener Straße 67, 10115 Berlin, Germany', 'HOTEL'],
  ['Bavaria unrelated', 'Bavaria, Feldkirchener Straße 67, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Domizil', 'Feldkirchener Straße 999, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Domizil', 'Feldkirchener Straße, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Domizil', 'Domizil, Feldkirchener Straße 69, 85055 Ingolstadt, Germany', 'HOSTEL'],
  ['Domizil', 'Feldkirchener Straße 69, 10115 Berlin, Germany', 'HOTEL'],
  ['Domizil unrelated', 'Domizil, Feldkirchener Straße 69, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Hecht', 'Regensburger Straße 999, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Hecht', 'Regensburger Straße, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Hecht', 'Hecht, Regensburger Straße 77, 85055 Ingolstadt, Germany', 'HOSTEL'],
  ['Hecht', 'Regensburger Straße 77, 10115 Berlin, Germany', 'HOTEL'],
  ['Hecht unrelated', 'Hecht, Regensburger Straße 77, 85055 Ingolstadt, Germany', 'HOTEL'],
  ["Art' Hotel Pfeffermühle", 'Manchinger Straße 999, 85053 Ingolstadt, Germany', 'HOTEL'],
  ["Art' Hotel Pfeffermühle", 'Manchinger Straße, 85053 Ingolstadt, Germany', 'HOTEL'],
  [
    "Art' Hotel Pfeffermühle",
    "Art' Hotel Pfeffermühle, Manchinger Straße 68, 85053 Ingolstadt, Germany",
    'HOSTEL',
  ],
  ["Art' Hotel Pfeffermühle", 'Manchinger Straße 68, 10115 Berlin, Germany', 'HOTEL'],
  [
    "Art' Hotel Pfeffermühle unrelated",
    "Art' Hotel Pfeffermühle, Manchinger Straße 68, 85053 Ingolstadt, Germany",
    'HOTEL',
  ],
  ['Ara Hotel', 'Theodor-Heuss-Straße 999, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Ara Hotel', 'Theodor-Heuss-Straße, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Ara Hotel', 'Ara Hotel, Theodor-Heuss-Straße 30, 85055 Ingolstadt, Germany', 'HOSTEL'],
  ['Ara Hotel', 'Theodor-Heuss-Straße 30, 10115 Berlin, Germany', 'HOTEL'],
  ['Ara Hotel unrelated', 'Ara Hotel, Theodor-Heuss-Straße 30, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Roomreich', 'Gundekarstraße 999, 85057 Ingolstadt, Germany', 'HOTEL'],
  ['Roomreich', 'Gundekarstraße, 85057 Ingolstadt, Germany', 'HOTEL'],
  ['Roomreich', 'Roomreich, Gundekarstraße 4, 85057 Ingolstadt, Germany', 'HOSTEL'],
  ['Roomreich', 'Gundekarstraße 4, 10115 Berlin, Germany', 'HOTEL'],
  ['Roomreich unrelated', 'Roomreich, Gundekarstraße 4, 85057 Ingolstadt, Germany', 'HOTEL'],
  ['Kult Hotel', 'Theodor-Heuss-Straße 999, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Kult Hotel', 'Theodor-Heuss-Straße, 85055 Ingolstadt, Germany', 'HOTEL'],
  ['Kult Hotel', 'Kult Hotel, Theodor-Heuss-Straße 25, 85055 Ingolstadt, Germany', 'HOSTEL'],
  ['Kult Hotel', 'Theodor-Heuss-Straße 25, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Kult Hotel unrelated',
    'Kult Hotel, Theodor-Heuss-Straße 25, 85055 Ingolstadt, Germany',
    'HOTEL',
  ],
  ['Stayery Osnabrück', 'Johannisstraße 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Stayery Osnabrück', 'Johannisstraße, 49074 Osnabrück, Germany', 'HOTEL'],
  [
    'Stayery Osnabrück',
    'Stayery Osnabrück, Johannisstraße 41-42, 49074 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Stayery Osnabrück', 'Johannisstraße 41-42, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Stayery Osnabrück unrelated',
    'Stayery Osnabrück, Johannisstraße 41-42, 49074 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Prize by Radisson Osnabrück', 'Johannisstraße 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Prize by Radisson Osnabrück', 'Johannisstraße, 49074 Osnabrück, Germany', 'HOTEL'],
  [
    'Prize by Radisson Osnabrück',
    'Prize by Radisson Osnabrück, Johannisstraße 41-44, 49074 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Prize by Radisson Osnabrück', 'Johannisstraße 41-44, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Prize by Radisson Osnabrück unrelated',
    'Prize by Radisson Osnabrück, Johannisstraße 41-44, 49074 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Cross Inn', 'Neuer Graben 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Cross Inn', 'Neuer Graben, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Cross Inn', 'Cross Inn, Neuer Graben 39, 49074 Osnabrück, Germany', 'HOSTEL'],
  ['Cross Inn', 'Neuer Graben 39, 10115 Berlin, Germany', 'HOTEL'],
  ['Cross Inn unrelated', 'Cross Inn, Neuer Graben 39, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Boardinghouse Villa Il Paradiso', 'Klusstraße 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Boardinghouse Villa Il Paradiso', 'Klusstraße, 49074 Osnabrück, Germany', 'HOTEL'],
  [
    'Boardinghouse Villa Il Paradiso',
    'Boardinghouse Villa Il Paradiso, Klusstraße 10, 49074 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Boardinghouse Villa Il Paradiso', 'Klusstraße 10, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Boardinghouse Villa Il Paradiso unrelated',
    'Boardinghouse Villa Il Paradiso, Klusstraße 10, 49074 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Dom-Hotel', 'Kleine Domsfreiheit 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Dom-Hotel', 'Kleine Domsfreiheit, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Dom-Hotel', 'Dom-Hotel, Kleine Domsfreiheit 5, 49074 Osnabrück, Germany', 'HOSTEL'],
  ['Dom-Hotel', 'Kleine Domsfreiheit 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Dom-Hotel unrelated', 'Dom-Hotel, Kleine Domsfreiheit 5, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Holiday Inn Osnabrück', 'Niedersachsenstraße 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Holiday Inn Osnabrück', 'Niedersachsenstraße, 49074 Osnabrück, Germany', 'HOTEL'],
  [
    'Holiday Inn Osnabrück',
    'Holiday Inn Osnabrück, Niedersachsenstraße 5, 49074 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Holiday Inn Osnabrück', 'Niedersachsenstraße 5, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Holiday Inn Osnabrück unrelated',
    'Holiday Inn Osnabrück, Niedersachsenstraße 5, 49074 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Best Western Hotel Hohenzollern', 'Theodor-Heuss-Platz 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Best Western Hotel Hohenzollern', 'Theodor-Heuss-Platz, 49074 Osnabrück, Germany', 'HOTEL'],
  [
    'Best Western Hotel Hohenzollern',
    'Best Western Hotel Hohenzollern, Theodor-Heuss-Platz 5, 49074 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Best Western Hotel Hohenzollern', 'Theodor-Heuss-Platz 5, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Best Western Hotel Hohenzollern unrelated',
    'Best Western Hotel Hohenzollern, Theodor-Heuss-Platz 5, 49074 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Ibis Budget', 'Möserstraße 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Ibis Budget', 'Möserstraße, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Ibis Budget', 'Ibis Budget, Möserstraße 51, 49074 Osnabrück, Germany', 'HOSTEL'],
  ['Ibis Budget', 'Möserstraße 51, 10115 Berlin, Germany', 'HOTEL'],
  ['Ibis Budget unrelated', 'Ibis Budget, Möserstraße 51, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Romantikhotel Walhalla', 'Bierstraße 999, 49074 Osnabrück, Germany', 'HOTEL'],
  ['Romantikhotel Walhalla', 'Bierstraße, 49074 Osnabrück, Germany', 'HOTEL'],
  [
    'Romantikhotel Walhalla',
    'Romantikhotel Walhalla, Bierstraße 24, 49074 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Romantikhotel Walhalla', 'Bierstraße 24, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Romantikhotel Walhalla unrelated',
    'Romantikhotel Walhalla, Bierstraße 24, 49074 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Hotel Westermann', 'Koksche Straße 999, 49080 Osnabrück, Germany', 'HOTEL'],
  ['Hotel Westermann', 'Koksche Straße, 49080 Osnabrück, Germany', 'HOTEL'],
  ['Hotel Westermann', 'Hotel Westermann, Koksche Straße 1, 49080 Osnabrück, Germany', 'HOSTEL'],
  ['Hotel Westermann', 'Koksche Straße 1, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Westermann unrelated',
    'Hotel Westermann, Koksche Straße 1, 49080 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Bergmann Boardinghouse', 'Lotter Straße 999, 49078 Osnabrück, Germany', 'HOTEL'],
  ['Bergmann Boardinghouse', 'Lotter Straße, 49078 Osnabrück, Germany', 'HOTEL'],
  [
    'Bergmann Boardinghouse',
    'Bergmann Boardinghouse, Lotter Straße 9, 49078 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Bergmann Boardinghouse', 'Lotter Straße 9, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Bergmann Boardinghouse unrelated',
    'Bergmann Boardinghouse, Lotter Straße 9, 49078 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Adelhoff', 'An der Petersburg 999, 49082 Osnabrück, Germany', 'HOTEL'],
  ['Adelhoff', 'An der Petersburg, 49082 Osnabrück, Germany', 'HOTEL'],
  ['Adelhoff', 'Adelhoff, An der Petersburg 2, 49082 Osnabrück, Germany', 'HOSTEL'],
  ['Adelhoff', 'An der Petersburg 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Adelhoff unrelated', 'Adelhoff, An der Petersburg 2, 49082 Osnabrück, Germany', 'HOTEL'],
  ['Hotel Remarque', 'Natruper-Tor-Wall 999, 49076 Osnabrück, Germany', 'HOTEL'],
  ['Hotel Remarque', 'Natruper-Tor-Wall, 49076 Osnabrück, Germany', 'HOTEL'],
  ['Hotel Remarque', 'Hotel Remarque, Natruper-Tor-Wall 1, 49076 Osnabrück, Germany', 'HOSTEL'],
  ['Hotel Remarque', 'Natruper-Tor-Wall 1, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Remarque unrelated',
    'Hotel Remarque, Natruper-Tor-Wall 1, 49076 Osnabrück, Germany',
    'HOTEL',
  ],
  ['B&B Osnabrück', 'Hamburger Straße 999, 49084 Osnabrück, Germany', 'HOTEL'],
  ['B&B Osnabrück', 'Hamburger Straße, 49084 Osnabrück, Germany', 'HOTEL'],
  ['B&B Osnabrück', 'B&B Osnabrück, Hamburger Straße 10, 49084 Osnabrück, Germany', 'HOSTEL'],
  ['B&B Osnabrück', 'Hamburger Straße 10, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B Osnabrück unrelated',
    'B&B Osnabrück, Hamburger Straße 10, 49084 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Hotel Neustadt', 'Miquelstraße 999, 49082 Osnabrück, Germany', 'HOTEL'],
  ['Hotel Neustadt', 'Miquelstraße, 49082 Osnabrück, Germany', 'HOTEL'],
  ['Hotel Neustadt', 'Hotel Neustadt, Miquelstraße 34, 49082 Osnabrück, Germany', 'HOSTEL'],
  ['Hotel Neustadt', 'Miquelstraße 34, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Neustadt unrelated',
    'Hotel Neustadt, Miquelstraße 34, 49082 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Gasthof Sieme', 'Meller Straße 999, 49084 Osnabrück, Germany', 'HOTEL'],
  ['Gasthof Sieme', 'Meller Straße, 49084 Osnabrück, Germany', 'HOTEL'],
  ['Gasthof Sieme', 'Gasthof Sieme, Meller Straße 113, 49084 Osnabrück, Germany', 'HOSTEL'],
  ['Gasthof Sieme', 'Meller Straße 113, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Gasthof Sieme unrelated',
    'Gasthof Sieme, Meller Straße 113, 49084 Osnabrück, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Osnabrück', 'Iburger Straße 999, 49082 Osnabrück, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Osnabrück', 'Iburger Straße, 49082 Osnabrück, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Osnabrück',
    'DJH Jugendherberge Osnabrück, Iburger Straße 183a, 49082 Osnabrück, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Osnabrück', 'Iburger Straße 183a, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Osnabrück unrelated',
    'DJH Jugendherberge Osnabrück, Iburger Straße 183a, 49082 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Grillstation/Pension Sonnenblume', 'Knollstraße 999, 49088 Osnabrück, Germany', 'HOTEL'],
  ['Grillstation/Pension Sonnenblume', 'Knollstraße, 49088 Osnabrück, Germany', 'HOTEL'],
  [
    'Grillstation/Pension Sonnenblume',
    'Grillstation/Pension Sonnenblume, Knollstraße 155, 49088 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Grillstation/Pension Sonnenblume', 'Knollstraße 155, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Grillstation/Pension Sonnenblume unrelated',
    'Grillstation/Pension Sonnenblume, Knollstraße 155, 49088 Osnabrück, Germany',
    'HOTEL',
  ],
  ['Garner Hotel Osnabrück', 'Blumenhaller Weg 999, 49078 Osnabrück, Germany', 'HOTEL'],
  ['Garner Hotel Osnabrück', 'Blumenhaller Weg, 49078 Osnabrück, Germany', 'HOTEL'],
  [
    'Garner Hotel Osnabrück',
    'Garner Hotel Osnabrück, Blumenhaller Weg 152, 49078 Osnabrück, Germany',
    'HOSTEL',
  ],
  ['Garner Hotel Osnabrück', 'Blumenhaller Weg 152, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Garner Hotel Osnabrück unrelated',
    'Garner Hotel Osnabrück, Blumenhaller Weg 152, 49078 Osnabrück, Germany',
    'HOTEL',
  ],
])(
  'rejects unverified Ingolstadt or Osnabrück identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it.each([
  {
    name: 'Hotel Adler',
    formattedAddress: 'Hotel Adler, Theresienstraße 22, 85049 Ingolstadt, Germany',
    file: 'GER Ingolstadt Theresienstraße 004.jpg',
    author: '-wuppertaler',
    license: 'CC BY-SA 4.0',
    directory: '2/24',
  },
  {
    name: 'Maritim Hotel + Congress Centrum Ingolstadt',
    formattedAddress:
      'Maritim Hotel + Congress Centrum Ingolstadt, Schloßlände 24, 85049 Ingolstadt, Germany',
    file: 'Maritim Hotel - Ingolstadt 001.jpg',
    author: 'DALIBRI',
    license: 'CC BY-SA 4.0',
    directory: '3/36',
  },
  {
    name: 'Enso',
    formattedAddress: 'Enso, Bei der Arena 1, 85053 Ingolstadt, Germany',
    file: 'GER Ingolstadt, Bei der Arena 001.jpg',
    author: '-wuppertaler',
    license: 'CC BY 4.0',
    directory: '8/8c',
  },
  {
    name: 'ING Hotel',
    formattedAddress: 'ING Hotel, Neuburger Straße 17, 85057 Ingolstadt, Germany',
    file: 'GER Ingolstadt, Neuburger Straße 0015.jpg',
    author: '-wuppertaler',
    license: 'CC BY 4.0',
    directory: 'f/f3',
  },
  {
    name: 'Bavaria',
    formattedAddress: 'Bavaria, Feldkirchener Straße 67, 85055 Ingolstadt, Germany',
    file: 'GER Ingolstadt, Feldkirchener Straße 0002.jpg',
    author: '-wuppertaler',
    license: 'CC BY 4.0',
    directory: 'c/c3',
  },
  {
    name: "Art' Hotel Pfeffermühle",
    formattedAddress: "Art' Hotel Pfeffermühle, Manchinger Straße 68, 85053 Ingolstadt, Germany",
    file: 'GER Ingolstadt, Manchinger Straße 0005.jpg',
    author: '-wuppertaler',
    license: 'CC BY 4.0',
    directory: 'f/fb',
  },
  {
    name: 'Cross Inn',
    formattedAddress: 'Cross Inn, Neuer Graben 39, 49074 Osnabrück, Germany',
    file: 'Arcona LIVING Hotel.jpg',
    author: 'Mbn 1969',
    license: 'CC BY-SA 4.0',
    directory: '5/59',
  },
  {
    name: 'Holiday Inn Osnabrück',
    formattedAddress: 'Holiday Inn Osnabrück, Niedersachsenstraße 5, 49074 Osnabrück, Germany',
    file: '20231110 093632 Holiday Inn.jpg',
    author: 'Ramsch',
    license: 'CC BY-SA 4.0',
    directory: 'f/f4',
  },
  {
    name: 'Best Western Hotel Hohenzollern',
    formattedAddress:
      'Best Western Hotel Hohenzollern, Theodor-Heuss-Platz 5, 49074 Osnabrück, Germany',
    file: '20240107 154431 Hotel Hohenzollern.jpg',
    author: 'Ramsch',
    license: 'CC BY-SA 4.0',
    directory: '1/16',
  },
  {
    name: 'Ibis Budget',
    formattedAddress: 'Ibis Budget, Möserstraße 51, 49074 Osnabrück, Germany',
    file: 'Hotel ibis budget Osnabrueck City2.jpg',
    author: 'Ramsch',
    license: 'CC BY-SA 4.0',
    directory: '4/41',
  },
  {
    name: 'Romantikhotel Walhalla',
    formattedAddress: 'Romantikhotel Walhalla, Bierstraße 24, 49074 Osnabrück, Germany',
    file: 'Osnabrück, Hotel Walhalla.jpg',
    author: 'Rolf Kranz',
    license: 'CC BY-SA 4.0',
    directory: 'd/d5',
  },
  {
    name: 'Adelhoff',
    formattedAddress: 'Adelhoff, An der Petersburg 2, 49082 Osnabrück, Germany',
    file: '20231115 113850 Hotel Adelhoff 01.jpg',
    author: 'Ramsch',
    license: 'CC BY-SA 4.0',
    directory: '0/0e',
  },
  {
    name: 'Hotel Remarque',
    formattedAddress: 'Hotel Remarque, Natruper-Tor-Wall 1, 49076 Osnabrück, Germany',
    file: 'Steigenberger Hotel Remarque.jpg',
    author: 'Ramsch',
    license: 'CC BY-SA 4.0',
    directory: 'f/fc',
  },
])(
  'checks Ingolstadt or Osnabrück credited Commons metadata for $name',
  async ({ name, formattedAddress, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it.each([
  [
    'Hotel Ratswaage',
    'Hotel Ratswaage, Ratswaageplatz 1-4, 39104 Magdeburg, Germany',
    'HOTEL',
    'Hotel Ratswaage.jpg',
    'https://www.ratswaage.de/de/kontakt/',
  ],
  [
    'Ibis Styles',
    'Ibis Styles Magdeburg, Julius-Bremer-Straße 15, 39104 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/B280/index.en.shtml',
  ],
  [
    'Maritim Hotel',
    'Maritim Hotel, Otto-von-Guericke-Straße 87, 39104 Magdeburg, Germany',
    'HOTEL',
    'Maritim-Hotel in Magdeburg.jpg',
    'https://www.maritim.de/de/hotels/deutschland/hotel-magdeburg/anfahrt',
  ],
  [
    'Motel One',
    'Motel One, Domplatz 5, 39104 Magdeburg, Germany',
    'HOTEL',
    'Magdeburg, das Hotel One und die Türme des Domes.jpg',
    'https://www.motel-one.com/de/hotels/magdeburg/hotel-magdeburg/',
  ],
  [
    'artHOTEL Magdeburg',
    'artHOTEL Magdeburg, Breiter Weg 8-10, 39104 Magdeburg, Germany',
    'HOTEL',
    'Grüne Zitadelle.jpg',
    'https://arthotel-magdeburg.de/kontakt.html',
  ],
  [
    'DJH Jugendherberge Magdeburg',
    'DJH Jugendherberge Magdeburg, Leiterstraße 10, 39104 Magdeburg, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/jugendherbergen/magdeburg/',
  ],
  [
    'Alte Wache',
    'Alte Wache, Brandenburger Straße 2, 39104 Magdeburg, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Roncalli-Haus',
    'Roncalli-Haus, Max-Josef-Metzger-Straße 12, 39104 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://www.roncalli-haus.de/impressum/',
  ],
  [
    'Hotel Magdeburg City Center by Leonardo Hotels',
    'Hotel Magdeburg City Center by Leonardo Hotels, Bahnhofstraße 69, 39104 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://www.leonardo-hotels.de/magdeburg/leonardo-hotel-magdeburg-city-center',
  ],
  [
    'Wehrturm hinter der Auffahrt Möllenvogtei',
    'Wehrturm hinter der Auffahrt Möllenvogtei, Fürstenwall 3a, 39104 Magdeburg, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'B&B HOTEL Magdeburg-City',
    'B&B HOTEL Magdeburg-City, Otto-von-Guericke-Straße 34, 39104 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/de/hotel/magdeburg-city',
  ],
  [
    'CityHotel Magdeburg',
    'CityHotel Magdeburg, Konrad-Adenauer-Platz 1, 39104 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://www.cityhotel-magdeburg.de/kontakt',
  ],
  [
    'Golden Pearl Hotel & Restaurant',
    'Golden Pearl Hotel & Restaurant, Otto-von-Guericke-Straße, 39104 Magdeburg, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'sleep & go',
    'sleep & go, Rogätzer Straße 5a, 39106 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-sleep-and-go.de/kontakt/',
  ],
  [
    'Hotel Stadtfeld',
    'Hotel Stadtfeld, Maxim-Gorki-Straße 31/37, 39108 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://hotelstadtfeld.de/kontakt/',
  ],
  [
    'Best Western Hotel Geheimer Rat',
    'Best Western Hotel Geheimer Rat, Goethestraße 38, 39108 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://www.bestwestern.de/hotels/magdeburg/best-western-hotel-geheimer-rat/hotel',
  ],
  [
    'Sahneröschen',
    'Sahneröschen, Schönebecker Straße 1a, 39104 Magdeburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hotel Residenz Joop',
    'Hotel Residenz Joop, Jean-Burger-Straße 16, 39112 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://www.residenzjoop.de/en-gb/impressum',
  ],
  [
    'Pension Albergo',
    'Pension Albergo, Lübecker Straße 124, 39124 Magdeburg, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'City-Pension Magdeburg',
    'City-Pension Magdeburg, Warschauer Straße, 39104 Magdeburg, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'L&C-Elbresidenzen & Suites',
    'L&C-Elbresidenzen & Suites, Coquistraße 19, 39104 Magdeburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Das ELB',
    'Das ELB, Seilerweg 19, 39114 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://daselb.com/',
  ],
  [
    'Glow Apartment',
    'Glow Apartment, Lübecker Straße 23A, 39124 Magdeburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hotel Medaillon',
    'Hotel Medaillon, Braunschweiger Straße 8, 39112 Magdeburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-medaillon.de/impressum/',
  ],
  ['Aalreuse', 'Aalreuse, Kistenmacherstraße 20, 18055 Rostock, Germany', 'HOTEL', null, null],
  [
    'Die kleine Sonne',
    'Die kleine Sonne, Steinstraße 7, 18055 Rostock, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Vienna House Sonne',
    'Vienna House Sonne, Neuer Markt 2, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://www.wyndhamhotels.com/de-de/vienna-house/rostock-deutschland/vienna-house-sonne-rostock',
  ],
  [
    'rostock apartment',
    'rostock apartment, Große Wasserstraße 10, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://www.the-green.de/',
  ],
  [
    'Hotel Garni "Am Hopfenmarkt"',
    'Hotel Garni "Am Hopfenmarkt", Buchbinderstraße 10, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://am-hopfenmarkt.com/kontakt/',
  ],
  [
    'Am Hopfenmarkt',
    'Am Hopfenmarkt, Rostocker Heide, 18055 Rostock, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'blue doors hostel Altstadt',
    'Blue Doors Hostel Altstadt, Beginenberg 25, 18055 Rostock, Germany',
    'HOSTEL',
    'Rostock Beginenberg 25 2011-05-07.jpg',
    'https://bluedoorshostel.de/de/altstadt',
  ],
  [
    'Hotel Denkmal 13',
    'Hotel Denkmal 13, Große Wasserstraße 30, 18055 Rostock, Germany',
    'HOTEL',
    '2021 Rostock 04.jpg',
    'https://denkmal-13-rostock.de/KontaktRostock.html',
  ],
  [
    'Casita Maria',
    'Casita Maria, Beginenberg 2, 18055 Rostock, Germany',
    'HOTEL',
    'Rostock-Stadtmitte-Beginenberg 2.jpg',
    'https://casita-maria.de/',
  ],
  [
    'Pentahotel Rostock',
    'Pentahotel Rostock, Schwaansche Straße 6, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://www.pentahotels.com/de/hotels/deutschland/rostock',
  ],
  ['City-Pension', 'City-Pension, Krönkenhagen, 18055 Rostock, Germany', 'HOTEL', null, null],
  [
    'Hotel Garni, City Pension und "Kleiner Stadtspeicher"',
    'Hotel Garni, City Pension und "Kleiner Stadtspeicher", Krönkenhagen, 18055 Rostock, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Stadtvilla An der Viergelindenbrücke',
    'Stadtvilla An der Viergelindenbrücke, Ernst-Barlach-Straße 7A, 18055 Rostock, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Altes Hafenhaus',
    'Altes Hafenhaus, Strandstraße 93, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://www.altes-hafenhaus.de/',
  ],
  [
    'Nikolaikirche',
    'Nikolaikirche, Bei der Nikolaikirche 1, 18055 Rostock, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Verdi',
    'Hotel Verdi, Wollenweberstraße 28, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://www.hotel-verdi.de/',
  ],
  [
    'Altstadt Pension',
    'Altstadt Pension, Faule Straße 7, 18055 Rostock, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Ursprung Apartments',
    'Ursprung Apartments, Alter Markt 16, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://www.ursprung-rostock.de/pages/apartments.php',
  ],
  [
    'Nikolai Appartements',
    'Nikolai Appartements, Lohgerberstraße 37, 18055 Rostock, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'ScanHotels Stadthafen',
    'ScanHotels Stadthafen, Am Strande 6, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://scanhotels-stadthafen.de/en/imprint/',
  ],
  [
    'ScanHotels City',
    'ScanHotels City, Lange Straße 40, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://scanhotels-city.de/',
  ],
  [
    'Hotel Greifennest',
    'Hotel Greifennest, August-Bebel-Straße 49b, 18055 Rostock, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Rostock-Übernachtung',
    'Rostock-Übernachtung, Augustenstraße 49, 18055 Rostock, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'B&B Hotel Rostock-Hafen',
    'B&B Hotel Rostock-Hafen, Gaffelschonerweg 1, 18055 Rostock, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/de/hotel/rostock-hafen',
  ],
])(
  'matches the reviewed Magdeburg or Rostock listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['Hotel Ratswaage', 'Ratswaageplatz 999, 39104 Magdeburg, Germany', 'HOTEL'],
  ['Hotel Ratswaage', 'Ratswaageplatz, 39104 Magdeburg, Germany', 'HOTEL'],
  ['Hotel Ratswaage', 'Hotel Ratswaage, Ratswaageplatz 1-4, 39104 Magdeburg, Germany', 'HOSTEL'],
  ['Hotel Ratswaage', 'Ratswaageplatz 1-4, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Ratswaage unrelated',
    'Hotel Ratswaage, Ratswaageplatz 1-4, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  ['Ibis Styles', 'Julius-Bremer-Straße 999, 39104 Magdeburg, Germany', 'HOTEL'],
  ['Ibis Styles', 'Julius-Bremer-Straße, 39104 Magdeburg, Germany', 'HOTEL'],
  [
    'Ibis Styles',
    'Ibis Styles Magdeburg, Julius-Bremer-Straße 15, 39104 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['Ibis Styles', 'Julius-Bremer-Straße 15, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Ibis Styles unrelated',
    'Ibis Styles Magdeburg, Julius-Bremer-Straße 15, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  ['Maritim Hotel', 'Otto-von-Guericke-Straße 999, 39104 Magdeburg, Germany', 'HOTEL'],
  ['Maritim Hotel', 'Otto-von-Guericke-Straße, 39104 Magdeburg, Germany', 'HOTEL'],
  [
    'Maritim Hotel',
    'Maritim Hotel, Otto-von-Guericke-Straße 87, 39104 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['Maritim Hotel', 'Otto-von-Guericke-Straße 87, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Maritim Hotel unrelated',
    'Maritim Hotel, Otto-von-Guericke-Straße 87, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  ['Motel One', 'Domplatz 999, 39104 Magdeburg, Germany', 'HOTEL'],
  ['Motel One', 'Domplatz, 39104 Magdeburg, Germany', 'HOTEL'],
  ['Motel One', 'Motel One, Domplatz 5, 39104 Magdeburg, Germany', 'HOSTEL'],
  ['Motel One', 'Domplatz 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Motel One unrelated', 'Motel One, Domplatz 5, 39104 Magdeburg, Germany', 'HOTEL'],
  ['artHOTEL Magdeburg', 'Breiter Weg 999, 39104 Magdeburg, Germany', 'HOTEL'],
  ['artHOTEL Magdeburg', 'Breiter Weg, 39104 Magdeburg, Germany', 'HOTEL'],
  [
    'artHOTEL Magdeburg',
    'artHOTEL Magdeburg, Breiter Weg 8-10, 39104 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['artHOTEL Magdeburg', 'Breiter Weg 8-10, 10115 Berlin, Germany', 'HOTEL'],
  [
    'artHOTEL Magdeburg unrelated',
    'artHOTEL Magdeburg, Breiter Weg 8-10, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Magdeburg', 'Leiterstraße 999, 39104 Magdeburg, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Magdeburg', 'Leiterstraße, 39104 Magdeburg, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Magdeburg',
    'DJH Jugendherberge Magdeburg, Leiterstraße 10, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Magdeburg', 'Leiterstraße 10, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Magdeburg unrelated',
    'DJH Jugendherberge Magdeburg, Leiterstraße 10, 39104 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['Roncalli-Haus', 'Max-Josef-Metzger-Straße 999, 39104 Magdeburg, Germany', 'HOTEL'],
  ['Roncalli-Haus', 'Max-Josef-Metzger-Straße, 39104 Magdeburg, Germany', 'HOTEL'],
  [
    'Roncalli-Haus',
    'Roncalli-Haus, Max-Josef-Metzger-Straße 12, 39104 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['Roncalli-Haus', 'Max-Josef-Metzger-Straße 12, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Roncalli-Haus unrelated',
    'Roncalli-Haus, Max-Josef-Metzger-Straße 12, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  [
    'Hotel Magdeburg City Center by Leonardo Hotels',
    'Bahnhofstraße 999, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  [
    'Hotel Magdeburg City Center by Leonardo Hotels',
    'Bahnhofstraße, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  [
    'Hotel Magdeburg City Center by Leonardo Hotels',
    'Hotel Magdeburg City Center by Leonardo Hotels, Bahnhofstraße 69, 39104 Magdeburg, Germany',
    'HOSTEL',
  ],
  [
    'Hotel Magdeburg City Center by Leonardo Hotels',
    'Bahnhofstraße 69, 10115 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Hotel Magdeburg City Center by Leonardo Hotels unrelated',
    'Hotel Magdeburg City Center by Leonardo Hotels, Bahnhofstraße 69, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  ['B&B HOTEL Magdeburg-City', 'Otto-von-Guericke-Straße 999, 39104 Magdeburg, Germany', 'HOTEL'],
  ['B&B HOTEL Magdeburg-City', 'Otto-von-Guericke-Straße, 39104 Magdeburg, Germany', 'HOTEL'],
  [
    'B&B HOTEL Magdeburg-City',
    'B&B HOTEL Magdeburg-City, Otto-von-Guericke-Straße 34, 39104 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['B&B HOTEL Magdeburg-City', 'Otto-von-Guericke-Straße 34, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B HOTEL Magdeburg-City unrelated',
    'B&B HOTEL Magdeburg-City, Otto-von-Guericke-Straße 34, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  ['CityHotel Magdeburg', 'Konrad-Adenauer-Platz 999, 39104 Magdeburg, Germany', 'HOTEL'],
  ['CityHotel Magdeburg', 'Konrad-Adenauer-Platz, 39104 Magdeburg, Germany', 'HOTEL'],
  [
    'CityHotel Magdeburg',
    'CityHotel Magdeburg, Konrad-Adenauer-Platz 1, 39104 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['CityHotel Magdeburg', 'Konrad-Adenauer-Platz 1, 10115 Berlin, Germany', 'HOTEL'],
  [
    'CityHotel Magdeburg unrelated',
    'CityHotel Magdeburg, Konrad-Adenauer-Platz 1, 39104 Magdeburg, Germany',
    'HOTEL',
  ],
  ['sleep & go', 'Rogätzer Straße 999, 39106 Magdeburg, Germany', 'HOTEL'],
  ['sleep & go', 'Rogätzer Straße, 39106 Magdeburg, Germany', 'HOTEL'],
  ['sleep & go', 'sleep & go, Rogätzer Straße 5a, 39106 Magdeburg, Germany', 'HOSTEL'],
  ['sleep & go', 'Rogätzer Straße 5a, 10115 Berlin, Germany', 'HOTEL'],
  ['sleep & go unrelated', 'sleep & go, Rogätzer Straße 5a, 39106 Magdeburg, Germany', 'HOTEL'],
  ['Hotel Stadtfeld', 'Maxim-Gorki-Straße 999, 39108 Magdeburg, Germany', 'HOTEL'],
  ['Hotel Stadtfeld', 'Maxim-Gorki-Straße, 39108 Magdeburg, Germany', 'HOTEL'],
  [
    'Hotel Stadtfeld',
    'Hotel Stadtfeld, Maxim-Gorki-Straße 31/37, 39108 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['Hotel Stadtfeld', 'Maxim-Gorki-Straße 31/37, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Stadtfeld unrelated',
    'Hotel Stadtfeld, Maxim-Gorki-Straße 31/37, 39108 Magdeburg, Germany',
    'HOTEL',
  ],
  ['Best Western Hotel Geheimer Rat', 'Goethestraße 999, 39108 Magdeburg, Germany', 'HOTEL'],
  ['Best Western Hotel Geheimer Rat', 'Goethestraße, 39108 Magdeburg, Germany', 'HOTEL'],
  [
    'Best Western Hotel Geheimer Rat',
    'Best Western Hotel Geheimer Rat, Goethestraße 38, 39108 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['Best Western Hotel Geheimer Rat', 'Goethestraße 38, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Best Western Hotel Geheimer Rat unrelated',
    'Best Western Hotel Geheimer Rat, Goethestraße 38, 39108 Magdeburg, Germany',
    'HOTEL',
  ],
  ['Hotel Residenz Joop', 'Jean-Burger-Straße 999, 39112 Magdeburg, Germany', 'HOTEL'],
  ['Hotel Residenz Joop', 'Jean-Burger-Straße, 39112 Magdeburg, Germany', 'HOTEL'],
  [
    'Hotel Residenz Joop',
    'Hotel Residenz Joop, Jean-Burger-Straße 16, 39112 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['Hotel Residenz Joop', 'Jean-Burger-Straße 16, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Residenz Joop unrelated',
    'Hotel Residenz Joop, Jean-Burger-Straße 16, 39112 Magdeburg, Germany',
    'HOTEL',
  ],
  ['Das ELB', 'Seilerweg 999, 39114 Magdeburg, Germany', 'HOTEL'],
  ['Das ELB', 'Seilerweg, 39114 Magdeburg, Germany', 'HOTEL'],
  ['Das ELB', 'Das ELB, Seilerweg 19, 39114 Magdeburg, Germany', 'HOSTEL'],
  ['Das ELB', 'Seilerweg 19, 10115 Berlin, Germany', 'HOTEL'],
  ['Das ELB unrelated', 'Das ELB, Seilerweg 19, 39114 Magdeburg, Germany', 'HOTEL'],
  ['Hotel Medaillon', 'Braunschweiger Straße 999, 39112 Magdeburg, Germany', 'HOTEL'],
  ['Hotel Medaillon', 'Braunschweiger Straße, 39112 Magdeburg, Germany', 'HOTEL'],
  [
    'Hotel Medaillon',
    'Hotel Medaillon, Braunschweiger Straße 8, 39112 Magdeburg, Germany',
    'HOSTEL',
  ],
  ['Hotel Medaillon', 'Braunschweiger Straße 8, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Medaillon unrelated',
    'Hotel Medaillon, Braunschweiger Straße 8, 39112 Magdeburg, Germany',
    'HOTEL',
  ],
  ['Vienna House Sonne', 'Neuer Markt 999, 18055 Rostock, Germany', 'HOTEL'],
  ['Vienna House Sonne', 'Neuer Markt, 18055 Rostock, Germany', 'HOTEL'],
  ['Vienna House Sonne', 'Vienna House Sonne, Neuer Markt 2, 18055 Rostock, Germany', 'HOSTEL'],
  ['Vienna House Sonne', 'Neuer Markt 2, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Vienna House Sonne unrelated',
    'Vienna House Sonne, Neuer Markt 2, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['rostock apartment', 'Große Wasserstraße 999, 18055 Rostock, Germany', 'HOTEL'],
  ['rostock apartment', 'Große Wasserstraße, 18055 Rostock, Germany', 'HOTEL'],
  [
    'rostock apartment',
    'rostock apartment, Große Wasserstraße 10, 18055 Rostock, Germany',
    'HOSTEL',
  ],
  ['rostock apartment', 'Große Wasserstraße 10, 10115 Berlin, Germany', 'HOTEL'],
  [
    'rostock apartment unrelated',
    'rostock apartment, Große Wasserstraße 10, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['Hotel Garni "Am Hopfenmarkt"', 'Buchbinderstraße 999, 18055 Rostock, Germany', 'HOTEL'],
  ['Hotel Garni "Am Hopfenmarkt"', 'Buchbinderstraße, 18055 Rostock, Germany', 'HOTEL'],
  [
    'Hotel Garni "Am Hopfenmarkt"',
    'Hotel Garni "Am Hopfenmarkt", Buchbinderstraße 10, 18055 Rostock, Germany',
    'HOSTEL',
  ],
  ['Hotel Garni "Am Hopfenmarkt"', 'Buchbinderstraße 10, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Garni "Am Hopfenmarkt" unrelated',
    'Hotel Garni "Am Hopfenmarkt", Buchbinderstraße 10, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['blue doors hostel Altstadt', 'Beginenberg 999, 18055 Rostock, Germany', 'HOSTEL'],
  ['blue doors hostel Altstadt', 'Beginenberg, 18055 Rostock, Germany', 'HOSTEL'],
  [
    'blue doors hostel Altstadt',
    'Blue Doors Hostel Altstadt, Beginenberg 25, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['blue doors hostel Altstadt', 'Beginenberg 25, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'blue doors hostel Altstadt unrelated',
    'Blue Doors Hostel Altstadt, Beginenberg 25, 18055 Rostock, Germany',
    'HOSTEL',
  ],
  ['Hotel Denkmal 13', 'Große Wasserstraße 999, 18055 Rostock, Germany', 'HOTEL'],
  ['Hotel Denkmal 13', 'Große Wasserstraße, 18055 Rostock, Germany', 'HOTEL'],
  ['Hotel Denkmal 13', 'Hotel Denkmal 13, Große Wasserstraße 30, 18055 Rostock, Germany', 'HOSTEL'],
  ['Hotel Denkmal 13', 'Große Wasserstraße 30, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Denkmal 13 unrelated',
    'Hotel Denkmal 13, Große Wasserstraße 30, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['Casita Maria', 'Beginenberg 999, 18055 Rostock, Germany', 'HOTEL'],
  ['Casita Maria', 'Beginenberg, 18055 Rostock, Germany', 'HOTEL'],
  ['Casita Maria', 'Casita Maria, Beginenberg 2, 18055 Rostock, Germany', 'HOSTEL'],
  ['Casita Maria', 'Beginenberg 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Casita Maria unrelated', 'Casita Maria, Beginenberg 2, 18055 Rostock, Germany', 'HOTEL'],
  ['Pentahotel Rostock', 'Schwaansche Straße 999, 18055 Rostock, Germany', 'HOTEL'],
  ['Pentahotel Rostock', 'Schwaansche Straße, 18055 Rostock, Germany', 'HOTEL'],
  [
    'Pentahotel Rostock',
    'Pentahotel Rostock, Schwaansche Straße 6, 18055 Rostock, Germany',
    'HOSTEL',
  ],
  ['Pentahotel Rostock', 'Schwaansche Straße 6, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Pentahotel Rostock unrelated',
    'Pentahotel Rostock, Schwaansche Straße 6, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['Altes Hafenhaus', 'Strandstraße 999, 18055 Rostock, Germany', 'HOTEL'],
  ['Altes Hafenhaus', 'Strandstraße, 18055 Rostock, Germany', 'HOTEL'],
  ['Altes Hafenhaus', 'Altes Hafenhaus, Strandstraße 93, 18055 Rostock, Germany', 'HOSTEL'],
  ['Altes Hafenhaus', 'Strandstraße 93, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Altes Hafenhaus unrelated',
    'Altes Hafenhaus, Strandstraße 93, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['Hotel Verdi', 'Wollenweberstraße 999, 18055 Rostock, Germany', 'HOTEL'],
  ['Hotel Verdi', 'Wollenweberstraße, 18055 Rostock, Germany', 'HOTEL'],
  ['Hotel Verdi', 'Hotel Verdi, Wollenweberstraße 28, 18055 Rostock, Germany', 'HOSTEL'],
  ['Hotel Verdi', 'Wollenweberstraße 28, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Verdi unrelated', 'Hotel Verdi, Wollenweberstraße 28, 18055 Rostock, Germany', 'HOTEL'],
  ['Ursprung Apartments', 'Alter Markt 999, 18055 Rostock, Germany', 'HOTEL'],
  ['Ursprung Apartments', 'Alter Markt, 18055 Rostock, Germany', 'HOTEL'],
  ['Ursprung Apartments', 'Ursprung Apartments, Alter Markt 16, 18055 Rostock, Germany', 'HOSTEL'],
  ['Ursprung Apartments', 'Alter Markt 16, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Ursprung Apartments unrelated',
    'Ursprung Apartments, Alter Markt 16, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['ScanHotels Stadthafen', 'Am Strande 999, 18055 Rostock, Germany', 'HOTEL'],
  ['ScanHotels Stadthafen', 'Am Strande, 18055 Rostock, Germany', 'HOTEL'],
  [
    'ScanHotels Stadthafen',
    'ScanHotels Stadthafen, Am Strande 6, 18055 Rostock, Germany',
    'HOSTEL',
  ],
  ['ScanHotels Stadthafen', 'Am Strande 6, 10115 Berlin, Germany', 'HOTEL'],
  [
    'ScanHotels Stadthafen unrelated',
    'ScanHotels Stadthafen, Am Strande 6, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['ScanHotels City', 'Lange Straße 999, 18055 Rostock, Germany', 'HOTEL'],
  ['ScanHotels City', 'Lange Straße, 18055 Rostock, Germany', 'HOTEL'],
  ['ScanHotels City', 'ScanHotels City, Lange Straße 40, 18055 Rostock, Germany', 'HOSTEL'],
  ['ScanHotels City', 'Lange Straße 40, 10115 Berlin, Germany', 'HOTEL'],
  [
    'ScanHotels City unrelated',
    'ScanHotels City, Lange Straße 40, 18055 Rostock, Germany',
    'HOTEL',
  ],
  ['B&B Hotel Rostock-Hafen', 'Gaffelschonerweg 999, 18055 Rostock, Germany', 'HOTEL'],
  ['B&B Hotel Rostock-Hafen', 'Gaffelschonerweg, 18055 Rostock, Germany', 'HOTEL'],
  [
    'B&B Hotel Rostock-Hafen',
    'B&B Hotel Rostock-Hafen, Gaffelschonerweg 1, 18055 Rostock, Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Rostock-Hafen', 'Gaffelschonerweg 1, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B Hotel Rostock-Hafen unrelated',
    'B&B Hotel Rostock-Hafen, Gaffelschonerweg 1, 18055 Rostock, Germany',
    'HOTEL',
  ],
])(
  'rejects unverified Magdeburg or Rostock identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it.each([
  {
    name: 'Hotel Ratswaage',
    formattedAddress: 'Hotel Ratswaage, Ratswaageplatz 1-4, 39104 Magdeburg, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel Ratswaage.jpg',
    author: 'Olaf Meister',
    license: 'CC BY-SA 4.0',
    directory: '0/0f',
  },
  {
    name: 'Maritim Hotel',
    formattedAddress: 'Maritim Hotel, Otto-von-Guericke-Straße 87, 39104 Magdeburg, Germany',
    accommodationType: 'HOTEL',
    file: 'Maritim-Hotel in Magdeburg.jpg',
    author: 'Torsten Maue',
    license: 'CC BY 2.0',
    directory: 'd/d4',
  },
  {
    name: 'Motel One',
    formattedAddress: 'Motel One, Domplatz 5, 39104 Magdeburg, Germany',
    accommodationType: 'HOTEL',
    file: 'Magdeburg, das Hotel One und die Türme des Domes.jpg',
    author: 'Dguendel',
    license: 'CC BY 4.0',
    directory: 'd/d5',
  },
  {
    name: 'artHOTEL Magdeburg',
    formattedAddress: 'artHOTEL Magdeburg, Breiter Weg 8-10, 39104 Magdeburg, Germany',
    accommodationType: 'HOTEL',
    file: 'Grüne Zitadelle.jpg',
    author: 'Barnos',
    license: 'CC BY-SA 4.0',
    directory: '4/45',
  },
  {
    name: 'blue doors hostel Altstadt',
    formattedAddress: 'Blue Doors Hostel Altstadt, Beginenberg 25, 18055 Rostock, Germany',
    accommodationType: 'HOSTEL',
    file: 'Rostock Beginenberg 25 2011-05-07.jpg',
    author: 'Schiwago',
    license: 'CC BY-SA 3.0',
    directory: '2/27',
  },
  {
    name: 'Hotel Denkmal 13',
    formattedAddress: 'Hotel Denkmal 13, Große Wasserstraße 30, 18055 Rostock, Germany',
    accommodationType: 'HOTEL',
    file: '2021 Rostock 04.jpg',
    author: 'Derbrauni',
    license: 'CC BY-SA 4.0',
    directory: '7/7e',
  },
  {
    name: 'Casita Maria',
    formattedAddress: 'Casita Maria, Beginenberg 2, 18055 Rostock, Germany',
    accommodationType: 'HOTEL',
    file: 'Rostock-Stadtmitte-Beginenberg 2.jpg',
    author: 'Tremlin',
    license: 'CC BY-SA 3.0',
    directory: '3/32',
  },
])(
  'checks Magdeburg or Rostock credited Commons metadata for $name',
  async ({ name, formattedAddress, accommodationType, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it.each([
  [
    'Boardinghouse Bielefeld Altstadt',
    'Boardinghouse Bielefeld Altstadt, Niedernstraße 5-7, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.boardinghouse-bielefeld.de/hotel/de/impressum/',
  ],
  [
    'Ibis Styles Bielefeld',
    'Ibis Styles Bielefeld, Niederwall 31-35, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/B8G6/index.de.shtml',
  ],
  [
    'Centro Hotel Ravensberger Hof',
    'Centro Hotel Ravensberger Hof, Güsenstraße 4, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://ravensbergerhof.com/impressum-2',
  ],
  [
    'Altstadt Hotel Bielefeld',
    'Altstadt Hotel Bielefeld, Ritterstraße 15, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://altstadt-hotel-bielefeld.de/',
  ],
  ['Zzzpace', 'Zzzpace, Oberntorwall 22, 33602 Bielefeld, Germany', 'HOTEL', null, null],
  [
    'aappartel boardinghouse city center',
    'aappartel boardinghouse city center, Friedrich-Verleger-Straße 1, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.aappartel.de/de/',
  ],
  [
    'DJH Jugendherberge Jugendgästehaus Bielefeld',
    'DJH Jugendherberge Jugendgästehaus Bielefeld, Hermann-Kleinewächter-Straße 1, 33602 Bielefeld, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/jugendherbergen/bielefeld/',
  ],
  [
    "Local's Stadthotel Bielefeld",
    "Local's Stadthotel Bielefeld, Bahnhofstraße 32, 33602 Bielefeld, Germany",
    'HOTEL',
    null,
    'https://www.localshotel.de/impressum',
  ],
  [
    'Légère Hotel',
    'Légère Hotel, Neumarkt 2, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.legere-hotelgroup.com/en/hotels/legere-hotel-bielefeld',
  ],
  [
    'Stay-Inn Boardinghouse',
    'Stay-Inn Boardinghouse, Herforder Straße 29, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.stay-inn-bielefeld.de/kontakt.html',
  ],
  [
    'Sunday Hotel Bielefeld Johannisberg',
    'Sunday Hotel Bielefeld Johannisberg, Am Johannisberg 5, 33615 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://bielefeld.booksundays.com/about.html',
  ],
  [
    'Bartsch',
    'Bartsch, Viktoriastraße 54, 33602 Bielefeld, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Bartsch',
    'Bartsch, Viktoriastraße 54, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.hotel-restaurant-bartsch.de/',
  ],
  [
    'légère express bielefeld',
    'légère express bielefeld, Kavalleriestraße 9, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.legere-hotelgroup.com/hotels/legere-express-bielefeld',
  ],
  [
    'Hotel Wali',
    'Hotel Wali, August-Bebel-Straße 83, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.wali-hotel.de/kontakt.html',
  ],
  [
    'smartments',
    'smartments, Bahnhofstraße 55, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://smartments.com/de/serviced-apartments-bielefeld/hauptbahnhof/',
  ],
  [
    'Entrada',
    'Entrada, Walther-Rathenau-Straße 28, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.entrada-bielefeld.de/impressum.html',
  ],
  [
    'Steigenberger Hotel Bielefelder Hof',
    'Steigenberger Hotel Bielefelder Hof, Am Bahnhof 3, 33602 Bielefeld, Germany',
    'HOTEL',
    'BielefelderHof.JPG',
    'https://hrewards.com/de/steigenberger-hotel-bielefelder-hof',
  ],
  [
    'Boardinghouse City Home',
    'Boardinghouse City Home, Jöllenbecker Straße 36, 33613 Bielefeld, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Motelo Hostel',
    'Motelo Hostel, Detmolder Straße 108, 33604 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.motelo-bielefeld.de/impressum',
  ],
  [
    'Stayery',
    'Stayery, Herforder Straße 69, 33602 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://www.stayery.com/de/hotel-bielefeld/',
  ],
  [
    'B&B Hotel',
    'B&B Hotel, Europa Platz 2, 33613 Bielefeld, Germany',
    'HOTEL',
    'B&B Hotel Bielefeld.jpg',
    'https://www.hotel-bb.com/de/hotel/bielefeld-city',
  ],
  [
    'WALDHOTEL Brand´s - Busch',
    'WALDHOTEL Brand´s - Busch, Furtwänglerstraße 52, 33604 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://brandsbusch.de/',
  ],
  [
    'Hotel Lindenhof',
    'Hotel Lindenhof, Quellenhofweg 133, 33617 Bielefeld, Germany',
    'HOTEL',
    null,
    'https://lindenhof-bielefeld.de/kontakt/',
  ],
  [
    'Hey! Halle - Dein Stadthotel',
    'Hey! Halle - Dein Stadthotel, Rathausstraße 3, 06108 Halle (Saale), Germany',
    'HOTEL',
    'HAL-Rathausstr03.JPG',
    'https://www.hey-halle-dein-stadthotel.de/kontakt',
  ],
  [
    'Hotel-Pension Am Ratshof',
    'Hotel-Pension Am Ratshof, Rathausstraße 14, 06108 Halle (Saale), Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Am Alten Markt',
    'Am Alten Markt, Schmeerstraße 3, 06108 Halle (Saale), Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Zum kleinen Sandberg',
    'Hotel Zum kleinen Sandberg, Kleiner Sandberg 5, 06108 Halle (Saale), Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Home2Share',
    'Home2Share, Großer Berlin 12, 06108 Halle (Saale), Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  ['مروان', 'مروان, Zenkerstraße, 06108 Halle (Saale), Germany', 'SHORT_TERM_RENTAL', null, null],
  [
    'Schweizer Hof',
    'Schweizer Hof, Waisenhausring 15, 06108 Halle (Saale), Germany',
    'HOTEL',
    null,
    'https://www.schweizer-hof.com/kontakt/',
  ],
  [
    'B&B Hotel Halle (Saale)',
    'B&B Hotel Halle (Saale), Hallorenring 9c, 06108 Halle (Saale), Germany',
    'HOTEL',
    'B&B Hotel Halle 8758.jpg',
    'https://www.hotel-bb.com/de/hotel/halle-saale',
  ],
  [
    'Hotel am Stadtbad',
    'Hotel am Stadtbad, Große Steinstraße 63, 06108 Halle (Saale), Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'DJH Jugendherberge Halle',
    'DJH Jugendherberge Halle, Große Steinstraße 60, 06108 Halle (Saale), Germany',
    'HOSTEL',
    'GroßeSteinstr.60 Jugendherberge.JPG',
    'https://www.jugendherberge.de/jugendherbergen/halle/?path=%2Fportraet%2F',
  ],
  [
    'DORMERO Hotel Rotes Ross',
    'DORMERO Hotel Rotes Ross, Leipziger Straße 76, 06108 Halle (Saale), Germany',
    'HOTEL',
    'Halle (Saale), Leipziger Straße 76 20170718-001.jpg',
    'https://www.dormero.de/hotel-halle/',
  ],
  [
    'Marthahaus',
    'Marthahaus, Adam-Kuckhoff-Straße 5, 06108 Halle (Saale), Germany',
    'HOTEL',
    'HAL-AdamKuckhoff05 Marthahaus.JPG',
    'https://stiftung-marthahaus.de/hotel/lage-anreise/',
  ],
  [
    'Martha-Haus',
    'Martha-Haus, Adam-Kuckhoff-Straße 5, 06108 Halle (Saale), Germany',
    'HOTEL',
    'HAL-AdamKuckhoff05 Marthahaus.JPG',
    'https://stiftung-marthahaus.de/hotel/lage-anreise/',
  ],
  [
    'Marthahaus',
    'Marthahaus, Adam-Kuckhoff-Straße 5, 06108 Halle (Saale), Germany',
    'HOTEL',
    'HAL-AdamKuckhoff05 Marthahaus.JPG',
    'https://stiftung-marthahaus.de/hotel/lage-anreise/',
  ],
  [
    'Appartementhaus am Dom',
    'Appartementhaus am Dom, Robert-Franz-Ring 4, 06108 Halle (Saale), Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hostel No5',
    'Hostel No5, Robert-Franz-Ring 5, 06108 Halle (Saale), Germany',
    'HOTEL',
    null,
    'https://www.hostel-no5.de/',
  ],
  [
    'Ankerhof',
    'Ankerhof, Ankerstraße 2 a, 06108 Halle (Saale), Germany',
    'HOTEL',
    'Halle (Saale), Hotel Ankerhof.jpg',
    'https://ankerhof.de/kontakt',
  ],
  [
    'Dorint Hotel',
    'Dorint Hotel, Dorotheenstraße 12, 06108 Halle (Saale), Germany',
    'HOTEL',
    'HalleDorintCharlottenhof.jpg',
    'https://hotel-halle-saale.dorint.com/de/anreise-kontakt',
  ],
  [
    'Hotel am Steintor',
    'Hotel am Steintor, Krukenbergstraße 29, 06112 Halle (Saale), Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'A. Könitz',
    'A. Könitz, Krukenbergstraße 26, 06112 Halle (Saale), Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hostel im Medizinerviertel',
    'Hostel im Medizinerviertel, Forsterstraße 50, 06112 Halle (Saale), Germany',
    'HOSTEL',
    null,
    null,
  ],
  [
    'the niu Ridge',
    'the niu Ridge, Riebeckplatz 10, 06110 Halle (Saale), Germany',
    'HOTEL',
    'The niu Ridge Halle 02.jpg',
    'https://www.ihg.com/holidayinn/hotels/de/de/halle/zhzrh/hoteldetail/directions',
  ],
  [
    'Galeriehotel Esprit',
    'Galeriehotel Esprit, Torstraße 7, 06110 Halle (Saale), Germany',
    'HOTEL',
    null,
    'https://esprithotel.jimdofree.com/',
  ],
  ['Solitaire', 'Solitaire, Streiberstraße 38, 06110 Halle (Saale), Germany', 'HOTEL', null, null],
])(
  'matches the reviewed Bielefeld or Halle (Saale) listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['Boardinghouse Bielefeld Altstadt', 'Niedernstraße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Boardinghouse Bielefeld Altstadt', 'Niedernstraße, 33602 Bielefeld, Germany', 'HOTEL'],
  [
    'Boardinghouse Bielefeld Altstadt',
    'Boardinghouse Bielefeld Altstadt, Niedernstraße 5-7, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['Boardinghouse Bielefeld Altstadt', 'Niedernstraße 5-7, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Boardinghouse Bielefeld Altstadt unrelated',
    'Boardinghouse Bielefeld Altstadt, Niedernstraße 5-7, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Ibis Styles Bielefeld', 'Niederwall 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Ibis Styles Bielefeld', 'Niederwall, 33602 Bielefeld, Germany', 'HOTEL'],
  [
    'Ibis Styles Bielefeld',
    'Ibis Styles Bielefeld, Niederwall 31-35, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['Ibis Styles Bielefeld', 'Niederwall 31-35, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Ibis Styles Bielefeld unrelated',
    'Ibis Styles Bielefeld, Niederwall 31-35, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Centro Hotel Ravensberger Hof', 'Güsenstraße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Centro Hotel Ravensberger Hof', 'Güsenstraße, 33602 Bielefeld, Germany', 'HOTEL'],
  [
    'Centro Hotel Ravensberger Hof',
    'Centro Hotel Ravensberger Hof, Güsenstraße 4, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['Centro Hotel Ravensberger Hof', 'Güsenstraße 4, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Centro Hotel Ravensberger Hof unrelated',
    'Centro Hotel Ravensberger Hof, Güsenstraße 4, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Altstadt Hotel Bielefeld', 'Ritterstraße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Altstadt Hotel Bielefeld', 'Ritterstraße, 33602 Bielefeld, Germany', 'HOTEL'],
  [
    'Altstadt Hotel Bielefeld',
    'Altstadt Hotel Bielefeld, Ritterstraße 15, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['Altstadt Hotel Bielefeld', 'Ritterstraße 15, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Altstadt Hotel Bielefeld unrelated',
    'Altstadt Hotel Bielefeld, Ritterstraße 15, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  [
    'aappartel boardinghouse city center',
    'Friedrich-Verleger-Straße 999, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  [
    'aappartel boardinghouse city center',
    'Friedrich-Verleger-Straße, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  [
    'aappartel boardinghouse city center',
    'aappartel boardinghouse city center, Friedrich-Verleger-Straße 1, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  [
    'aappartel boardinghouse city center',
    'Friedrich-Verleger-Straße 1, 10115 Berlin, Germany',
    'HOTEL',
  ],
  [
    'aappartel boardinghouse city center unrelated',
    'aappartel boardinghouse city center, Friedrich-Verleger-Straße 1, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  [
    'DJH Jugendherberge Jugendgästehaus Bielefeld',
    'Hermann-Kleinewächter-Straße 999, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  [
    'DJH Jugendherberge Jugendgästehaus Bielefeld',
    'Hermann-Kleinewächter-Straße, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  [
    'DJH Jugendherberge Jugendgästehaus Bielefeld',
    'DJH Jugendherberge Jugendgästehaus Bielefeld, Hermann-Kleinewächter-Straße 1, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  [
    'DJH Jugendherberge Jugendgästehaus Bielefeld',
    'Hermann-Kleinewächter-Straße 1, 10115 Berlin, Germany',
    'HOSTEL',
  ],
  [
    'DJH Jugendherberge Jugendgästehaus Bielefeld unrelated',
    'DJH Jugendherberge Jugendgästehaus Bielefeld, Hermann-Kleinewächter-Straße 1, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  ["Local's Stadthotel Bielefeld", 'Bahnhofstraße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ["Local's Stadthotel Bielefeld", 'Bahnhofstraße, 33602 Bielefeld, Germany', 'HOTEL'],
  [
    "Local's Stadthotel Bielefeld",
    "Local's Stadthotel Bielefeld, Bahnhofstraße 32, 33602 Bielefeld, Germany",
    'HOSTEL',
  ],
  ["Local's Stadthotel Bielefeld", 'Bahnhofstraße 32, 10115 Berlin, Germany', 'HOTEL'],
  [
    "Local's Stadthotel Bielefeld unrelated",
    "Local's Stadthotel Bielefeld, Bahnhofstraße 32, 33602 Bielefeld, Germany",
    'HOTEL',
  ],
  ['Légère Hotel', 'Neumarkt 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Légère Hotel', 'Neumarkt, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Légère Hotel', 'Légère Hotel, Neumarkt 2, 33602 Bielefeld, Germany', 'HOSTEL'],
  ['Légère Hotel', 'Neumarkt 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Légère Hotel unrelated', 'Légère Hotel, Neumarkt 2, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Stay-Inn Boardinghouse', 'Herforder Straße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Stay-Inn Boardinghouse', 'Herforder Straße, 33602 Bielefeld, Germany', 'HOTEL'],
  [
    'Stay-Inn Boardinghouse',
    'Stay-Inn Boardinghouse, Herforder Straße 29, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['Stay-Inn Boardinghouse', 'Herforder Straße 29, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Stay-Inn Boardinghouse unrelated',
    'Stay-Inn Boardinghouse, Herforder Straße 29, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Sunday Hotel Bielefeld Johannisberg', 'Am Johannisberg 999, 33615 Bielefeld, Germany', 'HOTEL'],
  ['Sunday Hotel Bielefeld Johannisberg', 'Am Johannisberg, 33615 Bielefeld, Germany', 'HOTEL'],
  [
    'Sunday Hotel Bielefeld Johannisberg',
    'Sunday Hotel Bielefeld Johannisberg, Am Johannisberg 5, 33615 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['Sunday Hotel Bielefeld Johannisberg', 'Am Johannisberg 5, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Sunday Hotel Bielefeld Johannisberg unrelated',
    'Sunday Hotel Bielefeld Johannisberg, Am Johannisberg 5, 33615 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Bartsch', 'Viktoriastraße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Bartsch', 'Viktoriastraße, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Bartsch', 'Bartsch, Viktoriastraße 54, 33602 Bielefeld, Germany', 'HOSTEL'],
  ['Bartsch', 'Viktoriastraße 54, 10115 Berlin, Germany', 'HOTEL'],
  ['Bartsch unrelated', 'Bartsch, Viktoriastraße 54, 33602 Bielefeld, Germany', 'HOTEL'],
  ['légère express bielefeld', 'Kavalleriestraße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['légère express bielefeld', 'Kavalleriestraße, 33602 Bielefeld, Germany', 'HOTEL'],
  [
    'légère express bielefeld',
    'légère express bielefeld, Kavalleriestraße 9, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['légère express bielefeld', 'Kavalleriestraße 9, 10115 Berlin, Germany', 'HOTEL'],
  [
    'légère express bielefeld unrelated',
    'légère express bielefeld, Kavalleriestraße 9, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Hotel Wali', 'August-Bebel-Straße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Hotel Wali', 'August-Bebel-Straße, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Hotel Wali', 'Hotel Wali, August-Bebel-Straße 83, 33602 Bielefeld, Germany', 'HOSTEL'],
  ['Hotel Wali', 'August-Bebel-Straße 83, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Wali unrelated', 'Hotel Wali, August-Bebel-Straße 83, 33602 Bielefeld, Germany', 'HOTEL'],
  ['smartments', 'Bahnhofstraße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['smartments', 'Bahnhofstraße, 33602 Bielefeld, Germany', 'HOTEL'],
  ['smartments', 'smartments, Bahnhofstraße 55, 33602 Bielefeld, Germany', 'HOSTEL'],
  ['smartments', 'Bahnhofstraße 55, 10115 Berlin, Germany', 'HOTEL'],
  ['smartments unrelated', 'smartments, Bahnhofstraße 55, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Entrada', 'Walther-Rathenau-Straße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Entrada', 'Walther-Rathenau-Straße, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Entrada', 'Entrada, Walther-Rathenau-Straße 28, 33602 Bielefeld, Germany', 'HOSTEL'],
  ['Entrada', 'Walther-Rathenau-Straße 28, 10115 Berlin, Germany', 'HOTEL'],
  ['Entrada unrelated', 'Entrada, Walther-Rathenau-Straße 28, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Steigenberger Hotel Bielefelder Hof', 'Am Bahnhof 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Steigenberger Hotel Bielefelder Hof', 'Am Bahnhof, 33602 Bielefeld, Germany', 'HOTEL'],
  [
    'Steigenberger Hotel Bielefelder Hof',
    'Steigenberger Hotel Bielefelder Hof, Am Bahnhof 3, 33602 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['Steigenberger Hotel Bielefelder Hof', 'Am Bahnhof 3, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Steigenberger Hotel Bielefelder Hof unrelated',
    'Steigenberger Hotel Bielefelder Hof, Am Bahnhof 3, 33602 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Motelo Hostel', 'Detmolder Straße 999, 33604 Bielefeld, Germany', 'HOTEL'],
  ['Motelo Hostel', 'Detmolder Straße, 33604 Bielefeld, Germany', 'HOTEL'],
  ['Motelo Hostel', 'Motelo Hostel, Detmolder Straße 108, 33604 Bielefeld, Germany', 'HOSTEL'],
  ['Motelo Hostel', 'Detmolder Straße 108, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Motelo Hostel unrelated',
    'Motelo Hostel, Detmolder Straße 108, 33604 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Stayery', 'Herforder Straße 999, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Stayery', 'Herforder Straße, 33602 Bielefeld, Germany', 'HOTEL'],
  ['Stayery', 'Stayery, Herforder Straße 69, 33602 Bielefeld, Germany', 'HOSTEL'],
  ['Stayery', 'Herforder Straße 69, 10115 Berlin, Germany', 'HOTEL'],
  ['Stayery unrelated', 'Stayery, Herforder Straße 69, 33602 Bielefeld, Germany', 'HOTEL'],
  ['B&B Hotel', 'Europa Platz 999, 33613 Bielefeld, Germany', 'HOTEL'],
  ['B&B Hotel', 'Europa Platz, 33613 Bielefeld, Germany', 'HOTEL'],
  ['B&B Hotel', 'B&B Hotel, Europa Platz 2, 33613 Bielefeld, Germany', 'HOSTEL'],
  ['B&B Hotel', 'Europa Platz 2, 10115 Berlin, Germany', 'HOTEL'],
  ['B&B Hotel unrelated', 'B&B Hotel, Europa Platz 2, 33613 Bielefeld, Germany', 'HOTEL'],
  ['WALDHOTEL Brand´s - Busch', 'Furtwänglerstraße 999, 33604 Bielefeld, Germany', 'HOTEL'],
  ['WALDHOTEL Brand´s - Busch', 'Furtwänglerstraße, 33604 Bielefeld, Germany', 'HOTEL'],
  [
    'WALDHOTEL Brand´s - Busch',
    'WALDHOTEL Brand´s - Busch, Furtwänglerstraße 52, 33604 Bielefeld, Germany',
    'HOSTEL',
  ],
  ['WALDHOTEL Brand´s - Busch', 'Furtwänglerstraße 52, 10115 Berlin, Germany', 'HOTEL'],
  [
    'WALDHOTEL Brand´s - Busch unrelated',
    'WALDHOTEL Brand´s - Busch, Furtwänglerstraße 52, 33604 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Hotel Lindenhof', 'Quellenhofweg 999, 33617 Bielefeld, Germany', 'HOTEL'],
  ['Hotel Lindenhof', 'Quellenhofweg, 33617 Bielefeld, Germany', 'HOTEL'],
  ['Hotel Lindenhof', 'Hotel Lindenhof, Quellenhofweg 133, 33617 Bielefeld, Germany', 'HOSTEL'],
  ['Hotel Lindenhof', 'Quellenhofweg 133, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Lindenhof unrelated',
    'Hotel Lindenhof, Quellenhofweg 133, 33617 Bielefeld, Germany',
    'HOTEL',
  ],
  ['Hey! Halle - Dein Stadthotel', 'Rathausstraße 999, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Hey! Halle - Dein Stadthotel', 'Rathausstraße, 06108 Halle (Saale), Germany', 'HOTEL'],
  [
    'Hey! Halle - Dein Stadthotel',
    'Hey! Halle - Dein Stadthotel, Rathausstraße 3, 06108 Halle (Saale), Germany',
    'HOSTEL',
  ],
  ['Hey! Halle - Dein Stadthotel', 'Rathausstraße 3, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hey! Halle - Dein Stadthotel unrelated',
    'Hey! Halle - Dein Stadthotel, Rathausstraße 3, 06108 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['Hey! Halle - Dein Stadthotel', 'Rathausstraße 3, 33790 Halle, Germany', 'HOTEL'],
  ['Schweizer Hof', 'Waisenhausring 999, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Schweizer Hof', 'Waisenhausring, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Schweizer Hof', 'Schweizer Hof, Waisenhausring 15, 06108 Halle (Saale), Germany', 'HOSTEL'],
  ['Schweizer Hof', 'Waisenhausring 15, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Schweizer Hof unrelated',
    'Schweizer Hof, Waisenhausring 15, 06108 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['Schweizer Hof', 'Waisenhausring 15, 33790 Halle, Germany', 'HOTEL'],
  ['B&B Hotel Halle (Saale)', 'Hallorenring 999, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['B&B Hotel Halle (Saale)', 'Hallorenring, 06108 Halle (Saale), Germany', 'HOTEL'],
  [
    'B&B Hotel Halle (Saale)',
    'B&B Hotel Halle (Saale), Hallorenring 9c, 06108 Halle (Saale), Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Halle (Saale)', 'Hallorenring 9c, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B Hotel Halle (Saale) unrelated',
    'B&B Hotel Halle (Saale), Hallorenring 9c, 06108 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['B&B Hotel Halle (Saale)', 'Hallorenring 9c, 33790 Halle, Germany', 'HOTEL'],
  ['DJH Jugendherberge Halle', 'Große Steinstraße 999, 06108 Halle (Saale), Germany', 'HOSTEL'],
  ['DJH Jugendherberge Halle', 'Große Steinstraße, 06108 Halle (Saale), Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Halle',
    'DJH Jugendherberge Halle, Große Steinstraße 60, 06108 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Halle', 'Große Steinstraße 60, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Halle unrelated',
    'DJH Jugendherberge Halle, Große Steinstraße 60, 06108 Halle (Saale), Germany',
    'HOSTEL',
  ],
  ['DJH Jugendherberge Halle', 'Große Steinstraße 60, 33790 Halle, Germany', 'HOSTEL'],
  ['DORMERO Hotel Rotes Ross', 'Leipziger Straße 999, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['DORMERO Hotel Rotes Ross', 'Leipziger Straße, 06108 Halle (Saale), Germany', 'HOTEL'],
  [
    'DORMERO Hotel Rotes Ross',
    'DORMERO Hotel Rotes Ross, Leipziger Straße 76, 06108 Halle (Saale), Germany',
    'HOSTEL',
  ],
  ['DORMERO Hotel Rotes Ross', 'Leipziger Straße 76, 10115 Berlin, Germany', 'HOTEL'],
  [
    'DORMERO Hotel Rotes Ross unrelated',
    'DORMERO Hotel Rotes Ross, Leipziger Straße 76, 06108 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['DORMERO Hotel Rotes Ross', 'Leipziger Straße 76, 33790 Halle, Germany', 'HOTEL'],
  ['Marthahaus', 'Adam-Kuckhoff-Straße 999, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Marthahaus', 'Adam-Kuckhoff-Straße, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Marthahaus', 'Marthahaus, Adam-Kuckhoff-Straße 5, 06108 Halle (Saale), Germany', 'HOSTEL'],
  ['Marthahaus', 'Adam-Kuckhoff-Straße 5, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Marthahaus unrelated',
    'Marthahaus, Adam-Kuckhoff-Straße 5, 06108 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['Marthahaus', 'Adam-Kuckhoff-Straße 5, 33790 Halle, Germany', 'HOTEL'],
  ['Hostel No5', 'Robert-Franz-Ring 999, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Hostel No5', 'Robert-Franz-Ring, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Hostel No5', 'Hostel No5, Robert-Franz-Ring 5, 06108 Halle (Saale), Germany', 'HOSTEL'],
  ['Hostel No5', 'Robert-Franz-Ring 5, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hostel No5 unrelated',
    'Hostel No5, Robert-Franz-Ring 5, 06108 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['Hostel No5', 'Robert-Franz-Ring 5, 33790 Halle, Germany', 'HOTEL'],
  ['Ankerhof', 'Ankerstraße 999, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Ankerhof', 'Ankerstraße, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Ankerhof', 'Ankerhof, Ankerstraße 2 a, 06108 Halle (Saale), Germany', 'HOSTEL'],
  ['Ankerhof', 'Ankerstraße 2 a, 10115 Berlin, Germany', 'HOTEL'],
  ['Ankerhof unrelated', 'Ankerhof, Ankerstraße 2 a, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Ankerhof', 'Ankerstraße 2 a, 33790 Halle, Germany', 'HOTEL'],
  ['Dorint Hotel', 'Dorotheenstraße 999, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Dorint Hotel', 'Dorotheenstraße, 06108 Halle (Saale), Germany', 'HOTEL'],
  ['Dorint Hotel', 'Dorint Hotel, Dorotheenstraße 12, 06108 Halle (Saale), Germany', 'HOSTEL'],
  ['Dorint Hotel', 'Dorotheenstraße 12, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Dorint Hotel unrelated',
    'Dorint Hotel, Dorotheenstraße 12, 06108 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['Dorint Hotel', 'Dorotheenstraße 12, 33790 Halle, Germany', 'HOTEL'],
  ['the niu Ridge', 'Riebeckplatz 999, 06110 Halle (Saale), Germany', 'HOTEL'],
  ['the niu Ridge', 'Riebeckplatz, 06110 Halle (Saale), Germany', 'HOTEL'],
  ['the niu Ridge', 'the niu Ridge, Riebeckplatz 10, 06110 Halle (Saale), Germany', 'HOSTEL'],
  ['the niu Ridge', 'Riebeckplatz 10, 10115 Berlin, Germany', 'HOTEL'],
  [
    'the niu Ridge unrelated',
    'the niu Ridge, Riebeckplatz 10, 06110 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['the niu Ridge', 'Riebeckplatz 10, 33790 Halle, Germany', 'HOTEL'],
  ['Galeriehotel Esprit', 'Torstraße 999, 06110 Halle (Saale), Germany', 'HOTEL'],
  ['Galeriehotel Esprit', 'Torstraße, 06110 Halle (Saale), Germany', 'HOTEL'],
  [
    'Galeriehotel Esprit',
    'Galeriehotel Esprit, Torstraße 7, 06110 Halle (Saale), Germany',
    'HOSTEL',
  ],
  ['Galeriehotel Esprit', 'Torstraße 7, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Galeriehotel Esprit unrelated',
    'Galeriehotel Esprit, Torstraße 7, 06110 Halle (Saale), Germany',
    'HOTEL',
  ],
  ['Galeriehotel Esprit', 'Torstraße 7, 33790 Halle, Germany', 'HOTEL'],
])(
  'rejects unverified Bielefeld or Halle (Saale) identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it.each([
  {
    name: 'Steigenberger Hotel Bielefelder Hof',
    formattedAddress: 'Steigenberger Hotel Bielefelder Hof, Am Bahnhof 3, 33602 Bielefeld, Germany',
    accommodationType: 'HOTEL',
    file: 'BielefelderHof.JPG',
    author: 'Bielibob',
    license: 'CC BY-SA 3.0',
    directory: '0/02',
  },
  {
    name: 'B&B Hotel',
    formattedAddress: 'B&B Hotel, Europa Platz 2, 33613 Bielefeld, Germany',
    accommodationType: 'HOTEL',
    file: 'B&B Hotel Bielefeld.jpg',
    author: 'Gerd Fahrenhorst',
    license: 'CC BY 4.0',
    directory: '2/20',
  },
  {
    name: 'Hey! Halle - Dein Stadthotel',
    formattedAddress: 'Hey! Halle - Dein Stadthotel, Rathausstraße 3, 06108 Halle (Saale), Germany',
    accommodationType: 'HOTEL',
    file: 'HAL-Rathausstr03.JPG',
    author: 'Catatine',
    license: 'CC BY-SA 4.0',
    directory: 'f/f6',
  },
  {
    name: 'B&B Hotel Halle (Saale)',
    formattedAddress: 'B&B Hotel Halle (Saale), Hallorenring 9c, 06108 Halle (Saale), Germany',
    accommodationType: 'HOTEL',
    file: 'B&B Hotel Halle 8758.jpg',
    author: 'Gerd Fahrenhorst',
    license: 'CC BY 4.0',
    directory: '4/43',
  },
  {
    name: 'DJH Jugendherberge Halle',
    formattedAddress:
      'DJH Jugendherberge Halle, Große Steinstraße 60, 06108 Halle (Saale), Germany',
    accommodationType: 'HOSTEL',
    file: 'GroßeSteinstr.60 Jugendherberge.JPG',
    author: 'Catatine',
    license: 'CC BY-SA 3.0',
    directory: 'f/fe',
  },
  {
    name: 'DORMERO Hotel Rotes Ross',
    formattedAddress: 'DORMERO Hotel Rotes Ross, Leipziger Straße 76, 06108 Halle (Saale), Germany',
    accommodationType: 'HOTEL',
    file: 'Halle (Saale), Leipziger Straße 76 20170718-001.jpg',
    author: 'Tilman2007',
    license: 'CC BY-SA 4.0',
    directory: 'c/c2',
  },
  {
    name: 'Marthahaus',
    formattedAddress: 'Marthahaus, Adam-Kuckhoff-Straße 5, 06108 Halle (Saale), Germany',
    accommodationType: 'HOTEL',
    file: 'HAL-AdamKuckhoff05 Marthahaus.JPG',
    author: 'Catatine',
    license: 'CC BY-SA 4.0',
    directory: '1/17',
  },
  {
    name: 'Ankerhof',
    formattedAddress: 'Ankerhof, Ankerstraße 2 a, 06108 Halle (Saale), Germany',
    accommodationType: 'HOTEL',
    file: 'Halle (Saale), Hotel Ankerhof.jpg',
    author: 'Dguendel',
    license: 'CC BY 4.0',
    directory: 'f/f4',
  },
  {
    name: 'Dorint Hotel',
    formattedAddress: 'Dorint Hotel, Dorotheenstraße 12, 06108 Halle (Saale), Germany',
    accommodationType: 'HOTEL',
    file: 'HalleDorintCharlottenhof.jpg',
    author: 'Roland Unger',
    license: 'CC BY-SA 4.0',
    directory: '0/0e',
  },
  {
    name: 'the niu Ridge',
    formattedAddress: 'the niu Ridge, Riebeckplatz 10, 06110 Halle (Saale), Germany',
    accommodationType: 'HOTEL',
    file: 'The niu Ridge Halle 02.jpg',
    author: 'Derbrauni',
    license: 'CC BY 4.0',
    directory: '0/01',
  },
])(
  'checks Bielefeld or Halle (Saale) credited Commons metadata for $name',
  async ({ name, formattedAddress, accommodationType, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it.each([
  [
    'Deutsches Haus',
    'Deutsches Haus, Ruhfäutchenplatz 1, 38100 Brunswick, Germany',
    'HOTEL',
    'BS Deutsches Haus.JPG',
    'https://www.deutscheshaus24.de/en/directions-location/',
  ],
  [
    'Deutsches Haus',
    'Deutsches Haus, Ruhfäutchenplatz 1, 38100 Braunschweig, Germany',
    'HOTEL',
    'BS Deutsches Haus.JPG',
    'https://www.deutscheshaus24.de/en/directions-location/',
  ],
  [
    'Premier Inn',
    'Premier Inn, Jöddenstraße 3, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.premierinn.com/de/de/hotels/deutschland/niedersachsen/braunschweig/braunschweig-city-centre.html',
  ],
  [
    'Premier Inn',
    'Premier Inn, Jöddenstraße 3, 38100 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.premierinn.com/de/de/hotels/deutschland/niedersachsen/braunschweig/braunschweig-city-centre.html',
  ],
  [
    'Stadtpalais',
    'Stadtpalais, Hinter Liebfrauen 1a, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.bestwestern.de/hotels/Braunschweig/BEST-WESTERN-PLUS-Hotel-StadtPalais/hotel',
  ],
  [
    'Stadtpalais',
    'Stadtpalais, Hinter Liebfrauen 1a, 38100 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.bestwestern.de/hotels/Braunschweig/BEST-WESTERN-PLUS-Hotel-StadtPalais/hotel',
  ],
  [
    'City Hotel',
    'City Hotel, Friedrich-Wilhelm-Straße 26, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.bestwestern.at/hotels/Braunschweig/Best-Western-City-Hotel-Braunschweig/hotel',
  ],
  [
    'City Hotel',
    'City Hotel, Friedrich-Wilhelm-Straße 26, 38100 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.bestwestern.at/hotels/Braunschweig/Best-Western-City-Hotel-Braunschweig/hotel',
  ],
  [
    'Frühlings Hotel',
    'Frühlings Hotel, Bankplatz 7, 38100 Brunswick, Germany',
    'HOTEL',
    'BS Fruehlings Hotel.JPG',
    null,
  ],
  [
    'Frühlings Hotel',
    'Frühlings Hotel, Bankplatz 7, 38100 Braunschweig, Germany',
    'HOTEL',
    'BS Fruehlings Hotel.JPG',
    null,
  ],
  [
    'Magni Boutique Hotel',
    'Magni Boutique Hotel, Am Magnitor 1, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.magniboutiquehotel.de/impressum',
  ],
  [
    'Magni Boutique Hotel',
    'Magni Boutique Hotel, Am Magnitor 1, 38100 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.magniboutiquehotel.de/impressum',
  ],
  [
    'Altstadthotel Wienecke',
    'Altstadthotel Wienecke, Kuhstraße 14, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.altstadthotel-wienecke.de/impressum/',
  ],
  [
    'Altstadthotel Wienecke',
    'Altstadthotel Wienecke, Kuhstraße 14, 38100 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.altstadthotel-wienecke.de/impressum/',
  ],
  [
    'CVJM Hotel am Wollmarkt',
    'CVJM Hotel am Wollmarkt, Wollmarkt 9, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.hotelamwollmarkt.de/',
  ],
  [
    'CVJM Hotel am Wollmarkt',
    'CVJM Hotel am Wollmarkt, Wollmarkt 9, 38100 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.hotelamwollmarkt.de/',
  ],
  [
    'Pentahotel Braunschweig',
    'Pentahotel Braunschweig, Auguststraße 6-8, 38100 Brunswick, Germany',
    'HOTEL',
    'Pentahotel Auguststraße 6-8 38100 Braunschweig P1100321 2025-03-02 yj.jpg',
    'https://www.ihg.com/spnd/hotels/gb/en/braunschweig/bwebr/hoteldetail',
  ],
  [
    'Pentahotel Braunschweig',
    'Pentahotel Braunschweig, Auguststraße 6-8, 38100 Braunschweig, Germany',
    'HOTEL',
    'Pentahotel Auguststraße 6-8 38100 Braunschweig P1100321 2025-03-02 yj.jpg',
    'https://www.ihg.com/spnd/hotels/gb/en/braunschweig/bwebr/hoteldetail',
  ],
  [
    'Ritter St. Georg',
    'Ritter St. Georg, Alte Knochenhauerstraße 12, 38100 Brunswick, Germany',
    'HOTEL',
    'Braunschweig Brunswick Ritter St Georg (2006).JPG',
    'https://www.prio-hotels.de/ritter',
  ],
  [
    'Ritter St. Georg',
    'Ritter St. Georg, Alte Knochenhauerstraße 12, 38100 Braunschweig, Germany',
    'HOTEL',
    'Braunschweig Brunswick Ritter St Georg (2006).JPG',
    'https://www.prio-hotels.de/ritter',
  ],
  [
    'Hotel Lessinghof',
    'Hotel Lessinghof, Okerstraße 13, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    'https://lessinghof.online/impressum/',
  ],
  [
    'Hotel Lessinghof',
    'Hotel Lessinghof, Okerstraße 13, 38100 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://lessinghof.online/impressum/',
  ],
  [
    'DJH Jugendherberge Braunschweig',
    'DJH Jugendherberge Braunschweig, Wendenstraße 30, 38100 Brunswick, Germany',
    'HOSTEL',
    'BS Youth Hostel.JPG',
    'https://www.jugendherberge.de/en/youth-hostels/braunschweig/',
  ],
  [
    'DJH Jugendherberge Braunschweig',
    'DJH Jugendherberge Braunschweig, Wendenstraße 30, 38100 Braunschweig, Germany',
    'HOSTEL',
    'BS Youth Hostel.JPG',
    'https://www.jugendherberge.de/en/youth-hostels/braunschweig/',
  ],
  [
    'OX U.S. Steakhouse',
    'OX U.S. Steakhouse, Güldenstraße 7, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Steigenberger Parkhotel',
    'Steigenberger Parkhotel, Nîmes-Straße, 38100 Brunswick, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'B&B Hotel Braunschweig-City',
    'B&B Hotel Braunschweig-City, Frankfurter Straße 289, 38122 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/de/hotel/braunschweig-city',
  ],
  [
    'B&B Hotel Braunschweig-City',
    'B&B Hotel Braunschweig-City, Frankfurter Straße 289, 38122 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/de/hotel/braunschweig-city',
  ],
  [
    'Fürstenhof',
    'Fürstenhof, Campestraße 12, 38102 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.hotel-fuerstenhof.de/kontakt/',
  ],
  [
    'Fürstenhof',
    'Fürstenhof, Campestraße 12, 38102 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.hotel-fuerstenhof.de/kontakt/',
  ],
  [
    'Hotel Wartburg',
    'Hotel Wartburg, Rennelbergstraße 12, 38114 Brunswick, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel an der Stadthalle',
    'Hotel an der Stadthalle, Leonhardstraße 21, 38102 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.hotel-an-der-stadthalle.de/kontakt-hotel-braunschweig.htm',
  ],
  [
    'Hotel an der Stadthalle',
    'Hotel an der Stadthalle, Leonhardstraße 21, 38102 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.hotel-an-der-stadthalle.de/kontakt-hotel-braunschweig.htm',
  ],
  [
    'Cafe am Park',
    'Cafe am Park, Wolfenbütteler Straße 67, 38102 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.hotelampark-bs.de/',
  ],
  [
    'Cafe am Park',
    'Cafe am Park, Wolfenbütteler Straße 67, 38102 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.hotelampark-bs.de/',
  ],
  [
    'Braunschweiger Bier Box & Übernachtungspension',
    'Braunschweiger Bier Box & Übernachtungspension, Helmstedter Straße 140, 38102 Brunswick, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Adapt Apartments',
    'Adapt Apartments, Spinnerstraße 27, 38114 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.adaptapartments.com/',
  ],
  [
    'Adapt Apartments',
    'Adapt Apartments, Spinnerstraße 27, 38114 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.adaptapartments.com/',
  ],
  [
    'Plaza Inn Braunschweig City Nord',
    'Plaza Inn Braunschweig City Nord, Mittelweg 7, 38106 Brunswick, Germany',
    'HOTEL',
    null,
    'https://www.hotel-plaza-inn-braunschweig.de/kontakt',
  ],
  [
    'Plaza Inn Braunschweig City Nord',
    'Plaza Inn Braunschweig City Nord, Mittelweg 7, 38106 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://www.hotel-plaza-inn-braunschweig.de/kontakt',
  ],
  [
    'Achat Hotel',
    'Achat Hotel, Berliner Platz 3, 38102 Brunswick, Germany',
    'HOTEL',
    null,
    'https://achat-hotels.com/hotels/braunschweig',
  ],
  [
    'Achat Hotel',
    'Achat Hotel, Berliner Platz 3, 38102 Braunschweig, Germany',
    'HOTEL',
    null,
    'https://achat-hotels.com/hotels/braunschweig',
  ],
  [
    'Gästehaus Köhler Hotel Garni',
    'Gästehaus Köhler Hotel Garni, Helmstedter Straße 131, 38102 Brunswick, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  ['Limehome', 'Limehome, Lohstraße, 09111 Chemnitz, Germany', 'SHORT_TERM_RENTAL', null, null],
  [
    'DJH Jugendherberge Chemnitz "eins"',
    'DJH Jugendherberge Chemnitz "eins", Getreidemarkt 1, 09111 Chemnitz, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/jugendherbergen/chemnitz-eins/?path=%2Ftagen%2F',
  ],
  [
    'Biendo Hotel',
    'Biendo Hotel, Straße der Nationen 12, 09111 Chemnitz, Germany',
    'HOTEL',
    null,
    'https://www.biendo-hotel.de/impressum/',
  ],
  [
    'Congress Hotel Chemnitz',
    'Congress Hotel Chemnitz, Brückenstraße 19, 09111 Chemnitz, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Super 8',
    'Hotel Super 8, Stefan-Heym-Platz 3, 09111 Chemnitz, Germany',
    'HOTEL',
    'Hotel Super 8.jpg',
    'https://www.gsh-hotels.com/chemnitz-super-8/',
  ],
  [
    'B&B Hotel Chemnitz',
    'B&B Hotel Chemnitz, Zwickauer Straße 13, 09112 Chemnitz, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/de/hotel/chemnitz',
  ],
  [
    'Hotel an der Oper',
    'Hotel an der Oper, Straße der Nationen 56, 09111 Chemnitz, Germany',
    'HOTEL',
    null,
    'https://www.hoteloper-chemnitz.de/de/kontakt.html',
  ],
  [
    'Hotel Chemnitzer Hof',
    'Hotel Chemnitzer Hof, Theaterplatz 4, 09111 Chemnitz, Germany',
    'HOTEL',
    'Chemnitz, das Hotel Chemnitzer Hof.JPG',
    'https://www.chemnitzer-hof.de/de/kontakt/',
  ],
  [
    'Seaside Residenz Hotel',
    'Seaside Residenz Hotel, Bernsdorfer Straße 2, 09126 Chemnitz, Germany',
    'HOTEL',
    null,
    'https://www.residenzhotelchemnitz.de/kontakt/',
  ],
  [
    'Hotel Sächsischer Hof',
    'Hotel Sächsischer Hof, Brühl 26, 09111 Chemnitz, Germany',
    'HOTEL',
    null,
    'https://www.saechsischer-hof.de/kontakt/',
  ],
  [
    'Hotel & Boardinghouse alexxanders',
    'Hotel & Boardinghouse alexxanders, Ludwig-Kirsch-Straße 9, 09130 Chemnitz, Germany',
    'HOTEL',
    null,
    'https://www.alexxanders.de/de/kontakt.html',
  ],
  [
    'Kunterbunt',
    'Kunterbunt, Karl-Liebknecht-Straße 49, 09111 Chemnitz, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Bonifatia',
    'Bonifatia, Ludwig-Kirsch-Straße 12, 09130 Chemnitz, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'CityScape Hotel',
    'CityScape Hotel, Straße der Nationen 37, 09111 Chemnitz, Germany',
    'HOTEL',
    null,
    'https://cityscapehotel.de/',
  ],
  [
    'Hotel Elisenhof',
    'Hotel Elisenhof, Mühlenstraße 102, 09111 Chemnitz, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Upholstery',
    'Upholstery, Kanalstraße, 09113 Chemnitz, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Pension Hoefti',
    'Pension Hoefti, Bernhardstraße 37, 09126 Chemnitz, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Café Pension Helene',
    'Café Pension Helene, Adelsbergstraße 10, 09126 Chemnitz, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'c/o 56 Chemnitz',
    'c/o 56 Chemnitz, Salzstraße 56, 09113 Chemnitz, Germany',
    'HOTEL',
    null,
    'https://www.co56.de/anfahrt-parken-laden',
  ],
  [
    'Emmi am Zöllnerplatz',
    'Emmi am Zöllnerplatz, Zöllnerplatz 22, 09111 Chemnitz, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    '50’s ville Motel',
    '50’s ville Motel, Zwickauer Straße 128a, 09116 Chemnitz, Germany',
    'MOTEL',
    null,
    null,
  ],
  [
    'Apartmenthaus Home24',
    'Apartmenthaus Home24, Hainstraße 114, 09130 Chemnitz, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Pension "Anno Tomina"',
    'Pension "Anno Tomina", Hainstraße 132, 09130 Chemnitz, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Villa Chopin',
    'Villa Chopin, Chopinstraße, 09119 Chemnitz, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
])(
  'matches the reviewed Braunschweig or Chemnitz listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['Deutsches Haus', 'Ruhfäutchenplatz 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Deutsches Haus', 'Ruhfäutchenplatz, 38100 Brunswick, Germany', 'HOTEL'],
  ['Deutsches Haus', 'Deutsches Haus, Ruhfäutchenplatz 1, 38100 Brunswick, Germany', 'HOSTEL'],
  ['Deutsches Haus', 'Ruhfäutchenplatz 1, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Deutsches Haus unrelated',
    'Deutsches Haus, Ruhfäutchenplatz 1, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['Premier Inn', 'Jöddenstraße 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Premier Inn', 'Jöddenstraße, 38100 Brunswick, Germany', 'HOTEL'],
  ['Premier Inn', 'Premier Inn, Jöddenstraße 3, 38100 Brunswick, Germany', 'HOSTEL'],
  ['Premier Inn', 'Jöddenstraße 3, 10115 Berlin, Germany', 'HOTEL'],
  ['Premier Inn unrelated', 'Premier Inn, Jöddenstraße 3, 38100 Brunswick, Germany', 'HOTEL'],
  ['Stadtpalais', 'Hinter Liebfrauen 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Stadtpalais', 'Hinter Liebfrauen, 38100 Brunswick, Germany', 'HOTEL'],
  ['Stadtpalais', 'Stadtpalais, Hinter Liebfrauen 1a, 38100 Brunswick, Germany', 'HOSTEL'],
  ['Stadtpalais', 'Hinter Liebfrauen 1a, 10115 Berlin, Germany', 'HOTEL'],
  ['Stadtpalais unrelated', 'Stadtpalais, Hinter Liebfrauen 1a, 38100 Brunswick, Germany', 'HOTEL'],
  ['City Hotel', 'Friedrich-Wilhelm-Straße 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['City Hotel', 'Friedrich-Wilhelm-Straße, 38100 Brunswick, Germany', 'HOTEL'],
  ['City Hotel', 'City Hotel, Friedrich-Wilhelm-Straße 26, 38100 Brunswick, Germany', 'HOSTEL'],
  ['City Hotel', 'Friedrich-Wilhelm-Straße 26, 10115 Berlin, Germany', 'HOTEL'],
  [
    'City Hotel unrelated',
    'City Hotel, Friedrich-Wilhelm-Straße 26, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['Frühlings Hotel', 'Bankplatz 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Frühlings Hotel', 'Bankplatz, 38100 Brunswick, Germany', 'HOTEL'],
  ['Frühlings Hotel', 'Frühlings Hotel, Bankplatz 7, 38100 Brunswick, Germany', 'HOSTEL'],
  ['Frühlings Hotel', 'Bankplatz 7, 10115 Berlin, Germany', 'HOTEL'],
  ['Frühlings Hotel unrelated', 'Frühlings Hotel, Bankplatz 7, 38100 Brunswick, Germany', 'HOTEL'],
  ['Magni Boutique Hotel', 'Am Magnitor 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Magni Boutique Hotel', 'Am Magnitor, 38100 Brunswick, Germany', 'HOTEL'],
  [
    'Magni Boutique Hotel',
    'Magni Boutique Hotel, Am Magnitor 1, 38100 Brunswick, Germany',
    'HOSTEL',
  ],
  ['Magni Boutique Hotel', 'Am Magnitor 1, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Magni Boutique Hotel unrelated',
    'Magni Boutique Hotel, Am Magnitor 1, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['Altstadthotel Wienecke', 'Kuhstraße 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Altstadthotel Wienecke', 'Kuhstraße, 38100 Brunswick, Germany', 'HOTEL'],
  [
    'Altstadthotel Wienecke',
    'Altstadthotel Wienecke, Kuhstraße 14, 38100 Brunswick, Germany',
    'HOSTEL',
  ],
  ['Altstadthotel Wienecke', 'Kuhstraße 14, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Altstadthotel Wienecke unrelated',
    'Altstadthotel Wienecke, Kuhstraße 14, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['CVJM Hotel am Wollmarkt', 'Wollmarkt 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['CVJM Hotel am Wollmarkt', 'Wollmarkt, 38100 Brunswick, Germany', 'HOTEL'],
  [
    'CVJM Hotel am Wollmarkt',
    'CVJM Hotel am Wollmarkt, Wollmarkt 9, 38100 Brunswick, Germany',
    'HOSTEL',
  ],
  ['CVJM Hotel am Wollmarkt', 'Wollmarkt 9, 10115 Berlin, Germany', 'HOTEL'],
  [
    'CVJM Hotel am Wollmarkt unrelated',
    'CVJM Hotel am Wollmarkt, Wollmarkt 9, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['Pentahotel Braunschweig', 'Auguststraße 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Pentahotel Braunschweig', 'Auguststraße, 38100 Brunswick, Germany', 'HOTEL'],
  [
    'Pentahotel Braunschweig',
    'Pentahotel Braunschweig, Auguststraße 6-8, 38100 Brunswick, Germany',
    'HOSTEL',
  ],
  ['Pentahotel Braunschweig', 'Auguststraße 6-8, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Pentahotel Braunschweig unrelated',
    'Pentahotel Braunschweig, Auguststraße 6-8, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['Ritter St. Georg', 'Alte Knochenhauerstraße 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Ritter St. Georg', 'Alte Knochenhauerstraße, 38100 Brunswick, Germany', 'HOTEL'],
  [
    'Ritter St. Georg',
    'Ritter St. Georg, Alte Knochenhauerstraße 12, 38100 Brunswick, Germany',
    'HOSTEL',
  ],
  ['Ritter St. Georg', 'Alte Knochenhauerstraße 12, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Ritter St. Georg unrelated',
    'Ritter St. Georg, Alte Knochenhauerstraße 12, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['Hotel Lessinghof', 'Okerstraße 999, 38100 Brunswick, Germany', 'HOTEL'],
  ['Hotel Lessinghof', 'Okerstraße, 38100 Brunswick, Germany', 'HOTEL'],
  ['Hotel Lessinghof', 'Hotel Lessinghof, Okerstraße 13, 38100 Brunswick, Germany', 'HOSTEL'],
  ['Hotel Lessinghof', 'Okerstraße 13, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Lessinghof unrelated',
    'Hotel Lessinghof, Okerstraße 13, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Braunschweig', 'Wendenstraße 999, 38100 Brunswick, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Braunschweig', 'Wendenstraße, 38100 Brunswick, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Braunschweig',
    'DJH Jugendherberge Braunschweig, Wendenstraße 30, 38100 Brunswick, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Braunschweig', 'Wendenstraße 30, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Braunschweig unrelated',
    'DJH Jugendherberge Braunschweig, Wendenstraße 30, 38100 Brunswick, Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Braunschweig-City', 'Frankfurter Straße 999, 38122 Brunswick, Germany', 'HOTEL'],
  ['B&B Hotel Braunschweig-City', 'Frankfurter Straße, 38122 Brunswick, Germany', 'HOTEL'],
  [
    'B&B Hotel Braunschweig-City',
    'B&B Hotel Braunschweig-City, Frankfurter Straße 289, 38122 Brunswick, Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Braunschweig-City', 'Frankfurter Straße 289, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B Hotel Braunschweig-City unrelated',
    'B&B Hotel Braunschweig-City, Frankfurter Straße 289, 38122 Brunswick, Germany',
    'HOTEL',
  ],
  ['Fürstenhof', 'Campestraße 999, 38102 Brunswick, Germany', 'HOTEL'],
  ['Fürstenhof', 'Campestraße, 38102 Brunswick, Germany', 'HOTEL'],
  ['Fürstenhof', 'Fürstenhof, Campestraße 12, 38102 Brunswick, Germany', 'HOSTEL'],
  ['Fürstenhof', 'Campestraße 12, 10115 Berlin, Germany', 'HOTEL'],
  ['Fürstenhof unrelated', 'Fürstenhof, Campestraße 12, 38102 Brunswick, Germany', 'HOTEL'],
  ['Hotel an der Stadthalle', 'Leonhardstraße 999, 38102 Brunswick, Germany', 'HOTEL'],
  ['Hotel an der Stadthalle', 'Leonhardstraße, 38102 Brunswick, Germany', 'HOTEL'],
  [
    'Hotel an der Stadthalle',
    'Hotel an der Stadthalle, Leonhardstraße 21, 38102 Brunswick, Germany',
    'HOSTEL',
  ],
  ['Hotel an der Stadthalle', 'Leonhardstraße 21, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel an der Stadthalle unrelated',
    'Hotel an der Stadthalle, Leonhardstraße 21, 38102 Brunswick, Germany',
    'HOTEL',
  ],
  ['Cafe am Park', 'Wolfenbütteler Straße 999, 38102 Brunswick, Germany', 'HOTEL'],
  ['Cafe am Park', 'Wolfenbütteler Straße, 38102 Brunswick, Germany', 'HOTEL'],
  ['Cafe am Park', 'Cafe am Park, Wolfenbütteler Straße 67, 38102 Brunswick, Germany', 'HOSTEL'],
  ['Cafe am Park', 'Wolfenbütteler Straße 67, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Cafe am Park unrelated',
    'Cafe am Park, Wolfenbütteler Straße 67, 38102 Brunswick, Germany',
    'HOTEL',
  ],
  ['Adapt Apartments', 'Spinnerstraße 999, 38114 Brunswick, Germany', 'HOTEL'],
  ['Adapt Apartments', 'Spinnerstraße, 38114 Brunswick, Germany', 'HOTEL'],
  ['Adapt Apartments', 'Adapt Apartments, Spinnerstraße 27, 38114 Brunswick, Germany', 'HOSTEL'],
  ['Adapt Apartments', 'Spinnerstraße 27, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Adapt Apartments unrelated',
    'Adapt Apartments, Spinnerstraße 27, 38114 Brunswick, Germany',
    'HOTEL',
  ],
  ['Plaza Inn Braunschweig City Nord', 'Mittelweg 999, 38106 Brunswick, Germany', 'HOTEL'],
  ['Plaza Inn Braunschweig City Nord', 'Mittelweg, 38106 Brunswick, Germany', 'HOTEL'],
  [
    'Plaza Inn Braunschweig City Nord',
    'Plaza Inn Braunschweig City Nord, Mittelweg 7, 38106 Brunswick, Germany',
    'HOSTEL',
  ],
  ['Plaza Inn Braunschweig City Nord', 'Mittelweg 7, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Plaza Inn Braunschweig City Nord unrelated',
    'Plaza Inn Braunschweig City Nord, Mittelweg 7, 38106 Brunswick, Germany',
    'HOTEL',
  ],
  ['Achat Hotel', 'Berliner Platz 999, 38102 Brunswick, Germany', 'HOTEL'],
  ['Achat Hotel', 'Berliner Platz, 38102 Brunswick, Germany', 'HOTEL'],
  ['Achat Hotel', 'Achat Hotel, Berliner Platz 3, 38102 Brunswick, Germany', 'HOSTEL'],
  ['Achat Hotel', 'Berliner Platz 3, 10115 Berlin, Germany', 'HOTEL'],
  ['Achat Hotel unrelated', 'Achat Hotel, Berliner Platz 3, 38102 Brunswick, Germany', 'HOTEL'],
  ['DJH Jugendherberge Chemnitz "eins"', 'Getreidemarkt 999, 09111 Chemnitz, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Chemnitz "eins"', 'Getreidemarkt, 09111 Chemnitz, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Chemnitz "eins"',
    'DJH Jugendherberge Chemnitz "eins", Getreidemarkt 1, 09111 Chemnitz, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Chemnitz "eins"', 'Getreidemarkt 1, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Chemnitz "eins" unrelated',
    'DJH Jugendherberge Chemnitz "eins", Getreidemarkt 1, 09111 Chemnitz, Germany',
    'HOSTEL',
  ],
  ['Biendo Hotel', 'Straße der Nationen 999, 09111 Chemnitz, Germany', 'HOTEL'],
  ['Biendo Hotel', 'Straße der Nationen, 09111 Chemnitz, Germany', 'HOTEL'],
  ['Biendo Hotel', 'Biendo Hotel, Straße der Nationen 12, 09111 Chemnitz, Germany', 'HOSTEL'],
  ['Biendo Hotel', 'Straße der Nationen 12, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Biendo Hotel unrelated',
    'Biendo Hotel, Straße der Nationen 12, 09111 Chemnitz, Germany',
    'HOTEL',
  ],
  ['Hotel Super 8', 'Stefan-Heym-Platz 999, 09111 Chemnitz, Germany', 'HOTEL'],
  ['Hotel Super 8', 'Stefan-Heym-Platz, 09111 Chemnitz, Germany', 'HOTEL'],
  ['Hotel Super 8', 'Hotel Super 8, Stefan-Heym-Platz 3, 09111 Chemnitz, Germany', 'HOSTEL'],
  ['Hotel Super 8', 'Stefan-Heym-Platz 3, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Super 8 unrelated',
    'Hotel Super 8, Stefan-Heym-Platz 3, 09111 Chemnitz, Germany',
    'HOTEL',
  ],
  ['B&B Hotel Chemnitz', 'Zwickauer Straße 999, 09112 Chemnitz, Germany', 'HOTEL'],
  ['B&B Hotel Chemnitz', 'Zwickauer Straße, 09112 Chemnitz, Germany', 'HOTEL'],
  [
    'B&B Hotel Chemnitz',
    'B&B Hotel Chemnitz, Zwickauer Straße 13, 09112 Chemnitz, Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Chemnitz', 'Zwickauer Straße 13, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B Hotel Chemnitz unrelated',
    'B&B Hotel Chemnitz, Zwickauer Straße 13, 09112 Chemnitz, Germany',
    'HOTEL',
  ],
  ['Hotel an der Oper', 'Straße der Nationen 999, 09111 Chemnitz, Germany', 'HOTEL'],
  ['Hotel an der Oper', 'Straße der Nationen, 09111 Chemnitz, Germany', 'HOTEL'],
  [
    'Hotel an der Oper',
    'Hotel an der Oper, Straße der Nationen 56, 09111 Chemnitz, Germany',
    'HOSTEL',
  ],
  ['Hotel an der Oper', 'Straße der Nationen 56, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel an der Oper unrelated',
    'Hotel an der Oper, Straße der Nationen 56, 09111 Chemnitz, Germany',
    'HOTEL',
  ],
  ['Hotel Chemnitzer Hof', 'Theaterplatz 999, 09111 Chemnitz, Germany', 'HOTEL'],
  ['Hotel Chemnitzer Hof', 'Theaterplatz, 09111 Chemnitz, Germany', 'HOTEL'],
  [
    'Hotel Chemnitzer Hof',
    'Hotel Chemnitzer Hof, Theaterplatz 4, 09111 Chemnitz, Germany',
    'HOSTEL',
  ],
  ['Hotel Chemnitzer Hof', 'Theaterplatz 4, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Chemnitzer Hof unrelated',
    'Hotel Chemnitzer Hof, Theaterplatz 4, 09111 Chemnitz, Germany',
    'HOTEL',
  ],
  ['Seaside Residenz Hotel', 'Bernsdorfer Straße 999, 09126 Chemnitz, Germany', 'HOTEL'],
  ['Seaside Residenz Hotel', 'Bernsdorfer Straße, 09126 Chemnitz, Germany', 'HOTEL'],
  [
    'Seaside Residenz Hotel',
    'Seaside Residenz Hotel, Bernsdorfer Straße 2, 09126 Chemnitz, Germany',
    'HOSTEL',
  ],
  ['Seaside Residenz Hotel', 'Bernsdorfer Straße 2, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Seaside Residenz Hotel unrelated',
    'Seaside Residenz Hotel, Bernsdorfer Straße 2, 09126 Chemnitz, Germany',
    'HOTEL',
  ],
  ['Hotel Sächsischer Hof', 'Brühl 999, 09111 Chemnitz, Germany', 'HOTEL'],
  ['Hotel Sächsischer Hof', 'Brühl, 09111 Chemnitz, Germany', 'HOTEL'],
  ['Hotel Sächsischer Hof', 'Hotel Sächsischer Hof, Brühl 26, 09111 Chemnitz, Germany', 'HOSTEL'],
  ['Hotel Sächsischer Hof', 'Brühl 26, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Sächsischer Hof unrelated',
    'Hotel Sächsischer Hof, Brühl 26, 09111 Chemnitz, Germany',
    'HOTEL',
  ],
  [
    'Hotel & Boardinghouse alexxanders',
    'Ludwig-Kirsch-Straße 999, 09130 Chemnitz, Germany',
    'HOTEL',
  ],
  ['Hotel & Boardinghouse alexxanders', 'Ludwig-Kirsch-Straße, 09130 Chemnitz, Germany', 'HOTEL'],
  [
    'Hotel & Boardinghouse alexxanders',
    'Hotel & Boardinghouse alexxanders, Ludwig-Kirsch-Straße 9, 09130 Chemnitz, Germany',
    'HOSTEL',
  ],
  ['Hotel & Boardinghouse alexxanders', 'Ludwig-Kirsch-Straße 9, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel & Boardinghouse alexxanders unrelated',
    'Hotel & Boardinghouse alexxanders, Ludwig-Kirsch-Straße 9, 09130 Chemnitz, Germany',
    'HOTEL',
  ],
  ['CityScape Hotel', 'Straße der Nationen 999, 09111 Chemnitz, Germany', 'HOTEL'],
  ['CityScape Hotel', 'Straße der Nationen, 09111 Chemnitz, Germany', 'HOTEL'],
  ['CityScape Hotel', 'CityScape Hotel, Straße der Nationen 37, 09111 Chemnitz, Germany', 'HOSTEL'],
  ['CityScape Hotel', 'Straße der Nationen 37, 10115 Berlin, Germany', 'HOTEL'],
  [
    'CityScape Hotel unrelated',
    'CityScape Hotel, Straße der Nationen 37, 09111 Chemnitz, Germany',
    'HOTEL',
  ],
  ['c/o 56 Chemnitz', 'Salzstraße 999, 09113 Chemnitz, Germany', 'HOTEL'],
  ['c/o 56 Chemnitz', 'Salzstraße, 09113 Chemnitz, Germany', 'HOTEL'],
  ['c/o 56 Chemnitz', 'c/o 56 Chemnitz, Salzstraße 56, 09113 Chemnitz, Germany', 'HOSTEL'],
  ['c/o 56 Chemnitz', 'Salzstraße 56, 10115 Berlin, Germany', 'HOTEL'],
  ['c/o 56 Chemnitz unrelated', 'c/o 56 Chemnitz, Salzstraße 56, 09113 Chemnitz, Germany', 'HOTEL'],
])(
  'rejects unverified Braunschweig or Chemnitz identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it.each([
  {
    name: 'Deutsches Haus',
    formattedAddress: 'Deutsches Haus, Ruhfäutchenplatz 1, 38100 Brunswick, Germany',
    accommodationType: 'HOTEL',
    file: 'BS Deutsches Haus.JPG',
    author: 'TeWeBs',
    license: 'CC BY-SA 4.0',
    directory: 'f/f1',
  },
  {
    name: 'Frühlings Hotel',
    formattedAddress: 'Frühlings Hotel, Bankplatz 7, 38100 Brunswick, Germany',
    accommodationType: 'HOTEL',
    file: 'BS Fruehlings Hotel.JPG',
    author: 'TeWeBs',
    license: 'CC BY-SA 4.0',
    directory: 'c/c4',
  },
  {
    name: 'Pentahotel Braunschweig',
    formattedAddress: 'Pentahotel Braunschweig, Auguststraße 6-8, 38100 Brunswick, Germany',
    accommodationType: 'HOTEL',
    file: 'Pentahotel Auguststraße 6-8 38100 Braunschweig P1100321 2025-03-02 yj.jpg',
    author: 'Fyrtaarn',
    license: 'CC BY-SA 4.0',
    directory: '3/3d',
  },
  {
    name: 'Ritter St. Georg',
    formattedAddress: 'Ritter St. Georg, Alte Knochenhauerstraße 12, 38100 Brunswick, Germany',
    accommodationType: 'HOTEL',
    file: 'Braunschweig Brunswick Ritter St Georg (2006).JPG',
    author: 'Brunswyk',
    license: 'CC BY-SA 3.0',
    directory: '2/22',
  },
  {
    name: 'DJH Jugendherberge Braunschweig',
    formattedAddress: 'DJH Jugendherberge Braunschweig, Wendenstraße 30, 38100 Brunswick, Germany',
    accommodationType: 'HOSTEL',
    file: 'BS Youth Hostel.JPG',
    author: 'TeWeBs',
    license: 'CC BY-SA 4.0',
    directory: 'c/cd',
  },
  {
    name: 'Hotel Super 8',
    formattedAddress: 'Hotel Super 8, Stefan-Heym-Platz 3, 09111 Chemnitz, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel Super 8.jpg',
    author: 'Time2Register',
    license: 'CC BY-SA 3.0',
    directory: 'f/f5',
  },
  {
    name: 'Hotel Chemnitzer Hof',
    formattedAddress: 'Hotel Chemnitzer Hof, Theaterplatz 4, 09111 Chemnitz, Germany',
    accommodationType: 'HOTEL',
    file: 'Chemnitz, das Hotel Chemnitzer Hof.JPG',
    author: 'Dguendel',
    license: 'CC BY 4.0',
    directory: '1/1e',
  },
])(
  'checks Braunschweig or Chemnitz credited Commons metadata for $name',
  async ({ name, formattedAddress, accommodationType, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it('accepts the exact live Sunday Hotel Bielefeld double-space provider name', () => {
  const stay = {
    ...hotel,
    name: 'Sunday Hotel Bielefeld  Johannisberg',
    formattedAddress:
      'Sunday Hotel Bielefeld  Johannisberg, Am Johannisberg 5, 33615 Bielefeld, Germany',
  };
  expect(curatedStayWebsite(stay, 'DE')).toBe('https://bielefeld.booksundays.com/about.html');
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  expect(
    curatedStayWebsite(
      { ...stay, formattedAddress: 'Am Johannisberg 6, 33615 Bielefeld, Germany' },
      'DE',
    ),
  ).toBeNull();
});

it.each([
  [
    'Hotel Teatro',
    'Hotel Teatro, Oberste Gasse 11, 34117 Kassel, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Stadthotel',
    'Stadthotel, Wolfsschlucht 21, 34117 Kassel, Germany',
    'HOTEL',
    null,
    'https://stadthotel-kassel.de/kontakt',
  ],
  [
    'Deutscher Hof',
    'Deutscher Hof, Lutherstraße 3-5, 34117 Kassel, Germany',
    'HOTEL',
    null,
    'https://www.deutscher-hof.de/',
  ],
  [
    'Excelsior',
    'Excelsior, Erzbergerstraße 2, 34117 Kassel, Germany',
    'HOTEL',
    null,
    'https://www.excelsior-kassel.de/impressum/',
  ],
  [
    'Hotel am Rathaus',
    'Hotel am Rathaus, Wilhelmsstraße 29, 34117 Kassel, Germany',
    'HOTEL',
    null,
    'https://hotelamrathauskassel.de/kontakt/',
  ],
  [
    'Renthof Kassel',
    'Renthof Kassel, Renthof 3, 34117 Kassel, Germany',
    'HOTEL',
    null,
    'https://renthof-kassel.de/',
  ],
  [
    'TRYP Hotel',
    'TRYP Hotel, Erzbergerstraße 1-5, 34117 Kassel, Germany',
    'HOTEL',
    null,
    'https://www.gchhotelgroup.com/en/hotel/tryp-by-wyndham-hotel-kassel-city-centre-en',
  ],
  [
    'Hotel Reiss',
    'Hotel Reiss, Werner-Hilpert-Straße 24, 34117 Kassel, Germany',
    'HOTEL',
    'Hotel Reiss Kassel.JPG',
    'https://hotelreiss.de/',
  ],
  [
    'Tiffany',
    'Tiffany, Erzbergerstraße 7, 34117 Kassel, Germany',
    'HOTEL',
    null,
    'https://hotel-tiffany.de/kontakt/',
  ],
  [
    'Hotel Hessenland',
    'Hotel Hessenland, Obere Königsstraße 2, 34117 Kassel, Germany',
    'HOTEL',
    'Hotel Hessenland Kassel.JPG',
    'https://stayawesome.de/unterkunfte/hotel-hessenland',
  ],
  [
    'WELL Pretty Places',
    'WELL Pretty Places, Friedrichsstraße, 34117 Kassel, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'kassel flats',
    'kassel flats, Wolfhager Straße, 34117 Kassel, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Schillerquartier',
    'Schillerquartier, Erzbergerstraße 53, 34117 Kassel, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  ['novostar', 'novostar, Holländische Straße 27, 34127 Kassel, Germany', 'HOTEL', null, null],
  [
    'FensterZumHof',
    'FensterZumHof, Erzbergerstraße 55-57, 34117 Kassel, Germany',
    'HOTEL',
    null,
    null,
  ],
  ['Foto-Motel', 'Foto-Motel, Wolfhager Straße 53, 34117 Kassel, Germany', 'HOTEL', null, null],
  [
    'B&B Hotel Kassel-City',
    'B&B Hotel Kassel-City, Waldauer Fußweg 3, 34123 Kassel, Germany',
    'HOTEL',
    'Kassel-Hotel B&B-02-2017-gje.jpg',
    'https://www.hotel-bb.com/en/hotel/kassel-city',
  ],
  [
    'Apartmenthaus Wesertor',
    'Apartmenthaus Wesertor, Schützenstraße 23, 34125 Kassel, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Vermietung Marx',
    'Vermietung Marx, Schillstraße 17, 34125 Kassel, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Westendpark',
    'Westendpark, Westendstraße 20, 34117 Kassel, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  ['Limehome', 'Limehome, Motzstraße 13, 34117 Kassel, Germany', 'SHORT_TERM_RENTAL', null, null],
  [
    'Arosa Hotel',
    'Arosa Hotel, Wilhelmshöher Allee 38, 34119 Kassel, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'City Hotel',
    'City Hotel, Wilhelmshöher Allee 38-42, 34119 Kassel, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'DJH Jugendherberge Kassel',
    'DJH Jugendherberge Kassel, Schenkendorfstraße 18, 34119 Kassel, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/en/youth-hostels/kassel/',
  ],
  [
    'Schlossblick Ferienwohnung',
    'Schlossblick Ferienwohnung, Schloßplatz 24, 26122 Oldenburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Antares',
    'Antares, Staugraben 8, 26122 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.antares-hotel.info/oldenburg/',
  ],
  [
    'Altera Hotel',
    'Altera Hotel, Herbartgang 23, 26122 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://altera-hotels.de/kontakt/',
  ],
  [
    'HIIVE Oldenburg',
    'HIIVE Oldenburg, Rosenstraße 4, 26122 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.hiivehotel.de/hiivehotel-de/hotel/oldenburg',
  ],
  [
    'Hotel Wieting',
    'Hotel Wieting, Damm 29, 26135 Oldenburg, Germany',
    'HOTEL',
    'Hotel Wieting und Vosgerau am Damm, Oldenburg.jpg',
    'https://www.hotel-wieting.de/',
  ],
  [
    'Aspire Acara',
    'Aspire Acara, Am Stadtmuseum 12, 26121 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://aspire-hotels.com/city-center-oldenburg/de/kontakt/',
  ],
  ['Hermes Hotel', 'Hermes Hotel, Ankerstraße, 26122 Oldenburg, Germany', 'HOTEL', null, null],
  [
    'Rosenbohm',
    'Rosenbohm, Pferdemarkt 7, 26121 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-rosenbohm.de/kontakt.html',
  ],
  [
    'Hotel Sprenz',
    'Hotel Sprenz, Heiligengeiststraße 15, 26121 Oldenburg, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Boardinghouse Oldenburg',
    'Boardinghouse Oldenburg, Lindenstraße 7, 26123 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.boardinghouse-ol.de/kontakt/',
  ],
  ['B&B Hotels', 'B&B Hotels, Alexanderstraße, 26121 Oldenburg, Germany', 'HOTEL', null, null],
  [
    'DJH Jugendherberge Oldenburg',
    'DJH Jugendherberge Oldenburg, Straßburger Straße 6, 26123 Oldenburg, Germany',
    'HOSTEL',
    'DJH Jugendherberge Oldenburg (2025).jpg',
    'https://www.jugendherberge.de/jugendherbergen/oldenburg/?mobile=1',
  ],
  [
    'Villa Stern',
    'Villa Stern, Bremer Straße 41, 26135 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://hotelvillastern.de/kontakt/',
  ],
  [
    'Hotel tafelfreuden',
    'Hotel tafelfreuden, Alexanderstraße 23, 26121 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.tafelfreuden-hotel.de/kontakt/',
  ],
  [
    'Stadthotel Oldenburg',
    'Stadthotel Oldenburg, Hauptstraße 38, 26122 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.stadthotel-oldenburg.de/kontakt.htm',
  ],
  [
    'Aspire Oldenburg',
    'Aspire Oldenburg, Europaplatz 4-6, 26123 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://aspire-hotels.com/oldenburg/en/homepage/',
  ],
  [
    'Urlaub-in-Oldenburg.de',
    'Urlaub-in-Oldenburg.de, Gertrudenstraße 14, 26121 Oldenburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Haus Blauregen',
    'Haus Blauregen, Klosterstraße 15, 26123 Oldenburg, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Alexander',
    'Hotel Alexander, Alexanderstraße 105-107, 26121 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.alexander-hotel.info/oldenburg/',
  ],
  [
    'Ferienwohnungen Adrett',
    'Ferienwohnungen Adrett, Melkbrink 31, 26121 Oldenburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Best Western Hotel Heide',
    'Best Western Hotel Heide, Melkbrink 47-52, 26121 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-heide-oldenburg.de/kontakt/',
  ],
  [
    'Gästewohnung Haarentor',
    'Gästewohnung Haarentor, Haarenfeld 10, 26129 Oldenburg, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Bavaria',
    'Hotel Bavaria, Bremer Heerstraße 196a, 26135 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bavaria-oldenburg.de/service/kontakt/',
  ],
  [
    'Hotel Wöbken',
    'Hotel Wöbken, Hundsmühler Straße 255, 26131 Oldenburg, Germany',
    'HOTEL',
    null,
    'https://www.hotelwoebken.de/',
  ],
])(
  'matches the reviewed Kassel or Oldenburg listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['Stadthotel', 'Wolfsschlucht 999, 34117 Kassel, Germany', 'HOTEL'],
  ['Stadthotel', 'Wolfsschlucht, 34117 Kassel, Germany', 'HOTEL'],
  ['Stadthotel', 'Stadthotel, Wolfsschlucht 21, 34117 Kassel, Germany', 'HOSTEL'],
  ['Stadthotel', 'Wolfsschlucht 21, 10115 Berlin, Germany', 'HOTEL'],
  ['Stadthotel unrelated', 'Stadthotel, Wolfsschlucht 21, 34117 Kassel, Germany', 'HOTEL'],
  ['Deutscher Hof', 'Lutherstraße 999, 34117 Kassel, Germany', 'HOTEL'],
  ['Deutscher Hof', 'Lutherstraße, 34117 Kassel, Germany', 'HOTEL'],
  ['Deutscher Hof', 'Deutscher Hof, Lutherstraße 3-5, 34117 Kassel, Germany', 'HOSTEL'],
  ['Deutscher Hof', 'Lutherstraße 3-5, 10115 Berlin, Germany', 'HOTEL'],
  ['Deutscher Hof unrelated', 'Deutscher Hof, Lutherstraße 3-5, 34117 Kassel, Germany', 'HOTEL'],
  ['Excelsior', 'Erzbergerstraße 999, 34117 Kassel, Germany', 'HOTEL'],
  ['Excelsior', 'Erzbergerstraße, 34117 Kassel, Germany', 'HOTEL'],
  ['Excelsior', 'Excelsior, Erzbergerstraße 2, 34117 Kassel, Germany', 'HOSTEL'],
  ['Excelsior', 'Erzbergerstraße 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Excelsior unrelated', 'Excelsior, Erzbergerstraße 2, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel am Rathaus', 'Wilhelmsstraße 999, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel am Rathaus', 'Wilhelmsstraße, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel am Rathaus', 'Hotel am Rathaus, Wilhelmsstraße 29, 34117 Kassel, Germany', 'HOSTEL'],
  ['Hotel am Rathaus', 'Wilhelmsstraße 29, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel am Rathaus unrelated',
    'Hotel am Rathaus, Wilhelmsstraße 29, 34117 Kassel, Germany',
    'HOTEL',
  ],
  ['Renthof Kassel', 'Renthof 999, 34117 Kassel, Germany', 'HOTEL'],
  ['Renthof Kassel', 'Renthof, 34117 Kassel, Germany', 'HOTEL'],
  ['Renthof Kassel', 'Renthof Kassel, Renthof 3, 34117 Kassel, Germany', 'HOSTEL'],
  ['Renthof Kassel', 'Renthof 3, 10115 Berlin, Germany', 'HOTEL'],
  ['Renthof Kassel unrelated', 'Renthof Kassel, Renthof 3, 34117 Kassel, Germany', 'HOTEL'],
  ['TRYP Hotel', 'Erzbergerstraße 999, 34117 Kassel, Germany', 'HOTEL'],
  ['TRYP Hotel', 'Erzbergerstraße, 34117 Kassel, Germany', 'HOTEL'],
  ['TRYP Hotel', 'TRYP Hotel, Erzbergerstraße 1-5, 34117 Kassel, Germany', 'HOSTEL'],
  ['TRYP Hotel', 'Erzbergerstraße 1-5, 10115 Berlin, Germany', 'HOTEL'],
  ['TRYP Hotel unrelated', 'TRYP Hotel, Erzbergerstraße 1-5, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel Reiss', 'Werner-Hilpert-Straße 999, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel Reiss', 'Werner-Hilpert-Straße, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel Reiss', 'Hotel Reiss, Werner-Hilpert-Straße 24, 34117 Kassel, Germany', 'HOSTEL'],
  ['Hotel Reiss', 'Werner-Hilpert-Straße 24, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Reiss unrelated',
    'Hotel Reiss, Werner-Hilpert-Straße 24, 34117 Kassel, Germany',
    'HOTEL',
  ],
  ['Tiffany', 'Erzbergerstraße 999, 34117 Kassel, Germany', 'HOTEL'],
  ['Tiffany', 'Erzbergerstraße, 34117 Kassel, Germany', 'HOTEL'],
  ['Tiffany', 'Tiffany, Erzbergerstraße 7, 34117 Kassel, Germany', 'HOSTEL'],
  ['Tiffany', 'Erzbergerstraße 7, 10115 Berlin, Germany', 'HOTEL'],
  ['Tiffany unrelated', 'Tiffany, Erzbergerstraße 7, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel Hessenland', 'Obere Königsstraße 999, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel Hessenland', 'Obere Königsstraße, 34117 Kassel, Germany', 'HOTEL'],
  ['Hotel Hessenland', 'Hotel Hessenland, Obere Königsstraße 2, 34117 Kassel, Germany', 'HOSTEL'],
  ['Hotel Hessenland', 'Obere Königsstraße 2, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Hessenland unrelated',
    'Hotel Hessenland, Obere Königsstraße 2, 34117 Kassel, Germany',
    'HOTEL',
  ],
  ['B&B Hotel Kassel-City', 'Waldauer Fußweg 999, 34123 Kassel, Germany', 'HOTEL'],
  ['B&B Hotel Kassel-City', 'Waldauer Fußweg, 34123 Kassel, Germany', 'HOTEL'],
  [
    'B&B Hotel Kassel-City',
    'B&B Hotel Kassel-City, Waldauer Fußweg 3, 34123 Kassel, Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Kassel-City', 'Waldauer Fußweg 3, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B Hotel Kassel-City unrelated',
    'B&B Hotel Kassel-City, Waldauer Fußweg 3, 34123 Kassel, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Kassel', 'Schenkendorfstraße 999, 34119 Kassel, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Kassel', 'Schenkendorfstraße, 34119 Kassel, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Kassel',
    'DJH Jugendherberge Kassel, Schenkendorfstraße 18, 34119 Kassel, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Kassel', 'Schenkendorfstraße 18, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Kassel unrelated',
    'DJH Jugendherberge Kassel, Schenkendorfstraße 18, 34119 Kassel, Germany',
    'HOSTEL',
  ],
  ['Antares', 'Staugraben 999, 26122 Oldenburg, Germany', 'HOTEL'],
  ['Antares', 'Staugraben, 26122 Oldenburg, Germany', 'HOTEL'],
  ['Antares', 'Antares, Staugraben 8, 26122 Oldenburg, Germany', 'HOSTEL'],
  ['Antares', 'Staugraben 8, 10115 Berlin, Germany', 'HOTEL'],
  ['Antares unrelated', 'Antares, Staugraben 8, 26122 Oldenburg, Germany', 'HOTEL'],
  ['Altera Hotel', 'Herbartgang 999, 26122 Oldenburg, Germany', 'HOTEL'],
  ['Altera Hotel', 'Herbartgang, 26122 Oldenburg, Germany', 'HOTEL'],
  ['Altera Hotel', 'Altera Hotel, Herbartgang 23, 26122 Oldenburg, Germany', 'HOSTEL'],
  ['Altera Hotel', 'Herbartgang 23, 10115 Berlin, Germany', 'HOTEL'],
  ['Altera Hotel unrelated', 'Altera Hotel, Herbartgang 23, 26122 Oldenburg, Germany', 'HOTEL'],
  ['HIIVE Oldenburg', 'Rosenstraße 999, 26122 Oldenburg, Germany', 'HOTEL'],
  ['HIIVE Oldenburg', 'Rosenstraße, 26122 Oldenburg, Germany', 'HOTEL'],
  ['HIIVE Oldenburg', 'HIIVE Oldenburg, Rosenstraße 4, 26122 Oldenburg, Germany', 'HOSTEL'],
  ['HIIVE Oldenburg', 'Rosenstraße 4, 10115 Berlin, Germany', 'HOTEL'],
  [
    'HIIVE Oldenburg unrelated',
    'HIIVE Oldenburg, Rosenstraße 4, 26122 Oldenburg, Germany',
    'HOTEL',
  ],
  ['Hotel Wieting', 'Damm 999, 26135 Oldenburg, Germany', 'HOTEL'],
  ['Hotel Wieting', 'Damm, 26135 Oldenburg, Germany', 'HOTEL'],
  ['Hotel Wieting', 'Hotel Wieting, Damm 29, 26135 Oldenburg, Germany', 'HOSTEL'],
  ['Hotel Wieting', 'Damm 29, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Wieting unrelated', 'Hotel Wieting, Damm 29, 26135 Oldenburg, Germany', 'HOTEL'],
  ['Aspire Acara', 'Am Stadtmuseum 999, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Aspire Acara', 'Am Stadtmuseum, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Aspire Acara', 'Aspire Acara, Am Stadtmuseum 12, 26121 Oldenburg, Germany', 'HOSTEL'],
  ['Aspire Acara', 'Am Stadtmuseum 12, 10115 Berlin, Germany', 'HOTEL'],
  ['Aspire Acara unrelated', 'Aspire Acara, Am Stadtmuseum 12, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Rosenbohm', 'Pferdemarkt 999, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Rosenbohm', 'Pferdemarkt, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Rosenbohm', 'Rosenbohm, Pferdemarkt 7, 26121 Oldenburg, Germany', 'HOSTEL'],
  ['Rosenbohm', 'Pferdemarkt 7, 10115 Berlin, Germany', 'HOTEL'],
  ['Rosenbohm unrelated', 'Rosenbohm, Pferdemarkt 7, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Boardinghouse Oldenburg', 'Lindenstraße 999, 26123 Oldenburg, Germany', 'HOTEL'],
  ['Boardinghouse Oldenburg', 'Lindenstraße, 26123 Oldenburg, Germany', 'HOTEL'],
  [
    'Boardinghouse Oldenburg',
    'Boardinghouse Oldenburg, Lindenstraße 7, 26123 Oldenburg, Germany',
    'HOSTEL',
  ],
  ['Boardinghouse Oldenburg', 'Lindenstraße 7, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Boardinghouse Oldenburg unrelated',
    'Boardinghouse Oldenburg, Lindenstraße 7, 26123 Oldenburg, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Oldenburg', 'Straßburger Straße 999, 26123 Oldenburg, Germany', 'HOSTEL'],
  ['DJH Jugendherberge Oldenburg', 'Straßburger Straße, 26123 Oldenburg, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Oldenburg',
    'DJH Jugendherberge Oldenburg, Straßburger Straße 6, 26123 Oldenburg, Germany',
    'HOTEL',
  ],
  ['DJH Jugendherberge Oldenburg', 'Straßburger Straße 6, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'DJH Jugendherberge Oldenburg unrelated',
    'DJH Jugendherberge Oldenburg, Straßburger Straße 6, 26123 Oldenburg, Germany',
    'HOSTEL',
  ],
  ['Villa Stern', 'Bremer Straße 999, 26135 Oldenburg, Germany', 'HOTEL'],
  ['Villa Stern', 'Bremer Straße, 26135 Oldenburg, Germany', 'HOTEL'],
  ['Villa Stern', 'Villa Stern, Bremer Straße 41, 26135 Oldenburg, Germany', 'HOSTEL'],
  ['Villa Stern', 'Bremer Straße 41, 10115 Berlin, Germany', 'HOTEL'],
  ['Villa Stern unrelated', 'Villa Stern, Bremer Straße 41, 26135 Oldenburg, Germany', 'HOTEL'],
  ['Hotel tafelfreuden', 'Alexanderstraße 999, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Hotel tafelfreuden', 'Alexanderstraße, 26121 Oldenburg, Germany', 'HOTEL'],
  [
    'Hotel tafelfreuden',
    'Hotel tafelfreuden, Alexanderstraße 23, 26121 Oldenburg, Germany',
    'HOSTEL',
  ],
  ['Hotel tafelfreuden', 'Alexanderstraße 23, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel tafelfreuden unrelated',
    'Hotel tafelfreuden, Alexanderstraße 23, 26121 Oldenburg, Germany',
    'HOTEL',
  ],
  ['Stadthotel Oldenburg', 'Hauptstraße 999, 26122 Oldenburg, Germany', 'HOTEL'],
  ['Stadthotel Oldenburg', 'Hauptstraße, 26122 Oldenburg, Germany', 'HOTEL'],
  [
    'Stadthotel Oldenburg',
    'Stadthotel Oldenburg, Hauptstraße 38, 26122 Oldenburg, Germany',
    'HOSTEL',
  ],
  ['Stadthotel Oldenburg', 'Hauptstraße 38, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Stadthotel Oldenburg unrelated',
    'Stadthotel Oldenburg, Hauptstraße 38, 26122 Oldenburg, Germany',
    'HOTEL',
  ],
  ['Aspire Oldenburg', 'Europaplatz 999, 26123 Oldenburg, Germany', 'HOTEL'],
  ['Aspire Oldenburg', 'Europaplatz, 26123 Oldenburg, Germany', 'HOTEL'],
  ['Aspire Oldenburg', 'Aspire Oldenburg, Europaplatz 4-6, 26123 Oldenburg, Germany', 'HOSTEL'],
  ['Aspire Oldenburg', 'Europaplatz 4-6, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Aspire Oldenburg unrelated',
    'Aspire Oldenburg, Europaplatz 4-6, 26123 Oldenburg, Germany',
    'HOTEL',
  ],
  ['Hotel Alexander', 'Alexanderstraße 999, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Hotel Alexander', 'Alexanderstraße, 26121 Oldenburg, Germany', 'HOTEL'],
  [
    'Hotel Alexander',
    'Hotel Alexander, Alexanderstraße 105-107, 26121 Oldenburg, Germany',
    'HOSTEL',
  ],
  ['Hotel Alexander', 'Alexanderstraße 105-107, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Alexander unrelated',
    'Hotel Alexander, Alexanderstraße 105-107, 26121 Oldenburg, Germany',
    'HOTEL',
  ],
  ['Best Western Hotel Heide', 'Melkbrink 999, 26121 Oldenburg, Germany', 'HOTEL'],
  ['Best Western Hotel Heide', 'Melkbrink, 26121 Oldenburg, Germany', 'HOTEL'],
  [
    'Best Western Hotel Heide',
    'Best Western Hotel Heide, Melkbrink 47-52, 26121 Oldenburg, Germany',
    'HOSTEL',
  ],
  ['Best Western Hotel Heide', 'Melkbrink 47-52, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Best Western Hotel Heide unrelated',
    'Best Western Hotel Heide, Melkbrink 47-52, 26121 Oldenburg, Germany',
    'HOTEL',
  ],
  ['Hotel Bavaria', 'Bremer Heerstraße 999, 26135 Oldenburg, Germany', 'HOTEL'],
  ['Hotel Bavaria', 'Bremer Heerstraße, 26135 Oldenburg, Germany', 'HOTEL'],
  ['Hotel Bavaria', 'Hotel Bavaria, Bremer Heerstraße 196a, 26135 Oldenburg, Germany', 'HOSTEL'],
  ['Hotel Bavaria', 'Bremer Heerstraße 196a, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Bavaria unrelated',
    'Hotel Bavaria, Bremer Heerstraße 196a, 26135 Oldenburg, Germany',
    'HOTEL',
  ],
  ['Hotel Wöbken', 'Hundsmühler Straße 999, 26131 Oldenburg, Germany', 'HOTEL'],
  ['Hotel Wöbken', 'Hundsmühler Straße, 26131 Oldenburg, Germany', 'HOTEL'],
  ['Hotel Wöbken', 'Hotel Wöbken, Hundsmühler Straße 255, 26131 Oldenburg, Germany', 'HOSTEL'],
  ['Hotel Wöbken', 'Hundsmühler Straße 255, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Wöbken unrelated',
    'Hotel Wöbken, Hundsmühler Straße 255, 26131 Oldenburg, Germany',
    'HOTEL',
  ],
])(
  'rejects unverified Kassel or Oldenburg identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it.each([
  {
    name: 'Hotel Reiss',
    formattedAddress: 'Hotel Reiss, Werner-Hilpert-Straße 24, 34117 Kassel, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel Reiss Kassel.JPG',
    author: 'Dietmar Walberg',
    license: 'CC BY-SA 3.0',
    directory: '7/7e',
  },
  {
    name: 'Hotel Hessenland',
    formattedAddress: 'Hotel Hessenland, Obere Königsstraße 2, 34117 Kassel, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel Hessenland Kassel.JPG',
    author: 'Dietmar Walberg',
    license: 'CC BY-SA 3.0',
    directory: 'e/ef',
  },
  {
    name: 'B&B Hotel Kassel-City',
    formattedAddress: 'B&B Hotel Kassel-City, Waldauer Fußweg 3, 34123 Kassel, Germany',
    accommodationType: 'HOTEL',
    file: 'Kassel-Hotel B&B-02-2017-gje.jpg',
    author: 'Gerd Eichmann',
    license: 'CC BY 4.0',
    directory: '3/3d',
  },
  {
    name: 'Hotel Wieting',
    formattedAddress: 'Hotel Wieting, Damm 29, 26135 Oldenburg, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel Wieting und Vosgerau am Damm, Oldenburg.jpg',
    author: 'JoachimKohler-HB',
    license: 'CC BY-SA 4.0',
    directory: '1/18',
  },
  {
    name: 'DJH Jugendherberge Oldenburg',
    formattedAddress:
      'DJH Jugendherberge Oldenburg, Straßburger Straße 6, 26123 Oldenburg, Germany',
    accommodationType: 'HOSTEL',
    file: 'DJH Jugendherberge Oldenburg (2025).jpg',
    author: 'JoachimKohler-HB',
    license: 'CC BY-SA 4.0',
    directory: 'f/f7',
  },
])(
  'checks Kassel or Oldenburg credited Commons metadata for $name',
  async ({ name, formattedAddress, accommodationType, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it.each([
  [
    'Zentral Hotel',
    'Zentral Hotel, Schuchardstraße 6, 64283 Darmstadt, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Ernst Ludwig',
    'Ernst Ludwig, Ernst-Ludwig-Straße 14, 64283 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://www.hotel-ernstludwig.de/',
  ],
  [
    'Best Western (Parkhaushotel)',
    'Best Western (Parkhaushotel), Grafenstraße 31, 64283 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://www.bestwestern.de/en/hotels/Darmstadt/Best-Western-Hotel-Darmstadt-Mitte/locations-directions',
  ],
  [
    'Best Western Hotel Darmstadt Mitte',
    'Grafenstraße 31, 64283 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://www.bestwestern.de/en/hotels/Darmstadt/Best-Western-Hotel-Darmstadt-Mitte/locations-directions',
  ],
  [
    'Limehome',
    'Limehome, Wilhelminenstraße 10, 64283 Darmstadt, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Welcome Hotel Darmstadt',
    'Welcome Hotel Darmstadt, Karolinenplatz 4, 64289 Darmstadt, Germany',
    'HOTEL',
    'Welcome Hotel Darmstadt.jpg',
    'https://www.welcome-hotels.com/en/hotels/darmstadt/',
  ],
  [
    'Felix Hotels',
    'Felix Hotels, Kasinostraße 4, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://www.felix-darmstadt.de/contact',
  ],
  [
    'THE Darmstadt',
    'THE Darmstadt, Kasinostraße 6, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://www.the-darmstadt.de/location-parking',
  ],
  [
    'Alpha: geschlossen',
    'Alpha: geschlossen, Mühlstraße 72, 64283 Darmstadt, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Hornung',
    'Hotel Hornung, Mornewegstraße 43a, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Pallas Hotel',
    'Pallas Hotel, Pallaswiesenstraße 72, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'H+ Hotel Darmstadt',
    'H+ Hotel Darmstadt, Eschollbrücker Straße 16, 64295 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://heiner-hotel.de/',
  ],
  [
    'Heiner Hotel Darmstadt',
    'Eschollbrücker Straße 16, 64295 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://heiner-hotel.de/',
  ],
  [
    'Heiner Hotel',
    'Eschollbrücker Straße 16, 64295 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://heiner-hotel.de/',
  ],
  [
    'Jugendherberge Darmstadt',
    'Jugendherberge Darmstadt, Landgraf-Georg-Straße 119, 64287 Darmstadt, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/en/youth-hostels/darmstadt/',
  ],
  [
    'Hotel Atlanta',
    'Hotel Atlanta, Kasinostraße 129, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://hotel-atlanta-darmstadt.de/',
  ],
  [
    'Maritim - Konferenzhotel',
    'Maritim - Konferenzhotel, Am Hauptbahnhof, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    null,
  ],
  ['BUBI', 'BUBI, Otto-Röhm-Straße 28a, 64293 Darmstadt, Germany', 'HOTEL', null, null],
  [
    'IntercityHotel Darmstadt',
    'IntercityHotel Darmstadt, Poststraße 12, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/C713/index.en.shtml',
  ],
  [
    'Hotel Mathildenhöhe',
    'Hotel Mathildenhöhe, Spessartring 53, 64287 Darmstadt, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Donnersberg',
    'Hotel Donnersberg, Donnersbergring 38, 64295 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://hotel-donnersberg.de/contact/',
  ],
  [
    'Donnersberg Hotel',
    'Donnersberg Hotel, Donnersbergring 38, 64295 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://hotel-donnersberg.de/contact/',
  ],
  [
    'PLAZA Premium Darmstadt',
    'PLAZA Premium Darmstadt, Am Kavalleriesand 6, 64295 Darmstadt, Germany',
    'HOTEL',
    'Darmstadt Best Western Plus.jpg',
    'https://plazahotels.de/de/hotels/hotel-darmstadt',
  ],
  [
    'JungStil',
    'JungStil, Frankfurter Straße 77, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://hotel-jungstil.org/en/index.html',
  ],
  [
    'Hotel & Restaurant Zum Rosengarten',
    'Hotel & Restaurant Zum Rosengarten, Frankfurter Straße 79, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://zum-rosengarten.org/en/opening-hours-hotel-zum-rosengarten-darmstadt/index.html',
  ],
  [
    'B&B Hotel',
    'B&B Hotel, Zweifalltorweg 4, 64293 Darmstadt, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/en/hotel/darmstadt',
  ],
  [
    'ipartment',
    'ipartment, Am Kavalleriesand 5, 64295 Darmstadt, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  ['Hotel Fuchs', 'Hotel Fuchs, Kappenstraße 12, 66111 Saarbrücken, Germany', 'HOTEL', null, null],
  [
    'Hotel Madeleine',
    'Hotel Madeleine, Cecilienstraße 5, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.hotel-madeleine.de/contact/',
  ],
  [
    'Wohnen auf Zeit zum Leben',
    'Wohnen auf Zeit zum Leben, Türkenstraße 21, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Esplanade',
    'Esplanade, Nauwieserstraße 5, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.esplanade-sb.de/en/kontakt/',
  ],
  [
    'Motel One',
    'Motel One, Schillerplatz 4, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.motel-one.com/en/hotels/saarbruecken/hotel-saarbruecken/',
  ],
  [
    'Hotel Stadt Hamburg Saarbrücken',
    'Hotel Stadt Hamburg Saarbrücken, Bahnhofstraße 71-73, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.klassenstay.de/saarbruecken',
  ],
  [
    'Hotel Stadt Hamburg by Klassen Stay',
    'Bahnhofstraße 71-73, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.klassenstay.de/saarbruecken',
  ],
  [
    'Domicil Leidinger',
    'Domicil Leidinger, Mainzer Straße 10, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://leidinger-saarbruecken.de/en/',
  ],
  [
    'City Hotel',
    'City Hotel, Richard-Wagner-Straße 67, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Limehome',
    'Limehome, Berliner Promenade, 66111 Saarbrücken, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Sarooms',
    'Sarooms, Markthallenstraße 1, 66117 Saarbrücken, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Schlosskrug',
    'Schlosskrug, Schmollerstraße 14, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Mercure SB City',
    'Mercure SB City, Hafenstraße 8, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/1307/index.en.shtml',
  ],
  [
    'Premier Inn Saarbrücken City Centre Hotel',
    'Premier Inn Saarbrücken City Centre Hotel, Faktoreistraße 2, 66111 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.premierinn.com/gb/en/hotels/germany/saarland/saarbrucken/saarbrucken-city-centre.html',
  ],
  [
    'H2 Hotel',
    'H2 Hotel, Faktoreistraße 1a, 66111 Saarbrücken, Germany',
    'HOTEL',
    '2024HotelBahnhofstrSB.jpg',
    'https://all.accor.com/hotel/C7Z9/index.en.shtml',
  ],
  [
    'ibis Styles Saarbrücken Center',
    'Faktoreistraße 1a, 66111 Saarbrücken, Germany',
    'HOTEL',
    '2024HotelBahnhofstrSB.jpg',
    'https://all.accor.com/hotel/C7Z9/index.en.shtml',
  ],
  [
    'Europa Hotel Saarbrücken',
    'Europa Hotel Saarbrücken, Gutenbergstraße 29a, 66117 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.hotel-europa-sb.de/',
  ],
  [
    'Hotel Am Triller',
    'Hotel Am Triller, Trillerweg 57, 66117 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.hotel-am-triller-saarbruecken.de/?L=0&id=367',
  ],
  [
    'IntercityHotel Saarbrücken',
    'IntercityHotel Saarbrücken, Hafenstraße 25, 66111 Saarbrücken, Germany',
    'HOTEL',
    'Intercity Hotel Saarbrücken.jpg',
    'https://all.accor.com/hotel/C790/index.en.shtml',
  ],
  [
    'Zymma Saarbrücken',
    'Zymma Saarbrücken, Uhlandstraße 27, 66121 Saarbrücken, Germany',
    'HOSTEL',
    null,
    null,
  ],
  [
    'Saar City Hotel',
    'Saar City Hotel, Hohenzollernstraße 41, 66117 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.friends-hotel.de/en/saarbruecken/',
  ],
  [
    'Friends Hotel Saarbrücken',
    'Hohenzollernstraße 41, 66117 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.friends-hotel.de/en/saarbruecken/',
  ],
  [
    'Hotel Kaiserhof',
    'Hotel Kaiserhof, Mainzer Straße 78, 66121 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.kaiserhof-saarbruecken.de/',
  ],
  [
    'Hotel Meran',
    'Hotel Meran, Mainzer Straße 69, 66121 Saarbrücken, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Home Saarbrücken Zentrum',
    'Home Saarbrücken Zentrum, Arndtstraße, 66121 Saarbrücken, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'B&B Hotel Saarbrücken-Hbf',
    'B&B Hotel Saarbrücken-Hbf, Europaallee 14, 66113 Saarbrücken, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/en/hotel/saarbruecken-hbf',
  ],
  [
    'Home Alt-Saarbrücken',
    'Home Alt-Saarbrücken, Am Grafenhof 13, 66119 Saarbrücken, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
])(
  'matches the reviewed Darmstadt or Saarbrücken listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['Ernst Ludwig', 'Ernst-Ludwig-Straße 999, 64283 Darmstadt, Germany', 'HOTEL'],
  ['Ernst Ludwig', 'Ernst-Ludwig-Straße, 64283 Darmstadt, Germany', 'HOTEL'],
  ['Ernst Ludwig', 'Ernst Ludwig, Ernst-Ludwig-Straße 14, 64283 Darmstadt, Germany', 'HOSTEL'],
  ['Ernst Ludwig', 'Ernst-Ludwig-Straße 14, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Ernst Ludwig unrelated',
    'Ernst Ludwig, Ernst-Ludwig-Straße 14, 64283 Darmstadt, Germany',
    'HOTEL',
  ],
  ['Best Western (Parkhaushotel)', 'Grafenstraße 999, 64283 Darmstadt, Germany', 'HOTEL'],
  ['Best Western (Parkhaushotel)', 'Grafenstraße, 64283 Darmstadt, Germany', 'HOTEL'],
  [
    'Best Western (Parkhaushotel)',
    'Best Western (Parkhaushotel), Grafenstraße 31, 64283 Darmstadt, Germany',
    'HOSTEL',
  ],
  ['Best Western (Parkhaushotel)', 'Grafenstraße 31, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Best Western (Parkhaushotel) unrelated',
    'Best Western (Parkhaushotel), Grafenstraße 31, 64283 Darmstadt, Germany',
    'HOTEL',
  ],
  ['Welcome Hotel Darmstadt', 'Karolinenplatz 999, 64289 Darmstadt, Germany', 'HOTEL'],
  ['Welcome Hotel Darmstadt', 'Karolinenplatz, 64289 Darmstadt, Germany', 'HOTEL'],
  [
    'Welcome Hotel Darmstadt',
    'Welcome Hotel Darmstadt, Karolinenplatz 4, 64289 Darmstadt, Germany',
    'HOSTEL',
  ],
  ['Welcome Hotel Darmstadt', 'Karolinenplatz 4, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Welcome Hotel Darmstadt unrelated',
    'Welcome Hotel Darmstadt, Karolinenplatz 4, 64289 Darmstadt, Germany',
    'HOTEL',
  ],
  ['Felix Hotels', 'Kasinostraße 999, 64293 Darmstadt, Germany', 'HOTEL'],
  ['Felix Hotels', 'Kasinostraße, 64293 Darmstadt, Germany', 'HOTEL'],
  ['Felix Hotels', 'Felix Hotels, Kasinostraße 4, 64293 Darmstadt, Germany', 'HOSTEL'],
  ['Felix Hotels', 'Kasinostraße 4, 10115 Berlin, Germany', 'HOTEL'],
  ['Felix Hotels unrelated', 'Felix Hotels, Kasinostraße 4, 64293 Darmstadt, Germany', 'HOTEL'],
  ['THE Darmstadt', 'Kasinostraße 999, 64293 Darmstadt, Germany', 'HOTEL'],
  ['THE Darmstadt', 'Kasinostraße, 64293 Darmstadt, Germany', 'HOTEL'],
  ['THE Darmstadt', 'THE Darmstadt, Kasinostraße 6, 64293 Darmstadt, Germany', 'HOSTEL'],
  ['THE Darmstadt', 'Kasinostraße 6, 10115 Berlin, Germany', 'HOTEL'],
  ['THE Darmstadt unrelated', 'THE Darmstadt, Kasinostraße 6, 64293 Darmstadt, Germany', 'HOTEL'],
  ['H+ Hotel Darmstadt', 'Eschollbrücker Straße 999, 64295 Darmstadt, Germany', 'HOTEL'],
  ['H+ Hotel Darmstadt', 'Eschollbrücker Straße, 64295 Darmstadt, Germany', 'HOTEL'],
  [
    'H+ Hotel Darmstadt',
    'H+ Hotel Darmstadt, Eschollbrücker Straße 16, 64295 Darmstadt, Germany',
    'HOSTEL',
  ],
  ['H+ Hotel Darmstadt', 'Eschollbrücker Straße 16, 10115 Berlin, Germany', 'HOTEL'],
  [
    'H+ Hotel Darmstadt unrelated',
    'H+ Hotel Darmstadt, Eschollbrücker Straße 16, 64295 Darmstadt, Germany',
    'HOTEL',
  ],
  ['Jugendherberge Darmstadt', 'Landgraf-Georg-Straße 999, 64287 Darmstadt, Germany', 'HOSTEL'],
  ['Jugendherberge Darmstadt', 'Landgraf-Georg-Straße, 64287 Darmstadt, Germany', 'HOSTEL'],
  [
    'Jugendherberge Darmstadt',
    'Jugendherberge Darmstadt, Landgraf-Georg-Straße 119, 64287 Darmstadt, Germany',
    'HOTEL',
  ],
  ['Jugendherberge Darmstadt', 'Landgraf-Georg-Straße 119, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'Jugendherberge Darmstadt unrelated',
    'Jugendherberge Darmstadt, Landgraf-Georg-Straße 119, 64287 Darmstadt, Germany',
    'HOSTEL',
  ],
  ['Hotel Atlanta', 'Kasinostraße 999, 64293 Darmstadt, Germany', 'HOTEL'],
  ['Hotel Atlanta', 'Kasinostraße, 64293 Darmstadt, Germany', 'HOTEL'],
  ['Hotel Atlanta', 'Hotel Atlanta, Kasinostraße 129, 64293 Darmstadt, Germany', 'HOSTEL'],
  ['Hotel Atlanta', 'Kasinostraße 129, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Atlanta unrelated', 'Hotel Atlanta, Kasinostraße 129, 64293 Darmstadt, Germany', 'HOTEL'],
  ['IntercityHotel Darmstadt', 'Poststraße 999, 64293 Darmstadt, Germany', 'HOTEL'],
  ['IntercityHotel Darmstadt', 'Poststraße, 64293 Darmstadt, Germany', 'HOTEL'],
  [
    'IntercityHotel Darmstadt',
    'IntercityHotel Darmstadt, Poststraße 12, 64293 Darmstadt, Germany',
    'HOSTEL',
  ],
  ['IntercityHotel Darmstadt', 'Poststraße 12, 10115 Berlin, Germany', 'HOTEL'],
  [
    'IntercityHotel Darmstadt unrelated',
    'IntercityHotel Darmstadt, Poststraße 12, 64293 Darmstadt, Germany',
    'HOTEL',
  ],
  ['Hotel Donnersberg', 'Donnersbergring 999, 64295 Darmstadt, Germany', 'HOTEL'],
  ['Hotel Donnersberg', 'Donnersbergring, 64295 Darmstadt, Germany', 'HOTEL'],
  [
    'Hotel Donnersberg',
    'Hotel Donnersberg, Donnersbergring 38, 64295 Darmstadt, Germany',
    'HOSTEL',
  ],
  ['Hotel Donnersberg', 'Donnersbergring 38, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Donnersberg unrelated',
    'Hotel Donnersberg, Donnersbergring 38, 64295 Darmstadt, Germany',
    'HOTEL',
  ],
  ['PLAZA Premium Darmstadt', 'Am Kavalleriesand 999, 64295 Darmstadt, Germany', 'HOTEL'],
  ['PLAZA Premium Darmstadt', 'Am Kavalleriesand, 64295 Darmstadt, Germany', 'HOTEL'],
  [
    'PLAZA Premium Darmstadt',
    'PLAZA Premium Darmstadt, Am Kavalleriesand 6, 64295 Darmstadt, Germany',
    'HOSTEL',
  ],
  ['PLAZA Premium Darmstadt', 'Am Kavalleriesand 6, 10115 Berlin, Germany', 'HOTEL'],
  [
    'PLAZA Premium Darmstadt unrelated',
    'PLAZA Premium Darmstadt, Am Kavalleriesand 6, 64295 Darmstadt, Germany',
    'HOTEL',
  ],
  ['JungStil', 'Frankfurter Straße 999, 64293 Darmstadt, Germany', 'HOTEL'],
  ['JungStil', 'Frankfurter Straße, 64293 Darmstadt, Germany', 'HOTEL'],
  ['JungStil', 'JungStil, Frankfurter Straße 77, 64293 Darmstadt, Germany', 'HOSTEL'],
  ['JungStil', 'Frankfurter Straße 77, 10115 Berlin, Germany', 'HOTEL'],
  ['JungStil unrelated', 'JungStil, Frankfurter Straße 77, 64293 Darmstadt, Germany', 'HOTEL'],
  [
    'Hotel & Restaurant Zum Rosengarten',
    'Frankfurter Straße 999, 64293 Darmstadt, Germany',
    'HOTEL',
  ],
  ['Hotel & Restaurant Zum Rosengarten', 'Frankfurter Straße, 64293 Darmstadt, Germany', 'HOTEL'],
  [
    'Hotel & Restaurant Zum Rosengarten',
    'Hotel & Restaurant Zum Rosengarten, Frankfurter Straße 79, 64293 Darmstadt, Germany',
    'HOSTEL',
  ],
  ['Hotel & Restaurant Zum Rosengarten', 'Frankfurter Straße 79, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel & Restaurant Zum Rosengarten unrelated',
    'Hotel & Restaurant Zum Rosengarten, Frankfurter Straße 79, 64293 Darmstadt, Germany',
    'HOTEL',
  ],
  ['B&B Hotel', 'Zweifalltorweg 999, 64293 Darmstadt, Germany', 'HOTEL'],
  ['B&B Hotel', 'Zweifalltorweg, 64293 Darmstadt, Germany', 'HOTEL'],
  ['B&B Hotel', 'B&B Hotel, Zweifalltorweg 4, 64293 Darmstadt, Germany', 'HOSTEL'],
  ['B&B Hotel', 'Zweifalltorweg 4, 10115 Berlin, Germany', 'HOTEL'],
  ['B&B Hotel unrelated', 'B&B Hotel, Zweifalltorweg 4, 64293 Darmstadt, Germany', 'HOTEL'],
  ['Hotel Madeleine', 'Cecilienstraße 999, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Hotel Madeleine', 'Cecilienstraße, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Hotel Madeleine', 'Hotel Madeleine, Cecilienstraße 5, 66111 Saarbrücken, Germany', 'HOSTEL'],
  ['Hotel Madeleine', 'Cecilienstraße 5, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Madeleine unrelated',
    'Hotel Madeleine, Cecilienstraße 5, 66111 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['Esplanade', 'Nauwieserstraße 999, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Esplanade', 'Nauwieserstraße, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Esplanade', 'Esplanade, Nauwieserstraße 5, 66111 Saarbrücken, Germany', 'HOSTEL'],
  ['Esplanade', 'Nauwieserstraße 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Esplanade unrelated', 'Esplanade, Nauwieserstraße 5, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Motel One', 'Schillerplatz 999, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Motel One', 'Schillerplatz, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Motel One', 'Motel One, Schillerplatz 4, 66111 Saarbrücken, Germany', 'HOSTEL'],
  ['Motel One', 'Schillerplatz 4, 10115 Berlin, Germany', 'HOTEL'],
  ['Motel One unrelated', 'Motel One, Schillerplatz 4, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Hotel Stadt Hamburg Saarbrücken', 'Bahnhofstraße 999, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Hotel Stadt Hamburg Saarbrücken', 'Bahnhofstraße, 66111 Saarbrücken, Germany', 'HOTEL'],
  [
    'Hotel Stadt Hamburg Saarbrücken',
    'Hotel Stadt Hamburg Saarbrücken, Bahnhofstraße 71-73, 66111 Saarbrücken, Germany',
    'HOSTEL',
  ],
  ['Hotel Stadt Hamburg Saarbrücken', 'Bahnhofstraße 71-73, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Stadt Hamburg Saarbrücken unrelated',
    'Hotel Stadt Hamburg Saarbrücken, Bahnhofstraße 71-73, 66111 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['Domicil Leidinger', 'Mainzer Straße 999, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Domicil Leidinger', 'Mainzer Straße, 66111 Saarbrücken, Germany', 'HOTEL'],
  [
    'Domicil Leidinger',
    'Domicil Leidinger, Mainzer Straße 10, 66111 Saarbrücken, Germany',
    'HOSTEL',
  ],
  ['Domicil Leidinger', 'Mainzer Straße 10, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Domicil Leidinger unrelated',
    'Domicil Leidinger, Mainzer Straße 10, 66111 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['Mercure SB City', 'Hafenstraße 999, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Mercure SB City', 'Hafenstraße, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Mercure SB City', 'Mercure SB City, Hafenstraße 8, 66111 Saarbrücken, Germany', 'HOSTEL'],
  ['Mercure SB City', 'Hafenstraße 8, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Mercure SB City unrelated',
    'Mercure SB City, Hafenstraße 8, 66111 Saarbrücken, Germany',
    'HOTEL',
  ],
  [
    'Premier Inn Saarbrücken City Centre Hotel',
    'Faktoreistraße 999, 66111 Saarbrücken, Germany',
    'HOTEL',
  ],
  [
    'Premier Inn Saarbrücken City Centre Hotel',
    'Faktoreistraße, 66111 Saarbrücken, Germany',
    'HOTEL',
  ],
  [
    'Premier Inn Saarbrücken City Centre Hotel',
    'Premier Inn Saarbrücken City Centre Hotel, Faktoreistraße 2, 66111 Saarbrücken, Germany',
    'HOSTEL',
  ],
  ['Premier Inn Saarbrücken City Centre Hotel', 'Faktoreistraße 2, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Premier Inn Saarbrücken City Centre Hotel unrelated',
    'Premier Inn Saarbrücken City Centre Hotel, Faktoreistraße 2, 66111 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['H2 Hotel', 'Faktoreistraße 999, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['H2 Hotel', 'Faktoreistraße, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['H2 Hotel', 'H2 Hotel, Faktoreistraße 1a, 66111 Saarbrücken, Germany', 'HOSTEL'],
  ['H2 Hotel', 'Faktoreistraße 1a, 10115 Berlin, Germany', 'HOTEL'],
  ['H2 Hotel unrelated', 'H2 Hotel, Faktoreistraße 1a, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['Europa Hotel Saarbrücken', 'Gutenbergstraße 999, 66117 Saarbrücken, Germany', 'HOTEL'],
  ['Europa Hotel Saarbrücken', 'Gutenbergstraße, 66117 Saarbrücken, Germany', 'HOTEL'],
  [
    'Europa Hotel Saarbrücken',
    'Europa Hotel Saarbrücken, Gutenbergstraße 29a, 66117 Saarbrücken, Germany',
    'HOSTEL',
  ],
  ['Europa Hotel Saarbrücken', 'Gutenbergstraße 29a, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Europa Hotel Saarbrücken unrelated',
    'Europa Hotel Saarbrücken, Gutenbergstraße 29a, 66117 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['Hotel Am Triller', 'Trillerweg 999, 66117 Saarbrücken, Germany', 'HOTEL'],
  ['Hotel Am Triller', 'Trillerweg, 66117 Saarbrücken, Germany', 'HOTEL'],
  ['Hotel Am Triller', 'Hotel Am Triller, Trillerweg 57, 66117 Saarbrücken, Germany', 'HOSTEL'],
  ['Hotel Am Triller', 'Trillerweg 57, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Am Triller unrelated',
    'Hotel Am Triller, Trillerweg 57, 66117 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['IntercityHotel Saarbrücken', 'Hafenstraße 999, 66111 Saarbrücken, Germany', 'HOTEL'],
  ['IntercityHotel Saarbrücken', 'Hafenstraße, 66111 Saarbrücken, Germany', 'HOTEL'],
  [
    'IntercityHotel Saarbrücken',
    'IntercityHotel Saarbrücken, Hafenstraße 25, 66111 Saarbrücken, Germany',
    'HOSTEL',
  ],
  ['IntercityHotel Saarbrücken', 'Hafenstraße 25, 10115 Berlin, Germany', 'HOTEL'],
  [
    'IntercityHotel Saarbrücken unrelated',
    'IntercityHotel Saarbrücken, Hafenstraße 25, 66111 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['Saar City Hotel', 'Hohenzollernstraße 999, 66117 Saarbrücken, Germany', 'HOTEL'],
  ['Saar City Hotel', 'Hohenzollernstraße, 66117 Saarbrücken, Germany', 'HOTEL'],
  [
    'Saar City Hotel',
    'Saar City Hotel, Hohenzollernstraße 41, 66117 Saarbrücken, Germany',
    'HOSTEL',
  ],
  ['Saar City Hotel', 'Hohenzollernstraße 41, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Saar City Hotel unrelated',
    'Saar City Hotel, Hohenzollernstraße 41, 66117 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['Hotel Kaiserhof', 'Mainzer Straße 999, 66121 Saarbrücken, Germany', 'HOTEL'],
  ['Hotel Kaiserhof', 'Mainzer Straße, 66121 Saarbrücken, Germany', 'HOTEL'],
  ['Hotel Kaiserhof', 'Hotel Kaiserhof, Mainzer Straße 78, 66121 Saarbrücken, Germany', 'HOSTEL'],
  ['Hotel Kaiserhof', 'Mainzer Straße 78, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Kaiserhof unrelated',
    'Hotel Kaiserhof, Mainzer Straße 78, 66121 Saarbrücken, Germany',
    'HOTEL',
  ],
  ['B&B Hotel Saarbrücken-Hbf', 'Europaallee 999, 66113 Saarbrücken, Germany', 'HOTEL'],
  ['B&B Hotel Saarbrücken-Hbf', 'Europaallee, 66113 Saarbrücken, Germany', 'HOTEL'],
  [
    'B&B Hotel Saarbrücken-Hbf',
    'B&B Hotel Saarbrücken-Hbf, Europaallee 14, 66113 Saarbrücken, Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Saarbrücken-Hbf', 'Europaallee 14, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B Hotel Saarbrücken-Hbf unrelated',
    'B&B Hotel Saarbrücken-Hbf, Europaallee 14, 66113 Saarbrücken, Germany',
    'HOTEL',
  ],
])(
  'rejects unverified Darmstadt or Saarbrücken identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it.each([
  {
    name: 'Welcome Hotel Darmstadt',
    formattedAddress: 'Welcome Hotel Darmstadt, Karolinenplatz 4, 64289 Darmstadt, Germany',
    accommodationType: 'HOTEL',
    file: 'Welcome Hotel Darmstadt.jpg',
    author: 'Gerd Fahrenhorst',
    license: 'CC BY 4.0',
    directory: '1/14',
  },
  {
    name: 'PLAZA Premium Darmstadt',
    formattedAddress: 'PLAZA Premium Darmstadt, Am Kavalleriesand 6, 64295 Darmstadt, Germany',
    accommodationType: 'HOTEL',
    file: 'Darmstadt Best Western Plus.jpg',
    author: 'Reise Reise',
    license: 'CC BY-SA 4.0',
    directory: '6/6a',
  },
  {
    name: 'H2 Hotel',
    formattedAddress: 'H2 Hotel, Faktoreistraße 1a, 66111 Saarbrücken, Germany',
    accommodationType: 'HOTEL',
    file: '2024HotelBahnhofstrSB.jpg',
    author: 'Stefan Oemisch',
    license: 'CC BY-SA 4.0',
    directory: '2/2c',
  },
  {
    name: 'IntercityHotel Saarbrücken',
    formattedAddress: 'IntercityHotel Saarbrücken, Hafenstraße 25, 66111 Saarbrücken, Germany',
    accommodationType: 'HOTEL',
    file: 'Intercity Hotel Saarbrücken.jpg',
    author: 'Gerd Fahrenhorst',
    license: 'CC BY 4.0',
    directory: '4/49',
  },
])(
  'checks Darmstadt or Saarbrücken credited Commons metadata for $name',
  async ({ name, formattedAddress, accommodationType, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it.each([
  [
    'Motel One',
    'Motel One, Münsterplatz 7, 89073 Ulm, Germany',
    'HOTEL',
    'Motel One Hotel Ulm am Münsterplatz 093930.jpg',
    'https://www.motel-one.com/en/hotels/ulm/hotel-ulm/',
  ],
  [
    'Motel One Ulm',
    'Münsterplatz 7, 89073 Ulm, Germany',
    'HOTEL',
    'Motel One Hotel Ulm am Münsterplatz 093930.jpg',
    'https://www.motel-one.com/en/hotels/ulm/hotel-ulm/',
  ],
  [
    'Ulmer Münster Hotel',
    'Ulmer Münster Hotel, Münsterplatz 14, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://en.ulmermuensterhotel.de/',
  ],
  [
    'Goldenes Rad',
    'Goldenes Rad, Neue Straße 65, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://goldenes-rad.com/en/',
  ],
  [
    'Hotel Goldenes Rad',
    'Neue Straße 65, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://goldenes-rad.com/en/',
  ],
  ['Bäumle', 'Bäumle, Kohlgasse 6, 89073 Ulm, Germany', 'HOTEL', null, null],
  [
    'Anker',
    'Anker, Rabengasse 2, 89073 Ulm, Germany',
    'HOTEL',
    'Ulm Rabengasse 2 2021 09 25.jpg',
    'https://www.hotel-anker-ulm.de/',
  ],
  [
    'Hotel Anker',
    'Rabengasse 2, 89073 Ulm, Germany',
    'HOTEL',
    'Ulm Rabengasse 2 2021 09 25.jpg',
    'https://www.hotel-anker-ulm.de/',
  ],
  [
    'Hotel zum Anker',
    'Rabengasse 2, 89073 Ulm, Germany',
    'HOTEL',
    'Ulm Rabengasse 2 2021 09 25.jpg',
    'https://www.hotel-anker-ulm.de/',
  ],
  [
    'Ulmer Spatz',
    'Ulmer Spatz, Münsterplatz 27, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://www.hotel-ulmer-spatz.com/',
  ],
  [
    'Hotel Ulmer Spatz',
    'Münsterplatz 27, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://www.hotel-ulmer-spatz.com/',
  ],
  [
    'Abbate Boutique Hotel',
    'Abbate Boutique Hotel, Münsterplatz 24, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://abbatehotel.de/',
  ],
  ['Roter Löwe', 'Roter Löwe, Ulmergasse, 89073 Ulm, Germany', 'HOTEL', null, null],
  [
    'RiKu Hotel Ulm',
    'RiKu Hotel Ulm, Apothekergasse 3, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://www.riku-hotel.de/en/locations/location-ulm/',
  ],
  [
    'Pension Rösch',
    'Pension Rösch, Schwörhausgasse, 89073 Ulm, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel am Rathaus',
    'Hotel am Rathaus, Kronengasse 8,10, 89073 Ulm, Germany',
    'HOTEL',
    'Ulm Kronengasse 8 2011 09 15.jpg',
    'https://www.rathausulm.de/',
  ],
  [
    'Boutique Hotel am Rathaus',
    'Kronengasse 8,10, 89073 Ulm, Germany',
    'HOTEL',
    'Ulm Kronengasse 8 2011 09 15.jpg',
    'https://www.rathausulm.de/',
  ],
  [
    'Hotel Neuthor',
    'Hotel Neuthor, Neuer Graben 17, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://www.hotel-neuthor.de/en/',
  ],
  [
    'Hotel Garni Neuthor',
    'Neuer Graben 17, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://www.hotel-neuthor.de/en/',
  ],
  ['Centro Hotel Stern', 'Centro Hotel Stern, Sterngasse, 89073 Ulm, Germany', 'HOTEL', null, null],
  [
    'Gästehaus Heigeleshof',
    'Gästehaus Heigeleshof, Heigeleshof, 89073 Ulm, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Apartement im F4',
    'Apartement im F4, Neue Straße, 89073 Ulm, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Ibis',
    'Ibis, Neutorstraße 12, 89073 Ulm, Germany',
    'HOTEL',
    'Neutorstraße 12, Ulm 075343.jpg',
    'https://all.accor.com/hotel/0800/index.de.shtml',
  ],
  [
    'Me and All Hotel Ulm',
    'Me and All Hotel Ulm, Bahnhofplatz 7, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://www.hyatt.com/me-and-all-hotels/en-US/strju-me-and-all-hotel-ulm',
  ],
  [
    'Hotel Comfor',
    'Hotel Comfor, Frauenstraße 51, 89073 Ulm, Germany',
    'HOTEL',
    'Frauenstraße 51 in Ulm.jpg',
    'https://www.comfor.de/en/',
  ],
  [
    'Comfor Hotel',
    'Frauenstraße 51, 89073 Ulm, Germany',
    'HOTEL',
    'Frauenstraße 51 in Ulm.jpg',
    'https://www.comfor.de/en/',
  ],
  ['Ibis Budget', 'Ibis Budget, Neutorstraße, 89073 Ulm, Germany', 'HOTEL', null, null],
  [
    'Ulmer Stuben',
    'Ulmer Stuben, Adolph-Kolping-Platz 11, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://ulmerstuben.de/en/',
  ],
  [
    'Hotel Ulmer Stuben',
    'Adolph-Kolping-Platz 11, 89073 Ulm, Germany',
    'HOTEL',
    null,
    'https://ulmerstuben.de/en/',
  ],
  [
    'PLAZA Premium Parkhotel Neu-Ulm',
    'PLAZA Premium Parkhotel Neu-Ulm, Silcherstraße 38, 89231 Neu-Ulm, Germany',
    'HOTEL',
    null,
    'https://plazahotels.de/en/hotels/hotel-neu-ulm',
  ],
  [
    'IntercityHotel Ulm',
    'IntercityHotel Ulm, Bahnhofplatz 1/1, 89073 Ulm, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'B&B Hotel',
    'B&B Hotel, Ehinger Straße 11, 89077 Ulm, Germany',
    'HOTEL',
    'B&B Hotel Ulm.jpg',
    'https://www.hotel-bb.com/en/hotel/ulm',
  ],
  [
    'B&B Hotel Ulm',
    'Ehinger Straße 11, 89077 Ulm, Germany',
    'HOTEL',
    'B&B Hotel Ulm.jpg',
    'https://www.hotel-bb.com/en/hotel/ulm',
  ],
  [
    'Brickstone Hostel',
    'Brickstone Hostel, Schützenstraße 42, 89231 Neu-Ulm, Germany',
    'HOSTEL',
    null,
    'https://www.brickstone-hostel.de/en/',
  ],
  [
    'The Brickstone Hostel',
    'Schützenstraße 42, 89231 Neu-Ulm, Germany',
    'HOSTEL',
    null,
    'https://www.brickstone-hostel.de/en/',
  ],
  [
    'Insel-Hotel',
    'Insel-Hotel, Willy-Mayer-Brücke 1, 74072 Heilbronn, Germany',
    'HOTEL',
    'Inselhotel Heilbronn 2.jpg',
    'https://insel-hotel.de/en/',
  ],
  [
    'Insel Hotel Heilbronn',
    'Willy-Mayer-Brücke 1, 74072 Heilbronn, Germany',
    'HOTEL',
    'Inselhotel Heilbronn 2.jpg',
    'https://insel-hotel.de/en/',
  ],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Kilianstraße 14, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.ihg.com/holidayinnexpress/hotels/us/en/heilbronn/znjhb/hoteldetail',
  ],
  [
    'Holiday Inn Express Heilbronn',
    'Kilianstraße 14, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.ihg.com/holidayinnexpress/hotels/us/en/heilbronn/znjhb/hoteldetail',
  ],
  [
    'hogh Hotel',
    'hogh Hotel, Jakobgasse 9, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://hogh-hotel-heilbronn.de/',
  ],
  [
    'City Hotel',
    'City Hotel, Allee 40, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.city-hotel.de/?lang=en',
  ],
  [
    'City Hotel Heilbronn',
    'Allee 40, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.city-hotel.de/?lang=en',
  ],
  [
    'Ibis',
    'Ibis, Bahnhofstraße 5, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/3697/index.en.shtml',
  ],
  [
    'Parkhotel Heilbronn',
    'Parkhotel Heilbronn, Gartenstraße 1, 74072 Heilbronn, Germany',
    'HOTEL',
    'PARKHOTEL HEILBRONN.jpg',
    'https://www.parkhotel-heilbronn.de/de',
  ],
  [
    'Premier Inn',
    'Premier Inn, Platz am Bollwerksturm 2, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.premierinn.com/gb/en/hotels/germany/baden-wurttemberg/heilbronn/heilbronn-city-centre.html',
  ],
  [
    'Premier Inn Heilbronn City Centre',
    'Platz am Bollwerksturm 2, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.premierinn.com/gb/en/hotels/germany/baden-wurttemberg/heilbronn/heilbronn-city-centre.html',
  ],
  [
    'Hotel zur Post',
    'Hotel zur Post, Bismarckstraße 5, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.gh-zur-post.de/home.html',
  ],
  [
    'Hotel garni Zur Post',
    'Bismarckstraße 5, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.gh-zur-post.de/home.html',
  ],
  [
    'Pension am Theater',
    'Pension am Theater, Nordbergstraße 13, 74076 Heilbronn, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Central',
    'Hotel Central, Roßkampffstraße 15, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Arkade',
    'Hotel Arkade, Weinsberger Straße 29, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'B&B Hotel Heilbronn',
    'B&B Hotel Heilbronn, Mozartstraße 24, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/en/hotel/heilbronn',
  ],
  [
    'Hotel TraumRaum',
    'Hotel TraumRaum, Bahnhofstraße 31, 74072 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.hotel-traumraum.de/',
  ],
  [
    'Home 2 stay',
    'Home 2 stay, Urbanstraße 13, 74072 Heilbronn, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Jugendherberge Heilbronn',
    'Jugendherberge Heilbronn, Paula-Fuchs-Allee 3, 74076 Heilbronn, Germany',
    'HOSTEL',
    null,
    'https://www.jugendherberge.de/en/youth-hostels/heilbronn/',
  ],
  [
    'Hotel Newton',
    'Hotel Newton, Moltkestraße 52, 74076 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://hotelnewton.de/heilbronn/',
  ],
  [
    'Gästehaus Olgahof',
    'Gästehaus Olgahof, Olgastraße 84, 74072 Heilbronn, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Park Villa',
    'Hotel Park Villa, Gutenbergstraße 30, 74074 Heilbronn, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Pension Arkade',
    'Pension Arkade, Stuttgarter Straße 3, 74074 Heilbronn, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Bauleuteweg 25',
    'Bauleuteweg 25, Bauleuteweg 25, 74076 Heilbronn, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Stadthotel',
    'Stadthotel, Neckarsulmer Straße 38, 74076 Heilbronn, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'PLAZA INN Heilbronn',
    'PLAZA INN Heilbronn, Kastellstraße 64, 74080 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://plazahotels.de/en/hotels/hotel-heilbronn',
  ],
  [
    'Harbr Hotel & Boardinghouse',
    'Harbr Hotel & Boardinghouse, Im Zukunftspark 12, 74076 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.radissonhotels.com/en-us/hotels/radisson-individuals-heilbronn',
  ],
  [
    'HARBR. Hotel Heilbronn',
    'Im Zukunftspark 12, 74076 Heilbronn, Germany',
    'HOTEL',
    null,
    'https://www.radissonhotels.com/en-us/hotels/radisson-individuals-heilbronn',
  ],
  [
    'Wirtshaus Schäfersbeck',
    'Wirtshaus Schäfersbeck, Klingenberger Straße 60, 74080 Heilbronn, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
])(
  'matches the reviewed Ulm, Neu-Ulm or Heilbronn listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);
it.each([
  ['Motel One', 'Münsterplatz 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Motel One', 'Münsterplatz, 89073 Ulm, Germany', 'HOTEL'],
  ['Motel One', 'Motel One, Münsterplatz 7, 89073 Ulm, Germany', 'HOSTEL'],
  ['Motel One', 'Münsterplatz 7, 10115 Berlin, Germany', 'HOTEL'],
  ['Motel One unrelated', 'Motel One, Münsterplatz 7, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Münster Hotel', 'Münsterplatz 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Münster Hotel', 'Münsterplatz, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Münster Hotel', 'Ulmer Münster Hotel, Münsterplatz 14, 89073 Ulm, Germany', 'HOSTEL'],
  ['Ulmer Münster Hotel', 'Münsterplatz 14, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Ulmer Münster Hotel unrelated',
    'Ulmer Münster Hotel, Münsterplatz 14, 89073 Ulm, Germany',
    'HOTEL',
  ],
  ['Goldenes Rad', 'Neue Straße 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Goldenes Rad', 'Neue Straße, 89073 Ulm, Germany', 'HOTEL'],
  ['Goldenes Rad', 'Goldenes Rad, Neue Straße 65, 89073 Ulm, Germany', 'HOSTEL'],
  ['Goldenes Rad', 'Neue Straße 65, 10115 Berlin, Germany', 'HOTEL'],
  ['Goldenes Rad unrelated', 'Goldenes Rad, Neue Straße 65, 89073 Ulm, Germany', 'HOTEL'],
  ['Anker', 'Rabengasse 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Anker', 'Rabengasse, 89073 Ulm, Germany', 'HOTEL'],
  ['Anker', 'Anker, Rabengasse 2, 89073 Ulm, Germany', 'HOSTEL'],
  ['Anker', 'Rabengasse 2, 10115 Berlin, Germany', 'HOTEL'],
  ['Anker unrelated', 'Anker, Rabengasse 2, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Spatz', 'Münsterplatz 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Spatz', 'Münsterplatz, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Spatz', 'Ulmer Spatz, Münsterplatz 27, 89073 Ulm, Germany', 'HOSTEL'],
  ['Ulmer Spatz', 'Münsterplatz 27, 10115 Berlin, Germany', 'HOTEL'],
  ['Ulmer Spatz unrelated', 'Ulmer Spatz, Münsterplatz 27, 89073 Ulm, Germany', 'HOTEL'],
  ['Abbate Boutique Hotel', 'Münsterplatz 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Abbate Boutique Hotel', 'Münsterplatz, 89073 Ulm, Germany', 'HOTEL'],
  ['Abbate Boutique Hotel', 'Abbate Boutique Hotel, Münsterplatz 24, 89073 Ulm, Germany', 'HOSTEL'],
  ['Abbate Boutique Hotel', 'Münsterplatz 24, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Abbate Boutique Hotel unrelated',
    'Abbate Boutique Hotel, Münsterplatz 24, 89073 Ulm, Germany',
    'HOTEL',
  ],
  ['RiKu Hotel Ulm', 'Apothekergasse 999, 89073 Ulm, Germany', 'HOTEL'],
  ['RiKu Hotel Ulm', 'Apothekergasse, 89073 Ulm, Germany', 'HOTEL'],
  ['RiKu Hotel Ulm', 'RiKu Hotel Ulm, Apothekergasse 3, 89073 Ulm, Germany', 'HOSTEL'],
  ['RiKu Hotel Ulm', 'Apothekergasse 3, 10115 Berlin, Germany', 'HOTEL'],
  ['RiKu Hotel Ulm unrelated', 'RiKu Hotel Ulm, Apothekergasse 3, 89073 Ulm, Germany', 'HOTEL'],
  ['Hotel am Rathaus', 'Kronengasse 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Hotel am Rathaus', 'Kronengasse, 89073 Ulm, Germany', 'HOTEL'],
  ['Hotel am Rathaus', 'Hotel am Rathaus, Kronengasse 8,10, 89073 Ulm, Germany', 'HOSTEL'],
  ['Hotel am Rathaus', 'Kronengasse 8,10, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel am Rathaus unrelated', 'Hotel am Rathaus, Kronengasse 8,10, 89073 Ulm, Germany', 'HOTEL'],
  ['Hotel Neuthor', 'Neuer Graben 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Hotel Neuthor', 'Neuer Graben, 89073 Ulm, Germany', 'HOTEL'],
  ['Hotel Neuthor', 'Hotel Neuthor, Neuer Graben 17, 89073 Ulm, Germany', 'HOSTEL'],
  ['Hotel Neuthor', 'Neuer Graben 17, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Neuthor unrelated', 'Hotel Neuthor, Neuer Graben 17, 89073 Ulm, Germany', 'HOTEL'],
  ['Ibis', 'Neutorstraße 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Ibis', 'Neutorstraße, 89073 Ulm, Germany', 'HOTEL'],
  ['Ibis', 'Ibis, Neutorstraße 12, 89073 Ulm, Germany', 'HOSTEL'],
  ['Ibis', 'Neutorstraße 12, 10115 Berlin, Germany', 'HOTEL'],
  ['Ibis unrelated', 'Ibis, Neutorstraße 12, 89073 Ulm, Germany', 'HOTEL'],
  ['Me and All Hotel Ulm', 'Bahnhofplatz 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Me and All Hotel Ulm', 'Bahnhofplatz, 89073 Ulm, Germany', 'HOTEL'],
  ['Me and All Hotel Ulm', 'Me and All Hotel Ulm, Bahnhofplatz 7, 89073 Ulm, Germany', 'HOSTEL'],
  ['Me and All Hotel Ulm', 'Bahnhofplatz 7, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Me and All Hotel Ulm unrelated',
    'Me and All Hotel Ulm, Bahnhofplatz 7, 89073 Ulm, Germany',
    'HOTEL',
  ],
  ['Hotel Comfor', 'Frauenstraße 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Hotel Comfor', 'Frauenstraße, 89073 Ulm, Germany', 'HOTEL'],
  ['Hotel Comfor', 'Hotel Comfor, Frauenstraße 51, 89073 Ulm, Germany', 'HOSTEL'],
  ['Hotel Comfor', 'Frauenstraße 51, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Comfor unrelated', 'Hotel Comfor, Frauenstraße 51, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Stuben', 'Adolph-Kolping-Platz 999, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Stuben', 'Adolph-Kolping-Platz, 89073 Ulm, Germany', 'HOTEL'],
  ['Ulmer Stuben', 'Ulmer Stuben, Adolph-Kolping-Platz 11, 89073 Ulm, Germany', 'HOSTEL'],
  ['Ulmer Stuben', 'Adolph-Kolping-Platz 11, 10115 Berlin, Germany', 'HOTEL'],
  ['Ulmer Stuben unrelated', 'Ulmer Stuben, Adolph-Kolping-Platz 11, 89073 Ulm, Germany', 'HOTEL'],
  ['PLAZA Premium Parkhotel Neu-Ulm', 'Silcherstraße 999, 89231 Neu-Ulm, Germany', 'HOTEL'],
  ['PLAZA Premium Parkhotel Neu-Ulm', 'Silcherstraße, 89231 Neu-Ulm, Germany', 'HOTEL'],
  [
    'PLAZA Premium Parkhotel Neu-Ulm',
    'PLAZA Premium Parkhotel Neu-Ulm, Silcherstraße 38, 89231 Neu-Ulm, Germany',
    'HOSTEL',
  ],
  ['PLAZA Premium Parkhotel Neu-Ulm', 'Silcherstraße 38, 10115 Berlin, Germany', 'HOTEL'],
  [
    'PLAZA Premium Parkhotel Neu-Ulm unrelated',
    'PLAZA Premium Parkhotel Neu-Ulm, Silcherstraße 38, 89231 Neu-Ulm, Germany',
    'HOTEL',
  ],
  ['B&B Hotel', 'Ehinger Straße 999, 89077 Ulm, Germany', 'HOTEL'],
  ['B&B Hotel', 'Ehinger Straße, 89077 Ulm, Germany', 'HOTEL'],
  ['B&B Hotel', 'B&B Hotel, Ehinger Straße 11, 89077 Ulm, Germany', 'HOSTEL'],
  ['B&B Hotel', 'Ehinger Straße 11, 10115 Berlin, Germany', 'HOTEL'],
  ['B&B Hotel unrelated', 'B&B Hotel, Ehinger Straße 11, 89077 Ulm, Germany', 'HOTEL'],
  ['Brickstone Hostel', 'Schützenstraße 999, 89231 Neu-Ulm, Germany', 'HOSTEL'],
  ['Brickstone Hostel', 'Schützenstraße, 89231 Neu-Ulm, Germany', 'HOSTEL'],
  ['Brickstone Hostel', 'Brickstone Hostel, Schützenstraße 42, 89231 Neu-Ulm, Germany', 'HOTEL'],
  ['Brickstone Hostel', 'Schützenstraße 42, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'Brickstone Hostel unrelated',
    'Brickstone Hostel, Schützenstraße 42, 89231 Neu-Ulm, Germany',
    'HOSTEL',
  ],
  ['Insel-Hotel', 'Willy-Mayer-Brücke 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Insel-Hotel', 'Willy-Mayer-Brücke, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Insel-Hotel', 'Insel-Hotel, Willy-Mayer-Brücke 1, 74072 Heilbronn, Germany', 'HOSTEL'],
  ['Insel-Hotel', 'Willy-Mayer-Brücke 1, 10115 Berlin, Germany', 'HOTEL'],
  ['Insel-Hotel unrelated', 'Insel-Hotel, Willy-Mayer-Brücke 1, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Holiday Inn Express', 'Kilianstraße 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Holiday Inn Express', 'Kilianstraße, 74072 Heilbronn, Germany', 'HOTEL'],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Kilianstraße 14, 74072 Heilbronn, Germany',
    'HOSTEL',
  ],
  ['Holiday Inn Express', 'Kilianstraße 14, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Holiday Inn Express unrelated',
    'Holiday Inn Express, Kilianstraße 14, 74072 Heilbronn, Germany',
    'HOTEL',
  ],
  ['hogh Hotel', 'Jakobgasse 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['hogh Hotel', 'Jakobgasse, 74072 Heilbronn, Germany', 'HOTEL'],
  ['hogh Hotel', 'hogh Hotel, Jakobgasse 9, 74072 Heilbronn, Germany', 'HOSTEL'],
  ['hogh Hotel', 'Jakobgasse 9, 10115 Berlin, Germany', 'HOTEL'],
  ['hogh Hotel unrelated', 'hogh Hotel, Jakobgasse 9, 74072 Heilbronn, Germany', 'HOTEL'],
  ['City Hotel', 'Allee 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['City Hotel', 'Allee, 74072 Heilbronn, Germany', 'HOTEL'],
  ['City Hotel', 'City Hotel, Allee 40, 74072 Heilbronn, Germany', 'HOSTEL'],
  ['City Hotel', 'Allee 40, 10115 Berlin, Germany', 'HOTEL'],
  ['City Hotel unrelated', 'City Hotel, Allee 40, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Ibis', 'Bahnhofstraße 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Ibis', 'Bahnhofstraße, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Ibis', 'Ibis, Bahnhofstraße 5, 74072 Heilbronn, Germany', 'HOSTEL'],
  ['Ibis', 'Bahnhofstraße 5, 10115 Berlin, Germany', 'HOTEL'],
  ['Ibis unrelated', 'Ibis, Bahnhofstraße 5, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Parkhotel Heilbronn', 'Gartenstraße 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Parkhotel Heilbronn', 'Gartenstraße, 74072 Heilbronn, Germany', 'HOTEL'],
  [
    'Parkhotel Heilbronn',
    'Parkhotel Heilbronn, Gartenstraße 1, 74072 Heilbronn, Germany',
    'HOSTEL',
  ],
  ['Parkhotel Heilbronn', 'Gartenstraße 1, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Parkhotel Heilbronn unrelated',
    'Parkhotel Heilbronn, Gartenstraße 1, 74072 Heilbronn, Germany',
    'HOTEL',
  ],
  ['Premier Inn', 'Platz am Bollwerksturm 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Premier Inn', 'Platz am Bollwerksturm, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Premier Inn', 'Premier Inn, Platz am Bollwerksturm 2, 74072 Heilbronn, Germany', 'HOSTEL'],
  ['Premier Inn', 'Platz am Bollwerksturm 2, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Premier Inn unrelated',
    'Premier Inn, Platz am Bollwerksturm 2, 74072 Heilbronn, Germany',
    'HOTEL',
  ],
  ['Hotel zur Post', 'Bismarckstraße 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Hotel zur Post', 'Bismarckstraße, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Hotel zur Post', 'Hotel zur Post, Bismarckstraße 5, 74072 Heilbronn, Germany', 'HOSTEL'],
  ['Hotel zur Post', 'Bismarckstraße 5, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel zur Post unrelated',
    'Hotel zur Post, Bismarckstraße 5, 74072 Heilbronn, Germany',
    'HOTEL',
  ],
  ['B&B Hotel Heilbronn', 'Mozartstraße 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['B&B Hotel Heilbronn', 'Mozartstraße, 74072 Heilbronn, Germany', 'HOTEL'],
  [
    'B&B Hotel Heilbronn',
    'B&B Hotel Heilbronn, Mozartstraße 24, 74072 Heilbronn, Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Heilbronn', 'Mozartstraße 24, 10115 Berlin, Germany', 'HOTEL'],
  [
    'B&B Hotel Heilbronn unrelated',
    'B&B Hotel Heilbronn, Mozartstraße 24, 74072 Heilbronn, Germany',
    'HOTEL',
  ],
  ['Hotel TraumRaum', 'Bahnhofstraße 999, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Hotel TraumRaum', 'Bahnhofstraße, 74072 Heilbronn, Germany', 'HOTEL'],
  ['Hotel TraumRaum', 'Hotel TraumRaum, Bahnhofstraße 31, 74072 Heilbronn, Germany', 'HOSTEL'],
  ['Hotel TraumRaum', 'Bahnhofstraße 31, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Hotel TraumRaum unrelated',
    'Hotel TraumRaum, Bahnhofstraße 31, 74072 Heilbronn, Germany',
    'HOTEL',
  ],
  ['Jugendherberge Heilbronn', 'Paula-Fuchs-Allee 999, 74076 Heilbronn, Germany', 'HOSTEL'],
  ['Jugendherberge Heilbronn', 'Paula-Fuchs-Allee, 74076 Heilbronn, Germany', 'HOSTEL'],
  [
    'Jugendherberge Heilbronn',
    'Jugendherberge Heilbronn, Paula-Fuchs-Allee 3, 74076 Heilbronn, Germany',
    'HOTEL',
  ],
  ['Jugendherberge Heilbronn', 'Paula-Fuchs-Allee 3, 10115 Berlin, Germany', 'HOSTEL'],
  [
    'Jugendherberge Heilbronn unrelated',
    'Jugendherberge Heilbronn, Paula-Fuchs-Allee 3, 74076 Heilbronn, Germany',
    'HOSTEL',
  ],
  ['Hotel Newton', 'Moltkestraße 999, 74076 Heilbronn, Germany', 'HOTEL'],
  ['Hotel Newton', 'Moltkestraße, 74076 Heilbronn, Germany', 'HOTEL'],
  ['Hotel Newton', 'Hotel Newton, Moltkestraße 52, 74076 Heilbronn, Germany', 'HOSTEL'],
  ['Hotel Newton', 'Moltkestraße 52, 10115 Berlin, Germany', 'HOTEL'],
  ['Hotel Newton unrelated', 'Hotel Newton, Moltkestraße 52, 74076 Heilbronn, Germany', 'HOTEL'],
  ['PLAZA INN Heilbronn', 'Kastellstraße 999, 74080 Heilbronn, Germany', 'HOTEL'],
  ['PLAZA INN Heilbronn', 'Kastellstraße, 74080 Heilbronn, Germany', 'HOTEL'],
  [
    'PLAZA INN Heilbronn',
    'PLAZA INN Heilbronn, Kastellstraße 64, 74080 Heilbronn, Germany',
    'HOSTEL',
  ],
  ['PLAZA INN Heilbronn', 'Kastellstraße 64, 10115 Berlin, Germany', 'HOTEL'],
  [
    'PLAZA INN Heilbronn unrelated',
    'PLAZA INN Heilbronn, Kastellstraße 64, 74080 Heilbronn, Germany',
    'HOTEL',
  ],
  ['Harbr Hotel & Boardinghouse', 'Im Zukunftspark 999, 74076 Heilbronn, Germany', 'HOTEL'],
  ['Harbr Hotel & Boardinghouse', 'Im Zukunftspark, 74076 Heilbronn, Germany', 'HOTEL'],
  [
    'Harbr Hotel & Boardinghouse',
    'Harbr Hotel & Boardinghouse, Im Zukunftspark 12, 74076 Heilbronn, Germany',
    'HOSTEL',
  ],
  ['Harbr Hotel & Boardinghouse', 'Im Zukunftspark 12, 10115 Berlin, Germany', 'HOTEL'],
  [
    'Harbr Hotel & Boardinghouse unrelated',
    'Harbr Hotel & Boardinghouse, Im Zukunftspark 12, 74076 Heilbronn, Germany',
    'HOTEL',
  ],
])(
  'rejects unverified Ulm, Neu-Ulm or Heilbronn identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);
it.each([
  {
    name: 'Motel One',
    formattedAddress: 'Motel One, Münsterplatz 7, 89073 Ulm, Germany',
    accommodationType: 'HOTEL',
    file: 'Motel One Hotel Ulm am Münsterplatz 093930.jpg',
    author: 'Trop86',
    license: 'CC BY-SA 4.0',
    directory: 'b/bc',
  },
  {
    name: 'Anker',
    formattedAddress: 'Anker, Rabengasse 2, 89073 Ulm, Germany',
    accommodationType: 'HOTEL',
    file: 'Ulm Rabengasse 2 2021 09 25.jpg',
    author: 'Andreas F. Borchert',
    license: 'CC BY-SA 4.0',
    directory: '5/5b',
  },
  {
    name: 'Hotel am Rathaus',
    formattedAddress: 'Hotel am Rathaus, Kronengasse 8,10, 89073 Ulm, Germany',
    accommodationType: 'HOTEL',
    file: 'Ulm Kronengasse 8 2011 09 15.jpg',
    author: 'Andreas F. Borchert',
    license: 'CC BY-SA 4.0',
    directory: 'f/fa',
  },
  {
    name: 'Ibis',
    formattedAddress: 'Ibis, Neutorstraße 12, 89073 Ulm, Germany',
    accommodationType: 'HOTEL',
    file: 'Neutorstraße 12, Ulm 075343.jpg',
    author: 'Trop86',
    license: 'CC BY-SA 4.0',
    directory: '2/22',
  },
  {
    name: 'Hotel Comfor',
    formattedAddress: 'Hotel Comfor, Frauenstraße 51, 89073 Ulm, Germany',
    accommodationType: 'HOTEL',
    file: 'Frauenstraße 51 in Ulm.jpg',
    author: 'Trop86',
    license: 'CC BY-SA 4.0',
    directory: '3/3c',
  },
  {
    name: 'B&B Hotel',
    formattedAddress: 'B&B Hotel, Ehinger Straße 11, 89077 Ulm, Germany',
    accommodationType: 'HOTEL',
    file: 'B&B Hotel Ulm.jpg',
    author: 'Roepers',
    license: 'CC BY 4.0',
    directory: 'e/e0',
  },
  {
    name: 'Insel-Hotel',
    formattedAddress: 'Insel-Hotel, Willy-Mayer-Brücke 1, 74072 Heilbronn, Germany',
    accommodationType: 'HOTEL',
    file: 'Inselhotel Heilbronn 2.jpg',
    author: 'Jeremias Spitzkraut',
    license: 'CC BY-SA 4.0',
    directory: '0/09',
  },
  {
    name: 'Parkhotel Heilbronn',
    formattedAddress: 'Parkhotel Heilbronn, Gartenstraße 1, 74072 Heilbronn, Germany',
    accommodationType: 'HOTEL',
    file: 'PARKHOTEL HEILBRONN.jpg',
    author: 'Bildtechnik Braendle',
    license: 'CC BY-SA 4.0',
    directory: '6/6e',
  },
])(
  'checks Ulm, Neu-Ulm or Heilbronn credited Commons metadata for $name',
  async ({ name, formattedAddress, accommodationType, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it.each([
  ['PLAZA Premium Parkhotel Neu-Ulm', 'Silcherstraße 38, 89073 Ulm, Germany', 'HOTEL'],
  ['Brickstone Hostel', 'Schützenstraße 42, 89073 Ulm, Germany', 'HOSTEL'],
  ['Motel One', 'Münsterplatz 7, 89231 Neu-Ulm, Germany', 'HOTEL'],
])('does not conflate Ulm and Neu-Ulm: %s (%s)', (name, formattedAddress, accommodationType) => {
  const stay = { ...hotel, name, formattedAddress, accommodationType };
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  expect(curatedStayWebsite(stay, 'DE')).toBeNull();
});

it.each([
  [
    'Hotel am Theater',
    'Hotel am Theater, Am Waisenhausplatz 12, 75172 Pforzheim, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'City Hotel garni',
    'City Hotel garni, Bahnhofstraße 8, 75172 Pforzheim, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Parkhotel Pforzheim',
    'Parkhotel Pforzheim, Deimlingstraße 32-36, 75175 Pforzheim, Germany',
    'HOTEL',
    'Pforzheim, Innenstadt Theater, Congress Center (CCP), Park-Hotel.jpg',
    'https://www.parkhotel-pforzheim.de/',
  ],
  [
    'Hotel Montana',
    'Hotel Montana, Zerrennerstraße 6, 75172 Pforzheim, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Novum Hotel Ruf',
    'Novum Hotel Ruf, Bahnhofplatz 5, 75175 Pforzheim, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Flößerstube',
    'Hotel Flößerstube, Holzgartenstraße 22, 75175 Pforzheim, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Gute Hoffnung',
    'Gute Hoffnung, Dillsteiner Straße 9-11, 75173 Pforzheim, Germany',
    'HOTEL',
    null,
    'https://www.hotel-gutehoffnung.com/en/',
  ],
  [
    'Hotel Europa',
    'Hotel Europa, Kronprinzenstraße 1, 75177 Pforzheim, Germany',
    'HOTEL',
    null,
    'https://www.hotel-europa-pforzheim.de/welcome.html',
  ],
  [
    'Ibis Styles',
    'Ibis Styles, Bleichstraße 17, 75173 Pforzheim, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/A9F7/index.en.shtml',
  ],
  [
    'Pension Morlock',
    'Pension Morlock, Rudolfstraße 11, 75177 Pforzheim, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Pension Flößerstube',
    'Pension Flößerstube, Baumgärtnerstraße 8, 75175 Pforzheim, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel-12-Apostel',
    'Hotel-12-Apostel, Karolingerstraße 40, 75177 Pforzheim, Germany',
    'HOTEL',
    null,
    null,
  ],
  ['Gasthof Linde', 'Gasthof Linde, Lindenstraße, 75175 Pforzheim, Germany', 'HOTEL', null, null],
  [
    'Hotel Hasenmayer',
    'Hotel Hasenmayer, Heinrich-Wieland-Allee 105, 75177 Pforzheim, Germany',
    'HOTEL',
    null,
    'https://www.hotel-hasenmayer.de/en/',
  ],
  [
    'Kurhotel 19hundert',
    'Kurhotel 19hundert, Hirsauer Straße 11, 75180 Pforzheim, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Jugendherberge Burg Rabeneck Pforzheim',
    'Jugendherberge Burg Rabeneck Pforzheim, Kräheneckstraße 4, 75180 Pforzheim, Germany',
    'HOSTEL',
    'Pforzheim - Belremstraße - DJH Burg Rabeneck 01 ies.jpg',
    'https://www.jugendherberge.de/jugendherbergen/pforzheim-dillweissenstein/',
  ],
  [
    'Gaststätte Sonnenberg',
    'Gaststätte Sonnenberg, Julius-Naeher-Straße 41, 75180 Pforzheim, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Friedrichshof',
    'Friedrichshof, Schienenstraße, 75181 Pforzheim, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Gasthaus Krone',
    'Gasthaus Krone, Hauptstraße, 75181 Pforzheim, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Gasthaus zum Erzkopf',
    'Gasthaus zum Erzkopf, Huchenfelder Hauptstraße 196, 75181 Pforzheim, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Mercure Hotel Pforzheim',
    'Mercure Hotel Pforzheim, Stuttgarter Straße 55, 75179 Pforzheim, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/C487/index.en.shtml',
  ],
  [
    'Goldene Rose',
    'Goldene Rose, Hauptstraße, 75181 Pforzheim, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Gasthof Lamm',
    'Gasthof Lamm, Ersinger Straße 5, 75228 Ispringen, Germany',
    'HOTEL',
    null,
    'https://lamm-ispringen.de/hotel/',
  ],
  ['Froschteichweg', 'Froschteichweg, 75180 Pforzheim, Germany', 'COTTAGE', null, null],
  [
    'Sheraton Offenbach Hotel',
    'Sheraton Offenbach Hotel, Berliner Straße 111, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://www.marriott.com/en-us/hotels/fraio-sheraton-offenbach-hotel/overview/',
  ],
  [
    'Luna',
    'Luna, Marktplatz 9, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://lunahoteloffenbach.com/',
  ],
  [
    'Hotel Graf',
    'Hotel Graf, Ziegelstraße 6, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'LOGINN',
    'LOGINN, Berliner Straße 52-50, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://achat-hotels.com/hotels/loginn-offenbach',
  ],
  [
    'Hotel Europa',
    'Hotel Europa, Speyerstraße 2, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Central',
    'Hotel Central, Hospitalstraße 1, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Berliner Straße 174, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://www.ihg.com/holidayinnexpress/hotels/de/de/offenbach/zozob/hoteldetail',
  ],
  [
    "Fly'In Hotel",
    "Fly'In Hotel, Mittelseestraße 28, 63065 Offenbach am Main, Germany",
    'HOTEL',
    null,
    null,
  ],
  [
    'Gästehaus Offenbach',
    'Gästehaus Offenbach, Ludwigstraße 79, 63067 Offenbach am Main, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Löwen',
    'Hotel Löwen, Ludwigstraße, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Ravel',
    'Hotel Ravel, Ludwigstraße 91, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://www.loewenhoteloffenbach.de/en',
  ],
  [
    'Pension Relax',
    'Pension Relax, Karlstraße 60, 63065 Offenbach am Main, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Kaiserhof',
    'Kaiserhof, Kaiserstraße 8a, 63065 Offenbach am Main, Germany',
    'HOTEL',
    'Hotel-Kaiserhof.jpg',
    null,
  ],
  [
    'Hotel Atlas',
    'Hotel Atlas, Ludwigstraße 45, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'B99 Hotel',
    'B99 Hotel, Bismarckstraße 99, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    "Winter's Hotel Offenbacher Hof",
    "Winter's Hotel Offenbacher Hof, Ludwigstraße 33-37, 63067 Offenbach am Main, Germany",
    'HOTEL',
    null,
    'https://www.hoteloffenbacherhof.de/en/',
  ],
  [
    'Hotel Garni Djaran',
    'Hotel Garni Djaran, Bismarckstraße 147, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Aariana',
    'Hotel Aariana, Bernardstraße 79, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://www.aariana-hotel.de/kontakt.html',
  ],
  [
    'Hotel Hansa',
    'Hotel Hansa, Bernardstraße 101, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://www.hotelhansa.de/en-gb/contact',
  ],
  [
    'eurotel Haus 3',
    'eurotel Haus 3, Bieberer Straße, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'eurotel Haus 2',
    'eurotel Haus 2, Querstraße, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'eurotel & boarding house',
    'eurotel & boarding house, Friedhofstraße 8, 63065 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://eurotel-offenbach.com/kontakt/',
  ],
  [
    'Rioca Hafeninsel Posto 8',
    'Rioca Hafeninsel Posto 8, Hafeninsel 29, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://www.rioca.eu/en/location/hafeninsel-posto-8/',
  ],
  [
    'Best Western Macrander Hotel',
    'Best Western Macrander Hotel, Strahlenbergerstraße 12, 63067 Offenbach am Main, Germany',
    'HOTEL',
    null,
    'https://www.bestwestern.com/en-us/book/hotel/offenbach/best-western-macrander-hotel-frankfurt-kaiserlei/95360',
  ],
])(
  'matches the reviewed Pforzheim or Offenbach am Main listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

it.each([
  [
    'Parkhotel Pforzheim',
    'Parkhotel Pforzheim, Deimlingstraße 999, 75175 Pforzheim, Germany',
    'HOTEL',
  ],
  ['Parkhotel Pforzheim', 'Parkhotel Pforzheim, Deimlingstraße, 75175 Pforzheim, Germany', 'HOTEL'],
  [
    'Parkhotel Pforzheim',
    'Parkhotel Pforzheim, Deimlingstraße 32-36, 75175 Pforzheim, Germany',
    'HOSTEL',
  ],
  [
    'Parkhotel Pforzheim',
    'Parkhotel Pforzheim, Deimlingstraße 32-36, 75175 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Parkhotel Pforzheim unrelated',
    'Parkhotel Pforzheim, Deimlingstraße 32-36, 75175 Pforzheim, Germany',
    'HOTEL',
  ],
  ['Gute Hoffnung', 'Gute Hoffnung, Dillsteiner Straße 999, 75173 Pforzheim, Germany', 'HOTEL'],
  ['Gute Hoffnung', 'Gute Hoffnung, Dillsteiner Straße, 75173 Pforzheim, Germany', 'HOTEL'],
  ['Gute Hoffnung', 'Gute Hoffnung, Dillsteiner Straße 9-11, 75173 Pforzheim, Germany', 'HOSTEL'],
  ['Gute Hoffnung', 'Gute Hoffnung, Dillsteiner Straße 9-11, 75173 Berlin, Germany', 'HOTEL'],
  [
    'Gute Hoffnung unrelated',
    'Gute Hoffnung, Dillsteiner Straße 9-11, 75173 Pforzheim, Germany',
    'HOTEL',
  ],
  ['Hotel Europa', 'Hotel Europa, Kronprinzenstraße 999, 75177 Pforzheim, Germany', 'HOTEL'],
  ['Hotel Europa', 'Hotel Europa, Kronprinzenstraße, 75177 Pforzheim, Germany', 'HOTEL'],
  ['Hotel Europa', 'Hotel Europa, Kronprinzenstraße 1, 75177 Pforzheim, Germany', 'HOSTEL'],
  ['Hotel Europa', 'Hotel Europa, Kronprinzenstraße 1, 75177 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Europa unrelated',
    'Hotel Europa, Kronprinzenstraße 1, 75177 Pforzheim, Germany',
    'HOTEL',
  ],
  ['Ibis Styles', 'Ibis Styles, Bleichstraße 999, 75173 Pforzheim, Germany', 'HOTEL'],
  ['Ibis Styles', 'Ibis Styles, Bleichstraße, 75173 Pforzheim, Germany', 'HOTEL'],
  ['Ibis Styles', 'Ibis Styles, Bleichstraße 17, 75173 Pforzheim, Germany', 'HOSTEL'],
  ['Ibis Styles', 'Ibis Styles, Bleichstraße 17, 75173 Berlin, Germany', 'HOTEL'],
  ['Ibis Styles unrelated', 'Ibis Styles, Bleichstraße 17, 75173 Pforzheim, Germany', 'HOTEL'],
  [
    'Hotel Hasenmayer',
    'Hotel Hasenmayer, Heinrich-Wieland-Allee 999, 75177 Pforzheim, Germany',
    'HOTEL',
  ],
  [
    'Hotel Hasenmayer',
    'Hotel Hasenmayer, Heinrich-Wieland-Allee, 75177 Pforzheim, Germany',
    'HOTEL',
  ],
  [
    'Hotel Hasenmayer',
    'Hotel Hasenmayer, Heinrich-Wieland-Allee 105, 75177 Pforzheim, Germany',
    'HOSTEL',
  ],
  [
    'Hotel Hasenmayer',
    'Hotel Hasenmayer, Heinrich-Wieland-Allee 105, 75177 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Hotel Hasenmayer unrelated',
    'Hotel Hasenmayer, Heinrich-Wieland-Allee 105, 75177 Pforzheim, Germany',
    'HOTEL',
  ],
  [
    'Jugendherberge Burg Rabeneck Pforzheim',
    'Jugendherberge Burg Rabeneck Pforzheim, Kräheneckstraße 999, 75180 Pforzheim, Germany',
    'HOSTEL',
  ],
  [
    'Jugendherberge Burg Rabeneck Pforzheim',
    'Jugendherberge Burg Rabeneck Pforzheim, Kräheneckstraße, 75180 Pforzheim, Germany',
    'HOSTEL',
  ],
  [
    'Jugendherberge Burg Rabeneck Pforzheim',
    'Jugendherberge Burg Rabeneck Pforzheim, Kräheneckstraße 4, 75180 Pforzheim, Germany',
    'HOTEL',
  ],
  [
    'Jugendherberge Burg Rabeneck Pforzheim',
    'Jugendherberge Burg Rabeneck Pforzheim, Kräheneckstraße 4, 75180 Berlin, Germany',
    'HOSTEL',
  ],
  [
    'Jugendherberge Burg Rabeneck Pforzheim unrelated',
    'Jugendherberge Burg Rabeneck Pforzheim, Kräheneckstraße 4, 75180 Pforzheim, Germany',
    'HOSTEL',
  ],
  [
    'Mercure Hotel Pforzheim',
    'Mercure Hotel Pforzheim, Stuttgarter Straße 999, 75179 Pforzheim, Germany',
    'HOTEL',
  ],
  [
    'Mercure Hotel Pforzheim',
    'Mercure Hotel Pforzheim, Stuttgarter Straße, 75179 Pforzheim, Germany',
    'HOTEL',
  ],
  [
    'Mercure Hotel Pforzheim',
    'Mercure Hotel Pforzheim, Stuttgarter Straße 55, 75179 Pforzheim, Germany',
    'HOSTEL',
  ],
  [
    'Mercure Hotel Pforzheim',
    'Mercure Hotel Pforzheim, Stuttgarter Straße 55, 75179 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Mercure Hotel Pforzheim unrelated',
    'Mercure Hotel Pforzheim, Stuttgarter Straße 55, 75179 Pforzheim, Germany',
    'HOTEL',
  ],
  ['Gasthof Lamm', 'Gasthof Lamm, Ersinger Straße 999, 75228 Ispringen, Germany', 'HOTEL'],
  ['Gasthof Lamm', 'Gasthof Lamm, Ersinger Straße, 75228 Ispringen, Germany', 'HOTEL'],
  ['Gasthof Lamm', 'Gasthof Lamm, Ersinger Straße 5, 75228 Ispringen, Germany', 'HOSTEL'],
  ['Gasthof Lamm', 'Gasthof Lamm, Ersinger Straße 5, 75228 Berlin, Germany', 'HOTEL'],
  ['Gasthof Lamm unrelated', 'Gasthof Lamm, Ersinger Straße 5, 75228 Ispringen, Germany', 'HOTEL'],
  [
    'Sheraton Offenbach Hotel',
    'Sheraton Offenbach Hotel, Berliner Straße 999, 63065 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Sheraton Offenbach Hotel',
    'Sheraton Offenbach Hotel, Berliner Straße, 63065 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Sheraton Offenbach Hotel',
    'Sheraton Offenbach Hotel, Berliner Straße 111, 63065 Offenbach am Main, Germany',
    'HOSTEL',
  ],
  [
    'Sheraton Offenbach Hotel',
    'Sheraton Offenbach Hotel, Berliner Straße 111, 63065 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Sheraton Offenbach Hotel unrelated',
    'Sheraton Offenbach Hotel, Berliner Straße 111, 63065 Offenbach am Main, Germany',
    'HOTEL',
  ],
  ['Luna', 'Luna, Marktplatz 999, 63065 Offenbach am Main, Germany', 'HOTEL'],
  ['Luna', 'Luna, Marktplatz, 63065 Offenbach am Main, Germany', 'HOTEL'],
  ['Luna', 'Luna, Marktplatz 9, 63065 Offenbach am Main, Germany', 'HOSTEL'],
  ['Luna', 'Luna, Marktplatz 9, 63065 Berlin, Germany', 'HOTEL'],
  ['Luna unrelated', 'Luna, Marktplatz 9, 63065 Offenbach am Main, Germany', 'HOTEL'],
  ['LOGINN', 'LOGINN, Berliner Straße 999, 63065 Offenbach am Main, Germany', 'HOTEL'],
  ['LOGINN', 'LOGINN, Berliner Straße, 63065 Offenbach am Main, Germany', 'HOTEL'],
  ['LOGINN', 'LOGINN, Berliner Straße 52-50, 63065 Offenbach am Main, Germany', 'HOSTEL'],
  ['LOGINN', 'LOGINN, Berliner Straße 52-50, 63065 Berlin, Germany', 'HOTEL'],
  ['LOGINN unrelated', 'LOGINN, Berliner Straße 52-50, 63065 Offenbach am Main, Germany', 'HOTEL'],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Berliner Straße 999, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Berliner Straße, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Berliner Straße 174, 63067 Offenbach am Main, Germany',
    'HOSTEL',
  ],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Berliner Straße 174, 63067 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Holiday Inn Express unrelated',
    'Holiday Inn Express, Berliner Straße 174, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  ['Hotel Ravel', 'Hotel Ravel, Ludwigstraße 999, 63067 Offenbach am Main, Germany', 'HOTEL'],
  ['Hotel Ravel', 'Hotel Ravel, Ludwigstraße, 63067 Offenbach am Main, Germany', 'HOTEL'],
  ['Hotel Ravel', 'Hotel Ravel, Ludwigstraße 91, 63067 Offenbach am Main, Germany', 'HOSTEL'],
  ['Hotel Ravel', 'Hotel Ravel, Ludwigstraße 91, 63067 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Ravel unrelated',
    'Hotel Ravel, Ludwigstraße 91, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  ['Kaiserhof', 'Kaiserhof, Kaiserstraße 999, 63065 Offenbach am Main, Germany', 'HOTEL'],
  ['Kaiserhof', 'Kaiserhof, Kaiserstraße, 63065 Offenbach am Main, Germany', 'HOTEL'],
  ['Kaiserhof', 'Kaiserhof, Kaiserstraße 8a, 63065 Offenbach am Main, Germany', 'HOSTEL'],
  ['Kaiserhof', 'Kaiserhof, Kaiserstraße 8a, 63065 Berlin, Germany', 'HOTEL'],
  ['Kaiserhof unrelated', 'Kaiserhof, Kaiserstraße 8a, 63065 Offenbach am Main, Germany', 'HOTEL'],
  [
    "Winter's Hotel Offenbacher Hof",
    "Winter's Hotel Offenbacher Hof, Ludwigstraße 999, 63067 Offenbach am Main, Germany",
    'HOTEL',
  ],
  [
    "Winter's Hotel Offenbacher Hof",
    "Winter's Hotel Offenbacher Hof, Ludwigstraße, 63067 Offenbach am Main, Germany",
    'HOTEL',
  ],
  [
    "Winter's Hotel Offenbacher Hof",
    "Winter's Hotel Offenbacher Hof, Ludwigstraße 33-37, 63067 Offenbach am Main, Germany",
    'HOSTEL',
  ],
  [
    "Winter's Hotel Offenbacher Hof",
    "Winter's Hotel Offenbacher Hof, Ludwigstraße 33-37, 63067 Berlin, Germany",
    'HOTEL',
  ],
  [
    "Winter's Hotel Offenbacher Hof unrelated",
    "Winter's Hotel Offenbacher Hof, Ludwigstraße 33-37, 63067 Offenbach am Main, Germany",
    'HOTEL',
  ],
  ['Hotel Aariana', 'Hotel Aariana, Bernardstraße 999, 63067 Offenbach am Main, Germany', 'HOTEL'],
  ['Hotel Aariana', 'Hotel Aariana, Bernardstraße, 63067 Offenbach am Main, Germany', 'HOTEL'],
  ['Hotel Aariana', 'Hotel Aariana, Bernardstraße 79, 63067 Offenbach am Main, Germany', 'HOSTEL'],
  ['Hotel Aariana', 'Hotel Aariana, Bernardstraße 79, 63067 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Aariana unrelated',
    'Hotel Aariana, Bernardstraße 79, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  ['Hotel Hansa', 'Hotel Hansa, Bernardstraße 999, 63067 Offenbach am Main, Germany', 'HOTEL'],
  ['Hotel Hansa', 'Hotel Hansa, Bernardstraße, 63067 Offenbach am Main, Germany', 'HOTEL'],
  ['Hotel Hansa', 'Hotel Hansa, Bernardstraße 101, 63067 Offenbach am Main, Germany', 'HOSTEL'],
  ['Hotel Hansa', 'Hotel Hansa, Bernardstraße 101, 63067 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Hansa unrelated',
    'Hotel Hansa, Bernardstraße 101, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'eurotel & boarding house',
    'eurotel & boarding house, Friedhofstraße 999, 63065 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'eurotel & boarding house',
    'eurotel & boarding house, Friedhofstraße, 63065 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'eurotel & boarding house',
    'eurotel & boarding house, Friedhofstraße 8, 63065 Offenbach am Main, Germany',
    'HOSTEL',
  ],
  [
    'eurotel & boarding house',
    'eurotel & boarding house, Friedhofstraße 8, 63065 Berlin, Germany',
    'HOTEL',
  ],
  [
    'eurotel & boarding house unrelated',
    'eurotel & boarding house, Friedhofstraße 8, 63065 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Rioca Hafeninsel Posto 8',
    'Rioca Hafeninsel Posto 8, Hafeninsel 999, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Rioca Hafeninsel Posto 8',
    'Rioca Hafeninsel Posto 8, Hafeninsel, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Rioca Hafeninsel Posto 8',
    'Rioca Hafeninsel Posto 8, Hafeninsel 29, 63067 Offenbach am Main, Germany',
    'HOSTEL',
  ],
  [
    'Rioca Hafeninsel Posto 8',
    'Rioca Hafeninsel Posto 8, Hafeninsel 29, 63067 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Rioca Hafeninsel Posto 8 unrelated',
    'Rioca Hafeninsel Posto 8, Hafeninsel 29, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Best Western Macrander Hotel',
    'Best Western Macrander Hotel, Strahlenbergerstraße 999, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Best Western Macrander Hotel',
    'Best Western Macrander Hotel, Strahlenbergerstraße, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
  [
    'Best Western Macrander Hotel',
    'Best Western Macrander Hotel, Strahlenbergerstraße 12, 63067 Offenbach am Main, Germany',
    'HOSTEL',
  ],
  [
    'Best Western Macrander Hotel',
    'Best Western Macrander Hotel, Strahlenbergerstraße 12, 63067 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Best Western Macrander Hotel unrelated',
    'Best Western Macrander Hotel, Strahlenbergerstraße 12, 63067 Offenbach am Main, Germany',
    'HOTEL',
  ],
])(
  'rejects unverified Pforzheim or Offenbach am Main identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'Parkhotel Pforzheim',
    formattedAddress: 'Parkhotel Pforzheim, Deimlingstraße 32-36, 75175 Pforzheim, Germany',
    accommodationType: 'HOTEL',
    file: 'Pforzheim, Innenstadt Theater, Congress Center (CCP), Park-Hotel.jpg',
    author: 'Rudolpho Duba',
    license: 'CC BY-SA 4.0',
    directory: 'a/a4',
  },
  {
    name: 'Jugendherberge Burg Rabeneck Pforzheim',
    formattedAddress:
      'Jugendherberge Burg Rabeneck Pforzheim, Kräheneckstraße 4, 75180 Pforzheim, Germany',
    accommodationType: 'HOSTEL',
    file: 'Pforzheim - Belremstraße - DJH Burg Rabeneck 01 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    directory: '4/4c',
  },
  {
    name: 'Kaiserhof',
    formattedAddress: 'Kaiserhof, Kaiserstraße 8a, 63065 Offenbach am Main, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel-Kaiserhof.jpg',
    author: 'ChristosV',
    license: 'CC BY-SA 3.0',
    directory: 'a/a3',
  },
])(
  'checks Pforzheim or Offenbach am Main credited Commons metadata for $name',
  async ({ name, formattedAddress, accommodationType, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: author },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it('accepts the official LOGINN street range without broadening locality or brand matching', () => {
  const stay = {
    ...hotel,
    name: 'LOGINN',
    formattedAddress: 'Berliner Straße 50-52, 63065 Offenbach am Main, Germany',
  };
  expect(curatedStayWebsite(stay, 'DE')).toBe('https://achat-hotels.com/hotels/loginn-offenbach');
  expect(
    curatedStayWebsite(
      { ...stay, formattedAddress: 'Berliner Straße 50-52, 75175 Pforzheim, Germany' },
      'DE',
    ),
  ).toBeNull();
});

it('keeps the Ispringen hotel independently scoped to its actual locality', () => {
  const stay = {
    ...hotel,
    name: 'Gasthof Lamm',
    formattedAddress: 'Ersinger Straße 5, 75175 Pforzheim, Germany',
  };
  expect(curatedStayWebsite(stay, 'DE')).toBeNull();
});

// Reviewed Reutlingen and Bremerhaven provider listings, including intentionally unmatched properties.
it.each([
  [
    'Gasthof Achalm',
    'Gasthof Achalm, Mauerstraße 20, 72764 Reutlingen, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Wachtraum',
    'Wachtraum, Oskar-Kalbfell-Platz 9, 72764 Reutlingen, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Aspire Elements',
    'Aspire Elements, Kaiserpassage 5, 72764 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://aspire-hotels.com/elements/en/homepage/',
  ],
  [
    'Dormero',
    'Dormero, Kaiserstraße 33, 72764 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://www.dormero.de/en/hotel-reutlingen/',
  ],
  [
    'Württemberger Hof',
    'Württemberger Hof, Bahnhofstraße 12, 72764 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://www.hotel-wuerttemberger-hof.de/en/contact.html',
  ],
  [
    'Germania',
    'Germania, Unter den Linden 20, 72762 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://www.germania-hotel.de/EN/Kontakt.html',
  ],
  [
    'RiKu Hotel Reutlingen',
    'RiKu Hotel Reutlingen, Burkhardt+Weber-Straße 24, 72760 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://www.riku-hotel.de/reutlingen/',
  ],
  [
    'City Hotel Fortuna',
    'City Hotel Fortuna, Am Echazufer 22, 72764 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://city-hotel-reutlingen.de/contact/?lang=en',
  ],
  [
    'Ursula Meyer',
    'Ursula Meyer, Alexanderstraße 85, 72764 Reutlingen, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  ['Kolpinghaus', 'Kolpinghaus, Liststraße 26, 72764 Reutlingen, Germany', 'HOSTEL', null, null],
  [
    'Die günstige Hotelalternative',
    'Die günstige Hotelalternative, Rappenhaldestraße 4, 72762 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://xn--gnstige-hotelalternative-vsc.de/',
  ],
  [
    'Chalet/Mobilheim',
    'Chalet/Mobilheim, Rappenhaldestraße 4, 72762 Reutlingen, Germany',
    'COTTAGE',
    null,
    null,
  ],
  [
    'Garni Kurtz',
    'Garni Kurtz, Rappenhaldestraße 11, 72762 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://www.hotelreutlingen.com/',
  ],
  [
    'Boesmann´s',
    'Boesmann´s, Bösmannstraße 12, 72762 Reutlingen, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hotel in Laisen',
    'Hotel in Laisen, In Laisen 36a, 72766 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://hotel-hil.de/',
  ],
  ['Achalm.Hotel', 'Achalm.Hotel, Achalm 3, 72766 Reutlingen, Germany', 'HOTEL', null, null],
  [
    'Alte Post',
    'Alte Post, Eisenbahnstraße 24, 72770 Reutlingen, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel Restaurant Eninger Hof',
    'Hotel Restaurant Eninger Hof, Am Kappelbach 24, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
    null,
    'https://www.eninger-hof.de/',
  ],
  [
    'Loftstyle Hotel',
    'Loftstyle Hotel, Mühleweg 7, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Klostergarten',
    'Klostergarten, Klosterstraße 30, 72793 Pfullingen, Germany',
    'HOTEL',
    null,
    'https://klostergarten-pfullingen.de/',
  ],
  [
    'Metzinger Straße 11',
    'Metzinger Straße 11, 72800 Eningen unter Achalm, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Hotel am Arbach',
    'Hotel am Arbach, Arbachtalstraße 20/1, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
    null,
    'https://www.hotel-am-arbach.de/index.php',
  ],
  ['Achalm Hof', 'Achalm Hof, B 28 6, 72766 Reutlingen, Germany', 'SHORT_TERM_RENTAL', null, null],
  [
    'Fortuna Hotel Reutlingen',
    'Fortuna Hotel Reutlingen, Carl-Zeiss-Straße 75, 72770 Reutlingen, Germany',
    'HOTEL',
    null,
    'https://hotel-reutlingen.de/contact/?lang=en',
  ],
  [
    'Hotel Adena',
    'Hotel Adena, Am Leher Tor 2, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://www.hotel-adena.de/',
  ],
  [
    'Arthotel ANA Nautic',
    'Arthotel ANA Nautic, Stresemannstraße 110, 27576 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://www.nautichotels.com/de/kontakt',
  ],
  [
    'Hotel Haverkamp',
    'Hotel Haverkamp, Prager Straße 34, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://hotel-haverkamp.de/',
  ],
  [
    'Nordstern',
    'Nordstern, Schifferstraße 53, 27568 Bremerhaven, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Ferienwohnungen an der Weser',
    'Ferienwohnungen an der Weser, Lloydstraße 51, 27568 Bremerhaven, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Ventana',
    'Ventana, Schleswiger Straße 21, 27568 Bremerhaven, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Haverkamp Suites',
    'Haverkamp Suites, Schleswiger Straße 22, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://hotel-haverkamp.de/en/uebernachten/haverkamp-suite/',
  ],
  [
    'B&B Hotel Bremerhaven',
    'B&B Hotel Bremerhaven, Barkhausenstraße 3, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://www.hotel-bb.com/en/hotel/bremerhaven',
  ],
  [
    'The Liberty',
    'The Liberty, Columbusstraße 67, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://www.liberty-bremerhaven.com/en',
  ],
  [
    'Hotel am Theaterplatz',
    'Hotel am Theaterplatz, Schleswiger Straße 3, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://www.hotel-am-theaterplatz.de/',
  ],
  [
    'Schulschiff Deutschland',
    'Schulschiff Deutschland, Lloydplatz, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Nordsee Hotel',
    'Nordsee Hotel, Theodor-Heuss-Platz 14-18, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://www.nordseehotels.com/city/en/welcome',
  ],
  [
    'Ferienwohnung "Melissa"',
    'Ferienwohnung "Melissa", Goethestraße 59, 27576 Bremerhaven, Germany',
    'COTTAGE',
    null,
    null,
  ],
  [
    'im jaich boardinghouse bremerhaven',
    'im jaich boardinghouse bremerhaven, Am Leuchtturm 1, 27568 Bremerhaven, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Hotel an der Karlstadt',
    'Hotel an der Karlstadt, An der Karlstadt 35, 27568 Bremerhaven, Germany',
    'HOTEL',
    'An der Karlstadt - Bremerhaven 01.jpg',
    'https://hotel-an-der-karlstadt-bremerhaven.de/impressum',
  ],
  [
    'im-jaich hotel bremerhaven',
    'im-jaich hotel bremerhaven, Am Neuen Hafen 19, 27568 Bremerhaven, Germany',
    'HOTEL',
    'Hotel im-jaich Bremerhaven.jpg',
    'https://www.im-jaich.de/urlaub/bremerhaven/hotel-bremerhaven/lage-und-anfahrt/',
  ],
  [
    'Atlantic Hotel Sail City',
    'Atlantic Hotel Sail City, Am Strom 1, 27568 Bremerhaven, Germany',
    'HOTEL',
    'Atlantic Hotel Sail City - Bremerhaven 01.jpg',
    'https://www.atlantic-hotels.de/hotel-sail-city-bremerhaven/',
  ],
  [
    'apartmenthouse Fährbrücke',
    'apartmenthouse Fährbrücke, Borriesstraße 4, 27570 Bremerhaven, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Premier Inn Bremerhaven',
    'Premier Inn Bremerhaven, Schleusenstraße 3, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://www.premierinn.com/de/de/hotels/deutschland/bremen/bremerhaven/bremerhaven.html',
  ],
  ['Metropol', 'Metropol, Fritz-Reuter-Straße, 27568 Bremerhaven, Germany', 'HOTEL', null, null],
  [
    'Rickmersstraße 58',
    'Rickmersstraße 58, 27568 Bremerhaven, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  ['Hanseat', 'Hanseat, Neuelandstraße 18, 27576 Bremerhaven, Germany', 'GUEST_HOUSE', null, null],
  [
    'limehome',
    'limehome, Kantstraße 4, 27568 Bremerhaven, Germany',
    'HOTEL',
    null,
    'https://www.limehome.com/suites?city=120&guests=1&property=315',
  ],
  ['Columbus', 'Columbus, Lange Straße 141-145, 27580 Bremerhaven, Germany', 'HOTEL', null, null],
])(
  'matches the reviewed Reutlingen or Bremerhaven listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

it.each([
  ['Aspire Elements', 'Aspire Elements, Kaiserpassage 999, 72764 Reutlingen, Germany', 'HOTEL'],
  ['Aspire Elements', 'Aspire Elements, Kaiserpassage, 72764 Reutlingen, Germany', 'HOTEL'],
  ['Aspire Elements', 'Aspire Elements, Kaiserpassage 5, 72764 Reutlingen, Germany', 'HOSTEL'],
  ['Aspire Elements', 'Aspire Elements, Kaiserpassage 5, 72764 Berlin, Germany', 'HOTEL'],
  [
    'Aspire Elements unrelated',
    'Aspire Elements, Kaiserpassage 5, 72764 Reutlingen, Germany',
    'HOTEL',
  ],
  ['Dormero', 'Dormero, Kaiserstraße 999, 72764 Reutlingen, Germany', 'HOTEL'],
  ['Dormero', 'Dormero, Kaiserstraße, 72764 Reutlingen, Germany', 'HOTEL'],
  ['Dormero', 'Dormero, Kaiserstraße 33, 72764 Reutlingen, Germany', 'HOSTEL'],
  ['Dormero', 'Dormero, Kaiserstraße 33, 72764 Berlin, Germany', 'HOTEL'],
  ['Dormero unrelated', 'Dormero, Kaiserstraße 33, 72764 Reutlingen, Germany', 'HOTEL'],
  ['Württemberger Hof', 'Württemberger Hof, Bahnhofstraße 999, 72764 Reutlingen, Germany', 'HOTEL'],
  ['Württemberger Hof', 'Württemberger Hof, Bahnhofstraße, 72764 Reutlingen, Germany', 'HOTEL'],
  ['Württemberger Hof', 'Württemberger Hof, Bahnhofstraße 12, 72764 Reutlingen, Germany', 'HOSTEL'],
  ['Württemberger Hof', 'Württemberger Hof, Bahnhofstraße 12, 72764 Berlin, Germany', 'HOTEL'],
  [
    'Württemberger Hof unrelated',
    'Württemberger Hof, Bahnhofstraße 12, 72764 Reutlingen, Germany',
    'HOTEL',
  ],
  ['Germania', 'Germania, Unter den Linden 999, 72762 Reutlingen, Germany', 'HOTEL'],
  ['Germania', 'Germania, Unter den Linden, 72762 Reutlingen, Germany', 'HOTEL'],
  ['Germania', 'Germania, Unter den Linden 20, 72762 Reutlingen, Germany', 'HOSTEL'],
  ['Germania', 'Germania, Unter den Linden 20, 72762 Berlin, Germany', 'HOTEL'],
  ['Germania unrelated', 'Germania, Unter den Linden 20, 72762 Reutlingen, Germany', 'HOTEL'],
  [
    'RiKu Hotel Reutlingen',
    'RiKu Hotel Reutlingen, Burkhardt+Weber-Straße 999, 72760 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'RiKu Hotel Reutlingen',
    'RiKu Hotel Reutlingen, Burkhardt+Weber-Straße, 72760 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'RiKu Hotel Reutlingen',
    'RiKu Hotel Reutlingen, Burkhardt+Weber-Straße 24, 72760 Reutlingen, Germany',
    'HOSTEL',
  ],
  [
    'RiKu Hotel Reutlingen',
    'RiKu Hotel Berlin, Burkhardt+Weber-Straße 24, 72760 Berlin, Germany',
    'HOTEL',
  ],
  [
    'RiKu Hotel Reutlingen unrelated',
    'RiKu Hotel Reutlingen, Burkhardt+Weber-Straße 24, 72760 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'City Hotel Fortuna',
    'City Hotel Fortuna, Am Echazufer 999, 72764 Reutlingen, Germany',
    'HOTEL',
  ],
  ['City Hotel Fortuna', 'City Hotel Fortuna, Am Echazufer, 72764 Reutlingen, Germany', 'HOTEL'],
  [
    'City Hotel Fortuna',
    'City Hotel Fortuna, Am Echazufer 22, 72764 Reutlingen, Germany',
    'HOSTEL',
  ],
  ['City Hotel Fortuna', 'City Hotel Fortuna, Am Echazufer 22, 72764 Berlin, Germany', 'HOTEL'],
  [
    'City Hotel Fortuna unrelated',
    'City Hotel Fortuna, Am Echazufer 22, 72764 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'Die günstige Hotelalternative',
    'Die günstige Hotelalternative, Rappenhaldestraße 999, 72762 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'Die günstige Hotelalternative',
    'Die günstige Hotelalternative, Rappenhaldestraße, 72762 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'Die günstige Hotelalternative',
    'Die günstige Hotelalternative, Rappenhaldestraße 4, 72762 Reutlingen, Germany',
    'HOSTEL',
  ],
  [
    'Die günstige Hotelalternative',
    'Die günstige Hotelalternative, Rappenhaldestraße 4, 72762 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Die günstige Hotelalternative unrelated',
    'Die günstige Hotelalternative, Rappenhaldestraße 4, 72762 Reutlingen, Germany',
    'HOTEL',
  ],
  ['Garni Kurtz', 'Garni Kurtz, Rappenhaldestraße 999, 72762 Reutlingen, Germany', 'HOTEL'],
  ['Garni Kurtz', 'Garni Kurtz, Rappenhaldestraße, 72762 Reutlingen, Germany', 'HOTEL'],
  ['Garni Kurtz', 'Garni Kurtz, Rappenhaldestraße 11, 72762 Reutlingen, Germany', 'HOSTEL'],
  ['Garni Kurtz', 'Garni Kurtz, Rappenhaldestraße 11, 72762 Berlin, Germany', 'HOTEL'],
  [
    'Garni Kurtz unrelated',
    'Garni Kurtz, Rappenhaldestraße 11, 72762 Reutlingen, Germany',
    'HOTEL',
  ],
  ['Hotel in Laisen', 'Hotel in Laisen, In Laisen 999, 72766 Reutlingen, Germany', 'HOTEL'],
  ['Hotel in Laisen', 'Hotel in Laisen, In Laisen, 72766 Reutlingen, Germany', 'HOTEL'],
  ['Hotel in Laisen', 'Hotel in Laisen, In Laisen 36a, 72766 Reutlingen, Germany', 'HOSTEL'],
  ['Hotel in Laisen', 'Hotel in Laisen, In Laisen 36a, 72766 Berlin, Germany', 'HOTEL'],
  [
    'Hotel in Laisen unrelated',
    'Hotel in Laisen, In Laisen 36a, 72766 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'Hotel Restaurant Eninger Hof',
    'Hotel Restaurant Eninger Hof, Am Kappelbach 999, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
  ],
  [
    'Hotel Restaurant Eninger Hof',
    'Hotel Restaurant Eninger Hof, Am Kappelbach, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
  ],
  [
    'Hotel Restaurant Eninger Hof',
    'Hotel Restaurant Eninger Hof, Am Kappelbach 24, 72800 Eningen unter Achalm, Germany',
    'HOSTEL',
  ],
  [
    'Hotel Restaurant Eninger Hof',
    'Hotel Restaurant Eninger Hof, Am Kappelbach 24, 72800 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Hotel Restaurant Eninger Hof unrelated',
    'Hotel Restaurant Eninger Hof, Am Kappelbach 24, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
  ],
  ['Klostergarten', 'Klostergarten, Klosterstraße 999, 72793 Pfullingen, Germany', 'HOTEL'],
  ['Klostergarten', 'Klostergarten, Klosterstraße, 72793 Pfullingen, Germany', 'HOTEL'],
  ['Klostergarten', 'Klostergarten, Klosterstraße 30, 72793 Pfullingen, Germany', 'HOSTEL'],
  ['Klostergarten', 'Klostergarten, Klosterstraße 30, 72793 Berlin, Germany', 'HOTEL'],
  [
    'Klostergarten unrelated',
    'Klostergarten, Klosterstraße 30, 72793 Pfullingen, Germany',
    'HOTEL',
  ],
  [
    'Hotel am Arbach',
    'Hotel am Arbach, Arbachtalstraße 999, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
  ],
  [
    'Hotel am Arbach',
    'Hotel am Arbach, Arbachtalstraße, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
  ],
  [
    'Hotel am Arbach',
    'Hotel am Arbach, Arbachtalstraße 20/1, 72800 Eningen unter Achalm, Germany',
    'HOSTEL',
  ],
  ['Hotel am Arbach', 'Hotel am Arbach, Arbachtalstraße 20/1, 72800 Berlin, Germany', 'HOTEL'],
  [
    'Hotel am Arbach unrelated',
    'Hotel am Arbach, Arbachtalstraße 20/1, 72800 Eningen unter Achalm, Germany',
    'HOTEL',
  ],
  [
    'Fortuna Hotel Reutlingen',
    'Fortuna Hotel Reutlingen, Carl-Zeiss-Straße 999, 72770 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'Fortuna Hotel Reutlingen',
    'Fortuna Hotel Reutlingen, Carl-Zeiss-Straße, 72770 Reutlingen, Germany',
    'HOTEL',
  ],
  [
    'Fortuna Hotel Reutlingen',
    'Fortuna Hotel Reutlingen, Carl-Zeiss-Straße 75, 72770 Reutlingen, Germany',
    'HOSTEL',
  ],
  [
    'Fortuna Hotel Reutlingen',
    'Fortuna Hotel Berlin, Carl-Zeiss-Straße 75, 72770 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Fortuna Hotel Reutlingen unrelated',
    'Fortuna Hotel Reutlingen, Carl-Zeiss-Straße 75, 72770 Reutlingen, Germany',
    'HOTEL',
  ],
  ['Hotel Adena', 'Hotel Adena, Am Leher Tor 999, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['Hotel Adena', 'Hotel Adena, Am Leher Tor, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['Hotel Adena', 'Hotel Adena, Am Leher Tor 2, 27568 Bremerhaven, Germany', 'HOSTEL'],
  ['Hotel Adena', 'Hotel Adena, Am Leher Tor 2, 27568 Berlin, Germany', 'HOTEL'],
  ['Hotel Adena unrelated', 'Hotel Adena, Am Leher Tor 2, 27568 Bremerhaven, Germany', 'HOTEL'],
  [
    'Arthotel ANA Nautic',
    'Arthotel ANA Nautic, Stresemannstraße 999, 27576 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Arthotel ANA Nautic',
    'Arthotel ANA Nautic, Stresemannstraße, 27576 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Arthotel ANA Nautic',
    'Arthotel ANA Nautic, Stresemannstraße 110, 27576 Bremerhaven, Germany',
    'HOSTEL',
  ],
  [
    'Arthotel ANA Nautic',
    'Arthotel ANA Nautic, Stresemannstraße 110, 27576 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Arthotel ANA Nautic unrelated',
    'Arthotel ANA Nautic, Stresemannstraße 110, 27576 Bremerhaven, Germany',
    'HOTEL',
  ],
  ['Hotel Haverkamp', 'Hotel Haverkamp, Prager Straße 999, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['Hotel Haverkamp', 'Hotel Haverkamp, Prager Straße, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['Hotel Haverkamp', 'Hotel Haverkamp, Prager Straße 34, 27568 Bremerhaven, Germany', 'HOSTEL'],
  ['Hotel Haverkamp', 'Hotel Haverkamp, Prager Straße 34, 27568 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Haverkamp unrelated',
    'Hotel Haverkamp, Prager Straße 34, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Haverkamp Suites',
    'Haverkamp Suites, Schleswiger Straße 999, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  ['Haverkamp Suites', 'Haverkamp Suites, Schleswiger Straße, 27568 Bremerhaven, Germany', 'HOTEL'],
  [
    'Haverkamp Suites',
    'Haverkamp Suites, Schleswiger Straße 22, 27568 Bremerhaven, Germany',
    'HOSTEL',
  ],
  ['Haverkamp Suites', 'Haverkamp Suites, Schleswiger Straße 22, 27568 Berlin, Germany', 'HOTEL'],
  [
    'Haverkamp Suites unrelated',
    'Haverkamp Suites, Schleswiger Straße 22, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'B&B Hotel Bremerhaven',
    'B&B Hotel Bremerhaven, Barkhausenstraße 999, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'B&B Hotel Bremerhaven',
    'B&B Hotel Bremerhaven, Barkhausenstraße, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'B&B Hotel Bremerhaven',
    'B&B Hotel Bremerhaven, Barkhausenstraße 3, 27568 Bremerhaven, Germany',
    'HOSTEL',
  ],
  ['B&B Hotel Bremerhaven', 'B&B Hotel Berlin, Barkhausenstraße 3, 27568 Berlin, Germany', 'HOTEL'],
  [
    'B&B Hotel Bremerhaven unrelated',
    'B&B Hotel Bremerhaven, Barkhausenstraße 3, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  ['The Liberty', 'The Liberty, Columbusstraße 999, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['The Liberty', 'The Liberty, Columbusstraße, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['The Liberty', 'The Liberty, Columbusstraße 67, 27568 Bremerhaven, Germany', 'HOSTEL'],
  ['The Liberty', 'The Liberty, Columbusstraße 67, 27568 Berlin, Germany', 'HOTEL'],
  ['The Liberty unrelated', 'The Liberty, Columbusstraße 67, 27568 Bremerhaven, Germany', 'HOTEL'],
  [
    'Hotel am Theaterplatz',
    'Hotel am Theaterplatz, Schleswiger Straße 999, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Hotel am Theaterplatz',
    'Hotel am Theaterplatz, Schleswiger Straße, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Hotel am Theaterplatz',
    'Hotel am Theaterplatz, Schleswiger Straße 3, 27568 Bremerhaven, Germany',
    'HOSTEL',
  ],
  [
    'Hotel am Theaterplatz',
    'Hotel am Theaterplatz, Schleswiger Straße 3, 27568 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Hotel am Theaterplatz unrelated',
    'Hotel am Theaterplatz, Schleswiger Straße 3, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  ['Nordsee Hotel', 'Nordsee Hotel, Theodor-Heuss-Platz 999, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['Nordsee Hotel', 'Nordsee Hotel, Theodor-Heuss-Platz, 27568 Bremerhaven, Germany', 'HOTEL'],
  [
    'Nordsee Hotel',
    'Nordsee Hotel, Theodor-Heuss-Platz 14-18, 27568 Bremerhaven, Germany',
    'HOSTEL',
  ],
  ['Nordsee Hotel', 'Nordsee Hotel, Theodor-Heuss-Platz 14-18, 27568 Berlin, Germany', 'HOTEL'],
  [
    'Nordsee Hotel unrelated',
    'Nordsee Hotel, Theodor-Heuss-Platz 14-18, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Hotel an der Karlstadt',
    'Hotel an der Karlstadt, An der Karlstadt 999, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Hotel an der Karlstadt',
    'Hotel an der Karlstadt, An der Karlstadt, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Hotel an der Karlstadt',
    'Hotel an der Karlstadt, An der Karlstadt 35, 27568 Bremerhaven, Germany',
    'HOSTEL',
  ],
  [
    'Hotel an der Karlstadt',
    'Hotel an der Karlstadt, An der Karlstadt 35, 27568 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Hotel an der Karlstadt unrelated',
    'Hotel an der Karlstadt, An der Karlstadt 35, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'im-jaich hotel bremerhaven',
    'im-jaich hotel bremerhaven, Am Neuen Hafen 999, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'im-jaich hotel bremerhaven',
    'im-jaich hotel bremerhaven, Am Neuen Hafen, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'im-jaich hotel bremerhaven',
    'im-jaich hotel bremerhaven, Am Neuen Hafen 19, 27568 Bremerhaven, Germany',
    'HOSTEL',
  ],
  [
    'im-jaich hotel bremerhaven',
    'im-jaich hotel bremerhaven, Am Neuen Hafen 19, 27568 Berlin, Germany',
    'HOTEL',
  ],
  [
    'im-jaich hotel bremerhaven unrelated',
    'im-jaich hotel bremerhaven, Am Neuen Hafen 19, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Atlantic Hotel Sail City',
    'Atlantic Hotel Sail City, Am Strom 999, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Atlantic Hotel Sail City',
    'Atlantic Hotel Sail City, Am Strom, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Atlantic Hotel Sail City',
    'Atlantic Hotel Sail City, Am Strom 1, 27568 Bremerhaven, Germany',
    'HOSTEL',
  ],
  [
    'Atlantic Hotel Sail City',
    'Atlantic Hotel Sail City, Am Strom 1, 27568 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Atlantic Hotel Sail City unrelated',
    'Atlantic Hotel Sail City, Am Strom 1, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Premier Inn Bremerhaven',
    'Premier Inn Bremerhaven, Schleusenstraße 999, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Premier Inn Bremerhaven',
    'Premier Inn Bremerhaven, Schleusenstraße, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  [
    'Premier Inn Bremerhaven',
    'Premier Inn Bremerhaven, Schleusenstraße 3, 27568 Bremerhaven, Germany',
    'HOSTEL',
  ],
  [
    'Premier Inn Bremerhaven',
    'Premier Inn Berlin, Schleusenstraße 3, 27568 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Premier Inn Bremerhaven unrelated',
    'Premier Inn Bremerhaven, Schleusenstraße 3, 27568 Bremerhaven, Germany',
    'HOTEL',
  ],
  ['limehome', 'limehome, Kantstraße 999, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['limehome', 'limehome, Kantstraße, 27568 Bremerhaven, Germany', 'HOTEL'],
  ['limehome', 'limehome, Kantstraße 4, 27568 Bremerhaven, Germany', 'HOSTEL'],
  ['limehome', 'limehome, Kantstraße 4, 27568 Berlin, Germany', 'HOTEL'],
  ['limehome unrelated', 'limehome, Kantstraße 4, 27568 Bremerhaven, Germany', 'HOTEL'],
])(
  'rejects unverified Reutlingen or Bremerhaven identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'Hotel an der Karlstadt',
    formattedAddress: 'Hotel an der Karlstadt, An der Karlstadt 35, 27568 Bremerhaven, Germany',
    accommodationType: 'HOTEL',
    file: 'An der Karlstadt - Bremerhaven 01.jpg',
    author: 'H. Zell',
    license: 'CC BY-SA 3.0',
    directory: '4/43',
  },
  {
    name: 'im-jaich hotel bremerhaven',
    formattedAddress: 'im-jaich hotel bremerhaven, Am Neuen Hafen 19, 27568 Bremerhaven, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel im-jaich Bremerhaven.jpg',
    author: 'Oliver Pitzke',
    license: 'CC BY-SA 4.0',
    directory: '8/87',
  },
  {
    name: 'Atlantic Hotel Sail City',
    formattedAddress: 'Atlantic Hotel Sail City, Am Strom 1, 27568 Bremerhaven, Germany',
    accommodationType: 'HOTEL',
    file: 'Atlantic Hotel Sail City - Bremerhaven 01.jpg',
    author: 'H. Zell',
    license: 'CC BY-SA 3.0',
    directory: '3/3d',
  },
])(
  'checks Bremerhaven credited Commons metadata for $name',
  async ({ name, formattedAddress, accommodationType, file, author, license, directory }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const licensePath = license.replace('CC ', '').toLowerCase().replace(' ', '/');
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: `<a>${author}</a>` },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

// Reviewed Duisburg and Wuppertal provider listings, including intentionally unmatched properties.
it.each([
  [
    'Hotel Campanile Duisburg City',
    'Hotel Campanile Duisburg City, Unterstraße 24, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://duisburg-city.campanile.com/de-de/',
  ],
  [
    'Hotel Mirage',
    'Hotel Mirage, Ulrichstraße 28, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.mirage-duisburg.de/',
  ],
  ['Twins Hotel', 'Twins Hotel, Musfeldstraße, 47051 Duisburg, Germany', 'HOTEL', null, null],
  [
    'Regent',
    'Regent, Dellplatz 1-3, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://carltonhotel.de/',
  ],
  [
    'Plaza',
    'Plaza, Düsseldorfer Straße 54, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-plaza.de/contact/',
  ],
  [
    'Niteroom',
    'Niteroom, Grünstraße 55, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://cms.niteroom-duisburg.de/hotels/niteroom-boutiquehotel/kontakt',
  ],
  [
    'Wyndham Duisburger Hof Hotel',
    'Wyndham Duisburger Hof Hotel, Opernplatz 2, 47051 Duisburg, Germany',
    'HOTEL',
    'Duisburger Hof 2011.jpg',
    null,
  ],
  [
    'Hotel Zum Loewen',
    'Hotel Zum Loewen, Kremerstraße 21, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.hotel-zumloewen.de/kontakt',
  ],
  [
    'Hotel am Kantpark',
    'Hotel am Kantpark, Gallenkampstraße 6-8, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.andefu-hotel.com/contact',
  ],
  [
    'Hotel Goldener Hahn',
    'Hotel Goldener Hahn, Hohe Straße 26a, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://hotelgoldenerhahn.de/',
  ],
  [
    'Mercure',
    'Mercure, Landfermannstraße 20, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.mercure-duisburg-city.de/en/location/',
  ],
  [
    'Ferrotel Duisburg',
    'Ferrotel Duisburg, Düsseldorfer Straße 124, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.sorat-hotels.com/en/hotel/ferrotel-duisburg/service.html',
  ],
  [
    'Hotel Conti',
    'Hotel Conti, Düsseldorfer Straße 132, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Hotel Conti',
    'Hotel Conti, Düsseldorfer Straße 131-137, 47051 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.sorat-hotels.com/en/hotel/conti-duisburg/service.html',
  ],
  [
    'IntercityHotel Duisburg',
    'IntercityHotel Duisburg, Mercatorstraße 57, 47051 Duisburg, Germany',
    'HOTEL',
    'IntercityHotel Duisburg, Juni 2022.jpg',
    'https://hrewards.com/en/intercityhotel-duisburg',
  ],
  ['B&B Hotels', 'B&B Hotels, Portsmouthplatz, 47051 Duisburg, Germany', 'HOTEL', null, null],
  [
    'B&B Hotel Duisburg',
    'B&B Hotel Duisburg, Zum Portsmouthplatz 20, 47051 Duisburg, Germany',
    'HOTEL',
    'B&B-Hotel in Duisburg.jpg',
    'https://www.hotel-bb.com/en/hotel/duisburg-hbf-sued',
  ],
  [
    'SECRET HIDEAWAYS',
    'SECRET HIDEAWAYS, Brückenplatz 16, 47053 Duisburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'SECRET HIDEAWAYS',
    'SECRET HIDEAWAYS, Brückenplatz 18, 47053 Duisburg, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Ibis Budget',
    'Ibis Budget, Kardinal-Galen-Straße 108, 47058 Duisburg, Germany',
    'HOTEL',
    null,
    'https://all.accor.com/hotel/2702/index.en.shtml',
  ],
  [
    'Central Hotel Duisburg',
    'Central Hotel Duisburg, Klöcknerstraße 10 - 12, 47057 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.central-hotel-duisburg.de/impressum/',
  ],
  ['Friederichs', 'Friederichs, Neudorfer Straße, 47057 Duisburg, Germany', 'HOTEL', null, null],
  [
    'Akazienhof',
    'Akazienhof, Düsseldorfer Straße 270, 47053 Duisburg, Germany',
    'HOTEL',
    null,
    'https://www.restaurant-akazienhof.de/hotel/',
  ],
  [
    'Rheinischer Hof',
    'Rheinischer Hof, Mülheimer Straße 119;119a, 47058 Duisburg, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'also-Hotel an der Hardt',
    'also-Hotel an der Hardt, Gronaustraße 31, 42285 Wuppertal, Germany',
    'HOTEL',
    null,
    'https://also-hotel.de/',
  ],
  [
    'Residenz Hotel Wuppertal',
    'Residenz Hotel Wuppertal, Wittensteinstraße 223, 42283 Wuppertal, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'Internationales Ev. Tagungszentrum Wuppertal GmbH "Auf dem heiligen Berg"',
    'Internationales Ev. Tagungszentrum Wuppertal GmbH "Auf dem heiligen Berg", Missionsstraße 9, 42285 Wuppertal, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'Pension Hoffmann',
    'Pension Hoffmann, Wittensteinstraße 30, 42285 Wuppertal, Germany',
    'GUEST_HOUSE',
    null,
    null,
  ],
  [
    'B&B Hotel',
    'B&B Hotel, Am Wunderbau 11, 42103 Wuppertal, Germany',
    'HOTEL',
    'GER Wuppertal Hofkamp 05.jpg',
    'https://www.hotel-bb.com/en/hotel/wuppertal-city-sued',
  ],
  [
    'Haven Hotels',
    'Haven Hotels, Fischertal 21, 42287 Wuppertal, Germany',
    'HOTEL',
    'Wuppertal - Fischertal 01 ies.jpg',
    'https://www.haven-hotels.de/portfolio-collections/unsere-standorte/wuppertal-barmen',
  ],
  [
    'DJH Jugendherberge Wuppertal',
    'DJH Jugendherberge Wuppertal, Obere Lichtenplatzer Straße 70, 42287 Wuppertal, Germany',
    'HOSTEL',
    'Wuppertal - Jugendherberge 02 ies.jpg',
    'https://www.jugendherberge.de/jugendherbergen/wuppertal/',
  ],
  [
    'Hotel zur Krone',
    'Hotel zur Krone, Gemarker Ufer 19, 42275 Wuppertal, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'B&B Wuppertal City',
    'B&B Wuppertal City, Hofaue 4, 42103 Wuppertal, Germany',
    'HOTEL',
    '23042012 Ibis Hotel Wuppertal.JPG',
    'https://www.hotel-bb.com/en/hotel/wuppertal-city',
  ],
  [
    'Fachwerk Hotel',
    'Fachwerk Hotel, Mühlenweg 39, 42275 Wuppertal, Germany',
    'HOTEL',
    'Wuppertal Mühlenweg 2014 010.JPG',
    'https://www.fachwerk-hotel-wuppertal.de/',
  ],
  [
    'Imperial',
    'Imperial, Heckinghauser Straße 10, 42289 Wuppertal, Germany',
    'HOTEL',
    null,
    'https://www.hotel-imperial-wuppertal.de/',
  ],
  [
    'Spark by Hilton Wuppertal City Centre',
    'Spark by Hilton Wuppertal City Centre, Döppersberg 50, 42103 Wuppertal, Germany',
    'HOTEL',
    'Wuppertal Döppersberg 2018 044.jpg',
    'https://www.hilton.com/en/hotels/duswppe-spark-wuppertal-city-centre/hotel-location/',
  ],
  ['Rubin', 'Rubin, Paradestraße 59, 42107 Wuppertal, Germany', 'HOTEL', null, null],
  [
    'Postboutique Hotel Wuppertal',
    'Postboutique Hotel Wuppertal, Platz am Kolk 3, 42103 Wuppertal, Germany',
    'HOTEL',
    'Wuppertal, Platz am Kolk 1 + 3, Bild 2.jpg',
    'https://postboutiquehotel-wuppertal.de/en/home/',
  ],
  [
    'Central-Hotel',
    'Central-Hotel, Poststraße 4, 42103 Wuppertal, Germany',
    'HOTEL',
    'Wuppertal, Poststr. 4, schräg von rechts.jpg',
    'https://central-wuppertal.de/',
  ],
  [
    'Hotel Astor',
    'Hotel Astor, Schloßbleiche 4, 42103 Wuppertal, Germany',
    'HOTEL',
    null,
    'https://www.hotelastor-wuppertal.de/kontakt',
  ],
  [
    'Holiday Inn Express',
    'Holiday Inn Express, Wall 39, 42103 Wuppertal, Germany',
    'HOTEL',
    'Wuppertal Wall 2019 002.jpg',
    'https://www.ihg.com/holidayinnexpress/hotels/gb/en/wuppertal/uwphb/hoteldetail/directions',
  ],
  [
    'Arcade',
    'Arcade, Mäuerchen 4, 42103 Wuppertal, Germany',
    'HOTEL',
    'GER Wuppertal Mäuerchen 01.jpg',
    'https://www.arcade-hotel.de/impressum',
  ],
  [
    'Appartements am Kleeblatt',
    'Appartements am Kleeblatt, Kleeblatt 2a, 42119 Wuppertal, Germany',
    'SHORT_TERM_RENTAL',
    null,
    null,
  ],
  [
    'Premier Inn',
    'Premier Inn, Neumarktstraße 48, 42103 Wuppertal, Germany',
    'HOTEL',
    'GER Wuppertal, Neumarktstraße 002.jpg',
    'https://www.premierinn.com/de/de/hotels/deutschland/nordrhein-westfalen/wuppertal/wuppertal-city-centre.html',
  ],
  [
    'Vienna House Easy Wuppertal',
    'Vienna House Easy Wuppertal, Auf dem Johannisberg 1, 42103 Wuppertal, Germany',
    'HOTEL',
    'Wuppertal Auf dem Johannisberg 2018 004.jpg',
    'https://www.wyndhamhotels.com/vienna-house/wuppertal-germany/vienna-house-easy-wuppertal',
  ],
  ['Park Villa', 'Park Villa, Erich-Hoepner-Ring, 42369 Wuppertal, Germany', 'HOTEL', null, null],
  [
    'Hotel Hanseatic',
    'Hotel Hanseatic, Friedrich-Ebert-Straße 116a, 42117 Wuppertal, Germany',
    'HOTEL',
    null,
    null,
  ],
  [
    'home2be-apartments',
    'home2be-apartments, Rauental 26, 42289 Wuppertal, Germany',
    'HOTEL',
    null,
    'https://home2be-apartments.de/',
  ],
])(
  'matches the reviewed Duisburg or Wuppertal listing %s at %s (%s)',
  (name, formattedAddress, accommodationType, expectedFile, expectedWebsite) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(expectedFile);
    expect(curatedStayWebsite(stay, 'DE')).toBe(expectedWebsite);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

it.each([
  [
    'Hotel Campanile Duisburg City',
    'Hotel Campanile Duisburg City, Unterstraße 999, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'Hotel Campanile Duisburg City',
    'Hotel Campanile Duisburg City, Unterstraße, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'Hotel Campanile Duisburg City',
    'Hotel Campanile Duisburg City, Unterstraße 24, 47051 Duisburg, Germany',
    'HOSTEL',
  ],
  [
    'Hotel Campanile Duisburg City',
    'Hotel Campanile Berlin City, Unterstraße 24, 47051 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Hotel Campanile Duisburg City unrelated',
    'Hotel Campanile Duisburg City, Unterstraße 24, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  ['Hotel Mirage', 'Hotel Mirage, Ulrichstraße 999, 47051 Duisburg, Germany', 'HOTEL'],
  ['Hotel Mirage', 'Hotel Mirage, Ulrichstraße, 47051 Duisburg, Germany', 'HOTEL'],
  ['Hotel Mirage', 'Hotel Mirage, Ulrichstraße 28, 47051 Duisburg, Germany', 'HOSTEL'],
  ['Hotel Mirage', 'Hotel Mirage, Ulrichstraße 28, 47051 Berlin, Germany', 'HOTEL'],
  ['Hotel Mirage unrelated', 'Hotel Mirage, Ulrichstraße 28, 47051 Duisburg, Germany', 'HOTEL'],
  ['Regent', 'Regent, Dellplatz 999, 47051 Duisburg, Germany', 'HOTEL'],
  ['Regent', 'Regent, Dellplatz, 47051 Duisburg, Germany', 'HOTEL'],
  ['Regent', 'Regent, Dellplatz 1-3, 47051 Duisburg, Germany', 'HOSTEL'],
  ['Regent', 'Regent, Dellplatz 1-3, 47051 Berlin, Germany', 'HOTEL'],
  ['Regent unrelated', 'Regent, Dellplatz 1-3, 47051 Duisburg, Germany', 'HOTEL'],
  ['Plaza', 'Plaza, Düsseldorfer Straße 999, 47051 Duisburg, Germany', 'HOTEL'],
  ['Plaza', 'Plaza, Düsseldorfer Straße, 47051 Duisburg, Germany', 'HOTEL'],
  ['Plaza', 'Plaza, Düsseldorfer Straße 54, 47051 Duisburg, Germany', 'HOSTEL'],
  ['Plaza', 'Plaza, Düsseldorfer Straße 54, 47051 Berlin, Germany', 'HOTEL'],
  ['Plaza unrelated', 'Plaza, Düsseldorfer Straße 54, 47051 Duisburg, Germany', 'HOTEL'],
  ['Niteroom', 'Niteroom, Grünstraße 999, 47051 Duisburg, Germany', 'HOTEL'],
  ['Niteroom', 'Niteroom, Grünstraße, 47051 Duisburg, Germany', 'HOTEL'],
  ['Niteroom', 'Niteroom, Grünstraße 55, 47051 Duisburg, Germany', 'HOSTEL'],
  ['Niteroom', 'Niteroom, Grünstraße 55, 47051 Berlin, Germany', 'HOTEL'],
  ['Niteroom unrelated', 'Niteroom, Grünstraße 55, 47051 Duisburg, Germany', 'HOTEL'],
  [
    'Wyndham Duisburger Hof Hotel',
    'Wyndham Duisburger Hof Hotel, Opernplatz 999, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'Wyndham Duisburger Hof Hotel',
    'Wyndham Duisburger Hof Hotel, Opernplatz, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'Wyndham Duisburger Hof Hotel',
    'Wyndham Duisburger Hof Hotel, Opernplatz 2, 47051 Duisburg, Germany',
    'HOSTEL',
  ],
  [
    'Wyndham Duisburger Hof Hotel',
    'Wyndham Berliner Hof Hotel, Opernplatz 2, 47051 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Wyndham Duisburger Hof Hotel unrelated',
    'Wyndham Duisburger Hof Hotel, Opernplatz 2, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  ['Hotel Zum Loewen', 'Hotel Zum Loewen, Kremerstraße 999, 47051 Duisburg, Germany', 'HOTEL'],
  ['Hotel Zum Loewen', 'Hotel Zum Loewen, Kremerstraße, 47051 Duisburg, Germany', 'HOTEL'],
  ['Hotel Zum Loewen', 'Hotel Zum Loewen, Kremerstraße 21, 47051 Duisburg, Germany', 'HOSTEL'],
  ['Hotel Zum Loewen', 'Hotel Zum Loewen, Kremerstraße 21, 47051 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Zum Loewen unrelated',
    'Hotel Zum Loewen, Kremerstraße 21, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'Hotel am Kantpark',
    'Hotel am Kantpark, Gallenkampstraße 999, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  ['Hotel am Kantpark', 'Hotel am Kantpark, Gallenkampstraße, 47051 Duisburg, Germany', 'HOTEL'],
  [
    'Hotel am Kantpark',
    'Hotel am Kantpark, Gallenkampstraße 6-8, 47051 Duisburg, Germany',
    'HOSTEL',
  ],
  ['Hotel am Kantpark', 'Hotel am Kantpark, Gallenkampstraße 6-8, 47051 Berlin, Germany', 'HOTEL'],
  [
    'Hotel am Kantpark unrelated',
    'Hotel am Kantpark, Gallenkampstraße 6-8, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  ['Hotel Goldener Hahn', 'Hotel Goldener Hahn, Hohe Straße 999, 47051 Duisburg, Germany', 'HOTEL'],
  ['Hotel Goldener Hahn', 'Hotel Goldener Hahn, Hohe Straße, 47051 Duisburg, Germany', 'HOTEL'],
  [
    'Hotel Goldener Hahn',
    'Hotel Goldener Hahn, Hohe Straße 26a, 47051 Duisburg, Germany',
    'HOSTEL',
  ],
  ['Hotel Goldener Hahn', 'Hotel Goldener Hahn, Hohe Straße 26a, 47051 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Goldener Hahn unrelated',
    'Hotel Goldener Hahn, Hohe Straße 26a, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  ['Mercure', 'Mercure, Landfermannstraße 999, 47051 Duisburg, Germany', 'HOTEL'],
  ['Mercure', 'Mercure, Landfermannstraße, 47051 Duisburg, Germany', 'HOTEL'],
  ['Mercure', 'Mercure, Landfermannstraße 20, 47051 Duisburg, Germany', 'HOSTEL'],
  ['Mercure', 'Mercure, Landfermannstraße 20, 47051 Berlin, Germany', 'HOTEL'],
  ['Mercure unrelated', 'Mercure, Landfermannstraße 20, 47051 Duisburg, Germany', 'HOTEL'],
  [
    'Ferrotel Duisburg',
    'Ferrotel Duisburg, Düsseldorfer Straße 999, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  ['Ferrotel Duisburg', 'Ferrotel Duisburg, Düsseldorfer Straße, 47051 Duisburg, Germany', 'HOTEL'],
  [
    'Ferrotel Duisburg',
    'Ferrotel Duisburg, Düsseldorfer Straße 124, 47051 Duisburg, Germany',
    'HOSTEL',
  ],
  ['Ferrotel Duisburg', 'Ferrotel Berlin, Düsseldorfer Straße 124, 47051 Berlin, Germany', 'HOTEL'],
  [
    'Ferrotel Duisburg unrelated',
    'Ferrotel Duisburg, Düsseldorfer Straße 124, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  ['Hotel Conti', 'Hotel Conti, Düsseldorfer Straße 999, 47051 Duisburg, Germany', 'HOTEL'],
  ['Hotel Conti', 'Hotel Conti, Düsseldorfer Straße, 47051 Duisburg, Germany', 'HOTEL'],
  ['Hotel Conti', 'Hotel Conti, Düsseldorfer Straße 131-137, 47051 Duisburg, Germany', 'HOSTEL'],
  ['Hotel Conti', 'Hotel Conti, Düsseldorfer Straße 131-137, 47051 Berlin, Germany', 'HOTEL'],
  [
    'Hotel Conti unrelated',
    'Hotel Conti, Düsseldorfer Straße 131-137, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'IntercityHotel Duisburg',
    'IntercityHotel Duisburg, Mercatorstraße 999, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'IntercityHotel Duisburg',
    'IntercityHotel Duisburg, Mercatorstraße, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'IntercityHotel Duisburg',
    'IntercityHotel Duisburg, Mercatorstraße 57, 47051 Duisburg, Germany',
    'HOSTEL',
  ],
  [
    'IntercityHotel Duisburg',
    'IntercityHotel Berlin, Mercatorstraße 57, 47051 Berlin, Germany',
    'HOTEL',
  ],
  [
    'IntercityHotel Duisburg unrelated',
    'IntercityHotel Duisburg, Mercatorstraße 57, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'B&B Hotel Duisburg',
    'B&B Hotel Duisburg, Zum Portsmouthplatz 999, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'B&B Hotel Duisburg',
    'B&B Hotel Duisburg, Zum Portsmouthplatz, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'B&B Hotel Duisburg',
    'B&B Hotel Duisburg, Zum Portsmouthplatz 20, 47051 Duisburg, Germany',
    'HOSTEL',
  ],
  [
    'B&B Hotel Duisburg',
    'B&B Hotel Berlin, Zum Portsmouthplatz 20, 47051 Berlin, Germany',
    'HOTEL',
  ],
  [
    'B&B Hotel Duisburg unrelated',
    'B&B Hotel Duisburg, Zum Portsmouthplatz 20, 47051 Duisburg, Germany',
    'HOTEL',
  ],
  ['Ibis Budget', 'Ibis Budget, Kardinal-Galen-Straße 999, 47058 Duisburg, Germany', 'HOTEL'],
  ['Ibis Budget', 'Ibis Budget, Kardinal-Galen-Straße, 47058 Duisburg, Germany', 'HOTEL'],
  ['Ibis Budget', 'Ibis Budget, Kardinal-Galen-Straße 108, 47058 Duisburg, Germany', 'HOSTEL'],
  ['Ibis Budget', 'Ibis Budget, Kardinal-Galen-Straße 108, 47058 Berlin, Germany', 'HOTEL'],
  [
    'Ibis Budget unrelated',
    'Ibis Budget, Kardinal-Galen-Straße 108, 47058 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'Central Hotel Duisburg',
    'Central Hotel Duisburg, Klöcknerstraße 999, 47057 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'Central Hotel Duisburg',
    'Central Hotel Duisburg, Klöcknerstraße, 47057 Duisburg, Germany',
    'HOTEL',
  ],
  [
    'Central Hotel Duisburg',
    'Central Hotel Duisburg, Klöcknerstraße 10 - 12, 47057 Duisburg, Germany',
    'HOSTEL',
  ],
  [
    'Central Hotel Duisburg',
    'Central Hotel Berlin, Klöcknerstraße 10 - 12, 47057 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Central Hotel Duisburg unrelated',
    'Central Hotel Duisburg, Klöcknerstraße 10 - 12, 47057 Duisburg, Germany',
    'HOTEL',
  ],
  ['Akazienhof', 'Akazienhof, Düsseldorfer Straße 999, 47053 Duisburg, Germany', 'HOTEL'],
  ['Akazienhof', 'Akazienhof, Düsseldorfer Straße, 47053 Duisburg, Germany', 'HOTEL'],
  ['Akazienhof', 'Akazienhof, Düsseldorfer Straße 270, 47053 Duisburg, Germany', 'HOSTEL'],
  ['Akazienhof', 'Akazienhof, Düsseldorfer Straße 270, 47053 Berlin, Germany', 'HOTEL'],
  ['Akazienhof unrelated', 'Akazienhof, Düsseldorfer Straße 270, 47053 Duisburg, Germany', 'HOTEL'],
  [
    'also-Hotel an der Hardt',
    'also-Hotel an der Hardt, Gronaustraße 999, 42285 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'also-Hotel an der Hardt',
    'also-Hotel an der Hardt, Gronaustraße, 42285 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'also-Hotel an der Hardt',
    'also-Hotel an der Hardt, Gronaustraße 31, 42285 Wuppertal, Germany',
    'HOSTEL',
  ],
  [
    'also-Hotel an der Hardt',
    'also-Hotel an der Hardt, Gronaustraße 31, 42285 Berlin, Germany',
    'HOTEL',
  ],
  [
    'also-Hotel an der Hardt unrelated',
    'also-Hotel an der Hardt, Gronaustraße 31, 42285 Wuppertal, Germany',
    'HOTEL',
  ],
  ['B&B Hotel', 'B&B Hotel, Am Wunderbau 999, 42103 Wuppertal, Germany', 'HOTEL'],
  ['B&B Hotel', 'B&B Hotel, Am Wunderbau, 42103 Wuppertal, Germany', 'HOTEL'],
  ['B&B Hotel', 'B&B Hotel, Am Wunderbau 11, 42103 Wuppertal, Germany', 'HOSTEL'],
  ['B&B Hotel', 'B&B Hotel, Am Wunderbau 11, 42103 Berlin, Germany', 'HOTEL'],
  ['B&B Hotel unrelated', 'B&B Hotel, Am Wunderbau 11, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Haven Hotels', 'Haven Hotels, Fischertal 999, 42287 Wuppertal, Germany', 'HOTEL'],
  ['Haven Hotels', 'Haven Hotels, Fischertal, 42287 Wuppertal, Germany', 'HOTEL'],
  ['Haven Hotels', 'Haven Hotels, Fischertal 21, 42287 Wuppertal, Germany', 'HOSTEL'],
  ['Haven Hotels', 'Haven Hotels, Fischertal 21, 42287 Berlin, Germany', 'HOTEL'],
  ['Haven Hotels unrelated', 'Haven Hotels, Fischertal 21, 42287 Wuppertal, Germany', 'HOTEL'],
  [
    'DJH Jugendherberge Wuppertal',
    'DJH Jugendherberge Wuppertal, Obere Lichtenplatzer Straße 999, 42287 Wuppertal, Germany',
    'HOSTEL',
  ],
  [
    'DJH Jugendherberge Wuppertal',
    'DJH Jugendherberge Wuppertal, Obere Lichtenplatzer Straße, 42287 Wuppertal, Germany',
    'HOSTEL',
  ],
  [
    'DJH Jugendherberge Wuppertal',
    'DJH Jugendherberge Wuppertal, Obere Lichtenplatzer Straße 70, 42287 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'DJH Jugendherberge Wuppertal',
    'DJH Jugendherberge Berlin, Obere Lichtenplatzer Straße 70, 42287 Berlin, Germany',
    'HOSTEL',
  ],
  [
    'DJH Jugendherberge Wuppertal unrelated',
    'DJH Jugendherberge Wuppertal, Obere Lichtenplatzer Straße 70, 42287 Wuppertal, Germany',
    'HOSTEL',
  ],
  ['B&B Wuppertal City', 'B&B Wuppertal City, Hofaue 999, 42103 Wuppertal, Germany', 'HOTEL'],
  ['B&B Wuppertal City', 'B&B Wuppertal City, Hofaue, 42103 Wuppertal, Germany', 'HOTEL'],
  ['B&B Wuppertal City', 'B&B Wuppertal City, Hofaue 4, 42103 Wuppertal, Germany', 'HOSTEL'],
  ['B&B Wuppertal City', 'B&B Berlin City, Hofaue 4, 42103 Berlin, Germany', 'HOTEL'],
  [
    'B&B Wuppertal City unrelated',
    'B&B Wuppertal City, Hofaue 4, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  ['Fachwerk Hotel', 'Fachwerk Hotel, Mühlenweg 999, 42275 Wuppertal, Germany', 'HOTEL'],
  ['Fachwerk Hotel', 'Fachwerk Hotel, Mühlenweg, 42275 Wuppertal, Germany', 'HOTEL'],
  ['Fachwerk Hotel', 'Fachwerk Hotel, Mühlenweg 39, 42275 Wuppertal, Germany', 'HOSTEL'],
  ['Fachwerk Hotel', 'Fachwerk Hotel, Mühlenweg 39, 42275 Berlin, Germany', 'HOTEL'],
  ['Fachwerk Hotel unrelated', 'Fachwerk Hotel, Mühlenweg 39, 42275 Wuppertal, Germany', 'HOTEL'],
  ['Imperial', 'Imperial, Heckinghauser Straße 999, 42289 Wuppertal, Germany', 'HOTEL'],
  ['Imperial', 'Imperial, Heckinghauser Straße, 42289 Wuppertal, Germany', 'HOTEL'],
  ['Imperial', 'Imperial, Heckinghauser Straße 10, 42289 Wuppertal, Germany', 'HOSTEL'],
  ['Imperial', 'Imperial, Heckinghauser Straße 10, 42289 Berlin, Germany', 'HOTEL'],
  ['Imperial unrelated', 'Imperial, Heckinghauser Straße 10, 42289 Wuppertal, Germany', 'HOTEL'],
  [
    'Spark by Hilton Wuppertal City Centre',
    'Spark by Hilton Wuppertal City Centre, Döppersberg 999, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'Spark by Hilton Wuppertal City Centre',
    'Spark by Hilton Wuppertal City Centre, Döppersberg, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'Spark by Hilton Wuppertal City Centre',
    'Spark by Hilton Wuppertal City Centre, Döppersberg 50, 42103 Wuppertal, Germany',
    'HOSTEL',
  ],
  [
    'Spark by Hilton Wuppertal City Centre',
    'Spark by Hilton Berlin City Centre, Döppersberg 50, 42103 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Spark by Hilton Wuppertal City Centre unrelated',
    'Spark by Hilton Wuppertal City Centre, Döppersberg 50, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'Postboutique Hotel Wuppertal',
    'Postboutique Hotel Wuppertal, Platz am Kolk 999, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'Postboutique Hotel Wuppertal',
    'Postboutique Hotel Wuppertal, Platz am Kolk, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'Postboutique Hotel Wuppertal',
    'Postboutique Hotel Wuppertal, Platz am Kolk 3, 42103 Wuppertal, Germany',
    'HOSTEL',
  ],
  [
    'Postboutique Hotel Wuppertal',
    'Postboutique Hotel Berlin, Platz am Kolk 3, 42103 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Postboutique Hotel Wuppertal unrelated',
    'Postboutique Hotel Wuppertal, Platz am Kolk 3, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  ['Central-Hotel', 'Central-Hotel, Poststraße 999, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Central-Hotel', 'Central-Hotel, Poststraße, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Central-Hotel', 'Central-Hotel, Poststraße 4, 42103 Wuppertal, Germany', 'HOSTEL'],
  ['Central-Hotel', 'Central-Hotel, Poststraße 4, 42103 Berlin, Germany', 'HOTEL'],
  ['Central-Hotel unrelated', 'Central-Hotel, Poststraße 4, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Hotel Astor', 'Hotel Astor, Schloßbleiche 999, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Hotel Astor', 'Hotel Astor, Schloßbleiche, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Hotel Astor', 'Hotel Astor, Schloßbleiche 4, 42103 Wuppertal, Germany', 'HOSTEL'],
  ['Hotel Astor', 'Hotel Astor, Schloßbleiche 4, 42103 Berlin, Germany', 'HOTEL'],
  ['Hotel Astor unrelated', 'Hotel Astor, Schloßbleiche 4, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Holiday Inn Express', 'Holiday Inn Express, Wall 999, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Holiday Inn Express', 'Holiday Inn Express, Wall, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Holiday Inn Express', 'Holiday Inn Express, Wall 39, 42103 Wuppertal, Germany', 'HOSTEL'],
  ['Holiday Inn Express', 'Holiday Inn Express, Wall 39, 42103 Berlin, Germany', 'HOTEL'],
  [
    'Holiday Inn Express unrelated',
    'Holiday Inn Express, Wall 39, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  ['Arcade', 'Arcade, Mäuerchen 999, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Arcade', 'Arcade, Mäuerchen, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Arcade', 'Arcade, Mäuerchen 4, 42103 Wuppertal, Germany', 'HOSTEL'],
  ['Arcade', 'Arcade, Mäuerchen 4, 42103 Berlin, Germany', 'HOTEL'],
  ['Arcade unrelated', 'Arcade, Mäuerchen 4, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Premier Inn', 'Premier Inn, Neumarktstraße 999, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Premier Inn', 'Premier Inn, Neumarktstraße, 42103 Wuppertal, Germany', 'HOTEL'],
  ['Premier Inn', 'Premier Inn, Neumarktstraße 48, 42103 Wuppertal, Germany', 'HOSTEL'],
  ['Premier Inn', 'Premier Inn, Neumarktstraße 48, 42103 Berlin, Germany', 'HOTEL'],
  ['Premier Inn unrelated', 'Premier Inn, Neumarktstraße 48, 42103 Wuppertal, Germany', 'HOTEL'],
  [
    'Vienna House Easy Wuppertal',
    'Vienna House Easy Wuppertal, Auf dem Johannisberg 999, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'Vienna House Easy Wuppertal',
    'Vienna House Easy Wuppertal, Auf dem Johannisberg, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  [
    'Vienna House Easy Wuppertal',
    'Vienna House Easy Wuppertal, Auf dem Johannisberg 1, 42103 Wuppertal, Germany',
    'HOSTEL',
  ],
  [
    'Vienna House Easy Wuppertal',
    'Vienna House Easy Berlin, Auf dem Johannisberg 1, 42103 Berlin, Germany',
    'HOTEL',
  ],
  [
    'Vienna House Easy Wuppertal unrelated',
    'Vienna House Easy Wuppertal, Auf dem Johannisberg 1, 42103 Wuppertal, Germany',
    'HOTEL',
  ],
  ['home2be-apartments', 'home2be-apartments, Rauental 999, 42289 Wuppertal, Germany', 'HOTEL'],
  ['home2be-apartments', 'home2be-apartments, Rauental, 42289 Wuppertal, Germany', 'HOTEL'],
  ['home2be-apartments', 'home2be-apartments, Rauental 26, 42289 Wuppertal, Germany', 'HOSTEL'],
  ['home2be-apartments', 'home2be-apartments, Rauental 26, 42289 Berlin, Germany', 'HOTEL'],
  [
    'home2be-apartments unrelated',
    'home2be-apartments, Rauental 26, 42289 Wuppertal, Germany',
    'HOTEL',
  ],
])(
  'rejects unverified Duisburg or Wuppertal identity %s at %s (%s)',
  (name, formattedAddress, accommodationType) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'Wyndham Duisburger Hof Hotel',
    formattedAddress: 'Wyndham Duisburger Hof Hotel, Opernplatz 2, 47051 Duisburg, Germany',
    accommodationType: 'HOTEL',
    file: 'Duisburger Hof 2011.jpg',
    author: 'Photo: Andreas Praefcke',
    license: 'CC BY 3.0',
    licensePath: 'by/3.0',
    directory: '5/5c',
  },
  {
    name: 'IntercityHotel Duisburg',
    formattedAddress: 'IntercityHotel Duisburg, Mercatorstraße 57, 47051 Duisburg, Germany',
    accommodationType: 'HOTEL',
    file: 'IntercityHotel Duisburg, Juni 2022.jpg',
    author: 'Gerd Fahrenhorst',
    license: 'CC BY 4.0',
    licensePath: 'by/4.0',
    directory: '7/73',
  },
  {
    name: 'B&B Hotel Duisburg',
    formattedAddress: 'B&B Hotel Duisburg, Zum Portsmouthplatz 20, 47051 Duisburg, Germany',
    accommodationType: 'HOTEL',
    file: 'B&B-Hotel in Duisburg.jpg',
    author: 'Saalebaer',
    license: 'CC0',
    licensePath: 'zero/1.0',
    directory: 'd/dc',
  },
  {
    name: 'B&B Hotel',
    formattedAddress: 'B&B Hotel, Am Wunderbau 11, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'GER Wuppertal Hofkamp 05.jpg',
    author: '-wuppertaler',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '4/4c',
  },
  {
    name: 'Haven Hotels',
    formattedAddress: 'Haven Hotels, Fischertal 21, 42287 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'Wuppertal - Fischertal 01 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '9/90',
  },
  {
    name: 'DJH Jugendherberge Wuppertal',
    formattedAddress:
      'DJH Jugendherberge Wuppertal, Obere Lichtenplatzer Straße 70, 42287 Wuppertal, Germany',
    accommodationType: 'HOSTEL',
    file: 'Wuppertal - Jugendherberge 02 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '4/40',
  },
  {
    name: 'B&B Wuppertal City',
    formattedAddress: 'B&B Wuppertal City, Hofaue 4, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: '23042012 Ibis Hotel Wuppertal.JPG',
    author: 'BKP',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '2/29',
  },
  {
    name: 'Fachwerk Hotel',
    formattedAddress: 'Fachwerk Hotel, Mühlenweg 39, 42275 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'Wuppertal Mühlenweg 2014 010.JPG',
    author: 'Atamari',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: 'd/da',
  },
  {
    name: 'Spark by Hilton Wuppertal City Centre',
    formattedAddress:
      'Spark by Hilton Wuppertal City Centre, Döppersberg 50, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'Wuppertal Döppersberg 2018 044.jpg',
    author: 'Atamari',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '4/41',
  },
  {
    name: 'Postboutique Hotel Wuppertal',
    formattedAddress: 'Postboutique Hotel Wuppertal, Platz am Kolk 3, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'Wuppertal, Platz am Kolk 1 + 3, Bild 2.jpg',
    author: 'Im Fokus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '1/11',
  },
  {
    name: 'Central-Hotel',
    formattedAddress: 'Central-Hotel, Poststraße 4, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'Wuppertal, Poststr. 4, schräg von rechts.jpg',
    author: 'Im Fokus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: 'e/ef',
  },
  {
    name: 'Holiday Inn Express',
    formattedAddress: 'Holiday Inn Express, Wall 39, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'Wuppertal Wall 2019 002.jpg',
    author: 'Atamari',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '2/28',
  },
  {
    name: 'Arcade',
    formattedAddress: 'Arcade, Mäuerchen 4, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'GER Wuppertal Mäuerchen 01.jpg',
    author: '-wuppertaler',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: 'b/be',
  },
  {
    name: 'Premier Inn',
    formattedAddress: 'Premier Inn, Neumarktstraße 48, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'GER Wuppertal, Neumarktstraße 002.jpg',
    author: '-wuppertaler',
    license: 'CC BY 4.0',
    licensePath: 'by/4.0',
    directory: '2/20',
  },
  {
    name: 'Vienna House Easy Wuppertal',
    formattedAddress:
      'Vienna House Easy Wuppertal, Auf dem Johannisberg 1, 42103 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: 'Wuppertal Auf dem Johannisberg 2018 004.jpg',
    author: 'Atamari',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: 'c/ce',
  },
])(
  'checks Duisburg or Wuppertal credited Commons metadata for $name',
  async ({
    name,
    formattedAddress,
    accommodationType,
    file,
    author,
    license,
    licensePath,
    directory,
  }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: `<a>${author}</a>` },
            LicenseShortName: { value: license },
            LicenseUrl: {
              value:
                license === 'CC0'
                  ? 'https://creativecommons.org/publicdomain/zero/1.0/'
                  : `https://creativecommons.org/licenses/${licensePath}/`,
            },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it('keeps the distinct Wuppertal B&B branches scoped by exact name and street', () => {
  const city = {
    ...hotel,
    name: 'B&B Wuppertal City',
    formattedAddress: 'Hofaue 4, 42103 Wuppertal, Germany',
  };
  const south = {
    ...hotel,
    name: 'B&B Hotel',
    formattedAddress: 'Am Wunderbau 11, 42103 Wuppertal, Germany',
  };
  expect(curatedExteriorFile(city, 'DE')).toBe('23042012 Ibis Hotel Wuppertal.JPG');
  expect(curatedExteriorFile(south, 'DE')).toBe('GER Wuppertal Hofkamp 05.jpg');
  expect(
    curatedStayWebsite({ ...city, formattedAddress: south.formattedAddress }, 'DE'),
  ).toBeNull();
  expect(
    curatedStayWebsite({ ...south, formattedAddress: city.formattedAddress }, 'DE'),
  ).toBeNull();
});

it('matches only the verified Conti address, not the opposite-side provider duplicate', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Conti',
    formattedAddress: 'Düsseldorfer Straße 132, 47051 Duisburg, Germany',
  };
  expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  expect(
    curatedStayWebsite(
      { ...stay, formattedAddress: 'Düsseldorfer Straße 131-137, 47051 Duisburg, Germany' },
      'DE',
    ),
  ).toBe('https://www.sorat-hotels.com/en/hotel/conti-duisburg/service.html');
});

it('accepts verified civic ranges for the Central Hotel, ferrotel and Premier Inn only', () => {
  const cases = [
    [
      'Central Hotel Duisburg',
      'Klöcknerstraße 10-12, 47057 Duisburg, Germany',
      'https://www.central-hotel-duisburg.de/impressum/',
    ],
    [
      'Ferrotel Duisburg',
      'Düsseldorfer Straße 122-124, 47051 Duisburg, Germany',
      'https://www.sorat-hotels.com/en/hotel/ferrotel-duisburg/service.html',
    ],
    [
      'Premier Inn',
      'Neumarktstraße 48-52, 42103 Wuppertal, Germany',
      'https://www.premierinn.com/de/de/hotels/deutschland/nordrhein-westfalen/wuppertal/wuppertal-city-centre.html',
    ],
  ];
  for (const [name, formattedAddress, website] of cases) {
    expect(curatedStayWebsite({ ...hotel, name, formattedAddress }, 'DE')).toBe(website);
  }
});

// Exact provider inventory for both destination searches, including nearby-city and unmatched records.
const bochumGelsenkirchenInventory = [
  {
    name: 'Plaza',
    formattedAddress: 'Plaza, Hellweg 20, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Mercure Hotel Bochum City',
    formattedAddress: 'Mercure Hotel Bochum City, Massenbergstraße 19-21, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: 'Bochum - Ostring - Park Inn 01 ies.jpg',
    website: 'https://www.mercure-hotel-bochum.de/en/',
  },
  {
    name: 'limehome Bochum Kortumstraße',
    formattedAddress: 'limehome Bochum Kortumstraße, Kortumstraße 46-48, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.limehome.com/suites?city=142&guests=1&lang=en&property=369',
  },
  {
    name: 'Holiday Inn Express',
    formattedAddress: 'Holiday Inn Express, Viktoriastraße 14b, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ihg.com/holidayinnexpress/hotels/de/de/bochum/qbobh/hoteldetail',
  },
  {
    name: 'B&B HOTEL Bochum-Hbf Nord',
    formattedAddress:
      'B&B HOTEL Bochum-Hbf Nord, Kurt-Schumacher-Platz 13-15, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-bb.com/de/hotel/bochum-hbf-nord',
  },
  {
    name: 'Ostmeier',
    formattedAddress: 'Ostmeier, Westring 35, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-ostmeier.de/',
  },
  {
    name: 'B&B HOTEL Bochum Hbf-Süd',
    formattedAddress: 'B&B HOTEL Bochum Hbf-Süd, Universitätsstraße 3, 44789 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-bb.com/de/hotel/bochum-hbf-sued',
  },
  {
    name: 'Garner Hotel Bochum',
    formattedAddress: 'Garner Hotel Bochum, Nordring 44, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ihg.com/garner-hotels/hotels/de/de/bochum/qboab/hoteldetail',
  },
  {
    name: 'B&B-Hotel',
    formattedAddress: 'B&B-Hotel, Alleestraße 30, 44793 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/bochum-city',
  },
  {
    name: 'Nena Apparments Bochum City',
    formattedAddress: 'Nena Apparments Bochum City, Alleestraße 32, 44793 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Kolpinghaus',
    formattedAddress: 'Hotel Kolpinghaus, Maximilian-Kolbe-Straße 14-18, 44793 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Art Hotel Tucholsky',
    formattedAddress: 'Art Hotel Tucholsky, Viktoriastraße 73, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://art-hotel-tucholsky.de/',
  },
  {
    name: 'DJH Jugendherberge Bochum',
    formattedAddress: 'DJH Jugendherberge Bochum, Humboldtstraße 59-63, 44787 Bochum, Germany',
    accommodationType: 'HOSTEL',
    file: 'Bochum Jugendherberge.jpg',
    website: 'https://www.jugendherberge.de/jugendherbergen/bochum/',
  },
  {
    name: 'Hotel Aleo',
    formattedAddress: 'Hotel Aleo, Nordring 30, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotel-aleo.de/',
  },
  {
    name: 'Hotel Claudius',
    formattedAddress: 'Hotel Claudius, Claudius-Höfe 10, 44789 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-claudius.de/en/contact-directions',
  },
  {
    name: 'Graf-Engelbert-Straße 27',
    formattedAddress: 'Graf-Engelbert-Straße 27, 44791 Bochum, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
  {
    name: 'Welcome Parkhotel Bochum',
    formattedAddress: 'Welcome Parkhotel Bochum, Klinikstraße 43-45, 44791 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: 'Bochum - Klinikstraße - Courtyard by Marriott Bochum Stadtpark 02 ies.jpg',
    website: 'https://www.welcome-hotels.com/hotels/parkhotel-bochum/',
  },
  {
    name: 'Hotel Fey',
    formattedAddress: 'Hotel Fey, Hofsteder Straße 17, 44791 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Antoni',
    formattedAddress: 'Hotel Antoni, Flurstraße 1, 44791 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-antoni.de/hotelinfo',
  },
  {
    name: 'Stayery Bochum',
    formattedAddress: 'Stayery Bochum, Ehrenfeldstraße, 44789 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Moxy Bochum',
    formattedAddress: 'Moxy Bochum, Stadionring 18, 44791 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: 'Bochum - Küpperstraße - Renaissance 01 ies.jpg',
    website: 'https://www.marriott.com/de/hotels/dtmbo-moxy-bochum/overview/',
  },
  {
    name: 'White House Bochum',
    formattedAddress: 'White House Bochum, Dibergstraße 50, 44789 Bochum, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
  {
    name: 'Four Points Flex',
    formattedAddress: 'Four Points Flex, Alleestraße 140, 44793 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.marriott.com/de/hotels/dtmbf-four-points-flex-bochum/overview/',
  },
  {
    name: 'Gästehaus Am Waldring',
    formattedAddress: 'Gästehaus Am Waldring, Querenburger Straße 24, 44789 Bochum, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Hotel St. Petrus',
    formattedAddress: 'Hotel St. Petrus, Munckelstraße 3, 45879 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Good Morning Hotel',
    formattedAddress: 'Good Morning Hotel, Bahnhofsvorplatz 12, 45879 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://ligula.se/en/good-morning-hotels/good-morning-gelsenkirchen-city/',
  },
  {
    name: 'PLAZA Hotel Gelsenkirchen',
    formattedAddress: 'PLAZA Hotel Gelsenkirchen, Am Stadtgarten 1, 45879 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://plazahotels.de/en/hotels/hotel-gelsenkirchen',
  },
  {
    name: 'ibis Styles',
    formattedAddress: 'ibis Styles, Ringstraße 1-3, 45879 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.gchhotelgroup.com/en/hotel/ibis-styles-hotel-gelsenkirchen-en',
  },
  {
    name: 'Hotel Am Stern',
    formattedAddress: 'Hotel Am Stern, Bismarckstraße 70, 45888 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Naturfreundehaus Fritz Bohne',
    formattedAddress:
      'Naturfreundehaus Fritz Bohne, Holbeinstraße 25, 45879 Gelsenkirchen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: 'https://www.naturfreunde.de/haus/naturfreundehaus-fritz-bohne',
  },
  {
    name: 'Lichthof',
    formattedAddress: 'Lichthof, Leithestraße 37, 45886 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.blb.nrw.de/service/lichthof',
  },
  {
    name: 'Jugendgästehaus Grimberg',
    formattedAddress:
      'Jugendgästehaus Grimberg, Grimberger Allee 10a, 45889 Gelsenkirchen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Bochum Wattenscheid Affiliated By Meliá',
    formattedAddress:
      'Hotel Bochum Wattenscheid Affiliated By Meliá, Josef-Haumann-Straße 1, 44866 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website:
      'https://www.melia.com/de/hotels/deutschland/bochum/hotel-bochum-wattenscheid-by-melia',
  },
  {
    name: 'hotel friends Zeche Zollverein Essen',
    formattedAddress:
      'hotel friends Zeche Zollverein Essen, Martin-Kremmer-Straße 1, 45327 Essen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel auf Zolverein.jpg',
    website: 'https://www.hotelfriends.de/location',
  },
  {
    name: 'Beckmannshof',
    formattedAddress: 'Beckmannshof, Berliner Straße 39, 44866 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotel-beckmannshof.de/',
  },
  {
    name: 'City Max',
    formattedAddress: 'City Max, Saarlandstraße 4, 44866 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Arena Hotel',
    formattedAddress: 'Arena Hotel, Willy-Brandt-Allee 54, 45891 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.arena-hotel.de/',
  },
  {
    name: 'Mein kleines Hotel',
    formattedAddress: 'Mein kleines Hotel, Paulstraße 61, 44653 Herne, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Pension am Zollverein',
    formattedAddress: 'Pension am Zollverein, Gelsenkirchener Straße 122, 45309 Essen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Ferienwohnung Mia',
    formattedAddress: 'Ferienwohnung Mia, Grimberger Feld 1, 44653 Herne, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
  {
    name: "Heiner's Parkhotel",
    formattedAddress: "Heiner's Parkhotel, Am Bugapark 1d, 45899 Gelsenkirchen, Germany",
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.heiners.info/kontakt',
  },
  {
    name: 'Hotel Blumenhof Im Floristikpark',
    formattedAddress:
      'Hotel Blumenhof Im Floristikpark, Theodor-Otte-Straße 17a, 45897 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Schacht III Tagungszentrum und Gästehaus',
    formattedAddress:
      'Schacht III Tagungszentrum und Gästehaus, Koststraße 8, 45899 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.arbeiterbildungszentrum.de/unsere-einrichtungen/',
  },
  {
    name: 'stays by friends Gelsenkirchen',
    formattedAddress: 'stays by friends Gelsenkirchen, Parkallee 3, 45891 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: 'Gelsenkirchen - Schalker Feld - Parkallee 01 ies.jpg',
    website: 'https://www.welcome-hotels.com/en/hotels/gelsenkirchen/',
  },
  {
    name: 'Hotel-Gaststätte Wittekindshof',
    formattedAddress: 'Hotel-Gaststätte Wittekindshof, Heistraße 50, 45891 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Haus Gerbracht',
    formattedAddress: 'Haus Gerbracht, Laurentiusstraße 45, 45899 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Petul Hotel "An der Zeche"',
    formattedAddress: 'Petul Hotel "An der Zeche", Distelkamp 1, 45141 Essen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Goalfever',
    formattedAddress: 'Goalfever, Heßlerstraße 37, 45329 Essen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
];

it.each(bochumGelsenkirchenInventory)(
  'matches the Bochum and Gelsenkirchen inventory for $name',
  ({ name, formattedAddress, accommodationType, file, website }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType };
    expect(curatedExteriorFile(stay, 'DE')).toBe(file);
    expect(curatedStayWebsite(stay, 'DE')).toBe(website);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

const bochumGelsenkirchenWrongIdentities = bochumGelsenkirchenInventory
  .filter(({ website }) => website)
  .flatMap(({ name, formattedAddress, accommodationType }) => {
    const [property, civicAddress, locality, country] = formattedAddress.split(', ');
    const street = civicAddress.replace(/ \d+(?:-\d+)?[a-z]?$/u, '');
    const addressWith = (civic, city = locality) => [property, civic, city, country].join(', ');
    return [
      { name: 'Unverified property of the same brand' },
      { formattedAddress: addressWith(`${street} 999`) },
      { formattedAddress: addressWith(street) },
      { formattedAddress: addressWith(civicAddress, '99999 Berlin') },
      { accommodationType: accommodationType === 'HOTEL' ? 'HOSTEL' : 'HOTEL' },
    ].map((change) => ({ name, formattedAddress, accommodationType, change }));
  });

it.each(bochumGelsenkirchenWrongIdentities)(
  'rejects incorrect Bochum or Gelsenkirchen identity for $name: $change',
  ({ name, formattedAddress, accommodationType, change }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, ...change };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'Mercure Hotel Bochum City',
    formattedAddress: 'Mercure Hotel Bochum City, Massenbergstraße 19-21, 44787 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: 'Bochum - Ostring - Park Inn 01 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: 'b/b3',
  },
  {
    name: 'DJH Jugendherberge Bochum',
    formattedAddress: 'DJH Jugendherberge Bochum, Humboldtstraße 59-63, 44787 Bochum, Germany',
    accommodationType: 'HOSTEL',
    file: 'Bochum Jugendherberge.jpg',
    author: 'Raenmaen',
    license: 'CC BY 3.0',
    licensePath: 'by/3.0',
    directory: 'f/f9',
  },
  {
    name: 'Welcome Parkhotel Bochum',
    formattedAddress: 'Welcome Parkhotel Bochum, Klinikstraße 43-45, 44791 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: 'Bochum - Klinikstraße - Courtyard by Marriott Bochum Stadtpark 02 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '1/13',
  },
  {
    name: 'Moxy Bochum',
    formattedAddress: 'Moxy Bochum, Stadionring 18, 44791 Bochum, Germany',
    accommodationType: 'HOTEL',
    file: 'Bochum - Küpperstraße - Renaissance 01 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: 'e/eb',
  },
  {
    name: 'hotel friends Zeche Zollverein Essen',
    formattedAddress:
      'hotel friends Zeche Zollverein Essen, Martin-Kremmer-Straße 1, 45327 Essen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel auf Zolverein.jpg',
    author: 'Beatje',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: 'a/ad',
  },
  {
    name: 'stays by friends Gelsenkirchen',
    formattedAddress: 'stays by friends Gelsenkirchen, Parkallee 3, 45891 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: 'Gelsenkirchen - Schalker Feld - Parkallee 01 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '6/64',
  },
])(
  'checks reviewed Bochum or Gelsenkirchen Commons metadata for $name',
  async ({
    name,
    formattedAddress,
    accommodationType,
    file,
    author,
    license,
    licensePath,
    directory,
  }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: `<a>${author}</a>` },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it('keeps three Bochum B&B hotels separate even if names or addresses are swapped', () => {
  const north = {
    ...hotel,
    name: 'B&B HOTEL Bochum-Hbf Nord',
    formattedAddress: 'Kurt-Schumacher-Platz 13-15, 44787 Bochum, Germany',
  };
  const south = {
    ...hotel,
    name: 'B&B HOTEL Bochum Hbf-Süd',
    formattedAddress: 'Universitätsstraße 3, 44789 Bochum, Germany',
  };
  const city = {
    ...hotel,
    name: 'B&B-Hotel',
    formattedAddress: 'Alleestraße 30, 44793 Bochum, Germany',
  };
  const branches = [north, south, city];
  for (const [i, stay] of branches.entries()) {
    for (const [j, other] of branches.entries()) {
      if (i !== j) {
        expect(
          curatedStayWebsite({ ...stay, formattedAddress: other.formattedAddress }, 'DE'),
        ).toBeNull();
      }
    }
  }
  expect(
    curatedStayWebsite(
      { ...city, formattedAddress: 'Alleestraße 32, 44793 Bochum, Germany' },
      'DE',
    ),
  ).toBeNull();
});

it('matches the rebranded Gelsenkirchen property at Parkallee 3 only', () => {
  const current = {
    ...hotel,
    name: 'Welcome Hotel Gelsenkirchen',
    formattedAddress: 'Parkallee 3, 45891 Gelsenkirchen, Germany',
  };
  expect(curatedExteriorFile(current, 'DE')).toBe(
    'Gelsenkirchen - Schalker Feld - Parkallee 01 ies.jpg',
  );
  expect(curatedStayWebsite(current, 'DE')).toBe(
    'https://www.welcome-hotels.com/en/hotels/gelsenkirchen/',
  );
  expect(
    curatedExteriorFile(
      { ...current, formattedAddress: 'Parkallee 4, 45891 Gelsenkirchen, Germany' },
      'DE',
    ),
  ).toBeNull();
});

it.each([
  [
    'Garner Hotel Bochum',
    'Nordring 44-50, 44787 Bochum, Germany',
    'https://www.ihg.com/garner-hotels/hotels/de/de/bochum/qboab/hoteldetail',
  ],
  [
    'B&B-Hotel',
    'Alleestraße 30-32, 44793 Bochum, Germany',
    'https://www.hotel-bb.com/en/hotel/bochum-city',
  ],
  [
    'Welcome Parkhotel Bochum',
    'Klinikstraße 43, 44791 Bochum, Germany',
    'https://www.welcome-hotels.com/hotels/parkhotel-bochum/',
  ],
  [
    'Mercure Hotel Bochum City',
    'Massenbergstraße 19, 44787 Bochum, Germany',
    'https://www.mercure-hotel-bochum.de/en/',
  ],
])('allows only the reviewed alternate civic address for %s', (name, formattedAddress, website) => {
  expect(curatedStayWebsite({ ...hotel, name, formattedAddress }, 'DE')).toBe(website);
});

const moenchengladbachKrefeldInventory = [
  {
    name: 'Hotel Select',
    formattedAddress: 'Hotel Select, Ludwigstraße, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.woshotels.de/',
    provider: 'geoapify',
    externalId:
      '51062cb98ac5b7194059f4eca820f5984940f00103f901025cf9130000000092030c486f74656c2053656c656374',
    reviewedStreet: 'Ludwigstraße',
    reviewedPostalCode: '41061',
    officialNumber: '3',
  },
  {
    name: 'Hotel Burgund',
    formattedAddress: 'Hotel Burgund, Kaiserstraße 85, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Leonardo-Hotel',
    formattedAddress: 'Leonardo-Hotel, Speicker Straße, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.leonardo-hotels.de/monchengladbach/leonardo-hotel-monchengladbach',
    provider: 'geoapify',
    externalId:
      '51d146640e38b9194059b06c8bd761984940f00103f901394d61f40000000092030e4c656f6e6172646f2d486f74656c',
    reviewedStreet: 'Speicker Straße',
    reviewedPostalCode: '41061',
    officialNumber: '49',
  },
  {
    name: 'Mercure Parkhotel',
    formattedAddress: 'Mercure Parkhotel, Beethovenstraße, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Fair Hotel',
    formattedAddress: 'Fair Hotel, Hindenburgstraße, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'the niu Stream',
    formattedAddress: 'the niu Stream, Aachener Straße 120, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website:
      'https://www.ihg.com/holiday-inn-the-niu/hotels/de/de/monchengladbach/mglsm/hoteldetail',
  },
  {
    name: 'Hotel Garni Gladbacher Hof',
    formattedAddress:
      'Hotel Garni Gladbacher Hof, Hindenburgstraße, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Haus Caspers',
    formattedAddress: 'Haus Caspers, Blumenberger Straße, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'B&B Hotel Mönchengladbach',
    formattedAddress:
      'B&B Hotel Mönchengladbach, Breitenbachstraße, 41065 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-bb.com/de/hotel/moenchengladbach',
    provider: 'geoapify',
    externalId:
      '51fb62eb83f8cc1940592d589eb165994940f00102f901ebfd5b0f0000000092031a42264220486f74656c204dc3b66e6368656e676c616462616368',
    reviewedStreet: 'Breitenbachstraße',
    reviewedPostalCode: '41065',
    officialNumber: '41',
  },
  {
    name: 'Palazzo Hotel',
    formattedAddress: 'Palazzo Hotel, Hindenburgstraße 286, 41061 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website:
      'https://www.palazzo-moenchengladbach.de/hotels/PALAZZO-HOTEL---MONCHENGLADBACH/Anfahrt-und-Kontakt/',
  },
  {
    name: '10 V',
    formattedAddress: '10 V, Rudolfstraße 10v, 41068 Mönchengladbach, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Hotel-Restaurant Rosenmeer',
    formattedAddress: 'Hotel-Restaurant Rosenmeer, Schürenweg, 41063 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.rosenmeer.net/kontakt/',
    provider: 'geoapify',
    externalId:
      '519c397f6ec3bb19405999b9c0e5b19a4940f00103f901e4467b090000000092031a486f74656c2d52657374617572616e7420526f73656e6d656572',
    reviewedStreet: 'Schürenweg',
    reviewedPostalCode: '41063',
    officialNumber: '45-47',
  },
  {
    name: 'Heidehaus',
    formattedAddress: 'Heidehaus, Viersener Straße, 41063 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-heidehaus.de/index.html',
    provider: 'geoapify',
    externalId:
      '519f4ec3013eb1194059f8cdb348c99a4940f00103f90124ffcd1400000000920309486569646568617573',
    reviewedStreet: 'Viersener Straße',
    reviewedPostalCode: '41063',
    officialNumber: '285',
  },
  {
    name: 'Buchenhof',
    formattedAddress: 'Buchenhof, Peter-Krall-Straße, 41065 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotel-buchenhof-mg.de/',
    provider: 'geoapify',
    externalId:
      '51b93077d267dc1940590eab2e96d8984940f00103f901cb15ce140000000092030942756368656e686f66',
    reviewedStreet: 'Peter-Krall-Straße',
    reviewedPostalCode: '41065',
    officialNumber: '18',
  },
  {
    name: 'Hotel-Restaurant Schürings',
    formattedAddress: 'Hotel-Restaurant Schürings, Hehnerholt 94, 41069 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotel-schuerings.de/hotel/',
  },
  {
    name: 'Schätzelein',
    formattedAddress: 'Schätzelein, Watelerstraße 83, 41239 Mönchengladbach, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'T3 Hotel Cityloft',
    formattedAddress: 'T3 Hotel Cityloft, Dahlener Straße 119-123, 41239 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-cityloft.de/',
  },
  {
    name: 'Gasthof Loers',
    formattedAddress: 'Gasthof Loers, Mürrigerstraße 17, 41068 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.gasthofloers.de/hotel-1/',
  },
  {
    name: 'Hotel Rheydter Residenz',
    formattedAddress:
      'Hotel Rheydter Residenz, Lehwaldstraße 27-29, 41236 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.rheydter-residenz.de/index.php/ihreresidenz.html',
  },
  {
    name: 'Hotel Schürkens',
    formattedAddress: 'Hotel Schürkens, Dünner Straße 31, 41066 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.restaurant-schuerkens.de/hotel-schuerkens/',
  },
  {
    name: 'Parkhotel',
    formattedAddress: 'Parkhotel, Endepohlstraße, 41236 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel McDreams',
    formattedAddress: 'Hotel McDreams, Odenkirchener Straße 129, 41236 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.mcdreamshotels.de/hotel-in-moenchengladbach.html',
  },
  {
    name: 'Palace St. George',
    formattedAddress: 'Palace St. George, Konrad-Zuse-Ring, 41179 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel-Restaurant Anchovis',
    formattedAddress: 'Hotel-Restaurant Anchovis, Dammer Straße 89, 41066 Mönchengladbach, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel am Nordwall',
    formattedAddress: 'Hotel am Nordwall, Nordwall, 47799 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Europa',
    formattedAddress: 'Hotel Europa, Albrechtplatz 8, 47799 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'City Hotel',
    formattedAddress: 'City Hotel, Philadelphiastraße 63, 47799 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://tripinn-hotels.com/krefeld/',
  },
  {
    name: 'Hotel Bayrischer Hof',
    formattedAddress: 'Hotel Bayrischer Hof, Hansastraße 105, 47799 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.bayrischer-hof-krefeld.de/de-DE/homepage',
  },
  {
    name: 'Ibis Budget Duesseldorf Messe Krefeld',
    formattedAddress:
      'Ibis Budget Duesseldorf Messe Krefeld, Hansastraße 28,30, 47799 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://all.accor.com/hotel/3083/index.de.shtml',
  },
  {
    name: 'B&B Hotel Krefeld-City',
    formattedAddress: 'B&B Hotel Krefeld-City, Bahnstraße 73, 47799 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-bb.com/de/hotel/krefeld-city',
  },
  {
    name: 'LiRo Apartments',
    formattedAddress: 'LiRo Apartments, Gladbacher Straße 169, 47805 Krefeld, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
  {
    name: 'Krefelder Hof',
    formattedAddress: 'Krefelder Hof, Uerdinger Straße 245, 47800 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Niederrheinischer Hof',
    formattedAddress: 'Niederrheinischer Hof, Hülser Straße 398-402, 47803 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://celinahotel-krefeld.com/',
  },
  {
    name: 'Villa Medici',
    formattedAddress: 'Villa Medici, Schönwasserstraße 73, 47800 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.villa-medici-krefeld.de/',
  },
  {
    name: 'Garden Hotel Krefeld',
    formattedAddress: 'Garden Hotel Krefeld, Schönwasserstraße 12a, 47800 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://gardenhotel.de/kontakt/',
  },
  {
    name: 'Villa Medici',
    formattedAddress: 'Villa Medici, Schönwasserstraße, 47800 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Alte Post',
    formattedAddress: 'Alte Post, Uerdinger Straße 550a, 47800 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.alte-post-krefeld.de/',
  },
  {
    name: 'Benger',
    formattedAddress: 'Benger, Uerdinger Straße 620, 47800 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: 'Krefeld Denkmal 497 Uerdinger Straße 620.jpg',
    website: 'https://www.hotel-benger.de/',
  },
  {
    name: 'B&B Hotel Krefeld-Süd',
    formattedAddress: 'B&B Hotel Krefeld-Süd, Europark Fichtenhain A 1, 47807 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-bb.com/de/hotel/krefeld-sued',
  },
  {
    name: 'Hotel Holiday Inn Express Krefeld',
    formattedAddress:
      'Hotel Holiday Inn Express Krefeld, Kommunikationsstraße 1, 47807 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ihg.com/holidayinnexpress/hotels/gb/en/krefeld/qkfkf/hoteldetail',
  },
  {
    name: 'Hotel Klings',
    formattedAddress: 'Hotel Klings, Krefelder Straße 81, 47839 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotel-klings.de/',
  },
  {
    name: 'Hotel garni Bayernstube',
    formattedAddress: 'Hotel garni Bayernstube, Schelthofer Straße, 47918 St. Tönis, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Zur Brücke',
    formattedAddress: 'Zur Brücke, Viktor-Jakubowicz-Straße 4, 47829 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Orange Inn',
    formattedAddress: 'Orange Inn, Am Egelsberg 32, 47802 Krefeld, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Bingers Kleine Scheune',
    formattedAddress: 'Bingers Kleine Scheune, Fellerhöfe, 47877 Willich, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Mercure Tagungs & Landhotel Krefeld',
    formattedAddress:
      'Mercure Tagungs & Landhotel Krefeld, Elfrather Weg 5, 47802 Krefeld, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.mercure-tagungs-und-landhotel-krefeld.de/',
  },
  {
    name: 'Pension Rörtgen',
    formattedAddress: 'Pension Rörtgen, Niederstraße 78, 47829 Krefeld, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Roatel Willich',
    formattedAddress: 'Roatel Willich, Akira-Okada-Straße, 47877 Willich, Germany',
    accommodationType: 'OTHER',
    file: null,
    website: null,
  },
];

it.each(moenchengladbachKrefeldInventory)(
  'matches the Mönchengladbach and Krefeld inventory for $name',
  ({ file, website, ...record }) => {
    const stay = { ...hotel, ...record };
    expect(curatedExteriorFile(stay, 'DE')).toBe(file);
    expect(curatedStayWebsite(stay, 'DE')).toBe(website);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

const moenchengladbachKrefeldWrongIdentities = moenchengladbachKrefeldInventory
  .filter(({ website }) => website)
  .flatMap(
    ({
      name,
      formattedAddress,
      accommodationType,
      provider,
      externalId,
      reviewedStreet,
      reviewedPostalCode,
    }) => {
      // The ibis supplier address contains a separate comma-delimited range endpoint.
      const normalizedAddress = formattedAddress.replace(
        'Hansastraße 28,30,',
        'Hansastraße 28-30,',
      );
      const [property, civicAddress, locality, country] = normalizedAddress.split(', ');
      const street = reviewedStreet ?? civicAddress.replace(/ \d+(?:-\d+)?[a-z]?$/u, '');
      const addressWith = (civic, city = locality) => [property, civic, city, country].join(', ');
      const changes = [
        { name: 'Unverified property of the same brand' },
        { formattedAddress: addressWith(`${street} 999`) },
        { formattedAddress: addressWith(civicAddress, '99999 Berlin') },
        { formattedAddress: addressWith('Unrelated Straße 17') },
        { accommodationType: 'HOSTEL' },
      ];
      if (reviewedStreet) {
        changes.push(
          { provider: 'other-provider' },
          { externalId: 'different-supplier-property' },
          { externalId: null },
          { formattedAddress: addressWith(street, locality.replace(reviewedPostalCode, '99999')) },
          { formattedAddress: addressWith(`${street}, 999`) },
        );
      } else {
        changes.push({ formattedAddress: addressWith(street) });
      }
      return changes.map((change) => ({
        name,
        formattedAddress,
        accommodationType,
        provider,
        externalId,
        change,
      }));
    },
  );

it.each(moenchengladbachKrefeldWrongIdentities)(
  'rejects incorrect Mönchengladbach or Krefeld identity for $name: $change',
  ({ change, ...record }) => {
    const stay = { ...hotel, ...record, ...change };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each(moenchengladbachKrefeldInventory.filter(({ reviewedStreet }) => reviewedStreet))(
  'accepts the independently reviewed full civic address of $name without a supplier ID',
  ({ name, formattedAddress, reviewedStreet, officialNumber, website, accommodationType }) => {
    const stay = {
      ...hotel,
      name,
      accommodationType,
      formattedAddress: formattedAddress.replace(
        `, ${reviewedStreet},`,
        `, ${reviewedStreet} ${officialNumber},`,
      ),
    };
    expect(curatedStayWebsite(stay, 'DE')).toBe(website);
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  },
);

it('checks the exact Krefeld Benger Commons exterior and its licence', async () => {
  const stay = {
    ...hotel,
    name: 'Benger',
    formattedAddress: 'Benger, Uerdinger Straße 620, 47800 Krefeld, Germany',
    accommodationType: 'HOTEL',
    coordinates: undefined,
  };
  const file = 'Krefeld Denkmal 497 Uerdinger Straße 620.jpg';
  const page = {
    title: `File:${file}`,
    imageinfo: [
      {
        url: `https://upload.wikimedia.org/wikipedia/commons/1/1c/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
        extmetadata: {
          Artist: { value: '<a>Rudolfo42</a>' },
          LicenseShortName: { value: 'CC BY-SA 4.0' },
          LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
          Restrictions: { value: '' },
        },
      },
    ],
  };
  const request = vi.fn().mockResolvedValue(reply([page]));
  const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
  expect(result.get(stay.key)).toMatchObject({
    file: file.replaceAll(' ', '_'),
    author: 'Rudolfo42',
    license: 'by-sa/4.0',
    directory: '1/1c',
  });
  expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
});

const oberhausenHagenInventory = [
  {
    name: 'elaya Hotel Oberhausen',
    formattedAddress: 'elaya Hotel Oberhausen, Paul-Reusch-Straße 38, 46045 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.elaya-hotels.com/oberhausen/',
  },
  {
    name: 'Hotel Residenz Oberhausen',
    formattedAddress:
      'Hotel Residenz Oberhausen, Hermann-Albertz-Straße 69, 46045 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://residenz-oberhausen.de/kontakt/',
  },
  {
    name: 'Garni',
    formattedAddress: 'Garni, Saarstraße 48, 46045 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'City Lounge Hotel',
    formattedAddress: 'City Lounge Hotel, Nohlstraße 88, 46045 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'NH Oberhausen',
    formattedAddress: 'NH Oberhausen, Henri-Dunant-Weg, 46045 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-oberhausen',
    provider: 'geoapify',
    externalId:
      '514dd5fe2fe7701b4059984be7d974bc4940f00102f901edd799120000000092030d4e48204f62657268617573656e',
    reviewedStreet: 'Henri-Dunant-Weg',
    reviewedPostalCode: '46045',
  },
  {
    name: 'Hotel zum Rathaus',
    formattedAddress: 'Hotel zum Rathaus, Freiherr-vom-Stein-Straße 41, 46045 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-zum-rathaus.com/',
  },
  {
    name: 'zur Bauernstube',
    formattedAddress: 'zur Bauernstube, Lothringer Straße 162, 46045 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-bauernstube.de/Unser-Hotel',
  },
  {
    name: 'Akzent',
    formattedAddress: 'Akzent, Buschhausener Straße 84, 46049 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://akzent-hotel-oberhausen.de/',
  },
  {
    name: 'Haus Union',
    formattedAddress: 'Haus Union, Schenkendorfstraße 13, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-hausunion.de/kontakt--anfahrt',
  },
  {
    name: 'zum Eisenhammer',
    formattedAddress: 'zum Eisenhammer, Zum Eisenhammer 8, 46049 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-zum-eisenhammer.de/de/kontakt',
  },
  {
    name: 'Kispet Hotel',
    formattedAddress: 'Kispet Hotel, Dieckerstraße 25, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://kispethotel.de/contact/',
  },
  {
    name: 'Garner Hotel Oberhausen by IHG',
    formattedAddress:
      'Garner Hotel Oberhausen by IHG, Max-Planck-Ring 6, 46049 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ihg.com/garner-hotels/hotels/de/de/oberhausen/zoymp/hoteldetail',
  },
  {
    name: 'LiRo Hotel',
    formattedAddress: 'LiRo Hotel, Mellinghofer Straße 172, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.liro-hotels.com/standorte/oberhausen/',
  },
  {
    name: 'Hotel Oberhausen Neue Mitte',
    formattedAddress: 'Hotel Oberhausen Neue Mitte, Centroallee 280, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website:
      'https://www.melia.com/de/hotels/deutschland/oberhausen/hotel-oberhausen-neue-mitte-by-melia',
  },
  {
    name: 'Dümptener Hof',
    formattedAddress: 'Dümptener Hof, Mellinghofer Straße 319, 45475 Mülheim an der Ruhr, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.duemptener-hof.de/',
  },
  {
    name: 'In Hostel Veritas',
    formattedAddress: 'In Hostel Veritas, Essener Straße 259, 46047 Oberhausen, Germany',
    accommodationType: 'HOSTEL',
    file: 'Oberhausen - Essener Straße - Zeche Oberhausen - Torhäuser 03 ies.jpg',
    website: 'https://www.in-hostel-veritas.de/',
  },
  {
    name: 'Just Stay',
    formattedAddress: 'Just Stay, Mellinghofer Straße 277, 45475 Mülheim an der Ruhr, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.juststay.de/hotel-muelheim',
  },
  {
    name: 'Holiday Inn Express Oberhausen',
    formattedAddress: 'Holiday Inn Express Oberhausen, Centroallee 266, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ihg.com/holidayinnexpress/hotels/gb/en/oberhausen/zoyct/hoteldetail',
  },
  {
    name: 'Kämpgens Hof',
    formattedAddress: 'Kämpgens Hof, Denkhauser Höfe 46, 45475 Mülheim an der Ruhr, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'B&B Hotels',
    formattedAddress: 'B&B Hotels, Brammenring 119, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: 'B^B Hotel am CentrO Oberhausen - panoramio.jpg',
    website: 'https://www.hotel-bb.com/de/hotel/oberhausen-am-centro',
  },
  {
    name: 'Super 8',
    formattedAddress: 'Super 8, Brammenring 111, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website:
      'https://www.wyndhamhotels.com/de-de/super-8/oberhausen-deutschland/super-8-oberhausen',
  },
  {
    name: 'Raffelberger Hof',
    formattedAddress: 'Raffelberger Hof, Akazienallee 19, 45478 Mülheim an der Ruhr, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Mölleckens Altes Zollhaus',
    formattedAddress:
      'Mölleckens Altes Zollhaus, Duisburger Straße 239, 45478 Mülheim an der Ruhr, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.moellecken.de/hoteldbacab3c',
  },
  {
    name: 'Zum weißen Hirsch',
    formattedAddress: 'Zum weißen Hirsch, Biefangstraße 1, 46149 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Saxx Hotel "Am Theater Karree"',
    formattedAddress: 'Saxx Hotel "Am Theater Karree", Bahnhofstraße 7, 58095 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'SAXX Hotel Hagen.jpg',
    website: 'https://www.saxx-hotelgroup.com/hotel-hagen/',
  },
  {
    name: 'Hotel Lex',
    formattedAddress: 'Hotel Lex, Humboldtstraße 3, 58095 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel Lex Hagen.jpg',
    website: 'https://www.hotellex.de/',
  },
  {
    name: 'City Hotel Deutsches Haus',
    formattedAddress: 'City Hotel Deutsches Haus, Bahnhofstraße 35, 58095 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'City Hotel Deutsches Haus.jpg',
    website: 'https://www.cityhotel-celina.com/',
  },
  {
    name: 'Hotel Art Ambiente',
    formattedAddress: 'Hotel Art Ambiente, Hugo-Preuß-Straße 7, 58095 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Amical Hotel',
    formattedAddress: 'Amical Hotel, Am Hauptbahnhof 3b, 58089 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Amical Hotel Hagen.jpg',
    website: 'https://www.amicalhotel-hagen.de/de-DE/homepage',
  },
  {
    name: 'Mercure Hotel',
    formattedAddress: 'Mercure Hotel, Wasserloses Tal 4, 58093 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hagen, Mercure Hotel.jpg',
    website: 'https://all.accor.com/hotel/2922/index.de.shtml',
  },
  {
    name: 'Bürgerkrug',
    formattedAddress: 'Bürgerkrug, Werdestraße 2, 58089 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Samtpfötchen Hotel',
    formattedAddress: 'Samtpfötchen Hotel, Eugen-Richter-Straße 36, 58089 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Waldlust',
    formattedAddress: 'Waldlust, Pelmkestraße 111, 58089 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hagen, Waldlust.jpg',
    website: 'https://waldlust1889.de/',
  },
  {
    name: 'DJH Jugendherberge Hagen',
    formattedAddress: 'DJH Jugendherberge Hagen, Eppenhauser Straße 65a, 58093 Hagen, Germany',
    accommodationType: 'HOSTEL',
    file: 'Jugendherberge Hagen.jpg',
    website: 'https://www.jugendherberge.de/jugendherbergen/hagen/',
  },
  {
    name: 'Waldlust Gästehaus',
    formattedAddress: 'Waldlust Gästehaus, Pelmkestraße 115, 58089 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://waldlust1889.de/',
  },
  {
    name: 'Pension Zur Heide',
    formattedAddress: 'Pension Zur Heide, Zur Heide 31, 58097 Hagen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Beckmann auf der Heide',
    formattedAddress: 'Beckmann auf der Heide, Berchumer Straße 6, 58093 Hagen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Campus Hotel',
    formattedAddress: 'Campus Hotel, Feithstraße 131, 58097 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hagen, Feithstraße 129-131.jpg',
    website: 'https://www.campushotel.de/',
  },
  {
    name: "Panoramahotel Auf'm Kamp",
    formattedAddress: "Panoramahotel Auf'm Kamp, Selbecker Stieg 26, 58091 Hagen, Germany",
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Haus Teimann',
    formattedAddress: 'Haus Teimann, Eppenhauser Straße 195, 58093 Hagen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Birkenhof',
    formattedAddress: 'Birkenhof, Birkenstraße, 58099 Hagen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Quartier 82 by ARCADEON',
    formattedAddress: 'Quartier 82 by ARCADEON, Berchumer Straße 82, 58093 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hagen-Halden, Berchumer Straße 82.jpg',
    website: 'https://www.arcadeon.de/zimmer-kategorien/quartier82/',
  },
  {
    name: 'Haus Schürmann',
    formattedAddress: 'Haus Schürmann, Hagener Straße 12, 58099 Hagen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Arcadeon',
    formattedAddress: 'Arcadeon, Lennestraße 91, 58093 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.arcadeon.de/',
  },
  {
    name: 'Jugendgästehaus Marienhof',
    formattedAddress: 'Jugendgästehaus Marienhof, Brunsbecke 5, 58091 Hagen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: 'https://www.marienhof-hagen.de/jugendgaestehaus/',
  },
  {
    name: 'Zweibrücker Hof',
    formattedAddress: 'Zweibrücker Hof 4, 58313 Herdecke, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://riepe.com/herdecke/',
  },
  {
    name: 'Jugendgästehaus Holthausen',
    formattedAddress: 'Jugendgästehaus Holthausen, Holthauser Straße 67, 58093 Hagen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: null,
  },
  {
    name: 'Ferienwohnungen am Harkortsee',
    formattedAddress: 'Ferienwohnungen am Harkortsee, Werdringen 3, 58089 Hagen, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
];

it.each(oberhausenHagenInventory)(
  'matches the Oberhausen and Hagen inventory for $name',
  ({ file, website, ...record }) => {
    const stay = { ...hotel, ...record };
    expect(curatedExteriorFile(stay, 'DE')).toBe(file);
    expect(curatedStayWebsite(stay, 'DE')).toBe(website);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

const oberhausenHagenWrongIdentities = oberhausenHagenInventory
  .filter(({ website }) => website)
  .flatMap(
    ({
      name,
      formattedAddress,
      accommodationType,
      provider,
      externalId,
      reviewedStreet,
      reviewedPostalCode,
    }) => {
      const parts = formattedAddress.split(', ');
      const prefix = parts.length === 4 ? [parts.shift()] : [];
      const [civicAddress, locality, country] = parts;
      const street = reviewedStreet ?? civicAddress.replace(/ \d+(?:-\d+)?[a-z]?$/u, '');
      const addressWith = (civic, city = locality) => [...prefix, civic, city, country].join(', ');
      const changes = [
        { name: 'Unverified property of the same brand' },
        { formattedAddress: addressWith(`${street} 999`) },
        { formattedAddress: addressWith(civicAddress, '99999 Berlin') },
        { formattedAddress: addressWith('Unrelated Straße 17') },
        { accommodationType: accommodationType === 'HOTEL' ? 'HOSTEL' : 'HOTEL' },
      ];
      if (reviewedStreet) {
        changes.push(
          { provider: 'different-provider' },
          { externalId: 'different-supplier-property' },
          { externalId: null },
          { formattedAddress: addressWith(street, locality.replace(reviewedPostalCode, '99999')) },
          { formattedAddress: addressWith(`${street}, 999`) },
        );
      } else {
        changes.push({ formattedAddress: addressWith(street) });
      }
      return changes.map((change) => ({
        name,
        formattedAddress,
        accommodationType,
        provider,
        externalId,
        change,
      }));
    },
  );

it.each(oberhausenHagenWrongIdentities)(
  'rejects incorrect Oberhausen or Hagen identity for $name: $change',
  ({ change, ...record }) => {
    const stay = { ...hotel, ...record, ...change };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'In Hostel Veritas',
    formattedAddress: 'In Hostel Veritas, Essener Straße 259, 46047 Oberhausen, Germany',
    accommodationType: 'HOSTEL',
    file: 'Oberhausen - Essener Straße - Zeche Oberhausen - Torhäuser 03 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: 'b/b3',
  },
  {
    name: 'B&B Hotels',
    formattedAddress: 'B&B Hotels, Brammenring 119, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: 'B^B Hotel am CentrO Oberhausen - panoramio.jpg',
    author: 'giggel',
    license: 'CC BY 3.0',
    licensePath: 'by/3.0',
    directory: '4/40',
    attribution: 'giggel',
  },
  {
    name: 'Saxx Hotel "Am Theater Karree"',
    formattedAddress: 'Saxx Hotel "Am Theater Karree", Bahnhofstraße 7, 58095 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'SAXX Hotel Hagen.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: 'f/fc',
  },
  {
    name: 'Hotel Lex',
    formattedAddress: 'Hotel Lex, Humboldtstraße 3, 58095 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hotel Lex Hagen.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: 'e/eb',
  },
  {
    name: 'City Hotel Deutsches Haus',
    formattedAddress: 'City Hotel Deutsches Haus, Bahnhofstraße 35, 58095 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'City Hotel Deutsches Haus.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '2/29',
  },
  {
    name: 'Amical Hotel',
    formattedAddress: 'Amical Hotel, Am Hauptbahnhof 3b, 58089 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Amical Hotel Hagen.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '7/7c',
  },
  {
    name: 'Mercure Hotel',
    formattedAddress: 'Mercure Hotel, Wasserloses Tal 4, 58093 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hagen, Mercure Hotel.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY 4.0',
    licensePath: 'by/4.0',
    directory: 'e/e7',
  },
  {
    name: 'Waldlust',
    formattedAddress: 'Waldlust, Pelmkestraße 111, 58089 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hagen, Waldlust.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: 'e/eb',
  },
  {
    name: 'DJH Jugendherberge Hagen',
    formattedAddress: 'DJH Jugendherberge Hagen, Eppenhauser Straße 65a, 58093 Hagen, Germany',
    accommodationType: 'HOSTEL',
    file: 'Jugendherberge Hagen.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '2/27',
  },
  {
    name: 'Campus Hotel',
    formattedAddress: 'Campus Hotel, Feithstraße 131, 58097 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hagen, Feithstraße 129-131.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '8/85',
  },
  {
    name: 'Quartier 82 by ARCADEON',
    formattedAddress: 'Quartier 82 by ARCADEON, Berchumer Straße 82, 58093 Hagen, Germany',
    accommodationType: 'HOTEL',
    file: 'Hagen-Halden, Berchumer Straße 82.jpg',
    author: 'Bärwinkel,Klaus',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: '8/82',
  },
])(
  'checks the reviewed Oberhausen or Hagen Commons credit for $name',
  async ({
    name,
    formattedAddress,
    accommodationType,
    file,
    author,
    license,
    licensePath,
    directory,
    attribution,
  }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: `<a>${author}</a>` },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
            ...(attribution ? { Attribution: { value: attribution } } : {}),
            Restrictions: { value: '' },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it('keeps the Waldlust main hotel separate from the guesthouse', () => {
  const guesthouse = {
    ...hotel,
    name: 'Waldlust Gästehaus',
    formattedAddress: 'Pelmkestraße 115, 58089 Hagen, Germany',
  };
  expect(curatedExteriorFile(guesthouse, 'DE')).toBeNull();
  expect(curatedStayWebsite(guesthouse, 'DE')).toBe('https://waldlust1889.de/');
  expect(curatedExteriorFile({ ...guesthouse, name: 'Waldlust' }, 'DE')).toBeNull();
});

it('keeps Quartier 82 apart from the main ARCADEON hotel', () => {
  const main = {
    ...hotel,
    name: 'Arcadeon',
    formattedAddress: 'Lennestraße 91, 58093 Hagen, Germany',
  };
  const branch = {
    ...hotel,
    name: 'Quartier 82 by ARCADEON',
    formattedAddress: 'Berchumer Straße 82, 58093 Hagen, Germany',
  };
  expect(curatedExteriorFile(main, 'DE')).toBeNull();
  expect(curatedExteriorFile(branch, 'DE')).toBe('Hagen-Halden, Berchumer Straße 82.jpg');
  expect(
    curatedExteriorFile({ ...main, formattedAddress: branch.formattedAddress }, 'DE'),
  ).toBeNull();
  expect(
    curatedExteriorFile({ ...branch, formattedAddress: main.formattedAddress }, 'DE'),
  ).toBeNull();
});

const solingenRemscheidInventory = [
  {
    name: 'Goldener Löwe',
    formattedAddress: 'Goldener Löwe, Heinestraße 2, 42651 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Blade Solingen',
    formattedAddress: 'Blade Solingen, Teschestraße 34, 42655 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: 'SG H+Hotel KSG 5027 pK.jpg',
    website: 'https://www.ihg.com/holiday-inn-the-niu/hotels/gb/en/solingen/ziozl/hoteldetail',
  },
  {
    name: 'Natturfreundehaus Theegarten',
    formattedAddress: 'Natturfreundehaus Theegarten, Zedernweg 26a, 42651 Solingen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: 'https://www.naturfreundehaus-theegarten.de/zimmer.html',
  },
  {
    name: 'Hotel - Pension Schlafpunkt GmbH Solingen',
    formattedAddress:
      'Hotel - Pension Schlafpunkt GmbH Solingen, Peter-Rasspe-Straße 8, 42651 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website:
      'https://www.schlafpunkt.de/standort-solingen-bei-duesseldorf-und-wuppertal/zimmer/faq-solingen/',
  },
  {
    name: 'JustStay',
    formattedAddress: 'JustStay, Focher Straße 82, 42719 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.juststay.de/en/hotel-solingen-2',
  },
  {
    name: 'Hotel Hölscher',
    formattedAddress: 'Hotel Hölscher, Friedrich-Ebert-Straße 71, 42719 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotelhoelschersolingen.de/',
  },
  {
    name: 'Hotel Landhaus Schmalzgrube',
    formattedAddress:
      'Hotel Landhaus Schmalzgrube, Mangenberger Straße 356, 42655 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://landhausschmalzgrube.de/',
  },
  {
    name: 'Appartementhaus Sudberg',
    formattedAddress:
      'Appartementhaus Sudberg, Teschensudberger Straße 3, 42349 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Naturfreundehaus Am Hülsberg',
    formattedAddress: 'Naturfreundehaus Am Hülsberg, Greuel 27, 42349 Wuppertal, Germany',
    accommodationType: 'COTTAGE',
    file: null,
    website: null,
  },
  {
    name: 'Naturfreundehaus Holzerbachtal',
    formattedAddress: 'Naturfreundehaus Holzerbachtal, Eipaßstraße 25b, 42719 Solingen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: 'https://naturfreundehaus-holzerbachtal.de/',
  },
  {
    name: 'Casa Pedro',
    formattedAddress: 'Casa Pedro, In der Freiheit 42, 42653 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Gräfrather Hof',
    formattedAddress: 'Gräfrather Hof, In der Freiheit 48, 42653 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: 'Solingen-Gräfrath Historischer Ortskern C 29.JPG',
    website: 'https://www.hotel-graefratherhof.de/',
  },
  {
    name: 'Zur Post',
    formattedAddress: 'Zur Post, Gräfrather Markt 1, 42653 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: 'Solingen-Gräfrath Historischer Ortskern C 42.JPG',
    website: 'https://www.hotel-graefratherhof.de/',
  },
  {
    name: 'hotel trafohaus',
    formattedAddress: 'hotel trafohaus, Garnisonstraße 26, 42653 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: 'Solingen-Gräfrath Historischer Ortskern A 16.JPG',
    website: null,
  },
  {
    name: 'Jugendherberge Solingen-Gräfrath',
    formattedAddress:
      'Jugendherberge Solingen-Gräfrath, Flockertsholzer Weg 10, 42653 Solingen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: null,
  },
  {
    name: 'Waldhaus Pfaffenberg',
    formattedAddress: 'Waldhaus Pfaffenberg, Pfaffenberg 65, 42659 Solingen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel zur Post',
    formattedAddress: 'Hotel zur Post, Hauptstraße, 42349 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel zur Post',
    formattedAddress: 'Hotel zur Post, Hauptstraße 51a, 42349 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Biologische Station Waldschule',
    formattedAddress: 'Biologische Station Waldschule, Strohnerhöh 1, 42659 Solingen, Germany',
    accommodationType: 'HOSTEL',
    file: null,
    website: null,
  },
  {
    name: 'Home Hotel Haan',
    formattedAddress: 'Home Hotel Haan, Schallbruch 15, 42781 Haan, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.stargaze-hotels.de/alle-hotels/Haan---Home-Hotel/Anfahrt-und-Kontakt/',
  },
  {
    name: 'Kempe Komfort plus',
    formattedAddress: 'Kempe Komfort plus, Caspersbroicher Weg 3, 42697 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://kempehotels.de/en/osolingen-en',
  },
  {
    name: 'B & B Hotel',
    formattedAddress: 'B & B Hotel, Kamper Straße 18, 42699 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/solingen',
  },
  {
    name: 'Haaner Hof',
    formattedAddress: 'Haaner Hof, Elberfelder Straße 239, 42781 Haan, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://haaner-hof.de/',
  },
  {
    name: 'Hotel im Park',
    formattedAddress: 'Hotel im Park, Nordstraße 26-28, 42781 Haan, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotel-im-park-haan.de/',
  },
  {
    name: 'mk hotel remscheid',
    formattedAddress: 'mk hotel remscheid, Bismarckstraße 39, 42853 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.mkhospitality.de/location/remscheid/en',
  },
  {
    name: 'Noll',
    formattedAddress: 'Noll, Alleestraße 85, 42853 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Boutique Hotel Liman',
    formattedAddress: 'Boutique Hotel Liman, Engelbertstraße 5, 42859 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://boutiquehotel-liman.de/',
  },
  {
    name: 'Bergisches Haus - Ferienwohnungen in Remscheid',
    formattedAddress:
      'Bergisches Haus - Ferienwohnungen in Remscheid, Haddenbacher Straße 157, 42855 Remscheid, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
  {
    name: 'Alt-Remscheid, Ferienwohnung',
    formattedAddress:
      'Alt-Remscheid, Ferienwohnung, Haddenbacher Straße 163, 42855 Remscheid, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel König',
    formattedAddress: 'Hotel König, Stockder Straße 31, 42857 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://koenig-remscheid.de/',
  },
  {
    name: 'Holiday Inn Express',
    formattedAddress: 'Holiday Inn Express, Lenneper Straße 164, 42855 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ihg.com/holidayinnexpress/hotels/gb/en/remscheid/zpnrc/hoteldetail',
  },
  {
    name: 'Ascot Hotel',
    formattedAddress: 'Ascot Hotel, Hastener Straße 100-102, 42855 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ascothotel.de/en/start.html',
  },
  {
    name: 'Wanderheim des SGV Wuppertal',
    formattedAddress: 'Wanderheim des SGV Wuppertal, Diepmannsbach 4a, 42899 Remscheid, Germany',
    accommodationType: 'OTHER',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Essential by Dorint',
    formattedAddress: 'Hotel Essential by Dorint, Jägerwald 4, 42897 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Serways Hotel Remscheid',
    formattedAddress: 'Serways Hotel Remscheid, Talsperre 1, 42859 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Motel Remscheid',
    formattedAddress: 'Motel Remscheid, Talsperre, 42929 Remscheid, Germany',
    accommodationType: 'OTHER',
    file: null,
    website: null,
  },
  {
    name: 'Appartementhaus Sudberg',
    formattedAddress:
      'Appartementhaus Sudberg, Teschensudberger Straße 3, 42349 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Alt-Lennep',
    formattedAddress: 'Hotel Alt-Lennep, Kölner Straße 93a, 42897 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Wuppertaler Hof',
    formattedAddress: 'Wuppertaler Hof, Lüttringhauser Straße 34, 42897 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-wuppertaler-hof.de/',
  },
  {
    name: 'Ferienwohnung der Familie Platte',
    formattedAddress:
      'Ferienwohnung der Familie Platte, Vorm Eickerberg 2, 42929 Wermelskirchen, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
  {
    name: 'Poststraße 10',
    formattedAddress: 'Poststraße 10, 42897 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Restaurant Kromberg',
    formattedAddress: 'Hotel Restaurant Kromberg, Kreuzbergstraße 24, 42899 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-kromberg.de/',
  },
  {
    name: 'Hotel Restaurant Fischer',
    formattedAddress: 'Hotel Restaurant Fischer, Lüttringhauser Straße, 42899 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.fischer-hotel.de/',
    provider: 'geoapify',
    externalId:
      '5177e73f5a52fc1c4059eaf8799d1e9a4940f00103f901f64e429d00000000920318486f74656c2052657374617572616e742046697363686572',
    reviewedStreet: 'Lüttringhauser Straße',
    reviewedPostalCode: '42899',
  },
  {
    name: 'Berliner Hof',
    formattedAddress: 'Berliner Hof, Mollplatz 1, 42897 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: 'Remscheid Lennep - Mollplatz01Berliner Hof 03 ies.jpg',
    website: 'https://www.berlinerhof-remscheid.de/',
  },
  {
    name: 'Zum Schwanen',
    formattedAddress: 'Zum Schwanen, Schwanen 1, 42929 Wermelskirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://zumschwanen.com/en/contact/',
  },
  {
    name: 'Naturfreundehaus Am Hülsberg',
    formattedAddress: 'Naturfreundehaus Am Hülsberg, Greuel 27, 42349 Wuppertal, Germany',
    accommodationType: 'COTTAGE',
    file: null,
    website: null,
  },
  {
    name: 'Quellenweg',
    formattedAddress: 'Quellenweg, 42929 Wermelskirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel zur Post',
    formattedAddress: 'Hotel zur Post, Hauptstraße, 42349 Wuppertal, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
];

it.each(solingenRemscheidInventory)(
  'matches the Solingen and Remscheid inventory for $name',
  ({ file, website, ...record }) => {
    const stay = { ...hotel, ...record };
    expect(curatedExteriorFile(stay, 'DE')).toBe(file);
    expect(curatedStayWebsite(stay, 'DE')).toBe(website);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

const solingenRemscheidWrongIdentities = solingenRemscheidInventory
  .filter(({ website, file }) => website || file)
  .flatMap(
    ({
      name,
      formattedAddress,
      accommodationType,
      provider,
      externalId,
      reviewedStreet,
      reviewedPostalCode,
    }) => {
      const parts = formattedAddress.split(', ');
      const prefix = parts.length === 4 ? [parts.shift()] : [];
      const [civicAddress, locality, country] = parts;
      const street = reviewedStreet ?? civicAddress.replace(/ \d+(?:-\d+)?[a-z]?$/u, '');
      const addressWith = (civic, city = locality) => [...prefix, civic, city, country].join(', ');
      const changes = [
        { name: 'Unverified property of the same brand' },
        { formattedAddress: addressWith(`${street} 999`) },
        { formattedAddress: addressWith(civicAddress, '99999 Berlin') },
        { formattedAddress: addressWith('Unrelated Straße 17') },
        { accommodationType: accommodationType === 'HOTEL' ? 'HOSTEL' : 'HOTEL' },
      ];
      if (reviewedStreet) {
        changes.push(
          { provider: 'different-provider' },
          { externalId: 'different-supplier-property' },
          { externalId: null },
          { formattedAddress: addressWith(street, locality.replace(reviewedPostalCode, '99999')) },
          { formattedAddress: addressWith(`${street}, 999`) },
        );
      } else {
        changes.push({ formattedAddress: addressWith(street) });
      }
      return changes.map((change) => ({
        name,
        formattedAddress,
        accommodationType,
        provider,
        externalId,
        change,
      }));
    },
  );

it.each(solingenRemscheidWrongIdentities)(
  'rejects incorrect Solingen or Remscheid identity for $name: $change',
  ({ change, ...record }) => {
    const stay = { ...hotel, ...record, ...change };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'Blade Solingen',
    formattedAddress: 'Blade Solingen, Teschestraße 34, 42655 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: 'SG H+Hotel KSG 5027 pK.jpg',
    author: 'Petra Klawikowski',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '9/92',
  },
  {
    name: 'Gräfrather Hof',
    formattedAddress: 'Gräfrather Hof, In der Freiheit 48, 42653 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: 'Solingen-Gräfrath Historischer Ortskern C 29.JPG',
    author: 'Atamari',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: 'a/aa',
  },
  {
    name: 'Zur Post',
    formattedAddress: 'Zur Post, Gräfrather Markt 1, 42653 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: 'Solingen-Gräfrath Historischer Ortskern C 42.JPG',
    author: 'Atamari',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '1/19',
  },
  {
    name: 'hotel trafohaus',
    formattedAddress: 'hotel trafohaus, Garnisonstraße 26, 42653 Solingen, Germany',
    accommodationType: 'HOTEL',
    file: 'Solingen-Gräfrath Historischer Ortskern A 16.JPG',
    author: 'Atamari',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: 'a/a8',
  },
  {
    name: 'Berliner Hof',
    formattedAddress: 'Berliner Hof, Mollplatz 1, 42897 Remscheid, Germany',
    accommodationType: 'HOTEL',
    file: 'Remscheid Lennep - Mollplatz01Berliner Hof 03 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '0/09',
  },
])(
  'checks the reviewed Solingen or Remscheid Commons credit for $name',
  async ({
    name,
    formattedAddress,
    accommodationType,
    file,
    author,
    license,
    licensePath,
    directory,
    attribution,
  }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: `<a>${author}</a>` },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
            ...(attribution ? { Attribution: { value: attribution } } : {}),
            Restrictions: { value: '' },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it('keeps the historic Gräfrather Hof main house distinct from its Hotel Zur Post branch', () => {
  const main = {
    ...hotel,
    name: 'Gräfrather Hof',
    formattedAddress: 'In der Freiheit 48, 42653 Solingen, Germany',
  };
  const branch = {
    ...hotel,
    name: 'Zur Post',
    formattedAddress: 'Gräfrather Markt 1, 42653 Solingen, Germany',
  };
  expect(curatedExteriorFile(main, 'DE')).toBe('Solingen-Gräfrath Historischer Ortskern C 29.JPG');
  expect(curatedExteriorFile(branch, 'DE')).toBe(
    'Solingen-Gräfrath Historischer Ortskern C 42.JPG',
  );
  expect(
    curatedExteriorFile({ ...main, formattedAddress: branch.formattedAddress }, 'DE'),
  ).toBeNull();
  expect(
    curatedExteriorFile({ ...branch, formattedAddress: main.formattedAddress }, 'DE'),
  ).toBeNull();
  expect(
    curatedStayWebsite({ ...main, formattedAddress: branch.formattedAddress }, 'DE'),
  ).toBeNull();
  expect(
    curatedStayWebsite({ ...branch, formattedAddress: main.formattedAddress }, 'DE'),
  ).toBeNull();
});

it('accepts a fully addressed Fischer hotel without a supplier-specific missing-civic exception', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Restaurant Fischer',
    formattedAddress: 'Lüttringhauser Straße 131, 42899 Remscheid, Germany',
    provider: 'different-provider',
    externalId: 'independent-property',
  };
  expect(curatedStayWebsite(stay, 'DE')).toBe('https://www.fischer-hotel.de/');
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
});

const bottropRecklinghausenInventory = [
  {
    name: 'Ramada by Wyndham Bottrop',
    formattedAddress: 'Ramada by Wyndham Bottrop, Paßstraße 6, 46236 Bottrop, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.wyndhamhotels.com/en-uk/ramada/bottrop-germany/ramada-by-wyndham-bottrop',
  },
  {
    name: 'Hotel Nike',
    formattedAddress: 'Hotel Nike, Prosperstraße 49, 46236 Bottrop, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotel-nike-haus-wessels.de/',
  },
  {
    name: 'Hotel Brauhaus',
    formattedAddress: 'Hotel Brauhaus, Gladbecker Straße 78, 46236 Bottrop, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'An der Hasenhegge 42',
    formattedAddress: 'An der Hasenhegge 42, 46238 Bottrop, Germany',
    accommodationType: 'SHORT_TERM_RENTAL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Rhein-Ruhr',
    formattedAddress: 'Hotel Rhein-Ruhr, Essener Straße, 46242 Bottrop, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Große Wilde',
    formattedAddress: 'Große Wilde, Gladbecker Straße 207, 46240 Bottrop, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-grosse-wilde.de/',
  },
  {
    name: 'chillten Bottrop',
    formattedAddress: 'chillten Bottrop, Gungstraße 3, 46240 Bottrop, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.chillten.de/',
  },
  {
    name: 'Parkhotel Oberhausen',
    formattedAddress: 'Parkhotel Oberhausen, Teutoburger Straße 156, 46119 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: 'Best Western Park Hotel Oberhausen - panoramio.jpg',
    website: 'https://parkhotel-oberhausen.de/en/',
  },
  {
    name: 'BonnaNotte',
    formattedAddress: 'BonnaNotte, Donnerstraße 110, 45357 Essen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.bonnanotte.de/kontakt.php',
  },
  {
    name: 'Mitten im Pott',
    formattedAddress: 'Mitten im Pott, Braukstraße, 46238 Bottrop, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Super 8',
    formattedAddress: 'Super 8, Brammenring 111, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website:
      'https://www.wyndhamhotels.com/de-de/super-8/oberhausen-deutschland/super-8-oberhausen',
  },
  {
    name: 'B&B Hotels',
    formattedAddress: 'B&B Hotels, Brammenring 119, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: 'B^B Hotel am CentrO Oberhausen - panoramio.jpg',
    website: 'https://www.hotel-bb.com/de/hotel/oberhausen-am-centro',
  },
  {
    name: 'van der Valk',
    formattedAddress: 'van der Valk, Bohmertstraße 333, 45964 Gladbeck, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://gladbeck.vandervalk.de/en/',
  },
  {
    name: 'Leckebusch GmbH',
    formattedAddress: 'Leckebusch GmbH, Sulterkamp 54, 45356 Essen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.kfz-zulassung.de/hotelservice/',
  },
  {
    name: 'Holiday Inn Express Oberhausen',
    formattedAddress: 'Holiday Inn Express Oberhausen, Centroallee 266, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ihg.com/holidayinnexpress/hotels/gb/en/oberhausen/zoyct/hoteldetail',
  },
  {
    name: 'In Hostel Veritas',
    formattedAddress: 'In Hostel Veritas, Essener Straße 259, 46047 Oberhausen, Germany',
    accommodationType: 'HOSTEL',
    file: 'Oberhausen - Essener Straße - Zeche Oberhausen - Torhäuser 03 ies.jpg',
    website: 'https://www.in-hostel-veritas.de/',
  },
  {
    name: 'Hotel Oberhausen Neue Mitte',
    formattedAddress: 'Hotel Oberhausen Neue Mitte, Centroallee 280, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website:
      'https://www.melia.com/de/hotels/deutschland/oberhausen/hotel-oberhausen-neue-mitte-by-melia',
  },
  {
    name: "Alexei's Hotel",
    formattedAddress: "Alexei's Hotel, Hafenstraße 21, 45356 Essen, Germany",
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Gimken Landhaushotel',
    formattedAddress: 'Gimken Landhaushotel, Schloßstraße 182, 45355 Essen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotelgimken.de/',
  },
  {
    name: 'Hotel am Schloss Borbeck',
    formattedAddress: 'Hotel am Schloss Borbeck, Borbecker Straße 180, 45355 Essen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotel-am-schloss-borbeck.de/103/kontakt',
  },
  {
    name: 'Hotel am Schlosspark',
    formattedAddress: 'Hotel am Schlosspark, Borbecker Straße 183, 45355 Essen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://hotelamschlosspark.com/',
  },
  {
    name: 'Goalfever',
    formattedAddress: 'Goalfever, Heßlerstraße 37, 45329 Essen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'LiRo Hotel',
    formattedAddress: 'LiRo Hotel, Mellinghofer Straße 172, 46047 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.liro-hotels.com/standorte/oberhausen/',
  },
  {
    name: 'Haus Kleimann-Reuer',
    formattedAddress: 'Haus Kleimann-Reuer, Hegestraße 89, 45966 Gladbeck, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Albers',
    formattedAddress: 'Hotel Albers, Markt 3, 45657 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: 'Recklinghausen Markt 2019.jpg',
    website: 'https://www.hotel-albers.net/',
  },
  {
    name: 'Holiday Inn Express',
    formattedAddress: 'Holiday Inn Express, Herrenstraße 8, 45657 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ihg.com/holidayinnexpress/hotels/de/de/recklinghausen/zplmt/hoteldetail',
  },
  {
    name: 'Aspire Palais Recklinghausen',
    formattedAddress:
      'Aspire Palais Recklinghausen, Löhrhofstraße 8, 45657 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.gsh-hotels.com/en/recklinghausen-aspire-palais/',
  },
  {
    name: 'Zum Grafenwall',
    formattedAddress: 'Zum Grafenwall, Grafenwall 11, 45657 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Parkhotel Engelsburg',
    formattedAddress: 'Parkhotel Engelsburg, Augustinessenstraße 10, 45657 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: 'Engelsburg Recklinghausen NOR.JPG',
    website: 'https://www.parkhotel-engelsburg.de/',
  },
  {
    name: 'Hotel am Quellberg',
    formattedAddress: 'Hotel am Quellberg, Holunderweg 5, 45665 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.hotel-am-quellberg.de/',
  },
  {
    name: 'Gästehaus Alte Schule',
    formattedAddress: 'Gästehaus Alte Schule, Bockholter Straße 385, 45659 Recklinghausen, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Schneider in der Ried',
    formattedAddress: 'Schneider in der Ried, Backumer Straße 459, 45701 Herten, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Hotel am Schlosspark',
    formattedAddress: 'Hotel am Schlosspark, Resser Weg 36, 45699 Herten, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.akzent.de/hotels/hotel-am-schlosspark-herten',
  },
  {
    name: 'PLAZA Hotelgroup GmbH',
    formattedAddress: 'PLAZA Hotelgroup GmbH, Hellbachstraße 105, 45661 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'PLAZA INN Recklinghausen',
    formattedAddress:
      'PLAZA INN Recklinghausen, Hochlarmarkstraße 66, 45661 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://plazahotels.de/en/hotels/hotel-recklinghausen',
  },
  {
    name: 'Hotel Stimbergpark',
    formattedAddress: 'Hotel Stimbergpark, Am Stimbergpark 78, 45739 Oer-Erkenschwick, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Pension Kühler',
    formattedAddress: 'Pension Kühler, Schulstraße 33, 45770 Marl, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'Hotel & Gastropark Loemühle',
    formattedAddress: 'Hotel & Gastropark Loemühle, Loemühlenweg 221, 45770 Marl, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.loemuehle.com/kontakt.html',
  },
  {
    name: 'Haus Haard',
    formattedAddress: 'Haus Haard, Haardgrenzweg 338, 45739 Oer-Erkenschwick, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.haus-haard.de/hotel_ggmbh.php',
  },
  {
    name: 'Gasthaus Benke',
    formattedAddress: 'Gasthaus Benke, Horneburger Straße 38, 45711 Datteln, Germany',
    accommodationType: 'GUEST_HOUSE',
    file: null,
    website: null,
  },
  {
    name: 'mc motel.de',
    formattedAddress: 'mc motel.de, Marie-Curie-Straße 9, 45772 Marl, Germany',
    accommodationType: 'OTHER',
    file: null,
    website: null,
  },
  {
    name: 'Europäischer Hof',
    formattedAddress: 'Europäischer Hof, Ewaldstraße 79, 45892 Gelsenkirchen, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Bahnhofstraße 160',
    formattedAddress: 'Bahnhofstraße 160, 44629 Herne, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'RuhrstadtARENA Hotel',
    formattedAddress: 'RuhrstadtARENA Hotel, Sodinger Straße 561a, 44628 Herne, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://www.ruhrstadtarena-hotel.de/',
  },
  {
    name: 'Hotel Haus Alt Westerholt',
    formattedAddress: 'Hotel Haus Alt Westerholt, Schloßstraße 16, 45701 Herten, Germany',
    accommodationType: 'HOTEL',
    file: 'Herten Westerholt - Schloßstraße16Hotel Alt Westerholt 01 ies.jpg',
    website: 'https://www.layout.restaurant-alt-westerholt.de/kontakt_anfahrt.php',
  },
  {
    name: 'Hotel Schloss Westerholt',
    formattedAddress: 'Hotel Schloss Westerholt, Schloßstraße 1, 45701 Herten, Germany',
    accommodationType: 'HOTEL',
    file: 'Herten Westerholt - Schloßstraße - Schloss 07 ies.jpg',
    website: 'https://www.schlosshotelwesterholt.de/kontakt/',
  },
  {
    name: 'Annette Ohlsen',
    formattedAddress: 'Annette Ohlsen, Sedanstraße 3, 44629 Herne, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: null,
  },
  {
    name: 'Hotel Jägerhof',
    formattedAddress: 'Hotel Jägerhof, Vinckestraße 1, 44623 Herne, Germany',
    accommodationType: 'HOTEL',
    file: null,
    website: 'https://jaegerhof-hotel.de/',
  },
];

it.each(bottropRecklinghausenInventory)(
  'matches the Bottrop and Recklinghausen inventory for $name',
  ({ file, website, ...record }) => {
    const stay = { ...hotel, ...record };
    expect(curatedExteriorFile(stay, 'DE')).toBe(file);
    expect(curatedStayWebsite(stay, 'DE')).toBe(website);
    expect(curatedExteriorFile(stay, 'AT')).toBeNull();
    expect(curatedStayWebsite(stay, 'AT')).toBeNull();
  },
);

const bottropRecklinghausenWrongIdentities = bottropRecklinghausenInventory
  .filter(({ website, file }) => website || file)
  .flatMap(
    ({
      name,
      formattedAddress,
      accommodationType,
      provider,
      externalId,
      reviewedStreet,
      reviewedPostalCode,
    }) => {
      const parts = formattedAddress.split(', ');
      const prefix = parts.length === 4 ? [parts.shift()] : [];
      const [civicAddress, locality, country] = parts;
      const street = reviewedStreet ?? civicAddress.replace(/ \d+(?:-\d+)?[a-z]?$/u, '');
      const addressWith = (civic, city = locality) => [...prefix, civic, city, country].join(', ');
      const changes = [
        { name: 'Unverified property of the same brand' },
        { formattedAddress: addressWith(`${street} 999`) },
        { formattedAddress: addressWith(civicAddress, '99999 Berlin') },
        { formattedAddress: addressWith('Unrelated Straße 17') },
        { accommodationType: accommodationType === 'HOTEL' ? 'HOSTEL' : 'HOTEL' },
      ];
      if (reviewedStreet) {
        changes.push(
          { provider: 'different-provider' },
          { externalId: 'different-supplier-property' },
          { externalId: null },
          { formattedAddress: addressWith(street, locality.replace(reviewedPostalCode, '99999')) },
          { formattedAddress: addressWith(`${street}, 999`) },
        );
      } else {
        changes.push({ formattedAddress: addressWith(street) });
      }
      return changes.map((change) => ({
        name,
        formattedAddress,
        accommodationType,
        provider,
        externalId,
        change,
      }));
    },
  );

it.each(bottropRecklinghausenWrongIdentities)(
  'rejects incorrect Bottrop or Recklinghausen identity for $name: $change',
  ({ change, ...record }) => {
    const stay = { ...hotel, ...record, ...change };
    expect(curatedExteriorFile(stay, 'DE')).toBeNull();
    expect(curatedStayWebsite(stay, 'DE')).toBeNull();
  },
);

it.each([
  {
    name: 'Parkhotel Oberhausen',
    formattedAddress: 'Parkhotel Oberhausen, Teutoburger Straße 156, 46119 Oberhausen, Germany',
    accommodationType: 'HOTEL',
    file: 'Best Western Park Hotel Oberhausen - panoramio.jpg',
    author: 'giggel',
    license: 'CC BY 3.0',
    licensePath: 'by/3.0',
    directory: '5/5c',
    attribution: 'giggel',
  },
  {
    name: 'Hotel Albers',
    formattedAddress: 'Hotel Albers, Markt 3, 45657 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: 'Recklinghausen Markt 2019.jpg',
    author: 'Nordenfan',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: '0/04',
  },
  {
    name: 'Parkhotel Engelsburg',
    formattedAddress: 'Parkhotel Engelsburg, Augustinessenstraße 10, 45657 Recklinghausen, Germany',
    accommodationType: 'HOTEL',
    file: 'Engelsburg Recklinghausen NOR.JPG',
    author: 'Nordenfan',
    license: 'CC BY-SA 4.0',
    licensePath: 'by-sa/4.0',
    directory: 'f/fc',
  },
  {
    name: 'Hotel Haus Alt Westerholt',
    formattedAddress: 'Hotel Haus Alt Westerholt, Schloßstraße 16, 45701 Herten, Germany',
    accommodationType: 'HOTEL',
    file: 'Herten Westerholt - Schloßstraße16Hotel Alt Westerholt 01 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: 'e/e5',
  },
  {
    name: 'Hotel Schloss Westerholt',
    formattedAddress: 'Hotel Schloss Westerholt, Schloßstraße 1, 45701 Herten, Germany',
    accommodationType: 'HOTEL',
    file: 'Herten Westerholt - Schloßstraße - Schloss 07 ies.jpg',
    author: 'Frank Vincentz',
    license: 'CC BY-SA 3.0',
    licensePath: 'by-sa/3.0',
    directory: 'c/c8',
  },
])(
  'checks the reviewed Bottrop or Recklinghausen Commons credit for $name',
  async ({
    name,
    formattedAddress,
    accommodationType,
    file,
    author,
    license,
    licensePath,
    directory,
    attribution,
  }) => {
    const stay = { ...hotel, name, formattedAddress, accommodationType, coordinates: undefined };
    const page = {
      title: `File:${file}`,
      imageinfo: [
        {
          url: `https://upload.wikimedia.org/wikipedia/commons/${directory}/${encodeURIComponent(file.replaceAll(' ', '_'))}`,
          extmetadata: {
            Artist: { value: `<a>${author}</a>` },
            LicenseShortName: { value: license },
            LicenseUrl: { value: `https://creativecommons.org/licenses/${licensePath}/` },
            ...(attribution ? { Attribution: { value: attribution } } : {}),
            Restrictions: { value: '' },
          },
        },
      ],
    };
    const request = vi.fn().mockResolvedValue(reply([page]));
    const result = await findStayExteriorPhotos([stay], 'en', 'DE', undefined, request);
    expect(result.get(stay.key)).toMatchObject({
      file: file.replaceAll(' ', '_'),
      author,
      license: licensePath,
      directory,
    });
    expect(request.mock.calls[0][0].searchParams.get('titles')).toBe(`File:${file}`);
  },
);

it('keeps the identically named Essen and Herten Schlosspark hotels apart', () => {
  const essenStay = {
    ...hotel,
    name: 'Hotel am Schlosspark',
    formattedAddress: 'Borbecker Straße 183, 45355 Essen, Germany',
  };
  const hertenStay = {
    ...hotel,
    name: 'Hotel am Schlosspark',
    formattedAddress: 'Resser Weg 36, 45699 Herten, Germany',
  };
  expect(curatedStayWebsite(essenStay, 'DE')).toBe('https://hotelamschlosspark.com/');
  expect(curatedStayWebsite(hertenStay, 'DE')).toBe(
    'https://www.akzent.de/hotels/hotel-am-schlosspark-herten',
  );
  expect(
    curatedStayWebsite(
      { ...essenStay, formattedAddress: 'Borbecker Straße 183, 45699 Herten, Germany' },
      'DE',
    ),
  ).toBeNull();
  expect(
    curatedStayWebsite(
      { ...hertenStay, formattedAddress: 'Resser Weg 36, 45355 Essen, Germany' },
      'DE',
    ),
  ).toBeNull();
});

it('does not attach the Alt Westerholt hotel photo to the restaurant or castle', () => {
  const stay = {
    ...hotel,
    name: 'Hotel Haus Alt Westerholt',
    formattedAddress: 'Schloßstraße 16, 45701 Herten, Germany',
  };
  expect(curatedExteriorFile(stay, 'DE')).toBe(
    'Herten Westerholt - Schloßstraße16Hotel Alt Westerholt 01 ies.jpg',
  );
  for (const number of ['1', '3']) {
    const other = { ...stay, formattedAddress: `Schloßstraße ${number}, 45701 Herten, Germany` };
    expect(curatedExteriorFile(other, 'DE')).toBeNull();
    expect(curatedStayWebsite(other, 'DE')).toBeNull();
  }
});

it('accepts the official Aspire address as well as the independently corroborated supplier street spelling', () => {
  const stay = {
    ...hotel,
    name: 'Aspire Palais Recklinghausen',
    formattedAddress: 'Löhrhof 8, 45657 Recklinghausen, Germany',
  };
  expect(curatedStayWebsite(stay, 'DE')).toBe(
    'https://www.gsh-hotels.com/en/recklinghausen-aspire-palais/',
  );
  expect(curatedExteriorFile(stay, 'DE')).toBeNull();
  expect(
    curatedStayWebsite(
      { ...stay, formattedAddress: 'Löhrhof 99, 45657 Recklinghausen, Germany' },
      'DE',
    ),
  ).toBeNull();
});

it('does not apply the PLAZA hotel website to the adjacent generic corporate record', () => {
  const stay = {
    ...hotel,
    name: 'PLAZA INN Recklinghausen',
    formattedAddress: 'Hochlarmarkstraße 66, 45661 Recklinghausen, Germany',
  };
  expect(curatedStayWebsite(stay, 'DE')).toBe(
    'https://plazahotels.de/en/hotels/hotel-recklinghausen',
  );
  expect(
    curatedStayWebsite(
      {
        ...stay,
        name: 'PLAZA Hotelgroup GmbH',
        formattedAddress: 'Hellbachstraße 105, 45661 Recklinghausen, Germany',
      },
      'DE',
    ),
  ).toBeNull();
});

it('accepts only the two verified PLAZA civic pairs, without cross-combining streets and numbers', () => {
  const stay = {
    ...hotel,
    name: 'PLAZA INN Recklinghausen',
    formattedAddress: 'Hellbachstraße 107, 45661 Recklinghausen, Germany',
  };
  expect(curatedStayWebsite(stay, 'DE')).toBe(
    'https://plazahotels.de/en/hotels/hotel-recklinghausen',
  );
  for (const address of ['Hellbachstraße 66', 'Hochlarmarkstraße 107', 'Hellbachstraße 105']) {
    expect(
      curatedStayWebsite(
        { ...stay, formattedAddress: `${address}, 45661 Recklinghausen, Germany` },
        'DE',
      ),
    ).toBeNull();
  }
});
