import { describe, expect, it } from 'vitest';

import { buildBaggagePricePreview } from './flight-baggage-preview.js';

const now = Date.parse('2030-01-01T12:00:00Z');
const bag = {
  id: 'ase_fixture123',
  type: 'baggage',
  total_amount: '15.25',
  total_currency: 'GBP',
  maximum_quantity: 2,
  passenger_ids: ['pas_fixture123'],
  segment_ids: ['seg_fixture123'],
};
const offer = {
  live_mode: false,
  total_amount: '123.45',
  total_currency: 'GBP',
  expires_at: '2030-01-01T13:00:00Z',
  passengers: [{ id: 'pas_fixture123' }],
  slices: [{ segments: [{ id: 'seg_fixture123' }] }],
  available_services: [bag],
};

describe('isolated flight baggage price preview', () => {
  it('calculates the exact fare plus selected baggage total', () => {
    const result = buildBaggagePricePreview(offer, [{ id: bag.id, quantity: 2 }], now);
    expect(result).toEqual({
      mode: 'TEST',
      bookable: false,
      availabilityGuaranteed: false,
      currency: 'GBP',
      fareTotal: '123.45',
      selectedBaggageTotal: '30.50',
      previewTotal: '153.95',
      selectedServiceCount: 1,
    });
  });

  it('does not add optional services automatically', () => {
    expect(buildBaggagePricePreview(offer, [], now)).toMatchObject({
      selectedBaggageTotal: '0.00',
      previewTotal: '123.45',
    });
  });

  it('rejects unknown services, repeated selections and invalid quantities', () => {
    const duplicate = { id: bag.id, quantity: 1 };
    for (const selection of [
      [{ id: 'ase_unknown', quantity: 1 }],
      [{ id: bag.id, quantity: 3 }],
      [{ id: bag.id, quantity: 0 }],
      [{ id: bag.id, quantity: 1, total_amount: '0.00' }],
      [duplicate, duplicate],
    ]) {
      expect(() => buildBaggagePricePreview(offer, selection, now)).toThrow();
    }
  });

  it('rejects foreign passenger or segment IDs and mismatched currencies', () => {
    for (const service of [
      { ...bag, passenger_ids: ['pas_other'] },
      { ...bag, segment_ids: ['seg_other'] },
      { ...bag, total_currency: 'EUR' },
    ]) {
      const invalid = { ...offer, available_services: [service] };
      expect(() => buildBaggagePricePreview(invalid, [], now)).toThrow();
    }
  });

  it('rejects missing inventory, duplicate services, live and expired offers', () => {
    for (const invalid of [
      { ...offer, available_services: undefined },
      { ...offer, available_services: [bag, bag] },
      { ...offer, live_mode: true },
      { ...offer, expires_at: '2030-01-01T11:00:00Z' },
    ]) {
      expect(() => buildBaggagePricePreview(invalid, [], now)).toThrow();
    }
  });

  it('rejects overlapping baggage services for the same passenger and segment', () => {
    const other = { ...bag, id: 'ase_other123' };
    const combined = { ...offer, available_services: [bag, other] };
    const selection = [
      { id: bag.id, quantity: 1 },
      { id: other.id, quantity: 1 },
    ];
    expect(() => buildBaggagePricePreview(combined, selection, now)).toThrow();
  });

  it('refuses totals outside the exact supported amount range', () => {
    const expensive = { ...offer, total_amount: '90071992547409.91' };
    const selection = [{ id: bag.id, quantity: 1 }];
    expect(() => buildBaggagePricePreview(expensive, selection, now)).toThrow();
  });
});
