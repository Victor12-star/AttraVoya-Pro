import { getCountryDisplayName } from '@attravoya/localization';

import { parseDirectoryType } from '../../../features/destinations/accommodation-discovery.js';
import { AccommodationPage } from '../../../features/destinations/accommodation-page.jsx';
import { parseStayPropertySelection } from '../../../features/destinations/stay-property-selection.js';
import { parseDestinationContext } from '../../../features/destinations/destination-context.js';
import { loadMessages } from '../../../i18n/messages.js';
import { getRequestLocale } from '../../../i18n/request-locale.js';

export default async function AccommodationRoutePage({ searchParams }) {
  const [resolvedSearchParams, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const messages = await loadMessages(locale);
  const destination = parseDestinationContext(resolvedSearchParams);
  const initialType = parseDirectoryType(resolvedSearchParams?.type);
  const initialProperty = parseStayPropertySelection(
    resolvedSearchParams?.propertyProvider,
    resolvedSearchParams?.propertyId,
  );

  // Different destinations must not share gallery, filter or property selection state.
  const scope = JSON.stringify([
    destination?.provider,
    destination?.externalId,
    destination?.name,
    destination?.countryCode,
    destination?.latitude,
    destination?.longitude,
    initialType,
    initialProperty,
    locale,
  ]);

  return (
    <AccommodationPage
      key={scope}
      initialType={initialType}
      initialProperty={initialProperty}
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
