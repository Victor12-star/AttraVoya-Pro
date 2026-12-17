'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, ImageOff } from 'lucide-react';
import { normalizeLocale } from '@attravoya/localization';
import { PLACE_CATEGORY_GROUPS as GROUPS } from '@attravoya/constants';

import { buildDestinationChildHref } from './destination-route.js';
import styles from './attractions-page.module.css';

// Fixed Pexels stock covers illustrate categories, never specific venues.
// Keep the original photo IDs in source so each asset can be audited.
export const EXPERIENCE_CATEGORIES = [
  { id: 'museums', child: 'museums', photo: 16466048 },
  { id: 'beaches', child: 'beaches', photo: 4784228 },
  { id: 'nature', group: GROUPS.NATURE, photo: 30186658 },
  { id: 'sightseeing', group: GROUPS.SIGHTSEEING, photo: 37405426 },
  { id: 'family', child: 'family', photo: 30478360 },
  { id: 'bars', group: GROUPS.BARS, photo: 14471525 },
  { id: 'zoosAquariums', group: GROUPS.ZOOS_AQUARIUMS, photo: 4653534 },
  { id: 'outdoor', group: GROUPS.OUTDOOR, photo: 16564695 },
];

// Localized category labels follow the same order as the fixed descriptors.
// The outdoor category describes the supported picnic locations, not bookable activities.
const LABELS = {
  en: [
    'Museums',
    'Beaches',
    'Nature & Parks',
    'Sightseeing',
    'Family activities',
    'Bars',
    'Zoos & Aquariums',
    'Outdoor picnics',
    'All attractions',
    'Explore by category',
    'Illustrative photo',
  ],
  sv: [
    'Museer',
    'Stränder',
    'Natur och parker',
    'Sevärdheter',
    'Familjeaktiviteter',
    'Barer',
    'Djurparker och akvarier',
    'Picknick utomhus',
    'Alla sevärdheter',
    'Utforska efter kategori',
    'Exempelbild',
  ],
  es: [
    'Museos',
    'Playas',
    'Naturaleza y parques',
    'Lugares de interés',
    'Actividades familiares',
    'Bares',
    'Zoológicos y acuarios',
    'Pícnics al aire libre',
    'Todas las atracciones',
    'Explorar por categoría',
    'Foto ilustrativa',
  ],
  fr: [
    'Musées',
    'Plages',
    'Nature et parcs',
    'Sites touristiques',
    'Activités en famille',
    'Bars',
    'Zoos et aquariums',
    'Pique-niques en plein air',
    'Toutes les attractions',
    'Explorer par catégorie',
    'Photo d’illustration',
  ],
  de: [
    'Museen',
    'Strände',
    'Natur und Parks',
    'Sehenswürdigkeiten',
    'Familienaktivitäten',
    'Bars',
    'Zoos und Aquarien',
    'Picknicks im Freien',
    'Alle Sehenswürdigkeiten',
    'Nach Kategorie entdecken',
    'Beispielbild',
  ],
  it: [
    'Musei',
    'Spiagge',
    'Natura e parchi',
    'Luoghi da visitare',
    'Attività per famiglie',
    'Bar',
    'Zoo e acquari',
    'Picnic all’aperto',
    'Tutte le attrazioni',
    'Esplora per categoria',
    'Foto illustrativa',
  ],
  pt: [
    'Museus',
    'Praias',
    'Natureza e parques',
    'Pontos turísticos',
    'Atividades em família',
    'Bares',
    'Zoológicos e aquários',
    'Piqueniques ao ar livre',
    'Todas as atrações',
    'Explorar por categoria',
    'Foto ilustrativa',
  ],
  pl: [
    'Muzea',
    'Plaże',
    'Przyroda i parki',
    'Zwiedzanie',
    'Atrakcje rodzinne',
    'Bary',
    'Zoo i akwaria',
    'Pikniki na świeżym powietrzu',
    'Wszystkie atrakcje',
    'Odkrywaj według kategorii',
    'Zdjęcie poglądowe',
  ],
  nl: [
    'Musea',
    'Stranden',
    'Natuur en parken',
    'Bezienswaardigheden',
    'Gezinsactiviteiten',
    'Bars',
    'Dierentuinen en aquaria',
    'Picknicks buiten',
    'Alle attracties',
    'Ontdek per categorie',
    'Voorbeeldfoto',
  ],
  no: [
    'Museer',
    'Strender',
    'Natur og parker',
    'Severdigheter',
    'Familieaktiviteter',
    'Barer',
    'Dyreparker og akvarier',
    'Piknik utendørs',
    'Alle attraksjoner',
    'Utforsk etter kategori',
    'Illustrasjonsfoto',
  ],
  da: [
    'Museer',
    'Strande',
    'Natur og parker',
    'Seværdigheder',
    'Familieaktiviteter',
    'Barer',
    'Zoo og akvarier',
    'Udendørs picnic',
    'Alle attraktioner',
    'Udforsk efter kategori',
    'Illustrationsfoto',
  ],
  fi: [
    'Museot',
    'Rannat',
    'Luonto ja puistot',
    'Nähtävyydet',
    'Perheaktiviteetit',
    'Baarit',
    'Eläintarhat ja akvaariot',
    'Piknik ulkona',
    'Kaikki nähtävyydet',
    'Tutustu kategorioittain',
    'Kuvituskuva',
  ],
  tr: [
    'Müzeler',
    'Plajlar',
    'Doğa ve parklar',
    'Gezilecek yerler',
    'Aile etkinlikleri',
    'Barlar',
    'Hayvanat bahçeleri ve akvaryumlar',
    'Açık hava piknikleri',
    'Tüm turistik yerler',
    'Kategoriye göre keşfet',
    'Temsili fotoğraf',
  ],
  ar: [
    'المتاحف',
    'الشواطئ',
    'الطبيعة والحدائق',
    'المعالم السياحية',
    'أنشطة عائلية',
    'الحانات',
    'حدائق الحيوان والأحياء المائية',
    'النزهات في الهواء الطلق',
    'جميع المعالم',
    'استكشف حسب الفئة',
    'صورة توضيحية',
  ],
  zh: [
    '博物馆',
    '海滩',
    '自然与公园',
    '观光景点',
    '家庭活动',
    '酒吧',
    '动物园与水族馆',
    '户外野餐',
    '所有景点',
    '按类别探索',
    '示意照片',
  ],
  ja: [
    '博物館',
    'ビーチ',
    '自然と公園',
    '観光名所',
    '家族向けアクティビティ',
    'バー',
    '動物園と水族館',
    '屋外ピクニック',
    'すべての観光名所',
    'カテゴリーから探す',
    'イメージ写真',
  ],
  ko: [
    '박물관',
    '해변',
    '자연과 공원',
    '관광 명소',
    '가족 활동',
    '바',
    '동물원과 수족관',
    '야외 피크닉',
    '모든 명소',
    '카테고리별 탐색',
    '예시 사진',
  ],
  hi: [
    'संग्रहालय',
    'समुद्र तट',
    'प्रकृति और पार्क',
    'दर्शनीय स्थल',
    'पारिवारिक गतिविधियाँ',
    'बार',
    'चिड़ियाघर और एक्वेरियम',
    'खुले में पिकनिक',
    'सभी आकर्षण',
    'श्रेणी के अनुसार खोजें',
    'उदाहरण चित्र',
  ],
};

