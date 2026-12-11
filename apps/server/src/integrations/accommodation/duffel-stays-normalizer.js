function validId(value, prefix) {
  return (
    typeof value === 'string' &&
    value.startsWith(prefix) &&
    /^[A-Za-z0-9]{1,100}$/.test(value.slice(prefix.length))
  );
}

function validAmount(value) {
  if (typeof value !== 'string' || value.length > 14) return false;
  const parts = value.split('.');
  return (
    parts.length <= 2 &&
    /^[0-9]{1,10}$/.test(parts[0]) &&
    (parts.length === 1 || /^[0-9]{1,3}$/.test(parts[1])) &&
    Number(value) > 0
  );
}

// Preserve only property-specific provider media; never substitute stock photos.
function photos(items) {
  if (!Array.isArray(items)) return [];
  const urls = new Set();
  for (const item of items.slice(0, 20)) {
    if (typeof item?.url !== 'string' || item.url.length > 2048) continue;
    try {
      const url = new URL(item.url);
      if (
        url.protocol === 'https:' &&
        url.hostname === 'assets.duffel.com' &&
        !url.username &&
        !url.password &&
        !url.port
      ) {
        urls.add(url.href);
      }
    } catch {
      // Unusable media is omitted.
    }
  }
  return [...urls];
}

/** Preliminary sandbox prices are not confirmed quotes or bookable offers. */
export function normalizeSandboxStay(result, query, now) {
  const property = result?.accommodation;
  const currency = result?.cheapest_rate_currency;
  if (
    !validId(result?.id, 'srr_') ||
    !validId(property?.id, 'acc_') ||
    typeof property.name !== 'string' ||
    !property.name.trim() ||
    property.name.length > 200 ||
    result.check_in_date !== query.checkIn ||
    result.check_out_date !== query.checkOut ||
    result.rooms !== query.rooms ||
    typeof result.expires_at !== 'string' ||
    !Number.isFinite(Date.parse(result.expires_at)) ||
    Date.parse(result.expires_at) <= now ||
    !validAmount(result.cheapest_rate_total_amount) ||
    typeof currency !== 'string' ||
    !/^[A-Z]{3}$/.test(currency)
  ) {
    return null;
  }

  return {
    provider: 'duffel',
    mode: 'TEST',
    bookable: false,
    priceStatus: 'SEARCH_ONLY',
    searchResultId: result.id,
    accommodationId: property.id,
    name: property.name,
    totalAmount: result.cheapest_rate_total_amount,
    currency,
    checkIn: result.check_in_date,
    checkOut: result.check_out_date,
    rooms: result.rooms,
    expiresAt: result.expires_at,
    propertyPhotos: photos(property.photos),
    // Initial search room data is not authoritative. Fetch rates before use.
    roomsVerified: false,
  };
}

/** Room-specific media and preliminary rates from a matching refreshed search. */
export function normalizeSandboxRooms(result, query, expected, now) {
  const stay = normalizeSandboxStay(result, query, now);
  if (
    !stay ||
    stay.searchResultId !== expected.searchResultId ||
    stay.accommodationId !== expected.accommodationId ||
    result.live_mode === true ||
    !Array.isArray(result.accommodation.rooms)
  ) {
    return null;
  }

  const seen = new Set();
  const roomOptions = [];
  for (const room of result.accommodation.rooms.slice(0, 50)) {
    if (
      typeof room?.name !== 'string' ||
      !room.name.trim() ||
      room.name.length > 200 ||
      !Array.isArray(room.rates)
    ) {
      continue;
    }
    const rates = [];
    for (const rate of room.rates.slice(0, 50)) {
      if (
        !validId(rate?.id, 'rat_') ||
        seen.has(rate.id) ||
        !validAmount(rate.total_amount) ||
        typeof rate.total_currency !== 'string' ||
        !/^[A-Z]{3}$/.test(rate.total_currency) ||
        typeof rate.expires_at !== 'string' ||
        !Number.isFinite(Date.parse(rate.expires_at)) ||
        Date.parse(rate.expires_at) <= now ||
        !Number.isInteger(rate.quantity_available) ||
        rate.quantity_available < query.rooms
      ) {
        continue;
      }
      seen.add(rate.id);
      rates.push({
        rateId: rate.id,
        totalAmount: rate.total_amount,
        currency: rate.total_currency,
        expiresAt: rate.expires_at,
        priceStatus: 'RATE_ONLY',
        bookable: false,
      });
    }
    if (!rates.length) continue;
    roomOptions.push({ name: room.name, roomPhotos: photos(room.photos), rates });
  }
  return {
    ...stay,
    priceStatus: 'RATE_ONLY',
    roomsVerified: false,
    roomOptions,
  };
}

