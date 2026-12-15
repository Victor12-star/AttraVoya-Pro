'use client';

import { useState } from 'react';

import { rememberRecentSearch } from '../../lib/recent-searches.js';
import { parseFlightDraft, parseStayDraft } from './travel-search-draft.js';

const COPY = {
  ar: {
    origin: 'رمز مطار المغادرة',
    destination: 'رمز مطار الوصول',
    departure: 'تاريخ المغادرة',
    returnDate: 'تاريخ العودة (اختياري)',
    adults: 'البالغون',
    children: 'أعمار الأطفال (بالأرقام 0-9، مفصولة بفواصل إنجليزية)',
    cabin: 'درجة السفر',
    economy: 'الاقتصادية',
    premium_economy: 'الاقتصادية الممتازة',
    business: 'رجال الأعمال',
    first: 'الدرجة الأولى',
    city: 'مدينة الوجهة',
    checkIn: 'تسجيل الوصول',
    checkOut: 'تسجيل المغادرة',
    rooms: 'الغرف',
    check: 'تحقق من تفاصيل السفر',
    valid: 'تفاصيل السفر صالحة. البحث المباشر غير متاح بعد.',
    invalid: 'تحقق من المطارات أو الوجهة والتواريخ وتفاصيل المسافرين.',
    notice: 'يتحقق هذا النموذج من بياناتك فقط. لا يعرض أسعارًا أو توفرًا أو حجوزات.',
    flightChildren: 'الأطفال من عمر سنتين إلى 17 سنة. أسعار الرضع غير مدعومة بعد.',
    stayChildren: 'الأطفال من عمر 0 إلى 17 سنة.',
  },
  en: {
    origin: 'Departure airport code',
    destination: 'Arrival airport code',
    departure: 'Departure date',
    returnDate: 'Return date (optional)',
    adults: 'Adults',
    children: 'Children ages (comma separated)',
    cabin: 'Cabin class',
    economy: 'Economy',
    premium_economy: 'Premium economy',
    business: 'Business',
    first: 'First class',
    city: 'Destination city',
    checkIn: 'Check-in',
    checkOut: 'Check-out',
    rooms: 'Rooms',
    check: 'Check travel details',
    valid: 'Travel details are valid. Live search is not available yet.',
    invalid: 'Check your airports or destination, dates and traveller details.',
    notice: 'This form only checks your details. No prices, availability or bookings are offered.',
    flightChildren: 'Children aged 2 to 17. Infant fares are not supported yet.',
    stayChildren: 'Children aged 0 to 17.',
  },
  sv: {
    origin: 'Avreseflygplatsens kod',
    destination: 'Ankomstflygplatsens kod',
    departure: 'Avresedatum',
    returnDate: 'Returdatum (valfritt)',
    adults: 'Vuxna',
    children: 'Barnens åldrar (kommaseparerade)',
    cabin: 'Kabinklass',
    economy: 'Ekonomi',
    premium_economy: 'Premiumekonomi',
    business: 'Business',
    first: 'Första klass',
    city: 'Destinationsstad',
    checkIn: 'Incheckning',
    checkOut: 'Utcheckning',
    rooms: 'Rum',
    check: 'Kontrollera reseuppgifter',
    valid: 'Reseuppgifterna är giltiga. Livesökning är ännu inte tillgänglig.',
    invalid: 'Kontrollera flygplatser eller destination, datum och resenärer.',
    notice: 'Formuläret kontrollerar endast uppgifter. Inga priser, rum eller bokningar erbjuds.',
    flightChildren: 'Barn mellan 2 och 17 år. Spädbarnspriser stöds ännu inte.',
    stayChildren: 'Barn mellan 0 och 17 år.',
  },
};

const CABINS = ['economy', 'premium_economy', 'business', 'first'];

