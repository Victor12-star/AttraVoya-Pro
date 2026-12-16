/**
 * A property link identifies a provider record, not a quoted or bookable room.
 * Reject ambiguous parameters and compare identities against fresh results.
 */
export function parseStayPropertySelection(provider, externalId) {
  if (typeof provider !== 'string' || typeof externalId !== 'string') return null;
  if (!provider || provider === 'unknown' || provider.length > 40) return null;
  if (!externalId || externalId.length > 240) return null;
  if (provider.trim() !== provider || externalId.trim() !== externalId) return null;
  if (/\p{Cc}/u.test(`${provider}${externalId}`)) return null;
  return { provider, externalId };
}
