'use client';

import { ExternalLink, ImageOff } from 'lucide-react';
import { useState } from 'react';

import { getAccommodationPhotoCopy } from '../destinations/accommodation-photo-copy.js';
import { propertyWebsite } from '../destinations/stay-booking-transparency.jsx';
import { isApprovedMediaPath, isApprovedMediaSource } from './approved-stay-media.js';
import styles from './stay-illustrative-photo.module.css';

// Exterior photographs have a separate source and never become supplier gallery evidence.
/** @param {{credit?: any, name?: string, locale?: string, officialWebsite?: string|null, wide?: boolean, compact?: boolean}} props */
export function StayExteriorPhoto({
  credit = null,
  name = '',
  locale = 'en',
  officialWebsite = null,
  wide = false,
  compact = false,
}) {
  const copy = getAccommodationPhotoCopy(locale);
  const official = credit?.source === 'official';
  const file = credit && !official ? encodeURIComponent(credit.file) : '';
  let src = '';
  // Official media uses our reviewed local copy; Wikimedia keeps its existing attribution path.
  const approvedPath = official && isApprovedMediaPath(credit.assetPath);
  if (approvedPath && isApprovedMediaSource(credit.sourceUrl)) {
    src = credit.assetPath;
  } else if (credit && !official) {
    src = `https://upload.wikimedia.org/wikipedia/commons/thumb/${credit.directory}/${file}/960px-${file}`;
  }
  const [failedUrl, setFailedUrl] = useState('');
  const available = Boolean(src && failedUrl !== src);
  const zero = credit?.license === 'zero/1.0';
  // Only a reviewed property-specific HTTPS website can be offered as a photo fallback.
  // This is an external informational link, never a promise of available photos or checkout.
  const website = propertyWebsite(officialWebsite);

  return (
    <figure className={styles.figure} data-wide={wide} data-compact={compact}>
      <div className={styles.frame}>
        {available ? (
          <>
            {/* Use the licensed property photograph, not a generic bedroom image. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={`${name} — ${copy.categories.EXTERIOR}`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFailedUrl(src)}
            />
            <span className={styles.label}>{copy.categories.EXTERIOR}</span>
          </>
        ) : (
          <ImageOff size={28} aria-hidden="true" />
        )}
      </div>
      <figcaption className={styles.caption}>
        {available && official ? (
          <a href={credit.sourceUrl} target="_blank" rel="noopener noreferrer">
            {credit.author}
          </a>
        ) : available ? (
          <>
            <a
              href={`https://commons.wikimedia.org/wiki/File:${file}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {credit.author}
            </a>
            {' · '}
            <a
              href={`https://creativecommons.org/${zero ? 'publicdomain' : 'licenses'}/${credit.license}/`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {zero ? 'CC0 1.0' : `CC ${credit.license.toUpperCase().replace('/', ' ')}`}
            </a>
            {' · Wikimedia Commons'}
          </>
        ) : (
          <>
            <span>{copy.noPhotos}</span>
            {website?.secure ? (
              <a
                className={styles.websiteFallback}
                aria-label={`${copy.websitePhotos}: ${name}`}
                href={website.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {copy.websitePhotos}
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            ) : null}
          </>
        )}
      </figcaption>
    </figure>
  );
}
