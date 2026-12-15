import { ExternalLink, ShieldCheck } from 'lucide-react';

import { getAccommodationPageCopy } from './accommodation-page-copy.js';
import styles from './stay-booking-transparency.module.css';

/**
 * Directory website addresses are informational, not authorized booking URLs.
 * Reject credential-bearing or non-web addresses before rendering any link.
 * @param {unknown} value
 */
export function propertyWebsite(value) {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
      return null;
    }
    return { href: url.href, hostname: url.hostname, secure: url.protocol === 'https:' };
  } catch {
    return null;
  }
}

export function StayBookingTransparency({ website, locale = 'en' }) {
  const sv = locale === 'sv';
  const copy = getAccommodationPageCopy(locale);
  const external = propertyWebsite(website);

  const title = sv ? 'Bokningsinformation' : 'Booking information';

  return (
    <section className={styles.panel} aria-label={title}>
      <h3>
        <ShieldCheck size={20} aria-hidden="true" />
        {title}
      </h3>
      <p>
        {sv
          ? 'Bokning och betalning är inte tillgängliga här.'
          : 'Booking and payment are not available here.'}
      </p>
      <dl>
        <div>
          <dt>{sv ? 'Säljare och betalningsmottagare' : 'Seller and payment recipient'}</dt>
          <dd>{sv ? 'Ej bekräftat' : 'Not confirmed'}</dd>
        </div>
        <div>
          <dt>{sv ? 'Avbokning och återbetalning' : 'Cancellation and refunds'}</dt>
          <dd>{sv ? 'Kontrollera med boendet' : 'Confirm with the property'}</dd>
        </div>
        <div>
          <dt>{sv ? 'Totalpris och tillgänglighet' : 'Total price and availability'}</dt>
          <dd>{sv ? 'Ej verifierat' : 'Not verified'}</dd>
        </div>
      </dl>
      {external ? (
        <>
          <p>
            {sv
              ? 'Extern webbplats från boendekatalogen. Detta är inte en verifierad bokningspartner.'
              : 'External website from the property directory. Not a verified booking partner.'}
          </p>
          <p className={styles.domain}>{external.hostname}</p>
          {!external.secure ? (
            <p>
              {sv
                ? 'Webbplatsen använder HTTP. Lämna inte betalningsuppgifter där.'
                : 'This website uses HTTP. Do not enter payment details there.'}
            </p>
          ) : null}
          <a
            className="button button--secondary"
            href={external.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.website}
            <ExternalLink size={16} aria-hidden="true" />
          </a>
        </>
      ) : (
        <p>{sv ? 'Ingen användbar webbplats angiven.' : 'No usable property website supplied.'}</p>
      )}
      <p>
        {sv
          ? 'Kontrollera säljaren och villkoren innan du betalar. AttraVoya tar inte emot bokningsbetalningar här.'
          : 'Verify the seller and terms before paying. AttraVoya does not collect booking payments here.'}
      </p>
    </section>
  );
}
