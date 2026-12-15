import { useEffect, useRef, useState } from 'react';
import { PLACE_CATEGORY_GROUPS } from '@attravoya/constants';
import { apiClient } from '../../lib/api-client.js';
import { normalizeVenues, textValue } from './venue-results.js';
import { PlacePhoto, usePlacePhotos, VisitLinks } from './place-visit.jsx';
import styles from './museums-page.module.css';

// Keep the search category and UI labels aligned across supported locales.
const labels = {
  en: ['Bars', 'Nightclubs', 'No nearby venues found.'],
  sv: ['Barer', 'Nattklubbar', 'Inga ställen hittades i närheten.'],
  de: ['Bars', 'Nachtclubs', 'Keine Orte in der Nähe gefunden.'],
  fr: ['Bars', 'Discothèques', 'Aucun établissement à proximité.'],
  es: ['Bares', 'Discotecas', 'No se encontraron locales cercanos.'],
  it: ['Bar', 'Discoteche', 'Nessun locale nelle vicinanze.'],
  pt: ['Bares', 'Casas noturnas', 'Nenhum local próximo encontrado.'],
  nl: ['Bars', 'Nachtclubs', 'Geen locaties in de buurt gevonden.'],
  pl: ['Bary', 'Kluby nocne', 'Nie znaleziono lokali w pobliżu.'],
  no: ['Barer', 'Nattklubber', 'Ingen steder i nærheten.'],
  da: ['Barer', 'Natklubber', 'Ingen steder i nærheden.'],
  fi: ['Baarit', 'Yökerhot', 'Ei paikkoja lähistöllä.'],
  tr: ['Barlar', 'Gece kulüpleri', 'Yakında mekan bulunamadı.'],
  ar: ['الحانات', 'النوادي الليلية', 'لم يتم العثور على أماكن قريبة.'],
  zh: ['酒吧', '夜店', '附近没有找到场所。'],
  ja: ['バー', 'ナイトクラブ', '近くにお店がありません。'],
  ko: ['바', '나이트클럽', '주변에 장소가 없습니다.'],
  hi: ['बार', 'नाइटक्लब', 'आसपास कोई स्थान नहीं मिला।'],
};
export function nightlifeLabels(locale) {
  return labels[locale] ?? labels.en;
}
export function Nightlife({ destination, locale, messages, kind, website }) {
  const [attempt, retry] = useState(0);
  const [state, setState] = useState(
    /** @type {{status:string,rows:any[]}} */ ({ status: 'loading', rows: [] }),
  );
  const heading = useRef(/** @type {HTMLHeadingElement|null} */ (null));
  const bars = kind === 'bars';
  const { latitude, longitude, countryCode, name } = destination;
  // Photos are optional enrichment; a failed photo lookup must not remove venue details.
  const photos = usePlacePhotos(state.rows, kind, locale, countryCode);
  const copy = nightlifeLabels(locale);
  const title = copy[bars ? 0 : 1];
  useEffect(() => {
    heading.current?.focus();
    // Ignore late responses after the destination or category changes, or the panel closes.
    let current = true;
    async function search() {
      try {
        const response = /** @type {any} */ (
          await apiClient.getNearbyPlaces({
            categoryGroup: bars ? PLACE_CATEGORY_GROUPS.BARS : PLACE_CATEGORY_GROUPS.NIGHTCLUBS,
            latitude,
            longitude,
            radiusMeters: 15000,
            limit: 24,
            language: locale,
          })
        );
        const places = response?.places;
        // A missing results array is a provider failure, not a successful empty search.
        if (!Array.isArray(places?.results)) {
          throw new Error('Invalid nearby places response');
        }
        const rows = normalizeVenues(
          places?.results,
          countryCode,
          textValue(places?.provider, 40)?.toLowerCase() ?? null,
        );
        if (current) setState({ status: 'ready', rows });
      } catch {
        // Keep internal provider details out of the UI; the localized retry remains available.
        if (current) setState({ status: 'error', rows: [] });
      }
    }
    void search();
    return () => {
      current = false;
    };
  }, [attempt, bars, latitude, longitude, countryCode, locale]);
  return (
    <section aria-labelledby="nightlife-title">
      <h2 className={styles.resultsTitle} id="nightlife-title" ref={heading} tabIndex={-1}>
        {title} · {name}
      </h2>
      <div aria-live="polite">
        {state.status === 'loading' ? (
          <p>{messages.common.loading}</p>
        ) : state.rows.length === 0 ? (
          <div>
            <p>{state.status === 'error' ? messages.common.unavailable : copy[2]}</p>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => {
                setState({ status: 'loading', rows: [] });
                retry((n) => n + 1);
              }}
            >
              {messages.common.retry}
            </button>
            <a
              className="button button--compact"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                [title, name, destination.state, countryCode].filter(Boolean).join(' '),
              )}`}
            >
              Google Maps ↗
            </a>
          </div>
        ) : (
          <div className={styles.grid}>
            {state.rows.map((row, index) => (
              <article key={row.key} className={styles.card}>
                <PlacePhoto
                  place={row}
                  kind={kind}
                  index={index}
                  locale={locale}
                  fallback={photos.get(row)}
                />
                <h3>{row.name}</h3>
                {row.formattedAddress && <p className={styles.address}>{row.formattedAddress}</p>}
                <VisitLinks place={row} locale={locale} photoLocation={name} />
                <div className={styles.cardFooter}>
                  <span>
                    {row.distanceMeters !== null &&
                      new Intl.NumberFormat(locale, {
                        style: 'unit',
                        unit: 'meter',
                        maximumFractionDigits: 0,
                      }).format(row.distanceMeters)}
                  </span>
                  {row.website && (
                    <a
                      className={styles.websiteLink}
                      href={row.website}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {website} ↗
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
