const airport = /^[A-Z]{3}$/;

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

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
    !airport.test(origin) ||
    !airport.test(destination) ||
    origin === destination ||
    !validDate(values.departure) ||
    values.departure < today ||
    (values.returnDate &&
      (!validDate(values.returnDate) || values.returnDate < values.departure)) ||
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

// Share the stay-party constraints with Family Fit; these are application limits,
// not a statement about the capacity of an individual property.
export function parseStayParty(values) {
  const childAges = ages(values.children, 0);
  if (
    !integer(values.adults, 8) ||
    !integer(values.rooms, 4) ||
    Number(values.rooms) > Number(values.adults) ||
    !childAges ||
    Number(values.adults) + childAges.length > 8
  ) {
    return null;
  }
  return { adults: Number(values.adults), childAges, rooms: Number(values.rooms) };
}

export function parseStayDraft(values, today) {
  const party = parseStayParty(values);
  const city = values.city.trim();
  if (
    city.length < 2 ||
    city.length > 100 ||
    !validDate(values.checkIn) ||
    !validDate(values.checkOut) ||
    values.checkIn < today ||
    values.checkOut <= values.checkIn ||
    !party ||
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
    ...party,
  };
}
