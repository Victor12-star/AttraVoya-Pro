import { normalizeStayAmenities } from './family-fit.js';
import { SMART_AMENITIES } from './smart-stay.js';

const COPY = {
  en: {
    label: 'Provider-reported facilities',
    all: 'Any facility',
    unavailable: 'No facility data is reported for the current results.',
    notice: 'Only reported facilities match. Unknown information does not mean absent.',
    empty: 'No current properties match the selected distance and facility.',
  },
  sv: {
    label: 'Faciliteter enligt leverantören',
    all: 'Alla faciliteter',
    unavailable: 'Inga facilitetsuppgifter finns för de aktuella resultaten.',
    notice: 'Endast rapporterade faciliteter matchar. Okända uppgifter betyder inte att de saknas.',
    empty: 'Inga aktuella boenden matchar valt avstånd och vald facilitet.',
  },
  ar: {
    label: 'المرافق وفقًا لبيانات المزوّد',
    all: 'أي مرفق',
    unavailable: 'لا توجد بيانات عن المرافق في النتائج الحالية.',
    notice: 'تطابق المرافق المعلنة فقط. عدم توفر المعلومات لا يعني غياب المرفق.',
    empty: 'لا توجد أماكن إقامة تطابق المسافة والمرفق المحددين.',
  },
};

// Offer only supported facilities actually reported in the current result set.
export function reportedFacilityOptions(stays) {
  const reported = new Set(stays.flatMap((stay) => normalizeStayAmenities(stay.amenities)));
  return SMART_AMENITIES.filter((item) => reported.has(item.code));
}

// Missing evidence cannot satisfy an explicit facility filter; an unsupported filter is ignored.
export function filterStaysByFacility(stays, facility) {
  if (!SMART_AMENITIES.some((item) => item.code === facility)) return stays;
  return stays.filter((stay) => normalizeStayAmenities(stay.amenities).includes(facility));
}

// Keep this input controlled by the parent so facility changes refine local results only.
export function StayFacilityFilter({ stays, locale, facility, onChange, empty }) {
  const copy = COPY[locale] ?? COPY.en;
  const labelIndex = locale === 'ar' ? 2 : locale === 'sv' ? 1 : 0;
  const options = reportedFacilityOptions(stays);

  return (
    <div>
      {options.length ? (
        <label>
          {copy.label}
          <select value={facility} onChange={(event) => onChange(event.target.value)}>
            <option value="">{copy.all}</option>
            {options.map((item) => (
              <option key={item.code} value={item.code}>
                {item.labels[labelIndex]}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>{copy.unavailable}</p>
      )}
      {facility ? <p>{copy.notice}</p> : null}
      {empty ? <p role="status">{copy.empty}</p> : null}
    </div>
  );
}
