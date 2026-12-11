import { describe, expect, it, vi } from 'vitest';

import { createPasswordAdmission } from './password-admission.js';

function fixture() {
  const request = { raw: { socket: { remoteAddress: '192.0.2.1' } } };
  const input = { request, email: 'user@example.test' };
  const resolveSource = vi.fn(() => '192.0.2.1');
  const reserveSource = vi.fn(async () => true);
  const reserveIdentity = vi.fn(async () => true);
  const admit = createPasswordAdmission({ resolveSource, reserveSource, reserveIdentity });
  return { input, resolveSource, reserveSource, reserveIdentity, admit };
}

describe('inactive coordinated password admission', () => {
  it('reserves the source before the identity and requires both approvals', async () => {
    const f = fixture();
    expect(await f.admit(f.input)).toBe(true);
    expect(f.resolveSource).toHaveBeenCalledWith(f.input.request);
    expect(f.reserveSource).toHaveBeenCalledWith('192.0.2.1');
    expect(f.reserveIdentity).toHaveBeenCalledWith(f.input.email);
    expect(f.reserveSource.mock.invocationCallOrder[0]).toBeLessThan(
      f.reserveIdentity.mock.invocationCallOrder[0],
    );
  });

  it('does not reserve anything when the trusted source cannot be resolved', async () => {
    const f = fixture();
    f.resolveSource.mockReturnValue('');
    expect(await f.admit(f.input)).toBe(false);
    expect(f.reserveSource).not.toHaveBeenCalled();
    expect(f.reserveIdentity).not.toHaveBeenCalled();
  });

  it('does not consume account capacity when source admission is denied', async () => {
    const f = fixture();
    f.reserveSource.mockResolvedValue(false);
    expect(await f.admit(f.input)).toBe(false);
    expect(f.reserveIdentity).not.toHaveBeenCalled();
  });

  it('retains the source reservation when account admission is denied', async () => {
    const f = fixture();
    f.reserveIdentity.mockResolvedValue(false);
    expect(await f.admit(f.input)).toBe(false);
    expect(f.reserveSource).toHaveBeenCalledOnce();
    expect(f.reserveIdentity).toHaveBeenCalledOnce();
  });

  it('fails closed with a sanitized error for either reservation failure', async () => {
    const f = fixture();
    f.reserveSource.mockRejectedValueOnce(new Error('private database details'));
    await expect(f.admit(f.input)).rejects.toThrow('Authentication admission unavailable.');
    expect(f.reserveIdentity).not.toHaveBeenCalled();
    f.reserveIdentity.mockRejectedValueOnce(new Error('private account details'));
    await expect(f.admit(f.input)).rejects.toThrow('Authentication admission unavailable.');
  });
});
