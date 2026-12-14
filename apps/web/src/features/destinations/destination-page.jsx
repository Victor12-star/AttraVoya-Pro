'use client';

import { Nightlife, nightlifeLabels } from './nightlife.jsx';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  BedDouble,
  BusFront,
  CalendarDays,
  CameraOff,
  CircleParking,
  CloudRain,
  CloudSun,
  Coffee,
  Martini,
  Music,
  Coins,
  Compass,
  HeartHandshake,
  Hospital,
  Landmark,
  Languages,
  LoaderCircle,
  MapPin,
  Navigation,
  Newspaper,
  Pill,
  Plane,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Mountain,
  ThermometerSun,
  Utensils,
  Waves,
  Wind,
} from 'lucide-react';

import { apiClient } from '../../lib/api-client.js';
import { getAirportsPageCopy } from './airports-page-copy.js';
import { getAtmsPageCopy } from './atms-page-copy.js';
import { getBeachesPageCopy } from './beaches-page-copy.js';
import { getCafesPageCopy } from './cafes-page-copy.js';
import { getDestinationPageCopy } from './destination-page-copy.js';
import { buildDestinationChildHref, buildDestinationContextHref } from './destination-route.js';
import { getEventsPageCopy } from './events-page-copy.js';
import { getHospitalsPageCopy } from './hospitals-page-copy.js';
import { getMuseumsPageCopy } from './museums-page-copy.js';
import { getNewsPageCopy } from './news-page-copy.js';
import { getParkingPageCopy } from './parking-page-copy.js';
import { getPharmaciesPageCopy } from './pharmacies-page-copy.js';
import { getPolicePageCopy } from './police-page-copy.js';
import { getRestaurantsPageCopy } from './restaurants-page-copy.js';
import { getShoppingPageCopy } from './shopping-page-copy.js';
import { getSupermarketsPageCopy } from './supermarkets-page-copy.js';
import styles from './destination-page.module.css';

/**
 * @typedef {object} DestinationPageDestination
 * @property {string|null|undefined} provider
 * @property {string|null|undefined} externalId
 * @property {string} name
 * @property {string|null|undefined} state
 * @property {string} countryCode
 * @property {string} countryDisplayName
 * @property {number} latitude
 * @property {number} longitude
 * @property {string|null|undefined} timeZone
 * @property {string} slug
 */

/** @typedef {{status: 'idle'|'loading'|'success'|'empty'|'error', data: any}} ProviderState */

/** @param {string|null|undefined} provider */
function providerDisplayName(provider) {
  const value = String(provider ?? '')
    .trim()
    .toLowerCase();
  if (value === 'geoapify') return 'Geoapify';
  if (value === 'openmeteo') return 'Open-Meteo';
  if (value === 'pexels') return 'Pexels';
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : null;
}

/** @param {any} photo */
function pexelsImageSource(photo) {
  const candidate =
    photo?.sources?.large2x ??
    photo?.sources?.large ??
    photo?.sources?.landscape ??
    photo?.sources?.medium;
  if (!candidate) return null;

  try {
    const url = new URL(String(candidate));
    return url.protocol === 'https:' && url.hostname === 'images.pexels.com'
      ? String(candidate)
      : null;
  } catch {
    return null;
  }
}

/** @param {unknown} value */
function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * @param {Intl.NumberFormat} numberFormatter
 * @param {unknown} value
 * @param {string} unit
 */
function measurement(numberFormatter, value, unit) {
  const number = finiteNumber(value);
  return number === null ? '—' : `${numberFormatter.format(number)} ${unit}`;
}

/**
 * Fetch and normalize the destination weather state without mutating React state.
 * @param {DestinationPageDestination} destination
 * @returns {Promise<ProviderState>}
 */
async function requestWeather(destination, requestOptions) {
  try {
    const response = /** @type {any} */ (
      await apiClient.getWeather(
        {
          latitude: destination.latitude,
          longitude: destination.longitude,
          forecastDays: 4,
          timezone: destination.timeZone ?? 'auto',
        },
        requestOptions,
      )
    );
    const weather = response?.weather ?? null;
    const temperature = finiteNumber(weather?.current?.temperatureC);
    return {
      status: weather && temperature !== null ? 'success' : 'empty',
      data: weather,
    };
  } catch {
    return { status: 'error', data: null };
  }
}

/**
 * Fetch and normalize a Pexels destination image without mutating React state.
 * @param {DestinationPageDestination} destination
 * @returns {Promise<ProviderState>}
 */
