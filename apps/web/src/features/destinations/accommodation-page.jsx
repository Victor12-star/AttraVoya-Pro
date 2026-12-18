'use client';

// The Stay directory owns interactive search, local refinements, property details and media.
// Live data comes through the backend; directory results alone never authorize a booking.

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BedDouble,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Images,
  Info,
  LoaderCircle,
  MapPin,
  Navigation,
  RefreshCw,
  X,
} from 'lucide-react';
import { apiClient } from '../../lib/api-client.js';
import { rememberViewedStay } from '../../lib/saved-stays.js';
import { StayExteriorPhoto } from '../stays/stay-illustrative-photo.jsx';
import { curatedStayWebsite, findStayExteriorPhotos } from '../stays/stay-exterior-photos.js';
import { SaveStayButton } from '../stays/saved-stays.jsx';
import { TrueStayCost } from '../stays/true-stay-cost.jsx';
import { AccommodationDetail } from './accommodation-detail.jsx';
import { getAccommodationDetailCopy } from './accommodation-detail-copy.js';
import detailStyles from './accommodation-detail.module.css';
import { DIRECTORY_TYPES, parseDirectoryType } from './accommodation-discovery.js';
import { getAccommodationPageCopy } from './accommodation-page-copy.js';
import { getAccommodationPhotoCopy } from './accommodation-photo-copy.js';
import styles from './accommodation-page.module.css';
import { CompareStays, compareStayCopy, MAX_COMPARED_STAYS } from './compare-stays.jsx';
import { buildDestinationHref } from './destination-route.js';
import { normalizeStayAmenities } from './family-fit.js';
import { getNearbyPageCopy } from './nearby-page-copy.js';
import { buildStayNearbyHref } from './stay-nearby-origin.js';
import { sortDirectoryStays, StayDirectorySort } from './stay-directory-sort.jsx';
import { filterStaysByDistance, StayDistanceFilter } from './stay-distance-filter.jsx';
import { filterStaysByFacility, StayFacilityFilter } from './stay-facility-filter.jsx';
import { StayFilterPanel } from './stay-filter-panel.jsx';
import {
  matchStayProperty,
  missingStayPropertyText,
  parseStayPropertySelection,
} from './stay-property-selection.js';
import { SmartStay } from './smart-stay.jsx';
import { propertyWebsite } from './stay-booking-transparency.jsx';

// Bound the search area and result sizes before rendering supplier data.
const SEARCH_RADIUS_METERS = 10_000;
const SEARCH_LIMIT = 24;
const MAX_PROPERTY_PHOTOS = 24;
// Restrict photo labels to known categories and keep gallery keyboard navigation accessible.
const PHOTO_CATEGORIES = new Set(['EXTERIOR', 'ROOM', 'BED', 'BATHROOM', 'INTERIOR', 'OTHER']);
const MODAL_FOCUSABLE_SELECTOR = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
const FILTER_TYPES = Object.freeze([null, ...DIRECTORY_TYPES]);

/**
 * @typedef {object} AccommodationDestination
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

/** @typedef {{status: 'idle'|'loading'|'success'|'empty'|'error', data: any}} AccommodationState */

// Validate bounded display text; do not use this helper to rewrite supplier identifiers.
/** @param {unknown} value @param {number} maxLength */
function textValue(value, maxLength) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized && normalized.length <= maxLength ? normalized : null;
}

