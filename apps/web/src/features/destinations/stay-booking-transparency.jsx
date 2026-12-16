import { ExternalLink, ShieldCheck } from 'lucide-react';
import { normalizeLocale } from '@attravoya/localization';

import { getAccommodationPageCopy } from './accommodation-page-copy.js';
import styles from './stay-booking-transparency.module.css';

// Keep financial disclosures together so translations preserve the same limitations.
const BOOKING_COPY = {
  en: {
    title: 'Booking information',
    unavailable: 'Booking and payment are not available here.',
    seller: 'Seller and payment recipient',
    unconfirmed: 'Not confirmed',
    cancellation: 'Cancellation and refunds',
    confirmProperty: 'Confirm with the property',
    price: 'Total price and availability',
    unverified: 'Not verified',
    external: 'External website from the property directory. Not a verified booking partner.',
    insecure: 'This website uses HTTP. Do not enter payment details there.',
    noWebsite: 'No usable property website supplied.',
    advice:
      'Verify the seller and terms before paying. AttraVoya does not collect booking payments here.',
  },
  sv: {
    title: 'Bokningsinformation',
    unavailable: 'Bokning och betalning är inte tillgängliga här.',
    seller: 'Säljare och betalningsmottagare',
    unconfirmed: 'Ej bekräftat',
    cancellation: 'Avbokning och återbetalning',
    confirmProperty: 'Kontrollera med boendet',
    price: 'Totalpris och tillgänglighet',
    unverified: 'Ej verifierat',
    external: 'Extern webbplats från boendekatalogen. Detta är inte en verifierad bokningspartner.',
    insecure: 'Webbplatsen använder HTTP. Lämna inte betalningsuppgifter där.',
    noWebsite: 'Ingen användbar webbplats angiven.',
    advice:
      'Kontrollera säljaren och villkoren innan du betalar. AttraVoya tar inte emot bokningsbetalningar här.',
  },
  ar: {
    title: 'معلومات الحجز',
    unavailable: 'الحجز والدفع غير متاحين هنا.',
    seller: 'البائع والجهة المستلمة للدفع',
    unconfirmed: 'غير مؤكد',
    cancellation: 'الإلغاء واسترداد الأموال',
    confirmProperty: 'تحقق مع مكان الإقامة',
    price: 'السعر الإجمالي والتوفر',
    unverified: 'لم يتم التحقق',
    external: 'موقع خارجي من دليل أماكن الإقامة. ليس شريك حجز معتمدًا.',
    insecure: 'يستخدم هذا الموقع بروتوكول HTTP غير المشفر. لا تدخل بيانات الدفع فيه.',
    noWebsite: 'لم يتم توفير موقع إلكتروني صالح لمكان الإقامة.',
    advice: 'تحقق من البائع والشروط قبل الدفع. لا تتلقى AttraVoya مدفوعات الحجز هنا.',
  },
};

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

// Directory details do not establish a seller, a confirmed price or a payment relationship.
export function StayBookingTransparency({ website, locale = 'en' }) {
  const disclosure = BOOKING_COPY[normalizeLocale(locale)] ?? BOOKING_COPY.en;
  const copy = getAccommodationPageCopy(locale);
  // Revalidate the external link before rendering; a directory URL is not a trusted checkout.
  const external = propertyWebsite(website);

  const title = disclosure.title;

  return (
    <section className={styles.panel} aria-label={title}>
      <h3>
        <ShieldCheck size={20} aria-hidden="true" />
        {title}
      </h3>
      <p>{disclosure.unavailable}</p>
      <dl>
        <div>
          <dt>{disclosure.seller}</dt>
          <dd>{disclosure.unconfirmed}</dd>
        </div>
        <div>
          <dt>{disclosure.cancellation}</dt>
          <dd>{disclosure.confirmProperty}</dd>
        </div>
        <div>
          <dt>{disclosure.price}</dt>
          <dd>{disclosure.unverified}</dd>
        </div>
      </dl>
      {/* Show the destination hostname and warn about unencrypted HTTP before opening a link. */}
      {external ? (
        <>
          <p>{disclosure.external}</p>
          <p className={styles.domain} dir="ltr">
            {external.hostname}
          </p>
          {!external.secure ? <p>{disclosure.insecure}</p> : null}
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
        <p>{disclosure.noWebsite}</p>
      )}
      <p>{disclosure.advice}</p>
    </section>
  );
}
