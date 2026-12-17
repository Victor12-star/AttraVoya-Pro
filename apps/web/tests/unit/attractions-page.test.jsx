import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getNearbyPlaces: vi.fn(),
}));

vi.mock('../../src/lib/api-client.js', () => ({
  apiClient: {
    getNearbyPlaces: mocks.getNearbyPlaces,
  },
}));

// Isolate optional public photo lookups; category tests must not use a live network.
vi.mock('../../src/features/destinations/world-photos.js', () => ({
  findPhotos: vi.fn().mockResolvedValue(new Map()),
}));

const { AttractionsPage } = await import('../../src/features/destinations/attractions-page.jsx');

const messages = {
  navigation: { thingsToDo: 'Things to do' },
  common: {
    loading: 'Loading…',
    unavailable: 'Temporarily unavailable',
    retry: 'Retry',
  },
  home: { exploreCta: 'Explore destinations' },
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

function attractionsResponse() {
  return {
    places: {
      provider: 'geoapify',
      fetchedAt: '2026-09-04T18:00:00.000Z',
      categoryGroup: 'attractions',
      results: [
        {
          provider: 'geoapify',
          externalId: 'vasa-museum',
          name: 'Vasa Museum',
          formattedAddress: 'Galärvarvsvägen 14, Stockholm, Sweden',
          latitude: 59.328,
          longitude: 18.091,
          distanceMeters: 1400,
          website: 'https://www.vasamuseet.se/',
        },
        {
          provider: 'geoapify',
          externalId: 'safe-place',
          name: 'Waterfront viewpoint',
          formattedAddress: 'Stockholm, Sweden',
          latitude: 59.33,
          longitude: 18.07,
          distanceMeters: 400,
          website: 'javascript:alert(1)',
        },
      ],
    },
  };
}

describe('AttractionsPage', () => {
  beforeEach(() => {
    mocks.getNearbyPlaces.mockReset();
    mocks.getNearbyPlaces.mockResolvedValue(attractionsResponse());
  });

  it('shows photographic category controls and preserves the existing destination links', async () => {
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);
    const categories = screen.getByRole('region', { name: 'Explore by category' });
    expect(within(categories).getByRole('link', { name: 'Museums' })).toHaveAttribute(
      'href',
      expect.stringContaining('/museums?'),
    );
    expect(within(categories).getByRole('link', { name: 'Beaches' })).toHaveAttribute(
      'href',
      expect.stringContaining('/beaches?'),
    );
    expect(within(categories).getByRole('link', { name: 'Family activities' })).toHaveAttribute(
      'href',
      expect.stringContaining('/family?'),
    );
    const nature = within(categories).getByRole('button', { name: 'Nature & Parks' });
    expect(nature.querySelector('img')).toHaveAttribute(
      'src',
      expect.stringContaining('images.pexels.com/photos/30186658/'),
    );
    fireEvent.error(nature.querySelector('img'));
    expect(nature.querySelector('img')).toBeNull();
    expect(nature).toBeEnabled();
    expect(within(categories).queryByRole('button', { name: 'Nightclubs' })).toBeNull();
    await screen.findByRole('heading', { name: 'Vasa Museum' });
  });

  it.each([
    ['Nature & Parks', 'nature'],
    ['Sightseeing', 'sightseeing'],
    ['Zoos & Aquariums', 'zoosAquariums'],
    ['Outdoor picnics', 'outdoor'],
  ])('requests only the selected %s category', async (label, categoryGroup) => {
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);
    await screen.findByRole('heading', { name: 'Vasa Museum' });
    const button = screen.getByRole('button', { name: label });
    fireEvent.click(button);
    await waitFor(() => {
      expect(mocks.getNearbyPlaces).toHaveBeenLastCalledWith({
        categoryGroup,
        latitude: destination.latitude,
        longitude: destination.longitude,
        radiusMeters: 10000,
        limit: 24,
        language: 'en',
      });
    });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    await screen.findByRole('heading', { name: 'Vasa Museum' });
    expect(mocks.getNearbyPlaces).toHaveBeenCalledTimes(2);
  });

  it('reuses the existing bars search without enabling nightclub results', async () => {
    const response = attractionsResponse();
    const [first] = response.places.results;
    mocks.getNearbyPlaces.mockResolvedValueOnce(response);
    mocks.getNearbyPlaces.mockResolvedValueOnce({
      places: { provider: 'geoapify', results: [{ ...first, name: 'Example Bar' }] },
    });
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);
    await screen.findByRole('heading', { name: 'Vasa Museum' });
    fireEvent.click(screen.getByRole('button', { name: 'Bars' }));
    expect(await screen.findByRole('heading', { name: 'Example Bar' })).toBeVisible();
    expect(mocks.getNearbyPlaces).toHaveBeenLastCalledWith(
      expect.objectContaining({ categoryGroup: 'bars', radiusMeters: 15000 }),
    );
    expect(mocks.getNearbyPlaces).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('heading', { name: 'Vasa Museum' })).toBeNull();
  });

  it('ignores a delayed response after the customer selects another category', async () => {
    let finish;
    mocks.getNearbyPlaces
      .mockResolvedValueOnce(attractionsResponse())
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValueOnce({
        places: { results: [{ name: 'Selected landmark', externalId: 'landmark' }] },
      });
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);
    await screen.findByRole('heading', { name: 'Vasa Museum' });
    fireEvent.click(screen.getByRole('button', { name: 'Nature & Parks' }));
    await waitFor(() => expect(mocks.getNearbyPlaces).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole('button', { name: 'Sightseeing' }));
    await screen.findByRole('heading', { name: 'Selected landmark' });
    await act(async () => finish(attractionsResponse()));
    expect(screen.queryByRole('heading', { name: 'Vasa Museum' })).toBeNull();
  });

  it('collapses identical named locations across provider IDs and retains distinct sites', async () => {
    const response = attractionsResponse();
    const [first] = response.places.results;
    response.places.results.push(
      { ...first, externalId: 'duplicate' },
      { ...first, externalId: 'another', latitude: 59.4 },
    );
    mocks.getNearbyPlaces.mockResolvedValue(response);
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);
    expect(await screen.findAllByRole('heading', { name: 'Vasa Museum' })).toHaveLength(2);
  });
  it('groups mapped landmarks while keeping nearby monuments separate', async () => {
    const response = attractionsResponse();
    response.places.results = [
      ['Trafalgar Square', 51.50845],
      ['Trafalgar Square', 51.50802],
      ["Nelson's Column", 51.50776],
    ].map(([name, latitude], i) => ({
      ...response.places.results[0],
      name,
      latitude,
      longitude: -0.128,
      externalId: String(i),
    }));
    mocks.getNearbyPlaces.mockResolvedValue(response);
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);
    expect(await screen.findAllByRole('heading', { name: 'Trafalgar Square' })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: "Nelson's Column" })).toBeInTheDocument();
  });
  it('filters address and service labels while keeping named sights and putting matched landmarks first', async () => {
    const rows = [
      { name: 'Bode Thomas Police Station', categories: ['service.police', 'tourism.sights'] },
      { name: 'Commissariat', categories: ['service.police'] },
      { name: 'Abagbo', city: 'Abagbo', categories: ['tourism.sights.wreck'] },
      { name: 'Oko Agbo 101241', city: 'Oko Agbo', postcode: '101241' },
      { name: 'Kings College Road', categories: ['tourism.sights.memorial.monument'] },
      { name: 'cluster' },
      { name: 'Stockholm' },
      { name: 'Harbour wreck', categories: ['tourism.sights.wreck'], distanceMeters: 20 },
      { name: 'Water House', latitude: 6.4526, longitude: 3.39099, distanceMeters: 446 },
      { name: 'Historic Police Station Museum', distanceMeters: 10 },
      { name: 'Abbey Road', categories: ['tourism.attraction'], distanceMeters: 40 },
    ];
    mocks.getNearbyPlaces.mockResolvedValue({ places: { results: rows } });
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);
    expect((await screen.findAllByRole('heading', { level: 2 })).map((h) => h.textContent)).toEqual(
      ['Water House', 'Historic Police Station Museum', 'Harbour wreck', 'Abbey Road'],
    );
  });
  it('shows the empty state when only unnamed localities remain', async () => {
    mocks.getNearbyPlaces.mockResolvedValue({
      places: { results: [{ name: 'Abagbo', city: 'Abagbo' }] },
    });
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);
    expect(
      await screen.findByText('No attractions were found in this search area.'),
    ).toBeInTheDocument();
  });
  it('loads normalized real attractions through the provider-neutral places API', async () => {
    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);

    expect(
      screen.getByRole('heading', { name: 'Attractions in Stockholm', level: 1 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Vasa Museum', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Waterfront viewpoint')).toBeInTheDocument();
    expect(screen.getByText('1.4 km')).toBeInTheDocument();
    expect(screen.getByText('Geoapify')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Website' })).toHaveAttribute(
      'href',
      'https://www.vasamuseet.se/',
    );
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull();

    expect(mocks.getNearbyPlaces).toHaveBeenCalledWith({
      categoryGroup: 'attractions',
      latitude: 59.3293,
      longitude: 18.0686,
      radiusMeters: 10000,
      limit: 24,
      language: 'en',
    });
  });

  it('shows an honest empty state when the provider returns no attractions', async () => {
    mocks.getNearbyPlaces.mockResolvedValue({
      places: { provider: 'geoapify', results: [] },
    });

    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);

    expect(
      await screen.findByText('No attractions were found in this search area.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Vasa Museum' })).not.toBeInTheDocument();
  });

  it('contains provider failure details and retries through the same API contract', async () => {
    mocks.getNearbyPlaces
      .mockRejectedValueOnce(new Error('secret provider details must never leak'))
      .mockResolvedValueOnce(attractionsResponse());

    render(<AttractionsPage destination={destination} locale="en" messages={messages} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Attractions could not be loaded right now.',
    );
    expect(screen.queryByText(/secret provider details/i)).not.toBeInTheDocument();

    screen.getByRole('button', { name: 'Retry' }).click();
    expect(
      await screen.findByRole('heading', { name: 'Vasa Museum', level: 2 }),
    ).toBeInTheDocument();
    expect(mocks.getNearbyPlaces).toHaveBeenCalledTimes(2);
  });

  it('renders invalid destination state without calling the places provider', async () => {
    render(<AttractionsPage destination={null} locale="en" messages={messages} />);

    expect(
      screen.getByRole('heading', { name: 'Temporarily unavailable', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore destinations' })).toHaveAttribute(
      'href',
      '/destinations',
    );
    await waitFor(() => expect(mocks.getNearbyPlaces).not.toHaveBeenCalled());
  });
});
