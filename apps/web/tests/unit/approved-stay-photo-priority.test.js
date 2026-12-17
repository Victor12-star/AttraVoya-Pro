import { expect, it, vi } from 'vitest';

import { findStayExteriorPhotos } from '../../src/features/stays/stay-exterior-photos.js';

const mocks = vi.hoisted(() => ({ findApprovedStayMedia: vi.fn() }));
vi.mock('../../src/features/stays/approved-stay-media.js', () => mocks);

const stay = { key: 'example', name: 'Example Hotel', photos: [] };
const credit = {
  source: 'official',
  file: '/stay-media/example-hotel.jpg',
  assetPath: '/stay-media/example-hotel.jpg',
  sourceUrl: 'https://example.com/hotel/gallery',
  author: 'Example Hotel',
};

it('uses an approved property photo without an external lookup', async () => {
  mocks.findApprovedStayMedia.mockReturnValue(credit);
  const request = vi.fn();
  const result = await findStayExteriorPhotos([stay], 'en', 'SE', undefined, request);
  expect(result.get(stay.key)).toEqual(credit);
  expect(request).not.toHaveBeenCalled();
});

it('does not replace a supplier exterior with an official catalogue photo', async () => {
  mocks.findApprovedStayMedia.mockReturnValue(credit);
  const request = vi.fn();
  const supplied = { ...stay, photos: [{ category: 'EXTERIOR' }] };
  const result = await findStayExteriorPhotos([supplied], 'en', 'SE', undefined, request);
  expect(result.size).toBe(0);
  expect(request).not.toHaveBeenCalled();
});
