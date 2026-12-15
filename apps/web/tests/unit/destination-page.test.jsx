import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getNearbyPlaces: vi.fn(),
  getWeather: vi.fn(),
  searchImages: vi.fn(),
}));

vi.mock('../../src/lib/api-client.js', () => ({
  apiClient: {
    getNearbyPlaces: mocks.getNearbyPlaces,
    getWeather: mocks.getWeather,
    searchImages: mocks.searchImages,
  },
}));

vi.mock('next/image', () => ({
  default: ({ alt, src }) => <span role="img" aria-label={alt} data-src={src} />,
}));

const { DestinationPage } = await import('../../src/features/destinations/destination-page.jsx');

const messages = {
  navigation: {
    explore: 'Explore',
    stays: 'Stays',
    thingsToDo: 'Things to do',
    nearby: 'Nearby',
  },
  common: {
    loading: 'Loading…',
    unavailable: 'Temporarily unavailable',
    retry: 'Retry',
    chooseCurrency: 'Choose currency',
    chooseLanguage: 'Choose language',
  },
  home: { exploreCta: 'Explore destinations' },
  search: { destinationQuestion: 'Where do you want to go?' },
  safety: { title: 'Safety & emergency' },
};

const destination = {
  provider: 'geoapify',
  externalId: 'place-stockholm',
  name: 'Stockholm',
  state: 'Stockholm County',
  countryCode: 'SE',
  countryDisplayName: 'Sweden',
  latitude: 59.3293,
  longitude: 18.0686,
  timeZone: 'Europe/Stockholm',
  slug: 'stockholm-se',
};

function weatherResponse() {
  return {
    weather: {
      provider: 'openmeteo',
      current: {
        temperatureC: 14,
        feelsLikeC: 12.5,
        windSpeedKmh: 18,
        precipitationMm: 0,
      },
    },
  };
}

function imageResponse() {
  return {
    images: {
      attribution: { providerUrl: 'https://www.pexels.com' },
      photos: [
        {
          alt: 'Stockholm waterfront',
          sources: { large: 'https://images.pexels.com/photos/123/example.jpeg' },
          photographer: {
            name: 'Example Photographer',
            profileUrl: 'https://www.pexels.com/@example',
          },
        },
      ],
    },
  };
}

