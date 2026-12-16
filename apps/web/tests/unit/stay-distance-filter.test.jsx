import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import {
  filterStaysByDistance,
  StayDistanceFilter,
} from '../../src/features/destinations/stay-distance-filter.jsx';

it('keeps all results by default and requires known distance when a limit is active', () => {
  const stays = [
    { distanceMeters: 0 },
    { distanceMeters: 1000 },
    { distanceMeters: 1001 },
    { distanceMeters: null },
    { distanceMeters: -1 },
  ];
  expect(filterStaysByDistance(stays, '')).toEqual(stays);
  expect(filterStaysByDistance(stays, '1000')).toEqual(stays.slice(0, 2));
});

it('provides a labelled distance limit and reports empty filtered results', () => {
  const onChange = vi.fn();
  render(<StayDistanceFilter locale="en" limit="1000" onChange={onChange} empty />);
  const select = screen.getByRole('combobox', { name: 'Distance from selected destination' });
  fireEvent.change(select, { target: { value: '3000' } });
  expect(onChange).toHaveBeenCalledWith('3000');
  expect(screen.getByRole('status')).toHaveTextContent(/No current results/);
});
