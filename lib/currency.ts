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
  fee_basis_points: number;
  foreign_orders_enabled: boolean;
}

export interface PaymentQuote {
  currency: ForeignCurrency;
  amount_minor: number;
  rate: ExchangeRate;
  rate_date: string;
  fee_basis_points: number;
}

export function isCurrency(value: unknown): value is Currency {
  return currencies.some((currency) => currency === value);
}

export function isExchangeRates(value: unknown): value is ExchangeRates {
  if (!value || typeof value !== 'object') return false;
  const { rates, date, fee_basis_points, foreign_orders_enabled } = value as Partial<ExchangeRates>;
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
    && typeof foreign_orders_enabled === 'boolean'
    && typeof fee_basis_points === 'number' && Number.isSafeInteger(fee_basis_points)
    && fee_basis_points >= 0 && fee_basis_points < 10_000
    && validRate(rates?.USD, 1) && validRate(rates?.RUB, 100);
}

function validRate(rate: ExchangeRate | undefined, units: number): boolean {
  return !!rate && rate.units === units && Number.isSafeInteger(rate.byn_scaled) && rate.byn_scaled > 0;
}

export function convertedMinor(byn: number, rate: ExchangeRate, feeBasisPoints = 0): number {
  const bynMinor = Math.round(Math.abs(byn) * 100);
  return Math.sign(byn) * Math.round(bynMinor * (10_000 + feeBasisPoints) * rate.units / rate.byn_scaled);
}

const amountFormatter = new Intl.NumberFormat('ru-BY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentFormatter = new Intl.NumberFormat('ru-BY', { maximumFractionDigits: 2 });

export function formatFee(basisPoints: number): string {
  return `${percentFormatter.format(basisPoints / 100)}%`;
}

export function formatForeignMinor(minor: number, currency: ForeignCurrency): string {
  return `${amountFormatter.format(minor / 100)} ${currency}`;
}
