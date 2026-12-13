import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { readIdeas, TripIdeas } from '../../src/features/planner/trip-ideas.jsx';

function ideas(overrides = {}) {
  const data = new FormData();
  for (const [k, v] of Object.entries({
    budgetAmount: '1000',
    safetyReservePercent: '7.5',
    adults: '2',
    childrenAges: '4,8',
    interests: 'nature',
    ...overrides,
  })) {
    data.set(k, v);
  }
  return readIdeas(data);
}
it('reserves the requested share before suggesting family outings', () => {
  const result = ideas();
  expect(result).toMatchObject({ available: 925, people: 4 });
  render(<TripIdeas ideas={result} currency="SEK" locale="en" />);
  expect(screen.getByText('Penguins and seaside walks')).toBeVisible();
  expect(screen.getByRole('link', { name: /Cape Town/ })).toHaveAttribute(
    'href',
    '/search?mode=explore&q=Cape%20Town',
  );
});
it('keeps unmatched suggestions general and rounds remaining funds down', () => {
  expect(ideas({ interests: '', budgetAmount: '1.01' })).toMatchObject({
    available: 0.93,
    matched: false,
  });
});
it('recognizes Swedish interests', () => {
  render(
    <TripIdeas
      ideas={ideas({ interests: 'historia', childrenAges: '' })}
      currency="SEK"
      locale="sv"
    />,
  );
  fireEvent.click(screen.getByText(/^Asien /));
  expect(screen.getByText('Tempel och trädgårdar')).toBeVisible();
});
it('rejects invalid budgets, ages and reserves', () => {
  for (const invalid of [
    { budgetAmount: '' },
    { childrenAges: '18' },
    { safetyReservePercent: '31' },
  ]) {
    expect(ideas(invalid)).toBeNull();
  }
});
it('offers 102 distinct countries with bilingual family and general ideas', () => {
  const { cities } = ideas({ interests: '' });
  expect(new Set(cities.map((city) => city.country)).size).toBe(102);
  for (const city of cities) {
    expect([...city.general, ...city.family].every(Boolean)).toBe(true);
    expect(ideas({ interests: city.city }).cities).toEqual([city]);
  }
});
it('matches interests across regions and recognises Swedish country names', () => {
  expect(ideas({ interests: 'historia' }).cities.map((c) => c.city)).toContain('Kyoto');
  expect(ideas({ interests: 'nature' }).cities.map((c) => c.city)).toEqual(
    expect.arrayContaining(['Cape Town', 'Nairobi', 'Bergen']),
  );
  expect(ideas({ interests: 'Sverige' }).cities.map((c) => c.city)).toEqual(['Stockholm']);
  render(<TripIdeas ideas={ideas({ interests: 'Nigeria' })} locale="en" currency="SEK" />);
  expect(screen.getByRole('link', { name: /Lagos, Nigeria/ })).toHaveAttribute(
    'href',
    '/search?mode=explore&q=Lagos',
  );
});
it('assigns a distinct photo to every city and keeps links usable if a photo fails', () => {
  const result = ideas({ interests: '' });
  const urls = result.cities.map((city) => city.image);
  expect(new Set(urls).size).toBe(result.cities.length);
  for (const url of urls) expect(url).toMatch(/^https:\/\/images\.unsplash\.com\/photo-/);
  render(<TripIdeas ideas={ideas({ interests: 'Lagos' })} locale="en" currency="SEK" />);
  const link = screen.getByRole('link', { name: /Lagos, Nigeria/ });
  const photo = link.querySelector('img');
  expect(photo).toHaveAttribute('loading', 'lazy');
  fireEvent.error(photo);
  expect(photo).not.toBeVisible();
  expect(link).toBeVisible();
});
it('respects specific country and city choices even when interests differ', () => {
  const country = { destinationMode: 'COUNTRY', ideaCountry: 'SE' };
  expect(ideas(country).cities.map((c) => c.city)).toEqual(['Stockholm']);
  expect(ideas({ ...country, destinationMode: 'CITY', ideaCity: 'Malmö' }).cities).toEqual([]);
  expect(ideas({ ...country, destinationMode: 'CITY', ideaCity: 'Stockholm' }).cities).toHaveLength(
    1,
  );
});
it('excludes the origin in open searches and splits after the reserve without rounding up', () => {
  const result = ideas({ originLabel: 'Nairobi, Kenya', childrenAges: '4' });
  expect(result.cities.some((c) => c.city === 'Nairobi')).toBe(false);
  expect(result.perPerson).toBe(308.33);
  expect(ideas({ interests: 'San Jose' }).cities.map((c) => c.country)).toEqual(['CR']);
});
