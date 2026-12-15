import Link from 'next/link';
import { ArrowLeft, ArrowRight, BedDouble, WalletCards } from 'lucide-react';

import { StandardSearch } from '../flights/standard-search.jsx';
import { catalog } from '../planner/trip-catalog.js';
import { stayCategories, stayHero } from './stay-catalog.js';
import { StayPhoto } from './stay-photo.jsx';
import styles from './stay-landing.module.css';

const featured = ['Stockholm', 'Barcelona', 'Paris', 'Lagos', 'Cape Town', 'Dubai', 'Bangkok', 'Sydney'];

export function StayLanding({ locale, messages }) {
  const sv = locale === 'sv';
  const countries = new Intl.DisplayNames(locale, { type: 'region' });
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

      <section className={styles.journeys} aria-label={sv ? 'Reseval' : 'Stay options'}>
        <Link className={styles.journey} href="#stay-search">
          <BedDouble aria-hidden="true" />
          <strong>{sv ? 'Boka boende' : 'Book a stay'}</strong>
          <span>{sv ? 'Förbered din boendesökning' : 'Prepare an independent stay search'}</span>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link className={styles.journey} href="/plan-by-budget">
          <WalletCards aria-hidden="true" />
          <strong>{sv ? 'Bo inom min budget' : 'Stay within my budget'}</strong>
          <span>{sv ? 'Planera hela resans kostnader' : 'Plan the cost of your whole trip'}</span>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>

      <section aria-labelledby="stay-types">
        <h2 id="stay-types">{sv ? 'Hitta din semesterstil' : 'Browse by accommodation type'}</h2>
        <p className={styles.muted}>
          {sv
            ? 'Inspirationsbilder. Inga specifika erbjudanden eller priser visas.'
            : 'Illustrative stay ideas, not specific properties, rates or offers.'}
        </p>
        {/* Category-specific availability is not supported by the standard form yet. */}
        <div className={styles.grid}>
          {stayCategories.map(({ id, labels, image }) => (
            <figure className={styles.card} key={id}>
              <StayPhoto src={image} locale={locale} />
              <figcaption>{labels[sv ? 1 : 0]}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section aria-labelledby="stay-destinations">
        <h2 id="stay-destinations">{sv ? 'Populära resmål' : 'Popular destinations'}</h2>
        <p className={styles.muted}>
          {sv
            ? 'Välj ett resmål för att upptäcka boenden och aktiviteter.'
            : 'Choose a destination to explore accommodation and local activities.'}
        </p>
        <div className={styles.grid}>
          {cities.map(({ city, country, image }) => (
            <Link
              className={styles.card}
              key={`${city}-${country}`}
              href={`/search?mode=explore&q=${encodeURIComponent(city)}`}
              prefetch={false}
            >
              <StayPhoto src={image} locale={locale} />
              <span className={styles.destination}>
                <strong>{city}</strong>
                <span>{countries.of(country)}</span>
              </span>
            </Link>
          ))}
        </div>
        <Link className={styles.more} href="/destinations">
          {sv ? 'Utforska fler resmål' : 'Explore more destinations'} <ArrowRight size={17} />
        </Link>
      </section>

      <Link className={styles.more} href="/">
        <ArrowLeft size={17} aria-hidden="true" /> {messages.navigation.explore}
      </Link>
    </div>
  );
}
