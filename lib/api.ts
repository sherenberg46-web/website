import type {
  Product,
  Banner,
  Category,
  Collection,
  SaleCollection,
  GameEdition,
  CatalogEdition,
  DlcItem,
  ProductFilters,
  WebOrderPayload,
  CartPromo,
} from './types';
import { newAccountTerms, type NewAccountTerms } from './new-account';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  'https://tg-shop-production-1b03.up.railway.app/api/v1';

const STATIC_BASE = 'https://tg-shop-production-1b03.up.railway.app';

export function normalizeImageUrl(url: string | null | undefined): string {
  if (!url) return '/placeholder.png';
  if (url.startsWith('http')) return url;
  // Локальные картинки из public/ — карты пополнения, баннеры
  if (url.startsWith('/images/')) return url;
  return `${STATIC_BASE}${url}`;
}

/** Личный контакт менеджера (не бот) — для кнопок «Написать менеджеру» */
export function getManagerLink(text?: string): string {
  const base = process.env.NEXT_PUBLIC_TG_MANAGER || 'https://t.me/gamestore_by';
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/**
 * «Написать менеджеру» из чата на сайте — в бота, с ключом чата.
 *
 * Раньше кнопка вела в личку @gamestore_by: менеджер получал человека без
 * контекста, а сводка диалога с Максом приходила анонимной. По ключу бот
 * найдёт переписку с сайта и передаст её менеджеру вместе с Telegram клиента
 * (tg-shop: bot/handlers/start.py, deep link web-…). Ключ не того вида —
 * ведём в личку, как раньше.
 */
export function getManagerBotLink(sessionId: string): string {
  const bot = process.env.NEXT_PUBLIC_TG_BOT || 'https://t.me/GameDigitalShop_bot';
  return /^web-[a-z0-9]{6,60}$/.test(sessionId) ? `${bot}?start=${sessionId}` : getManagerLink();
}

export function getTelegramLink(productId?: number): string {
  const bot = process.env.NEXT_PUBLIC_TG_BOT || 'https://t.me/GameDigitalShop_bot';
  if (productId) return `${bot}?startapp=product_${productId}`;
  return bot;
}

/**
 * Ключ сервера сайта для API — только на сервере.
 *
 * Сервер сайта ходит в API за всех посетителей с одного адреса, а API режет
 * 600 GET в минуту на IP. Карточка товара — 6–8 запросов, и примерно на 80
 * просмотрах в минуту лимит кончался: карточки отдавали 500, в том числе
 * Googlebot (логи Railway, 17.12.2026). С ключом API запрос лимитом не
 * считает (tg-shop: SITE_API_KEY в backend/config.py).
 *
 * Переменная без префикса NEXT_PUBLIC_, поэтому в браузерную сборку не
 * попадает: в браузере process.env.API_SITE_KEY пуст, и запросы посетителей
 * идут под обычным лимитом со своих адресов.
 */
function withSiteKey(headers?: HeadersInit): HeadersInit | undefined {
  const key = typeof window === 'undefined' ? process.env.API_SITE_KEY : undefined;
  if (!key) return headers;
  const merged = new Headers(headers);
  merged.set('X-Site-Key', key);
  return merged;
}

async function apiFetch<T>(
  path: string,
  init?: RequestInit & { revalidate?: number }
): Promise<T> {
  const { revalidate = 60, ...rest } = init ?? {};
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: withSiteKey(rest.headers),
    next: { revalidate },
  });
  if (!res.ok)
    throw Object.assign(new Error(`API ${res.status}: ${path}`), { status: res.status });
  return res.json() as Promise<T>;
}

// Products
export async function getProducts(filters: ProductFilters = {}): Promise<Product[]> {
  const params = new URLSearchParams();
  (Object.entries(filters) as [string, unknown][]).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  });
  const qs = params.toString();
  return apiFetch<Product[]>(`/products${qs ? `?${qs}` : ''}`, { revalidate: 60 });
}

/**
 * Ссылки для карты сайта: только идентификатор и дата правки.
 *
 * Отдельный эндпоинт, а не getProducts с большим limit. Обычная выдача
 * возвращает карточку целиком — описание, издания, пересчитанные цены по
 * регионам. На сорока трёх тысячах товаров это десятки мегабайт в память
 * ради списка чисел, а память в этом проекте — основная статья счёта.
 *
 * Без кэша, как и карточка товара. С кэшем первый запрос после паузы получал
 * сохранённый список любой давности, и Google забирал карту сайта с играми,
 * которые утренняя сверка уже скрыла: их адреса отвечают 404.
 */
