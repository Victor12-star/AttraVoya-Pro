import { useState } from 'react';
import { parseTotal, TripEstimate } from './nearby-stay-comparison.jsx';
import { fixedNights, tripMoney } from './stay-budget-options.jsx';
import { partySize } from './traveller-costs.jsx';
import styles from './candidate-evidence-section.module.css';

// Only mounted for snapshots validated against the selected brief and currency.
export function TripComparison({ snapshot, brief, locale }) {
  const [fare, setFare] = useState('');
  const [room, setRoom] = useState('');
  const policy = snapshot?.evaluation.evaluationPolicy;
  if (!policy || snapshot.evaluation.budgetFit === 'NOT_EVALUATED') return null;
  const find = (category) => snapshot.evidence.collected.find((item) => item.category === category);
  const flight = find('FLIGHTS'),
    stay = find('ACCOMMODATION');
  if (!flight || !stay) return null;
  const sv = locale === 'sv';
  const cents = (v) => BigInt(v.replace('.', ''));
  const range = policy.totalEvidenceRange;
  const combined = (field) => cents(flight[field]) + cents(stay[field]);
  const people = partySize(brief?.travellers);
  const otherCosts = {
    people,
    low: cents(range.amountMin) - combined('amountMin'),
    high: cents(range.amountMax) - combined('amountMax'),
    spendable: cents(policy.spendableBudget),
  };
  const limit = otherCosts.spendable - otherCosts.high;
  const money = tripMoney(locale, policy.currencyCode);
  const nights = fixedNights(brief?.dates);
  const ages = people ? brief.travellers.childrenAges : [];
  const flightPrice = parseTotal(fare),
    stayPrice = parseTotal(room);
  const invalid = (fare !== '' && !flightPrice) || (room !== '' && !stayPrice);
  return (
    <div className={styles.quote}>
      <strong>
        {sv ? 'Flyg och boende' : 'Flights and stay'} · {money(combined('amountMin'))} –{' '}
        {money(combined('amountMax'))}
      </strong>
      <p>
        {limit > 0n
          ? sv
            ? `Sikta på högst ${money(limit)} för båda om övriga kostnader når sina övre gränser.`
            : `Aim for at most ${money(limit)} combined if other costs reach their upper estimates.`
          : sv
            ? 'Se över övriga kostnader innan du väljer flyg och boende.'
            : 'Review other costs first. Their upper estimates leave no room for flights and accommodation.'}
      </p>
      <details>
        <summary>{sv ? 'Jämför egna priser' : 'Check your own quotes'}</summary>
        <p>
          {sv
            ? 'Ange totalpriser för hela gruppen med bagage, skatter och avgifter. Uppgifterna sparas inte.'
            : 'Enter group totals including baggage, taxes and fees. These entries are not saved.'}
        </p>
        <p>
          {nights
            ? `${brief.dates.fixedDeparture.slice(0, 10)} – ${brief.dates.fixedReturn.slice(0, 10)} · ${nights} ${sv ? (nights === 1 ? 'natt' : 'nätter') : nights === 1 ? 'night' : 'nights'}`
            : sv
              ? 'Använd samma datum för båda priserna.'
              : 'Use the same dates for both quotes.'}
        </p>
        {ages.length > 0 && (
          <p>
            {sv ? 'Barnens åldrar' : 'Children’s ages'} · {ages.join(', ')}.{' '}
            {sv
              ? 'Kontrollera barnpriser och hur många som får bo i rummet.'
              : 'Confirm child fares and room occupancy.'}{' '}
            {ages.some((age) => age < 2) &&
              (sv
                ? 'Kontrollera även spädbarnsavgifter och sittplatser.'
                : 'Check infant fees and seating too.')}
          </p>
        )}
        <label>
          {sv ? 'Alla flygresor' : 'All flights'} ({policy.currencyCode})
          <input
            inputMode="decimal"
            value={fare}
            onChange={(event) => setFare(event.target.value)}
          />
        </label>
        <label>
          {sv ? 'Alla rum och nätter' : 'All rooms and nights'} ({policy.currencyCode})
          <input
            inputMode="decimal"
            value={room}
            onChange={(event) => setRoom(event.target.value)}
          />
        </label>
        <div role="status">
          {invalid ? (
            <p>
              {sv
                ? 'Ange positiva belopp med högst två decimaler.'
                : 'Enter positive amounts with up to two decimal places.'}
            </p>
          ) : flightPrice > 0n && stayPrice > 0n ? (
            <TripEstimate
              total={flightPrice + stayPrice}
              otherCosts={otherCosts}
              sv={sv}
              money={money}
            />
          ) : null}
        </div>
        <small>
          {sv
            ? 'Dina priser ersätter flyg och boende i kalkylen. Tillgängligheten är inte bekräftad.'
            : 'Your quotes replace the flight and stay estimates. Availability is unconfirmed.'}
        </small>
      </details>
    </div>
  );
}
