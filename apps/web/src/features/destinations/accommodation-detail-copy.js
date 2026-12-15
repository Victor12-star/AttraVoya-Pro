import { normalizeLocale } from '@attravoya/localization';

const labels = {
  en: ['View details', 'Back to results'],
  sv: ['Visa detaljer', 'Tillbaka till resultaten'],
  es: ['Ver detalles', 'Volver a los resultados'],
  fr: ['Voir les détails', 'Retour aux résultats'],
  de: ['Details ansehen', 'Zurück zu den Ergebnissen'],
  it: ['Vedi dettagli', 'Torna ai risultati'],
  pt: ['Ver detalhes', 'Voltar aos resultados'],
  pl: ['Zobacz szczegóły', 'Wróć do wyników'],
  nl: ['Details bekijken', 'Terug naar resultaten'],
  no: ['Vis detaljer', 'Tilbake til resultatene'],
  da: ['Vis detaljer', 'Tilbage til resultaterne'],
  fi: ['Näytä tiedot', 'Takaisin tuloksiin'],
  tr: ['Ayrıntıları gör', 'Sonuçlara dön'],
  ar: ['عرض التفاصيل', 'العودة إلى النتائج'],
  zh: ['查看详情', '返回结果'],
  ja: ['詳細を見る', '検索結果に戻る'],
  ko: ['상세 보기', '검색 결과로 돌아가기'],
  hi: ['विवरण देखें', 'परिणामों पर वापस जाएँ'],
};

/** @param {string} locale */
export function getAccommodationDetailCopy(locale) {
  const [view, back] = labels[normalizeLocale(locale)] ?? labels.en;
  return { view, back };
}
