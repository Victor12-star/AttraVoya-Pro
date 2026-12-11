import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPasswordBudgetScheduler } from './password-budget-maintenance.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('inactive password budget scheduler', () => {
  it('starts explicitly, prevents overlapping cycles and drains on stop', async () => {
    vi.useFakeTimers();
    let finish = () => {};
    const runCycle = vi.fn(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(undefined);
        }),
    );
    const scheduler = createPasswordBudgetScheduler({ runCycle, onFailure: vi.fn() });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(runCycle).not.toHaveBeenCalled();
    scheduler.start();
    scheduler.start();
    await vi.advanceTimersByTimeAsync(90_000);
    expect(runCycle).toHaveBeenCalledOnce();
    const drained = vi.fn();
    const stopping = scheduler.stop().then(drained);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(drained).not.toHaveBeenCalled();
    finish();
    await stopping;
    expect(drained).toHaveBeenCalledOnce();
    scheduler.start();
    await vi.advanceTimersByTimeAsync(90_000);
    expect(runCycle).toHaveBeenCalledOnce();
  });

  it('reports a generic failure and retries at the next interval', async () => {
    vi.useFakeTimers();
    const runCycle = vi.fn().mockRejectedValueOnce(new Error('private database details'));
    const onFailure = vi.fn();
    const scheduler = createPasswordBudgetScheduler({ runCycle, onFailure });
    scheduler.start();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(onFailure).toHaveBeenCalledWith();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(runCycle).toHaveBeenCalledTimes(2);
    expect(onFailure).toHaveBeenCalledOnce();
    await scheduler.stop();
  });

  it('rejects invalid scheduling intervals', () => {
    for (const intervalMs of [0, 9999, 300001, NaN]) {
      expect(() =>
        createPasswordBudgetScheduler({ runCycle: vi.fn(), onFailure: vi.fn(), intervalMs }),
      ).toThrow('Invalid password budget maintenance interval.');
    }
  });
});
