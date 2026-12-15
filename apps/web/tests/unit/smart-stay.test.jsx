import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { SmartStay } from '../../src/features/destinations/smart-stay.jsx';
import { recommendStays } from '../../src/features/destinations/smart-stay.js';

const stays = [
  {
    key: 'a',
    name: 'Hotel A',
    accommodationType: 'HOTEL',
    amenities: [],
    distanceMeters: 200,
  },
  {
    key: 'b',
    name: 'Hotel B',
    accommodationType: 'HOTEL',
    amenities: ['KITCHEN', 'FAMILY_ROOM'],
    distanceMeters: 1000,
  },
  {
    key: 'c',
    name: 'Hostel C',
    accommodationType: 'HOSTEL',
    amenities: [],
    distanceMeters: 50,
  },
];

it('requires explicit preferences and never infers missing facilities', () => {
  expect(recommendStays(stays, { type: '', amenities: [], near: false })).toEqual([]);
  const access = { type: '', amenities: ['STEP_FREE_ACCESS'], near: false };
  expect(recommendStays(stays, access)).toEqual([]);
  const rows = recommendStays(stays, { type: '', amenities: ['KITCHEN'], near: false });
  expect(rows.map((row) => row.stay.key)).toEqual(['b']);
});

it('prioritizes reported matches and then known distance within the selected type', () => {
  const rows = recommendStays(stays, {
    type: 'HOTEL',
    amenities: ['KITCHEN', 'POOL'],
    near: true,
  });
  expect(rows.map((row) => row.stay.key)).toEqual(['b', 'a']);
  expect(rows[0].matches.map((item) => item.code)).toEqual(['KITCHEN']);
  expect(rows[0].unknown.map((item) => item.code)).toEqual(['POOL']);
});

it('explains recommendations and opens only a property chosen by the traveller', () => {
  const onView = vi.fn();
  render(<SmartStay stays={stays} onView={onView} />);
  fireEvent.click(screen.getByRole('button', { name: 'Smart Stay' }));
  const region = screen.getByRole('region', { name: 'Smart Stay' });
  fireEvent.click(within(region).getByRole('checkbox', { name: 'Step-free access' }));
  expect(within(region).getByText(/No evidence-backed matches/)).toBeVisible();
  fireEvent.click(within(region).getByRole('checkbox', { name: 'Kitchen' }));
  expect(within(region).getByText('Provider reported: Kitchen')).toBeVisible();
  expect(within(region).getByText('Not confirmed: Step-free access')).toBeVisible();
  expect(onView).not.toHaveBeenCalled();
  fireEvent.click(within(region).getByRole('button', { name: 'Explore: Hotel B' }));
  expect(onView).toHaveBeenCalledWith('b');
});

it('explains reported and unknown preferences in Arabic without selecting a property', () => {
  const onView = vi.fn();
  render(<SmartStay stays={stays} locale="ar" onView={onView} />);
  fireEvent.click(screen.getByRole('button', { name: 'Smart Stay' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'دخول دون درجات' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'مطبخ' }));
  expect(screen.getByText('وفقًا لبيانات المزوّد: مطبخ')).toBeVisible();
  expect(screen.getByText('غير مؤكد: دخول دون درجات')).toBeVisible();
  expect(onView).not.toHaveBeenCalled();
});
