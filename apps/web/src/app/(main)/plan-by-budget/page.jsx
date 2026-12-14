import { CURRENCY_CODES } from '@attravoya/localization';

import { RecentSearches } from '../../../features/home/recent-searches.jsx';
import { loadMessages } from '../../../i18n/messages.js';
import { BudgetPlannerPage } from '../../../features/planner/budget-planner-page.jsx';
import { getBudgetPlannerCopy } from '../../../features/planner/budget-planner-copy.js';
import { getRequestLocale } from '../../../i18n/request-locale.js';

function count(value, min, max, fallback) {
  if (typeof value !== 'string' || !/^\d{1,2}$/.test(value)) return fallback;
  const number = Number(value);
  return number >= min && number <= max ? number : fallback;
}

export default async function PlanByBudgetPage({ searchParams }) {
  const [params, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const messages = await loadMessages(locale);
  const copy = getBudgetPlannerCopy(locale);

  const origin = typeof params?.origin === 'string' ? params.origin.trim().slice(0, 120) : '';
  const rawBudget = typeof params?.budget === 'string' ? params.budget.trim().slice(0, 30) : '';
  const budgetNumber = Number(rawBudget);
  const initialBudget =
    Number.isFinite(budgetNumber) && budgetNumber > 0 ? String(budgetNumber) : '';
  const requestedCurrency =
    typeof params?.currency === 'string' ? params.currency.trim().slice(0, 3).toUpperCase() : '';
  const defaultCurrency = CURRENCY_CODES.includes(requestedCurrency) ? requestedCurrency : 'SEK';

  const adults = count(params?.adults, 1, 20, 1);
  const children = count(params?.children, 0, 12, 0);
  return (
    <>
      <div className="shell">
        <RecentSearches messages={messages.common} budget />
      </div>
      <BudgetPlannerPage
        key={JSON.stringify([origin, initialBudget, defaultCurrency, adults, children])}
        copy={copy}
        defaultCurrency={defaultCurrency}
        initialBudget={initialBudget}
        initialOrigin={origin}
        initialAdults={adults}
        initialChildren={children}
        locale={locale}
      />
    </>
  );
}
