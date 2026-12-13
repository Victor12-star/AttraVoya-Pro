import { render, screen } from '@testing-library/react';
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
  expect(screen.getByRole('link')).toHaveAttribute('href', '/search?mode=explore&q=Cape%20Town');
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
