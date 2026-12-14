'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Clock3 } from 'lucide-react';

import { clearSearchPath, getRecentSearches } from '../../lib/recent-searches.js';

function getSearchHref(search) {
  if (search.type === 'BUDGET_TRIP') {
    const criteria = search.criteria ?? {};
    const params = new URLSearchParams();
    if (criteria.originLabel) params.set('origin', criteria.originLabel);
    if (criteria.totalBudget) params.set('budget', String(criteria.totalBudget));
    if (criteria.currencyCode) params.set('currency', criteria.currencyCode);
    const adults = criteria.adultCount;
    const children =
      criteria.childCount ??
      (Array.isArray(criteria.childAges) ? criteria.childAges.length : undefined);
    if (Number.isInteger(adults) && adults >= 1 && adults <= 20) {
      params.set('adults', String(adults));
    }
    if (Number.isInteger(children) && children >= 0 && children <= 12) {
      params.set('children', String(children));
    }
    return `/plan-by-budget?${params.toString()}`;
  }

  return `/search?q=${encodeURIComponent(search.criteria?.query ?? search.label)}`;
}

export function RecentSearches({
  messages,
  budget = false,
  searchType = '',
  onRestore = /** @type {Function|undefined} */ (undefined),
}) {
  const router = useRouter();
  const [searches, setSearches] = useState(
    /** @type {ReturnType<typeof getRecentSearches>} */ ([]),
  );

  useEffect(() => {
    setSearches(
      getRecentSearches().filter((search) =>
        searchType ? search.type === searchType : (search.type === 'BUDGET_TRIP') === budget,
      ),
    );
  }, [budget, searchType]);

  if (searches.length === 0) return null;

  return (
    <div className="recent-searches" aria-label={messages.recentSearches}>
      <div className="recent-searches__top">
        <span>
          <Clock3 size={15} /> {messages.recentSearches}
        </span>
        <button
          type="button"
          onClick={() => {
            clearSearchPath(budget, searchType);
            setSearches([]);
          }}
        >
          {messages.clear}
        </button>
      </div>
      <div className="recent-searches__items">
        {searches.slice(0, 4).map((search) => (
          <button
            key={search.id}
            type="button"
            onClick={() => {
              if (onRestore && (search.type === 'FLIGHT' || search.type === 'ACCOMMODATION')) {
                onRestore(search);
                return;
              }
              router.push(getSearchHref(search));
            }}
          >
            {search.label}
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
