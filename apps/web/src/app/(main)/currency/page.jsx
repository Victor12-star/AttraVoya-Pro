import { DestinationSearch } from '../../../features/destinations/destination-search.jsx';
import { getRequestLocale } from '../../../i18n/request-locale.js';
import { loadMessages } from '../../../i18n/messages.js';

export default async function Page() {
  const locale = await getRequestLocale();
  const messages = await loadMessages(locale);

  return (
    <DestinationSearch
      childRoute="currency"
      heading={messages.common.chooseCurrency}
      locale={locale}
      messages={messages}
    />
  );
}
