import { getAccommodationPageCopy } from './accommodation-page-copy.js';
import styles from './compare-stays.module.css';

export const MAX_COMPARED_STAYS = 3;

export function compareStayCopy(locale) {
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
        notice: 'Priser och rumsvillkor är inte verifierade. Jämför samma datum och gäster hos leverantören.',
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
        notice: 'Prices and room conditions are not verified. Compare the same dates and guests with the supplier.',
        row: 'Feature',
      };
}

/**
 * Compare location evidence only. A directory result is not a room offer.
 * @param {{stays: any[], locale: string, formatDistance: (meters: number|null) => string|null, failedPhotoUrls: Set<string>|null, onRemove: (key: string) => void, onClear: () => void}} props
 */
export function CompareStays({ stays, locale, formatDistance, failedPhotoUrls, onRemove, onClear }) {
  const copy = compareStayCopy(locale);
  const accommodation = getAccommodationPageCopy(locale);
  const rows = [
    {
      label: accommodation.filterLabel,
      value: (stay) => accommodation.types[stay.accommodationType],
    },
    { label: copy.address, value: (stay) => stay.formattedAddress },
    { label: accommodation.distance, value: (stay) => formatDistance(stay.distanceMeters) },
    {
      label: copy.photos,
      value: (stay) => {
        const count = stay.photos.filter((photo) => !failedPhotoUrls?.has(photo.url)).length;
        return count ? String(count) : null;
      },
    },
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
                  {stays.map((stay) => (
                    <th scope="col" key={stay.key}>
                      {stay.name}
                      <button
                        className={styles.remove}
                        type="button"
                        onClick={() => onRemove(stay.key)}
                      >
                        {copy.remove}: {stay.name}
                      </button>
                    </th>
                  ))}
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
