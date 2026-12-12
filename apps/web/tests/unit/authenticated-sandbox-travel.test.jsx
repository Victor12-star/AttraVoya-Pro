import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { sandboxFlightServer } from '../../../server/tests/fixtures/sandbox-flight-server.js';
import { AuthenticatedSandboxTravel } from '../../src/features/flights/authenticated-sandbox-travel.jsx';

const now = Date.parse('2030-01-01T12:00:00Z');
const query = { origin: 'ARN', destination: 'LHR', departureDate: '2030-02-01', adults: 1 };
afterEach(() => vi.unstubAllGlobals());

it.each([
  [false, false],
  [true, false],
  [false, true],
])(
  'submits the form through authenticated test routes with revocation %s and bags %s',
  async (revoke, bags) => {
    const server = await sandboxFlightServer(now, bags);
    try {
      const send = globalThis.fetch;
      const paths = [];
      vi.stubGlobal('fetch', async (path, options) => {
        paths.push(path);
        expect(options.redirect).toBe('error');
        expect(options.cache).toBe('no-store');
        expect(options.credentials).toBe('omit');
        return send(new URL(path, server.origin), options);
      });
      const getSession = () => ({ scope: 'one', accessToken: server.accessToken });
      render(
        <AuthenticatedSandboxTravel
          sessionScope="one"
          getSession={getSession}
          query={query}
          now={now}
        />,
      );
      fireEvent.click(screen.getByText('Search test flights'));
      fireEvent.click(await screen.findByRole('button', { name: /Review flight/ }));
      await screen.findByText('Passenger details');
      for (const [label, value] of [
        ['Given name 1', 'Test'],
        ['Family name 1', 'Fixture'],
        ['Date of birth 1', '1990-01-01'],
      ]) {
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
      }
      if (bags) fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
      if (revoke) server.revoke();
      fireEvent.click(screen.getByText('Validate passengers'));
      await screen.findByText(
        revoke
          ? 'Sign in again to continue.'
          : bags
            ? 'Test total verified.'
            : 'Passengers validated.',
      );
      if (bags) expect(screen.getByText('Estimated total: 153.95 GBP')).toBeInTheDocument();
      expect(screen.queryByLabelText('Given name 1')).not.toBeInTheDocument();
      expect(paths).toEqual([
        '/api/sandbox/flights/search',
        '/api/sandbox/flights/review',
        '/api/sandbox/flights/passengers/validate',
      ]);
      expect(server.calls()).toBe(2);
    } finally {
      await server.close();
    }
  },
);

it('blocks a different session before transmitting a request', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  render(
    <AuthenticatedSandboxTravel
      sessionScope="one"
      getSession={() => ({ scope: 'two', accessToken: 'fake' })}
      query={query}
      now={now}
    />,
  );
  fireEvent.click(screen.getByText('Search test flights'));
  await screen.findByRole('alert');
  expect(send).not.toHaveBeenCalled();
});

it.each([false, true])(
  'reviews a changed room rate with mid-quote revocation %s',
  async (revoke) => {
    const server = await sandboxFlightServer(now, true);
    try {
      const send = globalThis.fetch;
      const requests = [];
      vi.stubGlobal('fetch', async (path, options) => {
        requests.push([path, JSON.parse(options.body)]);
        return send(new URL(path, server.origin), options);
      });
      const getSession = () => ({ scope: 'one', accessToken: server.accessToken });
      const stayQuery = { latitude: 51.5, longitude: -0.1, checkOut: '2030-02-05', rooms: 1 };
      render(
        <AuthenticatedSandboxTravel
          sessionScope="one"
          getSession={getSession}
          query={query}
          stayQuery={stayQuery}
          now={now}
        />,
      );
      fireEvent.click(screen.getByText('Search test flights'));
      fireEvent.click(await screen.findByRole('button', { name: /Review flight/ }));
      fireEvent.click(await screen.findByText('Search stays'));
      fireEvent.click(await screen.findByRole('button', { name: /View rooms · Fixture hotel/ }));
      const button = await screen.findByRole('button', { name: /Get updated quote.*820.00 GBP/ });
      if (revoke) server.revokeOnQuote();
      fireEvent.click(button);
      expect(button).toBeDisabled();
      if (revoke) {
        await screen.findByText('Sign in again to continue.');
        expect(screen.queryByText(/850.00/)).not.toBeInTheDocument();
      } else {
        await screen.findByText('The price has changed since room selection.');
        expect(screen.getByText('Flight, selected bags and stay: 973.45 GBP')).toBeInTheDocument();
        expect(screen.getByText('25.00 GBP')).toBeInTheDocument();
        expect(button).toBeDisabled();
        fireEvent.click(screen.getByText('Back to flights'));
        expect(screen.queryByText(/973.45/)).not.toBeInTheDocument();
      }
      expect(requests[2]).toEqual([
        '/api/sandbox/stays/search',
        { ...stayQuery, checkIn: '2030-02-01', adults: 1, childAges: [] },
      ]);
      expect(requests[4]).toEqual([
        '/api/sandbox/stays/quote',
        { reference: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) },
      ]);
      expect(server.stayCalls()).toBe(3);
    } finally {
      await server.close();
    }
  },
);
