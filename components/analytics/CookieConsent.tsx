'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GoogleAnalytics } from './GoogleAnalytics';
import { YandexMetrika } from './YandexMetrika';
import { MetaPixel } from './MetaPixel';
import { Attribution } from './Attribution';
import { OPEN_COOKIE_SETTINGS, readCookieChoice, saveCookieChoice, subscribeCookieChoice, type CookieChoice } from '@/lib/cookie-consent';

export function CookieConsent() {
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState<CookieChoice | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    const sync = () => setChoice(readCookieChoice());
    sync();
    setReady(true);
    const unsubscribe = subscribeCookieChoice(sync);
    const open = () => setSettingsOpen(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS, open);
    return () => {
      unsubscribe();
      window.removeEventListener(OPEN_COOKIE_SETTINGS, open);
    };
  }, []);

  function choose(value: CookieChoice) {
    saveCookieChoice(value);
    setChoice(value);
    setSettingsOpen(false);
  }

  return (
    <>
      {ready && choice === 'accepted' && (
        <>
          <MetaPixel />
          <Attribution />
          <YandexMetrika />
          <GoogleAnalytics />
        </>
      )}
      {ready && (!choice || settingsOpen) && (
        <section aria-label="Настройки cookie"
          className="fixed inset-x-3 bottom-[calc(var(--mobile-nav-h)_+_env(safe-area-inset-bottom)_+_12px)] z-[60] mx-auto max-w-xl rounded-xl border border-border bg-bg-card p-4 shadow-xl md:bottom-5 md:left-auto md:right-5">
          <h2 className="text-sm font-bold text-text-primary">Мы используем cookie</h2>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            Cookie помогают сделать магазин удобнее и улучшать его работу.
            Вы можете принять все cookie или оставить только необходимые.
            {' '}<Link href="/privacy" className="text-accent hover:underline">Подробнее</Link>
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => choose('necessary')}>Только необходимые</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => choose('accepted')}>Принять все</button>
          </div>
        </section>
      )}
    </>
  );
}

export function CookieSettingsButton() {
  return <button type="button" className="text-text-muted text-xs hover:text-text-primary transition-colors"
    onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))}>Настройки cookie</button>;
}
