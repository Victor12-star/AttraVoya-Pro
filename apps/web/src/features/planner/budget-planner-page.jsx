'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CircleDollarSign,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Save,
  FileText,
  Users,
} from 'lucide-react';

import { ApiClientError } from '@attravoya/api-client';
import { ACCOMMODATION_TYPES, STAY_UNIT_TYPES } from '@attravoya/constants';
import { CURRENCY_CODES } from '@attravoya/localization';
import { createBudgetPlanRequestSchema } from '@attravoya/validation';

import { apiClient } from '../../lib/api-client.js';
import { getBudgetAccommodationCopy } from './budget-accommodation-copy.js';
import { suggestCountries } from './country-autocomplete.js';
import { TripIdeas, readIdeas } from './trip-ideas.jsx';
import styles from './budget-planner-page.module.css';

/**
 * @typedef {object} PlannerDraft
 * @property {string} id
 * @property {{label?: string|null}|null|undefined} origin
 * @property {{cityName: string, countryCode: string}|null|undefined} geographicDestination
 * @property {{name?: string}|null|undefined} targetDestination
 * @property {{flexible?: boolean, fixedDeparture?: string|null, fixedReturn?: string|null, earliestDeparture?: string|null, latestReturn?: string|null}|null|undefined} dates
 * @property {{amount?: string|null, currencyCode?: string|null}|null|undefined} budget
 * @property {{adults?: number, childrenAges?: number[]}|null|undefined} travellers
 * @property {string} status
 */

/** @type {string[]} */
const LODGING_TYPES = Object.values(ACCOMMODATION_TYPES).filter((type) => type !== 'OTHER');

/** @type {string[]} */
const DEFAULT_LODGING = [
  ACCOMMODATION_TYPES.HOTEL,
  ACCOMMODATION_TYPES.GUEST_HOUSE,
  ACCOMMODATION_TYPES.HOSTEL,
  ACCOMMODATION_TYPES.SHORT_TERM_RENTAL,
];

const LODGING_STRATEGIES = Object.freeze({
  CUSTOM: DEFAULT_LODGING,
  CHEAPEST: [
    ACCOMMODATION_TYPES.HOSTEL,
    ACCOMMODATION_TYPES.BUDGET_HOTEL,
    ACCOMMODATION_TYPES.GUEST_HOUSE,
    ACCOMMODATION_TYPES.BED_AND_BREAKFAST,
    ACCOMMODATION_TYPES.CAMPSITE,
    ACCOMMODATION_TYPES.HOLIDAY_PARK,
  ],
  BUDGET: [
    ACCOMMODATION_TYPES.BUDGET_HOTEL,
    ACCOMMODATION_TYPES.GUEST_HOUSE,
    ACCOMMODATION_TYPES.BED_AND_BREAKFAST,
    ACCOMMODATION_TYPES.HOSTEL,
    ACCOMMODATION_TYPES.SHORT_TERM_RENTAL,
    ACCOMMODATION_TYPES.CAMPSITE,
    ACCOMMODATION_TYPES.HOLIDAY_PARK,
  ],
  VALUE: [
    ACCOMMODATION_TYPES.HOTEL,
    ACCOMMODATION_TYPES.BUDGET_HOTEL,
    ACCOMMODATION_TYPES.GUEST_HOUSE,
    ACCOMMODATION_TYPES.BED_AND_BREAKFAST,
    ACCOMMODATION_TYPES.HOSTEL,
    ACCOMMODATION_TYPES.SERVICED_APARTMENT,
    ACCOMMODATION_TYPES.APARTHOTEL,
    ACCOMMODATION_TYPES.SHORT_TERM_RENTAL,
    ACCOMMODATION_TYPES.VACATION_HOME,
  ],
  COMFORT: [
    ACCOMMODATION_TYPES.HOTEL,
    ACCOMMODATION_TYPES.SERVICED_APARTMENT,
    ACCOMMODATION_TYPES.APARTHOTEL,
    ACCOMMODATION_TYPES.VACATION_HOME,
    ACCOMMODATION_TYPES.RESORT,
    ACCOMMODATION_TYPES.COTTAGE,
  ],
  PREMIUM: [
    ACCOMMODATION_TYPES.HOTEL,
    ACCOMMODATION_TYPES.RESORT,
    ACCOMMODATION_TYPES.VILLA,
    ACCOMMODATION_TYPES.SERVICED_APARTMENT,
  ],
  ALL: LODGING_TYPES,
});

function splitList(value) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseChildrenAges(value) {
  const values = splitList(value);
  if (values.length === 0) return [];
  return values.map((item) => Number(item));
}

function createPlannerIdempotencyKey() {
  return `planner-${globalThis.crypto.randomUUID()}`;
}

