import { DestinationSearch } from '../../../features/destinations/destination-search.jsx';
import { getRequestLocale } from '../../../i18n/request-locale.js';
import { loadMessages } from '../../../i18n/messages.js';

export default async function ExplorePage({ searchParams }) {
  const locale = await getRequestLocale();
  const messages = await loadMessages(locale);

  const params = await searchParams;
  const city =
    typeof params?.destination === 'string' ? params.destination.trim().slice(0, 120) : '';
  return <DestinationSearch key={city} initialQuery={city} locale={locale} messages={messages} />;
}