function matchingGuests(guests, query) {
  if (!Array.isArray(guests) || guests.length !== query.adults + query.childAges.length) {
    return false;
  }
  const children = [];
  let adults = 0;
  for (const guest of guests) {
    if (guest?.type === 'adult') {
      adults += 1;
    } else if (guest?.type === 'child' && Number.isInteger(guest.age)) {
      children.push(guest.age);
    } else {
      return false;
    }
  }
  const expectedAges = [...query.childAges].sort((a, b) => a - b);
  children.sort((a, b) => a - b);
  return (
    adults === query.adults &&
    children.length === expectedAges.length &&
    children.every((age, index) => age === expectedAges[index])
  );
}

function optionalCharge(quote, amountKey, currencyKey) {
  const amount = quote[amountKey];
  const currency = quote[currencyKey];
  if (amount == null) return null;
  if (
    typeof amount !== 'string' ||
    (!validAmount(amount) && !['0', '0.0', '0.00', '0.000'].includes(amount)) ||
    typeof currency !== 'string' ||
    !/^[A-Z]{3}$/.test(currency)
  ) {
    throw new TypeError('Invalid quotation charge.');
  }
  return { amount, currency };
}

/** A sandbox quotation is not a booking, payment authorization or live price. */
export function normalizeSandboxQuote(quote, snapshot, now) {
  const { query, expected, rate } = snapshot;
  if (
    quote?.live_mode === true ||
    !validId(quote?.id, 'quo_') ||
    quote.accommodation?.id !== expected.accommodationId ||
    quote.check_in_date !== query.checkIn ||
    quote.check_out_date !== query.checkOut ||
    quote.rooms !== query.rooms ||
    !matchingGuests(quote.guests, query) ||
    !validAmount(quote.total_amount) ||
    quote.total_currency !== rate.currency ||
    !Array.isArray(quote.accommodation.rooms)
  ) {
    return null;
  }

  const matchingRates = quote.accommodation.rooms
    .slice(0, 50)
    .flatMap((room) => (Array.isArray(room?.rates) ? room.rates.slice(0, 50) : []))
    .filter((item) => item?.id === rate.rateId);
  if (matchingRates.length !== 1) return null;
  const matched = matchingRates[0];
  if (
    matched.total_amount !== quote.total_amount ||
    matched.total_currency !== quote.total_currency ||
    typeof matched.expires_at !== 'string' ||
    !Number.isFinite(Date.parse(matched.expires_at)) ||
    Date.parse(matched.expires_at) <= now
  ) {
    return null;
  }

  try {
    return {
      provider: 'duffel',
      mode: 'TEST',
      bookable: false,
      priceStatus: 'QUOTED_TEST',
      quoteId: quote.id,
      rateId: rate.rateId,
      accommodationId: expected.accommodationId,
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      rooms: query.rooms,
      totalAmount: quote.total_amount,
      currency: quote.total_currency,
      priceChanged: Number(quote.total_amount) !== Number(rate.totalAmount),
      // Rate expiry is not a provider quote guarantee.
      rateExpiresAt: matched.expires_at,
      taxes: optionalCharge(quote, 'tax_amount', 'tax_currency'),
      fees: optionalCharge(quote, 'fee_amount', 'fee_currency'),
      deposit: optionalCharge(quote, 'deposit_amount', 'deposit_currency'),
      dueAtAccommodation: optionalCharge(
        quote,
        'due_at_accommodation_amount',
        'due_at_accommodation_currency',
      ),
    };
  } catch {
    return null;
  }
}
