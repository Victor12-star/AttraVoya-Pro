'use client';

import { useEffect, useRef, useState } from 'react';

export function FamilyPhoto() {
  const frame = useRef(/** @type {HTMLDivElement|null} */ (null));
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = frame.current;
    if (!element || visible) return;
    if (typeof IntersectionObserver === 'undefined') {
      // Older browsers use a deferred fallback; cancel it on unmount.
      const timer = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(timer);
    }

    // Native lazy loading may fetch far below the fold on mobile. Observe the
    // reserved frame instead, so this decorative image does not delay home startup.
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={frame} className="family-band__image" aria-hidden="true">
      {visible ? (
        <picture>
          <source media="(max-width: 500px)" srcSet="/images/family-beach-780.webp" />
          <img
            loading="lazy"
            decoding="async"
            alt=""
            width={1200}
            height={800}
            src="/images/family-beach-1200.webp"
          />
        </picture>
      ) : null}
    </div>
  );
}
