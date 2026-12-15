import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { TrueStayCost } from '../../src/features/stays/true-stay-cost.jsx';
import {
  calculateStayCost,
  parseStayAmount,
  stayCostBudgetTotal,
  STAY_CHARGES,
} from '../../src/features/stays/true-stay-cost.js';

const complete = Object.fromEntries(STAY_CHARGES.map((key) => [key, '0']));

it('calculates exact totals without counting refundable deposits or payment timing twice', () => {
  const result = calculateStayCost('SEK', {
    ...complete,
    base: '3000',
    tax: '200,50',
    cityTax: '50',
    cleaning: '99.50',
    deposit: '500',
    dueAtProperty: '250',
  });
  expect(result).toMatchObject({
    complete: true,
    subtotal: 335000n,
    deposit: 50000n,
    due: 25000n,
  });
});

it('keeps unspecified charges unknown instead of calling an incomplete subtotal a total', () => {
  expect(calculateStayCost('SEK', { base: '3000' })).toMatchObject({
    complete: false,
    subtotal: 300000n,
    unknown: STAY_CHARGES.slice(1),
  });
});

it('validates currency precision and rejects malformed, negative and inconsistent amounts', () => {
  expect(parseStayAmount('1.01', 0)).toBeNull();
  expect(parseStayAmount('1.001', 3)).toBe(1001n);
  expect(parseStayAmount('-5', 2)).toBeNull();
  expect(parseStayAmount('1e4', 2)).toBeNull();
  expect(calculateStayCost('ZZZ', {})).toBeNull();
  expect(calculateStayCost('SEK', { ...complete, base: '0' })?.invalid).toContain('base');
  expect(
    calculateStayCost('SEK', { ...complete, base: '100', dueAtProperty: '101' }),
  ).toMatchObject({ complete: false, inconsistent: true });
});

it('requires explicit currency and clears entries when that currency changes', () => {
  render(<TrueStayCost />);
  const base = screen.getByLabelText('Base price for the entire stay');
  const currency = screen.getByLabelText('Currency for the entire estimate');
  expect(base).toBeDisabled();
  fireEvent.change(currency, { target: { value: 'SEK' } });
  fireEvent.change(base, { target: { value: '1000' } });
  expect(screen.getByText('Subtotal of entered amounts')).toBeVisible();
  expect(screen.getByText('Some charges are still unknown.')).toBeVisible();
  expect(screen.queryByText('Your estimated total cost')).toBeNull();
  fireEvent.change(currency, { target: { value: 'EUR' } });
  expect(base).toHaveValue('');
  expect(screen.queryByText('Subtotal of entered amounts')).toBeNull();
});

it('transfers only complete estimates exactly into the two-decimal budget contract', () => {
  expect(stayCostBudgetTotal(calculateStayCost('SEK', { ...complete, base: '12.34' }))).toBe(
    '12.34',
  );
  expect(stayCostBudgetTotal(calculateStayCost('JPY', { ...complete, base: '123' }))).toBe(
    '123.00',
  );
  expect(stayCostBudgetTotal(calculateStayCost('KWD', { ...complete, base: '1.001' }))).toBeNull();
  expect(stayCostBudgetTotal(calculateStayCost('SEK', { base: '100' }))).toBeNull();
});

it('keeps unspecified charges unknown in Arabic and clears amounts on currency change', () => {
  render(<TrueStayCost locale="ar" />);
  const base = screen.getByLabelText('السعر الأساسي للإقامة بالكامل');
  const currency = screen.getByLabelText('عملة التقدير بالكامل');
  fireEvent.change(currency, { target: { value: 'SEK' } });
  fireEvent.change(base, { target: { value: '1000' } });
  expect(screen.getByText('المجموع الفرعي للمبالغ المدخلة')).toBeVisible();
  expect(screen.getByText('لا تزال بعض الرسوم مجهولة.')).toBeVisible();
  expect(screen.queryByText('التكلفة الإجمالية المقدّرة')).toBeNull();
  fireEvent.change(currency, { target: { value: 'EUR' } });
  expect(base).toHaveValue('');
});
