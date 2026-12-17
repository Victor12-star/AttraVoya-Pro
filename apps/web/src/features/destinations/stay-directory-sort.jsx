// Localized sort options deliberately exclude unsupported prices and ratings.
const COPY = {
  en: {
    label: 'Sort accommodation',
    nearest: 'Nearest first',
    name: 'Property name A–Z',
    reverse: 'Property name Z–A',
    count: 'Showing {visible} of {total} current results',
  },
  sv: {
    label: 'Sortera boenden',
    nearest: 'Närmaste först',
    name: 'Boendets namn A–Ö',
    reverse: 'Boendets namn Ö–A',
    count: 'Visar {visible} av {total} aktuella resultat',
  },
  ar: {
    label: 'ترتيب أماكن الإقامة',
    nearest: 'الأقرب أولًا',
    name: 'اسم مكان الإقامة تصاعديًا',
    reverse: 'اسم مكان الإقامة تنازليًا',
    count: 'عرض {visible} من {total} نتيجة حالية',
  },
};

/**
 * Sort a copy of the current result set. Missing distances remain last.
 * Prices and ratings are deliberately not offered without provider evidence.
 */
export function sortDirectoryStays(stays, order, locale = 'en') {
  // Locale-aware comparison sorts names naturally without mutating the provider result array.
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  const result = [...stays];
  if (order === 'name' || order === 'reverse') {
    const direction = order === 'reverse' ? -1 : 1;
    return result.sort((a, b) => direction * collator.compare(a.name, b.name));
  }
  // Missing or invalid distances sort last rather than being presented as zero.
  function distance(stay) {
    const value = stay.distanceMeters;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return Infinity;
    return value;
  }
  return result.sort((a, b) => distance(a) - distance(b) || 0);
}

// Report the visible count while keeping sorting controlled by the directory.
export function StayDirectorySort({ locale, order, onChange, visible, total }) {
  const copy = COPY[locale] ?? COPY.en;
  const number = new Intl.NumberFormat(locale);
  const count = copy.count
    .replace('{visible}', number.format(visible))
    .replace('{total}', number.format(total));

  return (
    <div>
      <label>
        {copy.label}
        <select value={order} onChange={(event) => onChange(event.target.value)}>
          <option value="nearest">{copy.nearest}</option>
          <option value="name">{copy.name}</option>
          <option value="reverse">{copy.reverse}</option>
        </select>
      </label>
      <p role="status">{count}</p>
    </div>
  );
}
