'use client';

import { useEffect, useState } from 'react';
import { z } from 'zod';

import { parseSandboxFlightReview } from './flight-sandbox-review-contract.js';
import { SandboxPassengerForm } from './sandbox-passenger-form.jsx';
import { parseSandboxStayReview } from './stay-quote-review-contract.js';
import { SandboxStayBookingReview } from './stay-sandbox-booking-review.jsx';
import { StayPriceComparison } from './stay-price-comparison.jsx';
import { TravelAlternatives } from './travel-alternatives.jsx';
import styles from './travel-sandbox-results.module.css';

const COPY = {
  en: {
    title: 'Flight price review',
    notice: 'Test review only. No reservation or payment can be made.',
    invalid: 'This flight review is unavailable. Select a current flight again.',
    previous: 'Previously selected test fare',
    total: 'Refreshed test fare',
    changed: 'The fare has changed since selection.',
    unchanged: 'The fare has not changed.',
    optional: 'Additional baggage and other services are not included in the refreshed fare.',
    expiry: 'Review expires',
    local: 'Local times',
    unavailable: 'Availability and booking are not confirmed.',
  },
  sv: {
    title: 'Granska flygpriset',
    notice: 'Endast testgranskning. Ingen bokning eller betalning kan göras.',
    invalid: 'Flyggranskningen är inte tillgänglig. Välj ett aktuellt flyg igen.',
    previous: 'Tidigare valt testpris',
    total: 'Uppdaterat testpris',
    changed: 'Priset har ändrats sedan valet.',
    unchanged: 'Priset har inte ändrats.',
    optional: 'Extra bagage och andra tillägg ingår inte i det uppdaterade flygpriset.',
    expiry: 'Granskningen gäller till',
    local: 'Lokala tider',
    unavailable: 'Tillgänglighet och bokning är inte bekräftade.',
  },
};

