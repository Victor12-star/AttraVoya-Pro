'use client';

import { useState } from 'react';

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
      <GroupPreview key={people} people={people} spendable={spendable} money={money} sv={sv} />
    </div>
  );
}

function GroupPreview({ people, spendable, money, sv }) {
  const [size, setSize] = useState(people === 20 ? 19 : people + 1);
  const share = spendable / BigInt(size);
  const original = spendable / BigInt(people);
  const difference = share - original;
  return (
    <details>
      <summary>{sv ? 'Jämför gruppstorlekar' : 'Compare group sizes'}</summary>
      <label>
        {sv ? 'Antal resenärer i jämförelsen' : 'Travellers in comparison'}
        <select
          value={size}
          onChange={(event) => setSize(Number(event.target.value))}
          style={{
            padding: 10,
            marginInlineStart: 8,
            font: 'inherit',
            color: 'var(--text-primary)',
            background: 'var(--surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
          }}
        >
          {Array.from({ length: 20 }, (_, index) => (
            <option key={index + 1} value={index + 1}>
              {index + 1}
            </option>
          ))}
        </select>
      </label>
      <div role="status">
        <p>{money(share)} per person</p>
        {difference === 0n ? (
          <p>{sv ? 'Oförändrad budget per person.' : 'Same budget per person.'}</p>
        ) : (
          <p>
            {difference > 0n
              ? sv
                ? 'Mer per person'
                : 'More per person'
              : sv
                ? 'Mindre per person'
                : 'Less per person'}{' '}
            · {money(difference > 0n ? difference : -difference)}
          </p>
        )}
      </div>
      <p>
        {sv
          ? 'Jämförelsen delar samma budget efter reserven. Din sparade resa ändras inte. Kontrollera priser och rumskapacitet för den nya gruppen.'
          : 'This splits the same budget after the reserve. Your saved trip stays unchanged. Check fares and room capacity for the new group.'}
      </p>
    </details>
  );
}