describe('DestinationPage', () => {
  beforeEach(() => {
    mocks.getWeather.mockReset();
    mocks.searchImages.mockReset();
    mocks.getWeather.mockResolvedValue(weatherResponse());
    mocks.searchImages.mockResolvedValue(imageResponse());
  });

  it('renders provider destination data, real weather and configured Pexels imagery', async () => {
    render(<DestinationPage destination={destination} locale="en" messages={messages} />);

    expect(screen.getByRole('heading', { name: 'Stockholm', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Geoapify')).toBeInTheDocument();
    expect(await screen.findByText('14 °C')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Stockholm waterfront' })).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    const linkNamed = (name) => links.find((link) => link.textContent.trim() === name);

    expect(linkNamed('Pexels')).toHaveAttribute('href', 'https://www.pexels.com');
    expect(linkNamed('Stays')).toHaveAttribute('href', expect.stringContaining('/accommodation?'));
    expect(linkNamed('Stays')).toHaveAttribute(
      'href',
      expect.stringContaining('destination=Stockholm'),
    );

    const destinationLinks = {
      Airports: '/destinations/stockholm-se/airports?',
      ATMs: '/destinations/stockholm-se/atms?',
      Parking: '/destinations/stockholm-se/parking?',
      Hospitals: '/destinations/stockholm-se/hospitals?',
      Pharmacies: '/destinations/stockholm-se/pharmacies?',
      'Police stations': '/destinations/stockholm-se/police?',
      Museums: '/destinations/stockholm-se/museums?',
      Events: '/destinations/stockholm-se/events?',
      News: '/destinations/stockholm-se/news?',
      Restaurants: '/destinations/stockholm-se/restaurants?',
      Cafés: '/destinations/stockholm-se/cafes?',
      Beaches: '/destinations/stockholm-se/beaches?',
      Shopping: '/destinations/stockholm-se/shopping?',
      Supermarkets: '/destinations/stockholm-se/supermarkets?',
      Transport: '/destinations/stockholm-se/transport?',
    };

    for (const [name, href] of Object.entries(destinationLinks)) {
      expect(linkNamed(name)).toHaveAttribute('href', expect.stringContaining(href));
    }

    expect(mocks.getWeather).toHaveBeenCalledWith(
      {
        latitude: 59.3293,
        longitude: 18.0686,
        forecastDays: 4,
        timezone: 'Europe/Stockholm',
      },
      { signal: expect.any(AbortSignal) },
    );
    expect(mocks.searchImages).toHaveBeenCalledWith(
      {
        query: 'Stockholm Sweden',
        orientation: 'landscape',
        perPage: 1,
      },
      { signal: expect.any(AbortSignal) },
    );
  });

  it('keeps missing imagery honest and exposes a working retry control', async () => {
    mocks.searchImages
      .mockRejectedValueOnce(new Error('provider unavailable'))
      .mockResolvedValueOnce(imageResponse());

    render(<DestinationPage destination={destination} locale="en" messages={messages} />);

    await waitFor(() => expect(mocks.searchImages).toHaveBeenCalledTimes(1));
    const retryButtons = await screen.findAllByRole('button', { name: 'Retry' });
    retryButtons[0].click();

    expect(await screen.findByRole('img', { name: 'Stockholm waterfront' })).toBeInTheDocument();
    expect(mocks.searchImages).toHaveBeenCalledTimes(2);
  });

  it('shows weather failure safely and retries through the same backend contract', async () => {
    mocks.getWeather
      .mockRejectedValueOnce(new Error('details should not leak'))
      .mockResolvedValueOnce(weatherResponse());

    render(<DestinationPage destination={destination} locale="en" messages={messages} />);

    const weatherRegion = screen.getByRole('region', { name: 'Current weather' });
    expect(await within(weatherRegion).findByText('Temporarily unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/details should not leak/i)).not.toBeInTheDocument();

    within(weatherRegion).getByRole('button', { name: 'Retry' }).click();
    expect(await within(weatherRegion).findByText('14 °C')).toBeInTheDocument();
    expect(mocks.getWeather).toHaveBeenCalledTimes(2);
  });

  it('cancels independent provider work when navigation leaves the page', () => {
    const signals = {};
    mocks.getWeather.mockImplementation((_query, options) => {
      signals.weather = options.signal;
      return new Promise(() => {});
    });
    mocks.searchImages.mockImplementation((_query, options) => {
      signals.image = options.signal;
      return new Promise(() => {});
    });

    const { unmount } = render(
      <DestinationPage destination={destination} locale="en" messages={messages} />,
    );

    expect(signals.weather.aborted).toBe(false);
    expect(signals.image.aborted).toBe(false);

    unmount();

    expect(signals.weather.aborted).toBe(true);
    expect(signals.image.aborted).toBe(true);
  });

  it('renders an explicit invalid-link state without calling providers', () => {
    render(<DestinationPage destination={null} locale="en" messages={messages} />);

    expect(screen.getByRole('heading', { name: 'Temporarily unavailable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore destinations' })).toHaveAttribute(
      'href',
      '/destinations',
    );
    expect(mocks.getWeather).not.toHaveBeenCalled();
    expect(mocks.searchImages).not.toHaveBeenCalled();
  });
});

it('shows only Bars and clears venue results when the panel closes', async () => {
  mocks.getNearbyPlaces
    .mockResolvedValueOnce({
      places: {
        results: [{ name: 'City Bar', latitude: 59.33, longitude: 18.06, countryCode: 'SE' }],
      },
    })
    .mockRejectedValueOnce(new Error('private error'));
  render(<DestinationPage destination={destination} locale="en" messages={messages} />);
  expect(screen.queryByRole('button', { name: 'Nightclubs' })).toBeNull();
  const bars = screen.getByRole('button', { name: 'Bars' });
  expect(bars).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(bars);
  expect(bars).toHaveAttribute('aria-expanded', 'true');
  expect(await screen.findByText('City Bar')).toBeInTheDocument();
  expect(mocks.getNearbyPlaces).toHaveBeenLastCalledWith(
    expect.objectContaining({ categoryGroup: 'bars', latitude: 59.3293 }),
  );
  expect(screen.getByRole('link', { name: 'Directions · City Bar' })).toHaveAttribute(
    'href',
    expect.stringContaining('59.33,18.06'),
  );
  fireEvent.click(bars);
  expect(bars).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByText('City Bar')).toBeNull();
  fireEvent.click(bars);
  expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
  expect(mocks.getNearbyPlaces).toHaveBeenLastCalledWith(
    expect.objectContaining({ categoryGroup: 'bars' }),
  );
  expect(screen.queryByText('City Bar')).toBeNull();
  expect(screen.queryByText('private error')).toBeNull();
});

it('distinguishes malformed nightlife results from a successful empty retry', async () => {
  mocks.getNearbyPlaces
    .mockResolvedValueOnce({ places: {} })
    .mockResolvedValueOnce({ places: { results: [] } });
  render(<DestinationPage destination={destination} locale="en" messages={messages} />);
  fireEvent.click(screen.getByRole('button', { name: 'Bars' }));
  const region = screen.getByRole('region', { name: 'Bars · Stockholm' });
  expect(await within(region).findByText('Temporarily unavailable')).toBeInTheDocument();
  expect(within(region).queryByText('No nearby venues found.')).toBeNull();
  fireEvent.click(within(region).getByRole('button', { name: 'Retry' }));
  expect(await within(region).findByText('No nearby venues found.')).toBeInTheDocument();
  expect(within(region).queryByText('Temporarily unavailable')).toBeNull();
});
