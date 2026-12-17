'use client';

import { useState, useSyncExternalStore } from 'react';

import {
  clearRecentStays,
  recentStaysSnapshot,
  savedStayKey,
  subscribeSavedStays,
} from '../../lib/saved-stays.js';
import { savedStayDestination } from './saved-stays.jsx';

import { StayCollectionCard } from './stay-collection-card.jsx';
import styles from './stay-collection.module.css';

const COPY = {
  en: {
    title: 'Recently viewed accommodation',
    notice: 'History is stored on this device only. Check availability and prices again.',
    clear: 'Clear Stay history',
    explore: 'Explore accommodation in',
    reopen: 'Reopen property',
    error: 'Could not clear Stay history. Please try again.',
  },
  sv: {
    title: 'Senast visade boenden',
    notice: 'Historiken sparas på denna enhet. Kontrollera tillgänglighet och priser igen.',
    clear: 'Rensa boendehistorik',
    explore: 'Utforska boenden i',
    reopen: 'Öppna boendet igen',
    error: 'Det gick inte att rensa historiken. Försök igen.',
  },
  ar: {
    title: 'أماكن الإقامة التي شاهدتها مؤخرًا',
    notice: 'يُحفظ السجل على هذا الجهاز فقط. تحقق من التوفر والأسعار مرة أخرى.',
    clear: 'امسح سجل الإقامة',
    explore: 'استكشف أماكن الإقامة في',
    reopen: 'أعد فتح مكان الإقامة',
    error: 'تعذر مسح سجل الإقامة. حاول مرة أخرى.',
  },
};

// Display explicit property-view history from consent-gated local storage, not passive tracking.
export function RecentlyViewedStays({ locale }) {
  // Use the same change notifications as favourites to reflect clearing or consent withdrawal.
  const snapshot = useSyncExternalStore(subscribeSavedStays, recentStaysSnapshot, () => '[]');
  const rows = JSON.parse(snapshot);
  const [failed, setFailed] = useState(false);
  const copy = COPY[locale] ?? COPY.en;
  // Hide the history section when no retained records remain.
  if (!rows.length) return null;

  return (
    <section className={styles.collection} aria-labelledby="recent-stays-title">
      <h2 id="recent-stays-title">{copy.title}</h2>
      <p>{copy.notice}</p>
      <ul className={styles.list}>
        {rows.map((row) => {
          const href = savedStayDestination(row);
          const label = href.startsWith('/accommodation?')
            ? `${copy.reopen}: ${row.name}`
            : `${copy.explore} ${row.city}`;
          return (
            <StayCollectionCard
              key={savedStayKey(row)}
              row={row}
              href={href}
              label={label}
              locale={locale}
            />
          );
        })}
      </ul>
      {/* Clearing browsing history is independent of deleting saved favourites. */}
      <button
        type="button"
        className="button button--secondary"
        onClick={() => setFailed(!clearRecentStays())}
      >
        {copy.clear}
      </button>
      {failed ? <p role="status">{copy.error}</p> : null}
    </section>
  );
}
