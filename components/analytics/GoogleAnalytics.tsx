'use client';

import Script from 'next/script';
import { analyticsAllowed } from '@/lib/cookie-consent';

/**
 * Google Analytics 4.
 *
 * ID измерения не секрет — он виден в исходном коде любой страницы.
 *
 * Просмотры при переходах без перезагрузки (у нас App Router) отдельно
 * досылать не нужно: в GA4 расширенная статистика по умолчанию отслеживает
 * «просмотры страниц на основе событий истории браузера», то есть мягкие
 * переходы Next.js засчитываются сами. Дублировать вручную — значит
 * получить двойные просмотры.
 */
const GA_ID = 'G-Z47SCX9HZE';

export function GoogleAnalytics() {
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());

        gtag('consent', 'default', {analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'});
        gtag('config', '${GA_ID}', {allow_google_signals:false, allow_ad_personalization_signals:false});`}
      </Script>
    </>
  );
}

export interface Ga4PurchaseContext {
  consent: true;
  client_id: string;
  session_id: string;
}

export const ga4PurchaseEnabled = process.env.NEXT_PUBLIC_GA4_PURCHASE_ENABLED === '1';

/** Read existing GA identifiers through the supported gtag API, only after opt-in.
 * Timeout, blocked scripts and missing identifiers must never prevent a purchase.
 */
export async function getGa4PurchaseContext(): Promise<Ga4PurchaseContext | undefined> {
  if (!ga4PurchaseEnabled || !analyticsAllowed() || typeof window === 'undefined') return undefined;
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag !== 'function') return undefined;
  const read = (field: 'client_id' | 'session_id') => new Promise<unknown>((resolve) => {
    const timeout = window.setTimeout(() => resolve(undefined), 300);
    try {
      gtag('get', GA_ID, field, (value: unknown) => {
        window.clearTimeout(timeout);
        resolve(value);
      });
    } catch {
      window.clearTimeout(timeout);
      resolve(undefined);
    }
  });
  const [client, session] = await Promise.all([read('client_id'), read('session_id')]);
  if (typeof client !== 'string' || !/^[0-9]{1,20}\.[0-9]{1,20}$/.test(client)) return undefined;
  if (typeof session !== 'number' && typeof session !== 'string') return undefined;
  const sid = String(session);
  if (!/^[0-9]{1,12}$/.test(sid) || Number(sid) <= 0) return undefined;
  if (!analyticsAllowed()) return undefined;
  return { consent: true, client_id: client, session_id: sid };
}
