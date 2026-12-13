import { partySize, TravellerCosts } from './traveller-costs.jsx';
import Link from 'next/link';
import { NearbyStayComparison } from './nearby-stay-comparison.jsx';

export function tripMoney(locale, currencyCode) {
  const formatter = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return (value) =>
    `${formatter
      .formatToParts(value / 100n)
      .map((part) =>
        part.type === 'fraction' ? String(value % 100n).padStart(2, '0') : part.value,
      )
      .join('')} ${currencyCode}`;
}

export function fixedNights(dates) {
  if (!dates || dates.flexible !== false) return null;
  const days = [dates.fixedDeparture, dates.fixedReturn].map((value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T00:00:00(?:\.000)?Z)?$/.test(value)) {
      return NaN;
    }
    const day = value.slice(0, 10);
    const timestamp = Date.parse(day);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(day)
      ? timestamp
      : NaN;
  });
  const count = (days[1] - days[0]) / 86400000;
  return Number.isInteger(count) && count >= 1 ? count : null;
}

// Only called with validated category totals in the saved brief's currency.
export function StayBudgetOptions({ snapshot, dates, locale, travellers }) {
  const { budgetFit, evaluationPolicy: policy } = snapshot.evaluation;
  if (budgetFit === 'NOT_EVALUATED' || !policy) return null;
  const sv = locale === 'sv';
  const cents = (value) => BigInt(value.replace('.', ''));
  const gap = cents(policy.totalEvidenceRange.amountMax) - cents(policy.spendableBudget);
  const minimum = cents(policy.totalEvidenceRange.amountMin) - cents(policy.spendableBudget);
  const stay = snapshot.evidence.collected.find((item) => item.category === 'ACCOMMODATION');
  if (!stay) return null;
  // Replace the lodging range with each entered total, preserving every other category.
  const otherCosts = {
    people: partySize(travellers),
    low: cents(policy.totalEvidenceRange.amountMin) - cents(stay.amountMin),
    high: cents(policy.totalEvidenceRange.amountMax) - cents(stay.amountMax),
    spendable: cents(policy.spendableBudget),
  };
  const target = otherCosts.spendable - otherCosts.high;
  const nights = fixedNights(dates);
  const money = tripMoney(locale, policy.currencyCode);
  return (
    <section>
      {budgetFit === 'OVER_BUDGET' ? (
        <>
          <h4>{sv ? 'Så kan du minska kostnaden' : 'Ways to reduce your trip cost'}</h4>
          <p>
            {sv ? 'Över disponibel budget' : 'Above your spendable budget'} ·{' '}
            <strong>
              {money(minimum)} – {money(gap)}
            </strong>
          </p>
        </>
      ) : (
        <h4>{sv ? 'Jämför boenden' : 'Compare stays'}</h4>
      )}
      <p>
        {sv ? 'Prisintervall för boende på resmålet' : 'Destination accommodation range'} ·{' '}
        {money(cents(stay.amountMin))} – {money(cents(stay.amountMax))}
      </p>
      <p>
        {sv ? 'Tillgänglighet har inte kontrollerats.' : 'Room availability has not been checked.'}
      </p>
      <TravellerCosts
        travellers={travellers}
        low={cents(policy.totalEvidenceRange.amountMin)}
        high={cents(policy.totalEvidenceRange.amountMax)}
        spendable={otherCosts.spendable}
        money={money}
        sv={sv}
      />
      {target > 0n ? (
        <>
          <p>
            {sv
              ? 'Sikta på högst följande totalpris för hela vistelsen inklusive skatter och avgifter om övriga kostnader når sina övre gränser.'
              : 'If other costs reach their upper estimates, aim for this maximum for the entire stay, including taxes and fees.'}{' '}
            <strong>{money(target)}</strong>
          </p>
          {nights && nights > 1 && target >= BigInt(nights) ? (
            <ul>
              {[nights, nights - 1].map((n) => (
                <li key={n}>
                  {n} {sv ? (n === 1 ? 'natt' : 'nätter') : n === 1 ? 'night' : 'nights'} ·{' '}
                  {money(target / BigInt(n))} {sv ? 'per natt i snitt' : 'per night on average'}
                </li>
              ))}
            </ul>
          ) : null}
          <p>
            {sv
              ? 'Detta är budgetmål. Kontrollera alla priser igen om du ändrar datumen.'
              : 'These are spending targets. Check all prices again if you change dates.'}
          </p>
          <NearbyStayComparison
            key={JSON.stringify([
              snapshot.requestId,
              snapshot.destination.id,
              policy.currencyCode,
              String(target),
              locale,
            ])}
            destination={snapshot.destination}
            target={target}
            otherCosts={otherCosts}
            currency={policy.currencyCode}
            locale={locale}
            money={money}
          />
          <Link className="button button--secondary" href="/stays">
            {sv ? 'Utforska boenden' : 'Explore stays'}
          </Link>
        </>
      ) : (
        <p>
          {sv
            ? 'Se över flyg och andra resekostnader innan du väljer boende. Jämför fler resmål med samma budget.'
            : 'Review flights and other trip costs before choosing a stay. Compare other destinations with the same budget.'}
        </p>
      )}
    </section>
  );
}
