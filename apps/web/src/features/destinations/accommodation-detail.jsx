import { ImageOff, Images, MapPin } from 'lucide-react';

import { getAccommodationPageCopy } from './accommodation-page-copy.js';
import { getAccommodationPhotoCopy } from './accommodation-photo-copy.js';
import styles from './accommodation-detail.module.css';
import { FamilyFit } from './family-fit.jsx';

/**
 * Presentation only: the parent supplies normalized provider photos and owns
 * the existing gallery and failed-photo state. Never substitute stock imagery.
 * @param {{stay: any, photos: any[], locale?: string, onOpenGallery: (trigger: HTMLButtonElement) => void, onPhotoError: (url: string) => void}} props
 */
export function AccommodationDetail({ stay, photos, locale = 'en', onOpenGallery, onPhotoError }) {
  const copy = getAccommodationPageCopy(locale);
  const photoCopy = getAccommodationPhotoCopy(locale);
  const visiblePhotos = photos.slice(0, 3);
  const type = stay.accommodationType ? copy.types[stay.accommodationType] : null;

  return (
    <section className={styles.detail} aria-labelledby="property-detail-title">
      <header>
        <span className="eyebrow">{copy.eyebrow}</span>
        <h2 id="property-detail-title">{stay.name}</h2>
        {type ? <p>{type}</p> : null}
        {stay.formattedAddress ? (
          <p className={styles.address}>
            <MapPin size={18} aria-hidden="true" />
            {stay.formattedAddress}
          </p>
        ) : null}
      </header>
      {visiblePhotos.length ? (
        <>
          <div className={styles.mosaic} data-count={visiblePhotos.length}>
            {visiblePhotos.map((photo) => (
              <div className={styles.frame} key={photo.key}>
                {/* Provider media URLs have already been validated by the directory. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={
                    photo.alt ?? photoCopy.categories[photo.category] ?? photoCopy.categories.OTHER
                  }
                  loading="lazy"
                  decoding="async"
                  onError={() => onPhotoError(photo.url)}
                />
                {photo.attribution || photo.provider ? (
                  <span className={styles.credit}>{photo.attribution ?? photo.provider}</span>
                ) : null}
              </div>
            ))}
          </div>
          <button
            className="button button--secondary"
            type="button"
            onClick={(event) => onOpenGallery(event.currentTarget)}
          >
            <Images size={18} aria-hidden="true" />
            {photoCopy.viewPhotos} ({photos.length})
          </button>
        </>
      ) : (
        <div className={styles.empty} role="note">
          <ImageOff size={28} aria-hidden="true" />
          <span>{photoCopy.noPhotos}</span>
        </div>
      )}
      <p className={styles.notice}>{copy.dataNotice}</p>
      <FamilyFit key={stay.key ?? stay.name} amenities={stay.amenities} locale={locale} />
      {stay.website ? (
        <a
          className="button button--secondary"
          href={stay.website}
          target="_blank"
          rel="noopener noreferrer"
        >
          {copy.website}
        </a>
      ) : null}
    </section>
  );
}
