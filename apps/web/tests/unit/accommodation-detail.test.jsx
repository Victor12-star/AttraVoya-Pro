import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { AccommodationDetail } from '../../src/features/destinations/accommodation-detail.jsx';

const stay = {
  name: 'Example Hotel',
  accommodationType: 'HOTEL',
  formattedAddress: 'Stockholm, Sweden',
  website: 'https://example.com/',
};

const photos = Array.from({ length: 4 }, (_, index) => ({
  key: String(index),
  url: `https://media.example.com/hotel/${index}.jpg`,
  alt: `Property photo ${index + 1}`,
  category: 'ROOM',
  attribution: 'Example provider',
}));

it('previews three provider photos and delegates the full gallery to its parent', () => {
  const onOpenGallery = vi.fn();
  const onPhotoError = vi.fn();
  render(
    <AccommodationDetail
      stay={stay}
      photos={photos}
      onOpenGallery={onOpenGallery}
      onPhotoError={onPhotoError}
    />,
  );
  expect(screen.getByRole('heading', { name: stay.name })).toBeVisible();
  expect(screen.getAllByRole('img')).toHaveLength(3);
  expect(screen.getAllByText('Example provider')).toHaveLength(3);
  const gallery = screen.getByRole('button', { name: 'View photos (4)' });
  fireEvent.click(gallery);
  expect(onOpenGallery).toHaveBeenCalledWith(gallery);
  fireEvent.error(screen.getByRole('img', { name: 'Property photo 1' }));
  expect(onPhotoError).toHaveBeenCalledWith(photos[0].url);
});

it('retains property information and labels illustrative photos without inventing live rates', () => {
  const onOpenGallery = vi.fn();
  render(
    <AccommodationDetail
      stay={stay}
      photos={[]}
      onOpenGallery={onOpenGallery}
      onPhotoError={vi.fn()}
    />,
  );
  expect(screen.getByText('Illustrative photo')).toBeVisible();
  expect(document.querySelector('img[alt=""]')).toHaveAttribute(
    'src',
    expect.stringContaining('images.pexels.com/photos/19889107/'),
  );
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByRole('button', { name: /View photos/ })).toBeNull();
  expect(screen.getByText('Property photos are not available from this provider.')).toBeVisible();
  expect(screen.getByText('Stockholm, Sweden')).toBeVisible();
  expect(screen.getByText(/Live room prices and availability are not connected/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Website' })).toHaveAttribute('href', stay.website);
});