/** @param {PlannerDraft} request */
function formatDateRange(request, copy) {
  if (request?.dates?.flexible) {
    const window = [request.dates.earliestDeparture, request.dates.latestReturn].filter(Boolean);
    return window.length === 2 ? `${window[0]} – ${window[1]}` : copy.flexibleSummary;
  }
  const fixed = [request?.dates?.fixedDeparture, request?.dates?.fixedReturn].filter(Boolean);
  return fixed.length === 2 ? `${fixed[0]} – ${fixed[1]}` : copy.fixedSummary;
}

const scopedReadOnlyNotice =
  'This read-only preview uses your most recent saved planning brief. It does not save the selected country or city, estimate costs, or change that brief.';

const countryCityPreviewNotice =
  'Country and city selection is a preview. The existing saved-brief submission still uses the open-destination planner until scoped persistence is connected. Prices and availability are not confirmed.';

export function BudgetPlannerPage({
  copy,
  defaultCurrency = 'SEK',
  initialBudget = '',
  initialOrigin = '',
  initialAdults = 1,
  initialChildren = 0,
  locale = 'en',
}) {
  const [childCount, setChildCount] = useState(initialChildren);
  const [partyError, setPartyError] = useState('');
  function prepareParty(data) {
    const ages =
      initialChildren > 0
        ? data.getAll('childAge').map(String)
        : splitList(data.get('childrenAges'));
    if (
      (initialChildren > 0 && ages.length !== childCount) ||
      ages.length > 12 ||
      ages.some((age) => !/^\d{1,2}$/.test(age) || Number(age) > 17)
    ) {
      setPartyError(
        locale === 'sv'
          ? 'Ange ålder för varje barn (0–17 år). Högst 12 barn.'
          : 'Enter an age from 0 to 17 for each child. Up to 12 children are supported.',
      );
      return false;
    }
    if (Number(data.get('adults')) + ages.length > 20) {
      setPartyError(
        locale === 'sv' ? 'Välj högst 20 resenärer.' : 'Choose up to 20 travellers in total.',
      );
      return false;
    }
    data.set('childrenAges', ages.join(','));
    setPartyError('');
    return true;
  }
  const accommodationCopy = getBudgetAccommodationCopy(locale);
  const [destinationMode, setDestinationMode] = useState('OPEN');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [countrySearch, setCountrySearch] = useState('');
  const countrySuggestions = useMemo(
    () => suggestCountries(countrySearch, locale),
    [countrySearch, locale],
  );
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedRealCity, setSelectedRealCity] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [cityOptions, setCityOptions] = useState(
    /** @type {{ id: string, name: string, destinationId: string }[]} */ ([]),
  );
  const [cityLookupState, setCityLookupState] = useState('idle');
  const [realCityOptions, setRealCityOptions] = useState(
    /** @type {{ id: string, name: string }[]} */ ([]),
  );
  const [realCityLookupState, setRealCityLookupState] = useState('idle');
  const publishedCityNames = new Set(cityOptions.map((city) => city.name.toLowerCase()));
  const unpublishedCities = realCityOptions.filter(
    (city) => !publishedCityNames.has(city.name.toLowerCase()),
  );
  const cityQueryReady = citySearch.trim().length >= 2 && !selectedCity && !selectedRealCity;
  const showRealCities = cityQueryReady && unpublishedCities.length > 0;
  const citySuggestions = useMemo(() => {
    const term = citySearch.trim().toLowerCase();
    if (term.length < 2) return [];
    return cityOptions
      .filter((city) => city.name.toLowerCase().includes(term))
      .sort((a, b) => {
        const aPrefix = a.name.toLowerCase().startsWith(term) ? 0 : 1;
        const bPrefix = b.name.toLowerCase().startsWith(term) ? 0 : 1;
        return aPrefix - bPrefix || a.name.localeCompare(b.name);
      })
      .slice(0, 8);
  }, [cityOptions, citySearch]);

  const [scopedLookup, setScopedLookup] = useState(
    /** @type {{ status: string, destinations: { id: string, name: string }[] }} */ ({
      status: 'idle',
      destinations: [],
    }),
  );
  const [originSearch, setOriginSearch] = useState(initialOrigin);
  const [originSelected, setOriginSelected] = useState(false);
  const [originSuggestions, setOriginSuggestions] = useState(/** @type {string[]} */ ([]));
  const [originLookupState, setOriginLookupState] = useState('idle');

  useEffect(() => {
    const query = originSearch.trim();
    if (query.length < 2 || originSelected) return;
    let active = true;
    const timer = setTimeout(() => {
      apiClient
        .searchOriginCities({ query, limit: 8, language: 'en' })
        .then((response) => {
          if (!active) return;
          const results = response?.places?.results;
          const names = (Array.isArray(results) ? results : [])
            .map((place) => place.formattedAddress ?? place.name ?? '')
            .filter((name) => typeof name === 'string' && name.trim().length > 0);
          setOriginSuggestions([...new Set(names)].slice(0, 8));
          setOriginLookupState('success');
        })
        .catch(() => {
          if (!active) return;
          setOriginSuggestions([]);
          setOriginLookupState('error');
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [originSearch, originSelected]);

  const [dateMode, setDateMode] = useState('flexible');
  const [ideas, setIdeas] = useState(
    /** @type {ReturnType<typeof readIdeas> | undefined} */ (undefined),
  );
  const [currency, setCurrency] = useState(defaultCurrency);
  const [lodgingStrategy, setLodgingStrategy] = useState('CUSTOM');
  const [lodgingTypes, setLodgingTypes] = useState(DEFAULT_LODGING);
  const [unitType, setUnitType] = useState(/** @type {string} */ (STAY_UNIT_TYPES.ANY));
  const [familyFriendly, setFamilyFriendly] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState({ type: 'idle', message: '' });
  const [drafts, setDrafts] = useState(/** @type {PlannerDraft[]} */ ([]));
  const [draftState, setDraftState] = useState('loading');
  const submissionAttemptRef = useRef({ fingerprint: '', idempotencyKey: '', inFlight: false });

  const loadDrafts = useCallback(async () => {
    setDraftState('loading');
    try {
      const response = await apiClient.listBudgetPlanRequests();
      setDrafts(Array.isArray(response?.requests) ? response.requests : []);
      setDraftState('success');
    } catch (error) {
      setDrafts([]);
      setDraftState(error instanceof ApiClientError && error.status === 401 ? 'auth' : 'error');
    }
  }, []);

  useEffect(() => {
    let active = true;

    apiClient
      .listBudgetPlanRequests()
      .then((response) => {
        if (!active) return;
        setDrafts(Array.isArray(response?.requests) ? response.requests : []);
        setDraftState('success');
      })
      .catch((error) => {
        if (!active) return;
        setDrafts([]);
        setDraftState(error instanceof ApiClientError && error.status === 401 ? 'auth' : 'error');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (destinationMode !== 'CITY' || !selectedCountry) return;
    let active = true;
    apiClient
      .getPublicCountryCityCandidates({ countryCode: selectedCountry })
      .then((response) => {
        if (!active) return;
        const cities = new Map();
        for (const destination of response?.destinations ?? []) {
          if (typeof destination.cityId === 'string' && destination.name) {
            cities.set(destination.cityId, {
              id: destination.cityId,
              name: destination.name,
              destinationId: destination.id,
            });
          }
        }
        setCityOptions([...cities.values()]);
        setCityLookupState('success');
      })
      .catch(() => {
        if (!active) return;
        setCityOptions([]);
        setCityLookupState('error');
      });
    return () => {
      active = false;
    };
  }, [destinationMode, selectedCountry]);

  useEffect(() => {
    const query = citySearch.trim();
    if (
      destinationMode !== 'CITY' ||
      !selectedCountry ||
      selectedCity ||
      selectedRealCity ||
      query.length < 2
    ) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      apiClient
        .autocompletePlaces({ query, countryCode: selectedCountry, limit: 8, language: 'en' })
        .then((response) => {
          if (!active) return;
          const results = response?.places?.results;
          const seen = new Set();
          const cityTypes = ['city', 'town', 'village', 'municipality'];
          const cities = (Array.isArray(results) ? results : [])
            .filter(
              (place) =>
                place &&
                place.countryCode === selectedCountry &&
                cityTypes.includes(place.resultType) &&
                typeof place.name === 'string' &&
                place.name.toLowerCase().includes(query.toLowerCase()),
            )
            .map((place) => ({ id: place.externalId ?? place.name, name: place.name }))
            .filter((place) => {
              const key = place.name.toLowerCase();
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });
          setRealCityOptions(cities);
          setRealCityLookupState('success');
        })
        .catch(() => {
          if (!active) return;
          setRealCityOptions([]);
          setRealCityLookupState('error');
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [destinationMode, selectedCountry, selectedCity, selectedRealCity, citySearch]);

  async function previewScopedDestinations() {
    const requestId = drafts[0]?.id;
    if (!requestId || !/^[A-Z]{2}$/.test(selectedCountry)) return;
    if (destinationMode === 'CITY' && !selectedCity.trim()) return;
    setScopedLookup({ status: 'loading', destinations: [] });
    try {
      const response = await apiClient.getPlannerScopedDestinationCandidates(requestId, {
        countryCode: selectedCountry,
        ...(destinationMode === 'CITY' ? { cityId: selectedCity.trim() } : {}),
      });
      setScopedLookup({
        status: 'success',
        destinations: Array.isArray(response?.destinations) ? response.destinations : [],
      });
    } catch (error) {
      setScopedLookup({
        status: error instanceof ApiClientError && error.status === 401 ? 'auth' : 'error',
        destinations: [],
      });
    }
  }

  const selectedLodging = useMemo(() => new Set(lodgingTypes), [lodgingTypes]);

  function toggleLodging(type) {
    setLodgingStrategy('CUSTOM');
    setLodgingTypes((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type],
    );
  }

  function chooseLodgingStrategy(event) {
    const strategy = event.target.value;
    const types = LODGING_STRATEGIES[strategy];
    if (!types) return;
    setLodgingStrategy(strategy);
    setLodgingTypes([...types]);
  }

  async function submit(event) {
    event.preventDefault();
    if (destinationMode === 'COUNTRY') {
      setSubmitState({
        type: 'error',
        message:
          'Country-only planning is not yet supported. Choose a specific city or Destination is open.',
      });
      return;
    }
    const chosenCity = cityOptions.find((city) => city.id === selectedCity);
    if (destinationMode === 'CITY' && (!selectedCountry || (!chosenCity && !selectedRealCity))) {
      setSubmitState({
        type: 'error',
        message:
          'Select a country and then click a city suggestion before saving your holiday brief.',
      });
      return;
    }
    const form = new FormData(event.currentTarget);
    if (!prepareParty(form)) return;
    const maxNightlyAmount = String(form.get('maxNightlyAmount') ?? '').trim();
    const maxTotalStayAmount = String(form.get('maxTotalStayAmount') ?? '').trim();

    /**
     * @type {Record<string, unknown> & {
     *   fixedDeparture?: string,
     *   fixedReturn?: string,
     *   earliestDeparture?: string,
     *   latestReturn?: string
     * }}
     */
    const raw = {
      ...(destinationMode === 'CITY' && chosenCity
        ? { targetDestinationId: chosenCity.destinationId }
        : {}),
      ...(destinationMode === 'CITY' && selectedRealCity && !chosenCity
        ? { destinationCityName: selectedRealCity, destinationCountryCode: selectedCountry }
        : {}),
      originLabel: String(form.get('originLabel') ?? '').trim(),
      flexibleDates: dateMode === 'flexible',
      minNights: Number(form.get('minNights')),
      maxNights: Number(form.get('maxNights')),
      budgetAmount: Number(form.get('budgetAmount')),
      budgetCurrencyCode: currency,
      adults: Number(form.get('adults')),
      childrenAges: parseChildrenAges(form.get('childrenAges')),
      interests: splitList(form.get('interests')),
      comfortLevel: String(form.get('comfortLevel') ?? 'VALUE'),
      safetyReservePercent: Number(form.get('safetyReservePercent')),
      accommodation: lodgingTypes.length
        ? {
            types: lodgingTypes,
            unitType,
            ...(maxNightlyAmount ? { maxNightlyAmount: Number(maxNightlyAmount) } : {}),
            ...(maxTotalStayAmount ? { maxTotalStayAmount: Number(maxTotalStayAmount) } : {}),
            familyFriendly,
          }
        : undefined,
    };

    if (dateMode === 'fixed') {
      raw.fixedDeparture = String(form.get('fixedDeparture') ?? '');
      raw.fixedReturn = String(form.get('fixedReturn') ?? '');
    } else {
      const earliestDeparture = String(form.get('earliestDeparture') ?? '');
      const latestReturn = String(form.get('latestReturn') ?? '');
      if (earliestDeparture) raw.earliestDeparture = earliestDeparture;
      if (latestReturn) raw.latestReturn = latestReturn;
    }

    const parsed = createBudgetPlanRequestSchema.safeParse(raw);
    if (!parsed.success) {
      const fieldNames = {
        originLabel: 'Departure location',
        budgetAmount: 'Budget',
        adults: 'Adults',
        minNights: 'Minimum nights',
        maxNights: 'Maximum nights',
        fixedDeparture: 'Departure date',
        fixedReturn: 'Return date',
        earliestDeparture: 'Earliest departure',
        latestReturn: 'Latest return',
        safetyReservePercent: 'Safety reserve',
        childrenAges: 'Children ages',
        interests: 'Interests',
        accommodation: 'Accommodation preferences',
      };
      const issues = parsed.error.issues.slice(0, 3).map((issue) => {
        const field = String(issue.path[0] ?? 'Planning details');
        return fieldNames[field] ?? field;
      });
      const fields = [...new Set(issues)].join(', ');
      setSubmitState({
        type: 'error',
        message: fields ? `${copy.invalid} Check: ${fields}.` : copy.invalid,
      });
      return;
    }

    const attempt = submissionAttemptRef.current;
    if (attempt.inFlight) return;

    const fingerprint = JSON.stringify(parsed.data);
    if (attempt.fingerprint !== fingerprint || !attempt.idempotencyKey) {
      attempt.fingerprint = fingerprint;
      attempt.idempotencyKey = createPlannerIdempotencyKey();
    }
    attempt.inFlight = true;

    setSubmitting(true);
    setSubmitState({ type: 'idle', message: '' });

    try {
      const response = await apiClient.createBudgetPlanRequest(parsed.data, attempt.idempotencyKey);
      const saved = response?.planRequest;
      if (!saved?.id) throw new Error('Missing saved planning request.');
      setDrafts((current) =>
        [saved, ...current.filter((item) => item.id !== saved.id)].slice(0, 20),
      );
      setDraftState('success');
      setSubmitState({ type: 'success', message: copy.saved });
      attempt.fingerprint = '';
      attempt.idempotencyKey = '';
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        setDraftState('auth');
        setSubmitState({ type: 'auth', message: copy.signIn });
      } else {
        setSubmitState({ type: 'error', message: copy.saveFailed });
      }
    } finally {
      attempt.inFlight = false;
      setSubmitting(false);
    }
  }

  return (
    <section className={styles.page}>
      <div className={`shell ${styles.shell}`}>
        <header className={styles.hero}>
          <div>
            <span className="eyebrow">{copy.eyebrow}</span>
            <h1>{copy.title}</h1>
            <p>{copy.intro}</p>
          </div>
          <div className={styles.heroBadge}>
            <LockKeyhole size={18} aria-hidden="true" />
            <span>{copy.openDestination}</span>
          </div>
        </header>

        <div className={styles.layout}>
          <form
            onChange={() => {
              setIdeas(undefined);
              setPartyError('');
            }}
            className={styles.formCard}
            onSubmit={submit}
            noValidate
            aria-busy={submitting}
          >
            <div className={styles.sectionHeading}>
              <FileText size={20} aria-hidden="true" />
              <div>
                <h2>{copy.openDestination}</h2>
                <p>{copy.openDestinationHint}</p>
              </div>
            </div>

            <fieldset className={styles.fieldset}>
              <legend>Choose how to plan your destination</legend>
              <div className={styles.destinationModes}>
                {[
                  { value: 'OPEN', label: copy.openDestination },
                  { value: 'COUNTRY', label: 'Specific country' },
                  { value: 'CITY', label: 'Specific city' },
                ].map((mode) => (
                  <label key={mode.value} className={styles.destinationOption}>
                    <input
                      type="radio"
                      name="destinationMode"
                      value={mode.value}
                      checked={destinationMode === mode.value}
                      onChange={() => setDestinationMode(mode.value)}
                    />
                    <span>{mode.label}</span>
                  </label>
                ))}
              </div>
              {destinationMode !== 'OPEN' ? (
                <div className={styles.destinationDetails}>
                  <div className={styles.fieldFull}>
                    <label htmlFor="planner-country-search">Destination country</label>
                    <input
                      id="planner-country-search"
                      type="text"
                      autoComplete="off"
                      value={countrySearch}
                      onChange={(event) => {
                        setCountrySearch(event.target.value);
                        setSelectedCountry('');
                        setSelectedCity('');
                        setSelectedRealCity('');
                        setCitySearch('');
                      }}
                      placeholder="Type at least two letters, e.g. Ita"
                      aria-describedby="planner-scope-hint"
                      aria-controls="planner-country-options"
                    />
                    {countrySearch.trim().length >= 2 && !selectedCountry ? (
                      <ul
                        id="planner-country-options"
                        className={styles.suggestionList}
                        aria-label="Country suggestions"
                      >
                        {countrySuggestions.map((country) => (
                          <li key={country.code}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCountry(country.code);
                                setIdeas(undefined);
                                setCountrySearch(country.name);
                                setSelectedCity('');
                                setSelectedRealCity('');
                                setCitySearch('');
                              }}
                            >
                              {country.name}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  {destinationMode === 'CITY' ? (
                    <div className={styles.fieldFull}>
                      <label htmlFor="planner-city-search">Destination city</label>
                      <input
                        id="planner-city-search"
                        type="text"
                        autoComplete="off"
                        value={citySearch}
                        onChange={(event) => {
                          setCitySearch(event.target.value);
                          setSelectedCity('');
                          setSelectedRealCity('');
                          setRealCityOptions([]);
                          setRealCityLookupState('idle');
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'ArrowDown') {
                            const first = document.querySelector('#planner-city-options button');
                            if (first instanceof HTMLElement) {
                              event.preventDefault();
                              first.focus();
                            }
                          }
                        }}
                        placeholder="Type at least two letters, e.g. Rom"
                        disabled={!selectedCountry}
                      />
                      {cityLookupState === 'loading' ? (
                        <p role="status">Loading available cities…</p>
                      ) : null}
                      {cityLookupState === 'error' ? (
                        <p role="alert">City suggestions could not be loaded.</p>
                      ) : null}
                      {cityLookupState === 'success' &&
                      citySearch.trim().length >= 2 &&
                      !selectedCity &&
                      citySuggestions.length > 0 ? (
                        <ul
                          id="planner-city-options"
                          className={styles.suggestionList}
                          aria-label="City suggestions"
                        >
                          {citySuggestions.map((city) => (
                            <li key={city.id}>
                              <button
                                type="button"
                                onKeyDown={(event) => {
                                  if (event.key === 'Escape') {
                                    event.preventDefault();
                                    document.getElementById('planner-city-search')?.focus();
                                  }
                                }}
                                onClick={() => {
                                  setSelectedCity(city.id);
                                  setIdeas(undefined);
                                  setSelectedRealCity('');
                                  setCitySearch(city.name);
                                }}
                              >
                                {city.name}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {cityLookupState === 'success' &&
                      citySearch.trim().length >= 2 &&
                      !selectedCity &&
                      citySuggestions.length === 0 ? (
                        <p role="status">
                          No matching published destinations. Checking real cities…
                        </p>
                      ) : null}
                      {showRealCities ? (
                        <div>
                          <p>
                            Real cities found for saving a planning brief (not published or
                            bookable):
                          </p>
                          <ul aria-label="Real city search results">
                            {unpublishedCities.map((city) => (
                              <li key={city.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCity('');
                                    setSelectedRealCity(city.name);
                                    setIdeas(undefined);
                                    setCitySearch(city.name);
                                  }}
                                >
                                  {city.name}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {realCityLookupState === 'error' && citySearch.trim().length >= 2 ? (
                        <p role="status">
                          Live city search is unavailable. Published destinations remain selectable.
                        </p>
                      ) : null}
                      {realCityLookupState === 'success' &&
                      citySuggestions.length === 0 &&
                      realCityOptions.length === 0 &&
                      citySearch.trim().length >= 2 ? (
                        <p role="status">No matching real cities were returned for this country.</p>
                      ) : null}
                      {!selectedCountry ? (
                        <p>Select a country to browse published destination cities.</p>
                      ) : null}
                    </div>
                  ) : null}
                  <p id="planner-scope-hint" className={styles.privacy}>
                    {destinationMode === 'CITY'
                      ? 'A selected geographic city can be saved as a planning brief. This does not mean the destination is published or bookable, and no live prices or availability are provided.'
                      : countryCityPreviewNotice}
                  </p>
                  {destinationMode === 'COUNTRY' ? (
                    <p className={styles.privacy}>{scopedReadOnlyNotice}</p>
                  ) : null}
                  {draftState === 'success' && drafts.length > 0 ? (
                    <button
                      className="button button--secondary button--compact"
                      type="button"
                      disabled={
                        scopedLookup.status === 'loading' ||
                        !/^[A-Z]{2}$/.test(selectedCountry) ||
                        (destinationMode === 'CITY' && !selectedCity.trim())
                      }
                      onClick={() => void previewScopedDestinations()}
                    >
                      Preview matching destinations
                    </button>
                  ) : (
                    <p className={styles.privacy}>
                      Sign in and save an open-destination planning brief to preview destinations.
                    </p>
                  )}
                  {scopedLookup.status === 'loading' ? (
                    <p role="status">Looking up destinations…</p>
                  ) : null}
                  {scopedLookup.status === 'error' ? (
                    <p role="alert">Destinations could not be loaded. Try again.</p>
                  ) : null}
                  {scopedLookup.status === 'auth' ? (
                    <p role="alert">Please sign in again to view private planning results.</p>
                  ) : null}
                  {scopedLookup.status === 'success' ? (
                    <div role="status">
                      <p>
                        {scopedLookup.destinations.length} published destinations found. Prices and
                        availability have not been evaluated.
                      </p>
                      <ul>
                        {scopedLookup.destinations.map((destination) => (
                          <li key={destination.id}>{destination.name}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </fieldset>

            <label className={styles.fieldFull}>
              <span>{copy.origin}</span>
              <input
                name="originLabel"
                type="text"
                minLength={2}
                maxLength={160}
                placeholder={copy.originPlaceholder}
                autoComplete="off"
                value={originSearch}
                onChange={(event) => {
                  setOriginSearch(event.target.value);
                  setOriginSelected(false);
                  setOriginLookupState('idle');
                  setOriginSuggestions([]);
                }}
                required
              />
              {originLookupState === 'success' && originSuggestions.length > 0 ? (
                <ul className={styles.suggestionList} aria-label="Origin suggestions">
                  {originSuggestions.map((name) => (
                    <li key={name}>
                      <button
                        type="button"
                        onClick={() => {
                          setOriginSearch(name);
                          setOriginSelected(true);
                          setOriginSuggestions([]);
                          setOriginLookupState('idle');
                        }}
                      >
                        {name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {originLookupState === 'error' ? (
                <span className={styles.hint}>
                  Origin suggestions are unavailable. You can still type your departure city.
                </span>
              ) : null}
            </label>

            <fieldset className={styles.fieldset}>
              <legend>{copy.dates}</legend>
              <div className={styles.segmented}>
                <label>
                  <input
                    type="radio"
                    name="dateMode"
                    value="fixed"
                    checked={dateMode === 'fixed'}
                    onChange={() => setDateMode('fixed')}
                  />
                  <span>{copy.fixed}</span>
                </label>
                <label>
                  <input
                    type="radio"
                    name="dateMode"
                    value="flexible"
                    checked={dateMode === 'flexible'}
                    onChange={() => setDateMode('flexible')}
                  />
                  <span>{copy.flexible}</span>
                </label>
              </div>

              <div className={styles.gridTwo}>
                {dateMode === 'fixed' ? (
                  <>
                    <label>
                      <span>{copy.departure}</span>
                      <input name="fixedDeparture" type="date" required />
                    </label>
                    <label>
                      <span>{copy.returnDate}</span>
                      <input name="fixedReturn" type="date" required />
                    </label>
                  </>
                ) : (
                  <>
                    <label>
                      <span>{copy.earliest}</span>
                      <input name="earliestDeparture" type="date" />
                    </label>
                    <label>
                      <span>{copy.latest}</span>
                      <input name="latestReturn" type="date" />
                    </label>
                  </>
                )}
                <label>
                  <span>{copy.minNights}</span>
                  <input
                    name="minNights"
                    type="number"
                    min="1"
                    max="90"
                    defaultValue="2"
                    required
                  />
                </label>
                <label>
                  <span>{copy.maxNights}</span>
                  <input
                    name="maxNights"
                    type="number"
                    min="1"
                    max="90"
                    defaultValue="14"
                    required
                  />
                </label>
              </div>
            </fieldset>

            <fieldset className={styles.fieldset}>
              <legend>{copy.budget}</legend>
              <div className={styles.gridThree}>
                <label>
                  <span>{copy.amount}</span>
                  <input
                    name="budgetAmount"
                    type="number"
                    min="1"
                    step="0.01"
                    defaultValue={initialBudget}
                    required
                  />
                </label>
                <label>
                  <span>{copy.currency}</span>
                  <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
                    {CURRENCY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{copy.reserve}</span>
                  <input
                    name="safetyReservePercent"
                    type="number"
                    min="0"
                    max="30"
                    step="0.5"
                    defaultValue="7.5"
                    required
                  />
                </label>
              </div>
            </fieldset>

            <fieldset className={styles.fieldset}>
              <legend>{copy.travellers}</legend>
              <div className={styles.gridTwo}>
                <label>
                  <span>{copy.adults}</span>
                  <input
                    name="adults"
                    type="number"
                    min="1"
                    max="20"
                    defaultValue={initialAdults}
                    required
                  />
                </label>
                {initialChildren > 0 ? (
                  <>
                    <label>
                      <span>{locale === 'sv' ? 'Antal barn' : 'Number of children'}</span>
                      <select
                        value={childCount}
                        onChange={(event) => setChildCount(Number(event.target.value))}
                      >
                        {Array.from({ length: 13 }, (_, n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>
                    {Array.from({ length: childCount }, (_, i) => (
                      <label key={i}>
                        <span>
                          {locale === 'sv' ? `Ålder för barn ${i + 1}` : `Age of child ${i + 1}`}
                        </span>
                        <select name="childAge" defaultValue="" required>
                          <option value="">{locale === 'sv' ? 'Välj ålder' : 'Select age'}</option>
                          {Array.from({ length: 18 }, (_, age) => (
                            <option key={age} value={age}>
                              {age}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </>
                ) : (
                  <label>
                    <span>{copy.children}</span>
                    <input
                      name="childrenAges"
                      type="text"
                      inputMode="numeric"
                      placeholder={copy.childrenHint}
                    />
                  </label>
                )}
              </div>
            </fieldset>

            <div className={styles.gridTwo}>
              <label>
                <span>{copy.interests}</span>
                <input name="interests" type="text" placeholder={copy.interestsHint} />
              </label>
              <label>
                <span>{copy.comfort}</span>
                <select name="comfortLevel" defaultValue="VALUE">
                  {Object.entries(copy.comfortLevels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className={styles.fieldset}>
              <legend>{copy.lodging}</legend>
              <p className={styles.hint}>{copy.lodgingHint}</p>

              <label className={styles.fieldFull}>
                <span>{accommodationCopy.strategyLabel}</span>
                <select value={lodgingStrategy} onChange={chooseLodgingStrategy}>
                  {Object.entries(accommodationCopy.strategies).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <p className={styles.hint}>{accommodationCopy.strategyHint}</p>

              <div className={styles.gridThree}>
                <label>
                  <span>{accommodationCopy.unitType}</span>
                  <select value={unitType} onChange={(event) => setUnitType(event.target.value)}>
                    {Object.values(STAY_UNIT_TYPES).map((value) => (
                      <option key={value} value={value}>
                        {accommodationCopy.unitTypes[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{accommodationCopy.maxNightly}</span>
                  <input name="maxNightlyAmount" type="number" min="0.01" step="0.01" />
                </label>
                <label>
                  <span>{accommodationCopy.maxTotal}</span>
                  <input name="maxTotalStayAmount" type="number" min="0.01" step="0.01" />
                </label>
              </div>
              <p className={styles.hint}>{accommodationCopy.priceLimitHint}</p>

              <div className={styles.checkGrid}>
                {LODGING_TYPES.map((type) => (
                  <label className={styles.checkOption} key={type}>
                    <input
                      type="checkbox"
                      checked={selectedLodging.has(type)}
                      onChange={() => toggleLodging(type)}
                    />
                    <span>{copy.lodgingTypes[type] ?? type.replaceAll('_', ' ')}</span>
                  </label>
                ))}
              </div>
              <label className={styles.familyOption}>
                <input
                  type="checkbox"
                  checked={familyFriendly}
                  onChange={(event) => setFamilyFriendly(event.target.checked)}
                />
                <span>{copy.familyFriendly}</span>
              </label>
              <p className={styles.privacy}>
                <LockKeyhole size={15} aria-hidden="true" />
                <span>{accommodationCopy.providerTruth}</span>
              </p>
            </fieldset>

            {(destinationMode === 'OPEN' ||
              (selectedCountry &&
                (destinationMode === 'COUNTRY' || selectedCity || selectedRealCity))) && (
              <div>
                <button
                  className="button button--secondary"
                  type="button"
                  onClick={(event) => {
                    const form = event.currentTarget.form;
                    if (form) {
                      const data = new FormData(form);
                      if (!prepareParty(data)) return;
                      if (familyFriendly) data.set('familyIdeas', 'yes');
                      if (destinationMode !== 'OPEN') data.set('ideaCountry', selectedCountry);
                      if (destinationMode === 'CITY') data.set('ideaCity', citySearch);
                      setIdeas(readIdeas(data));
                    }
                  }}
                >
                  {locale === 'sv' ? 'Visa reseidéer' : 'Show trip ideas'}
                </button>
                <TripIdeas ideas={ideas} locale={locale} currency={currency} />
              </div>
            )}
            {partyError && (
              <p role="alert" className={styles.error}>
                {partyError}
              </p>
            )}
            {submitState.message ? (
              <div
                className={submitState.type === 'success' ? styles.success : styles.error}
                role={submitState.type === 'success' ? 'status' : 'alert'}
              >
                <span>{submitState.message}</span>
                {submitState.type === 'auth' ? <Link href="/login">{copy.signInLink}</Link> : null}
              </div>
            ) : null}

            <button className="button button--dark" type="submit" disabled={submitting}>
              {submitting ? (
                <LoaderCircle className={styles.spin} size={18} aria-hidden="true" />
              ) : (
                <Save size={18} aria-hidden="true" />
              )}
              {submitting ? copy.saving : copy.save}
            </button>

            <p className={styles.privacy}>
              <LockKeyhole size={15} aria-hidden="true" />
              <span>{copy.privacy}</span>
            </p>
          </form>

          <aside className={styles.draftsCard} aria-labelledby="planner-drafts-title">
            <div className={styles.sectionHeading}>
              <CalendarDays size={20} aria-hidden="true" />
              <h2 id="planner-drafts-title">{copy.recent}</h2>
            </div>

            {draftState === 'loading' ? (
              <div className={styles.state} role="status">
                <LoaderCircle className={styles.spin} size={24} aria-hidden="true" />
                <span>{copy.loading}</span>
              </div>
            ) : null}

            {draftState === 'auth' ? (
              <div className={styles.state}>
                <LockKeyhole size={24} aria-hidden="true" />
                <p>{copy.signIn}</p>
                <Link className="button button--secondary button--compact" href="/login">
                  {copy.signInLink}
                </Link>
              </div>
            ) : null}

            {draftState === 'error' ? (
              <div className={styles.state} role="alert">
                <RefreshCw size={24} aria-hidden="true" />
                <p>{copy.unavailable}</p>
                <button
                  className="button button--secondary button--compact"
                  type="button"
                  onClick={() => void loadDrafts()}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  {copy.retry}
                </button>
              </div>
            ) : null}

            {draftState === 'success' && drafts.length === 0 ? (
              <div className={styles.state} role="status">
                <CircleDollarSign size={24} aria-hidden="true" />
                <p>{copy.empty}</p>
              </div>
            ) : null}

            {draftState === 'success' && drafts.length > 0 ? (
              <ul className={styles.draftList}>
                {drafts.map((request) => {
                  const travellerCount =
                    Number(request?.travellers?.adults ?? 0) +
                    (Array.isArray(request?.travellers?.childrenAges)
                      ? request.travellers.childrenAges.length
                      : 0);
                  return (
                    <li className={styles.draft} key={request.id}>
                      <div className={styles.draftTop}>
                        <strong>
                          {request.geographicDestination?.cityName
                            ? `${request.geographicDestination.cityName}, ${request.geographicDestination.countryCode}`
                            : (request.targetDestination?.name ?? copy.openDestination)}
                        </strong>
                        <span>{request.status}</span>
                      </div>
                      <p className={styles.privacy}>
                        Leaving from {request.origin?.label ?? 'an unspecified departure point'}.
                        {request.geographicDestination
                          ? ' This is a saved geographic destination, not a bookable offer.'
                          : ' This brief does not confirm prices or bookings.'}
                      </p>
                      <div className={styles.draftMeta}>
                        <span>
                          <CircleDollarSign size={15} />
                          {request.budget?.amount} {request.budget?.currencyCode}
                        </span>
                        <span>
                          <Users size={15} />
                          {travellerCount}
                        </span>
                        <span>
                          <CalendarDays size={15} />
                          {formatDateRange(request, copy)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </aside>
        </div>
      </div>
    </section>
  );
}
