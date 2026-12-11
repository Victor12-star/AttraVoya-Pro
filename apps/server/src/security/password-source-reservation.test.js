import { describe, expect, it, vi } from 'vitest';

import {
  createPasswordSourceReservation,
  normalizePasswordSource,
} from './password-source-reservation.js';

describe('inactive password source budget', () => {
  it('normalizes mapped IPv4 and groups equivalent IPv6 prefixes', () => {
    expect(normalizePasswordSource('192.0.2.1')).toBe('192.0.2.1');
    expect(normalizePasswordSource('::ffff:192.0.2.1')).toBe('192.0.2.1');
    expect(normalizePasswordSource('::FFFF:c000:201')).toBe('192.0.2.1');
    expect(normalizePasswordSource('2001:db8:0:1::1')).toBe('2001:db8:0:1::/64');
    expect(normalizePasswordSource('2001:0DB8:0000:0001:abcd:0:0:2')).toBe('2001:db8:0:1::/64');
    expect(normalizePasswordSource('2001:db8:0:2::1')).not.toBe(
      normalizePasswordSource('2001:db8:0:1::1'),
    );
  });

  it('rejects invalid addresses, ports, forwarded lists and scope identifiers', async () => {
    const transaction = vi.fn();
    const reserve = createPasswordSourceReservation({
      prismaClient: { $transaction: transaction },
      identityKey: Buffer.alloc(32, 1),
    });
    for (const source of ['', '192.0.2.1:80', '192.0.2.1, 192.0.2.2', 'fe80::1%eth0']) {
      expect(normalizePasswordSource(source)).toBeNull();
      expect(await reserve(source)).toBe(false);
    }
    expect(transaction).not.toHaveBeenCalled();
  });

  it('propagates database failures without permitting an attempt', async () => {
    const reserve = createPasswordSourceReservation({
      prismaClient: {
        $transaction: vi.fn().mockRejectedValue(new Error('database unavailable')),
      },
      identityKey: Buffer.alloc(32, 1),
    });
    await expect(reserve('192.0.2.1')).rejects.toThrow('database unavailable');
  });
});
