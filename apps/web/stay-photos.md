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

## Accommodation card fallback photography

The directory and property detail use the existing category images above only when no usable provider photo remains. The localized illustrative label and missing-property-photo caption identify the image as a generic example, not the listed accommodation. Saved and recently viewed cards use a generic hotel-room example because device-local records retain identity rather than property media. Failed downloads show a neutral icon. Illustrative images never enter the property gallery, photo counts, saved records, pricing or availability evidence. No new image host or property-specific media lookup is added.

## Property-specific exterior photography

The directory no longer repeats stock bedrooms as property covers. Seven Stockholm-area candidates are matched by exact hotel name, street and city. Commons file author, licence and restrictions are checked before display. Other destinations use bounded Wikipedia exact-title and local proximity checks (100 m); only explicitly exterior-named JPEG candidates qualify. The photo source and licence are linked; the image is contained rather than cropped. The lookup is optional, uses public property names and does not send traveller details or coordinates. Unmatched properties, failed images and saved records without media display an honest neutral placeholder. Supplier galleries and official website links remain independent. Sources: Commons file titles in stay-exterior-photos.js; Comfort Hotel Xpress official page https://www.strawberryhotels.com/hotels/sweden/stockholm/comfort-hotel-xpress-stockholm-central/. No scraping or booking inventory is introduced. Actual rendering and coverage require staging verification.

### Additional reviewed sources (2026-12-17)

- [Haymarket by Scandic photograph](https://commons.wikimedia.org/wiki/File:Haymarket_by_Scandic_(hotel),_H%C3%B6torget,_Stockholm.jpg): Ssu, CC BY-SA 4.0; [official property page](https://www.scandichotels.com/en/hotels/haymarket-by-scandic), Hötorget 13–15.
- [Scandic Victoria Tower photograph](https://commons.wikimedia.org/wiki/File:Scandic_Victoria_Tower_juli_2022.jpg): Johannes Scherman, CC BY-SA 4.0; [official property page](https://www.scandichotels.com/en/hotels/scandic-victoria-tower), Arne Beurlings torg 3, Kista.

The individual source descriptions and licence pages were reviewed. Runtime metadata checks remain mandatory; the catalogue does not guarantee image download availability. Kista is accepted only for the corresponding reviewed property, and street names must match at a complete name boundary.
