'use client';

import { useState } from 'react';
import { z } from 'zod';

import styles from './travel-sandbox-results.module.css';

const name = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((value) => /\p{L}/u.test(value) && !/\p{C}/u.test(value));
const partySchema = z.object({
  adults: z.number().int().min(1).max(9),
  childAges: z.array(z.number().int().min(2).max(17)).max(8),
});

function ageAt(birth, date) {
  return (
    Number(date.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(date.slice(5) < birth.slice(5))
  );
}

export function SandboxPassengerForm({ party, count, review, now, sv, onValidate }) {
  const [invalid, setInvalid] = useState(0);
  const parsed = partySchema.safeParse(party);
  if (!parsed.success || parsed.data.adults + parsed.data.childAges.length !== count) return null;
  const { adults, childAges } = parsed.data;
  const departure = review.slices[0].segments[0].departingAt.slice(0, 10);
  const last = review.slices.at(-1).segments[0].departingAt.slice(0, 10);
  const today = new Date(now).toISOString().slice(0, 10);
  const slots = Array.from({ length: count }, (_, index) => ({
    passengerPosition: index + 1,
    type: index < adults ? 'adult' : 'child',
    age: childAges[index - adults],
  }));
  function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const passengers = [];
    for (const { passengerPosition, type, age } of slots) {
      const given = name.safeParse(data.get(`given${passengerPosition}`));
      const family = name.safeParse(data.get(`family${passengerPosition}`));
      const birth = z.iso.date().safeParse(data.get(`birth${passengerPosition}`));
      if (
        !given.success ||
        !family.success ||
        !birth.success ||
        birth.data > today ||
        ageAt(birth.data, last) > 120 ||
        (type === 'adult'
          ? ageAt(birth.data, departure) < 18
          : ageAt(birth.data, departure) !== age || ageAt(birth.data, last) !== age)
      ) {
        setInvalid(passengerPosition);
        return;
      }
      passengers.push({
        passengerPosition,
        type,
        givenName: given.data,
        familyName: family.data,
        birthDate: birth.data,
      });
    }
    onValidate(passengers);
  }
  return (
    <form className={styles.group} method="post" autoComplete="off" onSubmit={submit}>
      <h3>{sv ? 'Resenärsuppgifter' : 'Passenger details'}</h3>
      <p>{sv ? 'Använd endast påhittade testuppgifter.' : 'Use fictional test details only.'}</p>
      {slots.map(({ passengerPosition: position, type, age }) => (
        <fieldset key={position} className={styles.group}>
          <legend>
            {sv ? 'Resenär' : 'Passenger'} {position} ·{' '}
            {type === 'adult' ? (sv ? 'Vuxen' : 'Adult') : sv ? 'Barn' : 'Child'} {age}
          </legend>
          <label>
            {sv ? 'Förnamn' : 'Given name'} {position}
            <input name={`given${position}`} required maxLength={100} />
          </label>
          <label>
            {sv ? 'Efternamn' : 'Family name'} {position}
            <input name={`family${position}`} required maxLength={100} />
          </label>
          <label>
            {sv ? 'Födelsedatum' : 'Date of birth'} {position}
            <input name={`birth${position}`} required type="date" max={today} />
          </label>
          {invalid === position && (
            <p role="alert">
              {sv
                ? 'Kontrollera namn och ålder på resedatumen.'
                : 'Check names and age on the travel dates.'}
            </p>
          )}
        </fieldset>
      ))}
      <button type="submit">{sv ? 'Kontrollera resenärer' : 'Validate passengers'}</button>
    </form>
  );
}
