import { expect, it } from 'vitest';

import { findApprovedStayMedia } from '../../src/features/stays/approved-stay-media.js';

const stay = {
  name: 'Example Hotel',
  formattedAddress: 'Example Street 1, Stockholm, Sweden',
  accommodationType: 'HOTEL',
};
const record = {
  country: 'SE',
  accommodationType: 'HOTEL',
  name: stay.name,
  address: stay.formattedAddress,
  status: 'APPROVED',
  scope: 'COMMERCIAL_WEB_DISPLAY_AND_LOCAL_COPY',
  category: 'EXTERIOR',
  permissionRef: 'test-approval-1',
  approvedOn: '2026-01-01',
  expiresOn: '2027-01-01',
  assetPath: '/stay-media/example-hotel.jpg',
  sourceUrl: 'https://example.com/hotel/gallery',
  credit: 'Example Hotel',
};
const now = new Date('2026-12-17T12:00:00Z');

it('returns no real property photo until a reviewed permission record is added', () => {
  expect(findApprovedStayMedia(stay, 'SE')).toBeNull();
});

it('matches only the authorized property and exposes no private permission reference', () => {
  const result = findApprovedStayMedia(stay, 'SE', [record], now);
  expect(result).toEqual({
    source: 'official',
    file: record.assetPath,
    assetPath: record.assetPath,
    sourceUrl: record.sourceUrl,
    author: record.credit,
  });
  expect(findApprovedStayMedia(stay, 'NO', [record], now)).toBeNull();
  const other = { ...stay, formattedAddress: 'Other Street 1, Stockholm, Sweden' };
  expect(findApprovedStayMedia(other, 'SE', [record], now)).toBeNull();
  expect(findApprovedStayMedia(stay, 'SE', [record, record], now)).toBeNull();
});

it.each([
  { status: 'PENDING' },
  { status: 'REVOKED' },
  { scope: 'EDITORIAL_ONLY' },
  { category: 'ROOM' },
  { permissionRef: '' },
  { approvedOn: '2027-01-01' },
  { approvedOn: '2026-02-31' },
  { expiresOn: '2026-12-16' },
  { expiresOn: '2026-13-31' },
  { assetPath: 'https://example.com/hotel.jpg' },
  { assetPath: '/stay-media/../secret.jpg' },
  { assetPath: '/stay-media/example.svg' },
  { sourceUrl: 'javascript:alert(1)' },
  { sourceUrl: 'http://example.com/hotel' },
  { sourceUrl: 'https://user:password@example.com/hotel' },
  { credit: '' },
])('rejects invalid permission, scope or unsafe media metadata %j', (change) => {
  const result = findApprovedStayMedia(stay, 'SE', [{ ...record, ...change }], now);
  expect(result).toBeNull();
});

it('accepts a reviewed grant without an expiry when explicitly recorded', () => {
  const result = findApprovedStayMedia(stay, 'SE', [{ ...record, expiresOn: null }], now);
  expect(result?.assetPath).toBe(record.assetPath);
});
