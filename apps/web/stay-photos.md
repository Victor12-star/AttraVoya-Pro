# Stay landing photography

The Stay landing gallery illustrates travel ideas only. It must not be used as evidence of actual property facilities, prices or availability. Real property photography remains in the existing provider-backed gallery.

New Pexels assets use the existing permitted image host and [Pexels License](https://www.pexels.com/license/). Source pages reviewed on 2026-12-15:

| Use                   | Source                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Hero                  | [Pool on sea coast](https://www.pexels.com/photo/swimming-pool-in-holiday-resort-on-sea-coast-17260711/)                 |
| Hotels                | [Hotel room](https://www.pexels.com/photo/bed-in-a-hotel-room-19889107/)                                                 |
| Apartments            | [Modern apartment](https://www.pexels.com/photo/interior-of-modern-apartment-living-room-6588599/)                       |
| Resorts               | [Holiday resort pool](https://www.pexels.com/photo/palm-trees-around-swimming-pool-in-tropical-holiday-resort-17520813/) |
| Villas                | [Villa pool](https://www.pexels.com/photo/swimming-pool-near-the-villa-6532190/)                                         |
| Guesthouses           | [Minimalist room](https://www.pexels.com/photo/bed-and-table-in-room-19966750/)                                          |
| Cabins                | [Forest lake cabin](https://www.pexels.com/photo/wooden-cabin-in-forest-by-lake-shore-10530007/)                         |
| Hostels               | [Hostel room](https://www.pexels.com/photo/women-sitting-and-lying-on-bunk-beds-4907199/)                                |
| Glamping              | [Forest tent](https://www.pexels.com/photo/a-luxurious-tent-on-a-campsite-in-a-forest-5364965/)                          |
| All-inclusive ideas   | [Resort pools](https://www.pexels.com/photo/aerial-view-of-tropical-resort-with-pools-and-palm-trees-33191055/)          |
| African accommodation | [Kenyan resort](https://www.pexels.com/photo/tropical-resort-with-palms-and-swimming-pool-near-sea-4300118/)             |
| Budget ideas          | [Simple bedroom](https://www.pexels.com/photo/photo-of-a-bedroom-with-a-big-bed-5710699/)                                |

The existing family beach asset and destination catalog are reused. Existing asset provenance and actual image rendering require review before a production release. The supplied reference screenshots are inspiration only and have not been copied into the application.

Only the hero has priority loading; card images use responsive sizing and lazy loading. A local placeholder preserves the card frame on download failure. Four supported category cards link to the accommodation directory; apartments use the broader short-term rental filter. Other category cards remain explicitly informational. Destination links reuse the existing accommodation discovery route. Directory results do not confirm room inventory or pricing. No external provider credentials, new image hosts or payment logic are introduced.

## Property-specific exterior photography

The directory no longer repeats stock bedrooms as property covers. Seventeen Stockholm-area candidates are matched by exact hotel name, street and city. Commons file author, licence and restrictions are checked before display. Other destinations use bounded Wikipedia exact-title and local proximity checks (100 m); only explicitly exterior-named JPEG candidates qualify. Unmatched properties, including those whose curated file is unavailable, can use a direct Commons file search. The extra lookup is limited to six public property names and eight candidate files per request; it checks full name boundaries, exterior labels, proximity, ambiguity and reuse metadata. The photo source and licence are linked; the image is contained rather than cropped. The lookup is optional, uses public property names and does not send traveller details or coordinates. Unmatched properties, failed images and saved records without media display an honest neutral placeholder. Supplier galleries and official website links remain independent. Sources: Commons file titles in stay-exterior-photos.js; Comfort Hotel Xpress official page https://www.strawberryhotels.com/hotels/sweden/stockholm/comfort-hotel-xpress-stockholm-central/. No scraping or booking inventory is introduced. Actual rendering and coverage require staging verification.

### Additional reviewed sources (2026-12-17)

Haymarket by Scandic: Commons file Haymarket by Scandic (hotel), Hötorget, Stockholm.jpg; creator Ssu; licence CC BY-SA 4.0; address Hötorget 13–15, Stockholm.

Scandic Victoria Tower: Commons file Scandic Victoria Tower juli 2022.jpg; creator Johannes Scherman; licence CC BY-SA 4.0; address Arne Beurlings torg 3, Kista.

Blique by Nobis: [Commons courtyard exterior](https://commons.wikimedia.org/wiki/File:Philipshuset,_G%C3%A4vlegatan,_april_2022b.jpg), photographed in April 2022 by Holger.Ellgaard, CC BY-SA 4.0. The [hotel's own design history](https://www.bliquebynobis.se/om-oss/design) confirms its location in the former Philips building at Gävlegatan 18. This is a licensed exterior photograph of the hotel building, not a hotel-supplied promotional image or a guarantee of current facilities.

Unique Hotel (Kammakargatan): [Commons building exterior](https://commons.wikimedia.org/wiki/File:Bergslagen_5,_Stockholm.JPG), photographed on 2016-03-19 by I99pema, CC BY-SA 4.0. The file identifies Bergslagen 5 at Kammakargatan 62; the [official hotel page](https://uniquehotel.se/unique-hotel-kammakargatan-62/) confirms the address. It is not the other Unique Hotel on Jungfrugatan. The photo documents the exterior building in 2016, not present-day rooms or facilities.

Scandic Go Upplandsgatan: [Commons building exterior](https://commons.wikimedia.org/wiki/File:Barnhuset_25,_Stockholm.JPG), photographed on 2016-03-19 by I99pema, CC BY-SA 4.0. [Property manager Banfast](https://banfast.se/upplandsgatan-4) identifies Barnhuset 25 at Upplandsgatan 4, and the [official hotel page](https://www.scandichotels.com/en/hotels/scandic-go-upplandsgatan-4) confirms the current hotel at that address. The directory uses Wallingatan as the location street. The image predates the current Scandic Go brand, and does not establish current signage, renovation details or other facilities.

Thon Hotel Kungsbron: [Commons building exterior](https://commons.wikimedia.org/wiki/File:Kungsbrohuset_%28Schibstedhuset%29,_Stockholm.jpg), photographed on 2024-07-09 by Ssu, CC BY-SA 4.0. The [official hotel page](https://www.thonhotels.com/hotels/sweden/stockholm/thon-hotel-kungsbron/) confirms Västra Järnvägsgatan 17. The photograph shows the shared Kungsbrohuset building in which the hotel operates, rather than a dedicated hotel entrance. It is not a hotel-supplied promotional photograph or a guarantee of current signage or facilities.

The exact file titles and official property URLs are recorded in stay-exterior-photos.js. Runtime metadata checks remain mandatory; the catalogue does not guarantee image download availability. Kista is accepted only for the corresponding reviewed property, and street names must match at a complete name boundary.

### Website-only property matches (2026-12-17)

The reviewed official property links below do not grant rights to the hotel photographs. These ten entries leave the exterior file unset so that the normal licensed image search and the neutral placeholder remain unchanged.

[Niro Apart Hotel](https://www.niroapart.se/): Mariebergsgatan 26, 112 19 Stockholm, Sweden.

[Aiden by Best Western Stockholm City](https://www.aidenhotels.com/aiden-stockholm-city): Alströmergatan 39, 112 47 Stockholm, Sweden.

[Hotel Fridhem](https://hotelfridhem.se/): Sankt Eriksgatan 38, 112 34 Stockholm, Sweden.

[Scandic Go, Sankt Eriksgatan 20](https://www.scandichotels.com/en/hotels/scandic-go-sankt-eriksgatan-20): Sankt Eriksgatan 20, Stockholm, Sweden.

[Sky Hotel Apartments](https://skyhotelapartments.se/stockholm): Lindhagensgatan 90, 112 18 Stockholm, Sweden.

[Wasa Park](https://www.wasaparkhotel.se/en/): Sankt Eriksplan 1, 113 20 Stockholm, Sweden.

[Ibis Styles Stockholm Odenplan](https://all.accor.com/hotel/8774/index.en.shtml): Västmannagatan 61, 113 25 Stockholm, Sweden.

[Hotel Villa Dahlia](https://hotelvilladahlia.com/en/): Tegnérlunden 8, 113 59 Stockholm, Sweden.

[Lilla Rådmannen](https://www.freyshotels.com/corner/en/): Rådmansgatan 69, 113 60 Stockholm, Sweden.

[Hotel C Stockholm](https://www.strawberryhotels.com/hotels/sweden/stockholm/hotel-c-stockholm/): Vasaplan 4, 111 20 Stockholm, Sweden.

Niro's official site is corroborated by [the local directory entry](https://thatsup.se/stockholm/hotell/niro-hotel-apartments). The Sky/Vander change of name and Lindhagensgatan 90 address are corroborated by [the public procurement directory](https://www.avropa.se/ramavtal/ramavtalsomraden/rese--och-motestjanster/hotelltjanster-longstay/stockholms-lan/stockholm/stockholm-zon-6---longstay/). The [Freys Hotels rebrand announcement](https://www.freyshotels.com/en/nyheter/hotel-lilla-radmannen-blir-corner-hotel/) confirms Lilla Rådmannen became Corner Hotel. Hotel Bema is excluded from the website-only list because its reported official site could not be verified.

## Official property media approval

Supplier exteriors remain the first choice. The approved-stay-media.js registry supports hotel-supplied photographs with explicit commercial web display and local-copy permission. It starts empty: no hotel has granted permission through this implementation.

Before adding a record, obtain the owner's or rights holder's written authorization, confirm the depicted property and exterior, retain the original permission evidence privately, and review any attribution, territory, duration and usage restrictions. Record only an opaque permission reference, exact directory name and address, country, accommodation type, approval date, expiry date (or an explicitly indefinite grant), source page and required credit. Add the reviewed JPEG, PNG or WebP under apps/web/public/stay-media with a unique lowercase filename.

Do not enter assets with editorial-only, unclear or incompatible rights. The registry rejects expired, revoked or unapproved entries and ambiguous property identities. Review the asset and grant in code review before deployment. Revocation or expiry also requires removing the public asset, deploying the removal and invalidating applicable caches; the display gate is not an asset access-control system. Do not retain private correspondence or credentials in the repository.

Official photographs are served from our origin and linked to their source, without website scraping, arbitrary external image requests or changes to booking inventory. Existing Commons search remains available for unmatched properties. A missing image stays a neutral placeholder.

### Gothenburg reviewed sources (2026-12-18)

The first Gothenburg batch extends the curated catalogue without adding new inventory, changing booking flows, or replacing partner-supplied exteriors. All five file pages identify the photographer and CC BY-SA 4.0 licence; reuse requires attribution, a licence link and compliance with the share-alike terms for adapted images. The images document the exterior at the date photographed, not current facilities or hotel endorsement. No hotel website images are copied.

Gothia Towers, Mässans gata 24: [Gothia Towers.jpg](https://commons.wikimedia.org/wiki/File:Gothia_Towers.jpg), GöteBrøndby, 2022-08-13, CC BY-SA 4.0. [Hotel and visiting address](https://en.gothiatowers.com/about-us/contact-gothiatowers/find-us/).

Hôtel Eggers, Drottningtorget 2–4: [Façade of Hotel Eggers in Gothenburg 1.jpg](https://commons.wikimedia.org/wiki/File:Fa%C3%A7ade_of_Hotel_Eggers_in_Gothenburg_1.jpg), W.carter, 2023-02-27, CC BY-SA 4.0. [Hotel directions](https://hoteleggers.se/en/about-us/how-to-find-us/).

Clarion Hotel Post, Drottningtorget 10: [Entrance to Clarion Hotel Post in Gothenburg 1.jpg](https://commons.wikimedia.org/wiki/File:Entrance_to_Clarion_Hotel_Post_in_Gothenburg_1.jpg), W.carter, 2023-02-27, CC BY-SA 4.0. [Hotel](https://www.strawberryhotels.com/hotels/sweden/gothenburg/clarion-hotel-post/).

Scandic Europa, Nils Ericsonsgatan 21: [Nils Ericsonsgatan 21-19 i Göteborg 01.jpg](https://commons.wikimedia.org/wiki/File:Nils_Ericsonsgatan_21-19_i_G%C3%B6teborg_01.jpg), Mattias Blomgren, 2023-06-11, CC BY-SA 4.0. [Hotel](https://www.scandichotels.com/en/hotels/scandic-europa).

Scandic Opalen, Engelbrektsgatan 73: [Goteborg Scandic Opalen.jpg](https://commons.wikimedia.org/wiki/File:Goteborg_Scandic_Opalen.jpg), Andrzej Otrębski, 2017-09-19, CC BY-SA 4.0. [Hotel](https://www.scandichotels.com/en/hotels/scandic-opalen).

The Scandic Europa file depicts the shared street frontage at numbers 21–19. The Gothia Towers image belongs only to Gothia Towers, not Upper House. Matching requires Sweden, HOTEL, an exact reviewed name, a separate Gothenburg/Göteborg locality and the street. Explicit house numbers must be among the verified numbers; street-only addresses are accepted when the provider omits the number. Runtime metadata checks, attribution and the missing-photo fallback still apply. Five curated candidates are not a claim that five additional properties are present in live directory results; verify the actual provider results and rendered images in authenticated staging.

### Malmö reviewed sources (2026-12-18)

This batch extends the independent Swedish city catalogue with nine reviewed property exterior candidates. Existing supplier media takes precedence. The photos document the exterior at the dates shown; they are not current room, facility or availability evidence. Wikimedia Commons author/licence/restriction metadata must pass at runtime, and credits and licence links remain visible. CC BY and CC BY-SA permit commercial reuse subject to their attribution and applicable share-alike conditions.

Mayfair Hotel Tunneln, Adelgatan 4: [Entrance to Tunneln hotel on Adelgatan, Malmö.jpg](https://commons.wikimedia.org/wiki/File:Entrance_to_Tunneln_hotel_on_Adelgatan,_Malm%C3%B6.jpg), OleNeitzel, 2025-04-15, CC BY 4.0. [Directory address and advertised domain](https://thatsup.se/malmo/hotell/mayfair-hotel-tunneln); the advertised hotel homepage could not be opened during review, so no curated website is provided.

Clarion Hotel Malmö Live, Dag Hammarskjölds torg 2: [Clarion Hotel Malmö Live (17018821194).jpg](https://commons.wikimedia.org/wiki/File:Clarion_Hotel_Malm%C3%B6_Live_%2817018821194%29.jpg), Håkan Dahlström, 2015-05-14, CC BY 2.0. [Official hotel page](https://www.strawberryhotels.com/hotels/sweden/malmo/clarion-hotel-malmo-live/).

Scandic Triangeln, Triangeln 2: [Scandic Hotell Triangeln.jpg](https://commons.wikimedia.org/wiki/File:Scandic_Hotell_Triangeln.jpg), Johan Jönsson (Julle), 2016-05-16, CC BY-SA 4.0. [Official hotel page](https://www.scandichotels.com/en/hotels/scandic-triangeln).

Scandic Kramer, Stortorget 7: [Kramer4.jpg](https://commons.wikimedia.org/wiki/File:Kramer4.jpg), Lars A, 2024-04-16, CC BY-SA 4.0. [Official hotel page](https://www.scandichotels.com/en/hotels/scandic-kramer).

Elite Hotel Savoy, Norra Vallgatan 62: [Hotel Savoy, Malmö.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Savoy,_Malm%C3%B6.jpg), Jorchr, 2012-06-28, CC BY-SA 3.0. [Official hotel page](https://www.elite.se/en/hotels/malmo/elite-hotel-savoy/).

Elite Plaza Hotel, Gustav Adolfs torg 49: [Elite Plaza Hotel, Malmo.JPG](https://commons.wikimedia.org/wiki/File:Elite_Plaza_Hotel,_Malmo.JPG), Jin Zan, 2014-01-23, CC BY-SA 3.0. [Official hotel page](https://www.elite.se/en/hotels/malmo/elite-plaza-hotel-malmo/).

Comfort Hotel Malmö, Carlsgatan 10 c: [Comfort Hotel Malmö (02).jpg](https://commons.wikimedia.org/wiki/File:Comfort_Hotel_Malm%C3%B6_%2802%29.jpg), Jiří Komárek, 2016-08-03, CC BY-SA 4.0. [Official hotel page](https://www.strawberryhotels.com/hotels/sweden/malmo/comfort-hotel-malmo/).

Malmö Arena Hotel, Hyllie Boulevard 12: [Malmö Arena Hotel.jpg](https://commons.wikimedia.org/wiki/File:Malm%C3%B6_Arena_Hotel.jpg), Jorchr, 2015-03-04, CC BY-SA 3.0. [Official hotel page](https://malmoarenahotel.com/en/practical-information/).

Home Hotel Temperance, Engelbrektsgatan 16: [Clarion Collection Hotel Temperance.jpg](https://commons.wikimedia.org/wiki/File:Clarion_Collection_Hotel_Temperance.jpg), Vogler, 2021-03-04, CC BY-SA 4.0. [Official hotel page](https://www.strawberryhotels.com/hotels/sweden/malmo/home-hotel-temperance/).

The 2021 Temperance photograph predates the Home Hotel branding; the official hotel page and Commons caption both identify Engelbrektsgatan 16. The Mayfair entrance photograph is usable independently of the unverified live hotel website. The hotel-only city matcher recognizes Malmö and Malmo spellings, requires the verified street and rejects conflicting supplied house numbers. Tests also protect the neighbouring Scandic Stortorget property. Nine candidate records do not establish live directory coverage; actual provider matches and rendering need an authenticated staging review.

### Berlin reviewed sources (2026-12-18)

Nine independent property-specific exterior candidates extend the catalogue to Germany. These photographs are licensed Commons files, not hotel-supplied promotional media. They show actual buildings at the year documented below, not necessarily contemporary signage or facilities. CC BY and CC BY-SA allow commercial reuse subject to attribution and applicable share-alike terms; CC0 dedicates the image to the public domain to the extent possible. Runtime author, licence and restrictions checks remain mandatory.

Park Inn by Radisson Berlin Alexanderplatz, Alexanderplatz 7: [Park Inn by Radisson Berlin Alexanderplatz.jpg](https://commons.wikimedia.org/wiki/File:Park_Inn_by_Radisson_Berlin_Alexanderplatz.jpg), Choinowski, 2022, CC BY-SA 4.0. [Official property page](https://www.radissonhotels.com/en-us/hotels/park-inn-berlin-alexanderplatz).

Hotel Adlon Kempinski Berlin, Unter den Linden 77: [(20250604) Hotel Adlon Berlin at Pariser Platz.jpg](https://commons.wikimedia.org/wiki/File:%2820250604%29_Hotel_Adlon_Berlin_at_Pariser_Platz.jpg), Roy Zuo, 2025, CC BY-SA 4.0. [Official property page](https://www.kempinski.com/en/hotel-adlon/overview/hotel-information/location).

Motel One Berlin-Alexanderplatz, Grunerstraße 11: [Hotel Motel One Berlin-Alexanderplatz.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Motel_One_Berlin-Alexanderplatz.jpg), Derbrauni, 2025, CC BY 4.0. [Official property page](https://www.motel-one.com/en/hotels/berlin/hotel-berlin-alexanderplatz/).

Hampton by Hilton Berlin City Centre Alexanderplatz, Otto-Braun-Straße 69: [Hampton by Hilton Berlin City Centre Alexanderplatz Entrance (September 2022).jpg](https://commons.wikimedia.org/wiki/File:Hampton_by_Hilton_Berlin_City_Centre_Alexanderplatz_Entrance_%28September_2022%29.jpg), Benoît Prieur, 2022, CC0. [Official property page](https://www.hilton.com/en/hotels/berhxhx-hampton-berlin-city-centre-alexanderplatz/hotel-location/).

InterContinental Berlin, Budapester Straße 2: [2022-07-26-Hotel-Interconti-Berlin.jpg](https://commons.wikimedia.org/wiki/File:2022-07-26-Hotel-Interconti-Berlin.jpg), Gunnar Klack, 2022, CC BY-SA 4.0. [Official property page](https://www.ihg.com/intercontinental/hotels/us/en/berlin/berha/hoteldetail/directions).

Steigenberger Hotel Am Kanzleramt, Ella-Trebe-Straße 5: [2023 Steigenberger Hotel Berlin.jpg](https://commons.wikimedia.org/wiki/File:2023_Steigenberger_Hotel_Berlin.jpg), Bärwinkel,Klaus, 2023, CC BY-SA 4.0. [Official property page](https://hrewards.com/en/steigenberger-hotel-am-kanzleramt-berlin).

Hotel Berlin, Berlin, Lützowplatz 17: [Luetzowplatz.Hotel.Berlin.Berlin.jpg](https://commons.wikimedia.org/wiki/File:Luetzowplatz.Hotel.Berlin.Berlin.jpg), Bautsch, 2011, CC0. [Official property page](https://www.radissonhotels.com/en-us/hotels/radisson-individuals-berlin).

Hilton Berlin, Anton-Wilhelm-Amo-Straße 30: [Berlin-Gendarmenmarkt, Hilton-Hotel.JPG](https://commons.wikimedia.org/wiki/File:Berlin-Gendarmenmarkt%2C_Hilton-Hotel.JPG), Dguendel, 2013, CC BY 3.0. [Official property page](https://www.hilton.com/en/hotels/berhitw-hilton-berlin/hotel-location/).

Roomers Berlin Steinplatz, Autograph Collection, Steinplatz 4: [Charlottenburg Hotel am Steinplatz-001.JPG](https://commons.wikimedia.org/wiki/File:Charlottenburg_Hotel_am_Steinplatz-001.JPG), Fridolin freudenfett, 2014, CC BY-SA 3.0. [Official property page](https://www.marriott.com/en-us/hotels/berak-roomers-berlin-steinplatz-autograph-collection/overview/).

Hilton's address is now Anton-Wilhelm-Amo-Straße 30; the hotel's current location page confirms the new name. The old Mohrenstraße alias is limited to this property. Roomers' 2014 image predates the rebrand from Hotel am Steinplatz; the same historic building is at Steinplatz 4. Hotel Berlin, Berlin's 2011 image is historical. These older images are not evidence of present-day branding. Hotel de Rome was excluded: [Four Seasons' announcement](https://press.fourseasons.com/news-releases/2025/new-four-seasons-in-berlin/) describes a planned late-2027 opening after renovation.

German street spelling accepts the equivalent ß and ss only in the German catalogue. Matching still requires the exact reviewed name, HOTEL type, country, separate Berlin locality, and street, rejecting conflicting explicit house numbers. This batch adds nine candidates but does not measure live directory coverage. Actual provider matches and rendering need an authenticated staging review.

### Amsterdam reviewed sources (2026-12-18)

Eleven independently reviewed exterior photographs expand the catalogue to the Netherlands. The public Commons previews were visually checked, the file metadata was retrieved from the Commons API, and hotel addresses were cross-checked with official property pages. Each selected file had a creator, a supported commercial reuse licence, and no restriction or custom attribution field in the retrieved metadata. Runtime validation is still required; licensed photographs do not guarantee present-day branding, rooms or facilities. CC BY and CC BY-SA require attribution and applicable share-alike compliance for adapted images. No hotel website photographs are copied.

Hotel Jakarta Amsterdam, Javakade 766: [Hotel Jakarta Amsterdam.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Jakarta_Amsterdam.jpg), Ainali, 2023, CC BY-SA 3.0. [Official property page](https://hoteljakarta.com/contact-and-accessibility/).

Anantara Grand Hotel Krasnapolsky Amsterdam, Dam 9: [Hotel Krasnapolsky Amsterdam 2018.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Krasnapolsky_Amsterdam_2018.jpg), Steven Lek, 2018, CC BY-SA 4.0. [Official property page](https://www.anantara.com/en/grand-hotel-krasnapolsky-amsterdam?lang=en).

InterContinental Amstel Amsterdam, Professor Tulpplein 1: [Amstel Hotel 20150911.jpg](https://commons.wikimedia.org/wiki/File:Amstel_Hotel_20150911.jpg), Suicasmo, 2015, CC BY-SA 4.0. [Official property page](https://www.ihg.com/intercontinental/hotels/us/en/amsterdam/amsha/hoteldetail/directions).

Park Plaza Victoria Amsterdam, Damrak 1-5: [Victoria Hotel Amsterdam.jpg](https://commons.wikimedia.org/wiki/File:Victoria_Hotel_Amsterdam.jpg), APK, 2023, CC BY-SA 4.0. [Official property page](https://www.radissonhotels.com/en-us/hotels/park-plaza-victoria-amsterdam).

De L'Europe Amsterdam, Nieuwe Doelenstraat 2-14: [Hôtel de l'Europe.jpg](https://commons.wikimedia.org/wiki/File:H%C3%B4tel_de_l%27Europe.jpg), Thomon, 2018, CC BY-SA 4.0. [Official property page](https://www.deleurope.com/contact/).

ibis Amsterdam Centre, Stationsplein 49: [Hotel Ibis, Amsterdam.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Ibis%2C_Amsterdam.jpg), Dqfn13, 2011, CC BY-SA 3.0. [Official property page](https://all.accor.com/hotel/1556/index.en.shtml).

ibis Amsterdam Centre Stopera, Valkenburgerstraat 68: [Ibis Amsterdam Centre Stopera.jpg](https://commons.wikimedia.org/wiki/File:Ibis_Amsterdam_Centre_Stopera.jpg), Floralinde, 2024, CC BY-SA 3.0. [Official property page](https://all.accor.com/hotel/3044/index.en.shtml).

Hotel Okura Amsterdam, Ferdinand Bolstraat 333: [Hotel Okura Amsterdam - Amstel Canal.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Okura_Amsterdam_-_Amstel_Canal.jpg), Annevangulik, 2016, CC BY-SA 4.0. [Official property page](https://www.okura.nl/contact).

Mövenpick Hotel Amsterdam City Centre, Piet Heinkade 11: [Mövenpick Hotel Amsterdam (Q111410214) - 5.jpg](https://commons.wikimedia.org/wiki/File:M%C3%B6venpick_Hotel_Amsterdam_%28Q111410214%29_-_5.jpg), Hay Kranen, 2022, CC BY 4.0. [Official property page](https://movenpick.accor.com/en/hotels/amsterdam/B4I7.html).

DoubleTree by Hilton Amsterdam - NDSM Wharf, NDSM-Plein 28: [DoubleTree by Hilton Hotel Amsterdam - NDSM Wharf.jpg](https://commons.wikimedia.org/wiki/File:DoubleTree_by_Hilton_Hotel_Amsterdam_-_NDSM_Wharf.jpg), BrokenSegue, 2026, CC BY-SA 4.0. [Official property page](https://www.hilton.com/en/hotels/amsaddi-doubletree-amsterdam-ndsm-wharf/).

NH Collection Amsterdam Barbizon Palace, Prins Hendrikkade 59-72: [Barbizon Palace - Amsterdam (NL32) - 2024-11-28 - 1.jpg](https://commons.wikimedia.org/wiki/File:Barbizon_Palace_-_Amsterdam_%28NL32%29_-_2024-11-28_-_1.jpg), Chabe01, 2024, CC BY-SA 4.0. [Official property page](https://www.nh-hotels.com/en/hotel/nh-collection-amsterdam-barbizon-palace).

The 2018 Krasnapolsky image predates the Anantara branding. The 2011 ibis Centre photograph shows the building extension over the Central Station tracks, whereas the Stopera photo shows its distinct street frontage in 2024. The Hotel Jakarta and Stopera years use the Commons file timestamps because capture dates were not explicitly supplied. Multiple buildings or neighbouring premises can be visible in street and waterside views; each file belongs only to its matched hotel. Dutch postcode formats and separately supplied house numbers are recognized only for the Netherlands, with conflicting explicit numbers rejected. Supplier gallery priority, missing-photo fallback, and credit links remain unchanged. These eleven candidate records do not establish live directory coverage; actual provider matches and rendering need an authenticated staging review.

### Rotterdam reviewed sources (2026-12-18)

Twelve individually reviewed exterior photographs and three official website-only records extend the Dutch catalogue. Public Commons previews were visually checked, the actual Commons file metadata retrieved, and official addresses reviewed. All selected files had a supported commercial reuse licence, creator and no restrictions or custom attribution field in the retrieved metadata. Runtime licence validation remains mandatory. The historic and shared-building images show the actual property at the date photographed, not current signage, rooms, facilities or availability. CC BY and CC BY-SA require attribution and applicable share-alike compliance for adapted images.

Hotel New York, Koninginnenhoofd 1: [Hotel New York (Rotterdam) - 2025.jpg](https://commons.wikimedia.org/wiki/File:Hotel_New_York_%28Rotterdam%29_-_2025.jpg), Thomas Dahlstrøm Nielsen, 2025, CC BY 4.0. [Official property page](https://hotelnewyork.com/contact/).

Hilton Rotterdam, Weena 10: [Rotterdam Hilton 2023 2.jpg](https://commons.wikimedia.org/wiki/File:Rotterdam_Hilton_2023_2.jpg), Someone Not Awful, 2023, CC BY-SA 4.0. [Official property page](https://www.hilton.com/en/hotels/rtmhitw-hilton-rotterdam/).

citizenM Rotterdam, Gelderseplein 50: [Citizen M hotel @ Rotterdam (30582346335).jpg](https://commons.wikimedia.org/wiki/File:Citizen_M_hotel_%40_Rotterdam_%2830582346335%29.jpg), Guilhem Vellut from Annecy, France, 2016, CC BY 2.0. [Official property page](https://www.marriott.com/en-us/hotels/rtmcm-citizenm-rotterdam/overview/).

NH Atlanta Rotterdam, Aert van Nesstraat 4: [Rotterdam (03.08.2025) 13.jpg](https://commons.wikimedia.org/wiki/File:Rotterdam_%2803.08.2025%29_13.jpg), Gargarapalvin, 2025, CC BY-SA 4.0. [Official property page](https://www.nh-hotels.com/en/hotel/nh-atlanta-rotterdam).

Novotel Rotterdam Brainpark, K.P. van der Mandelelaan 150: [Hotel Novotel Rotterdam Brainpark.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Novotel_Rotterdam_Brainpark.jpg), Choinowski, 2014, CC BY-SA 4.0. [Official property page](https://all.accor.com/hotel/1134/index.en.shtml).

nhow Rotterdam, Wilhelminakade 137: [De Rotterdam, September 2019 - 01.jpg](https://commons.wikimedia.org/wiki/File:De_Rotterdam%2C_September_2019_-_01.jpg), Martin Falbisoner, 2019, CC BY-SA 4.0. [Official property page](https://www.nhow-hotels.com/en/nhow-rotterdam/contact).

Rotterdam Marriott Hotel, Weena 686: [Millennium Tower aan het Weena in Rotterdam.jpg](https://commons.wikimedia.org/wiki/File:Millennium_Tower_aan_het_Weena_in_Rotterdam.jpg), Choinowski, 2020, CC BY-SA 4.0. [Official property page](https://www.marriott.com/en-us/hotels/rtmmn-rotterdam-marriott-hotel/overview/).

DoubleTree by Hilton Rotterdam Centre, Leuvehaven 80: [Inntel Hotels Rotterdam Centre @ Rotterdam (30528104926).jpg](https://commons.wikimedia.org/wiki/File:Inntel_Hotels_Rotterdam_Centre_%40_Rotterdam_%2830528104926%29.jpg), Guilhem Vellut from Annecy, France, 2016, CC BY 2.0. [Official property page](https://www.hilton.com/en/hotels/rtmdtdi-doubletree-rotterdam-centre/).

Suite Hotel Pincoffs, Stieltjesstraat 34: [2025 Stieltjesstraat, Rotterdam vanaf Halfrond naar Stieltjesplein met Suite Hotel Pincoffs Rotterdam op de hoek.jpg](https://commons.wikimedia.org/wiki/File:2025_Stieltjesstraat%2C_Rotterdam_vanaf_Halfrond_naar_Stieltjesplein_met_Suite_Hotel_Pincoffs_Rotterdam_op_de_hoek.jpg), Marcel Douwe Dekker, 2025, CC BY-SA 4.0. [Official property page](https://www.hotelpincoffs.nl/en/contact).

Room Mate Bruno, Wilhelminakade 52: [Pakhuismeesteren Wilhelminapier Rotterdam 2020.jpg](https://commons.wikimedia.org/wiki/File:Pakhuismeesteren_Wilhelminapier_Rotterdam_2020.jpg), Joris, 2020, CC BY-SA 4.0. [Official property page](https://room-matehotels.com/gb/hotel-bruno-rotterdam/).

ss Rotterdam, 3e Katendrechtsehoofd 25: [Rotterdam (ship, 1959) as Hotel.jpg](https://commons.wikimedia.org/wiki/File:Rotterdam_%28ship%2C_1959%29_as_Hotel.jpg), Thomas Dahlstrøm Nielsen, 2025, CC BY 4.0. [Official property page](https://ssrotterdam.com/directions-contact/directions/).

Bilderberg Parkhotel Rotterdam, Westersingel 70: [Rotterdam-Parkhotel, Mecanoo 1.jpg](https://commons.wikimedia.org/wiki/File:Rotterdam-Parkhotel%2C_Mecanoo_1.jpg), Peter Christian Riemann, 1995, CC BY-SA 4.0. [Official property page](https://www.bilderberg.nl/en/rotterdam/parkhotel-rotterdam/route-contact/).

The [nhow property information](https://www.nhow-hotels.com/en/nhow-rotterdam/about) locates the hotel in De Rotterdam, and [Marriott](https://www.marriott.com/hotels/hotel-rooms/rtmmn-rotterdam-marriott-hotel/) confirms its rooms are in the Millennium Tower. The Room Mate Bruno building is the former Pakhuismeesteren warehouse, confirmed by its [renovation contractor](https://www.volkerwessels.com/sites/vw_corporate/files/2024-04/Annual%20report%202018.pdf#page=85). These are shared structures; the images are not evidence of exclusive hotel use. The ss Rotterdam is a permanently moored hotel vessel, not a generic cruise image. The 1995 Bilderberg Parkhotel tower photograph is historical and does not establish current branding or facilities. The 2016 Inntel Hotel photograph shows the former hotel building before the DoubleTree rebrand; the [September 2025 reopening report](https://www.dehavenloods.nl/nieuws/algemeen/60608/in-een-klap-heeft-rotterdam-twee-hilton-hotels-in-de-leuvehaven) identifies the separate neighbouring Haven Hotel (former Mainport). No photograph is shared between those hotel records.

Website-only records (photo discovery remains available; neutral placeholder if none qualifies):

[Haven Hotel Rotterdam](https://www.hilton.com/en/hotels/rtmccqq-haven-hotel-rotterdam/), Leuvehaven 77. The former Mainport became Haven Hotel in 2025. The reviewed public-domain façade detail files do not meet the supported runtime licence metadata and full exterior requirements.

[Leonardo Hotel Rotterdam Savoy](https://www.leonardo-hotels.com/rotterdam/leonardo-hotel-rotterdam-savoy), Hoogstraat 81. The old Savoy night photograph has a custom attribution field rejected by the current runtime guard and does not establish current branding.

[Hotel Breitner](https://hotelbreitner.nl/?lang=en), Breitnerstraat 23. The reviewed street scene does not provide a clear hotel frontage.

Grand Hotel Central was omitted because [a recent local report](https://dagblad010.nl/Rotterdam%20%26%20Regio/grand-hotel-central-voorlopig-in-gebruik-als-kledingoutlet) identifies the premises as a former hotel rather than a currently verified accommodation. Dutch postcode and house-number rules remain unchanged. Actual provider matches and live rendering need an authenticated staging review; the candidate counts do not measure live directory coverage.

### The Hague reviewed sources (2026-12-18)

Eight individually reviewed genuine exterior photographs and four verified official website-only records extend the Dutch catalogue. Public Commons previews were visually checked against each named property, addresses and licence metadata reviewed, including source credit and restrictions. Current provider matching, live rendering and coverage remain unverified. Older photographs depict the building at the time photographed, not current signage, rooms, amenities or availability. Runtime licence validation remains mandatory.

NH Den Haag, Prinses Margrietplantsoen 100: [NH Den Haag Entrance.jpg](https://commons.wikimedia.org/wiki/File:NH_Den_Haag_Entrance.jpg), BrokenSegue, 2026, CC BY-SA 4.0. [Official property page](https://www.nh-hotels.com/en/hotel/nh-den-haag/map).

Leonardo Hotel Den Haag Babylon, Bezuidenhoutseweg 53: [Hampshire Hotel - Babylon Den Haag.jpg](https://commons.wikimedia.org/wiki/File:Hampshire_Hotel_-_Babylon_Den_Haag.jpg), DDJJ, 2015, CC BY-SA 4.0. [Official property page](https://www.leonardo-hotels.com/the-hague/leonardo-hotel-den-haag-babylon).

TRIBE Den Haag Centraal, Spui 180: [Mercure Hotel Spui The Hague 2020 2.jpg](https://commons.wikimedia.org/wiki/File:Mercure_Hotel_Spui_The_Hague_2020_2.jpg), Steven Lek, 2020, CC BY-SA 4.0. [Official property page](https://all.accor.com/hotel/1317/index.en.shtml).

Hilton The Hague, Zeestraat 35: [Hilton Den Haag.JPG](https://commons.wikimedia.org/wiki/File:Hilton_Den_Haag.JPG), Pvt pauline, 2010, CC BY-SA 3.0. [Official property page](https://www.hilton.com/en/hotels/amshhhi-hilton-the-hague/).

voco The Hague, Kneuterdijk 8: [Hotel Voco, Den Haag.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Voco%2C_Den_Haag.jpg), Walkuraxx, 2021, CC BY-SA 4.0. [Official property page](https://thehague.vocohotels.com/).

Hotel Indigo The Hague - Palace Noordeinde, Noordeinde 33: [Noordeinde 33 The Hague 2020.jpg](https://commons.wikimedia.org/wiki/File:Noordeinde_33_The_Hague_2020.jpg), Steven Lek, 2020, CC BY-SA 4.0. [Official property page](https://thehague.hotelindigo.com/en/contact-en/).

Grand Hotel Amrâth Kurhaus, Gevers Deynootplein 30: [Kurhaus Hotel in stadsdeel Scheveningen, 's-Gravenhage Augustus 2016 B.jpg](https://commons.wikimedia.org/wiki/File:Kurhaus_Hotel_in_stadsdeel_Scheveningen%2C_%27s-Gravenhage_Augustus_2016_B.jpg), Mr. Documents Uploader, 2016, CC BY-SA 4.0. [Official property page](https://www.amrathkurhaus.com/en/contact).

Hotel Des Indes, Lange Voorhout 54-56: [Hotel des Indes, The Hague.jpg](https://commons.wikimedia.org/wiki/File:Hotel_des_Indes%2C_The_Hague.jpg), Steven Lek, 2017, CC BY-SA 4.0. [Official property page](https://www.hoteldesindesthehague.com/about-us/contact).

TRIBE Den Haag Centraal opened under its new name in March 2026. The [mayor's opening speech](https://janvanzanen.denhaag.nl/opening-tribe-den-haag-centraal/) identifies the former Mercure and explicitly confirms the exterior is substantially unchanged; the 2020 photograph is of that building, not the current branding. The 2015 Babylon image shows the property under its earlier name; the [current Leonardo page](https://www.leonardo-hotels.com/the-hague/leonardo-hotel-den-haag-babylon) confirms the same street address. [Hotel Indigo](https://thehague.hotelindigo.com/en/home/) confirms it occupies the former bank at Noordeinde 33. The Kurhaus hotel is in Scheveningen, a locality accepted only for the explicitly reviewed coastal hotels; central city properties cannot match based only on Scheveningen.

Website-only records (retain the neutral placeholder when no suitable photo is available):

[Bilderberg Europa Hotel](https://www.bilderberg.nl/en/den-haag/europa-hotel-scheveningen/route-contact/), Zwolsestraat 2: the reviewed 2017 photo is a close-up of balcony decoration rather than a whole hotel exterior.

[Leonardo Royal Hotel Den Haag Promenade](https://www.leonardo-hotels.com/the-hague/leonardo-royal-hotel-den-haag-promenade), Van Stolkweg 1: the 2008 Crowne Plaza photo has custom attribution metadata rejected by the current runtime guard.

[ibis Den Haag City Centre](https://all.accor.com/hotel/3701/index.en.shtml), Jan Hendrikstraat 10: no reviewed suitable licensed exterior found.

[Inntel Hotels Den Haag Marina Beach](https://www.inntelhotels.nl/denhaagmarinabeach/en/contact-location/), Strandweg 1: the reviewed 2020 image shows the building under construction.

No substitute street, beach or generic hotel images are used. The existing Dutch postcode parsing and strict house-number matching remain unchanged. Actual provider matches and live rendering need an authenticated staging review.

### Utrecht reviewed sources (2026-12-18)

Nine individually reviewed genuine building exterior photographs and six verified official website-only records extend the Dutch catalogue. Public Commons previews and actual licence metadata were reviewed, including source credit and restrictions. Some are historic photographs or show mixed-use structures, so they establish the real building, not present-day signage, rooms, services or availability. Runtime licence validation remains mandatory. Actual accommodation-provider matches, live card rendering and directory coverage remain unverified.

NH Utrecht, Jaarbeursplein 24: [NH Hotel Utrecht in november 2026.jpg](https://commons.wikimedia.org/wiki/File:NH_Hotel_Utrecht_in_november_2026.jpg), Choinowski, 2026, CC BY-SA 4.0. [Official property page](https://www.nh-hotels.com/en/hotel/nh-utrecht).

Park Plaza Utrecht, Westplein 50: [Park Plaza Hotel Utrecht.jpg](https://commons.wikimedia.org/wiki/File:Park_Plaza_Hotel_Utrecht.jpg), Choinowski, 2015, CC BY-SA 4.0. [Official property page](https://www.parkplazautrecht.com/contact/).

Grand Hotel Karel V, Geertebolwerk 1: [Grand-hotel-karel-V-utrecht-2025.jpg](https://commons.wikimedia.org/wiki/File:Grand-hotel-karel-V-utrecht-2025.jpg), Kaethe17, 2025, CC BY 4.0. [Official property page](https://www.karelv.nl/en/about-us/location).

Hampton by Hilton Utrecht Central Station, Boven Catharijnepoort 4: [Hampton Inn Utrecht.jpg](https://commons.wikimedia.org/wiki/File:Hampton_Inn_Utrecht.jpg), APK, 2023, CC BY-SA 4.0. [Official property page](https://www.hilton.com/en/hotels/amsunhx-hampton-utrecht-central-station/hotel-location/).

Van der Valk Hotel Utrecht, Winthontlaan 4-6: [VanDerValkUtrecht.jpg](https://commons.wikimedia.org/wiki/File:VanDerValkUtrecht.jpg), Choinowski, 2019, CC BY-SA 4.0. [Official property page](https://www.vandervalkhotelutrecht.com/).

Bunk Hotel Utrecht, Catharijnekade 9: [Bunk Hotel Utrecht.jpg](https://commons.wikimedia.org/wiki/File:Bunk_Hotel_Utrecht.jpg), APK, 2023, CC BY-SA 4.0. [Official property page](https://wearebunk.com/contact/).

NH Centre Utrecht, Janskerkhof 10: [HotelDesPaysBas.Utrecht.jpg](https://commons.wikimedia.org/wiki/File:HotelDesPaysBas.Utrecht.jpg), China Crisis, 2009, CC BY-SA 3.0. [Official property page](https://www.nh-hotels.com/en/hotel/nh-centre-utrecht).

Anne&Max Boutique Hotel, Domstraat 4: [Domstraat 4.JPG](https://commons.wikimedia.org/wiki/File:Domstraat_4.JPG), CumulusNL, 2011, CC BY-SA 3.0. [Official property page](https://www.annemax.nl/en/annemax-boutique-hotel/).

Mother Goose Hotel, Ganzenmarkt 26: [Ubica Utrecht 2015.JPG](https://commons.wikimedia.org/wiki/File:Ubica_Utrecht_2015.JPG), Michielderoo, 2015, CC BY-SA 4.0. [Official property page](https://www.mothergoosehotel.com/en/contact).

The 2026 NH Utrecht image shows the actual tower; the 2015 Park Plaza exterior includes street works in the foreground. The Hampton photograph shows the Poortgebouw mixed-use building at Hoog Catharijne, which [Hilton](https://www.hilton.com/en/hotels/amsunhx-hampton-utrecht-central-station/hotel-location/) confirms as its location; it does not imply the hotel occupies the entire structure. Bunk is in the former Westerkerk and the reviewed photograph shows the church conversion, not a generic church photograph. NH Centre Utrecht occupies the [Janskerkhof 10 hotel building](https://commons.wikimedia.org/wiki/Category:Janskerkhof_10,_Utrecht); the 2009 exterior shows its historical façade. The 2011 Anne&Max image shows the [Domstraat 4 registered historic house](https://commons.wikimedia.org/wiki/Category:Domstraat_4,_Utrecht), not current hotel branding; the official hotel page confirms that address and its 2024 opening. The former Hotel Simple and Hotel Dom names appear at the same address in the [booking history](https://www.hotel.com.au/utrecht/anneandmax-boutique-hotel.htm). [Mother Goose](https://www.mothergoosehotel.com/en/about-us) confirms taking over the Ubica buildings in 2014; the 2015 photograph shows both buildings (including number 26, the verified official address) but not the alley entrance.

Website-only records (retain the neutral placeholder if no qualifying photo is available):

[Inntel Hotels Utrecht Centre](https://www.inntelhotels.nl/utrechtcentre/contact-locatie/), Smakkelaarshoek 24. No suitable verified licensed exterior found in this review.

[ibis Utrecht](https://www.accor-ena-groups.com/en/hotel/ibis-utrecht/), Bizetlaan 1. The reviewed Commons files mainly depict mural artwork rather than the hotel frontage.

[Eye Hotel](https://www.eyehotel.nl/en/contact), Wijde Begijnestraat 1-3. No suitable verified licensed exterior found in this review.

[Court Hotel](https://www.courthotel.nl/en/contact), Korte Nieuwstraat 14. No suitable verified licensed exterior found in this review.

[The Nox Hotel](https://www.thenoxhotel.com/en/contact), Keistraat 8. No suitable verified licensed exterior found in this review.

[Hotel Beijers](https://www.hotelbeijers.com/contact/), Achter Sint Pieter 140. No suitable verified licensed exterior found in this review.

No substitute street, mural or generic hotel images are used. The existing Dutch postcode parsing and house-number guards remain unchanged, and NH Utrecht and NH Centre Utrecht must not be confused. Authenticated staging visual verification remains outstanding.

### Rome reviewed sources (2026-12-18)

Seven reviewed actual hotel building photographs and eleven official website-only records establish the initial Rome catalogue. Source previews, current property addresses, photographer metadata and supported reuse licences were reviewed. Italy protects architectural works and lacks a general commercial freedom-of-panorama exception; public cultural-heritage reproductions may also be subject to separate conditions (see [Italian copyright law, Article 25](https://www.wipo.int/wipolex/en/legislation/details/21564), [Cultural Heritage Code, Article 108](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.articolo.numero=108&atto.codiceRedazionale=004G0066&atto.dataPubblicazioneGazzetta=2004-02-24), and [Commons Italy guidance](https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Italy)). The selected photographs show longstanding, currently operating hotel buildings with documented historical architecture, rather than modern architectural works or publicly administered monuments. No separate commercial permission was obtained and this review is not a legal clearance opinion. If a rights concern arises, withdraw the file and request written clearance. The historical images do not establish current signage, rooms or facilities. Runtime licence validation remains mandatory.

For Italy only, automatic unreviewed Commons hotel exterior discovery is disabled: a photographer licence alone does not establish architectural or cultural-property rights. Exact curated file credits, approved hotel media, and supplier exteriors remain supported. Other countries retain existing discovery. Italian matches require the verified house number, including comma-separated and slash-suffix formats, plus city and exact name; the capital's province code RM is accepted only with the city name. No province-wide city matches.

InterContinental Rome Ambasciatori Palace, Via Vittorio Veneto 62: [Exterior - InterContinental Rome Ambasciatori Palace.jpg](https://commons.wikimedia.org/wiki/File:Exterior_-_InterContinental_Rome_Ambasciatori_Palace.jpg), Intercontinentalrome, 2025, CC BY 4.0. [Official property page](https://www.ihg.com/intercontinental/hotels/us/en/rome/romra/hoteldetail/directions).

Rome Marriott Grand Hotel Flora, Via Vittorio Veneto 191: [Roma - Grand Hotel Flora (41068414830).jpg](https://commons.wikimedia.org/wiki/File:Roma_-_Grand_Hotel_Flora_%2841068414830%29.jpg), Fred Romero from Paris, France, 2018, CC BY 2.0. [Official property page](https://www.marriott.com/en-us/hotels/romdt-rome-marriott-grand-hotel-flora/overview/).

Hotel de la Ville, Via Sistina 69: [Hotel De La Ville.jpg](https://commons.wikimedia.org/wiki/File:Hotel_De_La_Ville.jpg), PatriaDeTodos, 2022, CC BY-SA 4.0. [Official property page](https://www.roccofortehotels.com/hotels-and-resorts/hotel-de-la-ville/).

The Westin Excelsior, Rome, Via Vittorio Veneto 125: [Hotel Excelsior in Rome.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Excelsior_in_Rome.jpg), Krzysztof Golik, 2018, CC BY-SA 4.0. [Official property page](https://www.marriott.com/en-us/hotels/romwi-the-westin-excelsior-rome/overview/).

Hotel d'Inghilterra, Via Bocca di Leone 14: [Rom, Häuser in der Straße Via Bocca di Leone.JPG](https://commons.wikimedia.org/wiki/File:Rom%2C_H%C3%A4user_in_der_Stra%C3%9Fe_Via_Bocca_di_Leone.JPG), Dguendel, 2015, CC BY 3.0. [Official property page](https://collezione.starhotels.com/en/our-hotels/hotel-d-inghilterra-rome/).

Hotel Lunetta, Piazza del Paradiso 68: [Albergo Lunetta - Piazza del Paradiso - Rome, Italy - DSC09746.jpg](https://commons.wikimedia.org/wiki/File:Albergo_Lunetta_-_Piazza_del_Paradiso_-_Rome%2C_Italy_-_DSC09746.jpg), Daderot, 2019, CC0. [Official property page](https://www.hotellunetta.com/location.php).

Orient Express La Minerva, Piazza della Minerva 69: [Minerva hotel in Rome.jpg](https://commons.wikimedia.org/wiki/File:Minerva_hotel_in_Rome.jpg), Zorro2212, 2011, CC BY-SA 3.0. [Official property page](https://www.orient-express.com/en/hotel/europe/italy/rome/la-minerva/orient-express-la-minerva).

Architectural source review: [InterContinental history](https://rome.intercontinental.com/intercontinental-rome-history/) names Carlo Busiri Vici, whose [Italian archive biography](https://siusa-archivi.cultura.gov.it/cgi-bin/siusa/pagina.pl?Chiave=28871&RicLin=en&RicSez=prodpersone&RicTipoScheda=pp&RicVM=indice&TipoPag=prodpersona) records his death in 1925; the Commons contributor self-identifies as Intercontinentalrome but the account's corporate authority has not been independently established. The [Flora history](https://www.historichotelsthenandnow.com/grandflorarome.html) identifies the original 1907 hotel and Andrea Busiri Vici (1818–1911, [archive](https://siusa-archivi.cultura.gov.it/cgi-bin/pagina.pl?Chiave=27505&TipoPag=prodpersona)). The [Italian cultural catalogue](https://catalogo.cultura.gov.it/detail/HistoricOrArtisticProperty/0500668620) identifies Emil Vogt as architect of the Westin Excelsior, with [Getty research](https://www.getty.edu/vow/ULANFullDisplay?find=500119324&nation=&page=1&role=&subjectid=500258841) recording his 1936 death. Hotel de la Ville's official site describes an eighteenth-century palazzo; Hotel d'Inghilterra's official site identifies its sixteenth-century residence. [Hotel Lunetta](https://www.hotellunetta.com/history.php) documents the historical facade and sign; this image depicts its exterior, not the archaeological remains underneath. Orient Express La Minerva occupies the seventeenth-century building at the former Grand Hotel de la Minerve address; the 2011 photograph is of that historic facade and predates the 2025 reopening.

Website-only records (retain the neutral placeholder if supplier or independently authorized media is unavailable):

[Hotel de Russie](https://www.roccofortehotels.com/hotels-and-resorts/hotel-de-russie/), Via del Babuino 9. The available reviewed exterior files have a public-domain label without a supported runtime licence URL; they have not been added.

[Hassler Roma](https://www.hotelhasslerroma.com/faq/), Piazza della Trinità dei Monti 6. The current building was substantially rebuilt in the 1940s and the review did not establish the architectural rights term.

[Sina Bernini Bristol](https://www.marriott.com/en-us/hotels/romab-sina-bernini-bristol-autograph-collection/overview/), Piazza Barberini 23. The reviewed night image uses an unsupported public-domain metadata label and the other shots foreground a public fountain rather than the hotel.

[Boutique Hotel Campo de' Fiori](https://www.hotelcampodefiori.com/en/location/), Via del Biscione 6. The CC0 photograph depicts the correct hotel, but the exterior architecture's age and rights were not established sufficiently for this conservative Italian review.

[Baglioni Hotel Regina](https://rome.baglionihotels.com/contact-us), Via Vittorio Veneto 72. The reviewed facade photographs carry CC licences; the architect's copyright term could not be established conclusively.

[Hotel Argentina](https://www.hotelargentinaroma.com/en/location/), Via Cavour 47. The reviewed public image is an interior stairwell.

[Hotel Viminale](https://www.hotelviminalerome.com/), Via Cesare Balbo 31. The current property is verified, but the architectural rights term of its historic exterior was not established.

[Hotel Prati](https://www.hotelprati.com/dove-siamo/?flag=EN), Via Crescenzio 89. The photographed building matches the property, but architectural rights were not established.

[The St. Regis Rome](https://www.marriott.com/en-us/hotels/romxr-the-st-regis-rome/overview/), Via Vittorio Emanuele Orlando 3. A reviewed exterior has a custom attribution field rejected by the existing runtime guard.

[Hotel Imperiale](https://www.hotelimperialeroma.it/en), Via Vittorio Veneto 24. The 2015 photo is obscured at the entrance and predates the 2025 restoration; current exterior rights remain unverified.

[FH55 Grand Hotel Palatino](https://www.fhhotelgroup.it/en/grand-hotel-palatino-roma/contact-us), Via Cavour 213/m. The reviewed image is a street/entrance detail and the architectural term has not been established.

Palazzo Montemartini was omitted pending confirmation of the official house number and the rights status of the former municipal transport headquarters. Hotel Majestic was omitted because an [October 2026 report](https://www.italiaatavola.net/check-in/2026/10/18/roma-nuovi-hotel-di-lusso-via-veneto-cambia-volto/121909/) indicates conversion to Baccarat Hotel. Actual provider matches, image display, and coverage require authenticated staging review.

### Milan reviewed sources (2026-12-18)

This catalogue uses the same conservative Italian review as Rome: the property name and the exact street and explicit house number must match Milan/Milano in Italy. The catalogue does not enable unreviewed Commons discovery in Italy. It adds one genuine hotel-front photograph and 16 official website fallbacks, not a coverage claim about live supplier inventory. Supplier exterior photos and independently authorized media retain their existing priority.

[Park Hyatt Milan](https://www.hyatt.com/park-hyatt/en-US/milph-park-hyatt-milan/hotel-info), Via Tommaso Grossi 1: [Park Hyatt Milan.JPG](https://commons.wikimedia.org/wiki/File:Park_Hyatt_Milan.JPG), Ueutyi, 2015, CC BY-SA 4.0. This is a genuine ground-floor frontage and entrance photograph, not a full-building view or a room photo. Hyatt's [property history](https://www.hyatt.com/content/dam/hotel/propertysites/assets/park/milph/documents/en_us/news/COMPENDIUM.pdf) dates the original building to 1870; the [MICHELIN Guide](https://guide.michelin.com/en/hotels-stays/milan/park-hyatt-milano-6755) describes the preserved nineteenth-century outer shell and redesigned interior. The review concerns the historical exterior, not the contemporary interior. The photograph's date means it may not reflect subsequent cosmetic changes. No separate commercial permission or legal clearance was obtained.

Website-only records: the neutral placeholder and official website route remain available when neither supplier nor independently authorized media is available.

- [Grand Hotel et de Milan](https://www.grandhoteletdemilan.it/en/f/location-and-contacts.html), Via Manzoni 29. Commons photographs match the hotel, but the [regional architectural record](https://www.lombardiabeniculturali.it/architetture/schede/LMD80-00738/) and [historic photograph record](https://www.lombardiabeniculturali.it/fotografie/schede/IMM-3a230-0000134/) identify postwar reconstruction by Giovanni Muzio; the rights to the current facade were not established.
- [Excelsior Hotel Gallia](https://www.marriott.com/en-us/hotels/millc-excelsior-hotel-gallia-a-luxury-collection-hotel-milan/overview/), Piazza Duca d'Aosta 9. The [regional architectural record](https://www.lombardiabeniculturali.it/architetture/schede/LMD80-00384/) names the original designers, and the hotel's current description identifies a modern addition. The architectural rights term was not established.
- [Hotel Principe di Savoia](https://www.dorchestercollection.com/it/milan/hotel-principe-di-savoia), Piazza della Repubblica 17. Its [1920s building and later additions](https://www.lombardiabeniculturali.it/architetture/schede/LMD80-00795/) require a separate architectural review; some available photos show interior doors. The [hotel's gift site](https://gifts.dorchestercollection.com/hotel-principe-di-savoia-it) also announces temporary closure for works from January 2027, so consult the hotel for current availability.
- [Palazzo Cordusio Gran Meliá](https://www.melia.com/en/hotels/italy/milan/palazzo-cordusio-gran-melia), Piazza Cordusio 2. Reviewed 2025 and 2026 images show the actual historic palace, but the [architectural catalogue](https://www.lombardiabeniculturali.it/architetture/schede/LMD80-00257/) identifies a second project author whose rights term was not established; the [renovation contractor](https://www.ceas.it/en/project/palazzo-cordusio-gran-melia-2/) also documents later work.
- [Palazzo Touring Club Milan, A Radisson Collection Hotel](https://www.radissonhotels.com/en-us/hotels/radisson-collection-milan-palazzo-touring-club), Corso Italia 10. The [1915 private palace](https://www.lombardiabeniculturali.it/architetture/schede/LMD80-00216/) was extensively renovated before the [2021 opening](https://www.radissonhotels.com/en-us/corporate/media/press-releases/radisson-collection-touring-club-milan-hotel-opening). The historical architect's rights term and a current suitable licensed image were not established.
- [Casa Baglioni Milan](https://milan.baglionihotels.com/it/camere), Via dei Giardini 21 ([operator corporate address](https://www.baglionihotels.com/corporate-information)). No suitable independently reusable hotel-front image was established.
- [Hotel Amico](https://www.hotelamicomilano.eu/), Via Varesina 214. A recent Commons photo shows the correct exterior but the building's architectural rights were not established.
- [Hotel Auriga](https://www.auriga-milano.com/), Via Giovanni Battista Pirelli 7 ([official booking directions](https://aurigahotelmilan.reserve-online.net/directions)). Commons shows the correct building, but its architectural rights were not established.
- [Hotel Berna](https://uvethotels.com/hotelberna/en/contacts/), Via Napo Torriani 18.
- [Hotel Regina](https://www.hotelregina.it/en/where-we-are/), Via Cesare Correnti 13.
- [Hotel Manzoni](https://hotelmanzoni.com/contatti/), Via Santo Spirito 20.
- [Sina De La Ville](https://www.sinahotels.com/en/h/sina-de-la-ville-milan/location.html), Via Hoepli 6.
- [Hotel Spadari al Duomo](https://www.spadarihotel.com/en/contact-us/), Via Spadari 11.
- [Rosa Grand Milano](https://collezione.starhotels.com/en/our-hotels/rosa-grand-milan/contacts.html), Piazza Fontana 3.
- [Tivoli President Milano](https://www.tivolihotels.com/en/tivoli-president-milano-hotel), Largo Augusto 10. Use the current official hotel for the former NH Collection Milano President at this exact address, following the [operator's 2026 rebrand announcement](https://media.minorhotels.com/en-CEU/265918-minor-hotels-introduces-tivoli-president-milano-expanding-its-luxury-presence-in-italy/). Do not reuse the old photographs.
- [The Westin Palace, Milan](https://www.marriott.com/en-us/hotels/milwi-the-westin-palace-milan/overview/?EM=DNM_WESTINPALACEMILAN.COM), Piazza della Repubblica 20. The architectural rights term was not established.

The remaining website-only entries have official identity/street-number verification but no suitable independently cleared exterior photograph. The former Sheraton Diana Majestic was omitted after the hotel's closure; historic photos of Hotel Florida (now a hostel), Hotel Monopole and Hotel Poerio were not used because the current hotel identity was not established. No hotel photography requests have been sent. Authenticated staging access remains necessary to confirm actual provider matches, rendered cards, and coverage.

### Florence reviewed sources (2026-12-18)

This catalogue uses the established Italy-specific conservative review: exact name, country, city, street and explicit property number. Eleven genuine hotel exteriors (including two entrance views) and nine official hotel websites without images are added. Florence red commercial numbering is distinct from black civic numbering, so suffixes are preserved and only documented alternative spellings are accepted. Supplier imagery and independently authorized media maintain priority; unreviewed Commons discovery stays disabled for Italy. No separate commercial permission or legal clearance was obtained; the review selects documented historic private hotel frontages and compatible photo metadata, not public monuments or photos of modern architectural works.

Reviewed photo records:

- [Porta Rossa Hotel Firenze, Colbert Collection](https://www.nh-collection.com/en/hotel/porta-rossa-hotel-firenze-colbert-collection), Via Porta Rossa 19: [Palazzo Bartolini Torrigiani, esterno 02.jpg](https://commons.wikimedia.org/wiki/File:Palazzo_Bartolini_Torrigiani%2C_esterno_02.jpg), Sailko, 2021, CC BY 3.0. The [city historical business record](https://attivitastoriche.destinationflorence.com/en/attivita_storiche/nh-porta-rossa/) and the [civil architecture inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=713) identify the early-sixteenth-century frontage; the [restoration contractor](https://www.internationalopera.it/en/project/nh-hotel-porta-rossa) describes conservation rather than replacement of the historic fabric. The photograph predates the [2026 Colbert Collection rebrand](https://media.minorhotels.com/en-GLO/265757-minor-hotels-opens-the-first-colbert-collection-hotel-with-porta-rossa-in-florence/) but shows the same property.
- [Helvetia & Bristol Firenze](https://collezione.starhotels.com/en/our-hotels/helvetia-and-bristol-florence/hotel.html), Via dei Pescioni 2: [Via degli Strozzi angolo via dei pescioni 2, palazzo dell'hotel helvetia & bristol, 01.jpg](https://commons.wikimedia.org/wiki/File:Via_degli_Strozzi_angolo_via_dei_pescioni_2%2C_palazzo_dell%27hotel_helvetia_%26_bristol%2C_01.jpg), Sailko, 2021, CC BY 3.0. The [civil architecture inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=1136) dates the photographed facade to approximately 1890–94; the more recent work involved interior redesign and facade restoration/repainting. The photograph depicts the existing historic exterior.
- [Hotel Roma](https://www.hotelromaflorence.com/en/florence-hotel-4-stars-firenze-italy/4-star-hotel-historic-center-florence), Piazza Santa Maria Novella 8: [Firenze Hotel Roma Esterno.jpg](https://commons.wikimedia.org/wiki/File:Firenze_Hotel_Roma_Esterno.jpg), Zairon, 2023, CC BY 4.0. The [civil architecture inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=683) identifies Ugo Giusti as the designer of the early-twentieth-century exterior, and the [Italian cultural catalogue](https://catalogo.cultura.gov.it/detail/HistoricOrArtisticProperty/0900306589) records his death in 1928. The photo is of the building, not the Chini interior artworks.
- [Hotel Savoy](https://www.roccofortehotels.com/hotels-and-resorts/hotel-savoy/), Piazza della Repubblica 7: [Piazza della repubblica 7, palazzo savoia 01.jpg](https://commons.wikimedia.org/wiki/File:Piazza_della_repubblica_7%2C_palazzo_savoia_01.jpg), Sailko, 2021, CC BY 3.0. The [civil architecture inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=1251) describes the 1898 facade and its sculptures; [Getty](https://www.getty.edu/vow/ULANFullDisplay?find=&nation=&role=&subjectid=500009156) records architect Vincenzo Micheli’s death in 1905 and [Treccani](https://www.treccani.it/enciclopedia/vincenzo-rosignoli/) records sculptor Vincenzo Rosignoli’s death in 1920. The image is of the original exterior rather than later interior design.
- [Rivoli Boutique Hotel](https://hotelrivoli.it/en/contacts/), Via della Scala 33: [Via della Scala 33, hotel rivoli, esterno 01.jpg](https://commons.wikimedia.org/wiki/File:Via_della_Scala_33%2C_hotel_rivoli%2C_esterno_01.jpg), Francesco Bini, 2021, CC BY-SA 4.0. The [hotel’s building history](https://hotelrivoli.it/en/florence-boutique-hotel-in-the-historic-center/) describes the preserved medieval building and sixteenth-century alterations. The photograph shows the front facade at the verified number, not the cloister.
- [Hotel Palazzo Guadagni](https://www.palazzoguadagni.com/en/hotel-palazzo-guadagni-contact-en/), Piazza Santo Spirito 9: [Piazza di Santo Spirito 9-10, casa e palazzo guadagni 01.jpg](https://commons.wikimedia.org/wiki/File:Piazza_di_Santo_Spirito_9-10%2C_casa_e_palazzo_guadagni_01.jpg), Francesco Bini, 2021, CC BY-SA 4.0. The [hotel](https://www.palazzoguadagni.com/en/home-en/) documents its sixteenth-century private palazzo and characteristic loggia. The [civil architecture inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=501) confirms the Renaissance exterior and later historical alterations. The photograph shows the connected historic building at numbers 9–10; only number 9 is verified as the current hotel entrance and matched by the catalogue.
- [Hotel Palazzo dal Borgo](https://www.hotelpalazzodalborgo.it/en/philosophy-palazzo-dal-borgo-florence/), Via della Scala 6: [Via della scala 6, palazzo dal borgo, 01.jpg](https://commons.wikimedia.org/wiki/File:Via_della_scala_6%2C_palazzo_dal_borgo%2C_01.jpg), Francesco Bini, 2021, CC BY-SA 4.0. The [hotel history](https://www.hotelpalazzodalborgo.it/en/philosophy-palazzo-dal-borgo-florence/) describes the fifteenth-century residence and its preserved historic entrance with the Medici bust. This is a genuine entrance detail, not a full-building photograph.
- [Hotel Berchielli](https://www.berchielli.it/en/hotel-lungarno-acciaiuoli), Lungarno degli Acciaiuoli 14: [Lungarno acciaiuoli 14, albergo berchielli 01.JPG](https://commons.wikimedia.org/wiki/File:Lungarno_acciaiuoli_14%2C_albergo_berchielli_01.JPG), Sailko, 2013, CC BY-SA 3.0. The [hotel’s official history](https://www.berchielli.it/en/hotel-florence-lungarno/history) confirms it occupies the historic building since 1890 and that the building survived wartime destruction. This photograph shows the genuine street entrance and sign rather than the whole building.
- [Hotel Santa Maria Novella](https://www.hotelsantamarianovella.it/en/hotel-florence/hotel-florence), Piazza Santa Maria Novella 1: [Piazza Santa Maria Novella 1-2-3-4-5, palazzo dell'albergo Santa Maria Novella, 02.jpg](https://commons.wikimedia.org/wiki/File:Piazza_Santa_Maria_Novella_1-2-3-4-5%2C_palazzo_dell%27albergo_Santa_Maria_Novella%2C_02.jpg), Francesco Bini, 2021, CC BY-SA 4.0. The [civil architecture inventory](https://www.palazzospinelli.org/architetture/stampa.asp?ID=1257) identifies the historic connected houses and nineteenth-century facade unification; recent restoration is documented, with notable work in shared interior spaces. The photograph shows the main historic building frontage.
- [Hotel Balestri](https://www.hotel-balestri.it/en), Piazza Mentana 7: [Firenze, piazza mentana, albergo balestri.jpg](https://commons.wikimedia.org/wiki/File:Firenze%2C_piazza_mentana%2C_albergo_balestri.jpg), Sailko, 2021, CC BY 3.0. The [historical business record](https://attivitastoriche.destinationflorence.com/en/attivita_storiche/hotel-balestri/) traces the former houses and nineteenth-century hotel; the [architectural inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=1404) records later refurbishment. The pre-refurbishment and 2021 Commons views were visually compared and show the same exterior window layout and historic building form. The older comparative images are not used in the app.
- [Grand Hotel Baglioni](https://www.hotelbaglioni.it/en/location-e-contacts.html), Piazza dell'Unità Italiana 6: [Grand Hotel Baglioni 775.JPG](https://commons.wikimedia.org/wiki/File:Grand_Hotel_Baglioni_775.JPG), Freepenguin, uploaded 2010, CC BY-SA 3.0. The [hotel’s history](https://www.hotelbaglioni.it/en/history.html) dates the original palace to 1861, and the [architectural inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=2945) dates the facade to the 1860s and describes the 1903 conversion as mainly interior spatial work. The reviewed night photograph shows the main facade and signage; it was uploaded in 2010 (capture date not recorded).

Website-only records (retain the neutral placeholder if supplier or independently authorized media is unavailable):

- [The Excelsior, a Luxury Collection Hotel, Florence](https://www.marriott.com/en-us/hotels/flrhe-the-excelsior-a-luxury-collection-hotel-florence/overview/), Piazza Ognissanti 3. Current branding verified at the same address; [architectural inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=807) records later major building alterations and the current roof terrace. The exterior rights of later work are unresolved.
- [Hotel degli Orafi](https://hotelorafi.it/contacts/), Lungarno degli Archibusieri 4. The [civil architecture inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=1459) documents major later repair and refurbishment, so the current exterior rights have not been established.
- [Grand Hotel Minerva](https://grandhotelminerva.com/art-at-grand-hotel-minerva/), Piazza Santa Maria Novella 16. The [hotel history](https://grandhotelminerva.com/art-at-grand-hotel-minerva/) identifies Carlo Scarpa and Edoardo Detti’s 1958 redesign. Do not use the unapproved exterior photograph.
- [Plaza Hotel Lucchesi](https://www.hotelplazalucchesi.it/en/), Lungarno della Zecca Vecchia 38. The available frontage photographs carry custom attribution metadata that the existing runtime guard rejects; the facade also includes later historical extensions of uncertain rights.
- [River Hotel & Spa](https://www.hotelriver.com/), Lungarno della Zecca Vecchia 18. The reviewed hotel frontage photographs have custom attribution metadata rejected by the existing runtime guard.
- [Hotel L'Orologio](https://www.hotelorologioflorence.com/), Piazza Santa Maria Novella 24. The [architecture inventory](https://www.palazzospinelli.org/architetture/stampa.asp?ID=1268) identifies a recent renovation with modern facade lanterns, and the reviewed picture’s address differs from the hotel’s current official entrance. No photograph is added.
- [Brunelleschi Hotel](https://www.hotelbrunelleschi.it/contacts/), Piazza Santa Elisabetta 3. The [hotel’s history](https://www.hotelbrunelleschi.it/history/) describes substantial 1980s restoration of the historic tower and adjoining fabric; architectural/cultural-property rights remain unresolved.
- [Hotel Croce di Malta](https://www.crocedimaltaflorence.com/location.php), Via della Scala 7. The hotel describes historic and contemporary architecture, and the [inventory](https://www.palazzospinelli.org/architetture/scheda.asp?ID=1373) identifies a religious complex incorporated into the building. A suitable fully reviewed current hotel frontage was not established.
- [B&B HOTEL Firenze Laurus al Duomo](https://www.hotel-bb.com/en/hotel/firenze-laurus-al-duomo), Via de' Cerretani 54/r. The operator verifies the red commercial number 54/R, also documented as 54r by [FeelFlorence](https://www.feelflorence.it/en/organize-your-trip/where-sleep/laurus-al-duomo). Unmarked civic number 54 is not treated as equivalent; suitable licensed facade rights are unresolved.

The exact-address catalogue is not a count of the live provider results. Confirm actual hotel matches, image rendering and coverage on authenticated staging before publishing a coverage percentage. No hotel permissions have been requested.

### Venice reviewed sources (2026-12-18)

Nineteen exact hotel and official website records, four genuine photographs (including partial canal-side views), and fifteen website-only fallbacks. Venice district and civic number matching is deliberately strict; suffixes and combined numbers are not assumed to be interchangeable. Historic exteriors were independently checked against property sources and actual Commons thumbnails and metadata. No separate commercial reproduction permission was obtained. Italy does not offer general commercial freedom of panorama; protected cultural property can have additional restrictions. A [palace owner interview](https://www.giberto.it/blogs/stories/living-the-venetian-dream-count-giberto-arrivabene-valenti-gonzaga-alain-elkann-interviews) raises heritage concerns for Grand Canal palaces, so those remain website-only pending review. This is a conservative screening, not legal clearance. See [Italy Commons guidance](https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Italy) and [the cultural property reproduction analysis](https://aedon.mulino.it/archivio/2023/2/kurcani.htm).

Reviewed photo records:

- [Palazzo Marcello Hotel Al Sole](https://www.alsolehotels.com/en/contacts), Santa Croce 134/136: [Palazzo Marcello (Venice).jpg](https://commons.wikimedia.org/wiki/File:Palazzo_Marcello_%28Venice%29.jpg), Didier Descouens, CC BY-SA 4.0, 2010. The [hotel's room information](https://www.alsolehotels.com/en/rooms) dates the historic building to the 15th century. Canal-facing exterior.
- [Ca' Maria Adele](https://www.camariaadele.it/contacts/), Dorsoduro 111: [Hotel Ca Maria Adele.JPG](https://commons.wikimedia.org/wiki/File:Hotel_Ca_Maria_Adele.JPG), Abxbay, CC BY-SA 3.0, 2013. [Veneto Secrets](https://venetosecrets.com/en/best-design/ca-maria-adele/) identifies the 16th-century private residence and the 2004 hotel opening. The image shows the historic facade, not the nearby church.
- [Hotel Colombina](https://hotelcolombina.com/en/contatti/), Castello 4416: [Hotel colombina ponte del remedio.JPG](https://commons.wikimedia.org/wiki/File:Hotel_colombina_ponte_del_remedio.JPG), Abxbay, CC BY-SA 3.0, 2013. The operator dates the accommodation palace to the 16th or 18th century on different pages; both identify it as a historic residence. Partial canal-side facade, with visible hotel signage.
- [Baglioni Hotel Luna](https://venice.baglionihotels.com/contact-us), San Marco 1243: [Hotel Luna Baglioni.JPG](https://commons.wikimedia.org/wiki/File:Hotel_Luna_Baglioni.JPG), Abxbay, CC BY-SA 3.0, 2011. [Historical account](https://www.dfs.com/en/venice/baglioni-hotel-luna-venice) documents the old inn and subsequent historic decoration. Partial canal-facing facade in 2011; seasonal decorations and older branding may differ.

Website-only records (retain the neutral placeholder if supplier or independently authorized media is unavailable):

- [The Gritti Palace, a Luxury Collection Hotel, Venice](https://www.marriott.com/en-us/hotels/vcegl-the-gritti-palace-a-luxury-collection-hotel-venice/overview/), Campo Santa Maria del Giglio 2467. Grand Canal palace; heritage reproduction clearance not established.
- [Ca' Sagredo Hotel](https://www.casagredohotel.com/location-contacts/), Campo Santa Sofia 4198/99. The [hotel's own brochure](https://www.casagredohotel.com/wp-content/uploads/sites/184/2022/10/BROCHURE-WEDDING.pdf) identifies a national monument; do not use the available CC photograph without heritage review.
- [Aman Venice](https://www.aman.com/hotels/aman-venice), Calle Tiepolo 1364. The [palace owner](https://www.giberto.it/blogs/stories/living-the-venetian-dream-count-giberto-arrivabene-valenti-gonzaga-alain-elkann-interviews) identifies the building as a national monument.
- [Palazzo Barocci](https://www.palazzobarocci.com/en/), Corte de l’Albero 3878/a. Grand Canal palace; heritage reproduction clearance not established.
- [CHC Continental, BW Premier Collection](https://www.hotelcontinentalvenice.com/en/contacts-hotel-location-venice/), Lista di Spagna 166. Grand Canal historic palace; heritage and facade history not fully established.
- [Four Seasons Hotel Danieli, Venice](https://www.fourseasons.com/venice/), Riva degli Schiavoni 4196. Reopened in 2026 after extensive work; available older photos include neighbouring building sections with newer architecture.
- [Londra Palace Venezia](https://www.londrapalace.com/en/location.html), Riva degli Schiavoni 4171. Historic hotel with significant 20th-century alterations to the exterior; architectural clearance not established.
- [Hotel Monaco & Grand Canal](https://www.hotelmonaco.it/en/contacts-hotel-monaco-venice/), San Marco 1332. Grand Canal palace with modern renovation and complex image attribution; no cleared image.
- [Hotel Principe](https://www.hotelprincipevenice.it/), Lista di Spagna 146. The age and rights of all visible facade sections remain uncertain.
- [Hotel Rialto](https://www.rialtohotel.com/), San Marco 5149. Exact facade age not established.
- [Hotel Cavalletto & Doge Orseolo](https://www.hotelcavallettovenice.com/location/), Sotoportego del Cavalletto 1107. The available photo has unsupported public-domain metadata; exact facade age remains uncertain.
- [Al Ponte Antico](https://www.alponteantico.com/map/), Cannaregio 5768. No suitable verified exterior file.
- [Liassidi Palace Hotel](https://www.liassidipalacehotel.com/en/), Castello 3405. Reviewed canal image prominently shows a different palace in the foreground.
- [Hotel Palazzo Priuli](https://www.hotelpriuli.com/eng/hotel/), Castello 4979/b. No suitable verified exterior file; do not confuse with Palazzo Priuli Ruzzini.
- [Ruzzini Palace Hotel](https://www.ruzzinipalace.com/contacts), Castello 5866. [Heritage authority](https://veneto.cultura.gov.it/province/venezia/palazzo-ruzzini-priuli) identifies protected publicly visitable property; reproduction permission not established.

The exact-address catalogue is not a count of the live provider results. Confirm actual hotel matches, image rendering and coverage on authenticated staging before publishing a coverage percentage. No synthetic or borrowed hotel imagery was introduced.

### Naples reviewed sources (2026-12-18)

Nineteen exact hotel and official website records. Twenty-one candidate Commons photographs and their metadata were inspected. No new Naples exterior was approved: several show properties recorded in the Italian heritage inventory for which additional reproduction permission has not been established, modern architecture, unrelated/interior views, or custom/unsupported attribution. This does not imply that every photograph is prohibited. It preserves the conservative Italy-specific photo policy until direct permission or suitable independently authorized images are available. Website-only entries never replace existing supplier or independently authorized media.

Website-only records:

- [Eurostars Hotel Excelsior](https://www.eurostarshotels.co.uk/eurostars-hotel-excelsior.html), Via Partenope 48. [Official heritage inventory](https://catalogo.cultura.gov.it/detail/ArchitecturalOrLandscapeHeritage/1500630536) identifies this building; separate reproduction rights not established.
- [Grand Hotel Santa Lucia](https://www.santalucia.it/en/location-and-contacts/), Via Partenope 46. [Official heritage inventory](https://catalogo.cultura.gov.it/detail/ArchitecturalOrLandscapeHeritage/1500630560) and hotel history identify the historic property; the Commons candidate also requires custom attribution.
- [Grand Hotel Vesuvio](https://www.vesuvio.it/en/contacts/), Via Partenope 45. Postwar exterior and custom attribution metadata; no cleared exterior.
- [UNA Hotels Napoli](https://www.unaitalianhospitality.com/en/hotels/una-hotels-napoli), Piazza Giuseppe Garibaldi 9. Candidate exterior requires custom attribution which current validation does not accept.
- [Grand Hotel Parker's](https://en.grandhotelparkers.it/parker-s), Corso Vittorio Emanuele 135. [Official heritage inventory](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1500391608); no suitable cleared current exterior.
- [Renaissance Naples Hotel Mediterraneo](https://www.marriott.com/en-us/hotels/napbr-renaissance-naples-hotel-mediterraneo/overview/), Via Ponte di Tappia 25. Candidate photograph uses unsupported public-domain metadata and architectural rights are uncertain.
- [NH Napoli Panorama](https://www.nh-hotels.com/en/hotel/nh-napoli-panorama), Via Medina 70. Modern tower and uncertain architecture rights; no cleared image.
- [BW Signature Collection Hotel Paradiso](https://www.hotelparadisonapoli.it/en/map-directions.aspx), Via Catullo 11. Reviewed candidates depict the view from the property, not the hotel exterior.
- [Palazzo Caracciolo Naples, Tapestry Collection by Hilton](https://www.hilton.com/en/hotels/napitup-palazzo-caracciolo-naples/hotel-location/), Via Carbonara 112. [Official heritage inventory](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1500458055); commercial reproduction permissions not established.
- [Hotel Piazza Bellini](https://www.hotelpiazzabellini.com/), Via S.M. di Costantinopoli 101. [Official heritage inventory](https://catalogo.beniculturali.it/detail/ArchitecturalOrLandscapeHeritage/1500027556); commercial reproduction permissions not established.
- [Grand Hotel Oriente](https://www.grandhoteloriente.it/en/location-e-contacts/), Via Armando Diaz 44. No suitable cleared current exterior.
- [Hotel San Francesco Al Monte](https://sanfrancescoalmonte.it/how-to-reach-us.html), Corso Vittorio Emanuele 328. Former convent; no independently cleared exterior.
- [Decumani Hotel de Charme](https://www.decumani.com/en/contacts/), Via San Giovanni Maggiore Pignatelli 15. Available Commons palace candidate is an interior image, not the hotel front.
- [Hotel Palazzo Alabardieri](https://www.palazzoalabardieri.it/en), Via Alabardieri 38. No suitable cleared current exterior.
- [Palazzo Salgar](https://www.palazzosalgar.com/en/contact-us/), Via Nuova Marina 120. No suitable cleared current exterior.
- [Palazzo Turchini](https://www.palazzoturchini.it/en/contact-hotel-palazzo-turchini-in-naples/), Via Medina 21/22. No suitable cleared current exterior; combined civic number is exact.
- [Chiaja Hotel de Charme](https://www.hotelchiaja.it/en/), Via Chiaia 216. No suitable cleared current exterior.
- [Starhotels Terminus](https://www.starhotels.com/en/our-hotels/terminus-naples/location.html), Piazza Garibaldi 91. Available historical images do not verify the current exterior.
- [B&B Hotel Napoli](https://www.hotel-bb.com/en/hotel/napoli), Piazza Garibaldi 32. Commons hotel-chain imagery is of the interior, not the exterior.

The exact-address catalogue is not a count of the live provider results. Confirm actual hotel matches and rendering on authenticated staging before publishing a coverage percentage. No synthetic or borrowed hotel imagery was introduced.

### Brussels reviewed sources (2026-12-18)

Twenty-three property-specific hotel and official website records, eleven genuine exterior or entrance views and twelve official website fallbacks. [Belgian freedom of panorama](https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Belgium/en#Freedom_of_panorama), Code of Economic Law Article XI.190, 2/1, covers qualifying permanent publicly situated works shown as found, subject to normal exploitation and legitimate interest conditions. Individually reviewed Commons photographs were selected in public context with compatible photo licence and attribution metadata; no separate property or photographer permissions obtained. This is a conservative screening, not a legal opinion. Older photos may predate rebranding or restoration; document the date and view. Reject uncertain rights, interiors, prominently conflicting branding, and unrelated buildings. Belgian address matching requires exact civic number, accepts verified bilingual street names, and validates a supplied four-digit postcode. Municipality aliases are property-specific.

Reviewed photo records:

- [NH Collection Brussels Centre](https://www.nh-hotels.com/en/hotel/nh-collection-brussels-centre/map), Boulevard Adolphe Max 7: [Belgique - Bruxelles - Hôtel Atlanta - 01.jpg](https://commons.wikimedia.org/wiki/File:Belgique_-_Bruxelles_-_H%C3%B4tel_Atlanta_-_01.jpg), EmDee, CC BY-SA 4.0, 2013. [Former Atlanta hotel](https://www.conferencehotelgroup.com/hotels/420/NH-Collection-Brussels-Centre); image shows the historic facade before the branding change.
- [Corinthia Brussels](https://www.corinthia.com/en-gb/brussels/contact-us/), Rue Royale 103: [Façade de l'Astoria, 2011.jpg](https://commons.wikimedia.org/wiki/File:Fa%C3%A7ade_de_l%27Astoria%2C_2011.jpg), Marie-Françoise Plissart, CC0, 2011. Historic facade before the [December 2024 reopening and restoration](https://www.corinthia.com/en-gb/latest-news/corinthia-brussels-opens/); not a current-condition photograph.
- [Hotel Espérance](https://www.hotel-esperance.be/contact-uk/?lang=en), Rue du Finistère 1/3: [Bruxelles - L'espérance - Façade.jpg](https://commons.wikimedia.org/wiki/File:Bruxelles_-_L%27esp%C3%A9rance_-_Fa%C3%A7ade.jpg), Jérôme Lamy, CC BY-SA 4.0, 2017. Street-level hotel and tavern entrance (not full building).
- [Hotel Fleur de Ville](https://www.hotelfleurdeville.com/en/contact/), Rue du Fossé aux Loups 46: [Caisse Générale d'Épargne et de Retraite 02.JPG](https://commons.wikimedia.org/wiki/File:Caisse_G%C3%A9n%C3%A9rale_d%27%C3%89pargne_et_de_Retraite_02.JPG), EmDee, CC BY-SA 3.0, 2011. [Former CGER bank headquarters](https://www.ante.brussels/en/visites/15-former-headquarters-of-the-cger/) now hotel; photograph shows the corner of the original facade before conversion.
- [The Hotel Brussels](https://thehotel-brussels.be/), Boulevard de Waterloo 38: [The Hotel Brussels.jpg](https://commons.wikimedia.org/wiki/File:The_Hotel_Brussels.jpg), DimiTalen, CC0, 2014. Street view of the actual hotel tower including identifiable hotel signage.
- [Hotel Amigo](https://www.roccofortehotels.com/hotels-and-resorts/hotel-amigo/), Rue de l'Amigo 1-3: [Hotel Amigo, Brussels.jpg](https://commons.wikimedia.org/wiki/File:Hotel_Amigo%2C_Brussels.jpg), iMahesh, CC BY-SA 4.0, 2026. Current operator's [2026 brochure](https://www.roccofortehotels.com/media/zgmp1r0l/rfh-hotel-amigo-e-brochure-january-2026.pdf) verifies the exact address; 2026 street view.
- [Hotel Le Plaza](https://www.leplaza-brussels.be/en/contact/), Boulevard Adolphe Max 118-126: [Belgique - Bruxelles - Hôtel Plaza - 01.jpg](https://commons.wikimedia.org/wiki/File:Belgique_-_Bruxelles_-_H%C3%B4tel_Plaza_-_01.jpg), EmDee, CC BY-SA 4.0, 2013. Front facade and visible hotel signage.
- [Brussels Marriott Hotel Grand Place](https://www.marriott.com/en-us/hotels/brudt-brussels-marriott-hotel-grand-place/overview/), Rue Auguste Orts 3-7: [Brussels Marriott Hotel Grand Place - View of the facade from Rue de la Bourse with pedestrian street traffic.jpg](https://commons.wikimedia.org/wiki/File:Brussels_Marriott_Hotel_Grand_Place_-_View_of_the_facade_from_Rue_de_la_Bourse_with_pedestrian_street_traffic.jpg), iMahesh, CC BY-SA 4.0, 2026. 2026 public street view of the actual hotel facade, taken from Rue de la Bourse.
- [Radisson Collection Hotel, Grand Place Brussels](https://www.radissonhotels.com/en-us/hotels/radisson-collection-grand-place-brussels), Rue du Fossé aux Loups 47: [Radisson Collection Grand Place Hotel Brussels.01.jpg](https://commons.wikimedia.org/wiki/File:Radisson_Collection_Grand_Place_Hotel_Brussels.01.jpg), Nenea hartia, CC BY-SA 4.0, 2024. 2024 street-facing corner facade; distinct from Fleur de Ville at number 46.
- [OPO Hotel](https://www.opohotel.be/get-in-touch), Rue Sainte-Catherine 1: [Anciens grands magasins « À La Vierge Noire », 21 novembre 2024 (01).jpg](https://commons.wikimedia.org/wiki/File:Anciens_grands_magasins_%C2%AB_%C3%80_La_Vierge_Noire_%C2%BB%2C_21_novembre_2024_%2801%29.jpg), Stratoswift, CC BY-SA 4.0, 2024. The Commons description explicitly identifies OPO Hotel in the former department-store building; photograph shows shared street-facing building including ground-floor market, not just hotel entrance.
- [NH Brussels EU Berlaymont](https://www.nh-hotels.com/en/hotel/nh-brussels-eu-berlaymont/map), Boulevard Charlemagne 11-19: [Silken Berlaymont Brussels.jpg](https://commons.wikimedia.org/wiki/File:Silken_Berlaymont_Brussels.jpg), Panek, CC BY-SA 4.0, 2012. Older full street facade at the operator's confirmed address; former hotel branding may differ.

Website-only records (retain the neutral placeholder if supplier or independently authorized media is unavailable):

- [Hotel Indigo Brussels - City](https://www.ihg.com/hotelindigo/hotels/gb/en/brussels/brupr/hoteldetail/directions), Place Charles Rogier 20. Reviewed images prominently show the former Hilton brand; no suitable current image.
- [DoubleTree by Hilton Brussels City](https://www.hilton.com/en/hotels/brudtdi-doubletree-brussels-city/hotel-location/), Rue Gineste 3. Reviewed exterior photographs predate current DoubleTree branding; no suitable current image.
- [ibis Styles Brussels Centre Rogier](https://all.accor.com/hotel/C3B7/index.en.shtml), Rue des Croisades 2. Former Siru hotel; reviewed facade predates ibis Styles brand.
- [Mercure Brussels Centre Rogier](https://all.accor.com/hotel/C3B9/index.en.shtml), Rue du Progres 9. Current operator uses new address; reviewed 2024 files show the interior of the former hotel.
- [Hotel Le Dôme](https://www.hotel-le-dome.be/en/location/), Boulevard du Jardin Botanique 9-12-13. Candidate photograph is markedly angled and only shows upper facade; no suitable front view.
- [Hilton Brussels Grand Place](https://www.hilton.com/en/hotels/brugrhi-hilton-brussels-grand-place/hotel-location/), Carrefour de l'Europe 3. Recent candidate has personality restriction; older candidate has custom attribution. Avoid using the nearby Novotel or ibis building.
- [ibis Brussels City Centre](https://all.accor.com/hotel/1454/index.en.shtml), Rue Joseph Plateau 2. No suitable independently verified exterior.
- [Novotel Brussels City Centre](https://all.accor.com/hotel/2122/index.en.shtml), Rue de la Vierge Noire 32. Do not use the photograph of OPO Hotel in the former department store.
- [Catalonia Brussels](https://www.cataloniahotels.com/en/hotel/catalonia-brussels), Avenue du Haut-Pont 2. Old 2007 photo of former Forum branding; no suitable current frontage.
- [Motel One Brussels](https://www.motel-one.com/en/hotels/brussels/hotel-brussels/), Rue Royale 120. No suitable independently verified exterior.
- [ibis Brussels Centre Gare Midi](https://all.accor.com/hotel/3152/index.en.shtml), Rue d'Angleterre 2-20. Photo metadata includes custom attribution; no suitable alternative.
- [Hotel Hubert Grand Place](https://www.hotelhubert-brussels.be/contact-location), Rue d'Arenberg 18. Candidate prominently displays former Scandic branding; no suitable current exterior.

The exact-address catalogue is not a count of the live provider results. Confirm actual hotel matches, image rendering and coverage on authenticated staging before publishing a coverage percentage. No synthetic or borrowed hotel imagery was introduced.

### Antwerp reviewed sources (2026-12-18)

Twenty-two precisely identified hotels: seven actual exterior photographs and fifteen official website-only records. Reviewed 25 candidate Commons images, retaining the Belgium screening documented above. Exterior photos range from 2010 to 2023; do not claim current appearance or separate property permission. The former Century Hotel is now [a&o Antwerpen Centraal](https://www.aohostels.com/en/antwerp/antwerp-centraal/) at Pelikaanstraat 20: excluded from this hotel-only catalogue, and older photographs are not reused for the hostel. Rejected interior views, distant street scenes, non-hotel buildings and unidentified façades.

Reviewed exterior photograph records:

- [Botanic Sanctuary Antwerp](https://www.botanicantwerp.be/contact/), Leopoldstraat 26, 2000: [Botanic Sanctuary Antwerp.jpg](https://commons.wikimedia.org/wiki/File:Botanic_Sanctuary_Antwerp.jpg), LouisCartier, CC BY-SA 4.0, 2022. Front entrance photographed from Mechelseplein in 2022; use the official GPS entrance address only, not the distinct postal address.
- [Hilton Antwerp Old Town](https://www.hilton.com/en-gb/hotels/anrhitw-hilton-antwerp-old-town/), Groenplaats 32, 2000: [Hilton Antwerp Old Town.jpg](https://commons.wikimedia.org/wiki/File:Hilton_Antwerp_Old_Town.jpg), APK, CC BY-SA 4.0, 2023. Hotel dome with Hilton sign and street-facing façade on Groenplaats.
- [Hyllit Hotel](https://www.hyllithotel.be/en/), De Keyserlei 28-30, 2018: [Hyllit Hotel Antwerp (2).jpg](https://commons.wikimedia.org/wiki/File:Hyllit_Hotel_Antwerp_%282%29.jpg), Vasyatka1, CC BY-SA 4.0, 2016. Street-facing corner and visible hotel sign in a wide 2016 view.
- [Leonardo Hotel Antwerpen](https://www.leonardo-hotels.com/antwerp/leonardo-hotel-antwerpen), De Keyserlei 59, 2018: [Leonardo Hotel Antwerpen (1).jpg](https://commons.wikimedia.org/wiki/File:Leonardo_Hotel_Antwerpen_%281%29.jpg), Vasyatka1, CC BY-SA 4.0, 2016. The photographer identifies the precise corner building opposite the train station. 2016 exterior predates later refurbishment.
- [Radisson Blu Hotel, Antwerp City Centre](https://www.radissonhotels.com/en-us/hotels/radisson-blu-antwerp), Koningin Astridplein 7, 2018: [Radisson Blu Astrid Hotel, Antwerp.jpg](https://commons.wikimedia.org/wiki/File:Radisson_Blu_Astrid_Hotel%2C_Antwerp.jpg), Jiří Komárek, CC BY-SA 4.0, 2016. Identifiable full frontage on Astridplein; older 2016 exterior.
- [De Keyser Hotel](https://www.dekeyserhotel.be/), De Keyserlei 66-70, 2018: [View of the De Keyser Hotel in Antwerp.jpg](https://commons.wikimedia.org/wiki/File:View_of_the_De_Keyser_Hotel_in_Antwerp.jpg), agracier - NO VIEWS derivative work: Vasyatka1, CC BY-SA 4.0, 2013. Street-facing 2013 façade and sign; derivative image credits both contributors. Official website currently shows a coming-soon page with a booking link, not a room-photo gallery.
- [Park Inn by Radisson Antwerp City Centre](https://www.radissonhotels.com/en-us/hotels/park-inn-antwerp), Koningin Astridplein 14, 2018: [Building at Koningin Astridplein.jpg](https://commons.wikimedia.org/wiki/File:Building_at_Koningin_Astridplein.jpg), Mark Ahsmann, CC BY-SA 3.0, 2010. 2010 street-facing building with clearly identifiable Park Inn sign on the roof. Do not confuse it with the sister Radisson Blu property at number 7.

Website-only hotel records:

- [Hotel FRANQ](https://www.hotelfranq.com/), Kipdorp 10-12, 2000. No suitable independently reviewed photo.
- [Hotel Julien](https://www.hotel-julien.com/), Korte Nieuwstraat 24, 2000. No suitable independently reviewed photo.
- [Hotel Rubens - Grote Markt](https://www.hotelrubensantwerp.be/en), Oude Beurs 29, 2000. Official site notes expansion works; no verified contemporary façade photo.
- [Sapphire House Antwerp](https://www.marriott.com/en-us/hotels/anrak-sapphire-house-antwerp-autograph-collection/overview/), Lange Nieuwstraat 20-24, 2000. No suitable independently reviewed photo.
- [Lindner Hotel Antwerp](https://www.lindnerhotels.com/en/hotels/lindner-hotel-antwerp), Lange Kievitstraat 125, 2018. No suitable independently reviewed photo.
- [Hampton by Hilton Antwerp Central Station](https://www.hilton.com/en/hotels/anrcshx-hampton-antwerp-central-station/), Pelikaanstraat 10-16, 2018. No dedicated verified image; do not borrow nearby hotel or railway station images.
- [NH Collection Antwerp Centre](https://www.nh-collection.com/en/hotel/nh-collection-antwerp-centre), Pelikaanstraat 84, 2018. No suitable independently reviewed photo.
- [ibis budget Antwerpen Centraal Station](https://all.accor.com/hotel/6192/index.en.shtml), Lange Kievitstraat 145, 2018. No suitable independently reviewed photo.
- [B&B HOTEL Antwerpen Centrum](https://www.hotel-bb.com/en/hotel/antwerpen-centrum), Frankrijklei 36, 2000. No suitable independently reviewed photo.
- [Holiday Inn Express Antwerp - City Centre](https://www.ihg.com/holidayinnexpress/hotels/gb/en/antwerp/anrcc/hoteldetail), Frankrijklei 4-6, 2000. No suitable independently reviewed photo.
- [Mercure Antwerpen City Center](https://all.accor.com/hotel/C7G0/index.en.shtml), Frankrijklei 53, 2000. Official operator reports November 2026 opening; no verified current exterior.
- [Moxy Antwerp](https://www.marriott.com/en-us/hotels/anrox-moxy-antwerp/overview/), Jan Van Gentstraat 16, 2000. No suitable independently reviewed photo.
- [Hotel Pilar](https://www.hotelpilar.be/), Leopold de Waelplaats 34, 2000. No suitable independently reviewed photo.
- [Hotel O Kathedral](https://www.hotelokathedral.com/en), Handschoenmarkt 3/7, 2000. No verified property frontage.
- [Theater Hotel](https://www.theater-hotel.be/en/), Arenbergstraat 30, 2000. No suitable independently reviewed photo.

These counts are curated records, not measured provider coverage. Actual authenticated directory rendering is still to be verified. No synthetic or borrowed hotel imagery was introduced.

### Bruges reviewed sources (2026-12-18)

Nineteen precisely identified hotels: eight actual exterior photographs and eleven official website-only records. Reviewed 40 candidate Commons images, retaining the Belgium screening documented above. Exterior photos date from 2011 to 2025 and include canal-facing façades, not necessarily street entrances. No separate property permission or guarantee of current appearance is claimed. Ibis Styles and Novotel share the civic address 65 Katelijnestraat but official operator pages identify numbers 65A and 65B respectively; distinct names and house-number guards prevent photo and link swaps, and the shared number 65 supports website-only records for both. The Hotel Sablon Commons category included an unrelated retail frontage; it was excluded. Former Oud Huis Amsterdam photographs were not assigned to the current Martin’s Relais without precise building confirmation. Hotel De Pauw was omitted because its official website could not be verified.

Reviewed exterior photograph records:

- [NH Brugge](https://www.nh-hotels.com/en/hotel/nh-brugge), Boeveriestraat 2, 8000: [Brugge Boeveriestraat 2 Refugium Sint-Andriesabdij.JPG](https://commons.wikimedia.org/wiki/File:Brugge_Boeveriestraat_2_Refugium_Sint-Andriesabdij.JPG), Queeste, CC BY-SA 3.0, 2013. 2013 street-facing exterior of the documented former abbey refuge now used as NH Brugge, not a room or generic city photo.
- [Relais Bourgondisch Cruyce](https://www.relaisbourgondischcruyce.be/en/), Wollestraat 41-47, 8000: [Belgium-6047 - Hotel Relais Bourgondisch Cruyce (13902353033).jpg](https://commons.wikimedia.org/wiki/File:Belgium-6047_-_Hotel_Relais_Bourgondisch_Cruyce_%2813902353033%29.jpg), Dennis G. Jarvis, CC BY-SA 2.0, 2013. The hotel's documented twin timber gables beside the canal, photographed in 2013.
- [Hotel De Orangerie](https://hotelorangerie.be/), Kartuizerinnenstraat 10, 8000: [Bruges 20190109 042.jpg](https://commons.wikimedia.org/wiki/File:Bruges_20190109_042.jpg), Georges Seguin ( Okki ), CC BY-SA 4.0, 2019. Exact hotel address stated in Commons metadata; canal-facing white exterior, not the street entrance.
- [Hotel De Tuilerieën](https://www.hoteltuilerieen.com/), Dijver 7, 8000: [Hotel de Tuilerieën in Brügge 2019.jpg](https://commons.wikimedia.org/wiki/File:Hotel_de_Tuilerie%C3%ABn_in_Br%C3%BCgge_2019.jpg), Olaf Meister, CC BY-SA 4.0, 2019. Full street-facing façade photographed in 2019.
- [Hotel Duc de Bourgogne](https://ducdebourgogne.be/en/), Huidenvettersplein 12, 8000: [Brugge Duc de Bourgogne R01.jpg](https://commons.wikimedia.org/wiki/File:Brugge_Duc_de_Bourgogne_R01.jpg), Marc Ryckaert, CC BY 4.0, 2025. Identifiable 2025 canal-side hotel building exterior; not entrance view.
- [Hotel Navarra Bruges](https://www.hotelnavarra.com/about-us), Sint-Jakobsstraat 41, 8000: ["Grand Hôtel du Commerce" of "Grand Hôtel", heden "Hotel Navarra" - Sint-Jakobsstraat 41 - Brugge - 29674.JPG](https://commons.wikimedia.org/wiki/File:%22Grand_H%C3%B4tel_du_Commerce%22_of_%22Grand_H%C3%B4tel%22%2C_heden_%22Hotel_Navarra%22_-_Sint-Jakobsstraat_41_-_Brugge_-_29674.JPG), M0tty, CC BY-SA 3.0, 2011. 2011 street-facing historic building described by exact hotel and street number.
- [Crowne Plaza Brugge](https://www.ihg.com/crowneplaza/hotels/us/en/brugge/ostbe/hoteldetail), Burg 10, 8000: [Crowne Plaza Brugge, September 2024 01.jpg](https://commons.wikimedia.org/wiki/File:Crowne_Plaza_Brugge%2C_September_2024_01.jpg), DaHuzyBru, CC BY-SA 4.0, 2024. 2024 entrance view with visible hotel name.
- [Hotel Dukes’ Palace](https://hoteldukespalace.com/contact/), Prinsenhof 8, 8000: [Prinsenhof (Palast) 1 Brügge.jpg](https://commons.wikimedia.org/wiki/File:Prinsenhof_%28Palast%29_1_Br%C3%BCgge.jpg), Ricardalovesmonuments, CC BY-SA 4.0, 2022. 2022 palace entrance façade and tower visible from the street; hotel occupies the historic Prinsenhof.

Website-only hotel records:

- [Hotel Montanus](https://www.montanus.be/en/), Nieuwe Gentweg 78, 8000. 2008 candidate only shows a close crop of signage, not building frontage.
- [Hotel Sablon](https://www.hotelsablon.be/en), Kopstraat 10, 8000. Commons category candidates depict a retail frontage at another street address.
- [Martin's Relais](https://www.martinshotels.com/en/page/martins-relais/martins-relais-bruges-hotel-boutique-hotel.26630.html), Genthof 4a, 8000. Older photos depict former Oud Huis Amsterdam at Spiegelrei; not approved for current identity without further exact-building confirmation.
- [Martin's Brugge](https://www.martinshotels.com/en/page/martins-brugge/martins-brugge-3-hotel-bruges-official-website.26630.html), Oude Burg 5, 8000. No suitable independently reviewed photo.
- [Grand Hotel Casselbergh](https://www.grandhotelcasselbergh.be/), Hoogstraat 6, 8000. No suitable independently reviewed photo.
- [Hotel Aragon](https://www.aragon.be/), Naaldenstraat 22, 8000. No suitable independently reviewed photo.
- [Dukes' Academie](https://www.dukesacademie.com/), Wijngaardstraat 7-9, 8000. No suitable independently reviewed photo.
- [The Pand Hotel](https://pandhotel.com/), Pandreitje 16, 8000. No suitable independently reviewed photo.
- [ibis budget Brugge Centrum Station](https://all.accor.com/hotel/5046/index.en.shtml), Marie Popelinplantsoen 4, 8000. No suitable independently reviewed photo.
- [ibis Styles Brugge Centrum](https://all.accor.com/hotel/1047/index.en.shtml), Katelijnestraat 65a, 8000. Separate branch shares historical address and services with Novotel; no reused image.
- [Novotel Brugge Centrum](https://all.accor.com/hotel/1033/index.en.shtml), Katelijnestraat 65b, 8000. Separate branch shares historical address and services with ibis Styles; no reused image.

These counts are curated records, not measured provider coverage. Actual authenticated directory rendering is still to be verified. No synthetic or borrowed hotel imagery was introduced.

### Ghent reviewed sources (2026-12-18)

Twenty-one precisely identified hotels: six actual exterior photographs and fifteen official website-only records. Reviewed 45 candidate Commons images, retaining the Belgium screening documented above. Exterior photos date from 2011 to 2022 and include partial shared building façades; no separate property permission or guarantee of current appearance is claimed. [NH Collection Gent](https://www.nh-collection.com/en/hotel/nh-collection-gent) explicitly links its integrated façade to the historic Filips van Artevelde corner house. Novotel’s official postal address is Goudenleeuwplein 5, while its separate entrance is at Hoogpoort 52; only the postal address is matched so street and number cannot be mixed. The Carlton candidates showed different cities. Gravensteen Hotel is not the historical castle. Adagio’s aparthotel at the same civic address as ibis budget Dampoort is not included in this hotel-only catalogue. The old Flandria Palace, former hotel buildings and hostels are excluded.

Reviewed exterior photograph records:

- [Erasmus Hotel](https://www.erasmushotel.be/en), Poel 25, 9000: [Poel 25 Gent.jpg](https://commons.wikimedia.org/wiki/File:Poel_25_Gent.jpg), Ricardalovesmonuments, CC BY-SA 4.0, 2022. 2022 exact-address street frontage; compared with the older hotel photograph and official property address.
- [Hotel Gravensteen](https://gravensteen.be/en/p/contact), Jan Breydelstraat 35, 9000: [Gent Jan Breydelstraat 35 - 157254 - onroerenderfgoed.jpg](https://commons.wikimedia.org/wiki/File:Gent_Jan_Breydelstraat_35_-_157254_-_onroerenderfgoed.jpg), Debonne, Vincent, CC BY 4.0, 2011. 2011 exact-address façade with hotel signage; do not confuse the hotel with the nearby medieval castle or a separate annex.
- [Novotel Gent Centrum](https://all.accor.com/hotel/0840/index.en.shtml), Goudenleeuwplein 5, 9000: [Hotel van Novotel - 385186 - onroerenderfgoed.jpg](https://commons.wikimedia.org/wiki/File:Hotel_van_Novotel_-_385186_-_onroerenderfgoed.jpg), Vandeweghe, Evert, CC BY 4.0, 2019. 2019 broad street-facing hotel exterior documented in the Flemish heritage inventory. Use official postal address only, not the distinct Hoogpoort 52 entrance.
- [Ghent Marriott Hotel](https://www.marriott.com/en-us/hotels/gnemc-ghent-marriott-hotel/overview/), Korenlei 10, 9000: [Korenlei 9-10 Gent.jpg](https://commons.wikimedia.org/wiki/File:Korenlei_9-10_Gent.jpg), Ricardalovesmonuments, CC BY-SA 4.0, 2022. 2022 exact-building façade at Korenlei 9–10 with hotel branding; the official hotel address is number 10.
- [NH Collection Gent](https://www.nh-hotels.com/en/hotel/nh-collection-gent), Hoogpoort 63, 9000: [Gent - Hoekhuis Philips van Artevelde (48186962511).jpg](https://commons.wikimedia.org/wiki/File:Gent_-_Hoekhuis_Philips_van_Artevelde_%2848186962511%29.jpg), Fred Romero from Paris, France, CC BY 2.0, 2019. 2019 view of the Filips van Artevelde corner house, explicitly identified by the current hotel operator as an integrated historic façade; shows only part of the hotel complex.
- [1898 The Post](https://www.1898thepost.com/contact/), Graslei 16, 9000: [Ghent De Post (52172521545).jpg](https://commons.wikimedia.org/wiki/File:Ghent_De_Post_%2852172521545%29.jpg), Jorge Franganillo, CC BY 2.0, 2022. 2022 full former post office frontage from Korenmarkt; hotel shares this building with a shopping centre and its entrance is on Graslei.

Website-only hotel records:

- [Ghent River Hotel](https://www.ghent-river-hotel.be/en/), Waaistraat 5, 9000. Metadata for wide river view specified attribution not supported by the current display pipeline; alternative photo is a close-up of waterside windows rather than the frontage.
- [Pillows Grand Boutique Hotel Reylof](https://www.pillowshotels.com/ghent/), Hoogstraat 36, 9000. Historic black-and-white pre-hotel photograph does not show the current hotel exterior.
- [Hotel Harmony](https://www.hotel-harmony.be/en), Kraanlei 37, 9000. Reviewed canal and street views do not isolate the correct frontage.
- [Hotel de Flandre](https://hoteldeflandre.be/en/p/hotel), Poel 1-2, 9000. Candidate at Poel 7–8 is not the official hotel address.
- [Monasterium PoortAckere](https://monasterium.be/en/p/hotel), Oude Houtlei 56, 9000. Historic painting rejected; no current verified frontage photograph.
- [B&B HOTEL Gent Centrum](https://www.hotel-bb.com/en/hotel/gent-centrum), Voldersstraat 17, 9000. No suitable independently reviewed photo.
- [ibis Gent Centrum St Baafs Kathedraal](https://all.accor.com/hotel/0961/index.en.shtml), Limburgstraat 2, 9000. No suitable independently reviewed photo; distinct from ibis Opera.
- [ibis Gent Centrum Opera](https://all.accor.com/hotel/1455/index.en.shtml), Nederkouter 24, 9000. Adjacent building at number 28 is not the exact hotel address.
- [Carlton Hotel](https://www.carltongent.be/en/), Koningin Astridlaan 138, 9000. Commons Carlton candidates depict hotels in other cities; no reuse.
- [Astoria Hotel](https://www.astoria.be/en/), Achilles Musschestraat 39, 9000. No suitable independently reviewed photo.
- [Chamade Hotel](https://www.chamade.be/en/), Koningin Elisabethlaan 3, 9000. No suitable independently reviewed photo.
- [Hotel Orion](https://www.hotel-orion.be/en), Krijgslaan 181, 9000. Older heritage image from before current hotel use was not selected.
- [Hotel Den Briel](https://denbriel.be/en/p/home/hotel-den-briel), Abraham Voortmanstraat 2, 9000. No suitable independently reviewed photo.
- [Yalo Urban Boutique Hotel Gent](https://www.yalohotel.com/en/), Brabantdam 33, 9000. No suitable independently reviewed photo.
- [ibis budget Gent Centrum Dampoort](https://ibisbudgetgent.be/eng), Koopvaardijlaan 29, 9000. Shares the address with an Adagio aparthotel; no reused or generic image.

These counts are curated records, not measured provider coverage. Actual authenticated directory rendering is still to be verified. No synthetic or borrowed hotel imagery was introduced.

## Automatic exterior uniqueness

Exact curated Commons file titles are reserved for their reviewed property. An unrelated automatic encyclopedia or direct-file match cannot use a reserved file, even when its reviewed hotel is absent from that result batch. If different automatic hotel records share an encyclopedia lead image, the resolver withholds that image from both and may seek independent alternatives using the existing conservative search. Ambiguous files remain blocked during the slower direct search, including while progressive card updates are displayed. Supplier-provided and approved hotel media retain their established precedence; this guard does not change supplier inventory or promise cross-session image uniqueness. No new photographs are introduced by this safeguard.

## Live staging provider reconciliation

On 18 December 2026 the public staging accommodation directory loaded 24 Gothenburg results (three exterior records) and 23 Ghent results (two exterior records). Hotel Eggers, Clarion Hotel Post and Marriott Ghent images loaded on their property details with source and licence credits. Hotel Harmony's website fallback appeared on its card and detail view. These are point-in-time directory observations, not inventory-wide coverage or authenticated-user verification.

The live Geoapify address for 1898 The Post includes its full name before Graslei 16. The four-digit name prefix was incorrectly parsed as an additional Belgian postcode. Ignore only the exact leading hotel name for the postcode check; still reject incorrect supplied postcodes and address numbers. The named Gravensteen provider record at Jan Breydelstraat 35;37 identifies the reviewed hotel building: the [official hotel site](https://gravensteen.be/en/p/contact) confirms number 35, and the [Flemish heritage inventory #19258](https://inventaris.onroerenderfgoed.be/erfgoedobjecten/19258) explicitly identifies the building at 35–37. Permit the exact documented provider range; do not match the other Gravensteen record at number 9 or a standalone number 37. The Novotel provider record lacks a civic number, so it remains unmatched rather than relaxing exact-address safeguards. No new photographs were acquired.

## Berlin and Amsterdam central directory reconciliation

The 18 December 2026 public staging audit returned 24 hotels in each city, with one photo in Berlin (Hilton) and none in Amsterdam. The existing curated catalogues included properties outside these central results. This batch adds six independently reviewed exact-building photographs, three official website-only records, and the current Anantara provider alias for its already reviewed photo. Twenty Commons candidates were examined. The expected count is four matching photos in each 24-result batch, subject to provider results, live metadata and deployment verification. No permission requests were sent and no hotel-specific reuse rights beyond the indicated Commons licences are claimed.

- [The Westin Grand Berlin](https://www.marriott.com/en-us/hotels/berwi-the-westin-grand-berlin/overview/), Friedrichstraße 158-164. [2023 The Westin Grand Hotel Berlin.jpg](https://commons.wikimedia.org/wiki/File:2023_The_Westin_Grand_Hotel_Berlin.jpg), Bärwinkel,Klaus, CC BY-SA 4.0, 2023. Wide street-facing exterior with hotel signage.
- [Telegraphenamt](https://www.telegraphenamt.com/en/location/), Monbijoustraße 11. [Mitte Monbijoustraße Hotel Telegraphenamt.jpg](https://commons.wikimedia.org/wiki/File:Mitte_Monbijoustra%C3%9Fe_Hotel_Telegraphenamt.jpg), Fridolin freudenfett, CC BY-SA 4.0, 2023. Recognizable exterior of the hotel at the documented address.
- [Radisson Collection Hotel Berlin](https://www.radissonhotels.com/en-us/hotels/radisson-collection-berlin/contact), Karl-Liebknecht-Straße 3. [2023 Radisson Collection Hotel Berlin.jpg](https://commons.wikimedia.org/wiki/File:2023_Radisson_Collection_Hotel_Berlin.jpg), Bärwinkel,Klaus, CC BY-SA 4.0, 2023. Street-facing exterior photographed in 2023 before the hotel reopened; not a current entrance view.
- [Titanic Gendarmenmarkt Berlin](https://www.titanic.com.tr/titanic-gendarmenmarkt-berlin/contact-location), Französische Straße 30. Website only. Interior and pre-hotel building candidates rejected.
- [Die Port van Cleve](https://www.dieportvancleve.com/contact), Nieuwezijds Voorburgwal 176. [Hotel Die Port Van Cleve Nieuwezijds Voorburgwal 176-180 1012 SJ Amsterdam Netherlands (2).jpg](https://commons.wikimedia.org/wiki/File:Hotel_Die_Port_Van_Cleve_Nieuwezijds_Voorburgwal_176-180_1012_SJ_Amsterdam_Netherlands_%282%29.jpg), Spudgun67, CC BY-SA 4.0, 2022. Upper street-facing façade with the hotel name, rather than a full entrance view.
- [De Roode Leeuw](https://hotelamsterdam.nl/en/about-us/contact/), Damrak 93-94. [Damrak 93-94, Amsterdam.JPG](https://commons.wikimedia.org/wiki/File:Damrak_93-94%2C_Amsterdam.JPG), Dqfn13, CC BY-SA 4.0, 2015. Exact historic façade with hotel signage.
- [W Amsterdam](https://www.marriott.com/en-us/hotels/amswh-w-amsterdam/overview/), Spuistraat 175. [2023 Spuistraat 175, Asd-Spuistraat (1).jpg](https://commons.wikimedia.org/wiki/File:2023_Spuistraat_175%2C_Asd-Spuistraat_%281%29.jpg), Ceescamel, CC0, 2023. Corner elevation with W sign, shared with another tenant; not a full entrance view. Do not match the vague separate W record.
- [Swissôtel](https://www.swissotel.com/hotels/amsterdam/explore-hotel/), Damrak 96. Website only. Older photograph requires unsupported custom attribution; broad street scene does not isolate the property.
- [INK Hotel Amsterdam](https://www.ink-hotel-amsterdam.com/location/), Nieuwezijds Voorburgwal 67. Website only. Older heritage image predates the current hotel identity; another candidate requests unsupported custom attribution.

The new records require a documented civic number even if separately comma-delimited. Existing catalogue matching rules are unchanged. The Anantara alias remains restricted to Dam 9 (or the established provider street-only form); a different explicit number is rejected.

## Rome and Brussels central directory reconciliation

On 20 December 2026 the public staging directory returned 24 accommodation results in each city, with zero credited exterior photos in those result batches. The curated catalogues included hotels outside the central result sets. Rome has many complete civic addresses; almost all Brussels results omit a number, including the Hotel Amigo record on a different street and the Hilton record on Putterie. Do not waive strict number requirements for those properties or match unconfirmed city-wide imagery. Two exact-building exterior files and twelve official website-only records are added; expected one photo match per city, pending deployment and visual verification. Fifteen Commons images were visually reviewed, with broader street scenes and unrelated properties rejected.

- [Hotel Forum](https://www.hotelforum.com/en/contact-hotel-forum/), Via Tor de' Conti 25. [Rom, Minervatempel, Kirche San Quirico e Giulitta und Hotel Forum.JPG](https://commons.wikimedia.org/wiki/File:Rom%2C_Minervatempel%2C_Kirche_San_Quirico_e_Giulitta_und_Hotel_Forum.JPG), Dguendel, CC BY 3.0, 2015. 2015 street-facing view; recognizable hotel building occupies the left side, with nearby historic structures. Not a current entrance view.
- [Thompson Hotel](https://www.hyatt.com/thompson-hotels/en-US/romth-thompson-rome/hotel-info), Via delle Botteghe Oscure 4. Website only. The 2016 photograph predates the hotel’s October 2026 opening and renovation; not selected.
- [Hosianum Palace](https://www.hosianum.com/location.php), Via dei Polacchi 23. Website only. Reviewed street photographs lack the identified frontage. Provider and official postal codes differ; exact street and civic number agree.
- [Kolbe](https://www.kolbehotelrome.com/contact-us/), Via di San Teodoro 48. Website only. Street photographs do not isolate the hotel frontage.
- [Hotel Nerva](https://www.hotelnerva.com/en/contact/), Via Tor de' Conti 3. Website only. Official address 3/4; street candidate does not isolate the hotel.
- [Cosmopolita Rome Colosseum, Tapestry Collection by Hilton](https://www.hilton.com/en/hotels/ciataup-cosmopolita-rome-colosseum/hotel-location/), Via di Sant'Eufemia 5. Website only. Official street abbreviated Via di S. Eufemia. No suitable reusable exterior found.
- [47 Boutique Hotel](https://www.fortysevenhotel.com/contacts/?lang=en), Via Luigi Petroselli 47. Website only. Street scene lacks the exact hotel frontage.
- [Hotel Traiano](https://www.hoteltraiano.it/en/location-and-contacts/), Via Quattro Novembre 154. Website only. No independently reviewed reusable exterior found; official street also written Via 4 Novembre.
- [Hotel Pace Helvetia](https://www.hotelpacehelveziaroma.it/en/contact/), Via Quattro Novembre 104. Website only. Official hotel name uses Helvezia and street Via IV Novembre. No suitable reusable exterior found.
- [Hotel Romano](https://www.hotelromano.it/location/), Largo Corrado Ricci 32. Website only. Street scenes either lack a distinct frontage or have unsupported custom attribution.
- [Roma Luxus Hotel](https://www.romaluxushotel.com/en/contacts), Largo Angelicum 4. Website only. No independently verified exterior; provider and official postal codes differ but same hotel name, street and number.
- [Hotel Bolivar](https://www.bolivarhotel.com/en/contacts.html), Via della Cordonata 6. Website only. Commons results for Hotel Bolívar in other countries rejected.
- [Hotel Hiberia](https://www.hotelhiberia.it/contact-us), Via Ventiquattro Maggio 8. Website only. No suitable reusable exterior found; official address uses Via XXIV Maggio.
- [Hôtel des Galeries](https://hoteldesgaleries.be/contact/), Rue des Bouchers 36. [Brussels Rue des Bouchers 36 Beenhouwerstraat 2013-07.jpg](https://commons.wikimedia.org/wiki/File:Brussels_Rue_des_Bouchers_36_Beenhouwerstraat_2013-07.jpg), Zinneke, CC BY-SA 3.0, 2013. Historic street façade at number 36, photographed before the current hotel opened; the architect documents conservation of the listed façades. Number 38 is the actual entrance; 36–38 is the documented property, and the 2026 photo was only a close-up window.

The [official Galeries contact page](https://hoteldesgaleries.be/contact/) identifies the entrance at 38. [Reflexcity’s building record](https://www.reflexcity.net/bruxelles/communes/ville-de-bruxelles/pentagone/ilot-sacre/rue-des-bouchers/rue-des-bouchers-36-38) identifies both 36 and 38 as the hotel; [the renovation architect](https://www.archi2000.be/projects/hotel-des-galeries) confirms protection and preservation of the historical façades. Match the precise bilingual provider street only with reviewed numbers. The 2013 photo depicts the preserved exterior of number 36, not a current hotel entrance. No separate property permission has been obtained.

## Milan and Antwerp central directory reconciliation

On 20 December 2026 the public staging directory returned 24 accommodation results in each city, with zero credited exterior photos in Milan and one (Hilton Antwerp Old Town) in Antwerp. Twenty-one candidate images were visually reviewed; only one passed the frontage, identity, and licensing review. The date of the photo is 2006, not a current-condition inspection. Fifteen new curated records (one exterior, fourteen website-only) and two existing website-only matching updates are included. Expected photo coverage remains 0/24 Milan and improves to 2/24 Antwerp pending deployment and actual provider category matching. No hotel permissions obtained.

- [Room Mate Giulia Hotel](https://room-matehotels.com/gb/hotel-giulia-milan/), Via Silvio Pellico 4. Website only. Street photograph does not isolate this frontage.
- [ODSweet Hotel](https://www.odsweethotel.com/en/contacts), Via Giuseppe Mazzini 2. Website only. Official contact identifies the Piazza Duomo corner; Wired Italia and the hotel company profile corroborate number 2. Reviewed night street scene not selected.
- [Hotel Rio](https://hotelriomilano.it/en/location-and-access/), Via Giuseppe Mazzini 8. Website only. Official address Via Mazzini 8. No verified reusable frontage.
- [Hotel La Madonnina](https://hotellamadonninamilano.it/en/location.php), Via Giuseppe Mazzini 10. Website only. Official location confirms full numbered street; no suitable exterior.
- [Straf Hotel](https://www.straf.it/en/), Via San Raffaele 3. Website only. Official address confirmed. Street photograph looks toward the Duomo; not an isolated hotel frontage.
- [Galleria Vik Milano](https://www.hilton.com/en/hotels/mxpgvlx-galleria-vik-milano/hotel-location/), Via Silvio Pellico 8. Website only. Official address 8 and local directory corroborates 8a. Do not substitute landmark photographs of the Galleria for the hotel.
- [The Gray](https://www.sinahotels.com/en/h/sina-the-gray-milan/location.html), Via San Raffaele 6. Website only. Exact official address; no verified exterior.
- [Victor Boutique Hotel](https://www.victorboutiquehotel.com/en), Via Victor Hugo 4. Website only. Exact official address; no verified exterior.
- [Matilde Boutique Hotel](https://matildeboutiquehotel.com/en/contact/), Via Spadari 1. Website only. Street view does not isolate frontage; official site also notes urban works.
- [The Street Milano Duomo](https://www.thestreetmilano.com/), Via Santa Radegonda 14. Website only. Official footer confirms number 14. Commons result was paving detail.
- [M20 Boutique Hotel](https://m20milano.com/contact.html), Via Giuseppe Mazzini 20. Website only. Official address verified; no suitable reusable exterior.
- [P6 Antwerp](https://p6-antwerp.be/en/contact-us/), Blauwmoezelstraat 6. Website only. Reopened in 2022 after renovation; no exact suitable current frontage.
- [Hotel Matelote](https://www.hotel-matelote.be/index.html), Haarstraat 11a. Website only. Official number 11a verified. Neighbouring buildings not substituted.
- ['t Sandt](https://www.hotel-sandt.be/), Zand 17-19. [Antwerpen Zand 17-19 - 34710 - onroerenderfgoed.jpg](https://commons.wikimedia.org/wiki/File:Antwerpen_Zand_17-19_-_34710_-_onroerenderfgoed.jpg), Vandevorst, Kris, CC BY 4.0, 2006. 2006 view of the street-facing conserved nineteenth-century corner property after hotel renovation. Flemish heritage inventory records conversion starting in 1998; current official site lists Zand 13–19.
- [Banks](https://www.banksantwerpen.be/en), Steenhouwersvest 55. Website only. 1976 building photograph rejected. Official hotel site says the property is temporarily closed for renovations from November 2026 through Q1 2027; use website only.
- [Sina De La Ville](https://www.sinahotels.com/en/h/sina-de-la-ville-milan/location.html), Via Hoepli 6. Website only. Existing record: expanded full street spelling verified in the official Sina CitySPA brochure.
- [Hotel O Kathedral](https://www.hotelokathedral.com/en), Handschoenmarkt 3/7. Website only. Existing record: official terms confirm 3–7 and independent listing corroborates number 3. Historical images of 5 and 7 predate the hotel; 2025 image is cathedral interior. No photo.

Identity sources: [Flemish heritage inventory](https://inventaris.onroerenderfgoed.be/erfgoedobjecten/4740) verifies the hotel conversion of Zand 17 and preservation of the historical exterior; [Audley Travel](https://www.audleytravel.com/belgium/accommodation/hotel-t-sandt) describes the white frontage. [Wired Italia](https://www.wired.it/lifestyle/viaggi/2021/08/31/milano-hotel-marshmallow-cioccolato/) confirms ODSweet civic number 2. [Milano Città](https://milano-citta.it/luoghi/galleria-vik-milano-via-silvio-pellico/) corroborates 8a and links the hotel site. [Sina official brochure](https://www.sinahotels.com/assets/uploads/ebrochure/CitySPA_Brochure.pdf) confirms the expanded Via Ulrico Hoepli spelling. [Kathedral official terms](https://www.hotelokathedral.com/en/terms-and-conditions) plus [independent property listing](https://www.travelweekly.com/Hotels/Antwerp-Belgium/Hotel-O-Kathedral-Antwerp-p53067817) corroborate number 3. The historical Rubens photos remain excluded due to expansion works; Riga has a civic-address/operator discrepancy, and the Maison Milano hotel site redirects to the brand homepage. TownHouse Duomo, Sheva, Bonair, and other unconfirmed identities remain unchanged. No broad streets, cathedral imagery, or images of nearby buildings were substituted.

## Florence and Ghent central directory reconciliation

On 21 December 2026 the public staging directory returned 24 Florence accommodation results (zero credited exterior photos, one official photo fallback) and 23 Ghent results (four credited exterior photos, four official photo fallbacks). Most central Florence results omit a civic number. Nineteen candidate Commons images were visually reviewed; one passed the frontage, identity, and licence checks. Six new curated records comprise one exterior and five website-only records; the Flandria compound address is deliberately not matched. Expected central results after deployment: Florence 0/24 exterior photos and three official photo fallbacks; Ghent 5/23 exterior photos and six official photo fallbacks, subject to provider results and live verification.

- [Albergo Firenze](https://www.hotelfirenze-fi.it/en/location/), Piazza dei Donati 4. Website only. The official location lists Piazza De’ Donati 4. The Commons result named Albergo Firenze was a wartime image in Verona, not this Florence hotel.
- [Hotel Davanzati](https://www.hoteldavanzati.it/hotel-downtown-florence), Via Porta Rossa 5. Website only. The official address is number 5; the renowned Palazzo Davanzati is a separate museum next door. Do not use a museum picture.
- [Hotel Cour Saint Georges](https://www.hotelcoursaintgeorges.com/en/), Hoogpoort 75. [Hoogpoort 75-77 - 132054 - onroerenderfgoed.jpg](https://commons.wikimedia.org/wiki/File:Hoogpoort_75-77_-_132054_-_onroerenderfgoed.jpg), Lo, Eva, CC BY 4.0, 2010. 2010 photograph of both historic hotel façades at 75–77; local reporting in September 2026 confirms their retention after renovation and reopening. The name Best Western is the provider’s former-brand alias; Ghent University’s historic accommodation page and the current hotel site corroborate the same civic address. The image predates the 2026 renovation; no current signage or exact current appearance is promised.
- [Ganda Rooms & Suites](https://gandaroomsandsuites.be/en/contact-route-parking), Houtbriel 18. Website only. The official address and historic mansion are confirmed. The only exact-address Commons image was a 1976 photograph before the current hotel conversion; no suitable current exterior.
- [City Garden rooms](https://www.citygardensghent.com/en/), Drabstraat 32. Website only. Annex of Hotel de Flandre; its official site describes the separate building and the entrance mansion, and the independent accommodation listing confirms Drabstraat 32. The 2012 street photograph does not isolate its frontage and the archive images date from 1975.
- [Hotel Flandria](https://www.flandriahotel.be/en/), Barrestraat 3. Website only. Official site confirms 3 and Gent Hotels confirms 3–7. The live provider lists 1;3;5;7, which includes an unverified civic number 1, so that compound address is not matched. No suitable reusable exterior.

Sources: [Ghent University historical accommodation list](https://www.ugentmemorie.be/6-accommodation) confirms the former Best Western Cour St.-Georges name at Hoogpoort 75–77, while the [current tourism directory](https://visit.gent.be/en/overnight-stay/hotel-cour-st-georges) and [September 2026 report](https://www.hetnieuwsvanwestvlaanderen.be/historisch-cour-saint-georges-hotel-nu-al-de-favoriet-in-gent-voor-veel-west-vlamingen/) confirm the same two historic premises and preserved façades following the hotel reopening. [Flemish heritage inventory](https://inventaris.onroerenderfgoed.be/erfgoedobjecten/24944) identifies Hoogpoort 75. Five identically named Cour Saint-Georges guild-house photos were excluded because they depict a different landmark. [Official Ganda hotel site](https://gandaroomsandsuites.be/en) and [heritage inventory](https://inventaris.onroerenderfgoed.be/erfgoedobjecten/24965) identify Houtbriel 18. [City Garden annex website](https://www.hoteldeflandre.be/en/p/city-garden), [independent property listing](https://www.booking.com/hotel/be/annex-de-flandre.en-gb.html), and [heritage inventory](https://inventaris.onroerenderfgoed.be/erfgoedobjecten/24614) corroborate the annex and civic address. [Ghent Hotels association](https://genthotels.be/en/hotel/flandria-hotel/) confirms Flandria numbers 3–7, not number 1. Hotel Cathedral’s [official announcement](https://hotelcathedral.be/) states it permanently closed on 1 January 2026; no curated record was added. San Firenze Suites officially lists 3/A, not the provider’s exact civic number 3; no match added. Casa del Garbo is officially a B&B and Getaway is studio accommodation, not conventional hotels. Missing numbers, unverified storefronts, changed properties, and Orafi (previously documented architectural rights concern) remain excluded. No new hotel permissions obtained.

## Venice and Bruges central directory reconciliation

On 21 December 2026 the staging directory returned 24 Venice results (zero credited exterior photos, one official photo fallback) and 24 Bruges results (four credited exterior photos, two official photo fallbacks). Eight Commons candidates were visually reviewed: three newly approved exteriors and one previously approved exterior enabled through an exact provider alias. Eleven new curated records and two existing identity aliases preserve the established strict street and civic-number checks. Expected central results after deployment: Venice 0/24 exterior photos and five official photo fallbacks; Bruges 8/24 exterior photos and seven official photo fallbacks, subject to provider result categories and live verification.

- [Hotel San Luca](https://www.hotelsanlucavenezia.it/en/location/), Calle dei Fabbri 4671. Website only. The official location confirms Calle dei Fabbri, San Marco 4671; the annex is a distinct building. No suitable reusable exterior.
- [Hotel Alcyone](https://bzarhotels.it/hotel/alcyone-hotel-venice/), Calle dei Fabbri 4712. Website only. The official hotel group and its official reservation site confirm the exact civic address; no suitable reusable exterior.
- [Hotel Al Codega](https://www.hotelalcodega.com/), Corte del Forno Vecio 4435. Website only. The hotel’s own map lists Corte del Forno Vecchio 4435. Preserve the documented Venetian street spelling and number.
- [Hotel Bella Venezia](https://www.bellaveneziahotel.it/location), Calle dei Fabbri 4710. Website only. Official directions confirm number 4710, separate from nearby Alcyone (4712). No suitable reusable exterior.
- [Malleberg](https://hotelmalleberg.be/location/), Hoogstraat 7. Website only. Official site confirms the historic house at Hoogstraat 7; no suitable reusable frontage found.
- [Die Swaene](https://www.dieswaene.be/en/), Steenhouwersdijk 2. Website only. Official address confirmed. The candidate heritage photograph covers buildings 2 and 3 without clear current hotel signage; do not attach it.
- [Botaniek](https://www.botaniek.be/en/contact), Waalsestraat 23. Website only. Official address confirmed. Archive photo is narrow (257 pixels original width) and not a suitable broad frontage.
- [Jan Brito](https://janbrito.com/contact), Freren Fonteinstraat 1. [Brugge Freren Fonteinstraat 1 - 116873 - onroerenderfgoed.jpg](https://commons.wikimedia.org/wiki/File:Brugge_Freren_Fonteinstraat_1_-_116873_-_onroerenderfgoed.jpg), Vanderhispallie, Eelkje, CC BY 4.0, 2009. Exact historic stepped-gable mansion façade, corroborated by Visit Bruges and the 2020 heritage brochure; 2009 image, not a guarantee of current signage.
- [The Black Swan Hotel](https://www.theblackswanhotel.com/contact), Riddersstraat 15. Website only. Official contact confirms number 15. Do not substitute neighboring historic façades.
- [Patritius](https://www.hotelpatritius.be/en/p/contact), Riddersstraat 11. [Brugge Ridderstraat 11 - 115638 - onroerenderfgoed.jpg](https://commons.wikimedia.org/wiki/File:Brugge_Ridderstraat_11_-_115638_-_onroerenderfgoed.jpg), Vanderhispallie, Eelkje, CC BY 4.0, 2009. Archive photo shows the historic neoclassical frontage and hotel signage. Official page confirms the 1832 mansion; additional 2017 coach-house rooms do not change the main building.
- [Heritage Hotel](https://www.hotel-heritage.com/location/), Niklaas Desparsstraat 11. [Niklaas Desparsstraat 11 Brügge.jpg](https://commons.wikimedia.org/wiki/File:Niklaas_Desparsstraat_11_Br%C3%BCgge.jpg), Ricardalovesmonuments, CC BY-SA 4.0, 2022. 2022 exterior with visible hotel signage and canopy; exact current official location plus heritage brochure confirm the building.
- [De Orangerie](https://hotelorangerie.be/), Kartuizerinnenstraat 10. [Bruges 20190109 042.jpg](https://commons.wikimedia.org/wiki/File:Bruges_20190109_042.jpg), Georges Seguin ( Okki ), CC BY-SA 4.0, 2019. Existing exact-address photo; provider omits the word Hotel. Restore the previously verified canal frontage, no new photograph acquired.
- [Pandhotel](https://pandhotel.com/), Pandreitje 16. Website only. Existing website-only record; provider uses one word. Archive image is largely obscured by foliage; retain official gallery link.

Additional verification: [Alcyone’s official reservation directions](https://alcyonehotelvenice.reserve-online.net/directions) and [Al Codega’s official map](https://www.hotelalcodega.com/wp-content/themes/cromo/mappa.htm) confirm exact civic numbers. [Visit Bruges Jan Brito listing](https://www.visitbruges.be/en/eat-and-sleep/accommodation/hotel-jan-brito), [Bruges 2020 heritage brochure](https://erfgoedbrugge.be/volumes/general/Open-Monumentendag/brochure-OMD-Brugge-2020.pdf), [Patritius history](https://www.hotelpatritius.be/en/), and [Heritage Hotel history](https://www.hotel-heritage.com/hotel-heritage/) verify the documented historic hotel buildings; the 2009 Jan Brito and Patritius photographs predate current operations or later remodelling and do not promise present-day appearance. [Die Swaene heritage record](https://inventaris.onroerenderfgoed.be/erfgoedobjecten/82162) identifies the neighbouring historic houses, but the reviewed photograph does not establish the current hotel frontage confidently. [The Pand Hotel official gallery](https://pandhotel.com/en/gallery/) remains the appropriate fallback. Venice civic-number-only provider addresses lack the verified street or district; no weaker match introduced. Residenza Goldoni official location lists 5232/5234 rather than provider 5243; Koffieboontje lists Hallestraat 4 rather than 12; Bourgoensch Hof official contact lists Wollestraat 35 while city tourism lists 39, and provider 37;39 is not independently confirmed. Huyze die Maene is a B&B rather than hotel. No new hotel permissions obtained, no generic substitute photographs.

## Naples and Rotterdam central directory reconciliation

On 21 December 2026 the staging directory returned 24 Naples results (zero credited exterior photos, zero official photo fallbacks, only five hotel-classified entries) and 24 Rotterdam results (two credited exterior photos, zero official photo fallbacks). The live Naples provider duplicates the locality (e.g. `80132 Naples Naples, Italy`); that specific locality alias is recognised without removing exact street and civic-number checks. Rotterdam adds the exact Marriott alias to its existing image; no new Commons photographs were approved. Eleven new website-only property records and the existing Chiaia record are matched. Expected post-deployment: Naples 0/24 exterior photos and five official photo fallbacks; Rotterdam 3/24 exterior photos and seven official photo fallbacks, subject to live verification.

- [MH Design Hotel](https://www.mhhotel.it/en/how-to-reach-us/), Via Chiaia 238. Website only. The operator describes eight rooms and reception at 238 and twelve further hotel rooms at 245; both civic numbers are verified. The provider postcode differs from the official 80121. Website-only; no generic palazzo image.
- [Hotel Matilde](https://www.matildehotel.com/en/get-in-touch/), Piazzetta Matilde Serao 7. Website only. Official contact explicitly identifies number 7 and first-floor unit 1; retain exact unit spelling when provided. No separate hotel frontage confirmed.
- [Luxury Art Resort Galleria Umberto I](https://www.artresortgalleriaumberto.com/en/resort-located-in-naples), Galleria Umberto I 83. Website only. The operator and Campania accommodation register identify Galleria Umberto I 83. The galleria is a shared cultural building, not a hotel frontage; no reusable photo approved.
- [Aparthotel Plebiscito](https://www.aparthotelplebiscito.eu/en/), Via Chiaia 79. Website only. Official address confirms Via Chiaia 79, 80121. No genuine licensed hotel frontage found.
- [Postillion](https://postillionhotels.com/en/rotterdam/), Meent 110. Website only. The operator confirms the Meent 110 hotel entrance separately from the Beursplein 37 convention entrance. Reviewed WTC rooftop/tower imagery lacked the hotel entrance; the older Meent-side photo predates hotel conversion and façade renovation.
- [Teleport hotel](https://rotterdam.teleporthotel.com/home/), Schiekade 730. Website only. The property is listed as a hotel and its official site confirms Schiekade 730 and private rooms as well as dormitories. No suitable reusable exterior.
- [Motto by Hilton Rotterdam City Centre](https://www.hilton.com/en/hotels/rtmblua-motto-rotterdam-city-centre/), Botersloot 125. Website only. Exact current Hilton page confirms Botersloot 125. No suitable reusable exterior.
- [easyHotel Rotterdam City Centre](https://www.easyhotel.com/nl/hotels/netherlands/rotterdam/rotterdam-city-centre), Westblaak 67. Website only. Exact chain property address confirmed. No suitable reusable exterior.
- [Emma Next](https://www.hotelemmanext.nl/en/), Eendrachtsplein 12. Website only. Official property identifies former Hotel Unplugged and confirms Eendrachtsplein 12. Do not confuse it with Hotel Emma on Nieuwe Binnenweg.
- [Maurits Apartments & Suites](https://www.mauritsapartments.nl/contact/), Mauritsweg 49. Website only. Provider labels it hotel; official site identifies apartments and suites at 49. Website-only for the exact accommodation; the archival street panorama predates the new business and does not isolate its frontage.
- [Rooms on Water](https://roomsonwater.nl/en/contact-us/), Wolfshoek 3. Website only. Official mini-hotel/group accommodation on a converted 1913 vessel at Wolfshoek 3. No independently identified licensed vessel photograph; do not use a generic boat.
- [Chiaia Hotel de Charme](https://www.hotelchiaja.it/en/), Via Chiaia 216. Website only. Existing website-only record now matches the observed duplicate locality field. The official address and regional register both verify number 216; provider postcode is 80132 while official postcode is 80121. No photo approved.
- [Marriott](https://www.marriott.com/en-us/hotels/rtmmn-rotterdam-marriott-hotel/overview/), Weena 686. [Millennium Tower aan het Weena in Rotterdam.jpg](https://commons.wikimedia.org/wiki/File:Millennium_Tower_aan_het_Weena_in_Rotterdam.jpg), Choinowski, CC BY-SA 4.0, 2020. Enable existing verified exterior through its exact live provider alias; require civic number even with a separated address. The 2020 photo shows the shared Millennium Tower building, not exclusively the hotel entrance.

Additional verification: [MH Hotel services](https://www.mhhotel.it/servizieofferte-2/) identifies both room premises, and [Campania accommodation register](https://www.regione.campania.it/sites/default/assets/asset/documents/elenco-delle-strutture-ricettive-della-campania-primo-quadrimestre.pdf) and [Chiaia official contact](https://www.hotelchiaia.it/en/contacts/) confirm Chiaia civic number but not provider postcode. [Hotel Matilde official contact](https://www.matildehotel.com/en/get-in-touch/) confirms the explicit apartment unit. [Postillion official contact](https://postillionhotels.com/en/contact/) distinguishes the hotel/convention addresses; [WTC façade renovation report](https://wtcrotterdam.com/en/news/facade-renovation-marks-the-start-of-visible-renovation-of-the-wtc-rotterdam-01-01-70) confirms the 2006 heritage photo predates refurbishment. [Marriott official page](https://www.marriott.com/en-us/hotels/rtmmn-rotterdam-marriott-hotel/overview/) confirms Weena 686. The [Grand Hotel Central 2020 exterior](<https://commons.wikimedia.org/wiki/File:Grand_Hotel_Central_Rotterdam_(2020).jpg>) was visually reviewed but rejected: [local December 2026 report](https://albrandswaardsdagblad.nl/Rotterdam%20%26%20Regio/grand-hotel-central-voorlopig-in-gebruik-als-kledingoutlet) identifies the former hotel building as a clothing outlet, and [closure report](https://www.boekuwhotel.nl/nederland/rotterdam/hotel-central-rotterdam/) dates the hotel closure to January 2026. Its old website returned 404 during review. Flag this stale provider listing for data cleanup rather than attaching a photo. [Bazar’s official homepage](https://hotelbazar.nl/) reports a temporary renovation closure and describes a restaurant; hotel operating status not independently confirmed. Hotel Emma’s listed site returned 503; no new curated website is provided and the similarly named Hotel Emma in San Antonio is not used. No generic hotel imagery, no new hotel permissions, no changes to upstream listing classifications or automatic removal.
