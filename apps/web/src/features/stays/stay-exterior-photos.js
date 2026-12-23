import {
  findCommonsExteriorPhotos,
  findCommonsFileCredits,
  findPhotos,
} from '../destinations/world-photos.js';
import { findApprovedStayMedia } from './approved-stay-media.js';

/** @typedef {{ names: string[], street: string, alternateStreet?: string, locality?: string, alternateLocality?: string, postalCode?: string, houseNumbers?: string[], requireHouseNumber?: boolean, accommodationType?: 'HOSTEL', file: string|null, website: string|null }} CuratedStayEntry */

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
  // Reconciled against central directory results; require a reviewed civic number.
  {
    names: ['The Westin Grand Berlin', 'Westin Grand Berlin'],
    street: 'Friedrichstraße',
    houseNumbers: ['158-164', '158', '164'],
    file: '2023 The Westin Grand Hotel Berlin.jpg',
    website: 'https://www.marriott.com/en-us/hotels/berwi-the-westin-grand-berlin/overview/',
    requireHouseNumber: true,
  },
  {
    names: ['Telegraphenamt', 'Hotel Telegraphenamt', 'Telegraphenamt Berlin'],
    street: 'Monbijoustraße',
    houseNumbers: ['11'],
    file: 'Mitte Monbijoustraße Hotel Telegraphenamt.jpg',
    website: 'https://www.telegraphenamt.com/en/location/',
    requireHouseNumber: true,
  },
  {
    names: ['Radisson Collection Hotel Berlin', 'Radisson Collection Hotel, Berlin'],
    street: 'Karl-Liebknecht-Straße',
    houseNumbers: ['3'],
    file: '2023 Radisson Collection Hotel Berlin.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-collection-berlin/contact',
    requireHouseNumber: true,
  },
  {
    names: ['Titanic Gendarmenmarkt Berlin', 'Titanic Gendarmenmarkt'],
    street: 'Französische Straße',
    houseNumbers: ['30'],
    file: null,
    website: 'https://www.titanic.com.tr/titanic-gendarmenmarkt-berlin/contact-location',
    requireHouseNumber: true,
  },
];

// Amsterdam photographs were visually reviewed against their named properties and official addresses.
// Keep similarly named ibis properties separate; never reuse an image for a different hotel.
/** @type {CuratedStayEntry[]} */
const amsterdam = [
  {
    names: ['Hotel Jakarta Amsterdam', 'Hotel Jakarta Amsterdam by WestCord', 'Hotel Jakarta'],
    street: 'Javakade',
    houseNumbers: ['766'],
    file: 'Hotel Jakarta Amsterdam.jpg',
    website: 'https://hoteljakarta.com/contact-and-accessibility/',
  },
  {
    names: [
      'Anantara Grand Hotel Krasnapolsky Amsterdam',
      'Anantara Grand Hotel Krasnapolsky',
      'Grand Hotel Krasnapolsky',
      'NH Collection Amsterdam Grand Hotel Krasnapolsky',
      'Hotel Krasnapolsky',
    ],
    street: 'Dam',
    houseNumbers: ['9'],
    file: 'Hotel Krasnapolsky Amsterdam 2018.jpg',
    website: 'https://www.anantara.com/en/grand-hotel-krasnapolsky-amsterdam?lang=en',
  },
  {
    names: [
      'InterContinental Amstel Amsterdam',
      'Amstel Hotel',
      'InterContinental Amstel Amsterdam, an IHG Hotel',
      'Hotel Amstel',
    ],
    street: 'Professor Tulpplein',
    houseNumbers: ['1'],
    file: 'Amstel Hotel 20150911.jpg',
    website:
      'https://www.ihg.com/intercontinental/hotels/us/en/amsterdam/amsha/hoteldetail/directions',
  },
  {
    names: [
      'Park Plaza Victoria Amsterdam',
      'Victoria Hotel Amsterdam',
      'Park Plaza Victoria Hotel Amsterdam',
    ],
    street: 'Damrak',
    houseNumbers: ['1-5', '1', '5'],
    file: 'Victoria Hotel Amsterdam.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/park-plaza-victoria-amsterdam',
  },
  {
    names: [
      "De L'Europe Amsterdam",
      'De L’Europe Amsterdam',
      "Hotel de l'Europe",
      'Hotel de l’Europe',
    ],
    street: 'Nieuwe Doelenstraat',
    houseNumbers: ['2-14', '2', '14'],
    file: "Hôtel de l'Europe.jpg",
    website: 'https://www.deleurope.com/contact/',
  },
  {
    names: [
      'ibis Amsterdam Centre',
      'Ibis Amsterdam Central Station',
      'Ibis Amsterdam Centre Hotel',
    ],
    street: 'Stationsplein',
    houseNumbers: ['49'],
    file: 'Hotel Ibis, Amsterdam.jpg',
    website: 'https://all.accor.com/hotel/1556/index.en.shtml',
  },
  {
    names: ['ibis Amsterdam Centre Stopera', 'Ibis Amsterdam Stopera'],
    street: 'Valkenburgerstraat',
    houseNumbers: ['68'],
    file: 'Ibis Amsterdam Centre Stopera.jpg',
    website: 'https://all.accor.com/hotel/3044/index.en.shtml',
  },
  {
    names: ['Hotel Okura Amsterdam', 'Hotel Okura'],
    street: 'Ferdinand Bolstraat',
    houseNumbers: ['333'],
    file: 'Hotel Okura Amsterdam - Amstel Canal.jpg',
    website: 'https://www.okura.nl/contact',
  },
  {
    names: [
      'Mövenpick Hotel Amsterdam City Centre',
      'Movenpick Hotel Amsterdam City Centre',
      'Mövenpick Hotel Amsterdam',
    ],
    street: 'Piet Heinkade',
    houseNumbers: ['11'],
    file: 'Mövenpick Hotel Amsterdam (Q111410214) - 5.jpg',
    website: 'https://movenpick.accor.com/en/hotels/amsterdam/B4I7.html',
  },
  {
    names: [
      'DoubleTree by Hilton Amsterdam - NDSM Wharf',
      'DoubleTree by Hilton Hotel Amsterdam - NDSM Wharf',
      'DoubleTree by Hilton Amsterdam NDSM Wharf',
    ],
    street: 'NDSM-Plein',
    houseNumbers: ['28'],
    file: 'DoubleTree by Hilton Hotel Amsterdam - NDSM Wharf.jpg',
    website: 'https://www.hilton.com/en/hotels/amsaddi-doubletree-amsterdam-ndsm-wharf/',
  },
  {
    names: [
      'NH Collection Amsterdam Barbizon Palace',
      'NH Barbizon Palace',
      'Barbizon Palace Hotel',
    ],
    street: 'Prins Hendrikkade',
    houseNumbers: ['59-72', '59', '72'],
    file: 'Barbizon Palace - Amsterdam (NL32) - 2024-11-28 - 1.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-amsterdam-barbizon-palace',
  },
  // Reconciled against central directory results; require a reviewed civic number.
  {
    names: ['Die Port van Cleve', 'Hotel Die Port van Cleve'],
    street: 'Nieuwezijds Voorburgwal',
    houseNumbers: ['176', '176-180', '180'],
    file: 'Hotel Die Port Van Cleve Nieuwezijds Voorburgwal 176-180 1012 SJ Amsterdam Netherlands (2).jpg',
    website: 'https://www.dieportvancleve.com/contact',
    requireHouseNumber: true,
  },
  {
    names: ['De Roode Leeuw', 'Hotel Amsterdam De Roode Leeuw'],
    street: 'Damrak',
    houseNumbers: ['93-94', '93', '94'],
    file: 'Damrak 93-94, Amsterdam.JPG',
    website: 'https://hotelamsterdam.nl/en/about-us/contact/',
    requireHouseNumber: true,
  },
  {
    names: ['W Amsterdam'],
    street: 'Spuistraat',
    houseNumbers: ['175'],
    file: '2023 Spuistraat 175, Asd-Spuistraat (1).jpg',
    website: 'https://www.marriott.com/en-us/hotels/amswh-w-amsterdam/overview/',
    requireHouseNumber: true,
  },
  {
    names: ['Swissôtel', 'Swissôtel Amsterdam', 'Swissotel Amsterdam'],
    street: 'Damrak',
    houseNumbers: ['96'],
    file: null,
    website: 'https://www.swissotel.com/hotels/amsterdam/explore-hotel/',
    requireHouseNumber: true,
  },
  {
    names: ['INK Hotel Amsterdam'],
    street: 'Nieuwezijds Voorburgwal',
    houseNumbers: ['67'],
    file: null,
    website: 'https://www.ink-hotel-amsterdam.com/location/',
    requireHouseNumber: true,
  },
];

