'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BedDouble, Compass, Plane, Search } from 'lucide-react';

import { RecentSearches } from './recent-searches.jsx';
import { TravelSearchDraftForm } from '../flights/travel-search-draft-form.jsx';
import { rememberRecentSearch } from '../../lib/recent-searches.js';

const TAB_ICONS = {
  explore: Compass,
  flights: Plane,
  stays: BedDouble,
};

export function SearchExperience({ messages, locale = 'en', active = true }) {
  const router = useRouter();
  const [mode, setMode] = useState('flights');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  const [revision, setRevision] = useState(0);
  const [drafts, setDrafts] = useState(/** @type {Record<string,any>} */ ({}));
  function restore(search) {
    const tab = search.type === 'FLIGHT' ? 'flights' : 'stays';
    setDrafts((previous) => ({
      ...previous,
      [tab]: { values: search.criteria, version: (previous[tab]?.version ?? 0) + 1 },
    }));
    setMode(tab);
  }
  const tabs = [
    ['flights', messages.navigation.flights],
    ['stays', messages.navigation.stays],
    ['explore', messages.navigation.explore],
  ];

  function submit(event) {
    event.preventDefault();
    const cleanQuery = query.trim();
    if (!cleanQuery) {
      setError(messages.search.destinationQuestion);
      return;
    }

    setError('');
    rememberRecentSearch({
      type: 'DESTINATION',
      label: cleanQuery,
      criteria: { query: cleanQuery },
    });
    router.push(`/search?mode=${encodeURIComponent(mode)}&q=${encodeURIComponent(cleanQuery)}`);
  }

  return (
    <>
      {' '}
      <div className="travel-search" id="travel-search">
        <div
          className="travel-search__tabs"
          role="group"
          aria-label={locale === 'sv' ? 'Reseval' : 'Travel options'}
        >
          {tabs.map(([id, label]) => {
            const Icon = TAB_ICONS[id];
            return (
              <button
                key={id}
                className={mode === id ? 'is-active' : ''}
                type="button"
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
              >
                <Icon size={17} />
                {label}
              </button>
            );
          })}
        </div>

        {['flights', 'stays'].map((id) => (
          <div key={id} hidden={mode !== id}>
            <TravelSearchDraftForm
              key={drafts[id]?.version ?? 0}
              initial={drafts[id]?.values}
              onRemember={() => setRevision((value) => value + 1)}
              kind={id === 'flights' ? 'flight' : 'stay'}
              locale={locale}
            />
          </div>
        ))}
        <div hidden={mode !== 'explore'}>
          <form className="travel-search__form" onSubmit={submit} noValidate>
            <label className="travel-search__field">
              <span>{messages.search.destinationQuestion}</span>
              <div className="travel-search__input-wrap">
                <Search size={19} aria-hidden="true" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={messages.search.destinationPlaceholder}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'search-error' : undefined}
                />
              </div>
            </label>
            <button className="button button--accent button--search" type="submit">
              {messages.common.search}
            </button>
          </form>
          {error ? (
            <p className="field-error" id="search-error">
              {error}
            </p>
          ) : null}
        </div>
      </div>
      {active && <RecentSearches key={revision} messages={messages.common} onRestore={restore} />}
    </>
  );
}
