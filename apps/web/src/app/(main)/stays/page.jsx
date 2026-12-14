import styles from '../../../features/planner/trip-ideas.module.css';
import { FeaturePage } from '../../../components/common/feature-page.jsx';
import { StandardSearch } from '../../../features/flights/standard-search.jsx';
import { getRequestLocale } from '../../../i18n/request-locale.js';
import { loadMessages } from '../../../i18n/messages.js';

export default async function Page() {
  const locale = await getRequestLocale();
  const sv = locale === 'sv';
  const messages = await loadMessages(locale);

  return (
    <FeaturePage
      eyebrow={messages.stays.title}
      title={messages.navigation.stays}
      description={messages.home.stayNear}
      backLabel={messages.navigation.explore}
    >
      <StandardSearch messages={messages.common} kind="stay" locale={locale} />
      <section className={styles.ideas}>
        <h2>{sv ? 'Hitta din semesterstil' : 'Find your holiday style'}</h2>
        <p>
          {sv
            ? 'Inspirationsbilder. Inga specifika boenden visas.'
            : 'These photos illustrate stay ideas. They do not show specific offers.'}
        </p>
        <div className={styles.gallery}>
          {[
            [
              'https://images.pexels.com/photos/271624/pexels-photo-271624.jpeg?auto=compress&cs=tinysrgb&w=800',
              sv ? 'Ett lugnt hotellrum' : 'A quiet hotel room',
            ],
            [
              'https://images.unsplash.com/photo-1558618084-89c9d1e5690a?auto=format&fit=max&w=850&q=82',
              sv ? 'Pool bland palmer' : 'A pool among the palms',
            ],
            [
              '/images/family-beach-780.webp',
              sv ? 'Familjesemester vid stranden' : 'A family beach break',
              'center 15%',
            ],
          ].map(([image, label, backgroundPosition]) => (
            <figure key={image}>
              <span
                className={styles.photo}
                style={{ backgroundImage: `url(${image})`, backgroundPosition }}
              />
              <figcaption>{label}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </FeaturePage>
  );
}
