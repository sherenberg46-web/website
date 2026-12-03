'use client';

import { useId } from 'react';
import { currencies, currencyNames, isCurrency } from '@/lib/currency';
import { useCurrency } from './CurrencyProvider';

export function CurrencySwitcher() {
  const { currency, setCurrency, unavailable } = useCurrency();
  const description = useId();
  const fallback = currency !== 'BYN' && unavailable;
  return (
    <div className="shrink-0">
      <select
        aria-label="Валюта отображения цен"
        aria-describedby={fallback ? description : undefined}
        title={fallback ? 'Курс недоступен. Цены показаны в BYN.' : 'Валюта отображения цен'}
        className="h-9 w-[4.5rem] rounded-control border border-border bg-surface-1 px-1.5 text-xs font-semibold text-text-primary"
        value={currency}
        onChange={(event) => {
          if (isCurrency(event.target.value)) setCurrency(event.target.value);
        }}
      >
        {currencies.map((option) => <option key={option} value={option} aria-label={currencyNames[option]}>{option}</option>)}
      </select>
      {fallback && <span id={description} role="status" className="sr-only">Курс недоступен. Цены показаны в BYN.</span>}
    </div>
  );
}