export interface SitemapEntry {
  id: number;
  platform?: string | null;
  updated_at: string | null;
}

export async function getSitemapEntries(limit = 5000, offset = 0): Promise<SitemapEntry[]> {
  return apiFetch<SitemapEntry[]>(`/products/sitemap?limit=${limit}&offset=${offset}`, {
    revalidate: 0,
  });
}

export async function getSitemapCount(): Promise<number> {
  const res = await apiFetch<{ count: number }>('/products/sitemap/count', {
    revalidate: 0,
  });
  if (!Number.isSafeInteger(res?.count) || res.count < 0) throw new Error('Invalid sitemap count');
  return res.count;
}

export async function getFeaturedProducts(limit = 10, region?: string): Promise<Product[]> {
  const r = region ? `&region=${region}` : '';
  return apiFetch<Product[]>(`/products/featured?limit=${limit}${r}`, { revalidate: 120 });
}

/**
 * Карточка товара читается без кэша. С кэшем Next отдаёт первому посетителю
 * сохранённый ответ любой давности и только потом обновляет его, поэтому на
 * редко открываемой игре показывались старая цена и старый совет по лирам.
 */
export async function getProductById(id: number): Promise<Product> {
  return apiFetch<Product>(`/products/${id}`, { revalidate: 0 });
}

export async function getProductCount(filters: ProductFilters = {}): Promise<number> {
  const params = new URLSearchParams();
  (Object.entries(filters) as [string, unknown][]).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v));
  });
  const qs = params.toString();
  // Эндпоинт возвращает {count: N} — разворачиваем (раньше объект рендерился в JSX и ронял каталог)
  try {
    const res = await apiFetch<{ count: number }>(`/products/count${qs ? `?${qs}` : ''}`, {
      revalidate: 60,
    });
    return typeof res === 'number' ? res : res?.count ?? 0;
  } catch {
    return 0;
  }
}

export async function getProductEditions(
  id: number,
  region?: string
): Promise<CatalogEdition[]> {
  const r = region ? `?region=${region}` : '';
  try {
    return await apiFetch<CatalogEdition[]>(`/products/${id}/editions${r}`, { revalidate: 0 });
  } catch {
    return [];
  }
}

/**
 * То же, что getProductEditions, но об ошибке сообщает, а не молчит.
 *
 * Обычная версия при любом сбое возвращает пустой список — для витрины это
 * нормально (не показали блок изданий, и ладно). Корзине так нельзя: пустой
 * ответ там означает «издание больше не продаётся», и обрыв связи вычистил
 * бы покупателю корзину.
 */
export async function getProductEditionsStrict(
  id: number,
  region?: string
): Promise<CatalogEdition[]> {
  const r = region ? `?region=${region}` : '';
  return apiFetch<CatalogEdition[]>(`/products/${id}/editions${r}`, { revalidate: 0 });
}

export async function getProductDlc(id: number): Promise<DlcItem[]> {
  try {
    return await apiFetch<DlcItem[]>(`/products/${id}/dlc`, { revalidate: 300 });
  } catch {
    return [];
  }
}

// Отзывы покупателей: только одобренные модератором. Среднее и количество
// нужны для aggregateRating, сами отзывы — для review в разметке Google.
export interface ProductReview {
  id: number;
  author_name: string;
  rating: number;
  text: string;
  created_at: string;
}

export interface ProductReviews {
  average: number;
  count: number;
  items: ProductReview[];
}

export async function getProductReviews(id: number): Promise<ProductReviews> {
  try {
    const r = await apiFetch<ProductReviews>(`/products/${id}/reviews`, { revalidate: 120 });
    return { average: r?.average ?? 0, count: r?.count ?? 0, items: r?.items ?? [] };
  } catch {
    return { average: 0, count: 0, items: [] };
  }
}

/**
 * Отзывы о самом магазине — одни и те же на всех карточках.
 *
 * На карточке новой игры отзывов об игре нет и взяться им неоткуда, и
 * покупатель видит на дорогом товаре мёртвое «Пока нет отзывов». Вопрос,
 * который его на самом деле держит, звучит иначе: не «хорошая ли игра», а
 * «дойдёт ли до меня код». На это отвечают отзывы о покупке.
 */
