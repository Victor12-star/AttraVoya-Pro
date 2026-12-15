'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';

import {
  clearRecentStays,
  recentStaysSnapshot,
  savedStayKey,
  subscribeSavedStays,
} from '../../lib/saved-stays.js';
import { savedStayDestination } from './saved-stays.jsx';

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

export function RecentlyViewedStays({ locale }) {
  const snapshot = useSyncExternalStore(subscribeSavedStays, recentStaysSnapshot, () => '[]');
  const rows = JSON.parse(snapshot);
  const [failed, setFailed] = useState(false);
  const copy = COPY[locale] ?? COPY.en;
  if (!rows.length) return null;

  return (
    <section aria-labelledby="recent-stays-title">
      <h2 id="recent-stays-title">{copy.title}</h2>
      <p>{copy.notice}</p>
      <ul>
        {rows.map((row) => (
          <li key={savedStayKey(row)}>
            <strong>{row.name}</strong>
            <p>{`${row.city}, ${row.country}`}</p>
            <Link href={savedStayDestination(row)} prefetch={false}>
              {savedStayDestination(row).startsWith('/accommodation?')
                ? `${copy.reopen}: ${row.name}`
                : `${copy.explore} ${row.city}`}
            </Link>
          </li>
        ))}
      </ul>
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
