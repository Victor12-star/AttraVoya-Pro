'use client';

import { useState } from 'react';
import { DIRECTORY_TYPES } from './accommodation-discovery.js';
import { getAccommodationPageCopy } from './accommodation-page-copy.js';
import { recommendStays, SMART_AMENITIES } from './smart-stay.js';
import styles from './smart-stay.module.css';

const COPY = {
  en: {
    reported: 'Provider reported',
    unknown: 'Not confirmed',
    intro: 'Choose preferences to discover properties in the current results.',
    type: 'Preferred property type',
    preferences: 'Preferences',
    near: 'Near the search centre',
    empty: 'No evidence-backed matches. Unknown information does not mean unavailable.',
    distance: 'from the search centre',
    explore: 'Explore',
    notice: 'No price, room or availability guarantee. Preferences are not saved.',
  },
  sv: {
    reported: 'Uppges av leverantören',
    unknown: 'Ej bekräftat',
    intro: 'Välj önskemål för att hitta boenden i de aktuella resultaten.',
    type: 'Önskad boendetyp',
    preferences: 'Önskemål',
    near: 'Nära sökningens utgångspunkt',
    empty: 'Inga styrkta träffar. Okända uppgifter betyder inte att en tjänst saknas.',
    distance: 'från sökningens utgångspunkt',
    explore: 'Utforska',
    notice: 'Ingen pris-, rums- eller tillgänglighetsgaranti. Önskemålen sparas inte.',
  },
  ar: {
    reported: 'وفقًا لبيانات المزوّد',
    unknown: 'غير مؤكد',
    intro: 'اختر تفضيلاتك للعثور على أماكن إقامة ضمن النتائج الحالية.',
    type: 'نوع الإقامة المفضّل',
    preferences: 'التفضيلات',
    near: 'بالقرب من نقطة انطلاق البحث',
    empty: 'لا توجد نتائج مطابقة مدعومة بالبيانات. عدم توفر المعلومات لا يعني أن الخدمة غير متاحة.',
    distance: 'من نقطة انطلاق البحث',
    explore: 'استكشف',
    notice: 'لا يوجد ضمان للسعر أو الغرف أو التوفر. لا تُحفظ تفضيلاتك.',
  },
};

// Collect temporary preferences and explain matches using the current directory results.
export function SmartStay({ stays, locale = 'en', onView }) {
  const text = COPY[locale] ?? COPY.en;
  const labelIndex = locale === 'ar' ? 2 : locale === 'sv' ? 1 : 0;
  const copy = getAccommodationPageCopy(locale);
  // Preferences live in component state and are not written to persistent storage.
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('');
  const [near, setNear] = useState(false);
  const [amenities, setAmenities] = useState(/** @type {string[]} */ ([]));
  // Delegate ranking to the pure recommendation function instead of requesting another search.
  const rows = recommendStays(stays, { type, amenities, near });
  const selected = type || near || amenities.length > 0;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const reported = text.reported;
  const unknown = text.unknown;

  return (
    <section className={styles.panel} aria-label="Smart Stay">
      <button
        className="button button--secondary"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Smart Stay
      </button>
      {open ? (
        <>
          <p>{text.intro}</p>
          <label className={styles.field}>
            {text.type}
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="">{copy.allTypes}</option>
              {DIRECTORY_TYPES.map((value) => (
                <option key={value} value={value}>
                  {copy.types[value]}
                </option>
              ))}
            </select>
          </label>
          <fieldset className={styles.preferences}>
            <legend>{text.preferences}</legend>
            <label>
              <input
                type="checkbox"
                checked={near}
                onChange={(event) => setNear(event.target.checked)}
              />
              {text.near}
            </label>
            {SMART_AMENITIES.map((item) => (
              <label key={item.code}>
                <input
                  type="checkbox"
                  checked={amenities.includes(item.code)}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setAmenities((current) =>
                      checked
                        ? [...current, item.code]
                        : current.filter((value) => value !== item.code),
                    );
                  }}
                />
                {item.labels[labelIndex]}
              </label>
            ))}
          </fieldset>
          {/* Announce changed recommendations and distinguish reported evidence from unknowns. */}
          <div aria-live="polite">
            {selected && !rows.length ? <p>{text.empty}</p> : null}
            {rows.length ? (
              <ul className={styles.results}>
                {rows.map((row) => (
                  <li key={row.stay.key}>
                    <strong>{row.stay.name}</strong>
                    {row.type ? <p>{copy.types[row.type]}</p> : null}
                    {near && row.distance !== null ? (
                      <p>
                        {number.format(row.distance / 1000)} km · {text.distance}
                      </p>
                    ) : null}
                    {row.matches.length ? (
                      <p>
                        {reported}: {row.matches.map((item) => item.labels[labelIndex]).join(', ')}
                      </p>
                    ) : null}
                    {row.unknown.length ? (
                      <p>
                        {unknown}: {row.unknown.map((item) => item.labels[labelIndex]).join(', ')}
                      </p>
                    ) : null}
                    <button
                      className="button button--secondary"
                      type="button"
                      onClick={() => onView(row.stay.key)}
                    >
                      {text.explore}: {row.stay.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <p>{text.notice}</p>
        </>
      ) : null}
    </section>
  );
}
