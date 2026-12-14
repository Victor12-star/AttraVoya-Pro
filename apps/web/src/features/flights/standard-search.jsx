'use client';

import { useState } from 'react';

import { RecentSearches } from '../home/recent-searches.jsx';
import { TravelSearchDraftForm } from './travel-search-draft-form.jsx';

export function StandardSearch({ kind, locale, messages }) {
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState({ values: {}, version: 0 });
  return (
    <>
      <TravelSearchDraftForm
        key={draft.version}
        kind={kind}
        locale={locale}
        initial={draft.values}
        onRemember={() => setRevision((value) => value + 1)}
      />
      <RecentSearches
        key={`recent-${revision}`}
        messages={messages}
        searchType={kind === 'flight' ? 'FLIGHT' : 'ACCOMMODATION'}
        onRestore={(search) =>
          setDraft((previous) => ({ values: search.criteria, version: previous.version + 1 }))
        }
      />
    </>
  );
}
