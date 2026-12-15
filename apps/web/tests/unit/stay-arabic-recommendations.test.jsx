import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { CompareStays } from '../../src/features/destinations/compare-stays.jsx';
import { StayRecovery } from '../../src/features/planner/stay-recovery.jsx';

it('keeps unverified comparison fields explicit in Arabic', () => {
  const stays = ['A', 'B'].map((name) => ({
    key: name,
    name,
    accommodationType: 'HOTEL',
    photos: [],
  }));
  render(
    <CompareStays
      stays={stays}
      locale="ar"
      formatDistance={() => null}
      failedPhotoUrls={null}
      onClear={vi.fn()}
      onRemove={vi.fn()}
    />,
  );
  const table = screen.getByRole('table');
  expect(within(table).getByText('السعر الإجمالي')).toBeVisible();
  expect(within(table).getAllByText('غير مؤكد')).toHaveLength(12);
});

it('shows potential savings in Arabic without automatically replacing a stay', () => {
  const priced = [
    { stay: { key: 'a', name: 'Hotel A' }, total: 18000n },
    { stay: { key: 'b', name: 'Hotel B' }, total: 13000n },
  ];
  render(<StayRecovery priced={priced} target={14000n} money={String} sv={false} locale="ar" />);
  fireEvent.click(screen.getByRole('button', { name: 'Stay Recovery' }));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'a' } });
  expect(screen.getByText(/التوفير المحتمل: 5000/)).toBeVisible();
  expect(screen.getByText(/لا يتم استبدال مكان الإقامة تلقائيًا/)).toBeVisible();
  expect(priced[0].total).toBe(18000n);
});
