import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SandboxStayBookingReview } from '../../src/features/flights/stay-sandbox-booking-review.jsx';

const now = Date.parse('2030-01-01T12:00:00Z');
const selected = {
  propertyName: 'Fixture hotel',
  roomName: 'Double',
  checkIn: '2030-02-01',
  checkOut: '2030-02-05',
  rooms: 1,
  totalAmount: '820.00',
  currency: 'GBP',
};
const response = {
  provider: 'duffel',
  mode: 'TEST',
  bookable: false,
  priceStatus: 'QUOTED_TEST',
  checkIn: selected.checkIn,
  checkOut: selected.checkOut,
  rooms: selected.rooms,
  totalAmount: '850.00',
  currency: selected.currency,
  priceChanged: true,
  rateExpiresAt: '2030-01-01T12:30:00Z',
  taxes: { amount: '25.00', currency: 'GBP' },
  fees: { amount: '0.00', currency: 'GBP' },
  deposit: null,
  dueAtAccommodation: { amount: '10.00', currency: 'EUR' },
};

describe('isolated accommodation booking review', () => {
  it('shows changed prices and charges with their original currencies', () => {
    render(<SandboxStayBookingReview response={response} selected={selected} now={now} />);
    expect(screen.getByText('Fixture hotel')).toBeInTheDocument();
    expect(screen.getByText('850.00 GBP')).toBeInTheDocument();
    expect(screen.getByText(/Previously selected test price: 820.00 GBP/)).toBeInTheDocument();
    expect(screen.getByText('The price has changed since room selection.')).toBeInTheDocument();
    expect(screen.getByText('25.00 GBP')).toBeInTheDocument();
    expect(screen.getByText('0.00 GBP')).toBeInTheDocument();
    expect(screen.getByText('10.00 EUR')).toBeInTheDocument();
    expect(screen.getByText('Not supplied')).toBeInTheDocument();
    expect(screen.getByText(/No reservation or payment can be made/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('rejects expired and mismatched quotations instead of showing an actionable price', () => {
    const { rerender } = render(
      <SandboxStayBookingReview response={response} selected={selected} now={now + 3600000} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('cannot be reviewed');
    for (const invalid of [
      { ...response, bookable: true },
      { ...response, mode: 'LIVE' },
      { ...response, rooms: 2 },
      { ...response, currency: 'USD' },
      { ...response, priceChanged: false },
      { ...response, tax: 'unexpected', taxes: { amount: 'invalid', currency: 'GBP' } },
    ]) {
      rerender(<SandboxStayBookingReview response={invalid} selected={selected} now={now} />);
      expect(screen.getByRole('status')).toHaveTextContent('cannot be reviewed');
      expect(screen.queryByText('850.00 GBP')).not.toBeInTheDocument();
    }
  });

  it('recognizes numerically equivalent prices and displays Swedish review copy', () => {
    render(
      <SandboxStayBookingReview
        response={{ ...response, totalAmount: '820.0', priceChanged: false }}
        selected={selected}
        now={now}
        locale="sv"
      />,
    );
    expect(screen.getByRole('heading', { name: 'Granska boendebokning' })).toBeInTheDocument();
    expect(screen.getByText('Offertens totalpris har inte ändrats.')).toBeInTheDocument();
  });
});
