import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  searchDestinations: vi.fn(),
  rememberRecentSearch: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock('../../src/lib/api-client.js', () => ({
  apiClient: {
    searchDestinations: mocks.searchDestinations,
  },
}));

vi.mock('../../src/lib/recent-searches.js', () => ({
  rememberRecentSearch: mocks.rememberRecentSearch,
}));

const { DestinationSearch } =
  await import('../../src/features/destinations/destination-search.jsx');

const messages = {
  navigation: { explore: 'Explore' },
  home: { exploreCta: 'Explore destinations' },
  search: {
    destinationQuestion: 'Where do you want to go?',
    destinationPlaceholder: 'Search cities, countries and destinations',
  },
  common: {
    search: 'Search',
    loading: 'Loading…',
    unavailable: 'Temporarily unavailable',
    retry: 'Retry',
  },
};

function destination(name = 'Stockholm') {
  return {
    provider: 'geoapify',
    externalId: `geo-${name.toLowerCase()}`,
    name,
    state: 'Stockholm County',
    country: 'Sweden',
    countryCode: 'SE',
    latitude: 59.3293,
    longitude: 18.0686,
    timeZone: 'Europe/Stockholm',
  };
}

describe('DestinationSearch', () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.searchDestinations.mockReset();
    mocks.rememberRecentSearch.mockReset();
  });

  it.each(['family', 'currency', 'transport', 'safety', 'nearby'])(
    'opens the selected city in %s',
    async (childRoute) => {
      mocks.searchDestinations.mockResolvedValue({ destinations: { results: [destination()] } });
      render(
        <DestinationSearch
          initialQuery="Stockholm"
          childRoute={childRoute}
          heading="Choose a city"
          messages={messages}
        />,
      );
      expect(screen.getByRole('heading', { name: 'Choose a city' })).toBeVisible();
      fireEvent.click(await screen.findByRole('button', { name: /Stockholm/i }));
      const url = new URL(mocks.push.mock.calls[0][0], 'https://example.test');
      expect(url.pathname).toBe(
        childRoute === 'nearby' ? '/nearby' : `/destinations/stockholm-se/${childRoute}`,
      );
      expect(url.searchParams.get('country')).toBe('SE');
      expect(url.searchParams.get('lat')).toBe('59.3293');
    },
  );
  it.each(['HOTEL', 'HOSTEL', 'UNSUPPORTED'])(
    'routes accommodation discovery with a validated filter: %s',
    async (accommodationType) => {
      mocks.searchDestinations.mockResolvedValue({ destinations: { results: [destination()] } });
      render(
        <DestinationSearch
          initialQuery="Stockholm"
          childRoute="accommodation"
          accommodationType={accommodationType}
          messages={messages}
        />,
      );
      fireEvent.click(await screen.findByRole('button', { name: /Stockholm/i }));
      const url = new URL(mocks.push.mock.calls[0][0], 'https://example.test');
      expect(url.pathname).toBe('/accommodation');
      expect(url.searchParams.get('country')).toBe('SE');
      expect(url.searchParams.get('type')).toBe(
        accommodationType === 'UNSUPPORTED' ? null : accommodationType,
      );
    },
  );

  it('loads real destination results and routes a selection into the destination page', async () => {
    mocks.searchDestinations.mockResolvedValue({
      destinations: { results: [destination()] },
    });

    render(<DestinationSearch initialQuery="Stockholm" locale="en" messages={messages} />);

    expect(screen.getByText('Loading…')).toBeInTheDocument();
    const result = await screen.findByRole('button', { name: /Stockholm/i });
    expect(mocks.searchDestinations).toHaveBeenCalledWith(
      {
        query: 'Stockholm',
        language: 'en',
        limit: 8,
      },
      { signal: expect.any(AbortSignal) },
    );

    fireEvent.click(result);
    expect(result).toHaveAttribute('aria-pressed', 'true');
    expect(mocks.rememberRecentSearch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'DESTINATION',
        criteria: expect.objectContaining({
          query: 'Stockholm',
          countryCode: 'SE',
          destinationId: 'geo-stockholm',
          provider: 'geoapify',
          latitude: 59.3293,
          longitude: 18.0686,
        }),
      }),
    );
    expect(mocks.push).toHaveBeenCalledWith(
      expect.stringMatching(/^\/destinations\/stockholm-se\?name=Stockholm&country=SE&lat=/),
    );
  });

  it('shows a safe provider error and retries the same query', async () => {
    mocks.searchDestinations
      .mockRejectedValueOnce(new Error('provider details must not be rendered'))
      .mockResolvedValueOnce({ destinations: { results: [destination('Paris')] } });

    render(<DestinationSearch initialQuery="Paris" locale="en" messages={messages} />);

    expect(await screen.findByText('Temporarily unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/provider details/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('button', { name: /Paris/i })).toBeInTheDocument();
    expect(mocks.searchDestinations).toHaveBeenCalledTimes(2);
  });

  it('renders an explicit empty state when the provider returns no destinations', async () => {
    mocks.searchDestinations.mockResolvedValue({ destinations: { results: [] } });

    render(<DestinationSearch initialQuery="zz" locale="en" messages={messages} />);

    await waitFor(() => expect(mocks.searchDestinations).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText('Search cities, countries and destinations', { selector: 'strong' }),
    ).toBeInTheDocument();
    expect(screen.getByText('zz')).toBeInTheDocument();
  });

  it('cancels provider work when the search screen unmounts', () => {
    let signal;
    mocks.searchDestinations.mockImplementation((_query, options) => {
      signal = options.signal;
      return new Promise(() => {});
    });

    const { unmount } = render(
      <DestinationSearch initialQuery="Stockholm" locale="en" messages={messages} />,
    );

    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);
  });

  it('validates short queries before calling the backend', () => {
    render(<DestinationSearch locale="en" messages={messages} />);

    const input = screen.getByPlaceholderText('Search cities, countries and destinations');
    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.submit(input.closest('form'));

    expect(mocks.searchDestinations).not.toHaveBeenCalled();
    expect(
      screen.getByText('Where do you want to go?', { selector: '.field-error' }),
    ).toBeVisible();
  });
});
