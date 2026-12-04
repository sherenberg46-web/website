'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GoogleAnalytics } from './GoogleAnalytics';
import { YandexMetrika } from './YandexMetrika';
import { MetaPixel } from './MetaPixel';
import { Attribution } from './Attribution';
import { OPEN_COOKIE_SETTINGS, readCookieChoice, saveCookieChoice, subscribeCookieChoice, categoriesForChoice, choiceFromCategories, type CookieChoice } from '@/lib/cookie-consent';

export function CookieConsent() {
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState<CookieChoice | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  useEffect(() => {
    const sync = () => setChoice(readCookieChoice());
    sync();
    setReady(true);
    const unsubscribe = subscribeCookieChoice(sync);
    const open = () => {
      const current = categoriesForChoice(readCookieChoice());
      setAnalytics(current.analytics);
      setMarketing(current.marketing);
      setSettingsOpen(true);
    };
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

  function openSettings() {
    const current = categoriesForChoice(choice);
    setAnalytics(current.analytics);
    setMarketing(current.marketing);
    setSettingsOpen(true);
  }

  const allowed = categoriesForChoice(choice);
  return (
    <>
      {ready && allowed.analytics && (
        <>
          <Attribution />
          <YandexMetrika />
          <GoogleAnalytics />
        </>
      )}
      {ready && allowed.marketing && <MetaPixel />}
      {ready && (!choice || settingsOpen) && (
        <section aria-label="Настройки cookie"
          className="fixed inset-x-3 bottom-[calc(var(--mobile-nav-h)_+_var(--pdp-cta-h,0px)_+_env(safe-area-inset-bottom)_+_12px)] max-h-[55dvh] overflow-y-auto z-[60] mx-auto max-w-xl rounded-xl border border-border bg-bg-card p-4 shadow-xl md:bottom-5 md:left-auto md:right-5">
          <h2 className="text-sm font-bold text-text-primary">{settingsOpen ? 'Настройки cookie' : 'Мы используем cookie'}</h2>
          <p className="mt-1 text-xs leading-relaxed text-text-secondary">
            Cookie помогают сделать магазин удобнее и улучшать его работу.
            {' '}<Link href="/privacy" className="text-accent hover:underline">Подробнее</Link>
          </p>
          {settingsOpen && (
            <div className="mt-3 space-y-3 text-sm text-text-primary">
              <div className="flex justify-between gap-3">
                <span>Необходимые</span><span className="text-xs text-text-secondary">Всегда включены</span>
              </div>
              <label className="flex items-center justify-between gap-3">
                <span>Аналитические</span>
                <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span>Рекламные</span>
                <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
              </label>
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => choose('necessary')}>Отклонить все</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => choose('accepted')}>Принять все</button>
            {settingsOpen ? (
              <button type="button" className="btn btn-primary btn-sm col-span-2" onClick={() => choose(choiceFromCategories(analytics, marketing))}>Сохранить выбор</button>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm col-span-2" onClick={openSettings}>Настроить</button>
            )}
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
