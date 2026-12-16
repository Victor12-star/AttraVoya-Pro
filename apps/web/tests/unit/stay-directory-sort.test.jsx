import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import {
  sortDirectoryStays,
  StayDirectorySort,
} from '../../src/features/destinations/stay-directory-sort.jsx';

const stays = [
  { name: 'Zebra Hotel', distanceMeters: null },
  { name: 'Hotel 10', distanceMeters: 2000 },
  { name: 'Hotel 2', distanceMeters: 0 },
  { name: 'Alpha Hotel', distanceMeters: -1 },
];

it('sorts nearest first without mutating input or treating unknown distance as zero', () => {
  const result = sortDirectoryStays(stays, 'nearest');
  expect(result).toEqual([stays[2], stays[1], stays[0], stays[3]]);
  expect(stays[0].name).toBe('Zebra Hotel');
});

it('supports locale-aware name ordering in both directions', () => {
  expect(sortDirectoryStays(stays, 'name')).toEqual([stays[3], stays[2], stays[1], stays[0]]);
  expect(sortDirectoryStays(stays, 'reverse')).toEqual([stays[0], stays[1], stays[2], stays[3]]);
});

it('reports visible results and lets travellers change sort order', () => {
  const onChange = vi.fn();
  render(
    <StayDirectorySort locale="en" order="nearest" onChange={onChange} visible={2} total={4} />,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 4 current results');
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort accommodation' }), {
    target: { value: 'name' },
  });
  expect(onChange).toHaveBeenCalledWith('name');
});
