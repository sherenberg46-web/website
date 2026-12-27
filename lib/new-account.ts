/**
 * Услуга «создать новый аккаунт PlayStation» — галочка в корзине.
 *
 * Здесь только расчёт для показа. Плату в заказ ставит сервер
 * (backend/account_service.py), условия он же отдаёт в GET /settings.
 */
export interface NewAccountTerms {
  /** Сколько стоит создание аккаунта, BYN. */
  price: number;
  /** Покупка от этой суммы (товары до промокода и баллов) — бесплатно. */
  freeFrom: number;
}

/** Пока сервер не ответил. Числа те же, что в backend/account_service.py. */
export const DEFAULT_NEW_ACCOUNT_TERMS: NewAccountTerms = { price: 10, freeFrom: 50 };

export function newAccountTerms(settings: {
  new_account_price_byn?: number;
  new_account_free_from_byn?: number;
} | null | undefined): NewAccountTerms {
  return {
    price: settings?.new_account_price_byn ?? DEFAULT_NEW_ACCOUNT_TERMS.price,
    freeFrom: settings?.new_account_free_from_byn ?? DEFAULT_NEW_ACCOUNT_TERMS.freeFrom,
  };
}

/** Плата за аккаунт при такой сумме товаров. */
export function newAccountFee(goodsByn: number, terms: NewAccountTerms): number {
  return Math.round(goodsByn * 100) / 100 >= terms.freeFrom ? 0 : terms.price;
}

/** Сколько ещё добавить в корзину до бесплатного аккаунта (0 — уже бесплатно). */
export function leftToFreeAccount(goodsByn: number, terms: NewAccountTerms): number {
  return Math.max(Math.ceil(terms.freeFrom - Math.round(goodsByn * 100) / 100), 0);
}
