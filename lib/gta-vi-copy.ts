import type { CatalogEdition, Product } from './types';

const STANDARD_ID = 90665;
const ULTIMATE_ID = 90666;
const GAME = 'Grand Theft Auto VI';
const UPGRADE = 'Улучшение до Ultimate Edition';
const BASE_DESCRIPTION = 'Grand Theft Auto VI (GTA 6) — одиночная игра для PS5. Действие разворачивается в Вайс-Сити и штате Леонида, где Джейсон и Лусия оказываются втянуты в криминальный заговор.';

export function gtaViCardCopy(product: Product, editions: CatalogEdition[]) {
  if (product.id !== STANDARD_ID && product.id !== ULTIMATE_ID) return { product, editions };

  const description = product.id === ULTIMATE_ID
    ? `${BASE_DESCRIPTION}\n\nUltimate Edition включает базовую игру и улучшение до Ultimate Edition с эксклюзивными внутриигровыми бонусами.`
    : BASE_DESCRIPTION;

  // Both routes show both editions. Use the linked SKU, not the selected page or the title.
  // Apply at render time so a later PlayStation import cannot restore expired promises.
  return {
    product: { ...product, description },
    editions: editions.map((edition) => {
      if (edition.linked_product_id === STANDARD_ID) return { ...edition, features: [GAME] };
      if (edition.linked_product_id === ULTIMATE_ID) return { ...edition, features: [GAME, UPGRADE] };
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
  if (id === STANDARD_ID) {
    return { title: 'Купить GTA 6 на PS5 в Беларуси — цена в BYN', descName: 'GTA 6 (Grand Theft Auto VI)' };
  }
  if (id === ULTIMATE_ID) {
    return { title: 'Купить GTA 6 Ultimate Edition для PS5', descName: 'GTA 6 Ultimate Edition' };
  }
  return null;
}
