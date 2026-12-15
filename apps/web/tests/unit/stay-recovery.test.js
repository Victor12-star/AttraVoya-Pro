import { expect, it } from 'vitest';

import { recoveryOptions } from '../../src/features/planner/stay-recovery.jsx';

const row = (key, total) => ({ stay: { key, name: key }, total });

it('ranks cheaper alternatives and distinguishes savings from meeting the target', () => {
  const priced = [
    row('current', 18000n),
    row('still-over', 16000n),
    row('within', 13000n),
    row('unknown', 0n),
    row('same-price', 18000n),
    row('exact-target', 14000n),
  ];
  const result = recoveryOptions(priced, 'current', 14000n);
  expect(result.excess).toBe(4000n);
  expect(
    result.alternatives.map(({ stay, savings, withinTarget }) => ({
      key: stay.key,
      savings,
      withinTarget,
    })),
  ).toEqual([
    { key: 'within', savings: 5000n, withinTarget: true },
    { key: 'exact-target', savings: 4000n, withinTarget: true },
    { key: 'still-over', savings: 2000n, withinTarget: false },
  ]);
});

it('does not recommend a replacement for a missing or already affordable selection', () => {
  const priced = [row('within', 10000n), row('over', 18000n)];
  expect(recoveryOptions(priced, 'missing', 14000n)).toBeNull();
  expect(recoveryOptions(priced, 'within', 14000n)).toBeNull();
  expect(recoveryOptions([row('over', 18000n)], 'over', 14000n).alternatives).toEqual([]);
});
