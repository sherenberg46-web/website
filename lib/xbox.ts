/**
 * Xbox Game Pass Ultimate.
 *
 * Два способа выдачи:
 *  • own — на аккаунт покупателя: он даёт вход в аккаунт Microsoft, мы
 *    оформляем подписку. На аккаунте не должно быть активной подписки.
 *  • new — на новый аккаунт: заводим его сами и передаём данные. Дешевле.
 *
 * Сроки — те, что есть у поставщика: plati.market/itm/5081832 (PatrickShop).
 * Своего аккаунта на 5, 7, 9, 10 месяцев и нового на 1, 3 и 11 месяцев у него
 * нет — эти сроки не продаём (в базе бэкенда они скрыты).
 * Цены = закупка × курс НБРБ на 23.12.2026 (3,6621 BYN за 100 RUB) × 1,27
 * (наценка 27 %), округление вверх до рубля.
 *
 * Итог заказа считает сервер по своей базе, поэтому цены здесь обязаны
 * совпадать с price_byn товаров в базе (их заводит миграция _seed_gamepass в
 * backend/database.py бэкенда). productId === null — товар не заведён:
 * карточка видна, купить нельзя.
 */
export type GamePassAccount = 'own' | 'new';

export interface GamePassOffer {
  account: GamePassAccount;
  months: number;
  price: number;
  productId: number | null;
}

export const GAMEPASS_OFFERS: GamePassOffer[] = [
  { account: 'own', months: 1, price: 49, productId: 97687 },
  { account: 'own', months: 2, price: 80, productId: 97688 },
  { account: 'own', months: 3, price: 107, productId: 97689 },
  { account: 'own', months: 4, price: 154, productId: 97690 },
  { account: 'own', months: 6, price: 186, productId: 97692 },
  { account: 'own', months: 8, price: 238, productId: 97694 },
  { account: 'own', months: 11, price: 333, productId: 97697 },
  { account: 'own', months: 12, price: 358, productId: 97698 },

  { account: 'new', months: 2, price: 61, productId: 97700 },
  { account: 'new', months: 4, price: 117, productId: 97702 },
  { account: 'new', months: 5, price: 161, productId: 97703 },
  { account: 'new', months: 6, price: 167, productId: 97704 },
  { account: 'new', months: 7, price: 196, productId: 97705 },
  { account: 'new', months: 8, price: 210, productId: 97706 },
  { account: 'new', months: 9, price: 247, productId: 97707 },
  { account: 'new', months: 10, price: 256, productId: 97708 },
  { account: 'new', months: 12, price: 298, productId: 97709 },
];

export const GAMEPASS_ACCOUNTS: { id: GamePassAccount; label: string; hint: string }[] = [
  {
    id: 'own',
    label: 'На мой аккаунт',
    hint: 'Оформим подписку на ваш аккаунт Microsoft. На нём не должно быть активной подписки.',
  },
  {
    id: 'new',
    label: 'Новый аккаунт',
    hint: 'Создадим новый аккаунт Microsoft с подпиской и передадим вам данные. Обычно дешевле.',
  },
];

export const GAMEPASS_IMAGE = '/images/gamepass-ultimate.jpg';
export const GAMEPASS_IMAGE_WIDE = '/images/gamepass-ultimate-wide.jpg';

export function gamePassTitle(o: Pick<GamePassOffer, 'account' | 'months'>): string {
  const acc = o.account === 'own' ? 'на ваш аккаунт' : 'новый аккаунт';
  return `Xbox Game Pass Ultimate — ${monthsWord(o.months)} (${acc})`;
}

export function monthsWord(m: number): string {
  const d10 = m % 10;
  const d100 = m % 100;
  const w =
    d10 === 1 && d100 !== 11
      ? 'месяц'
      : d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)
        ? 'месяца'
        : 'месяцев';
  return `${m} ${w}`;
}

/** ID товаров Game Pass в корзине — по ним форма заказа узнаёт Xbox. */
export function gamePassOfferById(productId: number): GamePassOffer | undefined {
  return GAMEPASS_OFFERS.find((o) => o.productId === productId);
}
