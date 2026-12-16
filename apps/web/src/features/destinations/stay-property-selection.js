export { parseStayPropertySelection } from '../../lib/stay-property-identity.js';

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
