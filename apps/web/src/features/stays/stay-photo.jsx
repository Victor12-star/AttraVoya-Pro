'use client';

import Image from 'next/image';
import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import { getStayLandingCopy } from './stay-landing-copy.js';
import styles from './stay-landing.module.css';

export function StayPhoto({ src, hero = false, portrait = false, locale = 'en' }) {
  // Scope failure state to the actual image source. Reused cards must not
  // carry a previous photograph's failure into a replacement image.
  return <StayPhotoFrame key={src} src={src} hero={hero} portrait={portrait} locale={locale} />;
}

function StayPhotoFrame({ src, hero, portrait, locale }) {
  const [failed, setFailed] = useState(false);
  const frame = hero ? styles.heroPhoto : portrait ? styles.portrait : styles.photo;
  return (
    <div className={frame}>
      {failed ? (
        <div className={styles.photoFallback}>
          <ImageOff size={28} aria-hidden="true" />
          <span>{getStayLandingCopy(locale).photoUnavailable}</span>
        </div>
      ) : (
        <Image
          src={src}
          alt=""
          fill
          sizes={hero ? '(max-width: 1200px) 100vw, 1180px' : '(max-width: 600px) 50vw, 300px'}
          className={styles.image}
          priority={hero}
          unoptimized={src.startsWith('https://images.unsplash.com/')}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