export function experienceLabels(locale) {
  return LABELS[normalizeLocale(locale)] ?? LABELS.en;
}

// A failed cover never disables its category action or invents a venue photo.
export function ExperienceCover({ photo, locale }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={styles.experienceMedia}>
      {failed ? (
        <ImageOff size={28} aria-hidden="true" />
      ) : (
        <Image
          src={`https://images.pexels.com/photos/${photo}/pexels-photo-${photo}.jpeg?auto=compress&cs=tinysrgb&w=640`}
          width={640}
          height={360}
          alt=""
          loading="lazy"
          unoptimized
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
      {!failed ? <span>{experienceLabels(locale)[10]}</span> : null}
    </span>
  );
}

// Existing destination routes remain intact; new groups select one provider query at a time.
export function ExperienceCategoryGrid({ destination, locale, selected, onSelect }) {
  const labels = experienceLabels(locale);
  return (
    <section className={styles.experienceSection} aria-label={labels[9]}>
      <div className={styles.experienceHeading}>
        <strong>{labels[9]}</strong>
        <button
          type="button"
          className="button button--secondary"
          aria-pressed={selected === GROUPS.ATTRACTIONS}
          onClick={() => onSelect(GROUPS.ATTRACTIONS)}
        >
          {labels[8]}
        </button>
      </div>
      <div className={styles.experienceGrid}>
        {EXPERIENCE_CATEGORIES.map((category, index) => {
          const content = (
            <>
              <ExperienceCover photo={category.photo} locale={locale} />
              <span className={styles.experienceLabel}>
                <strong>{labels[index]}</strong>
                <ArrowUpRight size={18} aria-hidden="true" />
              </span>
            </>
          );
          return category.child ? (
            <Link
              key={category.id}
              className={styles.experienceCard}
              href={buildDestinationChildHref(destination, category.child)}
              aria-label={labels[index]}
              prefetch={false}
            >
              {content}
            </Link>
          ) : (
            <button
              key={category.id}
              className={styles.experienceCard}
              type="button"
              aria-label={labels[index]}
              aria-pressed={selected === category.group}
              onClick={() => onSelect(category.group)}
            >
              {content}
            </button>
          );
        })}
      </div>
    </section>
  );
}
