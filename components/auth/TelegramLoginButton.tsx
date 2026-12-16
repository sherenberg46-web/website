'use client';

import { useEffect, useRef, useState } from 'react';
import { loginWithTelegram, type TelegramAuthData } from '@/lib/site-auth';

/**
 * Официальная кнопка «Войти через Telegram» (Telegram Login Widget).
 *
 * Работает только на домене, привязанном к боту в BotFather (/setdomain →
 * gamesstore.by). На localhost и других доменах Telegram показывает
 * «Bot domain invalid» — это нормально.
 *
 * request-access="write" — разрешение боту писать клиенту: так дойдёт
 * сообщение о начислении баллов, даже если человек ни разу не запускал бота.
 */
const BOT =
  (process.env.NEXT_PUBLIC_TG_BOT || 'https://t.me/GameDigitalShop_bot')
    .replace(/\/+$/, '')
    .split('/')
    .pop() || 'GameDigitalShop_bot';

declare global {
  interface Window {
    gamestoreOnTelegramAuth?: (user: TelegramAuthData) => void;
  }
}

/*
 * Виджет Telegram даёт своему iframe постоянный id (telegram-login-<бот>) и
 * не создаёт второй, если такой id уже есть на странице. Поэтому две кнопки
 * сразу не работают: в корзине кнопка уже стоит (в свёрнутом блоке
 * «Промокод или баллы»), и окно «Войти» в шапке оставалось пустым.
 *
 * Решение: живой виджет держит только последняя появившаяся кнопка. Открыли
 * окно «Войти» — виджет переезжает в него, закрыли — возвращается обратно.
 */
const instances: symbol[] = [];
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function useIsActiveInstance() {
  const [id] = useState(() => Symbol('tg-login'));
  const [active, setActive] = useState(false);
  useEffect(() => {
    const update = () => setActive(instances[instances.length - 1] === id);
    instances.push(id);
    listeners.add(update);
    notify();
    return () => {
      listeners.delete(update);
      const i = instances.indexOf(id);
      if (i >= 0) instances.splice(i, 1);
      notify();
    };
  }, [id]);
  return active;
}

export function TelegramLoginButton({ onDone }: { onDone?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const active = useIsActiveInstance();
  // Колбэк через ref: иначе виджет пересоздавался бы на каждый рендер родителя
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!active) return;
    // Колбэк общий на страницу — его ставит та кнопка, у которой сейчас виджет
    window.gamestoreOnTelegramAuth = async (user) => {
      setError('');
      try {
        await loginWithTelegram(user);
        done.current?.();
      } catch {
        setError('Не удалось войти. Попробуйте ещё раз.');
      }
    };
    const el = box.current;
    if (!el) return;
    const s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.async = true;
    s.setAttribute('data-telegram-login', BOT);
    s.setAttribute('data-size', 'large');
    s.setAttribute('data-radius', '10');
    s.setAttribute('data-request-access', 'write');
    s.setAttribute('data-onauth', 'gamestoreOnTelegramAuth(user)');
    el.appendChild(s);
    return () => {
      el.innerHTML = '';
    };
  }, [active]);

  return (
    <div>
      <div ref={box} className="flex min-h-[40px] justify-center" />
      {error && <p className="mt-2 text-center text-xs text-red-400">{error}</p>}
    </div>
  );
}
