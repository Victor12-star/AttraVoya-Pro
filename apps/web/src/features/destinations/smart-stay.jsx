'use client';

import { useState } from 'react';
import { DIRECTORY_TYPES } from './accommodation-discovery.js';
import { getAccommodationPageCopy } from './accommodation-page-copy.js';
import { recommendStays, SMART_AMENITIES } from './smart-stay.js';
import styles from './smart-stay.module.css';

export function SmartStay({ stays, locale = 'en', onView }) {
  const sv = locale === 'sv';
  const copy = getAccommodationPageCopy(locale);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState('');
  const [near, setNear] = useState(false);
  const [amenities, setAmenities] = useState(/** @type {string[]} */ ([]));
  const rows = recommendStays(stays, { type, amenities, near });
  const selected = type || near || amenities.length > 0;
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const reported = sv ? 'Uppges av leverantören' : 'Provider reported';
  const unknown = sv ? 'Ej bekräftat' : 'Not confirmed';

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
          <p>
            {sv
              ? 'Välj önskemål för att hitta boenden i de aktuella resultaten.'
              : 'Choose preferences to discover properties in the current results.'}
          </p>
          <label className={styles.field}>
            {sv ? 'Önskad boendetyp' : 'Preferred property type'}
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
            <legend>{sv ? 'Önskemål' : 'Preferences'}</legend>
            <label>
              <input
                type="checkbox"
                checked={near}
                onChange={(event) => setNear(event.target.checked)}
              />
              {sv ? 'Nära sökningens utgångspunkt' : 'Near the search centre'}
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
                {item.labels[sv ? 1 : 0]}
              </label>
            ))}
          </fieldset>
          <div aria-live="polite">
            {selected && !rows.length ? (
              <p>
                {sv
                  ? 'Inga styrkta träffar. Okända uppgifter betyder inte att en tjänst saknas.'
                  : 'No evidence-backed matches. Unknown information does not mean unavailable.'}
              </p>
            ) : null}
            {rows.length ? (
              <ul className={styles.results}>
                {rows.map((row) => (
                  <li key={row.stay.key}>
                    <strong>{row.stay.name}</strong>
                    {row.type ? <p>{copy.types[row.type]}</p> : null}
                    {near && row.distance !== null ? (
                      <p>
                        {number.format(row.distance / 1000)} km ·{' '}
                        {sv ? 'från sökningens utgångspunkt' : 'from the search centre'}
                      </p>
                    ) : null}
                    {row.matches.length ? (
                      <p>
                        {reported}: {row.matches.map((item) => item.labels[sv ? 1 : 0]).join(', ')}
                      </p>
                    ) : null}
                    {row.unknown.length ? (
                      <p>
                        {unknown}: {row.unknown.map((item) => item.labels[sv ? 1 : 0]).join(', ')}
                      </p>
                    ) : null}
                    <button
                      className="button button--secondary"
                      type="button"
                      onClick={() => onView(row.stay.key)}
                    >
                      {sv ? 'Utforska' : 'Explore'}: {row.stay.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <p>
            {sv
              ? 'Ingen pris-, rums- eller tillgänglighetsgaranti. Önskemålen sparas inte.'
              : 'No price, room or availability guarantee. Preferences are not saved.'}
          </p>
        </>
      ) : null}
    </section>
  );
}
