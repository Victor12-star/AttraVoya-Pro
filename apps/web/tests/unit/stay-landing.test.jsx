import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import messages from '../../messages/en.json';
import { StayLanding } from '../../src/features/stays/stay-landing.jsx';
import { StayPhoto } from '../../src/features/stays/stay-photo.jsx';

vi.mock('../../src/features/flights/standard-search.jsx', () => ({
  StandardSearch: ({ kind }) => <div data-testid="existing-search">{kind}</div>,
}));

it('keeps the existing stay search and independent budget route', () => {
  render(<StayLanding locale="en" messages={messages} />);
  expect(screen.getByRole('heading', { name: 'Find your perfect stay' })).toBeVisible();
  expect(screen.getByTestId('existing-search')).toHaveTextContent('stay');
  expect(screen.getByRole('link', { name: 'Find a stay' })).toHaveAttribute('href', '#stay-search');
  expect(screen.getByRole('link', { name: 'Plan from budget' })).toHaveAttribute(
    'href',
    '/plan-by-budget',
  );
  const categories = screen.getByRole('region', { name: 'Browse by accommodation type' });
  expect(within(categories).getAllByRole('figure')).toHaveLength(9);
  const inspiration = screen.getByRole('region', { name: 'More stay inspiration' });
  expect(within(inspiration).getAllByRole('figure')).toHaveLength(3);
  const destinations = screen.getByRole('region', { name: 'Popular destinations' });
  expect(within(destinations).getAllByRole('listitem')).toHaveLength(8);
  expect(within(destinations).getByRole('button', { name: 'Previous destinations' })).toBeDisabled();
  expect(within(destinations).getByRole('button', { name: 'Next destinations' })).toBeInTheDocument();
  expect(within(categories).getByText(/not specific properties, rates or offers/)).toBeVisible();
  expect(screen.getByRole('link', { name: /Stockholm/ })).toHaveAttribute(
    'href',
    '/search?mode=explore&q=Stockholm',
  );
});

it('preserves the photo frame and shows a local fallback on image failure', () => {
  const { container } = render(<StayPhoto src="/images/family-beach-780.webp" locale="sv" />);
  const image = container.querySelector('img');
  if (!image) throw new Error('Expected inspiration photo');
  fireEvent.error(image);
  expect(screen.getByText('Bild saknas')).toBeVisible();
  expect(container.querySelector('img')).toBeNull();
});
