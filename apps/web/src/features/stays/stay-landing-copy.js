import { normalizeLocale } from '@attravoya/localization';

// Keep landing-page translations separate from the provider catalogue and routes.
const COPY = {
  en: {
    hero: 'Find your perfect stay',
    subtitle: 'Discover comfortable stays for every budget and every adventure.',
    search: 'Plan your stay',
    types: 'Browse by accommodation type',
    disclaimer: 'Illustrative stay ideas, not specific properties, rates or offers.',
    explore: 'Explore properties',
    rentals: 'Explore short-term rentals',
    inspirationOnly: 'Inspiration only',
    independent: 'Explore properties independently',
    journeys: 'Two ways to find a stay',
    booking: 'Book a stay',
    noBudget: 'No trip budget required',
    find: 'Find a stay',
    budget: 'Stay within my budget',
    wholeTrip: 'Plan the cost of your whole trip',
    plan: 'Plan from budget',
    inspiration: 'More stay inspiration',
    destinations: 'Popular destinations',
    previous: 'Previous destinations',
    next: 'Next destinations',
    choose: 'Choose a destination to explore accommodation.',
    more: 'Explore more destinations',
    photoUnavailable: 'Photo unavailable',
  },
  sv: {
    hero: 'Hitta ditt perfekta boende',
    subtitle: 'Upptäck bekväma boenden för varje budget och äventyr.',
    search: 'Planera ditt boende',
    types: 'Hitta din semesterstil',
    disclaimer: 'Inspirationsbilder. Inga specifika erbjudanden eller priser visas.',
    explore: 'Utforska boenden',
    rentals: 'Utforska korttidsboenden',
    inspirationOnly: 'Endast inspiration',
    independent: 'Utforska boenden utan resebudget',
    journeys: 'Två sätt att resa',
    booking: 'Boka boende',
    noBudget: 'Ingen resebudget krävs',
    find: 'Hitta boende',
    budget: 'Bo inom min budget',
    wholeTrip: 'Planera hela resans kostnader',
    plan: 'Planera från budget',
    inspiration: 'Boendeinspiration',
    destinations: 'Populära resmål',
    previous: 'Föregående resmål',
    next: 'Nästa resmål',
    choose: 'Välj ett resmål för att upptäcka boenden.',
    more: 'Utforska fler resmål',
    photoUnavailable: 'Bild saknas',
  },
  ar: {
    hero: 'اعثر على مكان الإقامة المثالي لك',
    subtitle: 'اكتشف أماكن إقامة مريحة تناسب كل ميزانية وكل مغامرة.',
    search: 'خطط لإقامتك',
    types: 'تصفح حسب نوع الإقامة',
    disclaimer: 'أفكار وصور للإلهام فقط، وليست عروضًا أو أسعارًا لأماكن إقامة محددة.',
    explore: 'استكشف أماكن الإقامة',
    rentals: 'استكشف الإقامات قصيرة الأجل',
    inspirationOnly: 'للإلهام فقط',
    independent: 'استكشف أماكن الإقامة دون تحديد ميزانية للرحلة',
    journeys: 'طريقتان للعثور على مكان إقامة',
    booking: 'احجز مكان إقامة',
    noBudget: 'لا يلزم تحديد ميزانية للرحلة',
    find: 'اعثر على مكان إقامة',
    budget: 'إقامة ضمن ميزانيتي',
    wholeTrip: 'خطط لتكاليف رحلتك بالكامل',
    plan: 'خطط حسب الميزانية',
    inspiration: 'المزيد من أفكار الإقامة',
    destinations: 'وجهات شائعة',
    previous: 'الوجهات السابقة',
    next: 'الوجهات التالية',
    choose: 'اختر وجهة لاستكشاف أماكن الإقامة.',
    more: 'استكشف المزيد من الوجهات',
    photoUnavailable: 'الصورة غير متوفرة',
  },
};

const ARABIC_LABELS = {
  hotel: 'فنادق',
  apartment: 'شقق',
  resort: 'منتجعات',
  villa: 'فلل',
  guesthouse: 'بيوت ضيافة',
  cabin: 'أكواخ',
  hostel: 'نُزل',
  camping: 'تخييم وتخييم فاخر',
  'all-inclusive': 'إقامة شاملة',
  africa: 'أماكن إقامة في أفريقيا',
  budget: 'أفكار إقامة اقتصادية',
  family: 'عطلات شاطئية عائلية',
};

/** @param {string} locale */
export function getStayLandingCopy(locale) {
  const language = normalizeLocale(locale);
  return COPY[language] ?? COPY.en;
}

/** @param {string} id @param {string[]} labels @param {string} locale */
export function getStayCategoryLabel(id, labels, locale) {
  const language = normalizeLocale(locale);
  if (language === 'ar') return ARABIC_LABELS[id] ?? labels[0];
  return labels[language === 'sv' ? 1 : 0];
}
