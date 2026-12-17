import Link from 'next/link';
import { BedDouble, MapPin } from 'lucide-react';

import { StayIllustrativePhoto } from './stay-illustrative-photo.jsx';
import styles from './stay-collection.module.css';

/**
 * Saved collections deliberately retain public identity rather than property
 * photographs or room prices. A labelled generic image is not property evidence.
 * @param {{ row: { name: string, city: string, country: string }, href: string, label: string, locale?: string, children?: import('react').ReactNode }} props
 */
export function StayCollectionCard({ row, href, label, locale = 'en', children = null }) {
  return (
    <li className={styles.card}>
      <StayIllustrativePhoto locale={locale} compact />
      <div className={styles.identity}>
        <span className={styles.icon} aria-hidden="true">
          <BedDouble size={22} />
        </span>
        <div>
          <strong>{row.name}</strong>
          <p>
            <MapPin size={14} aria-hidden="true" />
            {`${row.city}, ${row.country}`}
          </p>
        </div>
      </div>
      <div className={styles.actions}>
        <Link className={styles.open} href={href} prefetch={false}>
          {label}
        </Link>
        {children}
      </div>
    </li>
  );
}
