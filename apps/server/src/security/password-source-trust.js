import { isIP } from 'node:net';

const MAX_PROXY_HOPS = 8;
const MAX_HEADER_LENGTH = 512;

function canonicalAddress(value) {
  if (typeof value !== 'string' || value.length > 45 || value.includes('%')) return null;
  const version = isIP(value);
  if (version === 4) return value;
  if (version !== 6) return null;
  const canonical = new URL(`http://[${value}]/`).hostname.slice(1, -1);
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(canonical);
  if (!mapped) return canonical;
  const high = Number.parseInt(mapped[1], 16);
  const low = Number.parseInt(mapped[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join('.');
}

/**
 * Inactive authentication source resolver. Trust exact proxy addresses only.
 * Proxy mode requires a verified append/overwrite forwarding contract and
 * restricted ingress; never enable it from unverified deployment assumptions.
 * Read the actual socket peer and raw header lines, not Fastify's request.ip.
 * @param {{ mode: 'direct' | 'proxy', trustedProxies?: string[] }} options
 */
export function createTrustedPasswordSourceResolver({ mode, trustedProxies = [] }) {
  if (
    !['direct', 'proxy'].includes(mode) ||
    !Array.isArray(trustedProxies) ||
    trustedProxies.length > 64 ||
    (mode === 'direct' && trustedProxies.length !== 0) ||
    (mode === 'proxy' && trustedProxies.length === 0)
  ) {
    throw new TypeError('Invalid password source proxy configuration.');
  }
  const trusted = new Set();
  for (const address of trustedProxies) {
    const canonical = canonicalAddress(address);
    if (!canonical || canonical === '0.0.0.0' || canonical === '::') {
      throw new TypeError('Invalid trusted proxy address.');
    }
    trusted.add(canonical);
  }

  return function resolvePasswordSource(request) {
    const peer = canonicalAddress(request?.raw?.socket?.remoteAddress);
    if (!peer || peer === '0.0.0.0' || peer === '::') return null;
    if (mode === 'direct') return peer;
    if (!trusted.has(peer)) return null;

    const raw = request?.raw?.rawHeaders;
    if (!Array.isArray(raw) || raw.length % 2 !== 0) return null;
    let forwarded = null;
    for (let i = 0; i < raw.length; i += 2) {
      if (typeof raw[i] !== 'string' || typeof raw[i + 1] !== 'string') return null;
      if (raw[i].toLowerCase() !== 'x-forwarded-for') continue;
      if (forwarded !== null) return null;
      forwarded = raw[i + 1];
    }
    if (!forwarded || forwarded.length > MAX_HEADER_LENGTH) return null;
    const entries = forwarded.split(',');
    if (entries.length > MAX_PROXY_HOPS) return null;
    const addresses = entries.map((entry) => canonicalAddress(entry.trim()));
    if (addresses.some((address) => !address || address === '0.0.0.0' || address === '::')) {
      return null;
    }

    // Walk outward from the verified socket peer. Do not trust any addresses
    // claimed to the left of the first untrusted hop.
    for (let i = addresses.length - 1; i >= 0; i -= 1) {
      if (!trusted.has(addresses[i])) return addresses[i];
    }
    return null;
  };
}
