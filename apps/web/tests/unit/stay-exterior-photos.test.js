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
