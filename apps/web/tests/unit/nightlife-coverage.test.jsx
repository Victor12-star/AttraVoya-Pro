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

describe('Worldwide nightlife card rendering with synthetic provider fixtures', () => {
  beforeEach(() => {
    mocks.nearby.mockReset();
    mocks.photos.mockReset();
    // One credited match and 23 illustrative images exercise both rendering paths.
    mocks.photos.mockImplementation(async (rows) =>
      new Map([
        [
          rows[0],
          {
            file: 'Fixture.jpg',
            directory: 'a/ab',
            author: 'Fixture photographer',
            license: 'by/4.0',
          },
        ],
      ]),
    );
  });

  it.each(cities.flatMap((city) => ['bars', 'nightclubs'].map((kind) => [city, kind])))(
    'renders 24 illustrated cards and directions for %j / %s',
    async (city, kind) => {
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

      render(
        <Nightlife
          destination={city}
          locale="en"
          messages={messages}
          kind={kind}
          website="Website"
        />,
      );

      await screen.findByText('Fixture photographer');
      const cards = screen.getAllByRole('article');
      expect(cards).toHaveLength(24);
      expect(screen.getAllByText('Illustrative photo')).toHaveLength(23);
      for (const [index, card] of cards.entries()) {
        const name = rows[index].name;
        expect(within(card).getByRole('heading', { name })).toBeInTheDocument();
        expect(within(card).getByRole('img')).toHaveAttribute(
          'data-src',
          expect.stringContaining(index === 0 ? 'upload.wikimedia.org' : 'images.unsplash.com'),
        );
        expect(within(card).getByRole('link', { name: `Directions · ${name}` })).toHaveAttribute(
          'href',
          expect.stringContaining(`${city.latitude},${city.longitude}`),
        );
        expect(within(card).getByRole('link', { name: 'Website ↗' })).toHaveAttribute(
          'href',
          'https://example.com/',
        );
      }
      expect(mocks.nearby).toHaveBeenCalledWith(
        expect.objectContaining({ categoryGroup: kind, limit: 24, latitude: city.latitude }),
      );
      expect(mocks.photos).toHaveBeenCalledWith(
        expect.any(Array),
        kind,
        'en',
        city.countryCode,
        expect.any(AbortSignal),
      );
    },
  );
});
