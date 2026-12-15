/**
 * A property link identifies a provider record, not a quoted or bookable room.
 * Reject ambiguous parameters and compare identities against fresh results.
 */
export function parseStayPropertySelection(provider, externalId) {
  if (typeof provider !== 'string' || typeof externalId !== 'string') return null;
  if (!provider || provider === 'unknown' || provider.length > 40) return null;
  if (!externalId || externalId.length > 240) return null;
  if (provider.trim() !== provider || externalId.trim() !== externalId) return null;
  if (/[\u0000-\u001f\u007f]/.test([provider, externalId].join(''))) return null;
  return { provider, externalId };
}

export function matchStayProperty(stays, selection) {
  if (!selection || !Array.isArray(stays)) return null;
  const matches = stays.filter(
    (stay) => stay.provider === selection.provider && stay.externalId === selection.externalId,
  );
  return matches.length === 1 ? matches[0] : null;
}

const MISSING = {
  en: 'This property is not in the current search results. Explore the other results below.',
  sv: 'Boendet finns inte i aktuella sökresultat. Utforska de andra resultaten nedan.',
  ar: 'مكان الإقامة غير موجود في نتائج البحث الحالية. استكشف النتائج الأخرى أدناه.',
};

export function missingStayPropertyText(locale) {
  return MISSING[locale] ?? MISSING.en;
}
