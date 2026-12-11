import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  SandboxFlightResults,
  SandboxStayResults,
} from '../../src/features/flights/travel-sandbox-results.jsx';

const now = Date.parse('2030-01-01T12:00:00Z');
const expiresAt = '2030-01-01T13:00:00Z';
const sandbox = { provider: 'duffel', mode: 'TEST', bookable: false };
const offer = {
  ...sandbox,
  offerId: 'off_fixture123',
  totalAmount: '123.45',
  currency: 'GBP',
  expiresAt,
  slices: [
    {
      segments: [
        {
          origin: 'ARN',
          destination: 'LHR',
          operatingCarrier: 'Fixture airline',
          departingAt: '2030-02-01T10:00:00',
          arrivingAt: '2030-02-01T12:00:00',
        },
      ],
    },
  ],
};
const stay = {
  ...sandbox,
  priceStatus: 'RATE_ONLY',
  name: 'Fixture hotel',
  totalAmount: '799.00',
  currency: 'GBP',
  checkIn: '2030-02-01',
  checkOut: '2030-02-05',
  rooms: 1,
  expiresAt,
  propertyPhotos: ['https://assets.duffel.com/property.jpg'],
  roomsVerified: false,
  roomOptions: [
    {
      name: 'Double',
      roomPhotos: ['https://assets.duffel.com/room.jpg'],
      rates: [
        {
          totalAmount: '820.00',
          currency: 'GBP',
          expiresAt,
          priceStatus: 'RATE_ONLY',
          bookable: false,
        },
      ],
    },
  ],
};

describe('isolated sandbox result displays', () => {
  it('displays carrier, itinerary and explicit non-bookable test total', () => {
    render(<SandboxFlightResults response={{ ...sandbox, offers: [offer] }} now={now} />);
    expect(screen.getByText('ARN → LHR')).toBeInTheDocument();
    expect(screen.getByText('Operated by: Fixture airline')).toBeInTheDocument();
    expect(screen.getByText('123.45 GBP')).toBeInTheDocument();
    expect(screen.getByText(/not live prices or bookable offers/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('does not render a live-mode or bookable response as a test result', () => {
    render(
      <SandboxFlightResults
        response={{ ...sandbox, offers: [{ ...offer, bookable: true }] }}
        now={now}
      />,
    );
    expect(screen.getByText('Test results could not be verified.')).toBeInTheDocument();
    expect(screen.queryByText('123.45 GBP')).not.toBeInTheDocument();
  });

  it('omits expired offers', () => {
    render(<SandboxFlightResults response={{ ...sandbox, offers: [offer] }} now={now + 7200000} />);
    expect(screen.getByText('No current test results.')).toBeInTheDocument();
  });

  it('separates property and room photos and expands room options', () => {
    render(<SandboxStayResults response={{ ...sandbox, results: [stay] }} now={now} />);
    expect(screen.getByRole('img', { name: 'Property photo: Fixture hotel' })).toHaveAttribute(
      'src',
      'https://assets.duffel.com/property.jpg',
    );
    expect(screen.queryByRole('img', { name: 'Room photo: Double' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View room options' }));
    expect(screen.getByRole('img', { name: 'Room photo: Double' })).toHaveAttribute(
      'src',
      'https://assets.duffel.com/room.jpg',
    );
    expect(screen.getByText('820.00 GBP')).toBeInTheDocument();
  });

  it('omits untrusted media rather than substituting a stock photo', () => {
    render(
      <SandboxStayResults
        response={{
          ...sandbox,
          results: [{ ...stay, propertyPhotos: ['https://untrusted.example/hotel.jpg'] }],
        }}
        now={now}
      />,
    );
    expect(screen.getByText('No provider photo available.')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
