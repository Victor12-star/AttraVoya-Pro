import { DESTINATIONS } from './featured-cities.js';
import styles from './trip-ideas.module.css';

const themes = {
  Barcelona: [
    /beach|strand|food|matlagning|architecture|arkitektur/i,
    'Beaches and architecture',
    'Stränder och arkitektur',
    'Beach walks and colourful parks',
    'Strandpromenader och färgglada parker',
  ],
  Kyoto: [
    /culture|kultur|temple|tempel|history|historia|garden|trädgård/i,
    'Temples and gardens',
    'Tempel och trädgårdar',
    'Gardens and river walks',
    'Trädgårdar och flodpromenader',
  ],
  'Cape Town': [
    /outdoors|nature|natur|hiking|vandring|wildlife|djur|mountain|berg/i,
    'Mountains and coastline',
    'Berg och kust',
    'Penguins and seaside walks',
    'Pingviner och strandpromenader',
  ],
};

export function readIdeas(data) {
  const amount = String(data.get('budgetAmount') ?? '');
  const reserve = String(data.get('safetyReservePercent') ?? '');
  const ages = String(data.get('childrenAges') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const adults = Number(data.get('adults'));
  const cents = Math.round(Number(amount) * 100);
  if (
    !/^\d+(\.\d{1,2})?$/.test(amount) ||
    cents < 100 ||
    !Number.isSafeInteger(cents * 200) ||
    !/^\d+(\.[05]0*)?$/.test(reserve) ||
    Number(reserve) > 30 ||
    !Number.isInteger(adults) ||
    adults < 1 ||
    adults > 20 ||
    ages.some((a) => !/^\d{1,2}$/.test(a) || Number(a) > 17)
  ) {
    return null;
  }
  const interests = String(data.get('interests') ?? '');
  const family = ages.length > 0;
  const matches = DESTINATIONS.filter(({ city }) => themes[city][0].test(interests));
  const cities = matches.length ? matches : DESTINATIONS;
  return {
    family,
    matched: matches.length > 0,
    cities,
    available: Math.floor((cents * (200 - Number(reserve) * 2)) / 200) / 100,
    people: adults + ages.length,
  };
}

export function TripIdeas({ ideas, locale, currency }) {
  const sv = locale === 'sv';
  if (ideas === undefined) return null;
  if (!ideas) {
    return (
      <p role="alert">
        {sv
          ? 'Kontrollera budget, reserv och resenärer.'
          : 'Check your budget, reserve and travellers.'}
      </p>
    );
  }
  const money = (n) =>
    new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(n);
  return (
    <section className={styles.ideas}>
      <p role="status">
        {sv ? 'Efter säkerhetsreserven' : 'After your safety reserve'} ·{' '}
        <strong>{money(ideas.available)}</strong> {sv ? 'för hela resan' : 'for the whole trip'} (
        {ideas.people} {sv ? 'resenärer' : 'travellers'})
      </p>
      <h3>
        {ideas.matched
          ? sv
            ? 'Utifrån dina intressen'
            : 'Based on your interests'
          : sv
            ? 'Reseinspiration'
            : 'Travel inspiration'}
      </h3>
      <p>
        {sv
          ? 'Priser och tillgänglighet har inte kontrollerats.'
          : 'Prices and availability have not been checked against your budget.'}
      </p>
      <div className={styles.gallery}>
        {ideas.cities.map(({ city, image }) => (
          <a
            target="_blank"
            rel="noopener noreferrer"
            key={city}
            href={`/search?mode=explore&q=${encodeURIComponent(city)}`}
          >
            <span className={styles.photo} style={{ backgroundImage: `url(${image})` }} />
            <strong>{city} ↗</strong>
            <span>{themes[city][(ideas.family ? 3 : 1) + (sv ? 1 : 0)]}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
