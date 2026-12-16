import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import {
  filterStaysByFacility,
  reportedFacilityOptions,
  StayFacilityFilter,
} from '../../src/features/destinations/stay-facility-filter.jsx';

const stays = [
  { amenities: ['KITCHEN', 'POOL'] },
  { amenities: ['KITCHEN'] },
  { amenities: [] },
  { amenities: ['UNSUPPORTED'] },
];

it('offers only reported facilities and does not infer unavailable facilities', () => {
  expect(reportedFacilityOptions(stays).map((item) => item.code)).toEqual(['KITCHEN', 'POOL']);
  expect(filterStaysByFacility(stays, '')).toEqual(stays);
  expect(filterStaysByFacility(stays, 'POOL')).toEqual(stays.slice(0, 1));
  expect(filterStaysByFacility(stays, 'KITCHEN')).toEqual(stays.slice(0, 2));
});

it('does not present a facility filter without supporting provider data', () => {
  render(<StayFacilityFilter stays={stays.slice(2)} locale="en" facility="" />);
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByText('No facility data is reported for the current results.')).toBeVisible();
});

it('allows filtering only by current reported facility options', () => {
  const onChange = vi.fn();
  render(<StayFacilityFilter stays={stays} locale="en" facility="" onChange={onChange} />);
  const select = screen.getByRole('combobox', { name: 'Provider-reported facilities' });
  expect(screen.queryByRole('option', { name: 'Family room' })).toBeNull();
  fireEvent.change(select, { target: { value: 'POOL' } });
  expect(onChange).toHaveBeenCalledWith('POOL');
});
