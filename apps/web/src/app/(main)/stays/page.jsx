import { StayLanding } from '../../../features/stays/stay-landing.jsx';
import { getRequestLocale } from '../../../i18n/request-locale.js';
import { loadMessages } from '../../../i18n/messages.js';

export default async function Page() {
  const locale = await getRequestLocale();
  const messages = await loadMessages(locale);

  return <StayLanding locale={locale} messages={messages} />;
}
