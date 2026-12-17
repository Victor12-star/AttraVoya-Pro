# Museum and attraction photography

Editorial photographs from Unsplash and Wikimedia Commons. Commons images link directly to the file, creator credit and licence on each card. The layout crops previews to 16:9 without modifying the original files. A photograph may show an interior, exhibit or seasonal view. It does not confirm current exhibits, opening hours or availability.

- Vasamuseet — [Casper Hildebrand](https://unsplash.com/photos/a-model-of-a-pirate-ship-in-a-museum-OIFuyMjLFzU)
- Kungliga slottet — [Julia Taubitz](https://unsplash.com/photos/silver-throne-in-royal-palace-stockholm-iWeMV9mLQDM)
- Nobel Prize Museum — [Julia Taubitz](https://unsplash.com/photos/nobel-prize-museum-on-stortorget-in-stockholm-GrUDCXzcl8U)
- Tyska kyrkan — [Seric Burns](https://unsplash.com/photos/cobblestone-street-leading-to-a-tall-church-spire-wOTCxUNwxWA)
- Stockholms stadshus — [Siegfried Poepperl](https://unsplash.com/photos/stockholm-city-hall-rises-majestically-by-the-water-1EFHk6vDGeY)
- Stortorget — [Julia Taubitz](https://unsplash.com/photos/colourful-gabled-houses-in-stockholm-TxWmUHMWSMg)
- Fotografiska — [Anna Hunko](https://unsplash.com/photos/assorted-wall-photos-zxBJvSOPwtg)
- Kungsträdgården — [Danial Dezfouli](https://unsplash.com/photos/people-ice-skating-at-night-under-string-lights-UM9QeSUUU0o)
- Riddarholmskyrkan — [Raphael Andres](https://unsplash.com/photos/riddarholmen-church-spire-in-stockholm-3cwvFD-YPtk)
- Skansen — [Karl Hedin](https://unsplash.com/photos/a-group-of-wild-boars-standing-next-to-each-other-RqTersIjy-4)
- The British Museum — [Grant Ritchie](https://unsplash.com/photos/great-court-interior-p-4xI3UPCCY)
- Tower Bridge — [Jack White](https://unsplash.com/photos/tower-bridge-in-london-over-the-river-thames-HHkPsAU4oE8)
- Musée du Louvre — [Edoardo Bortoli](https://unsplash.com/photos/louvre-museum-pyramid-in-paris-7_9RPzNNljI)
- Tour Eiffel — [Melissa McGovern](https://unsplash.com/photos/the-eiffel-tower-in-paris-france-rFFFbCdWOy0)
- Big Ben — [Nomadic Julien](https://unsplash.com/photos/big-ben-london-IJL0bcnfFKM)
- Sagrada Família — [Jeffrey Eisen](https://unsplash.com/photos/sagrada-familia-basilica-in-barcelona-YFaHAmDSWzA)

## Find candidates worldwide

From the repository root run `node apps/web/scripts/discover-place-photos.mjs sv Postmuseum 59.323 18.069` with a Wikipedia language, local article name and public venue coordinates. The tool looks within 250 metres and returns exact title matches with JPEG candidates. Empty results may mean a different article title or missing imagery.

Review the linked Commons page for the actual venue or exhibit, image quality, reuse rights and required credits before adding any entry. No automatic publication or runtime queries. Test with `node --test apps/web/scripts/discover-place-photos.test.mjs`.

## Worldwide museum and beach cards

Curated photographs take priority. Remaining public venue names are looked up in batches using Wikipedia PageImages and coordinates. Location checks run in the browser within 350 metres of a museum or 1.2 kilometres of a beach. The app does not send traveller coordinates, dates or account details to Wikimedia. Wikimedia receives the browser request and venue titles.

The lookup accepts matching Commons JPEGs with creator metadata and a supported CC BY, CC BY-SA or CC0 licence. A lead image may show an exhibit or part of the site. Missing or ambiguous matches and service failures leave the normal card and available directions in place. These matches are automated and do not guarantee current conditions.

When available, the public city name is included to match articles such as “Museum (Sydney)” or “Museum, Sydney”. The same coordinate checks apply.

The lookup also accepts direct Wikipedia title redirects to whole articles. Section redirects are excluded. It checks up to two image candidates per venue in language order and keeps the first with supported credits and licence metadata.

Museum and beach results show a labelled category photograph while a match is unavailable or if its download fails. The illustrative images reuse credited Commons photographs and fall back to Unsplash ([beach](https://images.unsplash.com/photo-1507525428034-b723cf961d3e) or the British Museum interior). They do not identify the listed venue.

## Nightlife

Bars are the only nightlife category exposed in Things to Do. Automated bar photo matches use a 100 metre limit. When the 50-title request budget permits, the lookup also tries exact article titles ending in `(pub)` or `(bar)`, without relaxing the location or credit checks. Labelled Unsplash examples rotate by category and retry with a different example if the download fails. The shared nightclub photo configuration remains internal for compatibility.

- Bars — [Photo 1](https://images.unsplash.com/photo-1514933651103-005eec06c04b), [Photo 2](https://images.unsplash.com/photo-1572116469696-31de0f17cc34), [Photo 3](https://images.unsplash.com/photo-1551024709-8f23befc6f87), [Photo 4](https://images.unsplash.com/photo-1543007630-9710e4a00a20), [Photo 5](https://images.unsplash.com/photo-1470337458703-46ad1756a187), [Photo 6](https://images.unsplash.com/photo-1510812431401-41d2bd2722f3)
- Nightclubs — [Photo 1](https://images.unsplash.com/photo-1566737236500-c8ac43014a67), [Photo 2](https://images.unsplash.com/photo-1514525253161-7a46d19cd819), [Photo 3](https://images.unsplash.com/photo-1516450360452-9312f5e86fc7), [Photo 4](https://images.unsplash.com/photo-1492684223066-81342ee5ff30), [Photo 5](https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3), [Photo 6](https://images.unsplash.com/photo-1501386761578-eac5c94b800a)

If all remote image candidates fail on a museum, beach or bar card, a local 16:9 placeholder displays a translated photo-unavailable message. It makes no network request and does not claim to depict the venue. Directions and visitor links remain independent of photo availability.

## Experience category cover photographs

These Pexels photographs are illustrative category covers and are not verified photographs of individual destinations or venues. The source IDs are fixed in `experience-categories.jsx`. The app uses coordinate-checked licensed venue media when available and labels illustrative fallbacks. Pexels usage terms: https://www.pexels.com/license/.

| Category           | Original photo                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------- |
| Museums            | https://www.pexels.com/photo/art-exhibition-in-museum-16466048/                           |
| Beaches            | https://www.pexels.com/photo/aerial-view-of-turquoise-and-sandy-beach-4784228/            |
| Nature and parks   | https://www.pexels.com/photo/lush-green-park-with-pathway-and-pond-30186658/              |
| Sightseeing        | https://www.pexels.com/photo/tourists-at-the-eiffel-tower-in-paris-daytime-view-37405426/ |
| Family activities  | https://www.pexels.com/photo/family-relaxing-on-picnic-blanket-outdoors-30478360/         |
| Bars               | https://www.pexels.com/photo/city-buildings-during-nighttime-14471525/                    |
| Zoos and aquariums | https://www.pexels.com/photo/a-man-standing-inside-the-aquarium-4653534/                  |
| Outdoor picnics    | https://www.pexels.com/photo/picnic-in-a-park-16564695/                                   |

Discovery uses the documented Geoapify categories at https://apidocs.geoapify.com/docs/places/. Outdoor discovery currently covers picnic sites and barbecue areas; it is not a tour or activity inventory. No bookable tours, admission prices or availability are inferred from the directory.