async function requestImage(destination, requestOptions) {
  try {
    const response = /** @type {any} */ (
      await apiClient.searchImages(
        {
          query: [destination.name, destination.countryDisplayName].filter(Boolean).join(' '),
          orientation: 'landscape',
          perPage: 1,
        },
        requestOptions,
      )
    );
    const images = response?.images ?? null;
    const photo = images?.photos?.[0] ?? null;
    const source = pexelsImageSource(photo);
    return {
      status: photo && source ? 'success' : 'empty',
      data: photo && source ? { images, photo, source } : null,
    };
  } catch {
    return { status: 'error', data: null };
  }
}

/** @param {{href: string, icon: any, label: string}} props */
function FeatureLink({ href, icon: Icon, label }) {
  return (
    <Link className={styles.featureLink} href={href}>
      <span className={styles.featureIcon} aria-hidden="true">
        <Icon size={21} />
      </span>
      <strong>{label}</strong>
      <Navigation className={styles.featureArrow} size={17} aria-hidden="true" />
    </Link>
  );
}

/**
 * @param {object} props
 * @param {DestinationPageDestination|null} props.destination
 * @param {string} [props.locale]
 * @param {any} props.messages
 */
export function DestinationPage({ destination, locale = 'en', messages }) {
  const copy = getDestinationPageCopy(locale);
  const [active, setActive] = useState('');
  const labels = nightlifeLabels(locale);
  const airportsCopy = getAirportsPageCopy(locale);
  const atmsCopy = getAtmsPageCopy(locale);
  const beachesCopy = getBeachesPageCopy(locale);
  const cafesCopy = getCafesPageCopy(locale);
  const eventsCopy = getEventsPageCopy(locale);
  const hospitalsCopy = getHospitalsPageCopy(locale);
  const museumsCopy = getMuseumsPageCopy(locale);
  const newsCopy = getNewsPageCopy(locale);
  const parkingCopy = getParkingPageCopy(locale);
  const pharmaciesCopy = getPharmaciesPageCopy(locale);
  const policeCopy = getPolicePageCopy(locale);
  const restaurantsCopy = getRestaurantsPageCopy(locale);
  const shoppingCopy = getShoppingPageCopy(locale);
  const supermarketsCopy = getSupermarketsPageCopy(locale);
  const [weatherState, setWeatherState] = useState(
    /** @type {ProviderState} */ ({
      status: destination ? 'loading' : 'idle',
      data: null,
    }),
  );
  const [imageState, setImageState] = useState(
    /** @type {ProviderState} */ ({
      status: destination ? 'loading' : 'idle',
      data: null,
    }),
  );
  const weatherRequest = useRef(/** @type {AbortController|null} */ (null));
  const imageRequest = useRef(/** @type {AbortController|null} */ (null));
  const weatherSequence = useRef(0);
  const imageSequence = useRef(0);

  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );
  const coordinateFormatter = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }),
    [locale],
  );

  useEffect(() => {
    if (!destination) return;

    const weatherController = new AbortController();
    const imageController = new AbortController();
    const weatherRequestId = ++weatherSequence.current;
    const imageRequestId = ++imageSequence.current;
    weatherRequest.current = weatherController;
    imageRequest.current = imageController;

    void requestWeather(destination, { signal: weatherController.signal }).then((nextState) => {
      if (weatherRequestId === weatherSequence.current) setWeatherState(nextState);
    });
    void requestImage(destination, { signal: imageController.signal }).then((nextState) => {
      if (imageRequestId === imageSequence.current) setImageState(nextState);
    });

    return () => {
      weatherSequence.current += 1;
      imageSequence.current += 1;
      weatherRequest.current?.abort();
      imageRequest.current?.abort();
      weatherRequest.current = null;
      imageRequest.current = null;
    };
  }, [destination]);

  function retryWeather() {
    if (!destination) return;
    weatherRequest.current?.abort();
    const controller = new AbortController();
    const requestId = ++weatherSequence.current;
    weatherRequest.current = controller;
    setWeatherState({ status: 'loading', data: null });
    void requestWeather(destination, { signal: controller.signal }).then((nextState) => {
      if (requestId === weatherSequence.current) setWeatherState(nextState);
    });
  }

  function retryImage() {
    if (!destination) return;
    imageRequest.current?.abort();
    const controller = new AbortController();
    const requestId = ++imageSequence.current;
    imageRequest.current = controller;
    setImageState({ status: 'loading', data: null });
    void requestImage(destination, { signal: controller.signal }).then((nextState) => {
      if (requestId === imageSequence.current) setImageState(nextState);
    });
  }

  if (!destination) {
    return (
      <section className={styles.page} aria-labelledby="destination-unavailable-title">
        <div className={`shell ${styles.emptyShell}`}>
          <MapPin size={34} aria-hidden="true" />
          <h1 id="destination-unavailable-title">{messages.common.unavailable}</h1>
          <p>{messages.search.destinationQuestion}</p>
          <Link className="button button--accent" href="/destinations">
            <ArrowLeft size={17} aria-hidden="true" />
            {messages.home.exploreCta}
          </Link>
        </div>
      </section>
    );
  }

  const sourceName = providerDisplayName(destination.provider);
  const weather = weatherState.data;
  const currentWeather = weather?.current;
  const imageData = imageState.data;
  const featureLinks = [
    {
      href: buildDestinationContextHref('/accommodation', destination),
      icon: BedDouble,
      label: messages.navigation.stays,
    },
    {
      href: buildDestinationChildHref(destination, 'attractions'),
      icon: Mountain,
      label: messages.navigation.thingsToDo,
    },
    {
      href: buildDestinationChildHref(destination, 'events'),
      icon: CalendarDays,
      label: eventsCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'news'),
      icon: Newspaper,
      label: newsCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'airports'),
      icon: Plane,
      label: airportsCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'hospitals'),
      icon: Hospital,
      label: hospitalsCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'pharmacies'),
      icon: Pill,
      label: pharmaciesCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'police'),
      icon: Shield,
      label: policeCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'museums'),
      icon: Landmark,
      label: museumsCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'restaurants'),
      icon: Utensils,
      label: restaurantsCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'cafes'),
      icon: Coffee,
      label: cafesCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'beaches'),
      icon: Waves,
      label: beachesCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'shopping'),
      icon: ShoppingBag,
      label: shoppingCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'supermarkets'),
      icon: ShoppingCart,
      label: supermarketsCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'atms'),
      icon: Banknote,
      label: atmsCopy.eyebrow,
    },
    {
      href: buildDestinationChildHref(destination, 'parking'),
      icon: CircleParking,
      label: parkingCopy.eyebrow,
    },
    {
      href: buildDestinationContextHref('/nearby', destination),
      icon: Compass,
      label: messages.navigation.nearby,
    },
    {
      href: buildDestinationChildHref(destination, 'family'),
      icon: HeartHandshake,
      label: copy.family,
    },
    {
      href: buildDestinationChildHref(destination, 'currency'),
      icon: Coins,
      label: messages.common.chooseCurrency,
    },
    {
      href: buildDestinationChildHref(destination, 'language'),
      icon: Languages,
      label: messages.common.chooseLanguage,
    },
    {
      href: buildDestinationChildHref(destination, 'transport'),
      icon: BusFront,
      label: copy.transport,
    },
    {
      href: buildDestinationChildHref(destination, 'safety'),
      icon: ShieldCheck,
      label: messages.safety.title,
    },
  ];

  return (
    <section className={styles.page} aria-labelledby="destination-title">
      <div className={`shell ${styles.shell}`}>
        <Link className={styles.backLink} href="/destinations">
          <ArrowLeft size={17} aria-hidden="true" />
          {messages.home.exploreCta}
        </Link>

        <div className={styles.heroGrid}>
          <div className={styles.imagePanel}>
            {imageState.status === 'success' && imageData ? (
              <>
                <Image
                  className={styles.heroImage}
                  src={imageData.source}
                  alt={
                    imageData.photo.alt ?? `${destination.name}, ${destination.countryDisplayName}`
                  }
                  fill
                  priority
                  sizes="(max-width: 900px) 100vw, 58vw"
                />
                <div className={styles.imageShade} aria-hidden="true" />
                <div className={styles.attribution}>
                  {imageData.photo.photographer?.profileUrl &&
                  imageData.photo.photographer?.name ? (
                    <a
                      href={imageData.photo.photographer.profileUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {imageData.photo.photographer.name}
                    </a>
                  ) : null}
                  {imageData.images.attribution?.providerUrl ? (
                    <a
                      href={imageData.images.attribution.providerUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Pexels
                    </a>
                  ) : null}
                </div>
              </>
            ) : (
              <div className={styles.imageState} aria-live="polite">
                {imageState.status === 'loading' || imageState.status === 'idle' ? (
                  <LoaderCircle className={styles.spin} size={28} aria-hidden="true" />
                ) : (
                  <CameraOff size={30} aria-hidden="true" />
                )}
                <span>
                  {imageState.status === 'loading' || imageState.status === 'idle'
                    ? messages.common.loading
                    : messages.common.unavailable}
                </span>
                {imageState.status === 'error' || imageState.status === 'empty' ? (
                  <button
                    className="button button--secondary button--compact"
                    type="button"
                    onClick={retryImage}
                  >
                    <RefreshCw size={15} aria-hidden="true" />
                    {messages.common.retry}
                  </button>
                ) : null}
              </div>
            )}
          </div>

          <div className={styles.destinationCard}>
            <span className="eyebrow">{messages.navigation.explore}</span>
            <h1 id="destination-title">{destination.name}</h1>
            <p className={styles.locationLine}>
              <MapPin size={18} aria-hidden="true" />
              {[destination.state, destination.countryDisplayName].filter(Boolean).join(' · ')}
            </p>
            <div className={styles.metaRow}>
              <span>
                {coordinateFormatter.format(destination.latitude)},{' '}
                {coordinateFormatter.format(destination.longitude)}
              </span>
              {sourceName ? <span>{sourceName}</span> : null}
              {destination.externalId ? <span>{destination.externalId}</span> : null}
            </div>
          </div>
        </div>

        <section
          className={styles.weatherCard}
          aria-labelledby="destination-weather-title"
          aria-live="polite"
        >
          <div className={styles.weatherHeading}>
            <span className={styles.weatherIcon} aria-hidden="true">
              <CloudSun size={24} />
            </span>
            <div>
              <h2 id="destination-weather-title">{copy.currentWeather}</h2>
              {weather?.provider ? <span>{providerDisplayName(weather.provider)}</span> : null}
            </div>
          </div>

          {weatherState.status === 'loading' || weatherState.status === 'idle' ? (
            <div className={styles.weatherState} role="status">
              <LoaderCircle className={styles.spin} size={23} aria-hidden="true" />
              {messages.common.loading}
            </div>
          ) : null}

          {weatherState.status === 'error' || weatherState.status === 'empty' ? (
            <div className={styles.weatherState} role="status">
              <CloudSun size={23} aria-hidden="true" />
              <span>{messages.common.unavailable}</span>
              <button
                className="button button--secondary button--compact"
                type="button"
                onClick={retryWeather}
              >
                <RefreshCw size={15} aria-hidden="true" />
                {messages.common.retry}
              </button>
            </div>
          ) : null}

          {weatherState.status === 'success' && currentWeather ? (
            <div className={styles.weatherGrid}>
              <div className={styles.temperatureBlock}>
                <strong>{measurement(numberFormatter, currentWeather.temperatureC, '°C')}</strong>
                <span>
                  <ThermometerSun size={16} aria-hidden="true" />
                  {copy.feelsLike} {measurement(numberFormatter, currentWeather.feelsLikeC, '°C')}
                </span>
              </div>
              <div className={styles.weatherMetric}>
                <Wind size={19} aria-hidden="true" />
                <span>{copy.wind}</span>
                <strong>{measurement(numberFormatter, currentWeather.windSpeedKmh, 'km/h')}</strong>
              </div>
              <div className={styles.weatherMetric}>
                <CloudRain size={19} aria-hidden="true" />
                <span>{copy.precipitation}</span>
                <strong>
                  {measurement(numberFormatter, currentWeather.precipitationMm, 'mm')}
                </strong>
              </div>
            </div>
          ) : null}
        </section>

        <nav className={styles.featureGrid} aria-label={destination.name}>
          {featureLinks.map((feature) => (
            <FeatureLink key={feature.href} {...feature} />
          ))}
          {['bars', 'nightclubs'].map((kind, i) => {
            const Icon = i === 0 ? Martini : Music;
            return (
              <button
                type="button"
                className={styles.featureLink}
                key={kind}
                aria-expanded={active === kind}
                onClick={() => setActive(active === kind ? '' : kind)}
              >
                <span className={styles.featureIcon} aria-hidden="true">
                  <Icon size={21} />
                </span>
                <strong>{labels[i]}</strong>
                <Navigation className={styles.featureArrow} size={17} aria-hidden="true" />
              </button>
            );
          })}
        </nav>
        {active && (
          <Nightlife
            key={JSON.stringify([active, destination.latitude, destination.longitude, locale])}
            destination={destination}
            locale={locale}
            messages={messages}
            kind={active}
            website={museumsCopy.website}
          />
        )}
      </div>
    </section>
  );
}
