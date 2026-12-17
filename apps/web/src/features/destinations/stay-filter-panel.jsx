import { useId } from 'react';
import { SlidersHorizontal } from 'lucide-react';

import styles from './stay-filter-panel.module.css';

// Keep interface labels localized without changing the filter contract.
const COPY = {
  en: {
    title: 'Refine current results',
    reset: 'Reset result filters and sorting',
  },
  sv: {
    title: 'Förfina aktuella resultat',
    reset: 'Återställ resultatfilter och sortering',
  },
  ar: {
    title: 'تصفية النتائج الحالية',
    reset: 'إعادة ضبط تصفية النتائج وترتيبها',
  },
};

/**
 * Group local refinements without introducing another search or state owner.
 * The directory continues to own filter values and comparison invalidation.
 */
export function StayFilterPanel({ locale, changed, onReset, children }) {
  // Generate a unique accessible heading association for each panel instance.
  const titleId = useId();
  const copy = COPY[locale] ?? COPY.en;
  return (
    <section className={styles.panel} aria-labelledby={titleId}>
      <div className={styles.heading}>
        <h2 id={titleId}>
          <SlidersHorizontal size={20} aria-hidden="true" />
          {copy.title}
        </h2>
        <button
          type="button"
          className="button button--secondary"
          disabled={!changed}
          onClick={onReset}
        >
          {copy.reset}
        </button>
      </div>
      {/* The caller supplies controlled inputs; this wrapper does not own search state. */}
      <div className={styles.controls}>{children}</div>
    </section>
  );
}
