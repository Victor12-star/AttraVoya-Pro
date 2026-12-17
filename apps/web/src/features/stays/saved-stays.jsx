'use client';

import { useState, useSyncExternalStore } from 'react';
import { Heart } from 'lucide-react';

import {
  savedStayKey,
  savedStayRecord,
  savedStaysSnapshot,
  subscribeSavedStays,
  toggleSavedStay,
} from '../../lib/saved-stays.js';

import { buildDestinationContextHref } from '../destinations/destination-route.js';
import { parseStayPropertySelection } from '../destinations/stay-property-selection.js';

import { StayCollectionCard } from './stay-collection-card.jsx';
import styles from './stay-collection.module.css';

const COPY = {
  en: {
    title: 'Saved accommodation',
    save: 'Save stay',
    remove: 'Remove saved stay',
    empty: 'No saved accommodation on this device.',
    notice: 'Saved on this device only. Prices and availability must be checked again.',
    consent: 'Enable preference storage in cookie settings to save accommodation.',
    error: 'Could not update saved accommodation. Please try again.',
    limit: 'Remove a saved stay before adding another (maximum 30).',
    explore: 'Explore accommodation in',
    reopen: 'Reopen property',
  },
  sv: {
    title: 'Sparade boenden',
    save: 'Spara boende',
    remove: 'Ta bort sparat boende',
    empty: 'Inga sparade boenden på den här enheten.',
    notice: 'Sparas endast på den här enheten. Kontrollera priser och tillgänglighet igen.',
    consent: 'Tillåt preferenslagring i cookieinställningarna för att spara boenden.',
    error: 'Det gick inte att uppdatera sparade boenden. Försök igen.',
    limit: 'Ta bort ett sparat boende innan du lägger till ett nytt (max 30).',
    explore: 'Utforska boenden i',
    reopen: 'Öppna boendet igen',
  },
  ar: {
    title: 'أماكن الإقامة المحفوظة',
    save: 'احفظ مكان الإقامة',
    remove: 'أزل مكان الإقامة المحفوظ',
    empty: 'لا توجد أماكن إقامة محفوظة على هذا الجهاز.',
    notice: 'الحفظ على هذا الجهاز فقط. يجب التحقق من الأسعار والتوفر مرة أخرى.',
    consent: 'فعّل تخزين التفضيلات في إعدادات ملفات تعريف الارتباط لحفظ أماكن الإقامة.',
    error: 'تعذر تحديث أماكن الإقامة المحفوظة. حاول مرة أخرى.',
    limit: 'أزل مكان إقامة محفوظًا قبل إضافة آخر (الحد الأقصى 30).',
    explore: 'استكشف أماكن الإقامة في',
    reopen: 'أعد فتح مكان الإقامة',
  },
};

// Subscribe to local storage changes and use an empty server snapshot during rendering.
function useSavedStays() {
  const snapshot = useSyncExternalStore(subscribeSavedStays, savedStaysSnapshot, () => '[]');
  return JSON.parse(snapshot);
}

// Save controls appear only for properties with a valid, persistable supplier identity.
export function SaveStayButton({ stay, destination, locale }) {
  const rows = useSavedStays();
  const [status, setStatus] = useState('');
  const copy = COPY[locale] ?? COPY.en;
  const record = savedStayRecord(stay, destination);
  if (!record) return null;
  // Derive the pressed state from the current collection, not a separate optimistic flag.
  const saved = rows.some((row) => savedStayKey(row) === savedStayKey(record));
  const label = saved ? copy.remove : copy.save;
  return (
    <div>
      <button
        type="button"
        className="button button--secondary"
        aria-label={`${label}: ${record.name}`}
        aria-pressed={saved}
        onClick={() => setStatus(toggleSavedStay(record))}
      >
        <Heart size={16} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} />
        {label}
      </button>
      {status && status !== 'success' ? <p role="status">{copy[status]}</p> : null}
    </div>
  );
}

// Reopen through fresh directory results when an exact identity and search centre are available.
export function savedStayDestination(row) {
  const identity = parseStayPropertySelection(row.provider, row.externalId);
  if (identity && Number.isFinite(row.latitude) && Number.isFinite(row.longitude)) {
    const href = buildDestinationContextHref('/accommodation', {
      name: row.city,
      countryCode: row.country,
      latitude: row.latitude,
      longitude: row.longitude,
    });
    const params = new URLSearchParams({
      propertyProvider: identity.provider,
      propertyId: identity.externalId,
    });
    return `${href}&${params}`;
  }

  // Older records without coordinates fall back to a safe destination search.
  const query = encodeURIComponent(`${row.city}, ${row.country}`);
  return `/search?mode=accommodation&q=${query}`;
}

// Present device-local favourites and their remove controls without claiming current prices.
export function SavedStays({ locale }) {
  const rows = useSavedStays();
  const [status, setStatus] = useState('');
  const copy = COPY[locale] ?? COPY.en;
  return (
    <section className={styles.collection} aria-labelledby="saved-stays-title">
      <h2 id="saved-stays-title">{copy.title}</h2>
      <p>{copy.notice}</p>
      {rows.length ? (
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
              >
                <button
                  type="button"
                  className="button button--secondary"
                  aria-label={`${copy.remove}: ${row.name}`}
                  onClick={() => setStatus(toggleSavedStay(row))}
                >
                  {copy.remove}
                </button>
              </StayCollectionCard>
            );
          })}
        </ul>
      ) : (
        <p className={styles.empty}>{copy.empty}</p>
      )}
      {status && status !== 'success' ? <p role="status">{copy[status]}</p> : null}
    </section>
  );
}
