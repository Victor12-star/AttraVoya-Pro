'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Landmark,
  LoaderCircle,
  MapPin,
  Navigation,
  RefreshCw,
} from 'lucide-react';
import { PLACE_CATEGORY_GROUPS } from '@attravoya/constants';

import { apiClient } from '../../lib/api-client.js';
import { getAttractionsPageCopy } from './attractions-page-copy.js';
import { buildDestinationHref } from './destination-route.js';
import { matchLandmark, PlacePhoto, VisitLinks, usePlacePhotos } from './place-visit.jsx';
import {
  ExperienceCategoryGrid,
  ExperienceCover,
  EXPERIENCE_CATEGORIES,
  experienceLabels,
} from './experience-categories.jsx';
import { Nightlife } from './nightlife.jsx';
import styles from './attractions-page.module.css';

const SEARCH_RADIUS_METERS = 10_000;
const SEARCH_LIMIT = 24;
// Stable empty results prevent redundant photo lookups between renders.
const EMPTY_RESULTS = /** @type {any[]} */ ([]);

/**
 * @typedef {object} AttractionDestination
 * @property {string} name
 * @property {string} countryCode
 * @property {string} countryDisplayName
 * @property {number} latitude
 * @property {number} longitude
 * @property {string} slug
 * @property {string|null|undefined} [provider]
 * @property {string|null|undefined} [externalId]
 * @property {string|null|undefined} [state]
 * @property {string|null|undefined} [timeZone]
 */

/** @typedef {{status: 'idle'|'loading'|'success'|'empty'|'error', data: any}} AttractionState */

/** @param {unknown} value @param {number} maxLength */
function textValue(value, maxLength) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized && normalized.length <= maxLength ? normalized : null;
}

