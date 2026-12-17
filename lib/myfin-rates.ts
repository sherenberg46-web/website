import type { ExchangeRate, ExchangeRates, ForeignCurrency } from './currency';

const source = 'https://myfin.by/bank/kursy_valjut_nbrb';
const unitsByCurrency = { RUB: 100, USD: 1 } as const;
const minskDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Minsk', dateStyle: 'short' });

/** Правдоподобный курс в BYN за единицы НБРБ — защита от разбора не той ячейки. */
const plausibleRange = { USD: [1, 10], RUB: [1, 10] } as const;

const textOf = (cell: string) => cell.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();

/**
 * Курсы НБРБ со страницы Myfin.
 *
 * В декабре 2026 Myfin поменял таблицу: было пять ячеек (валюта, курс,
 * изменение, код, единиц) и относительная ссылка, стало четыре, курс через
 * точку. Старый разбор требовал ровно пять ячеек, ничего не находил, и сайт
 * уходил на запасной курс (лог «[rates] Myfin page parsed without USD/RUB
 * rates», 17.12.2026). Теперь ячейки ищутся по смыслу, а не по номеру:
 * ссылка на валюту, код, число единиц последней ячейкой и курс — первое
 * число вида 3,0410 или 3.0410. Строка, где что-то не сходится, пропускается.
 */
export function parseMyfinRates(page: string, date: string): ExchangeRates | null {
  const rates: Partial<Record<ForeignCurrency, ExchangeRate>> = {};
  for (const [, row] of page.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), ([, cell]) => cell.trim());
    if (cells.length < 4 || cells.length > 5) continue;

    const link = cells[0].match(/\bhref\s*=\s*["'](?:https?:\/\/(?:www\.)?myfin\.by)?\/bank\/kursy_valjut_nbrb\/(usd|rub)["']/i);
    if (!link) continue;
    const currency = link[1].toUpperCase() as ForeignCurrency;
    if (rates[currency]) continue; // первая таблица на странице — курсы НБРБ
    const units = unitsByCurrency[currency];
    const texts = cells.map(textOf);
    if (texts[texts.length - 1] !== String(units) || !texts.includes(currency)) continue;

    const value = texts.slice(1).find((t) => /^\d{1,6}[.,]\d{1,4}$/.test(t));
    if (!value) continue;
    const rate = Number(value.replace(',', '.'));
    const [min, max] = plausibleRange[currency];
    if (!(rate >= min && rate <= max)) continue;
    rates[currency] = { byn_scaled: Math.round(rate * 10_000), units };
  }
  return rates.RUB && rates.USD ? { date, rates: { RUB: rates.RUB, USD: rates.USD } } : null;
}

/** Дата по Минску на `days` дней раньше `date` (YYYY-MM-DD). */
function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Официальный курс НБРБ на дату из API Нацбанка — запасной источник.
 *
 * Нужен, когда Myfin не ответил, а в памяти процесса нет вчерашнего курса:
 * после деплоя или перезапуска память пустая, а курсы запрашивают редко
 * (только при выборе RUB или USD). Масштаб у НБРБ тот же: USD за 1, RUB за 100.
 */
export function parseNbrbRates(payload: unknown, date: string): ExchangeRates | null {
  if (!Array.isArray(payload)) return null;
  const rates: Partial<Record<ForeignCurrency, ExchangeRate>> = {};
  for (const item of payload as Array<Record<string, unknown>>) {
    const currency = item?.Cur_Abbreviation;
    if (currency !== 'USD' && currency !== 'RUB') continue;
    const units = unitsByCurrency[currency];
    const value = item.Cur_OfficialRate;
    if (item.Cur_Scale !== units || typeof value !== 'number' || !(value > 0)) return null;
    rates[currency] = { byn_scaled: Math.round(value * 10_000), units };
  }
  return rates.RUB && rates.USD ? { date, rates: { RUB: rates.RUB, USD: rates.USD } } : null;
}

async function fetchNbrb(date: string): Promise<ExchangeRates | null> {
  try {
    const response = await fetch(`https://api.nbrb.by/exrates/rates?periodicity=0&ondate=${date}`, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
    });
    return response.ok ? parseNbrbRates(await response.json(), date) : null;
  } catch {
    return null;
  }
}

let cache: { date: string; expires: number; data: ExchangeRates | null } | undefined;
let pending: Promise<ExchangeRates | null> | undefined;
/** Последний курс, который удалось получить, — на любую дату. */
let lastGood: ExchangeRates | undefined;

/**
 * Если курса на сегодня нет — вчерашний.
 *
 * Раньше при сбое Myfin сайт отвечал 503, и посетитель, выбравший RUB или USD,
 * видел «курс недоступен» (так было утром 15.12.2026). Теперь по порядку:
 * курс на сегодня с Myfin → курс, уже полученный сегодня → последний
 * полученный курс, если он не старше вчерашнего → вчерашний курс НБРБ из API
 * Нацбанка. Цены в корзине и заказы всегда в BYN, пересчёт в RUB и USD —
 * справочный, поэтому вчерашний курс лучше пустого места.
 */
async function refresh(date: string): Promise<ExchangeRates | null> {
  let data: ExchangeRates | null = null;
  try {
    const response = await fetch(source, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) console.warn(`[rates] Myfin HTTP ${response.status}`);
    else {
      data = parseMyfinRates(await response.text(), date);
      if (!data) console.warn('[rates] Myfin page parsed without USD/RUB rates');
    }
  } catch (error) {
    // Myfin недоступен — ниже берём запасной курс.
    console.warn(`[rates] Myfin request failed: ${(error as Error)?.name ?? 'error'}`);
  }

  if (date !== minskDate.format(new Date())) return null;
  if (data) lastGood = data;

  const yesterday = shiftDate(date, -1);
  let fallback: ExchangeRates | null = cache?.date === date ? cache.data : null;
  if (!data && !fallback && lastGood && lastGood.date >= yesterday) fallback = lastGood;
  if (!data && !fallback) {
    fallback = await fetchNbrb(yesterday);
    if (fallback && (!lastGood || lastGood.date < fallback.date)) lastGood = fallback;
  }

  cache = {
    date,
    // Курс на сегодня держим полчаса; запасной — минуту, чтобы скоро снова
    // попробовать получить сегодняшний.
    expires: performance.now() + (data ? 30 * 60_000 : 60_000),
    data: data ?? fallback,
  };
  return cache.data;
}

export function getMyfinRates(): Promise<ExchangeRates | null> {
  const date = minskDate.format(new Date());
  if (cache?.date === date && cache.expires > performance.now()) return Promise.resolve(cache.data);
  pending ??= refresh(date).finally(() => { pending = undefined; });
  return pending;
}