// Rotterdam uses the same Dutch address rules, but never matches an Amsterdam property.
// Historic building and former brand photos are documented in stay-photos.md; null files retain the normal fallback.
/** @type {CuratedStayEntry[]} */
const rotterdam = [
  {
    names: ['Hotel New York', 'Hotel New York Rotterdam', 'Hotel New York by WestCord'],
    street: 'Koninginnenhoofd',
    houseNumbers: ['1'],
    file: 'Hotel New York (Rotterdam) - 2025.jpg',
    website: 'https://hotelnewyork.com/contact/',
  },
  {
    names: ['Hilton Rotterdam', 'Hilton Hotel Rotterdam'],
    street: 'Weena',
    houseNumbers: ['10'],
    file: 'Rotterdam Hilton 2023 2.jpg',
    website: 'https://www.hilton.com/en/hotels/rtmhitw-hilton-rotterdam/',
  },
  {
    names: ['citizenM Rotterdam', 'citizenM Hotel Rotterdam', 'Citizen M Rotterdam'],
    street: 'Gelderseplein',
    alternateStreet: 'Gelderse Plein',
    houseNumbers: ['50'],
    file: 'Citizen M hotel @ Rotterdam (30582346335).jpg',
    website: 'https://www.marriott.com/en-us/hotels/rtmcm-citizenm-rotterdam/overview/',
  },
  {
    names: [
      'NH Atlanta Rotterdam',
      'NH Atlanta Rotterdam Hotel',
      'Hotel Atlanta Rotterdam',
      'NH Atlanta',
    ],
    street: 'Aert van Nesstraat',
    alternateStreet: 'Coolsingel/Aert van Nesstraat',
    houseNumbers: ['4'],
    file: 'Rotterdam (03.08.2025) 13.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-atlanta-rotterdam',
  },
  {
    names: ['Novotel Rotterdam Brainpark', 'Hotel Novotel Rotterdam Brainpark'],
    street: 'K.P. van der Mandelelaan',
    alternateStreet: 'Van Der Mandelelaan',
    houseNumbers: ['150'],
    file: 'Hotel Novotel Rotterdam Brainpark.jpg',
    website: 'https://all.accor.com/hotel/1134/index.en.shtml',
  },
  {
    names: ['nhow Rotterdam', 'nhow Rotterdam Hotel'],
    street: 'Wilhelminakade',
    houseNumbers: ['137'],
    file: 'De Rotterdam, September 2019 - 01.jpg',
    website: 'https://www.nhow-hotels.com/en/nhow-rotterdam/contact',
  },
  {
    names: [
      'Rotterdam Marriott Hotel',
      'Marriott Rotterdam',
      'Marriott Hotel Rotterdam',
      'Marriott',
    ],
    street: 'Weena',
    houseNumbers: ['686'],
    requireHouseNumber: true,
    file: 'Millennium Tower aan het Weena in Rotterdam.jpg',
    website: 'https://www.marriott.com/en-us/hotels/rtmmn-rotterdam-marriott-hotel/overview/',
  },
  {
    names: [
      'DoubleTree by Hilton Rotterdam Centre',
      'DoubleTree by Hilton Rotterdam Center',
      'Inntel Hotels Rotterdam Centre',
      'Inntel Hotel Rotterdam Centre',
    ],
    street: 'Leuvehaven',
    houseNumbers: ['80'],
    file: 'Inntel Hotels Rotterdam Centre @ Rotterdam (30528104926).jpg',
    website: 'https://www.hilton.com/en/hotels/rtmdtdi-doubletree-rotterdam-centre/',
  },
  {
    names: [
      'Suite Hotel Pincoffs',
      'Suite Hotel Pincoffs Rotterdam',
      'Hotel Pincoffs',
      'Hotel Pincoffs Rotterdam',
    ],
    street: 'Stieltjesstraat',
    houseNumbers: ['34'],
    file: '2025 Stieltjesstraat, Rotterdam vanaf Halfrond naar Stieltjesplein met Suite Hotel Pincoffs Rotterdam op de hoek.jpg',
    website: 'https://www.hotelpincoffs.nl/en/contact',
  },
  {
    names: ['Room Mate Bruno', 'Room Mate Bruno Rotterdam', 'Room Mate Bruno Hotel'],
    street: 'Wilhelminakade',
    houseNumbers: ['52'],
    file: 'Pakhuismeesteren Wilhelminapier Rotterdam 2020.jpg',
    website: 'https://room-matehotels.com/gb/hotel-bruno-rotterdam/',
  },
  {
    names: [
      'ss Rotterdam',
      'ss Rotterdam Hotel',
      'ss Rotterdam by WestCord',
      'SS Rotterdam Hotel & Restaurants',
    ],
    street: '3e Katendrechtsehoofd',
    alternateStreet: '3e Katendrechtse Hoofd',
    houseNumbers: ['25'],
    file: 'Rotterdam (ship, 1959) as Hotel.jpg',
    website: 'https://ssrotterdam.com/directions-contact/directions/',
  },
  {
    names: ['Bilderberg Parkhotel Rotterdam', 'Bilderberg Parkhotel', 'Parkhotel Rotterdam'],
    street: 'Westersingel',
    houseNumbers: ['70'],
    file: 'Rotterdam-Parkhotel, Mecanoo 1.jpg',
    website: 'https://www.bilderberg.nl/en/rotterdam/parkhotel-rotterdam/route-contact/',
  },
  {
    names: [
      'Haven Hotel Rotterdam',
      'Haven Hotel Rotterdam, Curio Collection by Hilton',
      'Mainport Hotel Rotterdam',
      'Mainport Design Hotel',
      'Mainport Hotel',
    ],
    street: 'Leuvehaven',
    houseNumbers: ['77'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/rtmccqq-haven-hotel-rotterdam/',
  },
  {
    names: ['Leonardo Hotel Rotterdam Savoy', 'Savoy Hotel Rotterdam', 'Savoy Hotel'],
    street: 'Hoogstraat',
    houseNumbers: ['81'],
    file: null,
    website: 'https://www.leonardo-hotels.com/rotterdam/leonardo-hotel-rotterdam-savoy',
  },
  {
    names: ['Hotel Breitner', 'Hotel Breitner Rotterdam'],
    street: 'Breitnerstraat',
    houseNumbers: ['23'],
    file: null,
    website: 'https://hotelbreitner.nl/?lang=en',
  },
  // Reconciled central listings; exact independently reviewed civic addresses.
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
  },
  {
    names: ['Teleport hotel', 'Rotterdam Teleport Hotel', 'Teleport Hotel Rotterdam'],
    street: 'Schiekade',
    houseNumbers: ['730'],
    file: null,
    website: 'https://rotterdam.teleporthotel.com/home/',
    requireHouseNumber: true,
  },
  {
    names: ['Motto by Hilton Rotterdam City Centre', 'Motto by Hilton Rotterdam City Center'],
    street: 'Botersloot',
    houseNumbers: ['125'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/rtmblua-motto-rotterdam-city-centre/',
    requireHouseNumber: true,
  },
  {
    names: ['easyHotel Rotterdam City Centre', 'easyHotel Rotterdam City Center'],
    street: 'Westblaak',
    houseNumbers: ['67'],
    file: null,
    website: 'https://www.easyhotel.com/nl/hotels/netherlands/rotterdam/rotterdam-city-centre',
    requireHouseNumber: true,
  },
  {
    names: ['Emma Next', 'Hotel Emma Next'],
    street: 'Eendrachtsplein',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.hotelemmanext.nl/en/',
    requireHouseNumber: true,
  },
  {
    names: ['Maurits Apartments & Suites'],
    street: 'Mauritsweg',
    houseNumbers: ['49'],
    file: null,
    website: 'https://www.mauritsapartments.nl/contact/',
    requireHouseNumber: true,
  },
  {
    names: ['Rooms on Water'],
    street: 'Wolfshoek',
    houseNumbers: ['3'],
    file: null,
    website: 'https://roomsonwater.nl/en/contact-us/',
    requireHouseNumber: true,
  },
];

// A historic exterior may be linked to a renamed hotel only at the independently verified address.
/** @type {CuratedStayEntry[]} */
const theHague = [
  {
    names: ['NH Den Haag', 'NH The Hague', 'NH Hotel Den Haag'],
    street: 'Prinses Margrietplantsoen',
    houseNumbers: ['100'],
    file: 'NH Den Haag Entrance.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-den-haag/map',
  },
  {
    names: [
      'Leonardo Hotel Den Haag Babylon',
      'Babylon Hotel Den Haag',
      'Babylon Hotel The Hague',
      'Hampshire Hotel - Babylon Den Haag',
      'Leonardo Hotel Babylon The Hague City Center',
    ],
    street: 'Bezuidenhoutseweg',
    houseNumbers: ['53'],
    file: 'Hampshire Hotel - Babylon Den Haag.jpg',
    website: 'https://www.leonardo-hotels.com/the-hague/leonardo-hotel-den-haag-babylon',
  },
  {
    names: [
      'TRIBE Den Haag Centraal',
      'TRIBE Hotel Den Haag Centraal',
      'Mercure Hotel Den Haag Central',
      'Mercure Den Haag Central',
      'Mercure The Hague Central',
    ],
    street: 'Spui',
    houseNumbers: ['180'],
    file: 'Mercure Hotel Spui The Hague 2020 2.jpg',
    website: 'https://all.accor.com/hotel/1317/index.en.shtml',
  },
  {
    names: ['Hilton The Hague', 'Hilton Den Haag', 'Hilton Hotel The Hague'],
    street: 'Zeestraat',
    houseNumbers: ['35'],
    file: 'Hilton Den Haag.JPG',
    website: 'https://www.hilton.com/en/hotels/amshhhi-hilton-the-hague/',
  },
  {
    names: ['voco The Hague', 'voco Den Haag', 'voco The Hague, an IHG Hotel'],
    street: 'Kneuterdijk',
    houseNumbers: ['8'],
    file: 'Hotel Voco, Den Haag.jpg',
    website: 'https://thehague.vocohotels.com/',
  },
  {
    names: [
      'Hotel Indigo The Hague - Palace Noordeinde',
      'Hotel Indigo The Hague – Palace Noordeinde',
      'Hotel Indigo The Hague',
      'Hotel Indigo The Hague - Palace Noordeinde, an IHG Hotel',
    ],
    street: 'Noordeinde',
    houseNumbers: ['33'],
    file: 'Noordeinde 33 The Hague 2020.jpg',
    website: 'https://thehague.hotelindigo.com/en/contact-en/',
  },
  {
    names: [
      'Grand Hotel Amrâth Kurhaus',
      'Grand Hotel Amrath Kurhaus',
      'Grand Hotel Amrâth Kurhaus The Hague Scheveningen',
      'Grand Hotel Amrâth Kurhaus Den Haag',
      'Kurhaus Hotel',
    ],
    street: 'Gevers Deynootplein',
    houseNumbers: ['30'],
    locality: 'Scheveningen',
    file: "Kurhaus Hotel in stadsdeel Scheveningen, 's-Gravenhage Augustus 2016 B.jpg",
    website: 'https://www.amrathkurhaus.com/en/contact',
  },
  {
    names: ['Hotel Des Indes', 'Hotel Des Indes The Hague', 'Hotel Des Indes Den Haag'],
    street: 'Lange Voorhout',
    houseNumbers: ['54-56', '54', '56'],
    file: 'Hotel des Indes, The Hague.jpg',
    website: 'https://www.hoteldesindesthehague.com/about-us/contact',
  },
  {
    names: [
      'Bilderberg Europa Hotel',
      'Bilderberg Europa Hotel Scheveningen',
      'Bilderberg Europa Hotel Den Haag',
    ],
    street: 'Zwolsestraat',
    houseNumbers: ['2'],
    locality: 'Scheveningen',
    file: null,
    website: 'https://www.bilderberg.nl/en/den-haag/europa-hotel-scheveningen/route-contact/',
  },
  {
    names: [
      'Leonardo Royal Hotel Den Haag Promenade',
      'Leonardo Royal Hotel The Hague Promenade',
      'Crowne Plaza Den Haag Promenade',
    ],
    street: 'Van Stolkweg',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.leonardo-hotels.com/the-hague/leonardo-royal-hotel-den-haag-promenade',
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
  },
  {
    names: [
      'Inntel Hotels Den Haag Marina Beach',
      'Inntel Hotels The Hague Marina Beach',
      'Inntel Hotel Den Haag Marina Beach',
    ],
    street: 'Strandweg',
    houseNumbers: ['1'],
    locality: 'Scheveningen',
    file: null,
    website: 'https://www.inntelhotels.nl/denhaagmarinabeach/en/contact-location/',
  },
  {
    names: ['Corona', 'Boutique Hotel Corona', 'Hotel Corona'],
    street: 'Buitenhof',
    houseNumbers: ['39', '39-42'],
    file: 'Den Haag - Buitenhof 39-42.JPG',
    website: 'https://www.corona.nl/en/contact/',
    requireHouseNumber: true,
  },
  {
    names: ["'t Goude Hooft", "Hotel 't Goude Hooft"],
    street: 'Dagelijkse Groenmarkt',
    houseNumbers: ['13'],
    file: "'t Goude Hooft - de Haagse Herberg (8163065987).jpg",
    website: 'https://tgoudehooft.nl/en/hotel/',
    requireHouseNumber: true,
  },
  {
    names: ['Parkhotel Den Haag', 'Park Centraal Den Haag', 'Park Centraal The Hague'],
    street: 'Molenstraat',
    houseNumbers: ['53'],
    file: 'Park Hotel Molenstraat The Hague.jpg',
    website: 'https://www.parkcentraal.com/den-haag/contact/',
    postalCode: '2513bj',
    requireHouseNumber: false,
  },
  {
    names: ['Staybridge Suites The Hague - Parliament', 'Staybridge Suites The Hague – Parliament'],
    street: 'Lange Vijverberg',
    houseNumbers: ['11', '10', '10-11', '10/11'],
    file: null,
    website: 'https://www.ihg.com/staybridge/hotels/us/en/the-hague/hagrl/hoteldetail',
    requireHouseNumber: true,
  },
  {
    names: ['Novotel Den Haag City Centre', 'Novotel The Hague City Centre'],
    street: 'Hofweg',
    houseNumbers: ['5', '5-7'],
    file: null,
    website: 'https://all.accor.com/hotel/1180/index.en.shtml',
    requireHouseNumber: true,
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
  },
  {
    names: ['ARQ Paleis Hotel', 'Paleis Hotel'],
    street: 'Molenstraat',
    houseNumbers: ['26'],
    file: null,
    website: 'https://www.arqpaleishotel.nl/en/contact',
    requireHouseNumber: true,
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
  },
  {
    names: ['The Collector', 'The Collector Hotel'],
    street: 'Haagsche Bluf',
    houseNumbers: ['52'],
    file: null,
    website: 'https://www.thecollectorhotel.com/contact',
    requireHouseNumber: true,
  },
  {
    names: ['PLAZA Premium Den Haag City Center', 'PLAZA Premium The Hague City Center'],
    street: 'Grote Marktstraat',
    houseNumbers: ['36-40'],
    file: null,
    website: 'https://plazahotels.de/nl/hotel-den-haag-city',
    requireHouseNumber: true,
  },
  {
    names: ['Mövenpick', 'Mövenpick Hotel The Hague', 'Movenpick Hotel The Hague'],
    street: 'Paleisstraat',
    houseNumbers: ['5'],
    file: null,
    website: 'https://movenpick.accor.com/en/hotels/the-hague/B4T5.html',
    postalCode: '2514ja',
    requireHouseNumber: false,
  },
  {
    names: ['Townhouse Hotel Den Haag', 'Townhouse Hotel The Hague'],
    street: 'Bleijenburg',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.townhousehotels.nl/en/the-hague',
    requireHouseNumber: true,
  },
  {
    names: ['De Salon van Fagel', 'Boutique Hotel De Salon van Fagel'],
    street: 'Noordeinde',
    houseNumbers: ['140c'],
    file: null,
    website: 'https://www.salonvanfagel.nl/en/contact',
    requireHouseNumber: true,
  },
  {
    names: ['The Ald', 'The ALD Boutique Hotel'],
    street: 'Fluwelen Burgwal',
    houseNumbers: ['42'],
    file: null,
    website: 'https://thealdhotel.com/en/location/',
    requireHouseNumber: true,
  },
];

// Utrecht has two NH hotels; keep separate verified streets and property names.
/** @type {CuratedStayEntry[]} */
const utrecht = [
  {
    names: ['NH Utrecht', 'NH Hotel Utrecht', 'Hotel NH Utrecht'],
    street: 'Jaarbeursplein',
    houseNumbers: ['24'],
    file: 'NH Hotel Utrecht in november 2026.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-utrecht',
  },
  {
    names: ['Park Plaza Utrecht', 'Park Plaza Hotel Utrecht', 'Hotel Park Plaza Utrecht'],
    street: 'Westplein',
    houseNumbers: ['50'],
    file: 'Park Plaza Hotel Utrecht.jpg',
    website: 'https://www.parkplazautrecht.com/contact/',
  },
  {
    names: [
      'Grand Hotel Karel V',
      'Grand Hotel Karel V Utrecht',
      'Hotel Karel V',
      'Karel V Utrecht',
    ],
    street: 'Geertebolwerk',
    houseNumbers: ['1'],
    file: 'Grand-hotel-karel-V-utrecht-2025.jpg',
    website: 'https://www.karelv.nl/en/about-us/location',
  },
  {
    names: [
      'Hampton by Hilton Utrecht Central Station',
      'Hampton Inn Utrecht',
      'Hampton by Hilton Utrecht',
    ],
    street: 'Boven Catharijnepoort',
    houseNumbers: ['4'],
    file: 'Hampton Inn Utrecht.jpg',
    website:
      'https://www.hilton.com/en/hotels/amsunhx-hampton-utrecht-central-station/hotel-location/',
  },
  {
    names: ['Van der Valk Hotel Utrecht', 'Van der Valk Utrecht', 'Hotel Utrecht'],
    street: 'Winthontlaan',
    houseNumbers: ['4-6', '4', '6'],
    file: 'VanDerValkUtrecht.jpg',
    website: 'https://www.vandervalkhotelutrecht.com/',
  },
  {
    names: ['Bunk Hotel Utrecht', 'Bunk Utrecht', 'Bunk Hotel'],
    street: 'Catharijnekade',
    houseNumbers: ['9'],
    file: 'Bunk Hotel Utrecht.jpg',
    website: 'https://wearebunk.com/contact/',
  },
  {
    names: [
      'NH Centre Utrecht',
      'NH Utrecht Centre',
      'NH Centre Utrecht Hotel',
      'Hotel des Pays-Bas',
    ],
    street: 'Janskerkhof',
    houseNumbers: ['10'],
    file: 'HotelDesPaysBas.Utrecht.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-centre-utrecht',
  },
  {
    names: [
      'Anne&Max Boutique Hotel',
      'Anne & Max Boutique Hotel',
      'Anne&Max Boutique Hotel Utrecht',
      'Hotel Simple',
      'Hotel Dom',
    ],
    street: 'Domstraat',
    houseNumbers: ['4'],
    file: 'Domstraat 4.JPG',
    website: 'https://www.annemax.nl/en/annemax-boutique-hotel/',
  },
  {
    names: ['Mother Goose Hotel', 'Mother Goose Hotel Utrecht', 'Mother Goose Utrecht'],
    street: 'Ganzenmarkt',
    houseNumbers: ['26'],
    file: 'Ubica Utrecht 2015.JPG',
    website: 'https://www.mothergoosehotel.com/en/contact',
  },
  {
    names: [
      'Inntel Hotels Utrecht Centre',
      'Inntel Hotel Utrecht Centre',
      'Inntel Hotels Utrecht Center',
    ],
    street: 'Smakkelaarshoek',
    houseNumbers: ['24'],
    file: null,
    website: 'https://www.inntelhotels.nl/utrechtcentre/contact-locatie/',
  },
  {
    names: ['ibis Utrecht', 'ibis Hotel Utrecht', 'Hotel ibis Utrecht'],
    street: 'Bizetlaan',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.accor-ena-groups.com/en/hotel/ibis-utrecht/',
  },
  {
    names: ['Eye Hotel', 'Eye Hotel Utrecht'],
    street: 'Wijde Begijnestraat',
    houseNumbers: ['1-3', '1', '3'],
    file: null,
    website: 'https://www.eyehotel.nl/en/contact',
  },
  {
    names: [
      'Court Hotel',
      'Court Hotel City Centre Utrecht',
      'Court Hotel Utrecht',
      'Court Hotel City Centre',
    ],
    street: 'Korte Nieuwstraat',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.courthotel.nl/en/contact',
  },
  {
    names: ['The Nox Hotel', 'The Nox Hotel Utrecht', 'The Nox'],
    street: 'Keistraat',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.thenoxhotel.com/en/contact',
  },
  {
    names: ['Hotel Beijers', 'Hotel Beijers Utrecht'],
    street: 'Achter Sint Pieter',
    houseNumbers: ['140'],
    file: null,
    website: 'https://www.hotelbeijers.com/contact/',
  },
  {
    names: ['Petit Beijers', 'Logement Petit Beijers'],
    street: 'Vismarkt',
    houseNumbers: ['16-18', '16', '18'],
    file: null,
    website: 'https://petitbeijers.com/',
    postalCode: '3511ks',
    requireHouseNumber: false,
  },
  {
    names: ['The Hunfeld', 'The Hunfeld Hotel'],
    street: 'Mariaplaats',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.thehunfeld.com/en/contact',
    requireHouseNumber: true,
  },
  {
    names: ['Conscious Hotel', 'Conscious Hotel Oudegracht', 'Conscious Hotels Utrecht Oudegracht'],
    street: 'Oudegracht',
    houseNumbers: ['245'],
    file: null,
    website: 'https://conscioushotels.com/stay/oudegracht-utrecht',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Domstad'],
    street: 'Parkstraat',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.hoteldomstad.nl/en/Contact.html',
    requireHouseNumber: true,
  },
  {
    names: ['Leonardo Hotel Utrecht City Centre', 'Leonardo Hotel Utrecht City Center'],
    street: 'Vredenburg',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.leonardo-hotels.nl/utrecht/leonardo-hotel-utrecht-city-center',
    requireHouseNumber: true,
  },
  {
    names: ['City Center Lodge Utrecht', 'City Centre Lodge Utrecht'],
    street: 'Wittevrouwensingel',
    houseNumbers: ['37'],
    file: null,
    website: 'https://www.citycenterlodgeutrecht.nl/',
    requireHouseNumber: true,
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
  },
];

// Italy's stricter architectural reuse rules require a reviewed file and exact address.
/** @type {CuratedStayEntry[]} */
const rome = [
  {
    names: [
      'InterContinental Rome Ambasciatori Palace',
      'InterContinental Rome Ambasciatori Palace, an IHG Hotel',
      'Ambasciatori Palace Hotel',
    ],
    street: 'Via Vittorio Veneto',
    houseNumbers: ['62'],
    file: 'Exterior - InterContinental Rome Ambasciatori Palace.jpg',
    website: 'https://www.ihg.com/intercontinental/hotels/us/en/rome/romra/hoteldetail/directions',
    alternateStreet: 'Via Veneto',
  },
  {
    names: ['Rome Marriott Grand Hotel Flora', 'Marriott Grand Hotel Flora', 'Grand Hotel Flora'],
    street: 'Via Vittorio Veneto',
    houseNumbers: ['191'],
    file: 'Roma - Grand Hotel Flora (41068414830).jpg',
    website:
      'https://www.marriott.com/en-us/hotels/romdt-rome-marriott-grand-hotel-flora/overview/',
    alternateStreet: 'Via Veneto',
  },
  {
    names: ['Hotel de la Ville', 'Hotel de la Ville Rome', 'Rocco Forte Hotel de la Ville'],
    street: 'Via Sistina',
    houseNumbers: ['69'],
    file: 'Hotel De La Ville.jpg',
    website: 'https://www.roccofortehotels.com/hotels-and-resorts/hotel-de-la-ville/',
  },
  {
    names: [
      'The Westin Excelsior, Rome',
      'The Westin Excelsior Rome',
      'Westin Excelsior Rome',
      'Hotel Excelsior Rome',
    ],
    street: 'Via Vittorio Veneto',
    houseNumbers: ['125'],
    file: 'Hotel Excelsior in Rome.jpg',
    website: 'https://www.marriott.com/en-us/hotels/romwi-the-westin-excelsior-rome/overview/',
    alternateStreet: 'Via Veneto',
  },
  {
    names: [
      "Hotel d'Inghilterra",
      'Hotel d’Inghilterra',
      "Hotel d'Inghilterra Roma",
      "Hotel d'Inghilterra Roma - Starhotels Collezione",
      "Hotel d'Inghilterra Starhotels Collezione",
    ],
    street: 'Via Bocca di Leone',
    houseNumbers: ['14'],
    file: 'Rom, Häuser in der Straße Via Bocca di Leone.JPG',
    website: 'https://collezione.starhotels.com/en/our-hotels/hotel-d-inghilterra-rome/',
  },
  {
    names: [
      'Hotel Lunetta',
      'Hotel Lunetta Rome',
      'Lunetta Boutique Hotel & SPA',
      'Albergo Lunetta',
    ],
    street: 'Piazza del Paradiso',
    houseNumbers: ['68'],
    file: 'Albergo Lunetta - Piazza del Paradiso - Rome, Italy - DSC09746.jpg',
    website: 'https://www.hotellunetta.com/location.php',
  },
  {
    names: [
      'Orient Express La Minerva',
      'Orient Express La Minerva Rome',
      'Grand Hotel de la Minerve',
      'Grand Hotel de la Minerva',
    ],
    street: 'Piazza della Minerva',
    houseNumbers: ['69'],
    file: 'Minerva hotel in Rome.jpg',
    website:
      'https://www.orient-express.com/en/hotel/europe/italy/rome/la-minerva/orient-express-la-minerva',
  },
  {
    names: ['Hotel de Russie', 'Hotel de Russie Rome', 'Rocco Forte Hotel de Russie'],
    street: 'Via del Babuino',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.roccofortehotels.com/hotels-and-resorts/hotel-de-russie/',
  },
  {
    names: ['Hassler Roma', 'Hotel Hassler Roma', 'Hassler Rome', 'Hotel Hassler Rome'],
    street: 'Piazza della Trinità dei Monti',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotelhasslerroma.com/faq/',
    alternateStreet: 'Piazza Trinità dei Monti',
  },
  {
    names: [
      'Sina Bernini Bristol',
      'Sina Bernini Bristol, Autograph Collection',
      'Hotel Bernini Bristol',
      'Bernini Bristol',
    ],
    street: 'Piazza Barberini',
    houseNumbers: ['23'],
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/romab-sina-bernini-bristol-autograph-collection/overview/',
  },
  {
    names: [
      "Boutique Hotel Campo de' Fiori",
      'Boutique Hotel Campo de’ Fiori',
      "Hotel Campo de' Fiori",
      'Hotel Campo de Fiori',
    ],
    street: 'Via del Biscione',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotelcampodefiori.com/en/location/',
  },
  {
    names: ['Baglioni Hotel Regina', 'Baglioni Hotel Regina Rome', 'Regina Hotel Baglioni'],
    street: 'Via Vittorio Veneto',
    houseNumbers: ['72'],
    file: null,
    website: 'https://rome.baglionihotels.com/contact-us',
    alternateStreet: 'Via Veneto',
  },
  {
    names: ['Hotel Argentina', 'Hotel Argentina Rome', 'Hotel Argentina Roma'],
    street: 'Via Cavour',
    houseNumbers: ['47'],
    file: null,
    website: 'https://www.hotelargentinaroma.com/en/location/',
  },
  {
    names: ['Hotel Viminale', 'Hotel Viminale Rome', 'Hotel Viminale Roma'],
    street: 'Via Cesare Balbo',
    houseNumbers: ['31'],
    file: null,
    website: 'https://www.hotelviminalerome.com/',
  },
  {
    names: ['Hotel Prati', 'Hotel Prati Rome', 'Hotel Prati Roma'],
    street: 'Via Crescenzio',
    houseNumbers: ['89'],
    file: null,
    website: 'https://www.hotelprati.com/dove-siamo/?flag=EN',
  },
  {
    names: ['The St. Regis Rome', 'The St Regis Rome', 'St. Regis Rome', 'St Regis Rome'],
    street: 'Via Vittorio Emanuele Orlando',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/romxr-the-st-regis-rome/overview/',
    alternateStreet: 'Via Vittorio E. Orlando',
  },
  {
    names: ['Hotel Imperiale', 'Hotel Imperiale Rome', 'Hotel Imperiale Roma'],
    street: 'Via Vittorio Veneto',
    houseNumbers: ['24'],
    file: null,
    website: 'https://www.hotelimperialeroma.it/en',
    alternateStreet: 'Via Veneto',
  },
  {
    names: ['FH55 Grand Hotel Palatino', 'Grand Hotel Palatino', 'Grand Hotel Palatino Rome'],
    street: 'Via Cavour',
    houseNumbers: ['213/m'],
    file: null,
    website: 'https://www.fhhotelgroup.it/en/grand-hotel-palatino-roma/contact-us',
  },
  // Reconciled against central directory results; preserve exact civic-number checks.
  {
    names: ['Hotel Forum', 'Hotel Forum Rome', 'Hotel Forum Roma'],
    street: "Via Tor de' Conti",
    houseNumbers: ['25'],
    file: 'Rom, Minervatempel, Kirche San Quirico e Giulitta und Hotel Forum.JPG',
    website: 'https://www.hotelforum.com/en/contact-hotel-forum/',
    alternateStreet: 'Via Tor de’ Conti',
  },
  {
    names: ['Thompson Hotel', 'Thompson Rome'],
    street: 'Via delle Botteghe Oscure',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hyatt.com/thompson-hotels/en-US/romth-thompson-rome/hotel-info',
  },
  {
    names: ['Hosianum Palace', 'Hosianum Palace Hotel'],
    street: 'Via dei Polacchi',
    houseNumbers: ['23'],
    file: null,
    website: 'https://www.hosianum.com/location.php',
  },
  {
    names: ['Kolbe', 'Kolbe Hotel Rome'],
    street: 'Via di San Teodoro',
    houseNumbers: ['48'],
    file: null,
    website: 'https://www.kolbehotelrome.com/contact-us/',
  },
  {
    names: ['Hotel Nerva', 'Nerva Boutique Hotel'],
    street: "Via Tor de' Conti",
    houseNumbers: ['3', '3/4', '4'],
    file: null,
    website: 'https://www.hotelnerva.com/en/contact/',
    alternateStreet: 'Via Tor de’ Conti',
  },
  {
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
    names: ['47 Boutique Hotel'],
    street: 'Via Luigi Petroselli',
    houseNumbers: ['47'],
    file: null,
    website: 'https://www.fortysevenhotel.com/contacts/?lang=en',
  },
  {
    names: ['Hotel Traiano', 'Hotel Traiano Roma'],
    street: 'Via Quattro Novembre',
    houseNumbers: ['154'],
    file: null,
    website: 'https://www.hoteltraiano.it/en/location-and-contacts/',
    alternateStreet: 'Via 4 Novembre',
  },
  {
    names: ['Hotel Pace Helvetia', 'Pace Helvezia Hotel', 'Hotel Pace Helvezia'],
    street: 'Via Quattro Novembre',
    houseNumbers: ['104'],
    file: null,
    website: 'https://www.hotelpacehelveziaroma.it/en/contact/',
    alternateStreet: 'Via IV Novembre',
  },
  {
    names: ['Hotel Romano'],
    street: 'Largo Corrado Ricci',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.hotelromano.it/location/',
  },
  {
    names: ['Roma Luxus Hotel', 'Luxus Roma Hotel'],
    street: 'Largo Angelicum',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.romaluxushotel.com/en/contacts',
  },
  {
    names: ['Hotel Bolivar', 'Bolivar Hotel'],
    street: 'Via della Cordonata',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.bolivarhotel.com/en/contacts.html',
  },
  {
    names: ['Hotel Hiberia'],
    street: 'Via Ventiquattro Maggio',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.hotelhiberia.it/contact-us',
    alternateStreet: 'Via XXIV Maggio',
  },
];

// Milan uses the same strict Italian rights and exact house-number review as Rome.
// Unverified photographs stay null so the card can offer the official website instead.
/** @type {CuratedStayEntry[]} */
const milan = [
  {
    names: ['Park Hyatt Milan', 'Park Hyatt Milano'],
    street: 'Via Tommaso Grossi',
    houseNumbers: ['1'],
    file: 'Park Hyatt Milan.JPG',
    website: 'https://www.hyatt.com/park-hyatt/en-US/milph-park-hyatt-milan/hotel-info',
  },
  {
    names: [
      'Grand Hotel et de Milan',
      'Grand Hotel et de Milan - The Leading Hotels of the World',
      'Grand Hotel et de Milan LHW',
    ],
    street: 'Via Manzoni',
    alternateStreet: 'Via Alessandro Manzoni',
    houseNumbers: ['29'],
    file: null,
    website: 'https://www.grandhoteletdemilan.it/en/f/location-and-contacts.html',
  },
  {
    names: [
      'Excelsior Hotel Gallia',
      'Excelsior Hotel Gallia, a Luxury Collection Hotel, Milan',
      'Excelsior Hotel Gallia a Luxury Collection Hotel Milan',
      'Hotel Gallia',
    ],
    street: "Piazza Duca d'Aosta",
    alternateStreet: 'Piazza Duca d’Aosta',
    houseNumbers: ['9'],
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/millc-excelsior-hotel-gallia-a-luxury-collection-hotel-milan/overview/',
  },
  {
    names: [
      'Hotel Principe di Savoia',
      'Hotel Principe di Savoia - Dorchester Collection',
      'Principe di Savoia',
    ],
    street: 'Piazza della Repubblica',
    houseNumbers: ['17'],
    file: null,
    website: 'https://www.dorchestercollection.com/it/milan/hotel-principe-di-savoia',
  },
  {
    names: [
      'Palazzo Cordusio Gran Meliá',
      'Palazzo Cordusio Gran Melia',
      'Palazzo Cordusio, a Gran Meliá Hotel',
      'Palazzo Cordusio, a Gran Melia Hotel',
    ],
    street: 'Piazza Cordusio',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.melia.com/en/hotels/italy/milan/palazzo-cordusio-gran-melia',
  },
  {
    names: [
      'Palazzo Touring Club Milan, A Radisson Collection Hotel',
      'Radisson Collection Hotel, Palazzo Touring Club Milan',
      'Radisson Collection Hotel Palazzo Touring Club Milan',
      'Radisson Collection Palazzo Touring Club Milan',
    ],
    street: 'Corso Italia',
    houseNumbers: ['10'],
    file: null,
    website:
      'https://www.radissonhotels.com/en-us/hotels/radisson-collection-milan-palazzo-touring-club',
  },
  {
    names: ['Casa Baglioni Milan', 'Casa Baglioni Milano', 'Casa Baglioni'],
    street: 'Via dei Giardini',
    houseNumbers: ['21'],
    file: null,
    website: 'https://milan.baglionihotels.com/it/camere',
  },
  {
    names: ['Hotel Amico', 'Hotel Amico Milano', 'Hotel Amico Milan'],
    street: 'Via Varesina',
    houseNumbers: ['214'],
    file: null,
    website: 'https://www.hotelamicomilano.eu/',
  },
  {
    names: ['Hotel Auriga', 'Hotel Auriga Milan', 'Hotel Auriga Milano'],
    street: 'Via Giovanni Battista Pirelli',
    alternateStreet: 'Via G. B. Pirelli',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.auriga-milano.com/',
  },
  {
    names: ['Hotel Berna', 'Hotel Berna Milan', 'Hotel Berna Milano'],
    street: 'Via Napo Torriani',
    houseNumbers: ['18'],
    file: null,
    website: 'https://uvethotels.com/hotelberna/en/contacts/',
  },
  {
    names: ['Hotel Regina', 'Hotel Regina Milano', 'Hotel Regina Milan'],
    street: 'Via Cesare Correnti',
    houseNumbers: ['13'],
    file: null,
    website: 'https://www.hotelregina.it/en/where-we-are/',
  },
  {
    names: ['Hotel Manzoni', 'Hotel Manzoni Milan', 'Hotel Manzoni Milano'],
    street: 'Via Santo Spirito',
    houseNumbers: ['20'],
    file: null,
    website: 'https://hotelmanzoni.com/contatti/',
  },
  {
    names: [
      'Sina De La Ville',
      'Sina De La Ville Milan',
      'Sina De La Ville Milano',
      'Hotel De La Ville',
    ],
    street: 'Via Hoepli',
    alternateStreet: 'Via Ulrico Hoepli',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.sinahotels.com/en/h/sina-de-la-ville-milan/location.html',
  },
  {
    names: ['Hotel Spadari al Duomo', 'Spadari al Duomo'],
    street: 'Via Spadari',
    houseNumbers: ['11'],
    file: null,
    website: 'https://www.spadarihotel.com/en/contact-us/',
  },
  {
    names: [
      'Rosa Grand Milano',
      'Rosa Grand Milan',
      'Rosa Grand Milano - Starhotels Collezione',
      'Rosa Grand Milano Starhotels Collezione',
      'Rosa Grand',
    ],
    street: 'Piazza Fontana',
    houseNumbers: ['3'],
    file: null,
    website: 'https://collezione.starhotels.com/en/our-hotels/rosa-grand-milan/contacts.html',
  },
  {
    names: [
      'Tivoli President Milano',
      'Tivoli President Milano Hotel',
      'NH Collection Milano President',
      'NH Collection Milan President',
    ],
    street: 'Largo Augusto',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.tivolihotels.com/en/tivoli-president-milano-hotel',
  },
  {
    names: [
      'The Westin Palace, Milan',
      'The Westin Palace Milan',
      'Westin Palace Milan',
      'The Westin Palace Milano',
    ],
    street: 'Piazza della Repubblica',
    houseNumbers: ['20'],
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/milwi-the-westin-palace-milan/overview/?EM=DNM_WESTINPALACEMILAN.COM',
  },
  // Reconciled against central directory results; preserve exact civic-number checks.
  {
    names: ['Room Mate Giulia Hotel', 'Room Mate Giulia', 'Room Mate Collection Giulia'],
    street: 'Via Silvio Pellico',
    houseNumbers: ['4'],
    file: null,
    website: 'https://room-matehotels.com/gb/hotel-giulia-milan/',
  },
  {
    names: ['ODSweet Hotel', 'ODSweet Hotel Milano', 'ODSweet Duomo Milano Hotel'],
    street: 'Via Giuseppe Mazzini',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.odsweethotel.com/en/contacts',
    alternateStreet: 'Via Mazzini',
  },
  {
    names: ['Hotel Rio', 'Hotel Rio Milano', 'Hotel Rio Milan'],
    street: 'Via Giuseppe Mazzini',
    houseNumbers: ['8'],
    file: null,
    website: 'https://hotelriomilano.it/en/location-and-access/',
    alternateStreet: 'Via Mazzini',
  },
  {
    names: ['Hotel La Madonnina', 'La Madonnina Hotel'],
    street: 'Via Giuseppe Mazzini',
    houseNumbers: ['10'],
    file: null,
    website: 'https://hotellamadonninamilano.it/en/location.php',
    alternateStreet: 'Via Mazzini',
  },
  {
    names: ['Straf Hotel', 'STRAFhotel&bar', 'STRAF, Milan, a Member of Design Hotels'],
    street: 'Via San Raffaele',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.straf.it/en/',
  },
  {
    names: ['Galleria Vik Milano', 'Galleria Vik Milano, an SLH Hotel'],
    street: 'Via Silvio Pellico',
    houseNumbers: ['8', '8a'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/mxpgvlx-galleria-vik-milano/hotel-location/',
  },
  {
    names: ['The Gray', 'Sina The Gray'],
    street: 'Via San Raffaele',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.sinahotels.com/en/h/sina-the-gray-milan/location.html',
  },
  {
    names: ['Victor Boutique Hotel'],
    street: 'Via Victor Hugo',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.victorboutiquehotel.com/en',
  },
  {
    names: ['Matilde Boutique Hotel'],
    street: 'Via Spadari',
    houseNumbers: ['1'],
    file: null,
    website: 'https://matildeboutiquehotel.com/en/contact/',
  },
  {
    names: ['The Street Milano Duomo', 'The Street Milano Duomo | a Design Boutique Hotel'],
    street: 'Via Santa Radegonda',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.thestreetmilano.com/',
  },
  {
    names: ['M20 Boutique Hotel', 'M20 Milano'],
    street: 'Via Giuseppe Mazzini',
    houseNumbers: ['20'],
    file: null,
    website: 'https://m20milano.com/contact.html',
    alternateStreet: 'Via Mazzini',
  },
];

// Florence street numbers are exact: a red commercial number is not the same as a black civic number.
// Reviewed historic hotel exteriors have a distinct file; other properties retain the website fallback.
/** @type {CuratedStayEntry[]} */
const florence = [
  {
    names: [
      'Porta Rossa Hotel Firenze, Colbert Collection',
      'Porta Rossa Hotel Firenze Colbert Collection',
      'NH Collection Firenze Porta Rossa',
      'NH Collection Florence Porta Rossa',
      'NH Collection Porta Rossa',
      'Hotel Porta Rossa',
    ],
    street: 'Via Porta Rossa',
    houseNumbers: ['19'],
    file: 'Palazzo Bartolini Torrigiani, esterno 02.jpg',
    website: 'https://www.nh-collection.com/en/hotel/porta-rossa-hotel-firenze-colbert-collection',
  },
  {
    names: [
      'Helvetia & Bristol Firenze',
      'Helvetia & Bristol Firenze – Starhotels Collezione',
      'Helvetia & Bristol Firenze - Starhotels Collezione',
      'Helvetia & Bristol Florence',
      'Hotel Helvetia & Bristol',
      'Helvetia and Bristol',
    ],
    street: 'Via dei Pescioni',
    alternateStreet: "Via de' Pescioni",
    houseNumbers: ['2'],
    file: "Via degli Strozzi angolo via dei pescioni 2, palazzo dell'hotel helvetia & bristol, 01.jpg",
    website:
      'https://collezione.starhotels.com/en/our-hotels/helvetia-and-bristol-florence/hotel.html',
  },
  {
    names: ['Hotel Roma', 'Hotel Roma Florence', 'Hotel Roma Firenze'],
    street: 'Piazza Santa Maria Novella',
    alternateStreet: 'Piazza di Santa Maria Novella',
    houseNumbers: ['8'],
    file: 'Firenze Hotel Roma Esterno.jpg',
    website:
      'https://www.hotelromaflorence.com/en/florence-hotel-4-stars-firenze-italy/4-star-hotel-historic-center-florence',
  },
  {
    names: [
      'Hotel Savoy',
      'Hotel Savoy Florence',
      'Hotel Savoy Firenze',
      'Rocco Forte Hotel Savoy',
    ],
    street: 'Piazza della Repubblica',
    houseNumbers: ['7'],
    file: 'Piazza della repubblica 7, palazzo savoia 01.jpg',
    website: 'https://www.roccofortehotels.com/hotels-and-resorts/hotel-savoy/',
  },
  {
    names: [
      'Rivoli Boutique Hotel',
      'Hotel Rivoli',
      'Hotel Rivoli Florence',
      'Rivoli Boutique Hotel Florence',
    ],
    street: 'Via della Scala',
    houseNumbers: ['33'],
    file: 'Via della Scala 33, hotel rivoli, esterno 01.jpg',
    website: 'https://hotelrivoli.it/en/contacts/',
  },
  {
    names: ['Hotel Palazzo Guadagni', 'Palazzo Guadagni', 'Palazzo Guadagni Hotel'],
    street: 'Piazza Santo Spirito',
    alternateStreet: 'Piazza di Santo Spirito',
    houseNumbers: ['9'],
    file: 'Piazza di Santo Spirito 9-10, casa e palazzo guadagni 01.jpg',
    website: 'https://www.palazzoguadagni.com/en/hotel-palazzo-guadagni-contact-en/',
  },
  {
    names: ['Hotel Palazzo dal Borgo', 'Palazzo dal Borgo', 'Hotel Palazzo Dal Borgo Florence'],
    street: 'Via della Scala',
    houseNumbers: ['6'],
    file: 'Via della scala 6, palazzo dal borgo, 01.jpg',
    website: 'https://www.hotelpalazzodalborgo.it/en/philosophy-palazzo-dal-borgo-florence/',
  },
  {
    names: [
      'Hotel Berchielli',
      'Hotel Berchielli Florence',
      'Hotel Berchielli Firenze',
      'Albergo Berchielli',
    ],
    street: 'Lungarno degli Acciaiuoli',
    alternateStreet: 'Lungarno Acciaiuoli',
    houseNumbers: ['14'],
    file: 'Lungarno acciaiuoli 14, albergo berchielli 01.JPG',
    website: 'https://www.berchielli.it/en/hotel-lungarno-acciaiuoli',
  },
  {
    names: [
      'Hotel Santa Maria Novella',
      'Santa Maria Novella Hotel',
      'Hotel Santa Maria Novella Florence',
    ],
    street: 'Piazza Santa Maria Novella',
    alternateStreet: 'Piazza di Santa Maria Novella',
    houseNumbers: ['1'],
    file: "Piazza Santa Maria Novella 1-2-3-4-5, palazzo dell'albergo Santa Maria Novella, 02.jpg",
    website: 'https://www.hotelsantamarianovella.it/en/hotel-florence/hotel-florence',
  },
  {
    names: ['Hotel Balestri', 'Hotel Balestri Florence', 'Hotel Balestri Firenze'],
    street: 'Piazza Mentana',
    houseNumbers: ['7'],
    file: 'Firenze, piazza mentana, albergo balestri.jpg',
    website: 'https://www.hotel-balestri.it/en',
  },
  {
    names: [
      'Grand Hotel Baglioni',
      'Grand Hotel Baglioni Florence',
      'Grand Hotel Baglioni Firenze',
    ],
    street: "Piazza dell'Unità Italiana",
    alternateStreet: 'Piazza dell’Unità Italiana',
    houseNumbers: ['6'],
    file: 'Grand Hotel Baglioni 775.JPG',
    website: 'https://www.hotelbaglioni.it/en/location-e-contacts.html',
  },
  {
    names: [
      'The Excelsior, a Luxury Collection Hotel, Florence',
      'The Excelsior a Luxury Collection Hotel Florence',
      'The Westin Excelsior Florence',
      'The Westin Excelsior, Florence',
      'Hotel Excelsior Florence',
    ],
    street: 'Piazza Ognissanti',
    alternateStreet: "Piazza d'Ognissanti",
    houseNumbers: ['3'],
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/flrhe-the-excelsior-a-luxury-collection-hotel-florence/overview/',
  },
  {
    names: ['Hotel degli Orafi', 'Hotel Orafi', 'Hotel degli Orafi Florence'],
    street: 'Lungarno degli Archibusieri',
    alternateStreet: 'Lungarno Archibusieri',
    houseNumbers: ['4'],
    file: null,
    website: 'https://hotelorafi.it/contacts/',
  },
  {
    names: ['Grand Hotel Minerva', 'Grand Hotel Minerva Florence', 'Hotel Minerva Florence'],
    street: 'Piazza Santa Maria Novella',
    alternateStreet: 'Piazza di Santa Maria Novella',
    houseNumbers: ['16'],
    file: null,
    website: 'https://grandhotelminerva.com/art-at-grand-hotel-minerva/',
  },
  {
    names: ['Plaza Hotel Lucchesi', 'Plaza Hotel Lucchesi Florence', 'Hotel Lucchesi'],
    street: 'Lungarno della Zecca Vecchia',
    houseNumbers: ['38'],
    file: null,
    website: 'https://www.hotelplazalucchesi.it/en/',
  },
  {
    names: [
      'River Hotel & Spa',
      'LHP Hotel River & Spa',
      'LHP River Hotel & Spa',
      'Hotel River',
      'Hotel River & Spa',
    ],
    street: 'Lungarno della Zecca Vecchia',
    houseNumbers: ['18'],
    file: null,
    website: 'https://www.hotelriver.com/',
  },
  {
    names: [
      "Hotel L'Orologio",
      'Hotel L’Orologio',
      "Hotel L'Orologio Florence",
      "Hotel L'Orologio Firenze",
    ],
    street: 'Piazza Santa Maria Novella',
    alternateStreet: 'Piazza di Santa Maria Novella',
    houseNumbers: ['24'],
    file: null,
    website: 'https://www.hotelorologioflorence.com/',
  },
  {
    names: [
      'Brunelleschi Hotel',
      'Hotel Brunelleschi',
      'Brunelleschi Hotel Florence',
      'Hotel Brunelleschi Firenze',
    ],
    street: 'Piazza Santa Elisabetta',
    alternateStreet: "Piazza Sant'Elisabetta",
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.hotelbrunelleschi.it/contacts/',
  },
  {
    names: ['Hotel Croce di Malta', 'Hotel Croce di Malta Florence', 'Croce di Malta'],
    street: 'Via della Scala',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.crocedimaltaflorence.com/location.php',
  },
  {
    names: [
      'B&B HOTEL Firenze Laurus al Duomo',
      'B&B Hotel Firenze Laurus al Duomo',
      'Hotel Laurus al Duomo',
      'Laurus al Duomo',
    ],
    street: "Via de' Cerretani",
    alternateStreet: 'Via Cerretani',
    houseNumbers: ['54/r', '54r'],
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/firenze-laurus-al-duomo',
  },
  // Reconciled central directory properties; keep exact civic-number checks.
  {
    names: ['Albergo Firenze'],
    street: 'Piazza dei Donati',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotelfirenze-fi.it/en/location/',
    alternateStreet: 'Piazza De’ Donati',
  },
  {
    names: ['Hotel Davanzati'],
    street: 'Via Porta Rossa',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.hoteldavanzati.it/hotel-downtown-florence',
  },
];

// Venice uses district (sestiere) civic numbers; the district and exact number identify each hotel.
/** @type {CuratedStayEntry[]} */
const venice = [
  {
    names: [
      'Palazzo Marcello Hotel Al Sole',
      'Hotel Al Sole',
      'Palazzo Marcello Hotel Al Sole Venice',
      'Al Sole',
    ],
    street: 'Santa Croce',
    houseNumbers: ['134/136'],
    file: 'Palazzo Marcello (Venice).jpg',
    website: 'https://www.alsolehotels.com/en/contacts',
  },
  {
    names: [
      "Ca' Maria Adele",
      'Ca’ Maria Adele',
      "Hotel Ca' Maria Adele",
      'Hotel Ca’ Maria Adele',
      'Ca Maria Adele',
    ],
    street: 'Dorsoduro',
    houseNumbers: ['111'],
    file: 'Hotel Ca Maria Adele.JPG',
    website: 'https://www.camariaadele.it/contacts/',
  },
  {
    names: ['Hotel Colombina', 'Colombina Hotel', 'Hotel Colombina Venice'],
    street: 'Castello',
    houseNumbers: ['4416'],
    file: 'Hotel colombina ponte del remedio.JPG',
    website: 'https://hotelcolombina.com/en/contatti/',
    alternateStreet: 'Calle del Remedio',
  },
  {
    names: [
      'Baglioni Hotel Luna',
      'Baglioni Hotel Luna Venice',
      'Luna Hotel Baglioni',
      'Hotel Luna Baglioni',
    ],
    street: 'San Marco',
    houseNumbers: ['1243'],
    file: 'Hotel Luna Baglioni.JPG',
    website: 'https://venice.baglionihotels.com/contact-us',
    alternateStreet: "Calle Larga de l'Ascension",
  },
  {
    names: [
      'The Gritti Palace, a Luxury Collection Hotel, Venice',
      'The Gritti Palace',
      'Gritti Palace',
      'Gritti Palace Hotel',
      'The Gritti Palace a Luxury Collection Hotel Venice',
    ],
    street: 'Campo Santa Maria del Giglio',
    houseNumbers: ['2467'],
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/vcegl-the-gritti-palace-a-luxury-collection-hotel-venice/overview/',
    alternateStreet: 'San Marco',
  },
  {
    names: [
      "Ca' Sagredo Hotel",
      'Ca’ Sagredo Hotel',
      'Ca Sagredo Hotel',
      "Hotel Ca' Sagredo",
      "Ca' Sagredo",
    ],
    street: 'Campo Santa Sofia',
    houseNumbers: ['4198/99'],
    file: null,
    website: 'https://www.casagredohotel.com/location-contacts/',
    alternateStreet: 'Cannaregio',
  },
  {
    names: ['Aman Venice'],
    street: 'Calle Tiepolo',
    houseNumbers: ['1364'],
    file: null,
    website: 'https://www.aman.com/hotels/aman-venice',
    alternateStreet: 'San Polo',
  },
  {
    names: [
      'Palazzo Barocci',
      'Hotel Palazzo Barocci',
      'NH Collection Venezia Palazzo Barocci',
      'NH Collection Venice Palazzo Barocci',
    ],
    street: 'Corte de l’Albero',
    houseNumbers: ['3878/a'],
    file: null,
    website: 'https://www.palazzobarocci.com/en/',
    alternateStreet: 'San Marco',
  },
  {
    names: [
      'CHC Continental, BW Premier Collection',
      'BW Premier Collection CHC Continental',
      'Hotel CHC Continental Venice',
      'Hotel Continental Venice',
      'Hotel Continental',
    ],
    street: 'Lista di Spagna',
    houseNumbers: ['166'],
    file: null,
    website: 'https://www.hotelcontinentalvenice.com/en/contacts-hotel-location-venice/',
    alternateStreet: 'Cannaregio',
  },
  {
    names: [
      'Four Seasons Hotel Danieli, Venice',
      'Four Seasons Hotel Danieli Venice',
      'Danieli, A Four Seasons Hotel, Venice',
      'Hotel Danieli',
      'Danieli Venice',
    ],
    street: 'Riva degli Schiavoni',
    houseNumbers: ['4196'],
    file: null,
    website: 'https://www.fourseasons.com/venice/',
    alternateStreet: 'Castello',
  },
  {
    names: [
      'Londra Palace Venezia',
      'Londra Palace',
      'Hotel Londra Palace',
      'Londra Palace Venice',
    ],
    street: 'Riva degli Schiavoni',
    houseNumbers: ['4171'],
    file: null,
    website: 'https://www.londrapalace.com/en/location.html',
    alternateStreet: 'Castello',
  },
  {
    names: [
      'Hotel Monaco & Grand Canal',
      'Monaco & Grand Canal',
      'Monaco and Grand Canal',
      'Hotel Monaco and Grand Canal',
      'Hotel Monaco Grand Canal',
    ],
    street: 'San Marco',
    houseNumbers: ['1332'],
    file: null,
    website: 'https://www.hotelmonaco.it/en/contacts-hotel-monaco-venice/',
  },
  {
    names: ['Hotel Principe', 'Hotel Principe Venice', 'Principe Hotel'],
    street: 'Lista di Spagna',
    houseNumbers: ['146'],
    file: null,
    website: 'https://www.hotelprincipevenice.it/',
    alternateStreet: 'Cannaregio',
  },
  {
    names: ['Hotel Rialto', 'Rialto Hotel', 'Hotel Rialto Venice'],
    street: 'San Marco',
    houseNumbers: ['5149'],
    file: null,
    website: 'https://www.rialtohotel.com/',
    alternateStreet: 'Riva del Ferro',
  },
  {
    names: [
      'Hotel Cavalletto & Doge Orseolo',
      'Hotel Cavalletto e Doge Orseolo',
      'Cavalletto & Doge Orseolo',
      'Hotel Cavalletto',
    ],
    street: 'Sotoportego del Cavalletto',
    houseNumbers: ['1107'],
    file: null,
    website: 'https://www.hotelcavallettovenice.com/location/',
    alternateStreet: 'San Marco',
  },
  {
    names: ['Al Ponte Antico', 'Hotel Al Ponte Antico', 'Al Ponte Antico Hotel'],
    street: 'Cannaregio',
    houseNumbers: ['5768'],
    file: null,
    website: 'https://www.alponteantico.com/map/',
    alternateStreet: 'Calle dell’Aseo',
  },
  {
    names: ['Liassidi Palace Hotel', 'Hotel Liassidi Palace', 'Liassidi Palace'],
    street: 'Castello',
    houseNumbers: ['3405'],
    file: null,
    website: 'https://www.liassidipalacehotel.com/en/',
    alternateStreet: 'Ponte dei Greci',
  },
  {
    names: ['Hotel Palazzo Priuli', 'Palazzo Priuli'],
    street: 'Castello',
    houseNumbers: ['4979/b'],
    file: null,
    website: 'https://www.hotelpriuli.com/eng/hotel/',
  },
  {
    names: ['Ruzzini Palace Hotel', 'Hotel Ruzzini Palace', 'Ruzzini Palace'],
    street: 'Castello',
    houseNumbers: ['5866'],
    file: null,
    website: 'https://www.ruzzinipalace.com/contacts',
    alternateStreet: 'Campo Santa Maria Formosa',
  },
  // Reconciled central listings; exact reviewed street and civic number are required.
  {
    names: ['Hotel San Luca', 'San Luca Hotel'],
    street: 'Calle dei Fabbri',
    houseNumbers: ['4671'],
    file: null,
    website: 'https://www.hotelsanlucavenezia.it/en/location/',
  },
  {
    names: ['Hotel Alcyone', 'Alcyone Hotel'],
    street: 'Calle dei Fabbri',
    houseNumbers: ['4712'],
    file: null,
    website: 'https://bzarhotels.it/hotel/alcyone-hotel-venice/',
  },
  {
    names: ['Hotel Al Codega', 'Al Codega Hotel'],
    street: 'Corte del Forno Vecio',
    houseNumbers: ['4435'],
    file: null,
    website: 'https://www.hotelalcodega.com/',
    alternateStreet: 'Corte del Forno Vecchio',
  },
  {
    names: ['Hotel Bella Venezia', 'Bella Venezia Hotel'],
    street: 'Calle dei Fabbri',
    houseNumbers: ['4710'],
    file: null,
    website: 'https://www.bellaveneziahotel.it/location',
  },
];

// Naples properties retain website links when no cleared exterior photograph is available.
/** @type {CuratedStayEntry[]} */
const naples = [
  {
    names: [
      'Eurostars Hotel Excelsior',
      'Eurostars Excelsior',
      'Hotel Excelsior',
      'Hotel Excelsior Naples',
    ],
    street: 'Via Partenope',
    houseNumbers: ['48'],
    file: null,
    website: 'https://www.eurostarshotels.co.uk/eurostars-hotel-excelsior.html',
  },
  {
    names: ['Grand Hotel Santa Lucia', 'Grand Hotel Santa Lucia Naples'],
    street: 'Via Partenope',
    houseNumbers: ['46'],
    file: null,
    website: 'https://www.santalucia.it/en/location-and-contacts/',
  },
  {
    names: ['Grand Hotel Vesuvio', 'Grand Hotel Vesuvio Naples', 'Grande Albergo Vesuvio'],
    street: 'Via Partenope',
    houseNumbers: ['45'],
    file: null,
    website: 'https://www.vesuvio.it/en/contacts/',
  },
  {
    names: ['UNA Hotels Napoli', 'UNA Hotel Napoli', 'UNAHOTELS Napoli', 'UNA Hotels Naples'],
    street: 'Piazza Giuseppe Garibaldi',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.unaitalianhospitality.com/en/hotels/una-hotels-napoli',
    alternateStreet: 'Piazza Garibaldi',
  },
  {
    names: [
      "Grand Hotel Parker's",
      'Grand Hotel Parker’s',
      'Grand Hotel Parkers',
      "Grand Hotel Parker's Naples",
    ],
    street: 'Corso Vittorio Emanuele',
    houseNumbers: ['135'],
    file: null,
    website: 'https://en.grandhotelparkers.it/parker-s',
    alternateStreet: 'C.so Vittorio Emanuele',
  },
  {
    names: [
      'Renaissance Naples Hotel Mediterraneo',
      'Renaissance Naples Mediterraneo',
      'Renaissance Hotel Mediterraneo',
    ],
    street: 'Via Ponte di Tappia',
    houseNumbers: ['25'],
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/napbr-renaissance-naples-hotel-mediterraneo/overview/',
  },
  {
    names: ['NH Napoli Panorama', 'NH Naples Panorama', 'NH Napoli Ambassador'],
    street: 'Via Medina',
    houseNumbers: ['70'],
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-napoli-panorama',
  },
  {
    names: [
      'BW Signature Collection Hotel Paradiso',
      'Hotel Paradiso, BW Signature Collection',
      'Hotel Paradiso Naples',
      'Hotel Paradiso Napoli',
    ],
    street: 'Via Catullo',
    houseNumbers: ['11'],
    file: null,
    website: 'https://www.hotelparadisonapoli.it/en/map-directions.aspx',
  },
  {
    names: [
      'Palazzo Caracciolo Naples, Tapestry Collection by Hilton',
      'Palazzo Caracciolo Naples',
      'Palazzo Caracciolo Napoli',
      'Palazzo Caracciolo MGallery',
    ],
    street: 'Via Carbonara',
    houseNumbers: ['112'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/napitup-palazzo-caracciolo-naples/hotel-location/',
  },
  {
    names: [
      'Hotel Piazza Bellini',
      'Hotel Piazza Bellini & Apartments',
      'Hotel Piazza Bellini and Apartments',
    ],
    street: 'Via S.M. di Costantinopoli',
    houseNumbers: ['101'],
    file: null,
    website: 'https://www.hotelpiazzabellini.com/',
    alternateStreet: 'Via Santa Maria di Costantinopoli',
  },
  {
    names: ['Grand Hotel Oriente', 'Grand Hotel Oriente Naples'],
    street: 'Via Armando Diaz',
    houseNumbers: ['44'],
    file: null,
    website: 'https://www.grandhoteloriente.it/en/location-e-contacts/',
    alternateStreet: 'Via Diaz',
  },
  {
    names: [
      'Hotel San Francesco Al Monte',
      'San Francesco Al Monte',
      'Hotel San Francesco al Monte',
    ],
    street: 'Corso Vittorio Emanuele',
    houseNumbers: ['328'],
    file: null,
    website: 'https://sanfrancescoalmonte.it/how-to-reach-us.html',
    alternateStreet: 'C.so Vittorio Emanuele',
  },
  {
    names: [
      'Decumani Hotel de Charme',
      'Hotel Decumani de Charme',
      'Decumani Hotel de Charme Naples',
    ],
    street: 'Via San Giovanni Maggiore Pignatelli',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.decumani.com/en/contacts/',
  },
  {
    names: ['Hotel Palazzo Alabardieri', 'Palazzo Alabardieri'],
    street: 'Via Alabardieri',
    houseNumbers: ['38'],
    file: null,
    website: 'https://www.palazzoalabardieri.it/en',
  },
  {
    names: ['Palazzo Salgar', 'Hotel Palazzo Salgar'],
    street: 'Via Nuova Marina',
    houseNumbers: ['120'],
    file: null,
    website: 'https://www.palazzosalgar.com/en/contact-us/',
  },
  {
    names: ['Palazzo Turchini', 'Hotel Palazzo Turchini'],
    street: 'Via Medina',
    houseNumbers: ['21/22'],
    file: null,
    website: 'https://www.palazzoturchini.it/en/contact-hotel-palazzo-turchini-in-naples/',
  },
  {
    names: ['Chiaja Hotel de Charme', 'Chiaia Hotel de Charme', 'Hotel Chiaja de Charme'],
    street: 'Via Chiaia',
    houseNumbers: ['216'],
    file: null,
    website: 'https://www.hotelchiaja.it/en/',
  },
  {
    names: ['Starhotels Terminus', 'Starhotels Hotel Terminus', 'Hotel Terminus Naples'],
    street: 'Piazza Garibaldi',
    houseNumbers: ['91'],
    file: null,
    website: 'https://www.starhotels.com/en/our-hotels/terminus-naples/location.html',
    alternateStreet: 'Piazza Giuseppe Garibaldi',
  },
  {
    names: ['B&B Hotel Napoli', 'B&B Hotel Naples', 'B&B HOTEL Napoli'],
    street: 'Piazza Garibaldi',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/napoli',
    alternateStreet: 'Piazza Giuseppe Garibaldi',
  },
  // Reconciled central listings; exact independently reviewed civic addresses.
  {
    names: ['MH Design Hotel'],
    street: 'Via Chiaia',
    houseNumbers: ['238', '245'],
    file: null,
    website: 'https://www.mhhotel.it/en/how-to-reach-us/',
  },
  {
    names: ['Hotel Matilde', 'Matilde Lifestyle Hotel'],
    street: 'Piazzetta Matilde Serao',
    houseNumbers: ['7', '7/piano1-interno1', '7/piano 1 - interno 1'],
    file: null,
    website: 'https://www.matildehotel.com/en/get-in-touch/',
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
  },
  {
    names: ['Aparthotel Plebiscito', 'Hotel Plebiscito ApartHotel', 'Hotel Plebiscito'],
    street: 'Via Chiaia',
    houseNumbers: ['79'],
    file: null,
    website: 'https://www.aparthotelplebiscito.eu/en/',
  },
];

// Brussels uses bilingual streets, exact civic numbers and four-digit Belgian postal codes.
/** @type {CuratedStayEntry[]} */
const brussels = [
  {
    names: [
      'NH Collection Brussels Centre',
      'NH Collection Brussels Center',
      'NH Atlanta Brussels',
    ],
    street: 'Boulevard Adolphe Max',
    houseNumbers: ['7'],
    file: 'Belgique - Bruxelles - Hôtel Atlanta - 01.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-brussels-centre/map',
    alternateStreet: 'Adolphe Maxlaan',
    postalCode: '1000',
  },
  {
    names: [
      'Corinthia Brussels',
      'Corinthia Grand Hotel Astoria Brussels',
      'Hotel Astoria Brussels',
      'Grand Hotel Astoria',
    ],
    street: 'Rue Royale',
    houseNumbers: ['103'],
    file: "Façade de l'Astoria, 2011.jpg",
    website: 'https://www.corinthia.com/en-gb/brussels/contact-us/',
    alternateStreet: 'Koningsstraat',
    postalCode: '1000',
  },
  {
    names: ['Hotel Espérance', 'Hotel Esperance', 'Hôtel Espérance', 'Hotel Esperance Brussels'],
    street: 'Rue du Finistère',
    houseNumbers: ['1/3', '1-3'],
    file: "Bruxelles - L'espérance - Façade.jpg",
    website: 'https://www.hotel-esperance.be/contact-uk/?lang=en',
    alternateStreet: 'Finisterraestraat',
    postalCode: '1000',
  },
  {
    names: ['Hotel Fleur de Ville', 'Hôtel Fleur de Ville', 'Hotel Fleur de Ville Brussels'],
    street: 'Rue du Fossé aux Loups',
    houseNumbers: ['46'],
    file: "Caisse Générale d'Épargne et de Retraite 02.JPG",
    website: 'https://www.hotelfleurdeville.com/en/contact/',
    alternateStreet: 'Wolvengracht',
    postalCode: '1000',
  },
  {
    names: ['The Hotel Brussels', 'The Hotel. Brussels', 'The Hotel'],
    street: 'Boulevard de Waterloo',
    houseNumbers: ['38'],
    file: 'The Hotel Brussels.jpg',
    website: 'https://thehotel-brussels.be/',
    alternateStreet: 'Waterloolaan',
    postalCode: '1000',
  },
  {
    names: [
      'Hotel Amigo',
      'Hotel Amigo Brussels',
      'Rocco Forte Hotel Amigo',
      'Hotel Amigo, a Rocco Forte Hotel',
    ],
    street: "Rue de l'Amigo",
    houseNumbers: ['1-3'],
    file: 'Hotel Amigo, Brussels.jpg',
    website: 'https://www.roccofortehotels.com/hotels-and-resorts/hotel-amigo/',
    alternateStreet: 'Vruntstraat',
    postalCode: '1000',
  },
  {
    names: [
      'Hotel Le Plaza',
      'Le Plaza Hotel Brussels',
      'Hotel Le Plaza Brussels',
      'Le Plaza Brussels',
    ],
    street: 'Boulevard Adolphe Max',
    houseNumbers: ['118-126'],
    file: 'Belgique - Bruxelles - Hôtel Plaza - 01.jpg',
    website: 'https://www.leplaza-brussels.be/en/contact/',
    alternateStreet: 'Adolphe Maxlaan',
    postalCode: '1000',
  },
  {
    names: [
      'Brussels Marriott Hotel Grand Place',
      'Marriott Brussels Grand Place',
      'Brussels Marriott Grand Place',
    ],
    street: 'Rue Auguste Orts',
    houseNumbers: ['3-7'],
    file: 'Brussels Marriott Hotel Grand Place - View of the facade from Rue de la Bourse with pedestrian street traffic.jpg',
    website:
      'https://www.marriott.com/en-us/hotels/brudt-brussels-marriott-hotel-grand-place/overview/',
    alternateStreet: 'Auguste Ortsstraat',
    postalCode: '1000',
  },
  {
    names: [
      'Radisson Collection Hotel, Grand Place Brussels',
      'Radisson Collection Hotel Grand Place Brussels',
      'Radisson Collection Grand Place Brussels',
      'Radisson Blu Royal Hotel Brussels',
    ],
    street: 'Rue du Fossé aux Loups',
    houseNumbers: ['47'],
    file: 'Radisson Collection Grand Place Hotel Brussels.01.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-collection-grand-place-brussels',
    alternateStreet: 'Wolvengracht',
    postalCode: '1000',
  },
  {
    names: ['OPO Hotel', 'OPO Hotel Brussels'],
    street: 'Rue Sainte-Catherine',
    houseNumbers: ['1', '1-3'],
    file: 'Anciens grands magasins « À La Vierge Noire », 21 novembre 2024 (01).jpg',
    website: 'https://www.opohotel.be/get-in-touch',
    alternateStreet: 'Sint-Katelijnestraat',
    postalCode: '1000',
  },
  {
    names: [
      'NH Brussels EU Berlaymont',
      'NH Brussels Berlaymont',
      'NH Hotel Brussels EU Berlaymont',
      'Silken Berlaymont Brussels',
    ],
    street: 'Boulevard Charlemagne',
    houseNumbers: ['11-19'],
    file: 'Silken Berlaymont Brussels.jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-brussels-eu-berlaymont/map',
    alternateStreet: 'Karel de Grotelaan',
    postalCode: '1000',
  },
  {
    names: [
      'Hotel Indigo Brussels - City',
      'Hotel Indigo Brussels - City Centre',
      'Hotel Indigo Brussels City',
      'Hotel Indigo Brussels City Centre',
    ],
    street: 'Place Charles Rogier',
    houseNumbers: ['20'],
    file: null,
    website: 'https://www.ihg.com/hotelindigo/hotels/gb/en/brussels/brupr/hoteldetail/directions',
    alternateStreet: 'Karel Rogierplein',
    locality: 'Saint-Josse-ten-Noode',
    postalCode: '1210',
    alternateLocality: 'Sint-Joost-ten-Node',
  },
  {
    names: [
      'DoubleTree by Hilton Brussels City',
      'DoubleTree by Hilton Brussels - City',
      'DoubleTree Brussels City',
    ],
    street: 'Rue Gineste',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/brudtdi-doubletree-brussels-city/hotel-location/',
    alternateStreet: 'Ginestestraat',
    locality: 'Saint-Josse-ten-Noode',
    postalCode: '1210',
    alternateLocality: 'Sint-Joost-ten-Node',
  },
  {
    names: [
      'ibis Styles Brussels Centre Rogier',
      'Hotel Siru',
      'Hotel Siru Brussels',
      'Hôtel Siru',
    ],
    street: 'Rue des Croisades',
    houseNumbers: ['2'],
    file: null,
    website: 'https://all.accor.com/hotel/C3B7/index.en.shtml',
    alternateStreet: 'Kruisvaartenstraat',
    locality: 'Saint-Josse-ten-Noode',
    postalCode: '1210',
    alternateLocality: 'Sint-Joost-ten-Node',
  },
  {
    names: [
      'Mercure Brussels Centre Rogier',
      'Hotel des Colonies Brussels by Mercure',
      'Hotel des Colonies',
    ],
    street: 'Rue du Progres',
    houseNumbers: ['9'],
    file: null,
    website: 'https://all.accor.com/hotel/C3B9/index.en.shtml',
    alternateStreet: 'Vooruitgangstraat',
    locality: 'Saint-Josse-ten-Noode',
    postalCode: '1210',
    alternateLocality: 'Sint-Joost-ten-Node',
  },
  {
    names: ['Hotel Le Dôme', 'Hotel Le Dome', 'Hôtel Le Dôme', 'Hotel Le Dome Brussels'],
    street: 'Boulevard du Jardin Botanique',
    houseNumbers: ['9-12-13', '12-13'],
    file: null,
    website: 'https://www.hotel-le-dome.be/en/location/',
    alternateStreet: 'Kruidtuinlaan',
    postalCode: '1000',
  },
  {
    names: ['Hilton Brussels Grand Place', 'Hilton Grand Place Brussels'],
    street: "Carrefour de l'Europe",
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/brugrhi-hilton-brussels-grand-place/hotel-location/',
    alternateStreet: 'Europakruispunt',
    postalCode: '1000',
  },
  {
    names: [
      'ibis Brussels City Centre',
      'Ibis Brussels Centre Sainte Catherine',
      'ibis Brussels City Center',
    ],
    street: 'Rue Joseph Plateau',
    houseNumbers: ['2'],
    file: null,
    website: 'https://all.accor.com/hotel/1454/index.en.shtml',
    postalCode: '1000',
  },
  {
    names: [
      'Novotel Brussels City Centre',
      'Novotel Brussels City Center',
      'Novotel Brussels Centre Tour Noire',
    ],
    street: 'Rue de la Vierge Noire',
    houseNumbers: ['32'],
    file: null,
    website: 'https://all.accor.com/hotel/2122/index.en.shtml',
    alternateStreet: 'Zwarte Lievevrouwstraat',
    postalCode: '1000',
  },
  {
    names: [
      'Catalonia Brussels',
      'Hotel Catalonia Brussels',
      'Catalonia Brussels Hotel',
      'Hotel Catalonia Forum',
    ],
    street: 'Avenue du Haut-Pont',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.cataloniahotels.com/en/hotel/catalonia-brussels',
    alternateStreet: 'Hoge Bruglaan',
    locality: 'Saint-Gilles',
    postalCode: '1060',
    alternateLocality: 'Sint-Gillis',
  },
  {
    names: ['Motel One Brussels', 'Motel One Brussel', 'Motel One Bruxelles'],
    street: 'Rue Royale',
    houseNumbers: ['120'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/brussels/hotel-brussels/',
    alternateStreet: 'Koningsstraat',
    postalCode: '1000',
  },
  {
    names: [
      'ibis Brussels Centre Gare Midi',
      'ibis Brussels Centre Gare du Midi',
      'Ibis Brussels Midi',
    ],
    street: "Rue d'Angleterre",
    houseNumbers: ['2-20'],
    file: null,
    website: 'https://all.accor.com/hotel/3152/index.en.shtml',
    locality: 'Saint-Gilles',
    postalCode: '1060',
    alternateLocality: 'Sint-Gillis',
  },
  {
    names: ['Hotel Hubert Grand Place', 'Hotel Hubert', 'Hotel Hubert-Grand Place'],
    street: "Rue d'Arenberg",
    houseNumbers: ['18'],
    file: null,
    website: 'https://www.hotelhubert-brussels.be/contact-location',
    alternateStreet: 'Rue Arenberg',
    postalCode: '1000',
  },
  // Reconciled against central directory results; preserve exact civic-number checks.
  {
    names: ['Hôtel des Galeries', 'Hotel des Galeries'],
    street: 'Rue des Bouchers',
    alternateStreet: 'Rue des Bouchers - Beenhouwersstraat',
    houseNumbers: ['36', '38', '36-38'],
    postalCode: '1000',
    file: 'Brussels Rue des Bouchers 36 Beenhouwerstraat 2013-07.jpg',
    website: 'https://hoteldesgaleries.be/contact/',
  },
];

// Antwerp properties use exact civic numbers and three city-language names.
/** @type {CuratedStayEntry[]} */
const antwerp = [
  {
    names: [
      'Botanic Sanctuary Antwerp',
      'Botanic Sanctuary Antwerp - The Leading Hotels of the World',
    ],
    street: 'Leopoldstraat',
    houseNumbers: ['26'],
    file: 'Botanic Sanctuary Antwerp.jpg',
    website: 'https://www.botanicantwerp.be/contact/',
    postalCode: '2000',
  },
  {
    names: ['Hilton Antwerp Old Town', 'Hilton Antwerpen Old Town', 'Hilton Antwerp'],
    street: 'Groenplaats',
    houseNumbers: ['32'],
    file: 'Hilton Antwerp Old Town.jpg',
    website: 'https://www.hilton.com/en-gb/hotels/anrhitw-hilton-antwerp-old-town/',
    postalCode: '2000',
  },
  {
    names: ['Hyllit Hotel', 'Hyllit Hotel Antwerp', 'Hyllit Hotel Antwerpen'],
    street: 'De Keyserlei',
    houseNumbers: ['28-30'],
    file: 'Hyllit Hotel Antwerp (2).jpg',
    website: 'https://www.hyllithotel.be/en/',
    postalCode: '2018',
  },
  {
    names: ['Leonardo Hotel Antwerpen', 'Leonardo Hotel Antwerp'],
    street: 'De Keyserlei',
    houseNumbers: ['59'],
    file: 'Leonardo Hotel Antwerpen (1).jpg',
    website: 'https://www.leonardo-hotels.com/antwerp/leonardo-hotel-antwerpen',
    postalCode: '2018',
  },
  {
    names: [
      'Radisson Blu Hotel, Antwerp City Centre',
      'Radisson Blu Hotel Antwerp City Centre',
      'Radisson Blu Astrid Hotel Antwerp',
      'Radisson Blu Astrid Hotel, Antwerp',
      'Radisson Blu Astrid Hotel',
    ],
    street: 'Koningin Astridplein',
    houseNumbers: ['7'],
    file: 'Radisson Blu Astrid Hotel, Antwerp.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-blu-antwerp',
    postalCode: '2018',
  },
  {
    names: ['De Keyser Hotel', 'De Keyser Hotel Antwerp', 'De Keyser Hotel Antwerpen'],
    street: 'De Keyserlei',
    houseNumbers: ['66-70', '66/70', '66'],
    file: 'View of the De Keyser Hotel in Antwerp.jpg',
    website: 'https://www.dekeyserhotel.be/',
    postalCode: '2018',
  },
  {
    names: [
      'Park Inn by Radisson Antwerp City Centre',
      'Park Inn by Radisson Antwerp',
      'Park Inn by Radisson Antwerpen',
    ],
    street: 'Koningin Astridplein',
    houseNumbers: ['14'],
    file: 'Building at Koningin Astridplein.jpg',
    website: 'https://www.radissonhotels.com/en-us/hotels/park-inn-antwerp',
    postalCode: '2018',
  },
  {
    names: ['Hotel FRANQ', 'FRANQ Hotel Antwerp', 'Hotel Franq Antwerp'],
    street: 'Kipdorp',
    houseNumbers: ['10-12'],
    file: null,
    website: 'https://www.hotelfranq.com/',
    postalCode: '2000',
  },
  {
    names: ['Hotel Julien', 'Hotel Julien Antwerp'],
    street: 'Korte Nieuwstraat',
    houseNumbers: ['24'],
    file: null,
    website: 'https://www.hotel-julien.com/',
    postalCode: '2000',
  },
  {
    names: ['Hotel Rubens - Grote Markt', 'Hotel Rubens Grote Markt', 'Hotel Rubens'],
    street: 'Oude Beurs',
    houseNumbers: ['29'],
    file: null,
    website: 'https://www.hotelrubensantwerp.be/en',
    postalCode: '2000',
  },
  {
    names: [
      'Sapphire House Antwerp',
      'Sapphire House Antwerp, Autograph Collection',
      'Sapphire House Antwerp Autograph Collection',
    ],
    street: 'Lange Nieuwstraat',
    houseNumbers: ['20-24'],
    file: null,
    website:
      'https://www.marriott.com/en-us/hotels/anrak-sapphire-house-antwerp-autograph-collection/overview/',
    postalCode: '2000',
  },
  {
    names: [
      'Lindner Hotel Antwerp',
      'Lindner Hotel Antwerp, part of JdV by Hyatt',
      'Lindner WTC Hotel & City Lounge Antwerp',
    ],
    street: 'Lange Kievitstraat',
    houseNumbers: ['125'],
    file: null,
    website: 'https://www.lindnerhotels.com/en/hotels/lindner-hotel-antwerp',
    postalCode: '2018',
  },
  {
    names: [
      'Hampton by Hilton Antwerp Central Station',
      'Hampton by Hilton Antwerpen Central Station',
      'Hampton by Hilton Antwerp Centraal Station',
    ],
    street: 'Pelikaanstraat',
    houseNumbers: ['10-16'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/anrcshx-hampton-antwerp-central-station/',
    postalCode: '2018',
  },
  {
    names: [
      'NH Collection Antwerp Centre',
      'NH Collection Antwerp Center',
      'NH Collection Antwerpen Centre',
    ],
    street: 'Pelikaanstraat',
    houseNumbers: ['84'],
    file: null,
    website: 'https://www.nh-collection.com/en/hotel/nh-collection-antwerp-centre',
    postalCode: '2018',
  },
  {
    names: [
      'ibis budget Antwerpen Centraal Station',
      'ibis budget Antwerp Central Station',
      'ibis budget Antwerp Centraal Station',
    ],
    street: 'Lange Kievitstraat',
    houseNumbers: ['145'],
    file: null,
    website: 'https://all.accor.com/hotel/6192/index.en.shtml',
    postalCode: '2018',
  },
  {
    names: ['B&B HOTEL Antwerpen Centrum', 'B&B Hotel Antwerp Centre', 'B&B Hotel Antwerp Center'],
    street: 'Frankrijklei',
    houseNumbers: ['36'],
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/antwerpen-centrum',
    postalCode: '2000',
  },
  {
    names: [
      'Holiday Inn Express Antwerp - City Centre',
      'Holiday Inn Express Antwerp City Centre',
      'Holiday Inn Express Antwerp City Center',
    ],
    street: 'Frankrijklei',
    houseNumbers: ['4-6'],
    file: null,
    website: 'https://www.ihg.com/holidayinnexpress/hotels/gb/en/antwerp/anrcc/hoteldetail',
    postalCode: '2000',
  },
  {
    names: [
      'Mercure Antwerpen City Center',
      'Mercure Antwerp City Center',
      'Mercure Antwerp City Centre',
    ],
    street: 'Frankrijklei',
    houseNumbers: ['53'],
    file: null,
    website: 'https://all.accor.com/hotel/C7G0/index.en.shtml',
    postalCode: '2000',
  },
  {
    names: ['Moxy Antwerp', 'Moxy Antwerpen'],
    street: 'Jan Van Gentstraat',
    houseNumbers: ['16'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/anrox-moxy-antwerp/overview/',
    postalCode: '2000',
  },
  {
    names: ['Hotel Pilar', 'Hotel Pilar Antwerp'],
    street: 'Leopold de Waelplaats',
    houseNumbers: ['34'],
    file: null,
    website: 'https://www.hotelpilar.be/',
    postalCode: '2000',
  },
  {
    names: ['Hotel O Kathedral', 'Hotel O Kathedral Antwerp', 'HotelO Kathedral'],
    street: 'Handschoenmarkt',
    houseNumbers: ['3/7', '3-7', '3'],
    file: null,
    website: 'https://www.hotelokathedral.com/en',
    postalCode: '2000',
  },
  {
    names: ['Theater Hotel', 'Theater Hotel Antwerp', 'Theater Hotel Antwerpen'],
    street: 'Arenbergstraat',
    houseNumbers: ['30'],
    file: null,
    website: 'https://www.theater-hotel.be/en/',
    postalCode: '2000',
  },
  // Reconciled against central directory results; preserve exact civic-number checks.
  {
    names: ['P6 Antwerp', 'Hotel P6 Antwerp'],
    street: 'Blauwmoezelstraat',
    houseNumbers: ['6'],
    file: null,
    website: 'https://p6-antwerp.be/en/contact-us/',
    postalCode: '2000',
  },
  {
    names: ['Hotel Matelote', 'Matelote'],
    street: 'Haarstraat',
    houseNumbers: ['11a'],
    file: null,
    website: 'https://www.hotel-matelote.be/index.html',
    postalCode: '2000',
  },
  {
    names: ["'t Sandt", '’t Sandt', "Hotel 't Sandt", 'Hotel ’t Sandt', "Hotel 't Sandt Antwerpen"],
    street: 'Zand',
    houseNumbers: ['17-19', '17', '13-19', '13/19'],
    file: 'Antwerpen Zand 17-19 - 34710 - onroerenderfgoed.jpg',
    website: 'https://www.hotel-sandt.be/',
    postalCode: '2000',
  },
  {
    names: ['Banks', 'Hotel Banks', 'Hotel BANKS Antwerp', 'Banks Antwerp'],
    street: 'Steenhouwersvest',
    houseNumbers: ['55'],
    file: null,
    website: 'https://www.banksantwerpen.be/en',
    postalCode: '2000',
  },
];

// Bruges properties use exact civic numbers; the hotel names distinguish shared addresses.
/** @type {CuratedStayEntry[]} */
const bruges = [
  {
    names: ['NH Brugge', 'NH Hotel Brugge', 'NH Bruges'],
    street: 'Boeveriestraat',
    houseNumbers: ['2'],
    file: 'Brugge Boeveriestraat 2 Refugium Sint-Andriesabdij.JPG',
    website: 'https://www.nh-hotels.com/en/hotel/nh-brugge',
    postalCode: '8000',
  },
  {
    names: [
      'Relais Bourgondisch Cruyce',
      'Hotel Relais Bourgondisch Cruyce',
      'Relais Bourgondisch Cruyce Hotel',
    ],
    street: 'Wollestraat',
    houseNumbers: ['41-47', '41'],
    file: 'Belgium-6047 - Hotel Relais Bourgondisch Cruyce (13902353033).jpg',
    website: 'https://www.relaisbourgondischcruyce.be/en/',
    postalCode: '8000',
  },
  {
    names: [
      'Hotel De Orangerie',
      'Hotel De Orangerie Bruges',
      'Hotel De Orangerie Brugge',
      'De Orangerie',
    ],
    street: 'Kartuizerinnenstraat',
    houseNumbers: ['10'],
    file: 'Bruges 20190109 042.jpg',
    website: 'https://hotelorangerie.be/',
    postalCode: '8000',
  },
  {
    names: ['Hotel De Tuilerieën', 'Hotel De Tuilerieen', 'De Tuilerieën', 'De Tuilerieen'],
    street: 'Dijver',
    houseNumbers: ['7'],
    file: 'Hotel de Tuilerieën in Brügge 2019.jpg',
    website: 'https://www.hoteltuilerieen.com/',
    postalCode: '8000',
  },
  {
    names: ['Hotel Duc de Bourgogne', 'Duc de Bourgogne', 'Hotel Restaurant Duc de Bourgogne'],
    street: 'Huidenvettersplein',
    houseNumbers: ['12'],
    file: 'Brugge Duc de Bourgogne R01.jpg',
    website: 'https://ducdebourgogne.be/en/',
    postalCode: '8000',
  },
  {
    names: ['Hotel Navarra Bruges', 'Hotel Navarra Brugge', 'Hotel Navarra'],
    street: 'Sint-Jakobsstraat',
    houseNumbers: ['41'],
    file: '"Grand Hôtel du Commerce" of "Grand Hôtel", heden "Hotel Navarra" - Sint-Jakobsstraat 41 - Brugge - 29674.JPG',
    website: 'https://www.hotelnavarra.com/about-us',
    postalCode: '8000',
  },
  {
    names: ['Crowne Plaza Brugge', 'Crowne Plaza Bruges', 'Crowne Plaza Brugge, an IHG Hotel'],
    street: 'Burg',
    houseNumbers: ['10'],
    file: 'Crowne Plaza Brugge, September 2024 01.jpg',
    website: 'https://www.ihg.com/crowneplaza/hotels/us/en/brugge/ostbe/hoteldetail',
    postalCode: '8000',
  },
  {
    names: [
      'Hotel Dukes’ Palace',
      "Hotel Dukes' Palace",
      "Dukes' Palace Brugge",
      "Dukes' Palace Bruges",
      'Dukes Palace Bruges',
      "Dukes' Palace",
    ],
    street: 'Prinsenhof',
    houseNumbers: ['8'],
    file: 'Prinsenhof (Palast) 1 Brügge.jpg',
    website: 'https://hoteldukespalace.com/contact/',
    postalCode: '8000',
  },
  {
    names: ['Hotel Montanus', 'Hotel Montanus Brugge', 'Montanus Hotel'],
    street: 'Nieuwe Gentweg',
    houseNumbers: ['78'],
    file: null,
    website: 'https://www.montanus.be/en/',
    postalCode: '8000',
  },
  {
    names: ['Hotel Sablon', 'Hotel Sablon Bruges', 'Hotel Sablon Brugge'],
    street: 'Kopstraat',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.hotelsablon.be/en',
    postalCode: '8000',
  },
  {
    names: ["Martin's Relais", "Martin's Relais Brugge", "Martin's Relais Bruges"],
    street: 'Genthof',
    houseNumbers: ['4a', '4 a'],
    file: null,
    website:
      'https://www.martinshotels.com/en/page/martins-relais/martins-relais-bruges-hotel-boutique-hotel.26630.html',
    postalCode: '8000',
  },
  {
    names: ["Martin's Brugge", "Martin's Bruges", "Martin's Brugge Hotel"],
    street: 'Oude Burg',
    houseNumbers: ['5'],
    file: null,
    website:
      'https://www.martinshotels.com/en/page/martins-brugge/martins-brugge-3-hotel-bruges-official-website.26630.html',
    postalCode: '8000',
  },
  {
    names: [
      'Grand Hotel Casselbergh',
      'Grand Hotel Casselbergh Brugge',
      'Grand Hotel Casselbergh Bruges',
    ],
    street: 'Hoogstraat',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.grandhotelcasselbergh.be/',
    postalCode: '8000',
  },
  {
    names: ['Hotel Aragon', 'Aragon Hotel', 'Aragon Hotel Brugge'],
    street: 'Naaldenstraat',
    houseNumbers: ['22'],
    file: null,
    website: 'https://www.aragon.be/',
    postalCode: '8000',
  },
  {
    names: [
      "Dukes' Academie",
      "Hotel Dukes' Academie",
      'Hotel Academie Brugge',
      "Dukes' Academie Bruges",
    ],
    street: 'Wijngaardstraat',
    houseNumbers: ['7-9', '7'],
    file: null,
    website: 'https://www.dukesacademie.com/',
    postalCode: '8000',
  },
  {
    names: ['The Pand Hotel', 'Pand Hotel', 'The Pand Hotel Bruges', 'Pandhotel'],
    street: 'Pandreitje',
    houseNumbers: ['16'],
    file: null,
    website: 'https://pandhotel.com/',
    postalCode: '8000',
  },
  {
    names: [
      'ibis budget Brugge Centrum Station',
      'ibis budget Bruges Centre Station',
      'ibis budget Bruges Centrum Station',
    ],
    street: 'Marie Popelinplantsoen',
    houseNumbers: ['4'],
    file: null,
    website: 'https://all.accor.com/hotel/5046/index.en.shtml',
    postalCode: '8000',
  },
  {
    names: ['ibis Styles Brugge Centrum', 'ibis Styles Bruges Centre', 'ibis Brugge Centrum'],
    street: 'Katelijnestraat',
    houseNumbers: ['65a', '65 a', '65'],
    file: null,
    website: 'https://all.accor.com/hotel/1047/index.en.shtml',
    postalCode: '8000',
  },
  {
    names: ['Novotel Brugge Centrum', 'Novotel Bruges Centre', 'Novotel Bruges Centrum'],
    street: 'Katelijnestraat',
    houseNumbers: ['65b', '65 b', '65'],
    file: null,
    website: 'https://all.accor.com/hotel/1033/index.en.shtml',
    postalCode: '8000',
  },
  // Reconciled central listings; exact reviewed street and civic number are required.
  {
    names: ['Malleberg', 'Hotel Malleberg'],
    street: 'Hoogstraat',
    houseNumbers: ['7'],
    file: null,
    website: 'https://hotelmalleberg.be/location/',
    postalCode: '8000',
  },
  {
    names: ['Die Swaene', 'Hotel Die Swaene'],
    street: 'Steenhouwersdijk',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.dieswaene.be/en/',
    postalCode: '8000',
  },
  {
    names: ['Botaniek', 'Hotel Botaniek'],
    street: 'Waalsestraat',
    houseNumbers: ['23'],
    file: null,
    website: 'https://www.botaniek.be/en/contact',
    postalCode: '8000',
  },
  {
    names: ['Jan Brito', 'Hotel Jan Brito'],
    street: 'Freren Fonteinstraat',
    houseNumbers: ['1'],
    file: 'Brugge Freren Fonteinstraat 1 - 116873 - onroerenderfgoed.jpg',
    website: 'https://janbrito.com/contact',
    postalCode: '8000',
  },
  {
    names: ['The Black Swan Hotel', 'Black Swan Hotel'],
    street: 'Riddersstraat',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.theblackswanhotel.com/contact',
    postalCode: '8000',
  },
  {
    names: ['Patritius', 'Hotel Patritius'],
    street: 'Riddersstraat',
    houseNumbers: ['11'],
    file: 'Brugge Ridderstraat 11 - 115638 - onroerenderfgoed.jpg',
    website: 'https://www.hotelpatritius.be/en/p/contact',
    postalCode: '8000',
  },
  {
    names: ['Heritage Hotel', 'Hotel Heritage', 'Relais & Châteaux Hotel Heritage'],
    street: 'Niklaas Desparsstraat',
    houseNumbers: ['11'],
    file: 'Niklaas Desparsstraat 11 Brügge.jpg',
    website: 'https://www.hotel-heritage.com/location/',
    postalCode: '8000',
  },
];

// Ghent properties use exact names and official civic numbers, not nearby historic attractions.
/** @type {CuratedStayEntry[]} */
const ghent = [
  {
    names: ['Erasmus Hotel', 'Hotel Erasmus', 'Erasmus Hotel Gent', 'Erasmus Hotel Ghent'],
    street: 'Poel',
    houseNumbers: ['25'],
    file: 'Poel 25 Gent.jpg',
    website: 'https://www.erasmushotel.be/en',
    postalCode: '9000',
  },
  {
    names: [
      'Hotel Gravensteen',
      'Hotel Gravensteen Ghent',
      'Hotel Gravensteen Gent',
      'Gravensteen Hotel',
      'Gravensteen',
    ],
    street: 'Jan Breydelstraat',
    // Heritage inventory #19258 identifies the building at 35–37. The provider lists 35;37.
    // Keep number 9 and incomplete or different number combinations unmatched.
    houseNumbers: ['35', '35-37', '35;37'],
    file: 'Gent Jan Breydelstraat 35 - 157254 - onroerenderfgoed.jpg',
    website: 'https://gravensteen.be/en/p/contact',
    postalCode: '9000',
  },
  {
    names: [
      'Novotel Gent Centrum',
      'Novotel Ghent Centre',
      'Novotel Ghent Center',
      'Novotel Ghent Centrum',
    ],
    street: 'Goudenleeuwplein',
    houseNumbers: ['5'],
    file: 'Hotel van Novotel - 385186 - onroerenderfgoed.jpg',
    website: 'https://all.accor.com/hotel/0840/index.en.shtml',
    postalCode: '9000',
  },
  {
    names: [
      'Ghent Marriott Hotel',
      'Marriott Ghent',
      'Ghent Marriott',
      'Marriott Hotel Ghent',
      'Gent Marriott Hotel',
    ],
    street: 'Korenlei',
    houseNumbers: ['10'],
    file: 'Korenlei 9-10 Gent.jpg',
    website: 'https://www.marriott.com/en-us/hotels/gnemc-ghent-marriott-hotel/overview/',
    postalCode: '9000',
  },
  {
    names: ['NH Collection Gent', 'NH Collection Ghent', 'NH Gent Belfort', 'NH Ghent Belfort'],
    street: 'Hoogpoort',
    houseNumbers: ['63'],
    file: 'Gent - Hoekhuis Philips van Artevelde (48186962511).jpg',
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-gent',
    postalCode: '9000',
  },
  {
    names: ['1898 The Post', 'Hotel 1898 The Post', '1898 The Post Ghent', '1898 The Post Gent'],
    street: 'Graslei',
    houseNumbers: ['16'],
    file: 'Ghent De Post (52172521545).jpg',
    website: 'https://www.1898thepost.com/contact/',
    postalCode: '9000',
  },
  {
    names: ['Ghent River Hotel', 'Gent River Hotel', 'River Hotel Ghent'],
    street: 'Waaistraat',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.ghent-river-hotel.be/en/',
    postalCode: '9000',
  },
  {
    names: [
      'Pillows Grand Boutique Hotel Reylof',
      'Pillows Grand Boutique Hotel Reylof Ghent',
      'Pillows Grand Boutique Hotel Reylof Gent',
      'Pillows Grand Hotel Reylof',
    ],
    street: 'Hoogstraat',
    houseNumbers: ['36'],
    file: null,
    website: 'https://www.pillowshotels.com/ghent/',
    postalCode: '9000',
  },
  {
    names: ['Hotel Harmony', 'Hotel Harmony Ghent', 'Hotel Harmony Gent'],
    street: 'Kraanlei',
    houseNumbers: ['37', '37-41'],
    file: null,
    website: 'https://www.hotel-harmony.be/en',
    postalCode: '9000',
  },
  {
    names: ['Hotel de Flandre', 'Hotel de Flandre Ghent', 'Hotel de Flandre Gent'],
    street: 'Poel',
    houseNumbers: ['1-2'],
    file: null,
    website: 'https://hoteldeflandre.be/en/p/hotel',
    postalCode: '9000',
  },
  {
    names: ['Monasterium PoortAckere', 'Hotel Monasterium PoortAckere', 'Monasterium Poort Ackere'],
    street: 'Oude Houtlei',
    houseNumbers: ['56'],
    file: null,
    website: 'https://monasterium.be/en/p/hotel',
    postalCode: '9000',
  },
  {
    names: ['B&B HOTEL Gent Centrum', 'B&B Hotel Ghent Centre', 'B&B Hotel Ghent Center'],
    street: 'Voldersstraat',
    houseNumbers: ['17'],
    file: null,
    website: 'https://www.hotel-bb.com/en/hotel/gent-centrum',
    postalCode: '9000',
  },
  {
    names: [
      'ibis Gent Centrum St Baafs Kathedraal',
      'ibis Gent Centrum Kathedraal',
      'ibis Ghent Centrum St Baafs Kathedraal',
      'ibis Gent Centrum St. Baafs Kathedraal',
    ],
    street: 'Limburgstraat',
    houseNumbers: ['2'],
    file: null,
    website: 'https://all.accor.com/hotel/0961/index.en.shtml',
    postalCode: '9000',
  },
  {
    names: ['ibis Gent Centrum Opera', 'ibis Ghent Centrum Opera', 'ibis Ghent Centre Opera'],
    street: 'Nederkouter',
    houseNumbers: ['24'],
    file: null,
    website: 'https://all.accor.com/hotel/1455/index.en.shtml',
    postalCode: '9000',
  },
  {
    names: ['Carlton Hotel', 'Hotel Carlton', 'Carlton Hotel Gent', 'Carlton Hotel Ghent'],
    street: 'Koningin Astridlaan',
    houseNumbers: ['138'],
    file: null,
    website: 'https://www.carltongent.be/en/',
    postalCode: '9000',
  },
  {
    names: ['Astoria Hotel', 'Hotel Astoria', 'Astoria Hotel Gent', 'Astoria Hotel Ghent'],
    street: 'Achilles Musschestraat',
    houseNumbers: ['39'],
    file: null,
    website: 'https://www.astoria.be/en/',
    postalCode: '9000',
  },
  {
    names: ['Chamade Hotel', 'Hotel Chamade', 'Chamade Hotel Gent', 'Chamade Hotel Ghent'],
    street: 'Koningin Elisabethlaan',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.chamade.be/en/',
    postalCode: '9000',
  },
  {
    names: ['Hotel Orion', 'Hotel Orion Gent', 'Hotel Orion Ghent'],
    street: 'Krijgslaan',
    houseNumbers: ['181'],
    file: null,
    website: 'https://www.hotel-orion.be/en',
    postalCode: '9000',
  },
  {
    names: ['Hotel Den Briel', 'Den Briel', 'Den Briel Hotel Gent'],
    street: 'Abraham Voortmanstraat',
    houseNumbers: ['2'],
    file: null,
    website: 'https://denbriel.be/en/p/home/hotel-den-briel',
    postalCode: '9000',
  },
  {
    names: [
      'Yalo Urban Boutique Hotel Gent',
      'Yalo Urban Boutique Hotel Ghent',
      'Yalo Urban Boutique Hotel',
      'Yalo Hotel',
    ],
    street: 'Brabantdam',
    houseNumbers: ['33'],
    file: null,
    website: 'https://www.yalohotel.com/en/',
    postalCode: '9000',
  },
  {
    names: [
      'ibis budget Gent Centrum Dampoort',
      'ibis budget Ghent Centrum Dampoort',
      'ibis budget Gent Dampoort',
    ],
    street: 'Koopvaardijlaan',
    houseNumbers: ['29'],
    file: null,
    website: 'https://ibisbudgetgent.be/eng',
    postalCode: '9000',
  },
  // Reconciled central directory properties; keep exact civic-number checks.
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
  },
  {
    names: ['Ganda Rooms & Suites'],
    street: 'Houtbriel',
    houseNumbers: ['18'],
    file: null,
    website: 'https://gandaroomsandsuites.be/en/contact-route-parking',
    postalCode: '9000',
  },
  {
    names: ['City Garden rooms', 'City Garden Rooms Ghent', 'City Garden Ghent'],
    street: 'Drabstraat',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.citygardensghent.com/en/',
    postalCode: '9000',
  },
  {
    names: ['Hotel Flandria', 'Flandria Hotel', 'Flandria Hotel Gent Centrum'],
    street: 'Barrestraat',
    houseNumbers: ['3', '3-7'],
    file: null,
    website: 'https://www.flandriahotel.be/en/',
    postalCode: '9000',
  },
];

/** @type {CuratedStayEntry[]} */
const bologna = [
  {
    names: ['Hotel Roma'],
    street: "Via Massimo D'Azeglio",
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.hotelroma.biz/en',
    requireHouseNumber: true,
  },
  {
    names: ['Albergo delle Drapperie'],
    street: 'Via Drapperie',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.albergodrapperie.com/en/contatti-informazioni-hotel-bologna/',
    requireHouseNumber: true,
  },
  {
    names: ['Grand Hotel Majestic Già Baglioni'],
    street: "Via dell'Indipendenza",
    houseNumbers: ['8'],
    file: null,
    website:
      'https://grandhotelmajestic.duetorrihotels.com/en/luxury-hotel-italy-5-stars-bologna/contacts',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Panorama', 'Albergo Panorama'],
    street: 'Via Giovanni Livraghi',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.hotelpanoramabologna.it/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Palace'],
    street: 'Via Monte Grappa',
    houseNumbers: ['9/2'],
    file: null,
    website: 'https://www.hotelpalacebologna.com/en/',
    requireHouseNumber: true,
  },
  {
    names: ["Corona d'Oro", "Hotel Corona d'Oro", "Hotel Corona d'Oro 1890"],
    street: 'Via Guglielmo Oberdan',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.hco.it/it/hotel-4-stelle-bologna-centro/contatti-e-posizione',
    requireHouseNumber: true,
  },
  {
    names: ['Residenza Due Torri', 'Residenza 2 Torri'],
    street: 'Via degli Usberti',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.albergocentralebologna.it/en/portfolio-articoli/triple-room-due-torri/',
    requireHouseNumber: true,
  },
  {
    names: ['Palazzo Bolognini - Casa Isolani', 'Casa Isolani Santo Stefano'],
    street: 'Piazza Santo Stefano',
    houseNumbers: ['16'],
    file: null,
    website: 'https://casaisolani.com/',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const liege = [
  {
    names: ['Hôtel Neuvice', 'Hotel Neuvice'],
    street: 'En Neuvice',
    houseNumbers: ['45'],
    file: null,
    website: 'https://www.hotelneuvice.be/en/contact',
    postalCode: '4000',
    requireHouseNumber: true,
  },
  {
    names: ['Chez mamy'],
    street: 'Rue de la Boucherie',
    houseNumbers: ['7'],
    file: null,
    website: 'https://chezmamy.be/reservation/',
    postalCode: '4000',
    requireHouseNumber: true,
  },
  {
    names: ['Radisson Hotel Liège City Centre', 'Radisson Liège City Centre'],
    street: 'Rue des Bons Enfants',
    houseNumbers: ['12'],
    file: null,
    website: 'https://www.radissonhotels.com/en-us/hotels/radisson-liege-city-centre',
    postalCode: '4000',
    requireHouseNumber: true,
  },
  {
    names: ['Van der Valk Sélys', 'Van der Valk Hotel Liège Sélys'],
    street: 'Mont Saint-Martin',
    houseNumbers: ['11', '9-11'],
    file: null,
    website: 'https://www.hotelselys.be/en/contact',
    postalCode: '4000',
    requireHouseNumber: true,
  },
  {
    names: ["Hôtel Hors Chateau et Bistro'n Home", 'Hôtel Hors-Château', 'Hotel Hors Chateau'],
    street: 'Rue Hors-Château',
    houseNumbers: ['62'],
    file: 'LIEGE Rue Hors-Château 62 (1).JPG',
    website:
      'https://www.hors-chateau.be/index.php/en/home-2/presentation-de-l-hotel-hors-chateau-2',
    postalCode: '4000',
    requireHouseNumber: true,
  },
  {
    names: ['Pentahotel Liège', 'Pentahotel Liege'],
    street: 'Boulevard de la Sauvenière',
    houseNumbers: ['100'],
    file: null,
    website: 'https://www.ihg.com/spnd/hotels/gb/en/liege/brulg/hoteldetail',
    postalCode: '4000',
    requireHouseNumber: true,
  },
  {
    names: ['N°5 – Bed & Breakfast', 'N°5 - Bed & Breakfast'],
    street: 'Place Saint-Barthélemy',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.n5bednbreakfast.be/contact/',
    postalCode: '4000',
    requireHouseNumber: true,
  },
  {
    names: ['Hôtel les Acteurs', 'Hotel Les Acteurs'],
    street: 'Rue des Urbanistes',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.lesacteurs.be/',
    postalCode: '4000',
    requireHouseNumber: true,
  },
  {
    names: ['Auberge de Jeunesse Georges Simenon'],
    street: 'Rue Georges Simenon',
    houseNumbers: ['2'],
    file: null,
    website: 'https://lesaubergesdejeunesse.be/en/les-auberges/liege/',
    postalCode: '4020',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Mercure Liege City Centre', 'Mercure Liège City Centre'],
    street: 'Rue Saint-Léonard',
    houseNumbers: ['182'],
    file: null,
    website: 'https://all.accor.com/hotel/B665/index.en.shtml',
    postalCode: '4000',
    requireHouseNumber: true,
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
    postalCode: '4020',
    requireHouseNumber: true,
  },
  {
    names: ['Le Campanile', 'Campanile Liege Luik'],
    street: 'Rue Jean-Baptiste Juppin',
    houseNumbers: ['17', '17/18'],
    file: null,
    website: 'https://liege.campanile.com/en-us/',
    postalCode: '4000',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const turin = [
  {
    names: ['Le Petit Hotel'],
    street: "Via San Francesco d'Assisi",
    houseNumbers: ['21'],
    file: null,
    website: 'https://www.lepetithotel.it/en/contacts/',
    requireHouseNumber: true,
  },
  {
    names: ['Hilton Turin Centre'],
    street: "Via dell'Arcivescovado",
    houseNumbers: ['18'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/trnithi-hilton-turin-centre/hotel-location/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Victoria Torino'],
    street: 'Via Nino Costa',
    houseNumbers: ['4'],
    file: null,
    website: 'https://hotelvictoria-torino.com/en-us/booking',
    requireHouseNumber: true,
  },
  {
    names: ['Attic hostel', 'Attic Hostel Torino'],
    street: 'Piazza Pietro Paleocapa',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.attichostel.it/?lang=en',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Best Quality Hotel Gran Mogol'],
    street: 'Via Guarino Guarini',
    houseNumbers: ['2'],
    file: null,
    website: 'https://granmogol.bqhotel.it/en/le-camere/economy-double-room/',
    requireHouseNumber: true,
  },
  {
    names: ['Astoria', 'Hotel Astoria Torino'],
    street: 'Via Venti Settembre',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotelastoriatorino.it/en/contacts/',
    requireHouseNumber: true,
  },
  {
    names: ['Concord', 'Hotel Concord Torino'],
    street: 'Via Giuseppe Luigi Lagrange',
    houseNumbers: ['47'],
    file: null,
    website: 'https://www.hotelconcordtorino.com/en/',
    requireHouseNumber: true,
  },
  {
    names: ["Artua'  & Solferino", "Artua' & Solferino", 'Hotel Artuà & Solferino'],
    street: 'Via Angelo Brofferio',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.hotelartuasolferino.it/',
    requireHouseNumber: true,
  },
  {
    names: ['NH Collection Piazza Carlina', 'NH Collection Torino Piazza Carlina'],
    street: 'Piazza Carlo Emanuele II',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-torino-piazza-carlina',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Bologna'],
    street: 'Corso Vittorio Emanuele II',
    houseNumbers: ['60'],
    file: null,
    website: 'https://hotelbolognasrl.it/',
    requireHouseNumber: true,
  },
  {
    names: ['Starhotel Majestic', 'Starhotels Majestic'],
    street: 'Corso Vittorio Emanuele II',
    houseNumbers: ['54'],
    file: null,
    website: 'https://www.starhotels.com/en/our-hotels/majestic-turin/location.html',
    requireHouseNumber: true,
  },
  {
    names: ['Residenza dell’Opera', "Residenza dell'Opera"],
    street: 'Via San Massimo',
    houseNumbers: ['17'],
    file: null,
    website: 'https://residenzadellopera.com/en/contacts/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Genio', 'Best Western Hotel Genio'],
    street: 'Corso Vittorio Emanuele II',
    houseNumbers: ['47'],
    file: null,
    website: 'https://www.hotelgenio.it/en/contacts-hotel-turin/',
    requireHouseNumber: true,
  },
  {
    names: ['Dogana Vecchia', 'Hotel Antica Dogana'],
    street: "Via Corte d'Appello",
    houseNumbers: ['4'],
    file: null,
    website: 'https://hotelanticadogana.com/it/contatti.html',
    requireHouseNumber: true,
  },
  {
    names: ['NH Collection Torino Santo Stefano'],
    street: 'Via Porta Palatina',
    houseNumbers: ['19'],
    file: null,
    website: 'https://www.nh-hotels.com/en/hotel/nh-collection-torino-santo-stefano/map',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const leuven = [
  {
    names: ['Hotel Professor', 'Hotel De Professor'],
    street: 'Naamsestraat',
    houseNumbers: ['20'],
    file: 'Leuven Naamsestraat 20 - 121481 - onroerenderfgoed.jpg',
    website: 'https://hotelprofessor.be/',
    postalCode: '3000',
    requireHouseNumber: true,
  },
  {
    names: ['Ibis Leuven centrum'],
    street: 'Brusselsestraat',
    houseNumbers: ['52'],
    file: null,
    website: 'https://all.accor.com/hotel/1457/index.en.shtml',
    postalCode: '3000',
    requireHouseNumber: true,
  },
  {
    names: ['Pentahotel Leuven'],
    street: 'Alfons Smetsplein',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.ihg.com/spnd/hotels/gb/en/leuven/brule/hoteldetail',
    postalCode: '3000',
    requireHouseNumber: true,
  },
  {
    names: ['Getaway'],
    street: 'Vital Decosterstraat',
    houseNumbers: ['23'],
    file: null,
    website: 'https://www.getaway.be/nl/locaties/leuven',
    postalCode: '3000',
    requireHouseNumber: true,
  },
  {
    names: ["Martin's Klooster"],
    street: 'Onze-Lieve-Vrouwstraat',
    houseNumbers: ['18'],
    file: 'Predikherenstraat 22 Leuven (1).jpg',
    website:
      'https://www.martinshotels.com/nl/page/martins-klooster/martins-klooster-4-hotel-leuven-officiele-website.11057.html',
    postalCode: '3000',
    requireHouseNumber: true,
  },
  {
    names: ['Apartahotel Ambassador Suites', 'Ambassador Suites Leuven'],
    street: 'Sint-Maartenstraat',
    houseNumbers: ['12d'],
    file: null,
    website: 'https://www.be-housing.be/en/b/ambassador-suites-leuven',
    postalCode: '3000',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Ladeuze'],
    street: 'Bogaardenstraat',
    houseNumbers: ['27'],
    file: null,
    website: 'https://www.hotelladeuze.com/contact/',
    postalCode: '3000',
    requireHouseNumber: true,
  },
  {
    names: ['Leuven City Hostel'],
    street: 'Ravenstraat',
    houseNumbers: ['37'],
    file: null,
    website: 'https://www.leuvencityhostel.com/contact/',
    postalCode: '3000',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Hotel Industrie'],
    street: 'Martelarenplein',
    houseNumbers: ['7'],
    file: null,
    website: 'https://hotel-industrie.be/contact',
    postalCode: '3000',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel la Royale'],
    street: 'Martelarenplein',
    houseNumbers: ['6'],
    file: 'Louvain - Belgium (4650739086).jpg',
    website: 'https://www.lodge-hotels.be/en/hotels/b/la-royale-leuven',
    postalCode: '3000',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const munich = [
  {
    names: ['Beyond by Geisel'],
    street: 'Marienplatz',
    houseNumbers: ['22'],
    file: null,
    website: 'https://www.geisel-privathotels.de/en/beyond/contact',
    requireHouseNumber: true,
  },
  {
    names: ['Louis', 'LOUIS Hotel'],
    street: 'Viktualienmarkt',
    houseNumbers: ['6'],
    file: 'Gebäude Viktualienmarkt 6 München mit Hotel Louis 2026-08-25.jpg',
    website: 'https://www.louis-hotel.com/en/hotel/',
    requireHouseNumber: true,
  },
  {
    names: ['DO & CO Hotel', 'DO & CO Hotel Munich'],
    street: 'Filserbräugasse',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.docohotel.com/munich/en/contact/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel am Markt'],
    street: 'Heiliggeiststraße',
    houseNumbers: ['6'],
    file: 'Heiliggeiststraße 6 (München).jpg',
    website: 'https://www.hotel-am-markt.eu/contact',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Schlicker'],
    street: 'Tal',
    houseNumbers: ['8'],
    file: null,
    website: 'https://hotel-schlicker.de/anreise/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Lux'],
    street: 'Ledererstraße',
    houseNumbers: ['13'],
    file: null,
    website: 'https://hotel-lux-muenchen.de/en/',
    requireHouseNumber: true,
  },
  {
    names: ['Platzl Hotel'],
    street: 'Sparkassenstraße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.platzl.de/en',
    requireHouseNumber: true,
  },
  {
    names: ['Living Hotel', 'Living Hotel Das Viktualienmarkt'],
    street: 'Frauenstraße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.living-hotels.com/en/locations/munich/living-hotel-das-viktualienmarkt',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Blauer Bock'],
    street: 'Sebastiansplatz',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.hotelblauerbock.de/en/kontakt-und-anreise',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Mercure München Altstadt', 'Mercure München Altstadt'],
    street: 'Hotterstraße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://all.accor.com/hotel/3709/index.en.shtml',
    requireHouseNumber: true,
  },
  {
    names: ['Haus Im Tal'],
    street: 'Tal',
    houseNumbers: ['24'],
    file: null,
    website: 'https://www.anagram.world/locations/haus-im-tal',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel an der Oper'],
    street: 'Falkenturmstraße',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.hotelanderoper.de/en/arrival',
    requireHouseNumber: true,
  },
  {
    names: ['Falkenturm Boutique Hotel', 'Hotel Falkenturm'],
    street: 'Falkenturmstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://hotel-falkenturm.de/kontakt/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel am Viktualienmarkt'],
    street: 'Utzschneiderstraße',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.hotel-am-viktualienmarkt.de/en/lage',
    requireHouseNumber: true,
  },
  {
    names: ['Mandarin Oriental', 'Mandarin Oriental Munich'],
    street: 'Neuturmstraße',
    houseNumbers: ['1'],
    file: 'Mandarin Oriental Munich Exterior b.jpg',
    website: 'https://www.mandarinoriental.com/en/munich/altstadt',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Bayerischer Hof'],
    street: 'Promenadeplatz',
    houseNumbers: ['6', '2-6'],
    file: 'Hotel Bayerischer Hof 0439.jpg',
    website: 'https://www.bayerischerhof.de/en/location-and-directions.html',
    requireHouseNumber: true,
  },
  {
    names: ['Rosewood', 'Rosewood Munich'],
    street: 'Kardinal-Faulhaber-Straße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.rosewoodhotels.com/en/munich/overview/location',
    requireHouseNumber: true,
  },
  {
    names: ['Deutsche Eiche', 'Hotel Deutsche Eiche'],
    street: 'Reichenbachstraße',
    houseNumbers: ['13'],
    file: 'Reichenbachstr. 13 Deutsche Eiche Muenchen-1.jpg',
    website: 'https://www.deutsche-eiche.de/en/hotel/',
    requireHouseNumber: true,
  },
  {
    names: ['Maximilian', 'Maximilian Munich'],
    street: 'Hochbrückenstraße',
    houseNumbers: ['18'],
    file: null,
    website: 'https://www.maximilian-munich.com/en/contact/location-directions',
    requireHouseNumber: true,
  },
  {
    names: ['Torbräu', 'Hotel Torbräu'],
    street: 'Tal',
    houseNumbers: ['41'],
    file: 'Hotel Torbräu.jpg',
    website: 'https://www.torbraeu.de/79_how-to-find-us.htm',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Münchner Kindl', 'Münchner Kindl'],
    street: 'Damenstiftstraße',
    houseNumbers: ['16'],
    file: null,
    website: 'https://hotelmuenchnerkindl.de/',
    requireHouseNumber: true,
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
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Mio by Amano', 'MIO by AMANO'],
    street: 'Sendlinger Straße',
    houseNumbers: ['46'],
    file: null,
    website: 'https://www.amanogroup.com/en/hotels/munich-hotel-mio-by-amano',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const genoa = [
  {
    names: ['Hotel Colombo', 'Hotel Cristoforo Colombo'],
    street: 'Via di Porta Soprana',
    houseNumbers: ['27'],
    file: null,
    website: 'https://www.hotelcolombo.it/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Bristol Palace'],
    street: 'Via Venti Settembre',
    alternateStreet: 'Via XX Settembre',
    houseNumbers: ['35'],
    file: null,
    website: 'https://www.hotelbristolpalace.it/en/luxury-hotel-5-stars-genoa-italy/contacts',
    requireHouseNumber: true,
  },
  {
    names: ['Albergo Doria', 'Hotel Doria'],
    street: 'Vico dei Garibaldi',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.hoteldoriagenova.com/en/',
    requireHouseNumber: true,
  },
  {
    names: ['BEST WESTERN City Hotel', 'Best Western Plus City Hotel'],
    street: 'Via San Sebastiano',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotelcitygenova.it/en/contacts/',
    requireHouseNumber: true,
  },
  {
    names: ['Locanda Palazzo Cicala'],
    street: 'Piazza delle Scuole Pie',
    houseNumbers: ['10'],
    file: null,
    website: 'https://www.palazzocicala.com/contatti',
    requireHouseNumber: true,
  },
  {
    names: ['Palazzo Grillo', 'Hotel Palazzo Grillo'],
    street: 'Piazza delle Vigne',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotelpalazzogrillo.it/index.php?lang=en',
    requireHouseNumber: true,
  },
  {
    names: ['Manena Hostel'],
    street: 'Vico della Chiesa della Maddalena',
    houseNumbers: ['9/1'],
    file: null,
    website: 'https://www.manenahostel.it/en/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
  },
];

/** @type {CuratedStayEntry[]} */
const hamburg = [
  {
    names: ['Henri Hotel', 'HENRI Hotel Hamburg'],
    street: 'Bugenhagenstraße',
    houseNumbers: ['21'],
    file: null,
    website: 'https://henri-hotels.com/hotels/hamburg.html',
    requireHouseNumber: true,
  },
  {
    names: ['Conrad Hamburg'],
    street: 'Bugenhagenstraße',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.hilton.com/en/hotels/hamshci-conrad-hamburg/',
    requireHouseNumber: true,
  },
  {
    names: ['Novotel Hamburg Central Station'],
    street: 'Steinstraße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://all.accor.com/hotel/B4C5/index.en.shtml',
    requireHouseNumber: true,
  },
  {
    names: ['The Cloud One Hamburg-Kontorhaus', 'The Cloud One Hamburg Kontorhaus'],
    street: 'Willy-Brandt-Straße',
    houseNumbers: ['22', '20-22'],
    file: null,
    website: 'https://www.the-cloud-one.com/en/hotels/hamburg/hotel-hamburg-kontorhaus/',
    requireHouseNumber: true,
  },
  {
    names: ['Premier Inn Hamburg City (Zentrum)', 'Premier Inn Hamburg City Zentrum'],
    street: 'Willy-Brandt-Straße',
    houseNumbers: ['21'],
    file: null,
    website:
      'https://www.premierinn.com/de/de/hotels/deutschland/hamburg/hamburg/hamburg-city-zentrum.html',
    requireHouseNumber: true,
  },
  {
    names: ['Adina Apartment Hotel Hamburg Speicherstadt', 'Adina Hamburg Speicherstadt'],
    street: 'Willy-Brandt-Straße',
    houseNumbers: ['25'],
    file: 'Adina Apartment Hotel Hamburg Speicherstadt.jpg',
    website: 'https://adinahotels.com/en/apartments/hamburg-speicherstadt/',
    requireHouseNumber: true,
  },
  {
    names: ['IntercityHotel Hamburg Hauptbahnhof', 'IntercityHotel Hamburg Central Station'],
    street: 'Glockengießerwall',
    houseNumbers: ['14-15', '14/15'],
    file: 'IntercityHotel Hamburg Hauptbahnhof.jpg',
    website: 'https://hrewards.com/en/intercityhotel-hamburg-hauptbahnhof',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Barceló Hamburg', 'Barceló Hamburg'],
    street: 'Ferdinandstraße',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.barcelo.com/en-us/barcelo-hamburg/',
    requireHouseNumber: true,
  },
  {
    names: ['ibis budget Hamburg City'],
    street: 'Amsinckstraße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://all.accor.com/hotel/8741/index.en.shtml',
    requireHouseNumber: true,
  },
  {
    names: ['ibis Hamburg City'],
    street: 'Amsinckstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://all.accor.com/hotel/8740/index.en.shtml',
    requireHouseNumber: true,
  },
  {
    names: ['Generator Hostel', 'Generator Hamburg'],
    street: 'Steintorplatz',
    houseNumbers: ['3'],
    file: 'Generator Hostel Hamburg.jpg',
    website: 'https://staygenerator.com/hostels/hamburg',
    requireHouseNumber: true,
  },
  {
    names: ['Fürst Bismarck', 'Hotel Fürst Bismarck'],
    street: 'Kirchenallee',
    houseNumbers: ['49'],
    file: null,
    website: 'https://www.fuerstbismarck.de/hotel_en/',
    requireHouseNumber: true,
  },
  {
    names: ['A&O Hamburg Hauptbahnhof'],
    street: 'Amsinckstraße',
    houseNumbers: ['2-10'],
    file: 'A&O Hamburg-Hauptbahnhof.jpg',
    website: 'https://www.aohostels.com/de/hamburg/hamburg-hauptbahnhof/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Hotel Lilienhof'],
    street: 'Ernst-Merck-Straße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.hotel-lilienhof.de/en.html',
    requireHouseNumber: true,
  },
  {
    names: ['Continental', 'Hotel Continental Hamburg'],
    street: 'Kirchenallee',
    houseNumbers: ['37'],
    file: null,
    website: 'https://www.novum-hotels.com/en/hotel-continental-hamburg',
    requireHouseNumber: true,
  },
  {
    names: ['Reichshof Hamburg', 'Hotel Reichshof Hamburg'],
    street: 'Kirchenallee',
    houseNumbers: ['35', '34-36'],
    file: 'Hamburg-St. Georg-Kirchenallee 34 1.jpg',
    website: 'https://reichshof-hotel-hamburg.de/en/location/',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const frankfurt = [
  {
    names: ['Hotel Miramar'],
    street: 'Berliner Straße',
    houseNumbers: ['31'],
    file: null,
    website: 'https://miramar-frankfurt.de/en/contact/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Spenerhaus'],
    street: 'Dominikanergasse',
    houseNumbers: ['5'],
    file: null,
    website: 'https://spenerhaus.de/kontakt/',
    requireHouseNumber: true,
  },
  {
    names: ['Expo', 'Hotel Expo Frankfurt City Centre'],
    street: 'Große Friedberger Straße',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.expo-hotel.de/en/',
    requireHouseNumber: true,
  },
  {
    names: ['Moxy Frankfurt City Center'],
    street: 'Thurn-und-Taxis-Platz',
    houseNumbers: ['8'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/fraor-moxy-frankfurt-city-center/overview/',
    requireHouseNumber: true,
  },
  {
    names: ['Ruby Louise', 'Ruby Louise Hotel'],
    street: 'Neue Rothofstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://www.ihg.com/ruby-hotels/hotels/gb/en/frankfurt/fralu/hoteldetail',
    requireHouseNumber: true,
  },
  {
    names: ['DJH - Jugendherberge Frankfurt', 'Youth hostel Frankfurt'],
    street: 'Deutschherrnufer',
    houseNumbers: ['12'],
    file: 'Jugendherberge, 1, Deutschherrnufer 12, Sachsenhausen, Frankfurt am Main.jpg',
    website: 'https://www.jugendherberge.de/en/youth-hostels/frankfurt/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
  },
  {
    names: ['The Westin Grand Frankfurt'],
    street: 'Konrad-Adenauer-Straße',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.marriott.com/en-us/hotels/frawi-the-westin-grand-frankfurt/overview/',
    requireHouseNumber: true,
  },
  {
    names: ['City Hotel Frankfurt', 'City Hotel Frankfurt Central'],
    street: 'Allerheiligenstraße',
    houseNumbers: ['30'],
    file: null,
    website: 'https://www.cityhotel-frankfurt.com/',
    requireHouseNumber: true,
  },
  {
    names: ['Grand Hotel Dream'],
    street: 'Albusstraße',
    houseNumbers: ['9', '9-11'],
    file: null,
    website: 'https://dreamhotel-frankfurt.de/?page_id=19',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Scala'],
    street: 'Schäfergasse',
    houseNumbers: ['31'],
    file: null,
    website: 'https://hotelscala.de/en/contact/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Hübler'],
    street: 'Große Rittergasse',
    houseNumbers: ['91-93'],
    file: null,
    website: 'https://www.hotelhuebler.de/uk/contact',
    requireHouseNumber: true,
  },
  {
    names: ["Döpfner's im Maingau", 'Maingau Hotel'],
    street: 'Schifferstraße',
    houseNumbers: ['38', '38-40'],
    file: null,
    website: 'https://maingau.de/en/contact-information/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Royal'],
    street: 'Wallstraße',
    houseNumbers: ['17'],
    file: null,
    website: 'https://hotel-royal-frankfurt.net/impressum-agb-datenschutz/',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const cologne = [
  {
    names: ['Legend Hotel'],
    street: 'Bürgerstraße',
    houseNumbers: ['2'],
    file: null,
    website: 'https://www.legendhotel.de/en/contact/direction.html',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Zum Kostbaren Blut', 'KONCEPT HOTEL Zum Kostbaren Blut'],
    street: 'Unter Käster',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.koncepthotels.com/en/zum-kostbaren-blut-cologne/',
    requireHouseNumber: true,
  },
  {
    names: ['Stern am Rathaus', 'Hotel Stern am Rathaus'],
    street: 'Bürgerstraße',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.stern-am-rathaus.com/contact-directions/',
    requireHouseNumber: true,
  },
  {
    names: ['Lint Hotel Köln', 'Lint Hotel'],
    street: 'Lintgasse',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.lint-hotel.de/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Bürgerhof'],
    street: 'Bürgerstraße',
    houseNumbers: ['16-18'],
    file: null,
    website: 'https://www.buergerhof-hotel.de/en',
    requireHouseNumber: true,
  },
  {
    names: ['CityClass Hotel Alter Markt'],
    street: 'Alter Markt',
    houseNumbers: ['55'],
    file: null,
    website: 'https://cityclass.de/en/our-hotels/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Sion'],
    street: 'Kleine Budengasse',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.hotel-sion.de/en/hotel-sion/index.html',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Am Museum'],
    street: 'Unter Taschenmacher',
    houseNumbers: ['18-20'],
    file: null,
    website: 'https://hotel-am-museum.de/en/imprint/',
    requireHouseNumber: true,
  },
  {
    names: ['Kunibert der Fiese', 'Hotel Kunibert der Fiese'],
    street: 'Am Bollwerk',
    houseNumbers: ['1-5'],
    file: 'Köln Am Bollwerk 1-5.jpg',
    website: null,
    requireHouseNumber: true,
  },
  {
    names: ['CityClass Hotel am Dom'],
    street: 'Am Hof',
    houseNumbers: ['38-46', '38 - 46'],
    file: null,
    website: 'https://cityclass.de/en/our-hotels/',
    requireHouseNumber: true,
  },
  {
    names: ['Rhein-Hotel Sankt Martin', 'Rhein-Hotel St. Martin'],
    street: 'Frankenwerft',
    houseNumbers: ['31'],
    file: null,
    website: 'https://www.rheinhotel-koeln.de/en/contact',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel an der Philhamonie', 'Hotel an der Philharmonie'],
    street: 'Große Neugasse',
    houseNumbers: ['36', '36-38'],
    file: null,
    website: 'https://www.hadpc.com/en/',
    requireHouseNumber: true,
  },
  {
    names: ['CityClass Hotel am Heumarkt'],
    street: 'Auf dem Rothenberg',
    houseNumbers: ['7-9'],
    file: null,
    website: 'https://cityclass.de/en/our-hotels/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Römerhafen'],
    street: 'Am Bollwerk',
    houseNumbers: ['9-11'],
    file: null,
    website: 'https://hotel-roemerhafen.de/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Der Löwenbräu', 'Löwenbräu Köln'],
    street: 'Frankenwerft',
    houseNumbers: ['21'],
    file: 'DER LOWENBRAU KOLN ALT STADT GERMANY JULY 2012 (7690779102).jpg',
    website: 'https://loewenbraeu-koeln.com/en/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Mondial am Dom Cologne MGallery'],
    street: 'Kurt-Hackenberg-Platz',
    houseNumbers: ['1'],
    file: null,
    website: 'https://all.accor.com/hotel/1306/index.en.shtml',
    requireHouseNumber: true,
  },
  {
    names: ['Drei Kronen', 'Hotel Drei Kronen'],
    street: 'Auf dem Brand',
    houseNumbers: ['6'],
    file: null,
    website: 'https://www.hotel-drei-kronen.de/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Hayk'],
    street: 'Frankenwerft',
    houseNumbers: ['9'],
    file: 'Köln - Hotel Hayk.JPG',
    website: 'https://www.haykhotel.com/en/hotel/',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const dusseldorf = [
  {
    names: ['Breidenbacher Hof'],
    street: 'Königsallee',
    houseNumbers: ['11'],
    file: 'Breidenbacher Hof, Königsallee 11, Theodor-Körner-Straße, Düsseldorf (01).jpg',
    website: 'https://breidenbacherhof.com/en/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel St. Georg', 'Altstadt Hotel St. Georg'],
    street: 'Hunsrückenstraße',
    houseNumbers: ['22'],
    file: null,
    website: 'https://www.altstadthotel-stgeorg.de/',
    requireHouseNumber: true,
  },
  {
    names: ['Altstadt Hotel Barcelona', 'Hotel Barcelona Bed and Breakfast'],
    street: 'Hunsrückenstraße',
    houseNumbers: ['5'],
    file: null,
    website: 'https://www.altstadthotelbarcelona.de/',
    requireHouseNumber: true,
  },
  {
    names: ['Steigenberger Parkhotel', 'Steigenberger Icon Parkhotel'],
    street: 'Königsallee',
    houseNumbers: ['1a'],
    file: 'Steigenberger Düsseldorf IMG 0226.jpg',
    website: 'https://hrewards.com/en/steigenberger-icon-parkhotel-duesseldorf',
    requireHouseNumber: true,
  },
  {
    names: ['Derag Livinghotel De Medici', 'Living Hotel De Medici'],
    street: 'Mühlenstraße',
    houseNumbers: ['31'],
    file: null,
    website: 'https://www.living-hotels.com/en/locations/dusseldorf/living-hotel-de-medici',
    requireHouseNumber: true,
  },
  {
    names: ['Favor', 'Hotel Favor'],
    street: 'Schadowplatz',
    houseNumbers: ['7'],
    file: 'Hotel Favor, Düsseldorf, April 2025.jpg',
    website: 'https://www.hotel-favor.de/en/contact.html',
    requireHouseNumber: true,
  },
  {
    names: ['Haus Rheinblick', 'Rheinblick Hotel Düsseldorf'],
    street: 'Mühlenstraße',
    houseNumbers: ['15', '15-17'],
    file: null,
    website: 'https://www.rheinblick-hotel.com/en/',
    requireHouseNumber: true,
  },
  {
    names: ['The Wellem, Dusseldorf', 'The Wellem, Düsseldorf', 'The Wellem'],
    street: 'Mühlenstraße',
    houseNumbers: ['34'],
    file: 'The Wellem Hotel, Düsseldorf, 2021-09-15.jpg',
    website: 'https://thewellem.com/en/contact-us/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Ruby Luna', 'Ruby Luna'],
    street: 'Kasernenstraße',
    houseNumbers: ['39'],
    file: 'Ruby Luna Hotel.jpg',
    website: 'https://www.ihg.com/ruby-hotels/hotels/gb/en/dusseldorf/duslu/hoteldetail',
    requireHouseNumber: true,
  },
  {
    names: ['Carls Hotel', 'Das Carls Hotel'],
    street: 'Benrather Straße',
    houseNumbers: ['7a'],
    file: null,
    website: 'https://www.carls-hotel.de/en/contact/',
    requireHouseNumber: true,
  },
  {
    names: ['The Cloud One Hotel KöBogen', 'The Cloud One Hotel Düsseldorf-KöBogen'],
    street: 'Joachim-Erwin-Platz',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.the-cloud-one.com/en/hotels/dusseldorf/hotel-dusseldorf-koebogen/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Orangerie', 'Boutique-Hotel Orangerie'],
    street: 'Bäckergasse',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.hotel-orangerie.de/lage/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Kö59', 'Hotel Kö59 Düsseldorf'],
    street: 'Königsallee',
    houseNumbers: ['59'],
    file: null,
    website: 'https://hotel-koe59-duesseldorf.hommage-hotels.com/en/',
    requireHouseNumber: true,
  },
  {
    names: ['Townhouse Düsseldorf'],
    street: 'Bilker Straße',
    houseNumbers: ['36'],
    file: null,
    website: 'https://stadthotel-duesseldorf.de/en/',
    requireHouseNumber: true,
  },
  {
    names: ['BLK Hostel'],
    street: 'Immermannstraße',
    houseNumbers: ['7'],
    file: null,
    website: 'https://www.blkhostel.de/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Max Brown Düsseldorf', 'Max Brown Midtown Düsseldorf'],
    street: 'Kreuzstraße',
    houseNumbers: ['19a'],
    file: null,
    website: 'https://maxbrownhotels.com/midtown-dusseldorf/contact/',
    requireHouseNumber: true,
  },
  {
    names: ['Limehome Düsseldorf Stresemannstraße'],
    street: 'Stresemannstraße',
    houseNumbers: ['15'],
    file: null,
    website: 'https://www.limehome.com/suites?property=302',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const stuttgart = [
  {
    names: ['Motel One Stuttgart-Mitte'],
    street: 'Lautenschlagerstraße',
    houseNumbers: ['14'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/stuttgart/hotel-stuttgart-mitte/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Unger'],
    street: 'Kronenstraße',
    houseNumbers: ['17'],
    file: null,
    website: 'https://www.hotel-unger.de/en/service/directions/',
    requireHouseNumber: true,
  },
  {
    names: ['EmiLu Hotel', 'EmiLu Design Hotel'],
    street: 'Nadlerstraße',
    houseNumbers: ['4'],
    file: null,
    website: 'https://www.emilu-hotel.com/en/contact/',
    requireHouseNumber: true,
  },
  {
    names: ['Steigenberger Graf Zeppelin'],
    street: 'Arnulf-Klett-Platz',
    houseNumbers: ['7'],
    file: '20241215 Hotel Steigenberger, Stuttgart - A6401844.jpg',
    website: 'https://hrewards.com/en/steigenberger-graf-zeppelin-stuttgart',
    requireHouseNumber: true,
  },
  {
    names: ['Der Zauberlehrling'],
    street: 'Rosenstraße',
    houseNumbers: ['38'],
    file: null,
    website: 'https://en.zauberlehrling.de/',
    requireHouseNumber: true,
  },
  {
    names: ['PLAZA INN Rieker Stuttgart Hauptbahnhof'],
    street: 'Friedrichstraße',
    houseNumbers: ['3'],
    file: null,
    website: 'https://plazahotels.de/en/hotels/plaza-rieker-stuttgart',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Olgaeck', 'Hotel Garni am Olgaeck'],
    street: 'Olgastraße',
    houseNumbers: ['39'],
    file: null,
    website: 'https://www.hotel-olgaeck.de/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Astoria'],
    street: 'Hospitalstraße',
    houseNumbers: ['29'],
    file: null,
    website: 'https://astoria-hotel-stuttgart.de/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Wartburg'],
    street: 'Lange Straße',
    houseNumbers: ['49'],
    file: 'Straßenansichten vom Hospitalviertel 05.jpg',
    website: 'https://hotel-wartburg-stuttgart.de/contact-hotel-wartburg-stuttgart/?lang=en',
    requireHouseNumber: true,
  },
  {
    names: ['City-Hotel', 'City Hotel Stuttgart'],
    street: 'Uhlandstraße',
    houseNumbers: ['18'],
    file: null,
    website: 'https://cityhotel-stuttgart.de/imprint/en',
    requireHouseNumber: true,
  },
  {
    names: ['Motel One Stuttgart Hauptbahnhof', 'Motel One Stuttgart-Hauptbahnhof'],
    street: 'Kriegsbergstraße',
    houseNumbers: ['32'],
    file: null,
    website: 'https://www.motel-one.com/en/hotels/stuttgart/hotel-stuttgart-hauptbahnhof/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Wirt am Berg'],
    street: 'Gaisburgstraße',
    houseNumbers: ['12a'],
    file: '20170304 -Stuttgart - Gaisburgstraße 12a.jpg',
    website: null,
    requireHouseNumber: true,
  },
  {
    names: ['Gästehaus Ziegler', 'Hotel Gästehaus Ziegler'],
    street: 'Blumenstraße',
    houseNumbers: ['29'],
    file: null,
    website: 'https://www.hotel-ziegler.com/home/en/double-room/',
    requireHouseNumber: true,
  },
  {
    names: ['JUNGLE N°5'],
    street: 'Weberstraße',
    houseNumbers: ['5a'],
    file: null,
    website: 'https://jungle5.de/en/',
    requireHouseNumber: true,
  },
  {
    names: ['Novum Hotel Boulevard', 'Hotel Boulevard'],
    street: 'Marienstraße',
    houseNumbers: ['3b'],
    file: null,
    website: 'https://www.novum-hotels.com/en/hotel-boulevard-stuttgart',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Royal'],
    street: 'Sophienstraße',
    houseNumbers: ['35'],
    file: null,
    website: 'https://royalstuttgart.de/en/hotel/',
    requireHouseNumber: true,
  },
  {
    names: ['Kronen-Hotel', 'Kronenhotel Stuttgart'],
    street: 'Kronenstraße',
    houseNumbers: ['48'],
    file: null,
    website: 'https://www.kronenhotel-stuttgart.de/about-us.html',
    requireHouseNumber: true,
  },
  {
    names: ['Jugendherberge Stuttgart International', 'Youth Hostel Stuttgart International'],
    street: 'Haußmannstraße',
    houseNumbers: ['27'],
    file: null,
    website: 'https://www.jugendherberge.de/en/youth-hostels/stuttgart-international/',
    requireHouseNumber: true,
    accommodationType: 'HOSTEL',
  },
  {
    names: ['Hotel am Wilhelmsplatz'],
    street: 'Wilhelmsplatz',
    houseNumbers: ['9'],
    file: null,
    website: 'https://www.hotelamwilhelmsplatz.de/',
    requireHouseNumber: true,
  },
];

/** @type {CuratedStayEntry[]} */
const dresden = [
  {
    names: ['NH Collection Dresden Altmarkt'],
    street: 'An der Kreuzkirche',
    houseNumbers: ['2'],
    file: '20121018106DR Dresden Altmarkt Südseite.jpg',
    website: 'https://www.nh-collection.com/en/hotel/nh-collection-dresden-altmarkt',
    requireHouseNumber: true,
  },
  {
    names: ['Star G Hotel Premium', 'Star G Hotel Premium Dresden Altmarkt'],
    street: 'Altmarkt',
    houseNumbers: ['4'],
    file: 'Dresden, Altmarkt 4, Star G Hotel, 17.6.2.40-060449.jpg',
    website: 'https://www.starghotels.com/en/star-g-hotel-premium-dresden-altmarkt/',
    requireHouseNumber: true,
  },
  {
    names: ['Premier Inn Dresden City Zentrum', 'Premier Inn Dresden City Centre'],
    street: 'Dr.-Külz-Ring',
    houseNumbers: ['15a'],
    file: null,
    website:
      'https://www.premierinn.com/gb/en/hotels/germany/saxony/dresden/dresden-city-centre.html?cid=YEXT_DRECIT',
    requireHouseNumber: true,
  },
  {
    names: ['ibis budget Dresden City'],
    street: 'Wilsdruffer Straße',
    houseNumbers: ['25'],
    file: null,
    website: 'https://all.accor.com/hotel/7514/index.en.shtml',
    requireHouseNumber: true,
  },
  {
    names: ['Gewandhaus Hotel', 'Gewandhaus Dresden'],
    street: 'Ringstraße',
    houseNumbers: ['1'],
    file: 'Dresden Gewandhaus 1.jpg',
    website: 'https://www.gewandhaus-hotel.de/',
    requireHouseNumber: true,
  },
  {
    names: ['Aparthotel „Am Schloss”', 'Aparthotel Am Schloss'],
    street: 'Schössergasse',
    houseNumbers: ['16'],
    file: '20120914122MDR Dresden Neumarktgebiet Schössergasse Ecke Sporergasse 7.jpg',
    website: 'https://www.aparthotels-frauenkirche.de/aparthotel-am-schloss-en.html',
    requireHouseNumber: true,
  },
  {
    names: ['Felix Suiten', 'Felix im Staycity Dresden'],
    street: 'Kleine Brüdergasse',
    houseNumbers: ['1-5'],
    file: null,
    website: 'https://dein-felix.de/dresden/kontakt',
    requireHouseNumber: true,
  },
  {
    names: ['Hampton by Hilton Dresden City Centre'],
    street: 'Ringstraße',
    houseNumbers: ['4'],
    file: null,
    website:
      'https://www.hilton.com/en/hotels/drscchx-hampton-dresden-city-centre/?SEO_id=OTHR-EMEA-HX-DRSCCHX',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Taschenbergpalais Kempinski', 'Hotel Taschenbergpalais Kempinski Dresden'],
    street: 'Taschenberg',
    houseNumbers: ['3'],
    file: 'Taschenbergpalais Dresden 2025-12-04 01.jpg',
    website:
      'https://www.kempinski.com/en/hotel-taschenbergpalais/overview/hotel-information/our-hotel',
    requireHouseNumber: true,
  },
  {
    names: ['The Cloud One', 'The Cloud One Hotel Dresden-Frauenkirche'],
    street: 'Neumarkt',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.the-cloud-one.com/en/hotels/dresden/hotel-dresden-frauenkirche/',
    requireHouseNumber: true,
  },
  {
    names: ['Hotel Suitess'],
    street: 'Rampische Straße',
    houseNumbers: ['1'],
    file: null,
    website: 'https://www.suitess-hotel.com/access.html',
    requireHouseNumber: true,
  },
  {
    names: ['Hilton Dresden'],
    street: 'An der Frauenkirche',
    houseNumbers: ['5'],
    file: 'Hotel Hilton Dresden.JPG',
    website: 'https://www.hilton.com/en/hotels/drshitw-hilton-dresden/',
    requireHouseNumber: true,
  },
  {
    names: ['Innside Dresden'],
    street: 'Salzgasse',
    houseNumbers: ['4'],
    file: 'INNSIDE Hotel Dresden (2).jpg',
    website: 'https://www.melia.com/en/hotels/germany/dresden/innside-dresden',
    requireHouseNumber: true,
  },
  {
    names: ['Premier Inn Dresden City Prager Straße'],
    street: 'Ferdinandstraße',
    houseNumbers: ['14'],
    file: null,
    website:
      'https://www.premierinn.com/gb/en/hotels/germany/saxony/dresden/dresden-city-prager-strasse.html?cid=GLBC_DREPRA',
    requireHouseNumber: true,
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
  { country: 'NL', localities: ['amsterdam'], entries: amsterdam },
  { country: 'NL', localities: ['rotterdam'], entries: rotterdam },
  {
    country: 'NL',
    localities: ['the hague', 'den haag', "'s-gravenhage", '’s-gravenhage', 's-gravenhage'],
    entries: theHague,
  },
  { country: 'NL', localities: ['utrecht'], entries: utrecht },
  {
    country: 'IT',
    localities: ['rome', 'roma', 'rome rm', 'roma rm', 'rome (rm)', 'roma (rm)', 'roma capitale'],
    entries: rome,
  },
  {
    country: 'IT',
    localities: ['milan', 'milano', 'milan mi', 'milano mi', 'milan (mi)', 'milano (mi)'],
    entries: milan,
  },
  {
    country: 'IT',
    localities: [
      'florence',
      'firenze',
      'florence fi',
      'firenze fi',
      'florence (fi)',
      'firenze (fi)',
    ],
    entries: florence,
  },
  {
    country: 'IT',
    localities: ['venice', 'venezia', 'venice ve', 'venezia ve', 'venice (ve)', 'venezia (ve)'],
    entries: venice,
  },
  {
    country: 'IT',
    // The live provider repeats the city and administrative-area name for Naples.
    localities: [
      'naples',
      'napoli',
      'naples na',
      'napoli na',
      'naples (na)',
      'napoli (na)',
      'naples naples',
    ],
    entries: naples,
  },
  { country: 'IT', localities: ['bologna', 'bologna bo', 'bologna (bo)'], entries: bologna },
  { country: 'BE', localities: ['liège', 'liege', 'luik'], entries: liege },
  {
    country: 'IT',
    localities: [
      'turin',
      'torino',
      'turin turin',
      'torino torino',
      'turin to',
      'torino to',
      'turin (to)',
      'torino (to)',
    ],
    entries: turin,
  },
  { country: 'BE', localities: ['leuven', 'louvain'], entries: leuven },
  { country: 'DE', localities: ['munich', 'münchen', 'muenchen'], entries: munich },
  {
    country: 'IT',
    localities: [
      'genoa',
      'genova',
      'genoa genoa',
      'genova genova',
      'genoa ge',
      'genova ge',
      'genoa (ge)',
      'genova (ge)',
    ],
    entries: genoa,
  },
  { country: 'DE', localities: ['hamburg'], entries: hamburg },
  {
    country: 'DE',
    localities: ['frankfurt', 'frankfurt am main', 'frankfurt/main'],
    entries: frankfurt,
  },
  { country: 'DE', localities: ['cologne', 'köln', 'koeln'], entries: cologne },
  { country: 'DE', localities: ['dusseldorf', 'düsseldorf', 'duesseldorf'], entries: dusseldorf },
  { country: 'DE', localities: ['stuttgart'], entries: stuttgart },
  { country: 'DE', localities: ['dresden'], entries: dresden },
  { country: 'BE', localities: ['brussels', 'bruxelles', 'brussel'], entries: brussels },
  { country: 'BE', localities: ['antwerp', 'antwerpen', 'anvers'], entries: antwerp },
  { country: 'BE', localities: ['bruges', 'brugge', 'brügge'], entries: bruges },
  { country: 'BE', localities: ['ghent', 'gent', 'gand'], entries: ghent },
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
    matchingParts.some((part, index) => {
      if (part === street) {
        // Dutch suppliers may put the house number in a separate comma-delimited component.
        const next = matchingParts[index + 1]?.replace(/[–—]/gu, '-').replace(/\s+/gu, '');
        // Strictly reviewed properties require a civic number even when the provider separates it.
        if (entry.requireHouseNumber || country === 'IT' || country === 'BE') {
          return Boolean(next && entry.houseNumbers?.includes(next));
        }
        if (country === 'NL' && entry.houseNumbers && next && /^\d+(?:-\d+)?[a-z]?$/u.test(next)) {
          return entry.houseNumbers.includes(next);
        }
        if (country === 'NL' && entry.postalCode) {
          // A verified postcode may replace an omitted civic number for this named property only.
          const following = matchingParts[index + 1]?.match(/^(\d{4}\s?[a-z]{2})(?:\s+|$)/u)?.[1];
          return following?.replace(/\s+/gu, '') === entry.postalCode;
        }
        return true; // Some providers omit the house number.
      }
      // Belgian listings can place the reviewed civic number before the street.
      if (country === 'BE' && part.endsWith(` ${street}`)) {
        const houseNumber = part.slice(0, -street.length - 1).replace(/[–—]/gu, '-');
        return Boolean(entry.houseNumbers?.includes(houseNumber));
      }
      if (!part.startsWith(`${street} `)) return false;
      if (!entry.houseNumbers) return true; // Preserve the established Stockholm matches.
      const houseNumber = part.slice(street.length + 1).replace(/[–—]/gu, '-');
      return entry.houseNumbers.includes(houseNumber);
    }),
  );
}

function matchCuratedStay(stay, country) {
  if (stay.accommodationType !== 'HOTEL' && stay.accommodationType !== 'HOSTEL') return null;
  const address = normalize(stay.formattedAddress);
  // Check a separate locality component, not a city word embedded in the hotel name.
  const parts = address.split(',').map((part) => part.trim());
  // Belgium has four-digit postcodes; the optional country prefix is used in some addresses.
  const belgianPostcode = /^(?:(?:be|b)-)?(\d{4})(?:\s+|$)/u;
  const postcode =
    country === 'BE'
      ? belgianPostcode
      : country === 'NL'
        ? /^\d{4}\s?[a-z]{2}\s+/u
        : /^\d{3}\s?\d{2}\s+/u;
  const name = normalize(stay.name);
  // A provider can prepend the property name to its address. In Belgium, a name
  // beginning with four digits (1898 The Post) is not an additional postcode.
  const postalCodes =
    country === 'BE'
      ? parts.flatMap((part, index) =>
          index === 0 && part === name ? [] : (part.match(belgianPostcode)?.[1] ?? []),
        )
      : [];
  const dutchPostalCodes =
    country === 'NL'
      ? parts.flatMap((part, index) => {
          if (index === 0 && part === name) {
            return [];
          }
          const code = part.match(/^(\d{4}\s?[a-z]{2})(?:\s+|$)/u)?.[1];
          return code ? [code.replace(/\s+/gu, '')] : [];
        })
      : [];
  const localities = parts.map((part) => part.replace(postcode, ''));
  // Refuse ambiguous identities instead of choosing the first matching city or branch.
  const matches = curatedCities
    .filter((catalogue) => catalogue.country === country)
    .flatMap((catalogue) => {
      const central = catalogue.localities.some((locality) => localities.includes(locality));
      return catalogue.entries.filter(
        (entry) =>
          stay.accommodationType === (entry.accommodationType ?? 'HOTEL') &&
          entry.names.some((alias) => normalize(alias) === name) &&
          (central ||
            (entry.locality && localities.includes(normalize(entry.locality))) ||
            (country === 'BE' &&
              entry.alternateLocality &&
              localities.includes(normalize(entry.alternateLocality)))) &&
          (country !== 'BE' ||
            !entry.postalCode ||
            postalCodes.every((code) => code === entry.postalCode)) &&
          (country !== 'NL' ||
            !entry.postalCode ||
            (dutchPostalCodes.length > 0 &&
              dutchPostalCodes.every((code) => code === entry.postalCode))) &&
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
  // A photographer's licence alone does not establish architectural or cultural-property rights
  // in Italy. Keep curated and approved media, but do not discover unreviewed Italian exteriors.
  const candidates = (country === 'IT' ? [] : remaining)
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
  // Reserve reviewed file titles even when their exact property is absent from this batch.
  // An automatic match must never assign another hotel's curated photo to a different property.
  const used = new Set(
    curatedCities.flatMap(({ entries }) =>
      entries.flatMap(({ file }) => (file ? [normalize(file)] : [])),
    ),
  );
  for (const credit of result.values()) used.add(normalize(credit.file));
  if (automatic.status === 'fulfilled') {
    // Different encyclopedia pages can share a lead image. Withhold an ambiguous file
    // from every automatic match rather than trusting whichever property appears first.
    const counts = new Map();
    for (const credit of automatic.value.values()) {
      const file = normalize(credit.file);
      counts.set(file, (counts.get(file) ?? 0) + 1);
    }
    for (const [file, count] of counts) {
      if (count > 1) used.add(file);
    }
    for (const [candidate, credit] of automatic.value) {
      const file = normalize(credit.file);
      if (used.has(file)) continue;
      result.set(candidate.stay.key, credit);
      used.add(file);
    }
  }
  // Publish existing matches before the optional slower file search begins.
  onProgress?.(new Map(result));
  // A curated file can be removed or lose its reuse eligibility. Give those properties
  // the same direct file search opportunity (where automatic discovery is allowed) without bypassing metadata checks.
  const unmatched = candidates.filter((candidate) => !result.has(candidate.stay.key));
  const files = await findCommonsExteriorPhotos(unmatched, signal, request);
  if (!signal?.aborted) {
    for (const [candidate, credit] of files) {
      // The slower search must also respect curated reservations and earlier ambiguities.
      const file = normalize(credit.file);
      if (used.has(file)) continue;
      result.set(candidate.stay.key, credit);
      used.add(file);
    }
  }
  return result;
}
