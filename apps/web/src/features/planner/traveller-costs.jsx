export function partySize(travellers) {
  const adults = travellers?.adults;
  const ages = travellers?.childrenAges;
  if (
    !Number.isInteger(adults) ||
    adults < 1 ||
    !Array.isArray(ages) ||
    ages.length > 12 ||
    adults + ages.length > 20 ||
    !ages.every((age) => Number.isInteger(age) && age >= 0 && age <= 17)
  ) {
    return null;
  }
  return adults + ages.length;
}

export function AverageCost({ people, low, high, money, sv }) {
  if (!people || people < 2) return null;
  const count = BigInt(people);
  const average = (amount) => money((amount + count / 2n) / count);
  return (
    <p>
      {sv ? 'Genomsnitt per resenär' : 'Average per traveller'} · {average(low)} – {average(high)}
    </p>
  );
}

export function TravellerCosts({ travellers, low, high, spendable, sv, money }) {
  const people = partySize(travellers);
  if (!people) return null;
  const children = travellers.childrenAges.length;
  return (
    <div>
      <h5>
        {sv ? 'Resesällskap' : 'Travel group'} · {people}
      </h5>
      <p>
        {sv ? 'Vuxna' : 'Adults'} · {travellers.adults} · {sv ? 'Barn' : 'Children'} · {children}
      </p>
      <AverageCost people={people} low={low} high={high} money={money} sv={sv} />
      <p>
        {sv ? 'Budget per person efter reserven' : 'Budget per person after reserve'} ·{' '}
        {money(spendable / BigInt(people))}
      </p>
      {people > 1 && (
        <p>
          {sv
            ? 'Kostnaderna delas lika i genomsnittet. Barn och vuxna kan ha olika priser.'
            : 'The average splits costs equally. Actual child and adult prices may differ.'}
        </p>
      )}
      {people < 20 && (
        <details>
          <summary>{sv ? 'Om en person till följer med' : 'If one more traveller joins'}</summary>
          <p>
            {sv
              ? 'Samma budget fördelad på den större gruppen'
              : 'Same budget split across the larger group'}{' '}
            · {money(spendable / BigInt(people + 1))} {sv ? 'per person' : 'per person'}
          </p>
          <p>
            {sv
              ? 'Kontrollera nya priser och rumskapacitet för gruppen.'
              : 'Check new fares and room capacity for the larger group.'}
          </p>
        </details>
      )}
    </div>
  );
}
