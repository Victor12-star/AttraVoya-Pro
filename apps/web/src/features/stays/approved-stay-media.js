// Only reviewed, commercially authorized assets may be added to this registry.
// Store actual permission evidence privately; the public record contains an opaque reference.
// An empty registry intentionally displays no official hotel images until rights are confirmed.
/** @type {Array<{
 * country: string, accommodationType: string, name: string, address: string,
 * status: string, scope: string, category: string, permissionRef: string,
 * approvedOn: string, expiresOn: string|null, assetPath: string, sourceUrl: string, credit: string
 * }>} */
const approvedMedia = [];

function normalize(value) {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/gu, ' ')
    .toLowerCase();
}

export function isApprovedMediaSource(value) {
  try {
    const url = new URL(value);
    const hasCredentials = Boolean(url.username || url.password);
    return url.protocol === 'https:' && !hasCredentials && !url.search && !url.hash;
  } catch {
    return false;
  }
}

// Serve reviewed copies from our own origin, not arbitrary remote hotel URLs.
// No scraping, remote proxy, third-party cookie or new image host is introduced.
export function isApprovedMediaPath(value) {
  const path = /^\/stay-media\/[a-z0-9][a-z0-9-]*\.(jpg|webp|png)$/u;
  return typeof value === 'string' && path.test(value);
}

function hasActivePermission(record, today) {
  const validDate = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  };
  const expiresOn = record.expiresOn;
  const activeExpiry = expiresOn === null || (validDate(expiresOn) && expiresOn >= today);
  return (
    record.status === 'APPROVED' &&
    record.scope === 'COMMERCIAL_WEB_DISPLAY_AND_LOCAL_COPY' &&
    record.category === 'EXTERIOR' &&
    typeof record.permissionRef === 'string' &&
    /^[a-zA-Z0-9-]{1,80}$/u.test(record.permissionRef) &&
    validDate(record.approvedOn) &&
    record.approvedOn <= today &&
    activeExpiry &&
    isApprovedMediaPath(record.assetPath) &&
    isApprovedMediaSource(record.sourceUrl) &&
    typeof record.credit === 'string' &&
    record.credit.trim().length > 0 &&
    record.credit.length <= 120
  );
}

// Require a single exact country, name, full directory address and accommodation type.
// A hotel brand or similar property name alone is not sufficient to authorize a match.
export function findApprovedStayMedia(stay, country, records = approvedMedia, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  if (!stay.name || !stay.formattedAddress || !country || !stay.accommodationType) return null;
  const matching = records.filter(
    (record) =>
      record.country === country &&
      record.accommodationType === stay.accommodationType &&
      normalize(record.name) === normalize(stay.name) &&
      normalize(record.address) === normalize(stay.formattedAddress) &&
      hasActivePermission(record, today),
  );
  if (matching.length !== 1) return null;
  const record = matching[0];
  return {
    source: 'official',
    file: record.assetPath,
    assetPath: record.assetPath,
    sourceUrl: record.sourceUrl,
    author: record.credit,
  };
}