/** Draft validation stays local. A sandbox host can receive a validated flight query. */
export function TravelSearchDraftForm({
  kind,
  locale = 'en',
  initial = /** @type {any} */ ({}),
  onRemember = /** @type {Function|undefined} */ (undefined),
  onFlightDraft = /** @type {Function | undefined} */ (undefined),
  now = /** @type {number|undefined} */ (undefined),
}) {
  const copy = COPY[locale] ?? COPY.en;
  const flight = kind === 'flight';
  const sandbox = flight && typeof onFlightDraft === 'function';
  const [status, setStatus] = useState('');

  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (name) => String(data.get(name) ?? '');
    const values = {
      origin: read('origin'),
      destination: read('destination'),
      departure: read('departure'),
      returnDate: read('returnDate'),
      adults: read('adults'),
      children: read('children'),
      cabin: read('cabin'),
      city: read('city'),
      checkIn: read('checkIn'),
      checkOut: read('checkOut'),
      rooms: read('rooms'),
    };
    const today = new Date(now ?? Date.now()).toISOString().slice(0, 10);
    const parsed = flight ? parseFlightDraft(values, today) : parseStayDraft(values, today);
    if (sandbox && parsed) {
      onFlightDraft(parsed);
      return;
    }
    if (parsed) {
      const label =
        'origin' in parsed
          ? [`${parsed.origin} → ${parsed.destination}`, parsed.departureDate, parsed.returnDate]
              .filter(Boolean)
              .join(' · ')
          : [parsed.city, parsed.checkIn, parsed.checkOut].join(' · ');
      try {
        rememberRecentSearch({
          type: flight ? 'FLIGHT' : 'ACCOMMODATION',
          label,
          criteria: parsed,
        });
        onRemember?.();
      } catch {
        // Storage may be disabled or full. Local validation still works.
      }
    }
    setStatus(parsed ? 'valid' : 'invalid');
  }

  return (
    <form className="travel-draft" onSubmit={submit} onChange={() => setStatus('')}>
      <p className="travel-draft__notice">
        {sandbox
          ? locale === 'sv'
            ? 'Testresa. Ingen bokning eller betalning.'
            : locale === 'ar'
              ? 'رحلة تجريبية فقط. لا توجد حجوزات أو مدفوعات.'
              : 'Test trip only. No bookings or payments.'
          : copy.notice}
      </p>
      <div className="travel-draft__fields">
        {flight ? (
          <>
            <label>
              {copy.origin}
              <input
                name="origin"
                defaultValue={initial?.origin ?? ''}
                placeholder="ARN"
                maxLength={3}
                required
              />
            </label>
            <label>
              {copy.destination}
              <input
                name="destination"
                defaultValue={initial?.destination ?? ''}
                placeholder="LHR"
                maxLength={3}
                required
              />
            </label>
            <label>
              {copy.departure}
              <input
                name="departure"
                defaultValue={initial?.departureDate ?? ''}
                type="date"
                required
              />
            </label>
            <label>
              {copy.returnDate}
              <input name="returnDate" defaultValue={initial?.returnDate ?? ''} type="date" />
            </label>
          </>
        ) : (
          <>
            <label>
              {copy.city}
              <input name="city" defaultValue={initial?.city ?? ''} maxLength={100} required />
            </label>
            <label>
              {copy.rooms}
              <input
                name="rooms"
                type="number"
                min={1}
                max={4}
                defaultValue={initial?.rooms ?? 1}
                required
              />
            </label>
            <label>
              {copy.checkIn}
              <input name="checkIn" defaultValue={initial?.checkIn ?? ''} type="date" required />
            </label>
            <label>
              {copy.checkOut}
              <input name="checkOut" defaultValue={initial?.checkOut ?? ''} type="date" required />
            </label>
          </>
        )}
        <label>
          {copy.adults}
          <input
            name="adults"
            type="number"
            min={1}
            max={flight ? 9 : 8}
            defaultValue={initial?.adults ?? 1}
            required
          />
        </label>
        <label>
          {copy.children}
          <input
            name="children"
            defaultValue={Array.isArray(initial?.childAges) ? initial.childAges.join(', ') : ''}
            placeholder="4, 8"
            maxLength={40}
          />
          <small>{flight ? copy.flightChildren : copy.stayChildren}</small>
        </label>
        {flight ? (
          <label>
            {copy.cabin}
            <select name="cabin" defaultValue={initial?.cabin ?? 'economy'}>
              {CABINS.map((cabin) => (
                <option key={cabin} value={cabin}>
                  {copy[cabin]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <button className="button button--dark" type="submit">
        {sandbox ? (locale === 'sv' ? 'Granska resan' : 'Review trip details') : copy.check}
      </button>
      <p role="status" aria-live="polite">
        {status ? copy[status] : ''}
      </p>
    </form>
  );
}
