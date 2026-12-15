// Pexels stock imagery is for inspiration only, never for a real property listing.
// Source photo IDs and license are recorded in stay-photos.md.
const stock = (id, width = 800) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;

export const stayHero = stock(17260711, 1600);

export const stayCategories = [
  { id: 'hotel', labels: ['Hotels', 'Hotell'], image: stock(19889107), type: 'HOTEL' },
  {
    id: 'apartment',
    labels: ['Apartments', 'Lägenheter'],
    image: stock(6588599),
    type: 'SHORT_TERM_RENTAL',
  },
  { id: 'resort', labels: ['Resorts', 'Resorter'], image: stock(17520813) },
  { id: 'villa', labels: ['Villas', 'Villor'], image: stock(6532190) },
  {
    id: 'guesthouse',
    labels: ['Guesthouses', 'Pensionat'],
    image: stock(19966750),
    type: 'GUEST_HOUSE',
  },
  { id: 'cabin', labels: ['Cabins', 'Stugor'], image: stock(10530007), type: 'COTTAGE' },
  { id: 'hostel', labels: ['Hostels', 'Vandrarhem'], image: stock(4907199), type: 'HOSTEL' },
  {
    id: 'camping',
    labels: ['Camping and glamping', 'Camping och glamping'],
    image: stock(5364965),
  },
  { id: 'all-inclusive', labels: ['All-inclusive', 'All inclusive'], image: stock(33191055) },
];

export const stayInspiration = [
  { id: 'africa', labels: ['African accommodation', 'Boenden i Afrika'], image: stock(4300118) },
  {
    id: 'budget',
    labels: ['Budget-friendly stay ideas', 'Prisvärda boendeidéer'],
    image: stock(5710699),
  },
  {
    id: 'family',
    labels: ['Family beach escapes', 'Strandsemester med familjen'],
    image: '/images/family-beach-780.webp',
  },
];
