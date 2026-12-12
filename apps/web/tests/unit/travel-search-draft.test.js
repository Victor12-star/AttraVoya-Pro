import { describe, expect, it } from 'vitest';

import {
  parseFlightDraft,
  parseStayDraft,
} from '../../src/features/flights/travel-search-draft.js';

const today = '2030-01-01';
const flight = {
  origin: 'arn',
  destination: 'lhr',
  departure: '2030-02-01',
  returnDate: '',
  adults: '2',
  children: '4, 8',
  cabin: 'economy',
};
const stay = {
  city: ' London ',
  checkIn: '2030-02-01',
  checkOut: '2030-02-05',
  adults: '2',
  children: '0, 8',
  rooms: '1',
};

describe('local travel search drafts', () => {
  it('normalizes airport codes and omits the optional return for a one-way flight', () => {
    expect(parseFlightDraft(flight, today)).toEqual({
      origin: 'ARN',
      destination: 'LHR',
      departureDate: '2030-02-01',
      adults: 2,
      childAges: [4, 8],
      cabin: 'economy',
    });
  });

  it('validates return dates and rejects unsupported passengers or airport codes', () => {
    expect(parseFlightDraft({ ...flight, returnDate: '2030-02-05' }, today)).toMatchObject({
      returnDate: '2030-02-05',
    });
    for (const invalid of [
      { ...flight, returnDate: '2030-01-31' },
      { ...flight, departure: '2030-02-30' },
      { ...flight, origin: 'London' },
      { ...flight, destination: 'ARN' },
      { ...flight, children: '1' },
      { ...flight, children: '4,' },
      { ...flight, adults: '9' },
    ]) {
      expect(parseFlightDraft(invalid, today)).toBeNull();
    }
  });

  it('normalizes a stay draft without pretending to resolve geographic coordinates', () => {
    expect(parseStayDraft(stay, today)).toEqual({
      city: 'London',
      checkIn: '2030-02-01',
      checkOut: '2030-02-05',
      adults: 2,
      childAges: [0, 8],
      rooms: 1,
    });
  });

  it('rejects invalid occupancy, dates and excessive stays', () => {
    for (const invalid of [
      { ...stay, rooms: '3' },
      { ...stay, checkOut: stay.checkIn },
      { ...stay, checkOut: '2030-12-01' },
      { ...stay, children: '18' },
      { ...stay, adults: '8' },
      { ...stay, city: ' ' },
    ]) {
      expect(parseStayDraft(invalid, today)).toBeNull();
    }
  });
});
it('validates calendar dates including leap years for both travel modes', () => {
  expect(parseFlightDraft({ ...flight, departure: '2030-02-29' }, today)).toBeNull();
  expect(parseFlightDraft({ ...flight, departure: '2032-02-29' }, today)).toBeTruthy();
  expect(
    parseStayDraft({ ...stay, checkIn: '2030-02-30', checkOut: '2030-03-05' }, today),
  ).toBeNull();
});
