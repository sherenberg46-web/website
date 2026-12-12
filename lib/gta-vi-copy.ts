import type { CatalogEdition, Product } from './types';

const STANDARD_ID = 90665;
const ULTIMATE_ID = 90666;
const GAME = 'Grand Theft Auto VI';
const UPGRADE = 'Улучшение до Ultimate Edition';
const BASE_DESCRIPTION = 'Grand Theft Auto VI — одиночная игра для PS5. Действие разворачивается в Вайс-Сити и штате Леонида, где Джейсон и Лусия оказываются втянуты в криминальный заговор.';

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
