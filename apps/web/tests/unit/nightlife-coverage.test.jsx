import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ nearby: vi.fn(), photos: vi.fn() }));

vi.mock('../../src/lib/api-client.js', () => ({
  apiClient: { getNearbyPlaces: mocks.nearby },
}));
vi.mock('../../src/features/destinations/world-photos.js', () => ({
  findPhotos: mocks.photos,
}));
vi.mock('next/image', () => ({
  default: ({ alt, src }) => <span role="img" aria-label={alt} data-src={src} />,
}));

const { Nightlife } = await import('../../src/features/destinations/nightlife.jsx');

const cities = [
  { name: 'Stockholm', countryCode: 'SE', latitude: 59.3293, longitude: 18.0686 },
  { name: 'Barcelona', countryCode: 'ES', latitude: 41.3874, longitude: 2.1686 },
  { name: 'London', countryCode: 'GB', latitude: 51.5072, longitude: -0.1276 },
  { name: 'Lagos', countryCode: 'NG', latitude: 6.5244, longitude: 3.3792 },
  { name: 'Sydney', countryCode: 'AU', latitude: -33.8688, longitude: 151.2093 },
];

const messages = {
  common: { loading: 'Loading…', unavailable: 'Temporarily unavailable', retry: 'Retry' },
};

describe('Worldwide bar card rendering with synthetic provider fixtures', () => {
  beforeEach(() => {
    mocks.nearby.mockReset();
    mocks.photos.mockReset();
    // One credited match and 23 illustrative images exercise both rendering paths.
    const credit = {
      file: 'Fixture.jpg',
      directory: 'a/ab',
      author: 'Fixture photographer',
      license: 'by/4.0',
    };
    mocks.photos.mockImplementation(async (rows) => new Map([[rows[0], credit]]));
  });

  it.each(cities)('renders 24 bar cards and directions for $name', async (city) => {
    const rows = Array.from({ length: 24 }, (_, i) => ({
      name: `Fixture venue ${i + 1}`,
      externalId: `fixture-${i}`,
      provider: 'geoapify',
      latitude: city.latitude,
      longitude: city.longitude,
      countryCode: city.countryCode,
      distanceMeters: i * 10,
      website: 'https://example.com/',
    }));
    mocks.nearby.mockResolvedValue({ places: { provider: 'geoapify', results: rows } });

    const props = { destination: city, locale: 'en', messages, kind: 'bars', website: 'Website' };
    render(<Nightlife {...props} />);

    await screen.findByText('Fixture photographer');
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(24);
    expect(screen.getAllByText('Illustrative photo')).toHaveLength(23);
    for (const [index, card] of cards.entries()) {
      const name = rows[index].name;
      const view = within(card);
      const photoHost = index === 0 ? 'upload.wikimedia.org' : 'images.unsplash.com';
      const directions = view.getByRole('link', { name: `Directions · ${name}` });
      const website = view.getByRole('link', { name: 'Website ↗' });
      const coordinates = `${city.latitude},${city.longitude}`;
      expect(view.getByRole('heading', { name })).toBeInTheDocument();
      expect(view.getByRole('img')).toHaveAttribute('data-src', expect.stringContaining(photoHost));
      expect(directions).toHaveAttribute('href', expect.stringContaining(coordinates));
      expect(website).toHaveAttribute('href', 'https://example.com/');
    }
    expect(mocks.nearby).toHaveBeenCalledWith(
      expect.objectContaining({ categoryGroup: 'bars', limit: 24, latitude: city.latitude }),
    );
    expect(mocks.photos).toHaveBeenCalledWith(
      expect.any(Array),
      'bars',
      'en',
      city.countryCode,
      expect.any(AbortSignal),
    );
  });
});
