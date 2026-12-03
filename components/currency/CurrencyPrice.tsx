'use client';

import { convertedMinor, formatForeignMinor } from '@/lib/currency';
import { useCurrency } from './CurrencyProvider';

export function CurrencyPrice({ byn, base }: { byn: number; base?: string }) {
  const { currency, rates } = useCurrency();
  if (currency === 'BYN' || !rates) return <>{base ?? `${byn} BYN`}</>;
  return <>≈ {formatForeignMinor(convertedMinor(byn, rates.rates[currency]), currency)}</>;
}
