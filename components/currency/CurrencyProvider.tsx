'use client';

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { API_BASE } from '@/lib/api';
import { isCurrency, isExchangeRates, type Currency, type ExchangeRates } from '@/lib/currency';

const key = 'gamestore-display-currency';
const change = 'gamestore-currency-change';
let fallback: Currency = 'BYN';

function readCurrency(): Currency {
  try {
    const value = localStorage.getItem(key);
    return isCurrency(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function subscribe(listener: () => void) {
  window.addEventListener(change, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(change, listener);
    window.removeEventListener('storage', listener);
  };
}

function setCurrency(currency: Currency) {
  fallback = currency;
  try { localStorage.setItem(key, currency); } catch {}
  window.dispatchEvent(new Event(change));
}

interface CurrencySettings {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  rates: ExchangeRates | null;
  unavailable: boolean;
}

const CurrencyContext = createContext<CurrencySettings>({
  currency: 'BYN', setCurrency: () => undefined, rates: null, unavailable: false,
});

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const currency = useSyncExternalStore(subscribe, readCurrency, () => 'BYN' as const);
  const [result, setResult] = useState<{ rates: ExchangeRates | null } | null>(null);
  const needed = currency !== 'BYN';

  useEffect(() => {
    if (!needed) return;
    let disposed = false;
    let current: AbortController | undefined;
    async function fetchRates() {
      const controller = new AbortController();
      current = controller;
      const timeout = setTimeout(() => controller.abort(), 6500);
      try {
        const response = await fetch(`${API_BASE}/web-orders/exchange-rates`, { signal: controller.signal });
        if (!response.ok) throw new Error('Exchange rates unavailable');
        const payload: unknown = await response.json();
        if (!isExchangeRates(payload)) throw new Error('Invalid exchange rates');
        if (!disposed) setResult({ rates: payload });
      } catch {
        if (!disposed) setResult({ rates: null });
      } finally {
        clearTimeout(timeout);
      }
    }
    void fetchRates();
    const interval = setInterval(fetchRates, 15 * 60 * 1000);
    return () => {
      disposed = true;
      current?.abort();
      clearInterval(interval);
    };
  }, [needed]);

  return (
    <CurrencyContext.Provider value={{
      currency, setCurrency, rates: result?.rates ?? null,
      unavailable: result !== null && result.rates === null,
    }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
