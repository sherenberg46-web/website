'use client';

import { formatRoundedForeignPrice } from '@/lib/currency';
import { useCurrency } from './CurrencyProvider';

export function CurrencyPrice({ byn, base = `${byn} BYN`, showEquivalent = false }: {
  byn: number;
  base?: string;
  showEquivalent?: boolean;
}) {
  const { currency, rates } = useCurrency();
  if (currency === 'BYN' || !rates) return <>{base}</>;

  const converted = formatRoundedForeignPrice(byn, currency, rates.rates[currency]);
  if (!showEquivalent) return <>{converted}</>;

  return (
    <>
      <span className="whitespace-nowrap">{base}</span>{' '}
      <span className="whitespace-nowrap text-[0.8em] font-medium text-text-secondary">({converted})</span>
    </>
  );
}
