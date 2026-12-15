import { getCountryDisplayName } from '@attravoya/localization';

import { DestinationSearch } from '../../../features/destinations/destination-search.jsx';
import { NearbyDestinationPage } from '../../../features/destinations/nearby-page.jsx';
import { parseStayNearbyOrigin } from '../../../features/destinations/stay-nearby-origin.js';
import { parseDestinationContext } from '../../../features/destinations/destination-context.js';
import { loadMessages } from '../../../i18n/messages.js';
import { getRequestLocale } from '../../../i18n/request-locale.js';

export default async function NearbyRoutePage({ searchParams }) {
  const [resolvedSearchParams, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const messages = await loadMessages(locale);
  const property = parseStayNearbyOrigin(resolvedSearchParams);
  const destination =
    property.status === 'invalid' ? null : parseDestinationContext(resolvedSearchParams);

  if (!destination && !resolvedSearchParams?.name && property.status === 'absent') {
    return (
      <DestinationSearch
        locale={locale}
        messages={messages}
        childRoute="nearby"
        heading={messages.navigation.nearby}
      />
    );
  }
  return (
    <NearbyDestinationPage
      origin={property.origin}
      destination={
        destination
          ? {
              ...destination,
              countryDisplayName:
                getCountryDisplayName(destination.countryCode, locale) ?? destination.countryCode,
            }
          : null
      }
      locale={locale}
      messages={messages}
    />
  );
}
