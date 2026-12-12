import { FeaturePage } from '../../../components/common/feature-page.jsx';
import { TravelSearchDraftForm } from '../../../features/flights/travel-search-draft-form.jsx';
import { getRequestLocale } from '../../../i18n/request-locale.js';
import { loadMessages } from '../../../i18n/messages.js';

export default async function Page() {
  const locale = await getRequestLocale();
  const messages = await loadMessages(locale);

  return (
    <FeaturePage
      eyebrow={messages.stays.title}
      title={messages.navigation.stays}
      description={messages.home.stayNear}
      backLabel={messages.navigation.explore}
    >
      <TravelSearchDraftForm kind="stay" locale={locale} />
    </FeaturePage>
  );
}