// Accept numeric values or nonempty numeric strings; reject missing and nonfinite values.
/** @param {unknown} value */
function finiteNumber(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Provider images load directly in the browser, never through an unrestricted
 * server proxy. Reject insecure or credential-bearing URLs before rendering.
 * @param {unknown} value
 */
function safePhotoUrl(value) {
  const candidate = textValue(value, 2000);
  if (!candidate) return null;

  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

// Format the provider label for display only, not for property matching.
/** @param {unknown} provider */
function providerDisplayName(provider) {
  const value = String(provider ?? '')
    .trim()
    .toLowerCase();
  if (value === 'geoapify') return 'Geoapify';
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : null;
}

// Unknown supplier photo categories use the neutral fallback label.
/** @param {unknown} value */
function photoCategory(value) {
  const normalized = String(value ?? '')
    .trim()
    .toUpperCase();
  return PHOTO_CATEGORIES.has(normalized) ? normalized : 'OTHER';
}

// Convert supplier media into a safe, attributed photo record with a thumbnail fallback.
/** @param {any} photo @param {number} index */
function normalizeAccommodationPhoto(photo, index) {
  const url = safePhotoUrl(photo?.url);
  if (!url) return null;

  return {
    // Some suppliers reuse media IDs; the index disambiguates different URLs.
    key: `${textValue(photo?.id, 240) ?? url}:${index}`,
    url,
    thumbnailUrl: safePhotoUrl(photo?.thumbnailUrl) ?? url,
    category: photoCategory(photo?.category),
    alt: textValue(photo?.alt, 300),
    provider: textValue(photo?.provider, 80),
    attribution: textValue(photo?.attribution, 300),
  };
}

// Bound and deduplicate media by URL so repeated or excessive photos cannot fill the gallery.
/** @param {unknown} rows */
function normalizeAccommodationPhotos(rows) {
  if (!Array.isArray(rows)) return [];

  const seen = new Set();
  const photos = [];
  rows.slice(0, MAX_PROPERTY_PHOTOS * 2).forEach((photo, index) => {
    const normalized = normalizeAccommodationPhoto(photo, index);
    if (!normalized || seen.has(normalized.url)) return;
    seen.add(normalized.url);
    photos.push(normalized);
  });

  return photos.slice(0, MAX_PROPERTY_PHOTOS);
}

// Normalize untrusted property fields and retain exact identities only when they pass validation.
/** @param {any} place @param {number} index */
function normalizeAccommodationPlace(place, index) {
  const name = textValue(place?.name, 180);
  if (!name) return null;

  const identity = parseStayPropertySelection(place?.provider, place?.externalId);
  const provider = identity?.provider ?? textValue(place?.provider, 40) ?? 'unknown';
  const externalId = identity?.externalId ?? null;
  const latitude = finiteNumber(place?.latitude);
  const longitude = finiteNumber(place?.longitude);
  const formattedAddress = textValue(place?.formattedAddress, 500);
  const distanceMeters = finiteNumber(place?.distanceMeters);
  const website = propertyWebsite(place?.website)?.href ?? null;
  const accommodationType = textValue(place?.accommodationType, 60);
  const photos = normalizeAccommodationPhotos(place?.photos);
  // Keep ephemeral directory keys separate from exact supplier identities.
  const fallbackKey = JSON.stringify(['directory', name, latitude, longitude, index]);

  return {
    key: identity ? JSON.stringify(['supplier', provider, externalId]) : fallbackKey,
    provider,
    externalId,
    name,
    coordinates:
      latitude !== null &&
      longitude !== null &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
        ? { latitude, longitude }
        : null,
    formattedAddress,
    distanceMeters: distanceMeters !== null && distanceMeters >= 0 ? distanceMeters : null,
    website,
    accommodationType,
    amenities: normalizeStayAmenities(place?.amenities),
    photos,
  };
}

// Discard invalid or duplicate properties and put unknown distances after known distances.
/** @param {unknown} rows */
function normalizeAccommodationPlaces(rows) {
  if (!Array.isArray(rows)) return [];

  const seen = new Set();
  const stays = [];
  // Do not process more records than the directory request allows, even if a
  // provider returns an unexpectedly large result set.
  rows.slice(0, SEARCH_LIMIT).forEach((place, index) => {
    const stay = normalizeAccommodationPlace(place, index);
    if (!stay || seen.has(stay.key)) return;
    seen.add(stay.key);
    stays.push(stay);
  });

  return stays.sort((left, right) => {
    if (left.distanceMeters === null && right.distanceMeters === null) return 0;
    if (left.distanceMeters === null) return 1;
    if (right.distanceMeters === null) return -1;
    return left.distanceMeters - right.distanceMeters;
  });
}

/**
 * Fetch accommodation location data through the dedicated backend API.
 * Provider credentials and inventory assumptions never enter the browser.
 * @param {{latitude: number, longitude: number, countryCode?: string}} destination
 * @param {string} locale
 * @param {string|null} accommodationType
 * @returns {Promise<AccommodationState>}
 */
export async function requestAccommodation(
  destination,
  locale,
  accommodationType,
  signal = /** @type {AbortSignal|undefined} */ (undefined),
) {
  try {
    const response = /** @type {any} */ (
      await apiClient.getNearbyAccommodation(
        {
          latitude: destination.latitude,
          longitude: destination.longitude,
          radiusMeters: SEARCH_RADIUS_METERS,
          limit: SEARCH_LIMIT,
          language: locale,
          types: accommodationType ? [accommodationType] : [],
        },
        { signal },
      )
    );
    const accommodation = response?.accommodation ?? null;
    // A malformed payload is a provider failure, not evidence of no properties.
    if (!Array.isArray(accommodation?.results)) {
      return { status: 'error', data: null };
    }
    const normalized = normalizeAccommodationPlaces(accommodation.results).map((stay) => {
      // Use a reviewed property-specific official page when its public identity matches.
      const official = curatedStayWebsite(stay, destination.countryCode);
      return { ...stay, website: official ?? stay.website, officialWebsite: official };
    });
    if (accommodation.results.length && !normalized.length) {
      return { status: 'error', data: null };
    }
    // Do not show unrelated property types even if an older backend returns mixed results.
    const stays = accommodationType
      ? normalized.filter((stay) => stay.accommodationType === accommodationType)
      : normalized;
    return {
      status: stays.length > 0 ? 'success' : 'empty',
      data: {
        provider: textValue(accommodation?.provider, 40),
        fetchedAt: textValue(accommodation?.fetchedAt, 80),
        inventoryDataAvailable: accommodation?.inventoryDataAvailable === true,
        stays,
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

/** @param {string} template @param {Record<string, string|number>} values */
function interpolate(template, values) {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`{${key}}`, String(value)),
    template,
  );
}

/**
 * @param {object} props
 * @param {AccommodationDestination|null} props.destination
 * @param {string} [props.locale]
 * @param {any} props.messages
 * @param {string|null} [props.initialType]
 * @param {{provider:string, externalId:string}|null} [props.initialProperty]
 */
export function AccommodationPage({
  destination,
  locale = 'en',
  messages,
  initialType = null,
  initialProperty = null,
}) {
  // Resolve translated labels separately from provider data.
  const copy = getAccommodationPageCopy(locale);
  const photoCopy = getAccommodationPhotoCopy(locale);
  const detailCopy = getAccommodationDetailCopy(locale);
  // Property type and retry trigger a provider request; distance, facility and sort stay local.
  const [selectedType, setSelectedType] = useState(() => parseDirectoryType(initialType));
  const [attempt, setAttempt] = useState(0);
  const [distanceLimit, setDistanceLimit] = useState('');
  const [facility, setFacility] = useState('');
  const [sortOrder, setSortOrder] = useState('nearest');
  // Associate comparisons with a specific result set to prevent stale selections.
  const [comparison, setComparison] = useState(
    /** @type {{data: any, keys: string[]}} */ ({ data: null, keys: [] }),
  );
  // Track the selected property and any exact identity requested by an incoming link.
  const [detailKey, setDetailKey] = useState(/** @type {string|null} */ (null));
  const pendingProperty = useRef(initialProperty);
  const [propertyMissing, setPropertyMissing] = useState(false);
  const detailBackRef = useRef(/** @type {HTMLButtonElement|null} */ (null));
  const restoreDetailKey = useRef(/** @type {string|null} */ (null));
  // Keep the gallery selection, failed media and keyboard focus references in the parent.
  const [galleryStay, setGalleryStay] = useState(/** @type {any|null} */ (null));
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [photoFailures, setPhotoFailures] = useState(
    /** @type {{scope: string, urls: Set<string>}} */ ({ scope: '', urls: new Set() }),
  );
  const galleryDialogRef = useRef(/** @type {HTMLElement|null} */ (null));
  const galleryCloseButtonRef = useRef(/** @type {HTMLButtonElement|null} */ (null));
  const galleryTriggerRef = useRef(/** @type {HTMLButtonElement|null} */ (null));
  const galleryWasOpenRef = useRef(false);
  // Distinguish loading, empty, successful and failed responses instead of inventing inventory.
  const [accommodationState, setAccommodationState] = useState(
    /** @type {AccommodationState} */ ({
      status: destination ? 'loading' : 'idle',
      data: null,
    }),
  );
  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );
  // Scope unavailable photos to the destination so unrelated searches can display their own media.
  const photoScope = destination
    ? `${destination.provider ?? ''}:${destination.externalId ?? ''}:${destination.slug}`
    : '';
  const failedPhotoUrls = photoFailures.scope === photoScope ? photoFailures.urls : null;
  const galleryPhotos =
    galleryStay?.photos?.filter((photo) => !failedPhotoUrls?.has(photo.url)) ?? [];
  const activePhoto = galleryPhotos[activePhotoIndex] ?? null;

  // Gallery and comparison interactions should not recompute directory filters.
  const stays = useMemo(() => accommodationState.data?.stays ?? [], [accommodationState.data]);
  const [exteriorState, setExteriorState] = useState(
    /** @type {{stays: any[], photos: Map<string, any>}} */ ({ stays: [], photos: new Map() }),
  );
  const country = destination?.countryCode;
  useEffect(() => {
    if (!stays.length || !country) return;
    const controller = new AbortController();
    // Photo discovery is optional and cannot block the accommodation search itself.
    const publish = (photos) => {
      if (!controller.signal.aborted) setExteriorState({ stays, photos });
    };
    void findStayExteriorPhotos(stays, locale, country, controller.signal, fetch, publish)
      .then(publish)
      .catch(() => {});
    return () => controller.abort();
  }, [stays, locale, country]);
  const exteriorPhotos = exteriorState.stays === stays ? exteriorState.photos : null;
  const distanceStays = useMemo(
    () => filterStaysByDistance(stays, distanceLimit),
    [stays, distanceLimit],
  );
  const filteredStays = useMemo(
    () => filterStaysByFacility(distanceStays, facility),
    [distanceStays, facility],
  );
  const visibleStays = useMemo(
    () => sortDirectoryStays(filteredStays, sortOrder, locale),
    [filteredStays, sortOrder, locale],
  );

  useEffect(() => {
    if (!destination) return;
    // Cancel obsolete browser requests as well as guarding state against late
    // responses from clients or providers that do not honor cancellation.
    const controller = new AbortController();
    const { signal } = controller;

    void requestAccommodation(destination, locale, selectedType, signal).then((nextState) => {
      if (signal.aborted) return;
      setAccommodationState(nextState);
      // A shared property link is a request to find an identity in fresh data,
      // not permission to display a cached or similarly named property.
      if (pendingProperty.current && ['success', 'empty'].includes(nextState.status)) {
        const match = matchStayProperty(nextState.data?.stays, pendingProperty.current);
        pendingProperty.current = null;
        if (match) {
          rememberViewedStay(match, destination);
          setDetailKey(match.key);
        } else {
          setPropertyMissing(true);
        }
      }
    });

    return () => controller.abort();
  }, [destination, locale, selectedType, attempt]);

  // Move keyboard focus to the detail view's back control when a property opens.
  useEffect(() => {
    if (detailKey) detailBackRef.current?.focus();
  }, [detailKey]);

  // Manage modal focus and keyboard listeners for the lifetime of the open gallery.
  useEffect(() => {
    if (!galleryStay) {
      if (galleryWasOpenRef.current) {
        galleryWasOpenRef.current = false;
        const trigger = galleryTriggerRef.current;
        galleryTriggerRef.current = null;

        // Return keyboard focus to the control that launched the gallery so a
        // traveller does not lose their place after closing a modal photo view.
        if (trigger?.isConnected) trigger.focus();
      }
      return undefined;
    }

    galleryWasOpenRef.current = true;
    galleryCloseButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setGalleryStay(null);
        setActivePhotoIndex(0);
        return;
      }
      if (event.key !== 'Tab') return;

      const dialog = galleryDialogRef.current;
      if (!dialog) return;
      const focusableElements = /** @type {HTMLElement[]} */ (
        Array.from(dialog.querySelectorAll(MODAL_FOCUSABLE_SELECTOR))
      );
      const firstFocusable = focusableElements[0];
      const lastFocusable = focusableElements[focusableElements.length - 1];
      if (!firstFocusable || !lastFocusable) return;

      // Keep keyboard navigation inside the modal so Tab cannot reach controls
      // hidden behind the gallery backdrop while the traveller is inspecting photos.
      if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? lastFocusable : firstFocusable).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === firstFocusable) {
        event.preventDefault();
        lastFocusable.focus();
      } else if (!event.shiftKey && document.activeElement === lastFocusable) {
        event.preventDefault();
        firstFocusable.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [galleryStay]);

  // Changing the provider-side property type clears refinements and old detail/gallery selection.
  /** @param {string|null} nextType */
  function chooseType(nextType) {
    if (nextType === selectedType) return;
    setDistanceLimit('');
    setFacility('');
    pendingProperty.current = null;
    setPropertyMissing(false);
    setDetailKey(null);
    restoreDetailKey.current = null;
    setGalleryStay(null);
    setActivePhotoIndex(0);
    setAccommodationState({ status: 'loading', data: null });
    setSelectedType(nextType);
  }

  // Reset the local view and increment the attempt counter to request fresh data.
  function retryAccommodation() {
    if (!destination) return;
    setDistanceLimit('');
    setFacility('');
    setPropertyMissing(false);
    setDetailKey(null);
    restoreDetailKey.current = null;
    setGalleryStay(null);
    setActivePhotoIndex(0);
    setAccommodationState({ status: 'loading', data: null });
    setAttempt((value) => value + 1);
  }

  // Open the existing property gallery only if usable supplier photographs remain.
  /** @param {any} stay @param {HTMLButtonElement} trigger */
  function openGallery(stay, trigger) {
    const availablePhotos = stay?.photos?.filter((photo) => !failedPhotoUrls?.has(photo.url)) ?? [];
    if (availablePhotos.length === 0) return;

    galleryTriggerRef.current = trigger;
    setGalleryStay(stay);
    setActivePhotoIndex(0);
  }

  // Reset the gallery position so the next open starts from its first usable photo.
  function closeGallery() {
    setGalleryStay(null);
    setActivePhotoIndex(0);
  }

  /**
   * A syntactically safe provider URL can still expire, return 404, or fail after
   * render. Remove failed media from this destination's usable set so the UI can
   * fall through to another real provider photo instead of showing a broken image.
   * @param {string} photoUrl
   */
  function markPhotoUnavailable(photoUrl) {
    setPhotoFailures((current) => {
      const urls = current.scope === photoScope ? new Set(current.urls) : new Set();
      if (urls.has(photoUrl) && current.scope === photoScope) return current;
      urls.add(photoUrl);
      return { scope: photoScope, urls };
    });

    if (!galleryStay) return;

    const remainingPhotos = galleryStay.photos.filter(
      (photo) => photo.url !== photoUrl && !failedPhotoUrls?.has(photo.url),
    );
    if (remainingPhotos.length === 0) {
      closeGallery();
      return;
    }
    if (activePhotoIndex >= remainingPhotos.length) {
      setActivePhotoIndex(remainingPhotos.length - 1);
    }
  }

  /**
   * Prefer the provider's lightweight thumbnail, but retry the same real photo at
   * full size before discarding it. A thumbnail outage must not hide a valid room.
   * @param {{currentTarget: HTMLImageElement}} event
   * @param {any} photo
   */
  function handleThumbnailError(event, photo) {
    const image = event.currentTarget;
    if (photo.thumbnailUrl !== photo.url && image.dataset.fullSizeFallback !== 'true') {
      image.dataset.fullSizeFallback = 'true';
      image.src = photo.url;
      return;
    }
    markPhotoUnavailable(photo.url);
  }

  // Wrap navigation within the available photo list, including after a media failure.
  function previousPhoto() {
    if (galleryPhotos.length === 0) return;
    setActivePhotoIndex((current) =>
      current === 0 ? galleryPhotos.length - 1 : Math.min(current - 1, galleryPhotos.length - 1),
    );
  }

  // Move forward cyclically without requesting new property results.
  function nextPhoto() {
    if (galleryPhotos.length === 0) return;
    setActivePhotoIndex((current) => (current + 1) % galleryPhotos.length);
  }

  // Invalid destination context must not produce a provider search or misleading result list.
  if (!destination) {
    return (
      <section className={styles.page} aria-labelledby="accommodation-unavailable-title">
        <div className={`shell ${styles.stateShell}`}>
          <BedDouble size={34} aria-hidden="true" />
          <h1 id="accommodation-unavailable-title">{messages.common.unavailable}</h1>
          <p>{copy.unavailable}</p>
          <Link className="button button--accent" href="/destinations">
            <ArrowLeft size={17} aria-hidden="true" />
            {messages.home.exploreCta}
          </Link>
        </div>
      </section>
    );
  }

  const comparisonCopy = compareStayCopy(locale);
  // A new provider result set invalidates selections, even if property IDs repeat.
  const comparedKeys = comparison.data === accommodationState.data ? comparison.keys : [];
  const comparedStays = stays.filter((stay) => comparedKeys.includes(stay.key));

  /** @param {string} key */
  function toggleComparison(key) {
    setComparison((previous) => {
      const keys = previous.data === accommodationState.data ? previous.keys : [];
      if (keys.includes(key)) {
        return { data: accommodationState.data, keys: keys.filter((item) => item !== key) };
      }
      if (keys.length >= MAX_COMPARED_STAYS) return previous;
      return { data: accommodationState.data, keys: [...keys, key] };
    });
  }
  // Resolve the selection from the current result set, not a second provider request.
  const detailStay = stays.find((stay) => stay.key === detailKey);
  // History is recorded only when the traveller explicitly opens a current result.
  function openDetail(key) {
    const stay = stays.find((item) => item.key === key);
    if (!stay) return;
    rememberViewedStay(stay, destination);
    setDetailKey(key);
  }
  const nearbyHref = detailStay ? buildStayNearbyHref(destination, detailStay) : null;
  const nearbyCopy = getNearbyPageCopy(locale);
  const providerName = providerDisplayName(accommodationState.data?.provider);
  const backHref = buildDestinationHref(destination);
  const inventoryDataAvailable = accommodationState.data?.inventoryDataAvailable === true;

  return (
    <section className={styles.page} aria-labelledby="accommodation-title">
      <div className={`shell ${styles.shell}`}>
        <Link className={styles.backLink} href={backHref}>
          <ArrowLeft size={17} aria-hidden="true" />
          {copy.back}
        </Link>

        <header className={styles.hero}>
          <div>
            <span className="eyebrow">{copy.eyebrow}</span>
            <h1 id="accommodation-title">{destinationText(copy.title, destination.name)}</h1>
            <p>{copy.intro}</p>
          </div>
          <div className={styles.heroMeta}>
            <span>
              <Navigation size={15} aria-hidden="true" />
              {copy.searchArea}
            </span>
            {providerName ? <span>{providerName}</span> : null}
            {accommodationState.status === 'success' ? (
              <span>
                <strong>{stays.length}</strong> {copy.results}
              </span>
            ) : null}
          </div>
        </header>

        {/* Explain the difference between directory data and confirmed bookable inventory. */}
        {!inventoryDataAvailable ? (
          <div className={styles.notice} role="note">
            <Info size={18} aria-hidden="true" />
            <span>{copy.dataNotice}</span>
          </div>
        ) : null}

        {/* Property types change the provider query; the later refinement panel is local only. */}
        <div className={styles.filters}>
          <span className={styles.filterLabel}>{copy.filterLabel}</span>
          <div className={styles.filterList}>
            {FILTER_TYPES.map((type) => {
              const label = type ? copy.types[type] : copy.allTypes;
              return (
                <button
                  className={`${styles.filterButton} ${
                    selectedType === type ? styles.filterButtonActive : ''
                  }`}
                  type="button"
                  aria-pressed={selectedType === type}
                  key={type ?? 'all'}
                  onClick={() => chooseType(type)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Render distinct request outcomes so errors are not mistaken for an empty search. */}
        {accommodationState.status === 'loading' || accommodationState.status === 'idle' ? (
          <div className={styles.feedback} role="status" aria-live="polite">
            <LoaderCircle className={styles.spin} size={26} aria-hidden="true" />
            <span>{messages.common.loading}</span>
          </div>
        ) : null}

        {accommodationState.status === 'error' ? (
          <div className={styles.feedback} role="alert">
            <BedDouble size={28} aria-hidden="true" />
            <strong>{messages.common.unavailable}</strong>
            <span>{copy.unavailable}</span>
            <button
              className="button button--secondary button--compact"
              type="button"
              onClick={retryAccommodation}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {messages.common.retry}
            </button>
          </div>
        ) : null}

        {accommodationState.status === 'empty' ? (
          <div className={styles.feedback} role="status">
            <MapPin size={28} aria-hidden="true" />
            <span>{copy.noResults}</span>
            <button
              className="button button--secondary button--compact"
              type="button"
              onClick={retryAccommodation}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {messages.common.retry}
            </button>
          </div>
        ) : null}

        {propertyMissing ? <p role="status">{missingStayPropertyText(locale)}</p> : null}

        {/* Details reuse the current property record and keep cost estimation separate. */}
        {accommodationState.status === 'success' && detailStay ? (
          <div className={detailStyles.view}>
            <button
              ref={detailBackRef}
              className="button button--secondary"
              type="button"
              onClick={() => {
                restoreDetailKey.current = detailStay.key;
                setDetailKey(null);
              }}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              {detailCopy.back}
            </button>
            <AccommodationDetail
              stay={detailStay}
              photos={detailStay.photos.filter((photo) => !failedPhotoUrls?.has(photo.url))}
              locale={locale}
              exteriorCredit={exteriorPhotos?.get(detailStay.key)}
              onOpenGallery={(trigger) => openGallery(detailStay, trigger)}
              onPhotoError={markPhotoUnavailable}
            />
            <TrueStayCost key={detailStay.key} locale={locale} />
            {nearbyHref ? (
              <Link className="button button--secondary" href={nearbyHref} prefetch={false}>
                <MapPin size={17} aria-hidden="true" />
                {destinationText(nearbyCopy.title, detailStay.name)}
              </Link>
            ) : null}
          </div>
        ) : null}

        {/* Local filters refine current results without requesting inventory again. */}
        {accommodationState.status === 'success' && !detailStay ? (
          <StayFilterPanel
            locale={locale}
            changed={Boolean(distanceLimit || facility || sortOrder !== 'nearest')}
            onReset={() => {
              if (distanceLimit || facility) setComparison({ data: null, keys: [] });
              setDistanceLimit('');
              setFacility('');
              setSortOrder('nearest');
            }}
          >
            <StayDistanceFilter
              locale={locale}
              limit={distanceLimit}
              empty={distanceStays.length === 0}
              onChange={(value) => {
                setDistanceLimit(value);
                setComparison({ data: null, keys: [] });
              }}
            />
            <StayDirectorySort
              locale={locale}
              order={sortOrder}
              onChange={setSortOrder}
              visible={visibleStays.length}
              total={stays.length}
            />
            <StayFacilityFilter
              stays={stays}
              locale={locale}
              facility={facility}
              empty={Boolean(facility) && visibleStays.length === 0}
              onChange={(value) => {
                setFacility(value);
                setComparison({ data: null, keys: [] });
              }}
            />
          </StayFilterPanel>
        ) : null}

        {/* Comparisons are limited to properties selected from the current provider response. */}
        {accommodationState.status === 'success' && !detailStay && comparedStays.length > 0 ? (
          <CompareStays
            stays={comparedStays}
            locale={locale}
            formatDistance={(meters) => formatDistance(numberFormatter, meters)}
            failedPhotoUrls={failedPhotoUrls}
            onThumbnailError={handleThumbnailError}
            onRemove={toggleComparison}
            onClear={() => setComparison({ data: null, keys: [] })}
          />
        ) : null}

        {/* Recommendations are derived from visible properties, not invented supplier offers. */}
        {accommodationState.status === 'success' && !detailStay ? (
          <SmartStay stays={visibleStays} locale={locale} onView={openDetail} />
        ) : null}

        {/* Render normalized property cards and their available actions. */}
        {accommodationState.status === 'success' && !detailStay ? (
          <div className={styles.grid} aria-live="polite">
            {visibleStays.map((stay) => {
              const distance = formatDistance(numberFormatter, stay.distanceMeters);
              const typeLabel = stay.accommodationType ? copy.types[stay.accommodationType] : null;
              const availablePhotos = stay.photos.filter(
                (photo) => !failedPhotoUrls?.has(photo.url),
              );
              const exteriorCredit = exteriorPhotos?.get(stay.key);
              const exterior = availablePhotos.find((photo) => photo.category === 'EXTERIOR');
              const supplierCover = exteriorCredit ? null : availablePhotos[0];
              const coverPhoto = exterior ?? supplierCover ?? null;
              const coverAlt = coverPhoto
                ? (coverPhoto.alt ??
                  `${stay.name} — ${photoCopy.categories[coverPhoto.category] ?? photoCopy.categories.OTHER}`)
                : '';

              return (
                <article className={styles.card} key={stay.key}>
                  {coverPhoto ? (
                    <button
                      className={styles.photoPreview}
                      type="button"
                      onClick={(event) => openGallery(stay, event.currentTarget)}
                      aria-label={`${photoCopy.viewPhotos}: ${stay.name}`}
                    >
                      {/* Remote property-media domains are provider-controlled and cannot be statically allowlisted. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        key={coverPhoto.url}
                        src={coverPhoto.thumbnailUrl}
                        alt={coverAlt}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(event) => handleThumbnailError(event, coverPhoto)}
                      />
                      <span className={styles.photoCount}>
                        <Images size={15} aria-hidden="true" />
                        {availablePhotos.length}
                      </span>
                    </button>
                  ) : (
                    <StayExteriorPhoto
                      name={stay.name}
                      credit={exteriorCredit}
                      locale={locale}
                      officialWebsite={stay.officialWebsite}
                    />
                  )}

                  <div className={styles.cardContent}>
                    <div className={styles.cardHeading}>
                      <span className={styles.cardIcon} aria-hidden="true">
                        <BedDouble size={20} />
                      </span>
                      <h2>{stay.name}</h2>
                    </div>

                    {typeLabel ? <span className={styles.typeBadge}>{typeLabel}</span> : null}

                    {stay.formattedAddress ? (
                      <p className={styles.address}>
                        <MapPin size={16} aria-hidden="true" />
                        <span>{stay.formattedAddress}</span>
                      </p>
                    ) : null}

                    {availablePhotos.length > 0 ? (
                      <button
                        className={styles.galleryButton}
                        type="button"
                        onClick={(event) => openGallery(stay, event.currentTarget)}
                      >
                        <Images size={16} aria-hidden="true" />
                        {photoCopy.viewPhotos}
                      </button>
                    ) : null}
                    <div className={styles.primaryActions}>
                      <button
                        className={`button button--accent ${styles.detailAction}`}
                        type="button"
                        aria-label={`${detailCopy.view}: ${stay.name}`}
                        ref={(element) => {
                          // Return focus to the same property after the results are restored.
                          if (element && restoreDetailKey.current === stay.key) {
                            restoreDetailKey.current = null;
                            element.focus();
                          }
                        }}
                        onClick={() => openDetail(stay.key)}
                      >
                        {detailCopy.view}
                      </button>

                      <button
                        className="button button--secondary"
                        type="button"
                        aria-label={`${comparisonCopy.select}: ${stay.name}`}
                        aria-pressed={comparedKeys.includes(stay.key)}
                        disabled={
                          !comparedKeys.includes(stay.key) &&
                          comparedKeys.length >= MAX_COMPARED_STAYS
                        }
                        onClick={() => toggleComparison(stay.key)}
                      >
                        {comparisonCopy.select}
                      </button>
                    </div>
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
                      <div className={styles.cardActions}>
                        <SaveStayButton stay={stay} destination={destination} locale={locale} />
                        {stay.coordinates ? (
                          <a
                            className={styles.websiteLink}
                            href={`https://www.google.com/maps/dir/?api=1&destination=${stay.coordinates.latitude},${stay.coordinates.longitude}`}
                            aria-label={`${copy.directions} · ${stay.name}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <MapPin size={15} aria-hidden="true" />
                            {copy.directions}
                          </a>
                        ) : null}
                        {stay.website ? (
                          <a
                            className={styles.websiteLink}
                            href={stay.website}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {copy.website}
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </div>

      {galleryStay && activePhoto ? (
        <div className={styles.galleryBackdrop} role="presentation">
          <section
            ref={galleryDialogRef}
            className={styles.galleryDialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="accommodation-gallery-title"
          >
            <header className={styles.galleryHeader}>
              <div>
                <span className="eyebrow">{photoCopy.viewPhotos}</span>
                <h2 id="accommodation-gallery-title">
                  {interpolate(photoCopy.galleryTitle, { property: galleryStay.name })}
                </h2>
              </div>
              <button
                ref={galleryCloseButtonRef}
                className={styles.iconButton}
                type="button"
                onClick={closeGallery}
                aria-label={photoCopy.close}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>

            <div className={styles.galleryMain}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePhoto.url}
                alt={
                  activePhoto.alt ??
                  `${galleryStay.name} — ${photoCopy.categories[activePhoto.category] ?? photoCopy.categories.OTHER}`
                }
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => markPhotoUnavailable(activePhoto.url)}
              />
              <div className={styles.galleryMeta}>
                <span className={styles.typeBadge}>
                  {photoCopy.categories[activePhoto.category] ?? photoCopy.categories.OTHER}
                </span>
                <span>
                  {interpolate(photoCopy.count, {
                    current: activePhotoIndex + 1,
                    total: galleryPhotos.length,
                  })}
                </span>
                {activePhoto.provider || activePhoto.attribution ? (
                  <span>
                    {photoCopy.source}: {activePhoto.attribution ?? activePhoto.provider}
                  </span>
                ) : null}
              </div>
            </div>

            {galleryPhotos.length > 1 ? (
              <div className={styles.galleryNavigation}>
                <button
                  className={styles.iconButton}
                  type="button"
                  onClick={previousPhoto}
                  aria-label={photoCopy.previous}
                >
                  <ChevronLeft size={20} aria-hidden="true" />
                </button>
                <div className={styles.thumbnailList}>
                  {galleryPhotos.map((photo, index) => (
                    <button
                      className={`${styles.thumbnailButton} ${
                        index === activePhotoIndex ? styles.thumbnailButtonActive : ''
                      }`}
                      type="button"
                      key={photo.key}
                      onClick={() => setActivePhotoIndex(index)}
                      aria-label={`${photoCopy.categories[photo.category] ?? photoCopy.categories.OTHER}: ${index + 1}`}
                      aria-pressed={index === activePhotoIndex}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(event) => handleThumbnailError(event, photo)}
                      />
                    </button>
                  ))}
                </div>
                <button
                  className={styles.iconButton}
                  type="button"
                  onClick={nextPhoto}
                  aria-label={photoCopy.next}
                >
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </section>
  );
}