// Use elapsed time so a review left open cannot keep displaying expired quotes.
export function useReviewClock(now) {
  const [clock, setClock] = useState(() => ({ start: Date.now(), initial: now, current: now }));
  useEffect(() => {
    function tick() {
      setClock((previous) => ({
        ...previous,
        current: Math.max(previous.current, previous.initial + Date.now() - previous.start),
      }));
    }
    const timer = setInterval(tick, 1000);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, []);
  return Number.isFinite(now) ? Math.max(now, clock.current) : NaN;
}

/** Isolated sandbox review. No checkout or durable passenger storage. */
export function SandboxFlightReview({
  response,
  selected,
  now,
  locale = 'en',
  validateDraft,
  saveItinerary = /** @type {Function|undefined} */ (undefined),
  onChoose = /** @type {Function | undefined} */ (undefined),
  alternatives = /** @type {{ flights?: unknown[], stays?: unknown[], stayPrices?: unknown[] } | null} */ (
    null
  ),
  stay = /** @type {{ response: unknown, selected: unknown, reviewReference: string } | null} */ (
    null
  ),
}) {
  const copy = locale === 'sv' ? COPY.sv : COPY.en;
  const current = useReviewClock(now);
  const review = parseSandboxFlightReview(response, selected, current);
  const quote = matchedStay(stay, review, current);
  if (!review) return <p role="status">{copy.invalid}</p>;

  return (
    <section className={styles.card} aria-label={copy.title}>
      <h2>{copy.title}</h2>
      <p className={styles.notice}>{copy.notice}</p>
      {review.slices.map((slice, index) => (
        <div className={styles.group} key={index}>
          {slice.segments.map((segment, position) => (
            <div className={styles.segment} key={position}>
              <h3>
                {segment.origin} → {segment.destination}
              </h3>
              <p>{segment.operatingCarrier}</p>
              <p>
                {copy.local}: {segment.departingAt} – {segment.arrivingAt}
              </p>
            </div>
          ))}
        </div>
      ))}
      <p>
        {copy.previous}: {review.previousTotalAmount} {review.currency}
      </p>
      <p className={styles.price}>
        {copy.total}:{' '}
        <strong>
          {review.totalAmount} {review.currency}
        </strong>
      </p>
      <p role="status">{review.priceChanged ? copy.changed : copy.unchanged}</p>
      <p>{copy.optional}</p>
      {Number.isInteger(response.passengerCount) &&
        response.passengerCount >= 1 &&
        response.passengerCount <= 9 && (
          <p>
            {locale === 'sv' ? 'Resenärer' : 'Travelers'}: {response.passengerCount}
          </p>
        )}
      {stay &&
        (quote ? (
          <SandboxStayBookingReview
            response={stay.response}
            selected={stay.selected}
            now={current}
            locale={locale}
          />
        ) : (
          <p role="status">
            {locale === 'sv'
              ? 'Välj ett aktuellt boende med samma valuta och resedatum.'
              : 'Select a current stay matching this flight, currency and travel dates.'}
          </p>
        ))}
      <Baggage
        key={review.reviewReference}
        comparison={{
          onChoose,
          saveItinerary,
          alternatives,
          now: current,
          flight: response,
          stay: quote ? stay : null,
        }}
        review={review}
        passengerCount={response.passengerCount}
        quote={quote}
        options={response.baggageOptions}
        validateDraft={validateDraft}
        sv={locale === 'sv'}
      />
      <p className={styles.muted}>
        {copy.expiry}: {review.reviewReferenceExpiresAt}
      </p>
      <p>{copy.unavailable}</p>
    </section>
  );
}

const money = z.string().regex(/^[0-9]{1,14}\.[0-9]{2}$/);
const option = z.object({
  optionIndex: z.number().int(),
  unitAmount: money,
  currency: z.enum(['GBP', 'EUR', 'SEK', 'USD']),
  maximumQuantity: z.number().int().min(1).max(20),
  passengerPositions: z.array(z.number().int().min(1).max(9)).min(1).max(9),
  segmentPositions: z.array(z.number().int().positive()).min(1).max(16),
});

function price(cents) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

const projection = z.object({
  basis: z.enum(['HYPOTHETICAL_TEST_FLIGHT', 'RECORDED_SPEND_PLUS_TEST_FLIGHT']),
  currency: z.string(),
  flightTotal: money,
  stayAllowance: z.object({ protectedReserve: money }).optional(),
  remainingSpendable: money,
  aboveSpendable: money,
  aboveTotal: money,
});

function scopes(item) {
  return item.passengerPositions.flatMap((person) =>
    item.segmentPositions.map((leg) => [person, leg].join(':')),
  );
}

function StayBudget({ budget, quote, sv }) {
  if (!budget || budget.basis !== 'RECORDED_SPEND_PLUS_TEST_FLIGHT') return null;
  if (!budget.stayAllowance) {
    return (
      <p>
        {sv
          ? 'Kontrollera registrerade boendekostnader innan du lägger till boendet.'
          : 'Check recorded accommodation expenses before adding this stay to the budget.'}
      </p>
    );
  }
  const cents = (value) => BigInt(value.replace('.', ''));
  const reserve = cents(budget.stayAllowance.protectedReserve);
  const previousGap = cents(budget.aboveSpendable);
  const available = cents(budget.remainingSpendable);
  if (cents(budget.aboveTotal) !== (previousGap > reserve ? previousGap - reserve : 0n)) {
    return null;
  }
  const balance = available - previousGap - cents(quote.totalAmount);
  if (balance < -9007199254740991n) return null;
  const currency = quote.currency;
  return (
    <section>
      <h3>
        {sv
          ? 'Budget med flyg, valt bagage och boende'
          : 'Budget with flight, selected bags and stay'}
      </h3>
      <p>
        {sv ? 'Kvar efter reserv och boende' : 'Remaining after reserve and stay'}:{' '}
        {price(balance > 0n ? balance : 0n)} {currency}
      </p>
      {balance < 0n && (
        <>
          <p>
            {sv ? 'Minska kostnaderna med minst' : 'Reduce costs by at least'} {price(-balance)}{' '}
            {currency} {sv ? 'för att skydda reserven.' : 'to protect the reserve.'}
          </p>
          {-balance > reserve && (
            <p>
              {sv ? 'Över totalbudgeten med boende' : 'Above total budget with stay'}:{' '}
              {price(-balance - reserve)} {currency}
            </p>
          )}
          {available > 0n ? (
            <p>
              {sv
                ? 'Jämför boenden med ett totalpris på högst'
                : 'Compare stays with a full-stay price of at most'}{' '}
              {price(available)} {currency}.
            </p>
          ) : (
            <p>
              {sv
                ? 'Jämför andra flygdatum och se över bagagevalet innan du väljer boende.'
                : 'Compare flight dates and review optional bags before choosing a stay.'}
            </p>
          )}
        </>
      )}
      <p>
        {sv
          ? 'Endast registrerade utgifter och testpriser ingår. Obetalda kostnader och eventuella tillägg ingår inte.'
          : 'Includes recorded spending and test quotes only. Outstanding commitments and extra charges are excluded.'}
      </p>
    </section>
  );
}

export function matchedStay(stay, review, now) {
  if (!stay || !review) return null;
  const parsed = parseSandboxStayReview(stay.response, stay.selected, now);
  const quote = parsed?.quote;
  const arrival = review.slices[0].segments.at(-1).arrivingAt.slice(0, 10);
  const departure = review.slices[1]?.segments[0].departingAt.slice(0, 10);
  if (
    !quote ||
    stay.reviewReference !== review.reviewReference ||
    quote.currency !== review.currency ||
    quote.checkIn !== arrival ||
    (departure && quote.checkOut !== departure) ||
    !money.safeParse(quote.totalAmount).success
  ) {
    return null;
  }
  return quote;
}

function StaySubtotal({ quote, total, sv, budget, baseOnly = false }) {
  const combined = total + BigInt(quote.totalAmount.replace('.', ''));
  if (combined > 9007199254740991n) return null;
  return (
    <div aria-live="polite">
      <p>
        {sv ? 'Boende' : 'Stay'}: {quote.totalAmount} {quote.currency}
      </p>
      <strong>
        {baseOnly
          ? sv
            ? 'Flyg och boende utan extra bagage'
            : 'Flight and stay excluding extra baggage'
          : sv
            ? 'Flyg, valt bagage och boende'
            : 'Flight, selected bags and stay'}
        : {price(combined)} {quote.currency}
      </strong>
      <p>
        {sv
          ? 'Delsumma för två testpriser. Kontrollera avgifter och depositioner separat.'
          : 'Subtotal of two test quotes. Check fees and deposits separately.'}
      </p>
      <StayBudget budget={budget} quote={quote} sv={sv} />
    </div>
  );
}

function Baggage({ review, options, sv, validateDraft, passengerCount = 1, quote, comparison }) {
  const [budget, setBudget] = useState(
    /** @type {import('zod').infer<typeof projection> | null} */ (null),
  );
  const [status, setStatus] = useState('idle');
  const [saveReference, setSaveReference] = useState('');
  const [receipt, setReceipt] = useState('');
  const [quantities, setQuantities] = useState({});
  const choices = (
    <>
      {status === 'verified' && !receipt && (
        <StayPriceComparison
          rows={comparison.alternatives?.stayPrices}
          budget={budget}
          now={comparison.now}
          sv={sv}
        />
      )}
      <TravelAlternatives {...comparison} sv={sv} budget={status === 'verified' ? budget : null} />
    </>
  );
  const stayReference = comparison.stay?.response.itineraryReference;
  async function save() {
    if (receipt || !saveReference || status !== 'verified') return;
    setReceipt('pending');
    try {
      const result = await comparison.saveItinerary({ reference: saveReference, stayReference });
      if (
        result?.status !== 'DRAFT_SAVED' ||
        result.mode !== 'TEST' ||
        result.bookable !== false ||
        result.itemCount !== (stayReference ? 2 : 1)
      ) {
        throw new Error('Save unavailable');
      }
      setReceipt(stayReference ? 'both' : 'flight');
    } catch {
      setReceipt('failed');
    }
  }
  const action = receipt ? (
    <p role="status">
      {receipt === 'pending'
        ? sv
          ? 'Sparar…'
          : 'Saving…'
        : receipt === 'failed'
          ? sv
            ? 'Kontrollera resan innan du försöker igen.'
            : 'Check your itinerary before trying again.'
          : receipt === 'both'
            ? sv
              ? 'Flyg och boende sparades som utkast. Ingen bokning.'
              : 'Flight and stay saved as drafts. No reservation made.'
            : sv
              ? 'Flyget sparades som utkast. Ingen bokning.'
              : 'Flight saved as a draft. No reservation made.'}
    </p>
  ) : status === 'verified' &&
    saveReference &&
    typeof comparison.saveItinerary === 'function' &&
    (!quote || stayReference) ? (
    <button type="button" onClick={save}>
      {quote
        ? sv
          ? 'Spara flyg och boende som utkast'
          : 'Save flight and stay as drafts'
        : sv
          ? 'Spara flyg som utkast'
          : 'Save flight as draft'}
    </button>
  ) : null;
  const absent = options == null || (Array.isArray(options) && !options.length);
  const party = comparison.flight.party;
  const form =
    party !== undefined && typeof validateDraft === 'function' && status === 'idle' ? (
      <SandboxPassengerForm
        party={party}
        count={passengerCount}
        review={review}
        now={comparison.now}
        sv={sv}
        onValidate={checkDraft}
      />
    ) : null;
  if (absent) {
    return (
      <>
        {quote && money.safeParse(review.totalAmount).success && (
          <>
            <p>
              {sv ? 'Priser för extra bagage saknas.' : 'Extra baggage prices are unavailable.'}
            </p>
            <StaySubtotal
              quote={quote}
              total={BigInt(review.totalAmount.replace('.', ''))}
              sv={sv}
              budget={null}
              baseOnly
            />
          </>
        )}
        {form}
        {status === 'checking' && <p role="status">{sv ? 'Kontrollerar…' : 'Checking…'}</p>}
        {status === 'verified' && (
          <p role="status">{sv ? 'Resenärer kontrollerade.' : 'Passengers validated.'}</p>
        )}
        {status === 'failed' && (
          <p role="alert">{sv ? 'Uppdatera flygpriset.' : 'Refresh the flight price.'}</p>
        )}
        {action}
        {choices}
      </>
    );
  }
  const parsed = z.array(option).min(1).max(200).safeParse(options);
  const legs = review.slices.flatMap((slice) => slice.segments);
  if (!parsed.success || !money.safeParse(review.totalAmount).success) return null;
  if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > 9) return null;
  const covered = new Set();
  const baggageSelections = /** @type {{optionIndex:number,quantity:number}[]} */ ([]);
  let extra = 0n;
  for (const [index, item] of parsed.data.entries()) {
    const positions = item.segmentPositions;
    if (
      item.passengerPositions.some((position) => position > passengerCount) ||
      new Set(item.passengerPositions).size !== item.passengerPositions.length ||
      item.optionIndex !== index ||
      item.currency !== review.currency ||
      positions.some((position) => position > legs.length) ||
      new Set(positions).size !== positions.length
    ) {
      return null;
    }
    const count = quantities[index] ?? 0;
    if (!count) continue;
    if (count > item.maximumQuantity || scopes(item).some((p) => covered.has(p))) return null;
    baggageSelections.push({ optionIndex: index, quantity: count });
    scopes(item).forEach((p) => covered.add(p));
    extra += BigInt(item.unitAmount.replace('.', '')) * BigInt(count);
  }
  const total = BigInt(review.totalAmount.replace('.', '')) + extra;
  if (total > 9007199254740991n) return null;

  // The host supplies the authenticated request. Reviews are single use.
  async function checkDraft(passengers = undefined) {
    if (status !== 'idle') return;
    setStatus('checking');
    try {
      const result = await validateDraft({
        reference: review.reviewReference,
        ...(passengers ? { passengers } : {}),
        ...(absent ? {} : { baggageSelections }),
      });
      if (
        typeof result?.itineraryReference === 'string' &&
        /^[A-Za-z0-9_-]{43}$/.test(result.itineraryReference)
      ) {
        setSaveReference(result.itineraryReference);
      }
      const preview = result?.baggagePreview;
      const accepted =
        result?.mode === 'TEST' &&
        result.bookable === false &&
        result.passengerCount === passengerCount &&
        result.validationStatus === 'DRAFT_VALIDATED' &&
        (!passengers ||
          (result.adults === party.adults && result.children === party.childAges.length));
      if (absent) {
        setStatus(accepted && !preview ? 'verified' : 'failed');
        return;
      }
      const valid =
        accepted &&
        preview?.mode === 'TEST' &&
        preview.bookable === false &&
        preview.availabilityGuaranteed === false &&
        preview.currency === review.currency &&
        preview.fareTotal === review.totalAmount &&
        preview.selectedServiceCount === baggageSelections.length &&
        preview.selectedBaggageTotal === price(extra) &&
        preview.previewTotal === price(total);
      const impact = projection.safeParse(result?.budgetPreview);
      if (
        valid &&
        impact.success &&
        impact.data.currency === review.currency &&
        impact.data.flightTotal === price(total) &&
        BigInt(impact.data.aboveTotal.replace('.', '')) <=
          BigInt(impact.data.aboveSpendable.replace('.', '')) &&
        (impact.data.aboveSpendable === '0.00' || impact.data.remainingSpendable === '0.00')
      ) {
        setBudget(impact.data);
      }
      setStatus(valid ? 'verified' : 'failed');
    } catch {
      setStatus('failed');
    }
  }
  if (status === 'failed') {
    return <p role="alert">{sv ? 'Uppdatera flygpriset.' : 'Refresh the flight price.'}</p>;
  }
  return (
    <>
      {' '}
      <fieldset disabled={status !== 'idle'}>
        <legend>{sv ? 'Extra bagage' : 'Extra baggage'}</legend>
        {parsed.data.map((item, index) => {
          const count = quantities[index] ?? 0;
          const routes = item.segmentPositions.map((p) => {
            const leg = legs[p - 1];
            return `${p}. ${leg.origin} → ${leg.destination}`;
          });
          return (
            <label key={index} className={styles.group}>
              <span>
                {sv ? 'Resenär' : 'Passenger'} {item.passengerPositions.join(', ')}
              </span>
              <span>
                {sv ? 'Alternativ' : 'Option'} {index + 1} · {routes.join(', ')}
              </span>
              <span>
                {item.unitAmount} {item.currency} {sv ? 'per styck' : 'each'}
              </span>
              <select
                value={count}
                disabled={
                  !count &&
                  (baggageSelections.length >= 40 || scopes(item).some((p) => covered.has(p)))
                }
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setQuantities((prev) => ({ ...prev, [index]: next }));
                }}
              >
                {Array.from({ length: item.maximumQuantity + 1 }, (_, n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
        <div aria-live="polite">
          <p>
            {sv ? 'Valt bagage' : 'Selected baggage'}: {price(extra)} {review.currency}
          </p>
          <strong>
            {sv ? 'Beräknat totalpris' : 'Estimated total'}: {price(total)} {review.currency}
          </strong>
        </div>
        {quote && (
          <StaySubtotal
            budget={status === 'verified' ? budget : null}
            quote={quote}
            total={total}
            sv={sv}
          />
        )}
        {form}
        {party === undefined && typeof validateDraft === 'function' && status === 'idle' && (
          <button type="button" onClick={() => checkDraft()}>
            {sv ? 'Kontrollera totalpris' : 'Check total'}
          </button>
        )}
        {status === 'checking' && <p role="status">{sv ? 'Kontrollerar…' : 'Checking…'}</p>}
        {status === 'verified' && budget && (
          <div aria-live="polite">
            {budget.basis === 'RECORDED_SPEND_PLUS_TEST_FLIGHT' && (
              <p>
                {sv
                  ? 'Baserat på registrerade utgifter. Obetalda kostnader ingår inte.'
                  : 'Based on recorded spending. Outstanding commitments are excluded.'}
              </p>
            )}
            <h3>
              {sv
                ? 'Budget för flyg och valt bagage'
                : 'Budget impact of flight and selected bags only'}
            </h3>
            <p>
              {sv ? 'Kvar efter reserv' : 'Remaining after reserve'}: {budget.remainingSpendable}{' '}
              {budget.currency}
            </p>
            {budget.aboveSpendable !== '0.00' && (
              <p>
                {sv ? 'Över disponibel budget' : 'Above spendable budget'}: {budget.aboveSpendable}{' '}
                {budget.currency}
              </p>
            )}
            {budget.aboveTotal !== '0.00' && (
              <p>
                {sv ? 'Över totalbudgeten' : 'Above total budget'}: {budget.aboveTotal}{' '}
                {budget.currency}
              </p>
            )}
            <p>
              {sv
                ? 'Beräkningen ändrar inte din sparade budget.'
                : 'This estimate leaves your saved budget unchanged.'}
            </p>
          </div>
        )}
        {status === 'verified' && (
          <p role="status">{sv ? 'Testpriset har kontrollerats.' : 'Test total verified.'}</p>
        )}
      </fieldset>
      {action}
      {status !== 'checking' && choices}
    </>
  );
}
