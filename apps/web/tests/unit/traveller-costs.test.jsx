import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { TravellerCosts } from '../../src/features/planner/traveller-costs.jsx';

function group(adults, sv = false) {
  return (
    <TravellerCosts
      travellers={{ adults, childrenAges: [] }}
      low={8000n}
      high={9200n}
      spendable={10001n}
      money={(n) => (Number(n) / 100).toFixed(2)}
      sv={sv}
    />
  );
}
it('compares smaller and larger groups with the same spendable budget', () => {
  render(group(4));
  fireEvent.click(screen.getByText('Compare group sizes'));
  const size = screen.getByRole('combobox', { name: 'Travellers in comparison' });
  expect(screen.getByText('Less per person · 5.00')).toBeVisible();
  fireEvent.change(size, { target: { value: '3' } });
  expect(screen.getByText('33.33 per person')).toBeVisible();
  expect(screen.getByText('More per person · 8.33')).toBeVisible();
  fireEvent.change(size, { target: { value: '4' } });
  expect(screen.getByText('Same budget per person.')).toBeVisible();
  expect(screen.getByText('Average per traveller · 20.00 – 23.00')).toBeVisible();
});
it('resets the preview on a group change and stays within the planner limit', () => {
  const { rerender } = render(group(1, true));
  fireEvent.click(screen.getByText('Jämför gruppstorlekar'));
  expect(screen.getByRole('combobox')).toHaveValue('2');
  rerender(group(20, true));
  fireEvent.click(screen.getByText('Jämför gruppstorlekar'));
  expect(screen.getByRole('combobox')).toHaveValue('19');
  expect(screen.getAllByRole('option')).toHaveLength(20);
  expect(screen.getByText('Mer per person · 0.26')).toBeVisible();
});
