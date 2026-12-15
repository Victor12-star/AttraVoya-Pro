import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { FamilyFit } from '../../src/features/destinations/family-fit.jsx';
import { familyFitEvidence } from '../../src/features/destinations/family-fit.js';
import { parseStayParty } from '../../src/features/flights/travel-search-draft.js';

it('validates child ages and room counts using the shared stay rules', () => {
  const valid = { adults: '2', rooms: '2', children: '0, 5' };
  expect(parseStayParty(valid)).toEqual({ adults: 2, rooms: 2, childAges: [0, 5] });
  for (const invalid of [
    { ...valid, children: '18' },
    { ...valid, children: '5,' },
    { ...valid, rooms: '3' },
    { ...valid, adults: '8' },
  ]) {
    expect(parseStayParty(invalid)).toBeNull();
  }
});

it('never treats missing facilities or invalid evidence as confirmed', () => {
  expect(familyFitEvidence(null).every((item) => item.status === 'unknown')).toBe(true);
  const checks = familyFitEvidence(['KITCHEN', 'KITCHEN', 'UNKNOWN', true, null]);
  expect(checks.filter((item) => item.status === 'reported').map((item) => item.id)).toEqual([
    'kitchen',
  ]);
});

it('shows party size locally without promising capacity or inventory', () => {
  render(<FamilyFit amenities={[]} />);
  fireEvent.change(screen.getByLabelText('Children’s ages (comma separated)'), {
    target: { value: '0, 5' },
  });
  expect(screen.getByRole('status')).toHaveTextContent(
    'Guests: 4 · Rooms: 1. Capacity not confirmed.',
  );
  expect(screen.getAllByText('Not confirmed')).toHaveLength(12);
  fireEvent.change(screen.getByLabelText('Rooms'), { target: { value: '3' } });
  expect(screen.getByRole('status')).toHaveTextContent(/at least one adult per room/);
});

it('labels exact reported amenities and leaves all other facilities unknown', () => {
  render(<FamilyFit amenities={['FAMILY_ROOM', 'POOL']} locale="sv" />);
  const region = screen.getByRole('region', { name: 'Family Fit' });
  expect(within(region).getAllByText('Uppges av leverantören')).toHaveLength(2);
  expect(within(region).getAllByText('Ej bekräftat')).toHaveLength(10);
});

it('preserves unknown capacity and reported facilities in Arabic', () => {
  render(<FamilyFit amenities={['KITCHEN']} locale="ar" />);
  fireEvent.change(screen.getByLabelText(/أعمار الأطفال/), {
    target: { value: '0, 5' },
  });
  expect(screen.getByRole('status')).toHaveTextContent('النزلاء: 4');
  expect(screen.getByRole('status')).toHaveTextContent('سعة الغرفة غير مؤكدة.');
  expect(screen.getAllByText('وفقًا لبيانات المزوّد')).toHaveLength(1);
  expect(screen.getAllByText('غير مؤكد')).toHaveLength(11);
});
