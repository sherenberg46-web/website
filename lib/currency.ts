export const currencies = ['BYN', 'RUB', 'USD'] as const;
export type Currency = typeof currencies[number];
export type ForeignCurrency = Exclude<Currency, 'BYN'>;

export const currencyNames: Record<Currency, string> = {
  BYN: 'Белорусские рубли',
  RUB: 'Российские рубли',
  USD: 'Доллары США',
};

export interface ExchangeRate {
  byn_scaled: number;
  units: number;
}

export interface ExchangeRates {
  date: string;
  rates: Record<ForeignCurrency, ExchangeRate>;
}

export function isCurrency(value: unknown): value is Currency {
  return currencies.some((currency) => currency === value);
}

export function isExchangeRates(value: unknown): value is ExchangeRates {
  if (!value || typeof value !== 'object') return false;
  const { rates, date } = value as Partial<ExchangeRates>;
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && validRate(rates?.USD, 1) && validRate(rates?.RUB, 100);
}

function validRate(rate: ExchangeRate | undefined, units: number): boolean {
  return !!rate && rate.units === units && Number.isSafeInteger(rate.byn_scaled) && rate.byn_scaled > 0;
}

const wholeAmountFormatter = new Intl.NumberFormat('ru-BY', { maximumFractionDigits: 0 });

export function formatRoundedForeignPrice(byn: number, currency: ForeignCurrency, rate: ExchangeRate): string {
  const bynMinor = Math.round(byn * 100);
  const wholeAmount = Math.ceil(bynMinor * 100 * rate.units / rate.byn_scaled);
  return `${wholeAmountFormatter.format(wholeAmount || 0)} ${currency}`;
}
