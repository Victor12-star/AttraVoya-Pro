import { describe, expect, it } from 'vitest';

import { createTrustedPasswordSourceResolver } from './password-source-trust.js';

function request(peer, rawHeaders = [], ip = '203.0.113.99') {
  return { ip, raw: { socket: { remoteAddress: peer }, rawHeaders } };
}

describe('inactive trusted password source resolution', () => {
  it('ignores forwarding headers and framework IP in direct mode', () => {
    const resolve = createTrustedPasswordSourceResolver({ mode: 'direct' });
    expect(resolve(request('::ffff:192.0.2.1', ['X-Forwarded-For', '203.0.113.4']))).toBe(
      '192.0.2.1',
    );
    expect(resolve(request(undefined))).toBeNull();
  });

  it('rejects invalid proxy configuration', () => {
    for (const trustedProxies of [[], ['0.0.0.0'], ['::'], ['192.0.2.0/24'], ['*']]) {
      expect(() => createTrustedPasswordSourceResolver({ mode: 'proxy', trustedProxies })).toThrow(
        TypeError,
      );
    }
    expect(() =>
      createTrustedPasswordSourceResolver({ mode: 'direct', trustedProxies: ['192.0.2.1'] }),
    ).toThrow(TypeError);
  });

  it('walks only the trusted rightmost hops and ignores spoofed leftmost addresses', () => {
    const resolve = createTrustedPasswordSourceResolver({
      mode: 'proxy',
      trustedProxies: ['192.0.2.1', '2001:db8::1'],
    });
    const incoming = request('::ffff:192.0.2.1', [
      'X-Forwarded-For',
      '203.0.113.99, 198.51.100.8, 2001:0db8:0:0:0:0:0:1',
    ]);
    expect(resolve(incoming)).toBe('198.51.100.8');
  });

  it('rejects direct ingress in proxy mode even with a claimed trusted header', () => {
    const resolve = createTrustedPasswordSourceResolver({
      mode: 'proxy',
      trustedProxies: ['192.0.2.1'],
    });
    expect(resolve(request('198.51.100.8', ['X-Forwarded-For', '192.0.2.1']))).toBeNull();
  });

  it('rejects missing, duplicate, malformed and all-trusted forwarding chains', () => {
    const resolve = createTrustedPasswordSourceResolver({
      mode: 'proxy',
      trustedProxies: ['192.0.2.1'],
    });
    const headers = [
      [],
      ['X-Forwarded-For', '192.0.2.1'],
      ['X-Forwarded-For', '198.51.100.8:443'],
      ['X-Forwarded-For', '198.51.100.8,'],
      ['X-Forwarded-For', '198.51.100.8', 'x-forwarded-for', '203.0.113.5'],
      ['X-Forwarded-For', Array(9).fill('198.51.100.8').join(', ')],
      ['X-Forwarded-For', ' '.repeat(513)],
      ['Forwarded', 'for=198.51.100.8'],
    ];
    for (const rawHeaders of headers) {
      expect(resolve(request('192.0.2.1', rawHeaders))).toBeNull();
    }
  });

  it('preserves exact IPv6 proxy trust instead of trusting an entire source prefix', () => {
    const resolve = createTrustedPasswordSourceResolver({
      mode: 'proxy',
      trustedProxies: ['2001:db8::1'],
    });
    expect(resolve(request('2001:db8::2', ['X-Forwarded-For', '198.51.100.8']))).toBeNull();
    expect(resolve(request('2001:db8::1', ['X-Forwarded-For', '2001:0db8:2::1']))).toBe(
      '2001:db8:2::1',
    );
  });
});