export async function getStoreReviews(): Promise<ProductReviews> {
  try {
    const r = await apiFetch<ProductReviews>('/store/reviews', { revalidate: 300 });
    return { average: r?.average ?? 0, count: r?.count ?? 0, items: r?.items ?? [] };
  } catch {
    return { average: 0, count: 0, items: [] };
  }
}

export async function getProductGenres(): Promise<string[]> {
  try {
    return await apiFetch<string[]>('/products/genres', { revalidate: 3600 });
  } catch {
    return [];
  }
}

// Categories
export async function getCategories(): Promise<Category[]> {
  return apiFetch<Category[]>('/categories', { revalidate: 3600 });
}

// Banners
export async function getBanners(): Promise<Banner[]> {
  return apiFetch<Banner[]>('/banners', { revalidate: 300 });
}

// Collections
export async function getCollections(): Promise<Collection[]> {
  try {
    return await apiFetch<Collection[]>('/collections', { revalidate: 3600 });
  } catch {
    return [];
  }
}

export async function getCollectionBySlug(slug: string): Promise<Collection> {
  return apiFetch<Collection>(`/collections/${slug}`, { revalidate: 300 });
}

// Sale Collections
export async function getSaleCollections(): Promise<SaleCollection[]> {
  try {
    return await apiFetch<SaleCollection[]>('/sale-collections', { revalidate: 300 });
  } catch {
    return [];
  }
}

export async function getSaleCollectionByPath(path: string): Promise<SaleCollection> {
  return apiFetch<SaleCollection>(`/sale-collections/${path}`, { revalidate: 300 });
}

// Recommendations
export async function getPopularProducts(limit = 10, region?: string): Promise<Product[]> {
  const r = region ? `&region=${region}` : '';
  try {
    return await apiFetch<Product[]>(`/recommendations/popular?limit=${limit}${r}`, {
      revalidate: 300,
    });
  } catch {
    return getFeaturedProducts(limit, region);
  }
}

export async function getSimilarProducts(
  productId: number,
  genre?: string | null,
  categoryId?: number,
  region?: string
): Promise<Product[]> {
  try {
    const products = await getProducts({
      genre: genre ?? undefined,
      category_id: categoryId,
      region,
      limit: 8,
    });
    return products.filter((p) => p.id !== productId).slice(0, 6);
  } catch {
    return [];
  }
}

// Web Orders (new endpoint — falls back gracefully)
/**
 * Просит у сервера промокод 5 % за брошенную корзину.
 *
 * В Mini App это делает планировщик и присылает код ботом. На сайте так нельзя:
 * корзина живёт в localStorage, а канала для сообщения нет — почты мы не
 * собираем, а бот не может написать первым тому, кто его не запускал. Поэтому
 * предложение показывает сам сайт, а сервер лишь выдаёт настоящий код, который
 * потом примет форма заказа.
 */
export async function issueCartPromo(
  items: Array<{ product_id: number; qty: number; byn: number }> = []
): Promise<CartPromo> {
  const res = await fetch(`${API_BASE}/web-orders/cart-promo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/**
 * Вопрос консультанту. Тот же эндпоинт, что у чата в приложении Telegram, —
 * логика и знание каталога общие, отличается только оформление.
 *
 * Кэшировать нечего: каждый ответ зависит от переписки, поэтому обычный fetch
 * без next.revalidate.
 */
export async function askConsultant(
  message: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  region: string,
  sessionId: string,
  visitor?: { name: string; contact: string }
): Promise<{
  reply: string;
  history?: { role: 'user' | 'assistant'; content: string }[];
  needs_manager?: boolean;
  dialog_id?: number;
}> {
  const res = await fetch(`${API_BASE}/consultant/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      history,
      region,
      session_id: sessionId,
      user_name: visitor?.name,
      contact: visitor?.contact,
      source: 'site',
    }),
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.json();
}

/**
 * Контакт посетителя без Telegram — сразу менеджеру вместе с перепиской.
 * Сервер проверяет контакт ещё раз и отвечает ok=false с текстом ошибки.
 */
export async function sendManagerContact(
  sessionId: string,
  contact: string
): Promise<{ ok: boolean; contact?: string | null; error?: string | null }> {
  const res = await fetch(`${API_BASE}/consultant/manager-contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId, contact }),
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.json();
}

/** Оценка диалога клиентом: 1 — помог, -1 — не помог. */
export async function rateConsultant(dialogId: number, rating: 1 | -1): Promise<void> {
  await fetch(`${API_BASE}/consultant/rate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dialog_id: dialogId, rating }),
  }).catch(() => undefined);
}

