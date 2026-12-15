'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { StayPhoto } from './stay-photo.jsx';
import styles from './stay-landing.module.css';

export function StayDestinations({ cities, locale }) {
  const sv = locale === 'sv';
  const track = useRef(/** @type {HTMLUListElement | null} */ (null));
  const [edges, setEdges] = useState({ start: true, end: false });
  const countries = new Intl.DisplayNames(locale, { type: 'region' });

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    function update() {
      if (!element) return;
      const remaining = element.scrollWidth - element.clientWidth - element.scrollLeft;
      setEdges({ start: element.scrollLeft <= 1, end: remaining <= 1 });
    }
    update();
    element.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    return () => {
      element.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, []);

  function move(direction) {
    const element = track.current;
    if (!element) return;
    // Native scrolling preserves touch, keyboard and reduced-motion behavior without autoplay.
    element.scrollBy({ left: direction * element.clientWidth, behavior: 'instant' });
  }

  return (
    <section aria-labelledby="stay-destinations">
      <div className={styles.sectionHeading}>
        <h2 id="stay-destinations">{sv ? 'Populära resmål' : 'Popular destinations'}</h2>
        <div className={styles.carouselActions}>
          <button
            type="button"
            aria-label={sv ? 'Föregående resmål' : 'Previous destinations'}
            aria-controls="stay-destination-track"
            disabled={edges.start}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={sv ? 'Nästa resmål' : 'Next destinations'}
            aria-controls="stay-destination-track"
            disabled={edges.end}
            onClick={() => move(1)}
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
      <p className={styles.muted}>
        {sv
          ? 'Välj ett resmål för att upptäcka boenden och aktiviteter.'
          : 'Choose a destination to explore accommodation and local activities.'}
      </p>
      <ul className={styles.track} ref={track} id="stay-destination-track">
        {cities.map(({ city, country, image }) => (
          <li key={`${city}-${country}`}>
            <Link
              className={styles.card}
              href={`/search?mode=explore&q=${encodeURIComponent(city)}`}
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
      <Link className={styles.more} href="/destinations">
        {sv ? 'Utforska fler resmål' : 'Explore more destinations'}
      </Link>
    </section>
  );
}
