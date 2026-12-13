import Image from 'next/image';
import { catalog, matchIdeas, regions } from './trip-catalog.js';
import styles from './trip-ideas.module.css';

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
  const matches = matchIdeas(interests);
  const cities = matches.length ? matches : catalog;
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
  const countries = new Intl.DisplayNames(locale, { type: 'region' });
  const language = sv ? 1 : 0;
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
      {Object.entries(regions).map(([region, labels]) => {
        const places = ideas.cities.filter((place) => place.region === region);
        if (!places.length) return null;
        return (
          <details key={region} open={ideas.matched || region === ideas.cities[0]?.region}>
            <summary>
              {labels[language]} ({places.length})
            </summary>
            <div className={styles.gallery}>
              {places.map(({ city, country, image, general, family }) => (
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  key={city}
                  href={`/search?mode=explore&q=${encodeURIComponent(city)}`}
                >
                  {image && (
                    <Image
                      className={styles.photo}
                      src={image}
                      alt=""
                      width={640}
                      height={420}
                      loading="lazy"
                      unoptimized
                      onError={(event) => {
                        event.currentTarget.style.display = 'none';
                      }}
                    />
                  )}
                  <strong>
                    {city}, {countries.of(country)} ↗
                  </strong>
                  <span>{(ideas.family ? family : general)[language]}</span>
                </a>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