/**
 * Действует ли промокод — спрашиваем сервер.
 *
 * Сверять введённый код с тем, что сайт выдал этому браузеру, нельзя: коды
 * бывают и другие (менеджер выдал в переписке, код с прошлого устройства),
 * а решает всё равно приёмник заказа. Раньше форма объявляла такой код
 * «не найден», хотя сервер его принимал и скидку давал, — покупатель видел
 * одну сумму, а в заказ уходила другая.
 */
export interface PromoCheckResult {
  valid: boolean;
  /** 0 у кода с фиксированной скидкой в BYN — тогда показываем discount_byn. */
  percent: number;
  discount_type?: 'percent' | 'fixed';
  reason: string;
  /** Точная скидка в BYN по составу корзины. Считает сервер тем же кодом,
   *  что и приёмник заказа, — поэтому форма показывает ровно то, что спишется. */
  discount_byn: number;
}

/**
 * Проверить промокод по текущей корзине.
 *
 * Отправляем состав корзины, а не один код. Раньше сервер возвращал только
 * процент, и форма умножала его на всю сумму. Для кода со скоупом (скажем,
 * только на EA Play 12 мес) это расходилось с тем, что считает оформление:
 * покупатель видел одну сумму, списывалась другая.
 */
export async function checkPromo(
  code: string,
  items: Array<{ product_id: number; qty: number; byn: number }> = [],
  signal?: AbortSignal,
  /** Кто покупает: по контакту и входу через Telegram сервер сразу скажет,
   *  что этот клиент код уже использовал (общий код — один раз на клиента). */
  client?: { contact?: string; siteSession?: string | null }
): Promise<PromoCheckResult> {
  const res = await fetch(`${API_BASE}/web-orders/check-promo`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(client?.siteSession ? { 'X-Site-Session': client.siteSession } : {}),
    },
    body: JSON.stringify({ code, items, contact: client?.contact ?? '' }),
    signal,
  });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return res.json();
}

/**
 * Отметить просмотр карточки — на этом строится полка «популярное».
 *
 * Тихая функция: любая ошибка проглатывается. Счётчик просмотров не та вещь,
 * ради которой покупателю стоит показывать сообщение об ошибке.
 */
export async function trackView(productId: number): Promise<void> {
  const { getGuestId } = await import('./guest');
  const guest = getGuestId();
  if (!guest) return;
  try {
    await fetch(`${API_BASE}/recommendations/view?product_id=${productId}`, {
      method: 'POST',
      headers: { 'X-Guest-Id': guest },
      keepalive: true,
    });
  } catch {
    /* не критично */
  }
}

/** Условия услуги «создать новый аккаунт»: цена и сумма, от которой бесплатно. */
export async function getNewAccountTerms(signal?: AbortSignal): Promise<NewAccountTerms> {
  const res = await fetch(`${API_BASE}/settings`, { signal });
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
  return newAccountTerms(await res.json());
}

export async function createWebOrder(
  payload: WebOrderPayload,
  signal?: AbortSignal,
  /** Сессия входа через Telegram: заказ уйдёт на Telegram ID, станут доступны баллы. */
  siteSession?: string | null,
): Promise<{ order_id?: number; message: string; total_byn?: number; promo_percent?: number }> {
  const res = await fetch(`${API_BASE}/web-orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(siteSession ? { 'X-Site-Session': siteSession } : {}),
    },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.detail ?? `HTTP ${res.status}`), {
      status: res.status,
    });
  }
  return res.json();
}

// Helpers
export function getOriginalPrice(price: number, discountPct: number): number {
  if (!discountPct) return price;
  return Math.round((price * 100) / (100 - discountPct));
}

/**
 * Цена на витрине. Копеек в магазине нет — всё целое и округляется вверх.
 *
 * Каталог и так хранит целые цены (парсер округляет вверх при записи), но
 * последняя защита стоит здесь: ни одна дробь не доедет до покупателя, даже
 * если где-то в арифметике появится половина рубля.
 */
export function formatPrice(price: number | null | undefined): string {
  if (price == null) return '\u2014';
  return `${Math.ceil(price).toLocaleString('ru-BY')} BYN`;
}
