import Link from 'next/link';
import { ArrowLeft, ArrowRight, BedDouble, WalletCards } from 'lucide-react';

import { StandardSearch } from '../flights/standard-search.jsx';
import { catalog } from '../planner/trip-catalog.js';
import { stayCategories, stayHero, stayInspiration } from './stay-catalog.js';
import { StayDestinations } from './stay-destinations.jsx';
import { StayPhoto } from './stay-photo.jsx';
import styles from './stay-landing.module.css';

const featured = [
  'Stockholm',
  'Paris',
  'Dubai',
  'Lagos',
  'Barcelona',
  'Cape Town',
  'Bangkok',
  'Sydney',
];

export function StayLanding({ locale, messages }) {
  const sv = locale === 'sv';
  const cities = featured.flatMap((city) => {
    const place = catalog.find((entry) => entry.city === city && entry.image);
    return place?.image ? [{ ...place, image: place.image }] : [];
  });

  return (
    <div className={`shell ${styles.page}`}>
      <section className={styles.hero} aria-labelledby="stay-title">
        <StayPhoto src={stayHero} hero locale={locale} />
        <div className={styles.heroCopy}>
          <h1 id="stay-title">{sv ? 'Hitta ditt perfekta boende' : 'Find your perfect stay'}</h1>
          <p>
            {sv
              ? 'Upptäck bekväma boenden för varje budget och äventyr.'
              : 'Discover comfortable stays for every budget and every adventure.'}
          </p>
        </div>
      </section>

      <section className={styles.search} id="stay-search" aria-labelledby="stay-search-title">
        <h2 id="stay-search-title">{sv ? 'Planera ditt boende' : 'Plan your stay'}</h2>
        <StandardSearch messages={messages.common} kind="stay" locale={locale} />
      </section>

      <section aria-labelledby="stay-types">
        <h2 id="stay-types">{sv ? 'Hitta din semesterstil' : 'Browse by accommodation type'}</h2>
        <p className={styles.muted}>
          {sv
            ? 'Inspirationsbilder. Inga specifika erbjudanden eller priser visas.'
            : 'Illustrative stay ideas, not specific properties, rates or offers.'}
        </p>
        {/* Only supported directory types are actionable; the rest remain clearly labelled ideas. */}
        <div className={styles.grid}>
          {stayCategories.map(({ id, labels, image, type }) => {
            const label = labels[sv ? 1 : 0];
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
                    <span>
                      {id === 'apartment'
                        ? sv
                          ? 'Utforska korttidsboenden'
                          : 'Explore short-term rentals'
                        : sv
                          ? 'Utforska boenden'
                          : 'Explore properties'}
                    </span>
                  </span>
                </Link>
              );
            }
            return (
              <figure className={styles.card} key={id}>
                <StayPhoto src={image} locale={locale} />
                <figcaption>
                  {label}
                  <span className={styles.muted}>
                    {sv ? 'Endast inspiration' : 'Inspiration only'}
                  </span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="stay-journeys">
        <h2 id="stay-journeys">{sv ? 'Två sätt att resa' : 'Two ways to find a stay'}</h2>
        <div className={styles.journeys}>
          <div className={styles.journey}>
            <BedDouble className={styles.bookingIcon} aria-hidden="true" />
            <strong>{sv ? 'Boka boende' : 'Book a stay'}</strong>
            <span>
              {sv ? 'Utforska boenden utan resebudget' : 'Explore properties independently'}
            </span>
            <small>{sv ? 'Ingen resebudget krävs' : 'No trip budget required'}</small>
            <Link className={styles.bookingAction} href="/search?mode=accommodation" prefetch={false}>
              {sv ? 'Hitta boende' : 'Find a stay'} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className={styles.journey}>
            <WalletCards className={styles.budgetIcon} aria-hidden="true" />
            <strong>{sv ? 'Bo inom min budget' : 'Stay within my budget'}</strong>
            <span>{sv ? 'Planera hela resans kostnader' : 'Plan the cost of your whole trip'}</span>
            <small>Budget Guard</small>
            <Link className={styles.budgetAction} href="/plan-by-budget">
              {sv ? 'Planera från budget' : 'Plan from budget'}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <StayDestinations cities={cities} locale={locale} />

      <section aria-labelledby="stay-inspiration">
        <h2 id="stay-inspiration">{sv ? 'Boendeinspiration' : 'More stay inspiration'}</h2>
        <div className={styles.grid}>
          {stayInspiration.map(({ id, labels, image }) => (
            <figure className={styles.card} key={id}>
              <StayPhoto src={image} locale={locale} />
              <figcaption>{labels[sv ? 1 : 0]}</figcaption>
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
