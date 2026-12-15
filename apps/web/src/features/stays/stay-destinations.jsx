'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getTextDirection } from '@attravoya/localization';

import { getStayLandingCopy } from './stay-landing-copy.js';
import { StayPhoto } from './stay-photo.jsx';
import styles from './stay-landing.module.css';

export function StayDestinations({ cities, locale }) {
  const copy = getStayLandingCopy(locale);
  const rtl = getTextDirection(locale) === 'rtl';
  const PreviousIcon = rtl ? ChevronRight : ChevronLeft;
  const NextIcon = rtl ? ChevronLeft : ChevronRight;
  const track = useRef(/** @type {HTMLUListElement | null} */ (null));
  const [edges, setEdges] = useState({ start: true, end: false });
  const countries = new Intl.DisplayNames(locale, { type: 'region' });

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    function update() {
      if (!element) return;
      // In RTL layouts the logical scroll distance increases as scrollLeft becomes negative.
      // Clamp Safari overscroll so the edge controls remain accurate.
      const maximum = Math.max(0, element.scrollWidth - element.clientWidth);
      const position = rtl ? -element.scrollLeft : element.scrollLeft;
      const offset = Math.min(maximum, Math.max(0, position));
      const start = offset <= 1;
      const end = maximum - offset <= 1;
      const next = { start, end };
      setEdges((current) => (current.start === start && current.end === end ? current : next));
    }
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [rtl]);

  function move(direction) {
    const element = track.current;
    if (!element) return;
    // Native scrolling preserves touch, keyboard and reduced-motion behavior without autoplay.
    const left = direction * (rtl ? -1 : 1) * element.clientWidth;
    element.scrollBy({ left, behavior: 'instant' });
  }

  return (
    <section aria-labelledby="stay-destinations">
      <div className={styles.sectionHeading}>
        <h2 id="stay-destinations">{copy.destinations}</h2>
        <div className={styles.carouselActions}>
          <button
            type="button"
            aria-label={copy.previous}
            aria-controls="stay-destination-track"
            disabled={edges.start}
            onClick={() => move(-1)}
          >
            <PreviousIcon size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={copy.next}
            aria-controls="stay-destination-track"
            disabled={edges.end}
            onClick={() => move(1)}
          >
            <NextIcon size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
      <p className={styles.muted}>{copy.choose}</p>
      <ul
        className={styles.track}
        ref={track}
        id="stay-destination-track"
        dir={rtl ? 'rtl' : 'ltr'}
      >
        {cities.map(({ city, country, image }) => (
          <li key={`${city}-${country}`}>
            <Link
              className={styles.card}
              href={`/search?mode=accommodation&q=${encodeURIComponent(city)}`}
              prefetch={false}
            >
              <StayPhoto src={image} locale={locale} portrait />
              <span className={styles.destination}>
                <strong>{city}</strong>
                <span>{countries.of(country)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link className={styles.more} href="/search?mode=accommodation">
        {copy.more}
      </Link>
    </section>
  );
}
