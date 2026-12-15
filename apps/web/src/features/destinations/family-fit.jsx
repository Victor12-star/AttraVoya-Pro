'use client';

import { useState } from 'react';
import { Users } from 'lucide-react';

import { parseStayParty } from '../flights/travel-search-draft.js';
import { familyFitEvidence } from './family-fit.js';
import styles from './family-fit.module.css';

export function FamilyFit({ amenities, locale = 'en' }) {
  const sv = locale === 'sv';
  const [party, setParty] = useState({ adults: '2', children: '', rooms: '1' });
  const parsed = parseStayParty(party);
  const checks = familyFitEvidence(amenities);
  const guestCount = parsed ? parsed.adults + parsed.childAges.length : 0;
  const roomCount = parsed?.rooms ?? 0;
  const capacityNotice = sv ? 'Kapacitet ej bekräftad.' : 'Capacity not confirmed.';
  const reportedLabel = sv ? 'Uppges av leverantören' : 'Provider reported';
  const unknownLabel = sv ? 'Ej bekräftat' : 'Not confirmed';

  // The entered party stays in this component. It is not sent to the provider,
  // stored in a URL or treated as a room-capacity or availability confirmation.
  function change(field, value) {
    setParty((current) => ({ ...current, [field]: value }));
  }

  return (
    <section className={styles.panel} aria-labelledby="family-fit-title">
      <h3 id="family-fit-title">
        <Users size={20} aria-hidden="true" />
        Family Fit
      </h3>
      <p>
        {sv
          ? 'Planera för familjen och kontrollera uppgifterna med boendet före bokning.'
          : 'Plan for your family and confirm these details with the property before booking.'}
      </p>
      <div className={styles.fields}>
        <label>
          {sv ? 'Vuxna' : 'Adults'}
          <input
            type="number"
            min={1}
            max={8}
            value={party.adults}
            onChange={(event) => change('adults', event.target.value)}
          />
        </label>
        <label>
          {sv ? 'Rum' : 'Rooms'}
          <input
            type="number"
            min={1}
            max={4}
            value={party.rooms}
            onChange={(event) => change('rooms', event.target.value)}
          />
        </label>
        <label>
          {sv ? 'Barnens åldrar (kommaseparerade)' : 'Children’s ages (comma separated)'}
          <input
            value={party.children}
            maxLength={40}
            placeholder="4, 8"
            onChange={(event) => change('children', event.target.value)}
          />
        </label>
      </div>
      <p role="status" aria-live="polite">
        {parsed
          ? sv
            ? `Gäster: ${guestCount} · Rum: ${roomCount}. ${capacityNotice}`
            : `Guests: ${guestCount} · Rooms: ${roomCount}. ${capacityNotice}`
          : sv
            ? 'Ange 1–8 gäster, barn 0–17 år och 1–4 rum med minst en vuxen per rum.'
            : 'Enter 1–8 guests, children aged 0–17 and 1–4 rooms with at least one adult per room.'}
      </p>
      <dl className={styles.checks}>
        {checks.map(({ id, labels, status }) => (
          <div key={id}>
            <dt>{labels[sv ? 1 : 0]}</dt>
            <dd className={status === 'reported' ? styles.reported : styles.unknown}>
              {status === 'reported' ? reportedLabel : unknownLabel}
            </dd>
          </div>
        ))}
      </dl>
      <p className={styles.note}>
        {sv
          ? 'Ej bekräftat betyder inte att en tjänst saknas. Kontrollera även avgifter och villkor.'
          : 'Not confirmed does not mean unavailable. Check any extra charges and conditions.'}
      </p>
    </section>
  );
}
