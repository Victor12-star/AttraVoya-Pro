function cents(value) {
  return typeof value === 'string' && /^\d{1,14}\.\d{2}$/.test(value)
    ? BigInt(value.replace('.', ''))
    : null;
}

function amount(value) {
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

// Only the session's validated, unconsumed search or room rows reach this preview.
export function StayPriceComparison({ rows, budget, now, sv }) {
  if (
    !Array.isArray(rows) ||
    budget?.basis !== 'RECORDED_SPEND_PLUS_TEST_FLIGHT' ||
    !budget.stayAllowance ||
    !['GBP', 'USD', 'EUR', 'SEK'].includes(budget.currency) ||
    budget.aboveSpendable !== '0.00' ||
    budget.aboveTotal !== '0.00'
  ) {
    return null;
  }
  const limit = cents(budget.remainingSpendable);
  if (limit === null || limit <= 0n) return null;
  const options = rows
    .flatMap((row) => {
      if (
        !row?.reference ||
        row.bookable !== false ||
        row.currency !== budget.currency ||
        !(Date.parse(row.expiresAt) > now && Date.parse(row.referenceExpiresAt) > now)
      ) {
        return [];
      }
      const total = cents(row.totalAmount);
      if (total === null || total <= 0n) return [];
      const label =
        row.priceStatus === 'SEARCH_ONLY' && row.mode === 'TEST'
          ? row.name
          : row.priceStatus === 'RATE_ONLY' && row.roomName && row.propertyName
            ? `${row.propertyName} · ${row.roomName}`
            : null;
      return label ? [{ label, total, reference: row.reference }] : [];
    })
    .sort((a, b) => (a.total < b.total ? -1 : a.total > b.total ? 1 : 0))
    .slice(0, 5);
  if (!options.length) return null;
  return (
    <section>
      <h3>{sv ? 'Jämför preliminära boendepriser' : 'Compare preliminary stay prices'}</h3>
      <p>
        {sv
          ? 'Kvar efter flyg, valt bagage och reserv'
          : 'Remaining after flights, selected bags and reserve'}{' '}
        · {budget.remainingSpendable} {budget.currency}
      </p>
      <ul>
        {options.map(({ label, total, reference }) => (
          <li key={reference}>
            {label} · {amount(total)} {budget.currency} ·{' '}
            {total > limit ? (sv ? 'Över med' : 'Over by') : sv ? 'Kvar' : 'Left'}{' '}
            {amount(total > limit ? total - limit : limit - total)} {budget.currency}
          </li>
        ))}
      </ul>
      <p>
        {sv
          ? 'Testpriser före tillägg. Kontrollera aktuellt pris, avgifter och andra resekostnader.'
          : 'Test prices before extras. Check the updated quote, fees and other trip costs.'}
      </p>
    </section>
  );
}
