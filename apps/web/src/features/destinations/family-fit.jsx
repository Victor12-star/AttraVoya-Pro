'use client';

import { useState } from 'react';
import { Users } from 'lucide-react';

import { parseStayParty } from '../flights/travel-search-draft.js';
import { familyFitEvidence } from './family-fit.js';
import styles from './family-fit.module.css';

const COPY = {
  en: {
    guests: 'Guests',
    roomCount: 'Rooms',
    capacity: 'Capacity not confirmed.',
    reported: 'Provider reported',
    unknown: 'Not confirmed',
    intro: 'Plan for your family and confirm these details with the property before booking.',
    adults: 'Adults',
    rooms: 'Rooms',
    children: 'Children’s ages (comma separated)',
    invalid: 'Enter 1–8 guests, children aged 0–17 and 1–4 rooms with at least one adult per room.',
    note: 'Not confirmed does not mean unavailable. Check any extra charges and conditions.',
  },
  sv: {
    guests: 'Gäster',
    roomCount: 'Rum',
    capacity: 'Kapacitet ej bekräftad.',
    reported: 'Uppges av leverantören',
    unknown: 'Ej bekräftat',
    intro: 'Planera för familjen och kontrollera uppgifterna med boendet före bokning.',
    adults: 'Vuxna',
    rooms: 'Rum',
    children: 'Barnens åldrar (kommaseparerade)',
    invalid: 'Ange 1–8 gäster, barn 0–17 år och 1–4 rum med minst en vuxen per rum.',
    note: 'Ej bekräftat betyder inte att en tjänst saknas. Kontrollera även avgifter och villkor.',
  },
  ar: {
    guests: 'النزلاء',
    roomCount: 'الغرف',
    capacity: 'سعة الغرفة غير مؤكدة.',
    reported: 'وفقًا لبيانات المزوّد',
    unknown: 'غير مؤكد',
    intro: 'خطط لإقامة عائلتك وتحقق من هذه التفاصيل مع مكان الإقامة قبل الحجز.',
    adults: 'البالغون',
    rooms: 'الغرف',
    children: 'أعمار الأطفال (بالأرقام 0-9، مفصولة بفواصل إنجليزية)',
    invalid:
      'أدخل 1–8 نزلاء، وأعمار الأطفال من 0 إلى 17 سنة، و1–4 غرف مع بالغ واحد على الأقل في كل غرفة.',
    note: 'عدم التأكيد لا يعني أن الخدمة غير متاحة. تحقق أيضًا من الرسوم الإضافية والشروط.',
  },
};

const ARABIC_CHECKS = {
  occupancy: 'الحد الأقصى لعدد النزلاء في الغرفة',
  beds: 'ترتيب الأسرّة',
  connecting: 'غرف متصلة',
  extra: 'أسرّة إضافية',
  family: 'غرفة عائلية',
  crib: 'سرير أطفال',
  kitchen: 'مطبخ',
  breakfast: 'الإفطار متاح',
  included: 'الإفطار مشمول',
  pool: 'مسبح',
  playground: 'ملعب للأطفال',
  access: 'دخول دون درجات',
};

export function FamilyFit({ amenities, locale = 'en' }) {
  const sv = locale === 'sv';
  const copy = COPY[locale] ?? COPY.en;
  const [party, setParty] = useState({ adults: '2', children: '', rooms: '1' });
  const parsed = parseStayParty(party);
  const checks = familyFitEvidence(amenities);
  const guestCount = parsed ? parsed.adults + parsed.childAges.length : 0;
  const roomCount = parsed?.rooms ?? 0;
  const capacityNotice = copy.capacity;
  const reportedLabel = copy.reported;
  const unknownLabel = copy.unknown;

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
      <p>{copy.intro}</p>
      <div className={styles.fields}>
        <label>
          {copy.adults}
          <input
            type="number"
            min={1}
            max={8}
            value={party.adults}
            onChange={(event) => change('adults', event.target.value)}
          />
        </label>
        <label>
          {copy.rooms}
          <input
            type="number"
            min={1}
            max={4}
            value={party.rooms}
            onChange={(event) => change('rooms', event.target.value)}
          />
        </label>
        <label>
          {copy.children}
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
          ? `${copy.guests}: ${guestCount} · ${copy.roomCount}: ${roomCount}. ${capacityNotice}`
          : copy.invalid}
      </p>
      <dl className={styles.checks}>
        {checks.map(({ id, labels, status }) => (
          <div key={id}>
            <dt>{locale === 'ar' ? ARABIC_CHECKS[id] : labels[sv ? 1 : 0]}</dt>
            <dd className={status === 'reported' ? styles.reported : styles.unknown}>
              {status === 'reported' ? reportedLabel : unknownLabel}
            </dd>
          </div>
        ))}
      </dl>
      <p className={styles.note}>{copy.note}</p>
    </section>
  );
}
