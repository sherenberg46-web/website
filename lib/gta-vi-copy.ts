import type { CatalogEdition, Product } from './types';

export const GTA_VI_STANDARD_ID = 90665;
export const GTA_VI_ULTIMATE_ID = 90666;
const GAME = 'Grand Theft Auto VI';
const BASE_DESCRIPTION = 'Grand Theft Auto VI (GTA 6, ГТА 6) — одиночная игра для PS5. Действие разворачивается в Вайс-Сити и штате Леонида, где Джейсон и Лусия оказываются втянуты в криминальный заговор.';

/**
 * Факты об игре сверены 27.12.2026 с официальными страницами:
 * PS Store Украина (языки, состав изданий, автономный режим, 18+),
 * поддержка Rockstar Games (до 212 ГБ, в коробке код без диска),
 * PlayStation.com (выход 19 ноября 2026 года, только PS5).
 * Меняете текст — сначала проверьте там же.
 */
const RELEASE_DATE = '2026-11-19';
const LANG_AUDIO = ['en'];
const LANG_SUBS = ['ru', 'en', 'pl', 'de', 'fr', 'es', 'it', 'pt', 'zh', 'ko'];

/** Состав Ultimate Edition — как в русской версии PS Store Украина. */
export const GTA_VI_ULTIMATE_EXTRAS = [
  'Vapid Dominator 1967 года и гараж',
  'Grotti Cheetah 1995 года и раскраска',
  'Водный транспорт Shitzu Squalo',
  'Две эксклюзивные автомастерские',
  'База «Зелёных курков»',
  'Одежда, причёски и татуировки',
  'Револьверы Hawk & Little и не только',
];

export function gtaViCardCopy(product: Product, editions: CatalogEdition[]) {
  if (product.id !== GTA_VI_STANDARD_ID && product.id !== GTA_VI_ULTIMATE_ID) return { product, editions };

  const description = product.id === GTA_VI_ULTIMATE_ID
    ? `${BASE_DESCRIPTION}\n\nUltimate Edition включает саму игру и эксклюзивный транспорт, оружие, одежду и мастерские.`
    : BASE_DESCRIPTION;

  // Both routes show both editions. Use the linked SKU, not the selected page or the title.
  // Apply at render time so a later PlayStation import cannot restore expired promises.
  return {
    product: {
      ...product,
      description,
      // PS Store отдаёт выход как 18.11 22:00 UTC: по Минску это уже 19 ноября.
      release_date: RELEASE_DATE,
      // Языки у этих карточек не собраны, и страница молчала про русский.
      // Когда их соберёт сервер, берём его данные.
      lang_audio: product.lang_audio?.length ? product.lang_audio : LANG_AUDIO,
      lang_subs: product.lang_subs?.length ? product.lang_subs : LANG_SUBS,
    },
    editions: editions.map((edition) => {
      if (edition.linked_product_id === GTA_VI_STANDARD_ID) return { ...edition, features: [GAME] };
      if (edition.linked_product_id === GTA_VI_ULTIMATE_ID) return { ...edition, features: [GAME, ...GTA_VI_ULTIMATE_EXTRAS] };
      return edition;
    }),
  };
}

/**
 * Заголовок и имя в описании для выдачи — только для двух карточек GTA VI.
 *
 * Игру ищут не по официальному названию: «гта 6 купить», «gta 6 купить
 * минск», «купить gta 6 на ps5» (Search Console, сен–дек 2026, около 250
 * показов). Общий шаблон давал «Купить Grand Theft Auto VI для PS5 в
 * Беларуси» — ни «GTA 6», ни «ГТА», и карточка стояла на 20–30 месте.
 *
 * Базовая карточка забирает общие запросы, Ultimate — только запросы с
 * «Ultimate», чтобы две карточки не делили одни и те же запросы.
 */
export function gtaViSeo(id: number): { title: string; descName: string } | null {
  if (id === GTA_VI_STANDARD_ID) {
    return { title: 'Купить GTA 6 на PS5 в Беларуси — цена в BYN', descName: 'GTA 6 (Grand Theft Auto VI)' };
  }
  if (id === GTA_VI_ULTIMATE_ID) {
    return { title: 'Купить GTA 6 Ultimate Edition для PS5', descName: 'GTA 6 Ultimate Edition' };
  }
  return null;
}

/**
 * Видимый заголовок карточки (H1), подпись обложки и имя в разметке товара.
 *
 * Название в базе не меняем: оно уходит в корзину, заказ и мини-приложение.
 */
export function gtaViHeading(id: number): string | null {
  if (id === GTA_VI_STANDARD_ID) return 'GTA 6 (Grand Theft Auto VI) для PS5';
  if (id === GTA_VI_ULTIMATE_ID) return 'GTA 6 Ultimate Edition (Grand Theft Auto VI) для PS5';
  return null;
}