/** @param {unknown} value */
function finiteNumber(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/** @param {unknown} value */
function safeWebsite(value) {
  const candidate = textValue(value, 1000);
  if (!candidate) return null;

  try {
    const url = new URL(candidate);
    if (url.username || url.password) return null;
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/** @param {unknown} provider */
function providerDisplayName(provider) {
  const value = String(provider ?? '')
    .trim()
    .toLowerCase();
  if (value === 'geoapify') return 'Geoapify';
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : null;
}

/** @param {any} place @param {number} index */
function normalizeAttraction(place, index) {
  const name = textValue(place?.name, 180);
  if (!name) return null;

  const provider = textValue(place?.provider, 40) ?? 'unknown';
  const externalId = textValue(place?.externalId, 240);
  const latitude = finiteNumber(place?.latitude);
  const longitude = finiteNumber(place?.longitude);
  const formattedAddress = textValue(place?.formattedAddress, 500);
  const distanceMeters = finiteNumber(place?.distanceMeters);
  const website = safeWebsite(place?.website);
  const fallbackKey = `${name}:${latitude ?? ''}:${longitude ?? ''}:${index}`;

  return {
    key: externalId ? `${provider}:${externalId}` : fallbackKey,
    provider,
    latitude,
    longitude,
    name,
    city: textValue(place?.city, 80),
    formattedAddress,
    distanceMeters: distanceMeters !== null && distanceMeters >= 0 ? distanceMeters : null,
    website,
  };
}

/** @param {unknown} value */
function label(value) {
  return textValue(value, 180)?.normalize('NFC').toLowerCase().replace(/\s+/gu, ' ') ?? '';
}

/** @param {any} place @param {string} destinationName */
function isPlaceholder(place, destinationName) {
  const name = label(place.name);
  const city = label(place.city);
  const code = label(place.postcode);
  if (name === label(destinationName) || name === city || name === code || name === 'cluster') {
    return true;
  }
  if (city && code && [`${city} ${code}`, `${code} ${city}`].includes(name)) return true;
  const tags = Array.isArray(place.categories) ? place.categories : [];
  if (tags.includes('service.police') || tags.includes('amenity.police')) return true;
  if (/(?:^|\s)(?:police station|police department|polisstation)$/u.test(name)) return true;
  // Some unnamed features inherit a street label even when tagged as monuments.
  if (place.website || tags.includes('tourism.attraction')) return false;
  return (
    /^(?:rue (?:de |du |des |d’|d')|[0-9]+\s+.+\s(?:street|road|avenue)\b)/u.test(name) ||
    /\s(?:road|rd\.|street|st\.|avenue|boulevard|lane)$/u.test(name)
  );
}

/** @param {unknown} rows @param {string} destinationName */
function normalizeAttractions(rows, destinationName) {
  if (!Array.isArray(rows)) return [];

  const seen = new Set();
  const locations = new Set();
  const attractions = [];
  // Bound provider rows before normalizing and deduplicating the visible cards.
  rows.slice(0, SEARCH_LIMIT).forEach((place, index) => {
    const attraction = normalizeAttraction(place, index);
    if (!attraction || seen.has(attraction.key)) return;
    const landmark = matchLandmark(attraction);
    if (!landmark && isPlaceholder(place, destinationName)) return;
    const { name, latitude, longitude } = attraction;
    if (latitude !== null && longitude !== null) {
      const locationKey =
        landmark ?? JSON.stringify([name.normalize('NFC').toLowerCase(), latitude, longitude]);
      if (locations.has(locationKey)) return;
      locations.add(locationKey);
    }
    seen.add(attraction.key);
    attractions.push({ ...attraction, curated: Boolean(landmark) });
  });

  return attractions.sort((left, right) => {
    if (left.curated !== right.curated) return left.curated ? -1 : 1;
    if (left.distanceMeters === null && right.distanceMeters === null) return 0;
    if (left.distanceMeters === null) return 1;
    if (right.distanceMeters === null) return -1;
    return left.distanceMeters - right.distanceMeters;
  });
}

/**
 * Fetch attraction data through the shared backend API client. Provider credentials never enter the browser.
 * @param {AttractionDestination} destination
 * @param {string} locale
 * @param {string} categoryGroup
 * @returns {Promise<AttractionState>}
 */
async function requestAttractions(destination, locale, categoryGroup) {
  try {
    const response = /** @type {any} */ (
      await apiClient.getNearbyPlaces({
        categoryGroup,
        latitude: destination.latitude,
        longitude: destination.longitude,
        radiusMeters: SEARCH_RADIUS_METERS,
        limit: SEARCH_LIMIT,
        language: locale,
      })
    );
    const places = response?.places ?? null;
    // A malformed provider reply is a failure, not proof there are no venues.
    if (!Array.isArray(places?.results)) throw new Error('Invalid places response');
    const attractions = normalizeAttractions(places.results, destination.name);
    return {
      status: attractions.length > 0 ? 'success' : 'empty',
      data: {
        provider: textValue(places?.provider, 40),
        fetchedAt: textValue(places?.fetchedAt, 80),
        attractions,
      },
    };
  } catch {
    return { status: 'error', data: null };
  }
}

/** @param {Intl.NumberFormat} formatter @param {number|null} meters */
function formatDistance(formatter, meters) {
  if (meters === null) return null;
  if (meters < 1000) return `${formatter.format(Math.round(meters))} m`;
  return `${formatter.format(meters / 1000)} km`;
}

/** @param {string} template @param {string} destinationName */
function destinationText(template, destinationName) {
  return template.replace('{destination}', destinationName);
}

/**
 * @param {object} props
 * @param {AttractionDestination|null} props.destination
 * @param {string} [props.locale]
 * @param {any} props.messages
 */
export function AttractionsPage({ destination, locale = 'en', messages }) {
  const copy = getAttractionsPageCopy(locale);
  const initialCategory = /** @type {string} */ (PLACE_CATEGORY_GROUPS.ATTRACTIONS);
  const [selected, setSelected] = useState(initialCategory);
  const [attempt, setAttempt] = useState(0);
  const bars = selected === PLACE_CATEGORY_GROUPS.BARS;
  const category = EXPERIENCE_CATEGORIES.find((item) => item.group === selected);
  const categoryLabel = category
    ? experienceLabels(locale)[EXPERIENCE_CATEGORIES.indexOf(category)]
    : null;
  const [attractionsState, setAttractionsState] = useState(
    /** @type {AttractionState} */ ({
      status: destination ? 'loading' : 'idle',
      data: null,
    }),
  );
  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );

  useEffect(() => {
    // Bars use the existing venue panel; other categories request only the selected group.
    if (!destination || bars) return;
    let active = true;

    void requestAttractions(destination, locale, selected).then((nextState) => {
      if (active) setAttractionsState(nextState);
    });

    return () => {
      active = false;
    };
  }, [destination, locale, selected, attempt, bars]);

  function retryAttractions() {
    if (!destination) return;
    setAttractionsState({ status: 'loading', data: null });
    // Route retries through the same effect so obsolete responses cannot overwrite new categories.
    setAttempt((value) => value + 1);
  }

  /** @param {string} group */
  function selectCategory(group) {
    if (group === selected) return;
    setAttractionsState({ status: 'loading', data: null });
    setSelected(group);
  }

  // Enrich directory results with coordinate-checked, licensed photos when available.
  const attractions = attractionsState.data?.attractions ?? EMPTY_RESULTS;
  const photoRows = bars ? EMPTY_RESULTS : attractions;
  const photos = usePlacePhotos(photoRows, selected, locale, destination?.countryCode ?? '');

  if (!destination) {
    return (
      <section className={styles.page} aria-labelledby="attractions-unavailable-title">
        <div className={`shell ${styles.stateShell}`}>
          <Landmark size={34} aria-hidden="true" />
          <h1 id="attractions-unavailable-title">{messages.common.unavailable}</h1>
          <p>{copy.unavailable}</p>
          <Link className="button button--accent" href="/destinations">
            <ArrowLeft size={17} aria-hidden="true" />
            {messages.home.exploreCta}
          </Link>
        </div>
      </section>
    );
  }

  const providerName = providerDisplayName(attractionsState.data?.provider);
  const backHref = buildDestinationHref(destination);

  return (
    <section className={styles.page} aria-labelledby="attractions-title">
      <div className={`shell ${styles.shell}`}>
        <Link className={styles.backLink} href={backHref}>
          <ArrowLeft size={17} aria-hidden="true" />
          {copy.back}
        </Link>

        <header className={styles.hero}>
          <div>
            <span className="eyebrow">{messages.navigation.thingsToDo}</span>
            <h1 id="attractions-title">
              {categoryLabel
                ? `${categoryLabel} · ${destination.name}`
                : destinationText(copy.title, destination.name)}
            </h1>
            <p>{copy.intro}</p>
          </div>
          <div className={styles.heroMeta}>
            <span>
              <Navigation size={15} aria-hidden="true" />
              {bars
                ? new Intl.NumberFormat(locale, { style: 'unit', unit: 'kilometer' }).format(15)
                : copy.searchArea}
            </span>
            {providerName ? <span>{providerName}</span> : null}
            {attractionsState.status === 'success' ? (
              <span>
                <strong>{attractions.length}</strong> {copy.results}
              </span>
            ) : null}
          </div>
        </header>

        <ExperienceCategoryGrid
          destination={destination}
          locale={locale}
          selected={selected}
          onSelect={selectCategory}
        />
        {bars ? (
          <Nightlife
            key={JSON.stringify([destination.latitude, destination.longitude, locale])}
            destination={destination}
            locale={locale}
            messages={messages}
            kind="bars"
            website={copy.website}
          />
        ) : null}

        {!bars && (attractionsState.status === 'loading' || attractionsState.status === 'idle') ? (
          <div className={styles.feedback} role="status" aria-live="polite">
            <LoaderCircle className={styles.spin} size={26} aria-hidden="true" />
            <span>{messages.common.loading}</span>
          </div>
        ) : null}

        {!bars && attractionsState.status === 'error' ? (
          <div className={styles.feedback} role="alert">
            <Landmark size={28} aria-hidden="true" />
            <strong>{messages.common.unavailable}</strong>
            <span>{copy.unavailable}</span>
            <button
              className="button button--secondary button--compact"
              type="button"
              onClick={retryAttractions}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {messages.common.retry}
            </button>
          </div>
        ) : null}

        {!bars && attractionsState.status === 'empty' ? (
          <div className={styles.feedback} role="status">
            <MapPin size={28} aria-hidden="true" />
            <span>{copy.noResults}</span>
            <button
              className="button button--secondary button--compact"
              type="button"
              onClick={retryAttractions}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {messages.common.retry}
            </button>
          </div>
        ) : null}

        {!bars && attractionsState.status === 'success' ? (
          <div className={styles.grid} aria-live="polite">
            {attractions.map((attraction) => {
              const distance = formatDistance(numberFormatter, attraction.distanceMeters);
              return (
                <article className={styles.card} key={attraction.key}>
                  <PlacePhoto
                    place={attraction}
                    locale={locale}
                    fallback={photos.get(attraction)}
                    illustration={
                      <ExperienceCover
                        key={category?.photo ?? 37405426}
                        photo={category?.photo ?? 37405426}
                        locale={locale}
                      />
                    }
                  />
                  <div className={styles.cardHeading}>
                    <span className={styles.cardIcon} aria-hidden="true">
                      <Landmark size={20} />
                    </span>
                    <h2>{attraction.name}</h2>
                  </div>

                  {attraction.formattedAddress ? (
                    <p className={styles.address}>
                      <MapPin size={16} aria-hidden="true" />
                      <span>{attraction.formattedAddress}</span>
                    </p>
                  ) : null}

                  <VisitLinks place={attraction} locale={locale} />
                  <div className={styles.cardFooter}>
                    {distance ? (
                      <span
                        className={styles.distance}
                        aria-label={`${copy.distance}: ${distance}`}
                      >
                        <Navigation size={15} aria-hidden="true" />
                        {distance}
                      </span>
                    ) : (
                      <span />
                    )}
                    {attraction.website ? (
                      <a
                        className={styles.websiteLink}
                        href={attraction.website}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {copy.website}
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
