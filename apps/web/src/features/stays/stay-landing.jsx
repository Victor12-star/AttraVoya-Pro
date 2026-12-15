import Link from 'next/link';
import { ArrowLeft, ArrowRight, BedDouble, WalletCards } from 'lucide-react';

import { StandardSearch } from '../flights/standard-search.jsx';
import { catalog } from '../planner/trip-catalog.js';
import { stayCategories, stayHero, stayInspiration } from './stay-catalog.js';
import { getStayCategoryLabel, getStayLandingCopy } from './stay-landing-copy.js';
import { RecentlyViewedStays } from './recently-viewed-stays.jsx';
import { SavedStays } from './saved-stays.jsx';
import { StayDestinations } from './stay-destinations.jsx';
import { StayPhoto } from './stay-photo.jsx';
import styles from './stay-landing.module.css';

// Reuse existing destination photography and search routes, not invented room inventory.
const featured = [
  'Stockholm',
  'Paris',
  'Dubai',
  'Lagos',
  'Barcelona',
  'Cape Town',
  'Bangkok',
  'Sydney',
  'Copenhagen',
  'Helsinki',
  'London',
  'Rome',
  'Amsterdam',
  'Lisbon',
  'Accra',
  'Nairobi',
  'Zanzibar City',
  'New York',
  'Rio de Janeiro',
  'Singapore',
];

export function StayLanding({ locale, messages }) {
  const copy = getStayLandingCopy(locale);
  const cities = featured.flatMap((city) => {
    const place = catalog.find((entry) => entry.city === city && entry.image);
    return place?.image ? [{ ...place, image: place.image }] : [];
  });

  return (
    <div className={`shell ${styles.page}`}>
      <section className={styles.hero} aria-labelledby="stay-title">
        <StayPhoto src={stayHero} hero locale={locale} />
        <div className={styles.heroCopy}>
          <h1 id="stay-title">{copy.hero}</h1>
          <p>{copy.subtitle}</p>
        </div>
      </section>

      <section className={styles.search} id="stay-search" aria-labelledby="stay-search-title">
        <h2 id="stay-search-title">{copy.search}</h2>
        <StandardSearch messages={messages.common} kind="stay" locale={locale} />
      </section>

      <section aria-labelledby="stay-types">
        <h2 id="stay-types">{copy.types}</h2>
        <p className={styles.muted}>{copy.disclaimer}</p>
        {/* Only supported directory types are actionable; the rest remain clearly labelled ideas. */}
        <div className={styles.grid}>
          {stayCategories.map(({ id, labels, image, type }) => {
            const label = getStayCategoryLabel(id, labels, locale);
            if (type) {
              return (
                <Link
                  key={id}
                  className={styles.card}
                  href={`/search?mode=accommodation&type=${encodeURIComponent(type)}`}
                  prefetch={false}
                >
                  <StayPhoto src={image} locale={locale} />
                  <span className={styles.destination}>
                    <strong>{label}</strong>
                    <span>{id === 'apartment' ? copy.rentals : copy.explore}</span>
                  </span>
                </Link>
              );
            }
            return (
              <figure className={styles.card} key={id}>
                <StayPhoto src={image} locale={locale} />
                <figcaption>
                  {label}
                  <span className={styles.muted}>{copy.inspirationOnly}</span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="stay-journeys">
        <h2 id="stay-journeys">{copy.journeys}</h2>
        <div className={styles.journeys}>
          <div className={styles.journey}>
            <BedDouble className={styles.bookingIcon} aria-hidden="true" />
            <strong>{copy.booking}</strong>
            <span>{copy.independent}</span>
            <small>{copy.noBudget}</small>
            <Link
              className={styles.bookingAction}
              href="/search?mode=accommodation"
              prefetch={false}
            >
              {copy.find} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className={styles.journey}>
            <WalletCards className={styles.budgetIcon} aria-hidden="true" />
            <strong>{copy.budget}</strong>
            <span>{copy.wholeTrip}</span>
            <small>Budget Guard</small>
            <Link className={styles.budgetAction} href="/plan-by-budget">
              {copy.plan}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <StayDestinations cities={cities} locale={locale} />

      <SavedStays locale={locale} />

      <RecentlyViewedStays locale={locale} />

      <section aria-labelledby="stay-inspiration">
        <h2 id="stay-inspiration">{copy.inspiration}</h2>
        <div className={styles.grid}>
          {stayInspiration.map(({ id, labels, image }) => (
            <figure className={styles.card} key={id}>
              <StayPhoto src={image} locale={locale} />
              <figcaption>{getStayCategoryLabel(id, labels, locale)}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <Link className={styles.more} href="/">
        <ArrowLeft size={17} aria-hidden="true" /> {messages.navigation.explore}
      </Link>
    </div>
  );
}
