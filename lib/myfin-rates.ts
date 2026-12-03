import type { ExchangeRate, ExchangeRates, ForeignCurrency } from './currency';

const source = 'https://myfin.by/bank/kursy_valjut_nbrb';
const unitsByCurrency = { RUB: 100, USD: 1 } as const;
const minskDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Minsk', dateStyle: 'short' });

export function parseMyfinRates(page: string, date: string): ExchangeRates | null {
  const rates: Partial<Record<ForeignCurrency, ExchangeRate>> = {};
  for (const [, row] of page.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), ([, cell]) => cell.trim());
    if (cells.length !== 5) continue;

    const link = cells[0].match(/\bhref\s*=\s*["']\/bank\/kursy_valjut_nbrb\/(usd|rub)["']/i);
    if (!link) continue;
    const currency = link[1].toUpperCase() as ForeignCurrency;
    const units = unitsByCurrency[currency];
    const code = cells[3].replace(/<[^>]*>/g, '').trim();
    const value = cells[1].replace(',', '.');
    if (rates[currency] || code !== currency || cells[4] !== String(units)
      || !/^\d{1,6}(?:\.\d{1,4})?$/.test(value)) return null;

    const scaled = Math.round(Number(value) * 10_000);
    if (scaled <= 0) return null;
    rates[currency] = { byn_scaled: scaled, units };
  }
  return rates.RUB && rates.USD ? { date, rates: { RUB: rates.RUB, USD: rates.USD } } : null;
}

let cache: { date: string; expires: number; data: ExchangeRates | null } | undefined;
let pending: Promise<ExchangeRates | null> | undefined;

async function refresh(date: string): Promise<ExchangeRates | null> {
  let data: ExchangeRates | null = null;
  try {
    const response = await fetch(source, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5_000),
    });
    if (response.ok) data = parseMyfinRates(await response.text(), date);
  } catch {
    // Keep the last verified rates for this date while Myfin is unavailable.
  }

  if (date !== minskDate.format(new Date())) return null;
  cache = {
    date,
    expires: performance.now() + (data ? 30 * 60_000 : 60_000),
    data: data ?? (cache?.date === date ? cache.data : null),
  };
  return cache.data;
}

export function getMyfinRates(): Promise<ExchangeRates | null> {
  const date = minskDate.format(new Date());
  if (cache?.date === date && cache.expires > performance.now()) return Promise.resolve(cache.data);
  pending ??= refresh(date).finally(() => { pending = undefined; });
  return pending;
}
