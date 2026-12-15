import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import messages from '../../messages/en.json';
import { StayLanding } from '../../src/features/stays/stay-landing.jsx';
import { getStayLandingCopy } from '../../src/features/stays/stay-landing-copy.js';
import { StayPhoto } from '../../src/features/stays/stay-photo.jsx';

vi.mock('../../src/features/flights/standard-search.jsx', () => ({
  StandardSearch: ({ kind }) => <div data-testid="existing-search">{kind}</div>,
}));

it('keeps the existing stay search and independent budget route', () => {
  render(<StayLanding locale="en" messages={messages} />);
  expect(screen.getByRole('heading', { name: 'Find your perfect stay' })).toBeVisible();
  expect(screen.getByTestId('existing-search')).toHaveTextContent('stay');
  expect(screen.getByRole('link', { name: 'Find a stay' })).toHaveAttribute(
    'href',
    '/search?mode=accommodation',
  );
  expect(screen.getByRole('link', { name: 'Plan from budget' })).toHaveAttribute(
    'href',
    '/plan-by-budget',
  );
  const categories = screen.getByRole('region', { name: 'Browse by accommodation type' });
  expect(within(categories).getAllByRole('figure')).toHaveLength(4);
  expect(within(categories).getAllByRole('link')).toHaveLength(5);
  expect(within(categories).getAllByText('Inspiration only')).toHaveLength(4);
  const inspiration = screen.getByRole('region', { name: 'More stay inspiration' });
  expect(within(inspiration).getAllByRole('figure')).toHaveLength(3);
  const destinations = screen.getByRole('region', { name: 'Popular destinations' });
  expect(within(destinations).getAllByRole('listitem')).toHaveLength(20);
  const previous = within(destinations).getByRole('button', { name: 'Previous destinations' });
  expect(previous).toBeDisabled();
  const next = within(destinations).getByRole('button', { name: 'Next destinations' });
  expect(next).toBeInTheDocument();
  expect(within(categories).getByText(/not specific properties, rates or offers/)).toBeVisible();
  expect(screen.getByRole('link', { name: /Stockholm/ })).toHaveAttribute(
    'href',
    '/search?mode=accommodation&q=Stockholm',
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

it.each([
  ['Hotels', 'HOTEL'],
  ['Apartments', 'SHORT_TERM_RENTAL'],
  ['Guesthouses', 'GUEST_HOUSE'],
  ['Hostels', 'HOSTEL'],
  ['Cabins', 'COTTAGE'],
])('connects %s to the supported directory filter', (label, type) => {
  render(<StayLanding locale="en" messages={messages} />);
  const categories = screen.getByRole('region', { name: 'Browse by accommodation type' });
  const link = within(categories).getByRole('link', { name: new RegExp(label) });
  expect(link).toHaveAttribute('href', `/search?mode=accommodation&type=${type}`);
});

it('renders a replacement photograph after the previous source failed', () => {
  const { container, rerender } = render(<StayPhoto src="/images/family-beach-780.webp" />);
  const image = container.querySelector('img');
  if (!image) throw new Error('Expected initial photograph');
  fireEvent.error(image);
  expect(screen.getByText('Photo unavailable')).toBeVisible();

  rerender(<StayPhoto src="/images/family-beach-1200.webp" />);
  expect(screen.queryByText('Photo unavailable')).toBeNull();
  const replacement = container.querySelector('img');
  expect(replacement).not.toBeNull();
  expect(replacement?.getAttribute('src')).toContain('family-beach-1200.webp');
});

it.each([
  ['en', 'ltr', 1],
  ['ar', 'rtl', -1],
])('scrolls the destination carousel in the correct direction for %s', (locale, dir, sign) => {
  render(<StayLanding locale={locale} messages={messages} />);
  const copy = getStayLandingCopy(locale);
  const destinations = screen.getByRole('region', { name: copy.destinations });
  const track = within(destinations).getByRole('list');
  const previous = within(destinations).getByRole('button', { name: copy.previous });
  const next = within(destinations).getByRole('button', { name: copy.next });
  const scrollBy = vi.fn();
  Object.defineProperties(track, {
    scrollWidth: { value: 900 },
    clientWidth: { value: 300 },
    scrollLeft: { value: 0, writable: true },
    scrollBy: { value: scrollBy },
  });

  fireEvent.scroll(track);
  expect(track).toHaveAttribute('dir', dir);
  expect(previous).toBeDisabled();
  expect(next).toBeEnabled();
  fireEvent.click(next);
  expect(scrollBy).toHaveBeenLastCalledWith({ left: sign * 300, behavior: 'instant' });

  track.scrollLeft = sign * 600;
  fireEvent.scroll(track);
  expect(next).toBeDisabled();
  expect(previous).toBeEnabled();
  fireEvent.click(previous);
  expect(scrollBy).toHaveBeenLastCalledWith({ left: -sign * 300, behavior: 'instant' });
});

it('renders Arabic landing copy without changing the independent travel routes', () => {
  render(<StayLanding locale="ar" messages={messages} />);
  expect(screen.getByRole('heading', { name: 'اعثر على مكان الإقامة المثالي لك' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'اعثر على مكان إقامة' })).toHaveAttribute(
    'href',
    '/search?mode=accommodation',
  );
  expect(screen.getByRole('link', { name: 'خطط حسب الميزانية' })).toHaveAttribute(
    'href',
    '/plan-by-budget',
  );
  expect(screen.getAllByText('للإلهام فقط')).toHaveLength(4);
  expect(screen.getByRole('region', { name: 'وجهات شائعة' })).toBeVisible();
});

it('includes international discovery cards with photographs and directory search links', () => {
  render(<StayLanding locale="en" messages={messages} />);
  const region = screen.getByRole('region', { name: 'Popular destinations' });
  const cities = ['Copenhagen', 'Accra', 'Nairobi', 'New York', 'Rio de Janeiro', 'Singapore'];
  for (const city of cities) {
    const link = within(region).getByRole('link', { name: new RegExp(city) });
    const href = `/search?mode=accommodation&q=${encodeURIComponent(city)}`;
    expect(link).toHaveAttribute('href', href);
    expect(link.querySelector('img')).not.toBeNull();
  }
});
