import { z } from 'zod';

const airport = z.string().regex(/^[A-Z]{3}$/);
const date = z.iso.date();

function ages(value, min) {
  const entries = value.trim() ? value.split(',').map((age) => age.trim()) : [];
  if (entries.length > 8 || entries.some((age) => !/^[0-9]{1,2}$/.test(age))) {
    return null;
  }
  const numbers = entries.map(Number);
  return numbers.every((age) => age >= min && age <= 17) ? numbers : null;
}

function integer(value, max) {
  return /^[0-9]{1,2}$/.test(value) && Number(value) >= 1 && Number(value) <= max;
}

export function parseFlightDraft(values, today) {
  const origin = values.origin.trim().toUpperCase();
  const destination = values.destination.trim().toUpperCase();
  const childAges = ages(values.children, 2);
  if (
    !airport.safeParse(origin).success ||
    !airport.safeParse(destination).success ||
    origin === destination ||
    !date.safeParse(values.departure).success ||
    values.departure < today ||
    (values.returnDate &&
      (!date.safeParse(values.returnDate).success || values.returnDate < values.departure)) ||
    !integer(values.adults, 9) ||
    !childAges ||
    Number(values.adults) + childAges.length > 9 ||
    !['economy', 'premium_economy', 'business', 'first'].includes(values.cabin)
  ) {
    return null;
  }
  return {
    origin,
    destination,
    departureDate: values.departure,
    ...(values.returnDate ? { returnDate: values.returnDate } : {}),
    adults: Number(values.adults),
    childAges,
    cabin: values.cabin,
  };
}

export function parseStayDraft(values, today) {
  const childAges = ages(values.children, 0);
  const city = values.city.trim();
  if (
    city.length < 2 ||
    city.length > 100 ||
    !date.safeParse(values.checkIn).success ||
    !date.safeParse(values.checkOut).success ||
    values.checkIn < today ||
    values.checkOut <= values.checkIn ||
    !integer(values.adults, 8) ||
    !integer(values.rooms, 4) ||
    Number(values.rooms) > Number(values.adults) ||
    !childAges ||
    Number(values.adults) + childAges.length > 8 ||
    Date.parse(values.checkOut) - Date.parse(values.checkIn) > 99 * 86_400_000 ||
    Date.parse(values.checkIn) - Date.parse(today) > 330 * 86_400_000
  ) {
    return null;
  }
  // The destination still requires a provider-backed geographic lookup.
  return {
    city,
    checkIn: values.checkIn,
    checkOut: values.checkOut,
    adults: Number(values.adults),
    childAges,
    rooms: Number(values.rooms),
  };
}
