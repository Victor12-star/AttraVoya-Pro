'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Plane, WalletCards } from 'lucide-react';

import { readPreferences } from '../../lib/preferences.js';
import { BudgetQuickForm } from './budget-quick-form.jsx';
import { RecentSearches } from './recent-searches.jsx';
import { SearchExperience } from './search-experience.jsx';

export function TravelPaths({ messages, locale, defaultCurrency }) {
  const [planning, setPlanning] = useState(false);
  const [currency, setCurrency] = useState(defaultCurrency);
  const sv = locale === 'sv';
  const booking = sv
    ? 'Vanlig bokning'
    : locale === 'en'
      ? 'Standard booking'
      : `${messages.navigation.flights} & ${messages.navigation.stays}`;
  return (
    <>
      <div className="hero-copy">
        <div
          className="hero-copy__actions"
          role="group"
          aria-label={sv ? 'Välj hur du vill resa' : 'Travel options'}
        >
          <button
            type="button"
            className={planning ? 'button button--glass' : 'button button--accent'}
            aria-pressed={!planning}
            aria-controls="standard-booking"
            onClick={() => setPlanning(false)}
          >
            <Plane size={18} aria-hidden="true" />
            {booking}
          </button>
          <Link
            href="/plan-by-budget"
            prefetch={false}
            className={planning ? 'button button--accent' : 'button button--glass'}
            aria-expanded={planning}
            aria-controls="budget-planning"
            onClick={(event) => {
              if (
                event.ctrlKey ||
                event.metaKey ||
                event.altKey ||
                event.shiftKey ||
                event.button !== 0
              ) {
                return;
              }
              event.preventDefault();
              setCurrency(readPreferences().currency ?? defaultCurrency);
              setPlanning(true);
            }}
          >
            <WalletCards size={18} aria-hidden="true" />
            {messages.home.budgetCta}
          </Link>
        </div>
        <p aria-live="polite">
          {planning
            ? messages.home.budgetDescription
            : sv
              ? 'Välj flyg eller boende utan att ange en resebudget.'
              : locale === 'en'
                ? 'Choose a flight or a stay without setting a trip budget.'
                : messages.home.exploreCta}
        </p>
      </div>
      <div id="standard-booking" hidden={planning}>
        <SearchExperience locale={locale} messages={messages} />
      </div>
      <div id="budget-planning" hidden={!planning}>
        <div className="travel-search">
          <BudgetQuickForm messages={messages} currency={currency} />
          <Link className="text-link" href="/plan-by-budget">
            {messages.home.budgetTitle} <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
      <RecentSearches
        key={planning ? 'budget' : 'standard'}
        messages={messages.common}
        budget={planning}
      />
    </>
  );
}
