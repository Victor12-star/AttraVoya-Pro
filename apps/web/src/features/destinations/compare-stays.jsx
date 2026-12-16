import { getAccommodationPageCopy } from './accommodation-page-copy.js';
import { getAccommodationPhotoCopy } from './accommodation-photo-copy.js';
import styles from './compare-stays.module.css';

// Bound side-by-side comparisons to three properties for a manageable layout.
export const MAX_COMPARED_STAYS = 3;

// Keep comparison labels and uncertainty notices consistent across supported languages.
export function compareStayCopy(locale) {
  if (locale === 'ar') {
    return {
      title: 'قارن أماكن الإقامة',
      select: 'قارن',
      clear: 'امسح المقارنة',
      remove: 'إزالة',
      hint: 'اختر مكانين أو ثلاثة للإقامة من نتائج البحث نفسها.',
      unknown: 'غير مؤكد',
      address: 'العنوان',
      photos: 'صور الإقامة المتاحة',
      price: 'السعر الإجمالي',
      capacity: 'سعة الغرفة',
      availability: 'التوفر',
      notice: 'تحقق من الأسعار والشروط للتواريخ والنزلاء أنفسهم.',
      row: 'الخاصية',
    };
  }
  return locale === 'sv'
    ? {
        title: 'Jämför boenden',
        select: 'Jämför',
        clear: 'Rensa jämförelse',
        remove: 'Ta bort',
        hint: 'Välj två eller tre boenden från samma sökresultat.',
        unknown: 'Ej bekräftat',
        address: 'Adress',
        photos: 'Tillgängliga boendebilder',
        price: 'Totalpris',
        capacity: 'Rumskapacitet',
        availability: 'Tillgänglighet',
        notice: 'Kontrollera priser och villkor för samma datum och gäster.',
        row: 'Egenskap',
      }
    : {
        title: 'Compare stays',
        select: 'Compare',
        clear: 'Clear comparison',
        remove: 'Remove',
        hint: 'Select two or three properties from the same search results.',
        unknown: 'Not confirmed',
        address: 'Address',
        photos: 'Available property photos',
        price: 'Total price',
        capacity: 'Room capacity',
        availability: 'Availability',
        notice: 'Confirm prices and conditions for the same dates and guests.',
        row: 'Feature',
      };
}

/**
 * Compare location evidence only. A directory result is not a room offer.
 * @param {{stays: any[], locale: string, formatDistance: (meters: number|null) => string|null, failedPhotoUrls: Set<string>|null, onRemove: (key: string) => void, onClear: () => void, onThumbnailError?: (event: {currentTarget: HTMLImageElement}, photo: any) => void}} props
 */
export function CompareStays({
  stays,
  locale,
  formatDistance,
  failedPhotoUrls,
  onRemove,
  onClear,
  onThumbnailError,
}) {
  const copy = compareStayCopy(locale);
  const accommodation = getAccommodationPageCopy(locale);
  const types = accommodation.types;
  const photoCopy = getAccommodationPhotoCopy(locale);
  // Describe each comparison row with a value extractor; missing values use the unknown label.
  const rows = [
    { label: accommodation.filterLabel, value: (stay) => types[stay.accommodationType] },
    { label: copy.address, value: (stay) => stay.formattedAddress },
    { label: accommodation.distance, value: (stay) => formatDistance(stay.distanceMeters) },
    {
      label: copy.photos,
      value: (stay) => {
        const count = stay.photos.filter((photo) => !failedPhotoUrls?.has(photo.url)).length;
        return count ? String(count) : null;
      },
    },
    // A directory result cannot establish an actual room price, capacity or availability.
    { label: copy.price, value: () => null },
    { label: copy.capacity, value: () => null },
    { label: copy.availability, value: () => null },
  ];

  return (
    <section className={styles.panel} aria-labelledby="compare-stays-title">
      <div className={styles.heading}>
        <h2 id="compare-stays-title">{copy.title}</h2>
        <button className="button button--secondary" type="button" onClick={onClear}>
          {copy.clear}
        </button>
      </div>
      <p role="status">
        {stays.length} / {MAX_COMPARED_STAYS} · {copy.hint}
      </p>
      {/* A single selection remains removable; the comparison table needs multiple properties. */}
      {stays.length === 1 ? (
        <button type="button" onClick={() => onRemove(stays[0].key)}>
          {copy.remove}: {stays[0].name}
        </button>
      ) : (
        <>
          {/* Allow keyboard users to scroll the wide comparison on narrow screens. */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <div className={styles.scroll} role="region" aria-label={copy.title} tabIndex={0}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{copy.row}</th>
                  {stays.map((stay) => {
                    // Use the same normalized media and failed-photo set as the property cards.
                    const photo = stay.photos.find((item) => !failedPhotoUrls?.has(item.url));
                    return (
                      <th scope="col" key={stay.key}>
                        {stay.name}
                        {photo ? (
                          <figure className={styles.preview} key={photo.key}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo.thumbnailUrl}
                              alt={photo.alt ?? photoCopy.categories[photo.category]}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={(event) => onThumbnailError?.(event, photo)}
                            />
                            {photo.attribution || photo.provider ? (
                              <figcaption>{photo.attribution ?? photo.provider}</figcaption>
                            ) : null}
                          </figure>
                        ) : (
                          <span className={styles.noPhoto}>{photoCopy.noPhotos}</span>
                        )}
                        <button
                          className={styles.remove}
                          type="button"
                          onClick={() => onRemove(stay.key)}
                        >
                          {copy.remove}: {stay.name}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    {stays.map((stay) => (
                      <td key={stay.key}>{row.value(stay) ?? copy.unknown}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>{copy.notice}</p>
        </>
      )}
    </section>
  );
}
