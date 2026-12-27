export interface GameEdition {
  id: number;
  name: string;
  price_uah: number | null;
  price_try: number | null;
  price_inr: number | null;
  price_pln: number | null;
  price_byn?: number | null;
  is_default: boolean;
  sort_order: number;
}

// Ответ /products/{id}/editions (GameEditionOut в backend) — НЕ путать
// с GameEdition (вложенные editions в Product)
export interface CatalogEdition {
  id: number;
  edition_name: string;
  price_uah: number | null;
  price_try: number | null;
  price_byn: number | null;
  price_byn_tr: number | null;
  old_price_uah: number | null;
  old_price_try: number | null;
  discount_pct: number;
  platform: string | null;
  ps_store_url: string | null;
  region: string;
  is_free: boolean;
  linked_product_id: number | null;
  /**
   * Удалось ли сверить цену издания с живым товаром в каталоге.
   *
   * false означает, что цена взята из снимка game_editions, который не
   * обновлялся с первого сканирования. У Mortal Kombat 1 там лежали 36 BYN
   * с распродажи, закончившейся два года назад: страница предлагала цену,
   * по которой ничего не продаётся. Такие издания показываем без цены и не
   * даём выбрать.
   */
  price_confirmed?: boolean;
  /** Короткое имя: «Полное издание» вместо «Mortal Kombat™ 1: Полное издание». */
  edition_label?: string | null;
  /** STANDARD / PREMIUM / DELUXE — из PS Store. */
  edition_type?: string | null;
  /** Обложка именно этого издания (media.role = EDITION_KEY_ART). */
  image_url?: string | null;
  /** Что входит в издание — готовый список от PS Store. */
  features?: string[];
}

export interface DlcItem {
  id: number;
  title: string;
  image_url: string | null;
  price_byn: number | null;
  price_byn_tr?: number | null;
  price_uah: number | null;
  price_try: number | null;
  discount_pct?: number;
  description?: string;
  product_type?: string;
  top_category?: string | null;
  /** Карточка этого дополнения в нашем каталоге. Пусто — переходить некуда:
   *  в PS Store покупателя не уводим, там та же игра стоит других денег. */
  linked_product_id?: number | null;
}

export interface Product {
  /** Actual product brand from verified catalog metadata, when available. */
  brand?: string | null;
  id: number;
  category_id: number;
  title: string;
  description: string;
  image_url: string;
  price_uah: number | null;
  price_try: number | null;
  price_inr: number | null;
  price_pln: number | null;
  price_byn: number | null;
  price_byn_tr: number | null;
  platform: string;
  rating: number;
  is_featured: boolean;
  discount_pct: number;
  discount_until: string | null;
  release_date: string | null;
  product_type: 'game' | 'dlc' | 'subscription' | 'topup' | 'key';
  is_preorder: boolean;
  store_price: number | null;
  cost_byn: number | null;
  task_type: string | null;
  region: string;
  genre: string | null;
  requires_ps_plus: boolean;
  /** Языки озвучки и субтитров — снимаются со страницы PS Store. */
  lang_audio?: string[];
  lang_subs?: string[];
  editions: GameEdition[];
  /**
   * id основной карточки этой же игры, если открыта версия другого региона.
   *
   * Товар лежит в базе дважды — украинская версия и турецкая, с разными
   * ценами и своими адресами, но с одинаковым содержимым. Поисковик считает
   * такие страницы дублями, а их в каталоге почти двадцать тысяч. Здесь
   * приходит id украинской версии, по нему страница ставит canonical.
   *
   * null — карточка сама основная. Приходит только с /products/{id}.
   */
  canonical_id?: number | null;
  /**
   * Есть карточка с тем же названием для другой консоли (PS4 и PS5 отдельно).
   * Тогда заголовок страницы обязан назвать консоль. Только /products/{id}.
   */
  has_platform_twin?: boolean;
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string;
  image_url: string;
  link_ua: string;
  link_tr: string;
  link_url: string;
  gradient: string;
  sort_order: number;
  collection_slug: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  sort_order: number;
}

export interface Collection {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  products?: Product[];
}

export interface SaleCollection {
  id: number;
  title: string;
  path: string;
  description: string | null;
  image_url: string | null;
  products?: Product[];
}

export interface CartItem {
  product_id: number;
  edition_id: number | null;
  edition_name: string | null;
  qty: number;
  title: string;
  image_url: string;
  price_byn: number;
  original_price_byn: number | null;
  discount_pct: number;
  product_type: Product['product_type'];
}

export interface WebOrderPayload {
  items: Array<{
    product_id: number;
    edition_id?: number | null;
    qty: number;
  }>;
  name: string;
  /** Ник в Telegram или телефон — единственный способ связаться с покупателем
   *  с сайта: в отличие от Mini App тут нет ни telegram_id, ни чата с ботом. */
  contact: string;
  comment?: string;
  region?: string;
  /** Ниже — то же, что спрашивает Mini App при оформлении. */
  account_type?: 'my_account' | 'no_account';
  ps_email?: string;
  ps_password?: string;
  /** Галочка «создать новый аккаунт PlayStation» — см. lib/new-account.ts. */
  new_account?: boolean;
  promo_code?: string;
  /** Источник визита (UTM, referrer) — см. lib/attribution.ts */
  attribution?: import('./attribution').Attribution;
  ga4?: { consent: true; client_id: string; session_id: string };
  /** Баллы лояльности к списанию — только для вошедших через Telegram. */
  points_to_spend?: number;
}

/** Промокод за брошенную корзину, выданный сервером сайту. */
export interface CartPromo {
  code: string;
  percent: number;
  expires_at: string;
  minutes: number;
}

export interface ProductFilters {
  category_id?: number;
  search?: string;
  product_type?: string;
  sort?: string;
  genre?: string;
  platform?: string;
  limit?: number;
  offset?: number;
  is_preorder?: boolean;
  task_type?: string;
  region?: string;
  section?: string;
  price_min?: number;
  price_max?: number;
  discount_min?: number;
}
