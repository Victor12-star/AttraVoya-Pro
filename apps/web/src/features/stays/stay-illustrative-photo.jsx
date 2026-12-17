'use client';

import { ImageOff } from 'lucide-react';
import { useState } from 'react';

import { getAccommodationPhotoCopy } from '../destinations/accommodation-photo-copy.js';
import { stayCategories } from './stay-catalog.js';
import styles from './stay-illustrative-photo.module.css';

// Use only the existing curated category assets, not an arbitrary supplier or user URL.
export function illustrativeStayImage(type) {
  return (
    stayCategories.find((category) => category.type && category.type === type)?.image ??
    stayCategories.find((category) => category.id === 'hotel')?.image
  );
}

// These images are never property evidence or members of a real property gallery.
/** @param {{type?: string|null, locale?: string, wide?: boolean, compact?: boolean}} props */
export function StayIllustrativePhoto({ type = null, locale = 'en', wide = false, compact = false }) {
  const copy = getAccommodationPhotoCopy(locale);
  const url = illustrativeStayImage(type);
  const [failedUrl, setFailedUrl] = useState('');
  const available = Boolean(url && failedUrl !== url);

  return (
    <figure className={styles.figure} data-wide={wide} data-compact={compact}>
      <div className={styles.frame}>
        {available ? (
          <>
            {/* The curated remote image is decorative; its visible caption explains its provenance. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailedUrl(url ?? '')}
            />
            <span className={styles.label}>{copy.illustrative}</span>
          </>
        ) : (
          <ImageOff size={28} aria-hidden="true" />
        )}
      </div>
      <figcaption className={styles.caption}>
        <span>{copy.noPhotos}</span>
        {available ? <span> · Pexels</span> : null}
      </figcaption>
    </figure>
  );
}
