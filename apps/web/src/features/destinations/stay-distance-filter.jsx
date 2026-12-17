// Labels describe reported geographic distance, not estimated journey time.
const COPY = {
  en: {
    label: 'Distance from selected destination',
    all: 'Any reported distance',
    within: 'Within',
    empty: 'No current results have a reported distance within this limit.',
    notice: 'Filters current results only. Properties with unknown distance are excluded.',
  },
  sv: {
    label: 'Avstånd från vald destination',
    all: 'Alla avstånd',
    within: 'Inom',
    empty: 'Inga aktuella resultat har ett rapporterat avstånd inom gränsen.',
    notice: 'Filtrerar aktuella resultat. Boenden med okänt avstånd utesluts.',
  },
  ar: {
    label: 'المسافة من الوجهة المحددة',
    all: 'أي مسافة',
    within: 'ضمن',
    empty: 'لا توجد نتائج حالية بمسافة معلنة ضمن هذا الحد.',
    notice: 'تصفية النتائج الحالية فقط. تُستبعد أماكن الإقامة ذات المسافة المجهولة.',
  },
};

// Limits are stored in metres so filtering uses the same unit as provider records.
const LIMITS = ['1000', '3000', '5000'];

/**
 * A local filter over reported distances, never an estimate of travel time.
 * Missing values are excluded only when the traveller selects a limit.
 */
export function filterStaysByDistance(stays, limit) {
  if (!LIMITS.includes(limit)) return stays;
  return stays.filter((stay) => {
    const distance = stay.distanceMeters;
    return (
      typeof distance === 'number' &&
      Number.isFinite(distance) &&
      distance >= 0 &&
      distance <= Number(limit)
    );
  });
}

// Render a controlled filter; changing it does not initiate a network request.
export function StayDistanceFilter({ locale, limit, onChange, empty }) {
  const copy = COPY[locale] ?? COPY.en;
  // Convert metre thresholds to localized kilometre labels for display only.
  const formatter = new Intl.NumberFormat(locale, { style: 'unit', unit: 'kilometer' });

  return (
    <div>
      <label>
        {copy.label}
        <select value={limit} onChange={(event) => onChange(event.target.value)}>
          <option value="">{copy.all}</option>
          {LIMITS.map((value) => (
            <option key={value} value={value}>
              {`${copy.within} ${formatter.format(Number(value) / 1000)}`}
            </option>
          ))}
        </select>
      </label>
      {limit ? <p>{copy.notice}</p> : null}
      {empty ? <p role="status">{copy.empty}</p> : null}
    </div>
  );
}
