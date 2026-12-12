import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SearchExperience } from '../../src/features/home/search-experience.jsx';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
const messages = {
  navigation: { flights: 'Flights', stays: 'Stays', explore: 'Explore' },
  search: { destinationQuestion: 'Where?', destinationPlaceholder: 'City' },
  common: { search: 'Search' },
};
it('keeps guest itinerary fields separate when changing travel options', () => {
  render(<SearchExperience messages={messages} />);
  const airport = screen.getByRole('textbox', { name: 'Departure airport code' });
  fireEvent.change(airport, { target: { value: 'ARN' } });
  fireEvent.click(screen.getByText('Stays'));
  expect(airport).not.toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Destination city' })).toBeVisible();
  fireEvent.click(screen.getByText('Flights'));
  expect(airport).toHaveValue('ARN');
  expect(screen.getByRole('button', { name: 'Check travel details' })).toBeVisible();
});
it('still routes public destination searches without login', () => {
  render(<SearchExperience messages={messages} locale="sv" />);
  expect(screen.getByLabelText('Avreseflygplatsens kod')).toBeVisible();
  fireEvent.click(screen.getByText('Explore'));
  fireEvent.change(screen.getByPlaceholderText('City'), { target: { value: 'Cape Town' } });
  fireEvent.click(screen.getByText('Search'));
  expect(push).toHaveBeenCalledWith('/search?mode=explore&q=Cape%20Town');
});
