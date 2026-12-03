'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useCartStore } from '@/store/cartStore';
import { checkPromo, createWebOrder, getManagerLink, issueCartPromo } from '@/lib/api';
import { getClientRegion } from '@/lib/region';
import { convertedMinor, currencies, currencyNames, formatFee, formatForeignMinor, isCurrency, type Currency, type PaymentQuote } from '@/lib/currency';
import { useCurrency } from '@/components/currency/CurrencyProvider';
import { clearPromo, loadPromo } from '@/lib/cart-promo';
import { PLUS5_CODE, plus5Active, plus5Available, markPlus5Used } from '@/lib/plus5';
import { LEVEL5_CODE, level5Active } from '@/lib/level5';
import { checkPreferredContact, CONTACT_LABELS, type ContactMethod } from '@/lib/contact';
import { getAttribution } from '@/lib/attribution';
import { getGa4PurchaseContext } from '@/components/analytics/GoogleAnalytics';
import { gamePassOfferById } from '@/lib/xbox';
import { steamRegionByProductId } from '@/lib/steam';
import {
  earnPoints, formatSum, pluralPoints, pointsToByn, spendLimit, useSiteLoyalty,
} from '@/lib/site-auth';
import { TelegramLoginButton } from '@/components/auth/TelegramLoginButton';
import { CheckCircle, ExternalLink, Loader2, Phone, MessageCircle } from 'lucide-react';
import clsx from 'clsx';

type Status = 'idle' | 'loading' | 'success' | 'error' | 'fallback';

/** id формы — чтобы закреплённая кнопка (портал в body) сабмитила её через form=… */
const FORM_ID = 'checkout-form';

interface Props {
  /**
   * Заказ отправлен. Вызывается ДО очистки корзины.
   *
   * Страница корзины при пустом списке показывает «Корзина пуста» вместо
   * всего содержимого, включая эту форму. Раньше очистка шла первой, React
   * объединял оба обновления в один проход, форма размонтировалась вместе со
   * своим экраном «Заказ принят» — и покупатель после отправки видел пустую
   * корзину без единого слова о том, что заказ принят.
   */
  onOrdered?: () => void;
}

const inputBase =
  'w-full rounded-control border bg-surface-2 px-4 py-3 text-sm text-text-primary placeholder:text-text-secondary/70 outline-none transition-colors';

export function OrderForm({ onOrdered }: Props) {
  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const totalPrice = useCartStore((s) => s.getTotalPrice());
  const { rates, unavailable, requestRates } = useCurrency();
  const [paymentCurrency, setPaymentCurrency] = useState<Currency>('BYN');
  const [confirmedPayment, setConfirmedPayment] = useState<PaymentQuote | null>(null);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [channel, setChannel] = useState<'phone' | 'messenger' | null>(null);
  const [messenger, setMessenger] = useState<'telegram' | 'viber' | null>(null);
  const method: ContactMethod | null = channel === 'phone' ? 'phone' : channel === 'messenger' ? messenger : null;

  function chooseContact(next: 'phone' | 'messenger') {
    if (channel === next) return;
    setChannel(next);
    setMessenger(null);
    setContact('');
    setContactTouched(false);
  }

  function chooseMessenger(next: 'telegram' | 'viber') {
    if (messenger === next) return;
    setMessenger(next);
    setContact('');
    setContactTouched(false);
  }
  const [comment, setComment] = useState('');
  // Те же поля, что спрашивает Mini App: без них менеджер не сможет выдать игру.
  const [hasAccount, setHasAccount] = useState<boolean | null>(null);
  const [psEmail, setPsEmail] = useState('');
  // Пароль от аккаунта на сайте больше не вводится — его передают менеджеру в
  // переписке. Значение остаётся пустым; payload при этом байт-в-байт совпадает
  // с прежним сценарием «оставил поле пустым», который бэкенд уже принимает.
  const [psPassword] = useState('');
  // Email аккаунта Microsoft — для Game Pass «на мой аккаунт».
  const [msEmail, setMsEmail] = useState('');
  // Логин аккаунта Steam — для пополнения. Пароль не нужен.
  const [steamLogin, setSteamLogin] = useState('');
  const [promo, setPromo] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  // Номер заказа с сервера: по нему менеджер находит заказ, а покупатель
  // может на него сослаться. Раньше ответ сервера просто выбрасывался.
  const [orderId, setOrderId] = useState<number | null>(null);
  const [promoState, setPromoState] = useState<{
    status: 'idle' | 'checking' | 'ok' | 'bad';
    percent: number;
    reason: string;
    /** Точная скидка в BYN — её считает сервер по составу корзины.
     *  Процент оставлен для подписи «−5 %», но итог считаем по этой сумме:
     *  у кода может быть скоуп (например только EA Play 12 мес), и процент
     *  от всей корзины дал бы не ту сумму, что спишется при оформлении. */
    discountByn: number;
  }>({ status: 'idle', percent: 0, reason: '', discountByn: 0 });
  // PLUS5 — алиас акции: сервер такого кода не знает, поэтому при вводе PLUS5
  // мы просим у сервера настоящий одноразовый код 5 % и держим его здесь.
  // В заказ уходит он, а покупатель видит привычный PLUS5.
  const [promoRealCode, setPromoRealCode] = useState<string | null>(null);
  // Показываем ошибку контакта только после того, как поле покинули: ругаться
  // на «+37» посреди набора номера — значит мешать, а не помогать.
  const [contactTouched, setContactTouched] = useState(false);
  // Код ушёл в заказ, но сервер скидку не посчитал — предупреждаем на экране
  // успеха, что менеджер пересчитает вручную (сумма есть в комментарии).
  const [promoNotApplied, setPromoNotApplied] = useState(false);
  // Баллы лояльности: вход через Telegram и галочка «списать»
  const { user: tgUser, session: tgSession, loyalty } = useSiteLoyalty();
  const [usePoints, setUsePoints] = useState(false);

  // Портал закреплённой кнопки — только на клиенте.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const contactCheck = checkPreferredContact(contact, method);
  const contactError = contactTouched && contact.trim() ? contactCheck.error : null;

  // Имя нужно живое, а не «ы» и не набор цифр: с ним менеджер обращается к
  // покупателю. Двух букв достаточно, чтобы отсечь случайное нажатие.
  const nameOk = name.trim().length >= 2 && /[a-zA-Zа-яА-ЯёЁіІїЇєЄґҐ]{2}/.test(name);
  const nameError = name.trim() && !nameOk ? 'Имя — хотя бы две буквы' : null;

  // Код, который сайт уже выдал этому браузеру, подставляем сами: переписывать
  // его руками — лишний шанс ошибиться в букве и решить, что скидки нет.
  useEffect(() => {
    const issued = loadPromo();
    if (issued?.code) setPromo(issued.code.toUpperCase());
  }, []);

  // Промокод проверяет сервер, а не браузер. Сверять с кодом, который сайт
  // выдал этому же браузеру, было ошибкой: сервер принимает любой невыданный
  // ранее непросроченный код (в том числе выданный менеджером в переписке или
  // на другом устройстве), а форма при этом писала «код не найден» и считала
  // сумму без скидки. Покупатель видел одну цену, в заказ уходила другая.
  const promoCode = promo.trim().toUpperCase();
  // LEVEL5 — только на игры: сервер считает скидку от всей корзины, поэтому
  // корзину с подписками или пополнениями код не принимает вовсе, иначе
  // скидка легла бы и на них. Зависимость эффекта ниже от этого флага
  // перепроверяет код, когда состав корзины меняет применимость.
  const level5Eligible = !items.some(
    (i) => i.product_type === 'subscription' || i.product_type === 'topup'
  );
  /**
   * Корзина для проверки промокода: сервер по ней считает точную скидку с
   * учётом скоупа кода. Цены берём из корзины — они уже сверены с сервером
   * (страница корзины делает syncFromServer при открытии).
   *
   * Функцией, а не массивом: массив пересоздавался бы на каждый рендер, а он
   * нужен в зависимостях эффекта ниже — проверка крутилась бы без остановки.
   * Сам `items` из zustand стабилен по ссылке, пока корзину не тронули.
   */
  const buildPromoItems = () =>
    items.map((i) => ({ product_id: i.product_id, qty: i.qty, byn: i.price_byn }));
  useEffect(() => {
    // Любая смена ввода обнуляет алиас: код из прошлого ввода в заказ не
    // должен уехать под видом нового.
    setPromoRealCode(null);
    if (!promoCode) {
      setPromoState({ status: 'idle', percent: 0, reason: '', discountByn: 0 });
      return;
    }
    setPromoState({ status: 'checking', percent: 0, reason: '', discountByn: 0 });
    const ctl = new AbortController();
    // issueCartPromo сигнала не принимает — от гонок страхуемся флагом.
    let stale = false;
    // Пауза перед запросом — чтобы не дёргать сервер на каждую букву.
    const timer = setTimeout(() => {
      if (promoCode === PLUS5_CODE && plus5Active()) {
        if (!plus5Available()) {
          setPromoState({
            status: 'bad',
            percent: 0,
            reason: 'этот промокод уже использован',
            discountByn: 0,
          });
          return;
        }
        issueCartPromo()
          .then((p) => {
            if (stale) return;
            setPromoRealCode(p.code);
            // Алиас-коды действуют на всю корзину — скоупа у них нет.
            setPromoState({
              status: 'ok',
              percent: p.percent,
              reason: '',
              discountByn:
                Math.ceil(totalPrice) -
                Math.ceil((totalPrice * (100 - p.percent)) / 100),
            });
          })
          .catch(() => {
            if (stale) return;
            setPromoState({ status: 'bad', percent: 0, reason: 'не удалось применить', discountByn: 0 });
          });
        return;
      }
      if (promoCode === LEVEL5_CODE && level5Active()) {
        if (!level5Eligible) {
          setPromoState({
            status: 'bad',
            percent: 0,
            reason: 'LEVEL5 действует только на игры — уберите из корзины подписки и пополнения',
            discountByn: 0,
          });
          return;
        }
        issueCartPromo()
          .then((p) => {
            if (stale) return;
            setPromoRealCode(p.code);
            // Алиас-коды действуют на всю корзину — скоупа у них нет.
            setPromoState({
              status: 'ok',
              percent: p.percent,
              reason: '',
              discountByn:
                Math.ceil(totalPrice) -
                Math.ceil((totalPrice * (100 - p.percent)) / 100),
            });
          })
          .catch(() => {
            if (stale) return;
            setPromoState({ status: 'bad', percent: 0, reason: 'не удалось применить', discountByn: 0 });
          });
        return;
      }
      const cartForPromo = items.map((i) => ({
        product_id: i.product_id,
        qty: i.qty,
        byn: i.price_byn,
      }));
      checkPromo(promoCode, cartForPromo, ctl.signal)
        .then((r) =>
          setPromoState(
            r.valid
              ? { status: 'ok', percent: r.percent, reason: '', discountByn: r.discount_byn }
              : { status: 'bad', percent: 0, reason: r.reason, discountByn: 0 }
          )
        )
        .catch((e: unknown) => {
          if ((e as Error)?.name === 'AbortError') return;
          setPromoState({ status: 'bad', percent: 0, reason: 'не удалось проверить', discountByn: 0 });
        });
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
      ctl.abort();
    };
  }, [promoCode, level5Eligible, items, totalPrice]);

  // Страховка на случай устаревшего состояния: LEVEL5 не применяется,
  // если в корзине есть подписки или пополнения, — даже если код успел
  // пройти проверку до изменения корзины.
  // Баллы и промокод в одном заказе не суммируются: списываем баллы —
  // промокод не применяется.
  const promoOk =
    promoState.status === 'ok' &&
    !(promoCode === LEVEL5_CODE && !level5Eligible) &&
    !usePoints;
  // Копеек в магазине нет: цены целые, итог тоже. Считаем ровно так же, как
  // считает сервер (округление вверх от суммы со скидкой), иначе на экране и
  // в заказе будут разные числа. Скидку показываем как разницу — тогда
  // строчки в итоге всегда сходятся.
  const cartTotal = Math.ceil(totalPrice);
  // Именно (100 - p) / 100, а не (1 - p/100): вторая форма из-за двоичной
  // дроби иногда даёт 3.0000000000000004 вместо ровной тройки, и округление
  // вверх приписывает покупателю лишний рубль. Сервер считает так же.
  const finalPrice = promoOk
    ? Math.max(cartTotal - Math.ceil(promoState.discountByn), 0)
    : cartTotal;
  const discount = cartTotal - finalPrice;

  // Баллы: 10 баллов = 1 BYN, до 25 % заказа. Это расчёт для показа —
  // сервер считает заново и сам урежет списание до допустимого.
  const perByn = loyalty?.points_per_byn ?? 10;
  const pointsLimit = loyalty ? spendLimit(loyalty, cartTotal) : 0;
  const pointsUsed = usePoints ? pointsLimit : 0;
  // Итог к оплате — с копейками, если списаны баллы
  const payTotal = Math.round((finalPrice - pointsUsed / perByn) * 100) / 100;
  const payment = paymentCurrency !== 'BYN' && rates?.foreign_orders_enabled ? {
    payment_currency: paymentCurrency,
    expected_amount_minor: convertedMinor(payTotal, rates.rates[paymentCurrency], rates.fee_basis_points),
  } : undefined;
  const waitingForPayment = paymentCurrency !== 'BYN' && !payment;
  const payLabel = payment
    ? formatForeignMinor(payment.expected_amount_minor, payment.payment_currency)
    : waitingForPayment ? '—' : `${formatSum(payTotal)} BYN`;
  const pointsEarn = earnPoints(payTotal, loyalty?.earn_step_byn ?? 10);
  const welcomeLocked =
    !!loyalty && loyalty.welcome_left > 0 && cartTotal < (loyalty.welcome_min_order_byn ?? 0);

  // Вопрос про аккаунт PlayStation — только если в корзине есть что-то для
  // PlayStation. У Game Pass способ выдачи выбран ещё на странице подписки:
  // «на мой аккаунт» просит email Microsoft, «новый аккаунт» — ничего.
  const xboxOffers = items.flatMap((i) => {
    const o = gamePassOfferById(i.product_id);
    return o ? [o] : [];
  });
  const steamItemRegions = items.flatMap((i) => {
    const r = steamRegionByProductId(i.product_id);
    return r ? [r.label] : [];
  });
  const steamCount = steamItemRegions.length;
  // Регионы кошельков через запятую: в корзине их может быть несколько
  const steamRegions = Array.from(new Set(steamItemRegions)).join(', ');
  // Steam — не PlayStation: аккаунт PS про него не спрашиваем.
  const needsPsAccount = items.length > xboxOffers.length + steamCount;
  const xboxOwn = xboxOffers.some((o) => o.account === 'own');
  const xboxNew = xboxOffers.some((o) => o.account === 'new');
  const psAccountOk =
    !needsPsAccount || (hasAccount !== null && (hasAccount === false || !!psEmail.trim()));
  const msAccountOk = !xboxOwn || !!msEmail.trim();
  const steamOk = steamCount === 0 || steamLogin.trim().length >= 3;

  const canSubmit =
    nameOk &&
    contactCheck.ok &&
    psAccountOk &&
    msAccountOk &&
    steamOk &&
    !waitingForPayment &&
    // Пока код проверяется, итог на экране ещё не окончательный — не даём
    // отправить заказ с суммой, которая через полсекунды изменится.
    // Со списанием баллов промокод не участвует — ждать нечего.
    (usePoints || promoState.status !== 'checking');

  // Короткая подсказка «чего не хватает» — для закреплённой кнопки, где полей
  // формы под рукой нет.
  const submitHint = !nameOk
    ? 'Укажите имя'
    : !contactCheck.ok
      ? !method ? 'Выберите способ связи' : method === 'telegram' ? 'Укажите ник Telegram' : 'Укажите номер телефона'
      : needsPsAccount && hasAccount === null
        ? 'Выберите: есть аккаунт или нужен новый'
        : needsPsAccount && hasAccount && !psEmail.trim()
          ? 'Укажите email аккаунта PlayStation'
          : !msAccountOk
            ? 'Укажите email аккаунта Microsoft'
            : !steamOk
              ? 'Укажите логин Steam'
            : promoState.status === 'checking'
            ? 'Проверяем промокод…'
            : '';

  // Высота закреплённой панели — Chat FAB поднимается на неё (см. SupportChat).
  // Та же переменная, что использует sticky-CTA на странице товара.
  useEffect(() => {
    const el = document.documentElement;
    if (status === 'success' || status === 'fallback') {
      el.style.removeProperty('--pdp-cta-h');
      return;
    }
    el.style.setProperty('--pdp-cta-h', '4.5rem');
    return () => {
      el.style.removeProperty('--pdp-cta-h');
    };
  }, [status]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    setStatus('loading');
    setError('');

    // Ответ может не прийти вовсе: сеть в метро, спящий сервер. Без предела
    // ожидания кнопка остаётся в «Отправляем...» навсегда, и покупатель либо
    // уходит, либо жмёт ещё раз и создаёт второй заказ.
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 20_000);

    try {
      // Алиасы (PLUS5, LEVEL5): выданный сервером код живёт сутки. Если
      // покупатель долго заполнял форму, код мог истечь — перед отправкой
      // проверяем и при необходимости берём свежий, иначе заказ уйдёт без
      // скидки. Если скидка не применима (например, LEVEL5 при подписке в
      // корзине) — реальный код не отправляем вовсе.
      let codeToSend = promoOk ? promoRealCode : null;
      if (promoRealCode && !usePoints) {
        try {
          const still = await checkPromo(promoRealCode, buildPromoItems(), ctl.signal);
          if (!still.valid) {
            const fresh = await issueCartPromo();
            codeToSend = fresh.code;
          }
        } catch {
          // Проверка не удалась — отправляем как есть: решает сервер,
          // а менеджер видит сумму со скидкой в комментарии ниже.
        }
      }

      const ga4 = await getGa4PurchaseContext();
      const created = await createWebOrder({
        items: items.map((i) => ({
          product_id: i.product_id,
          edition_id: i.edition_id,
          qty: i.qty,
        })),
        name: name.trim(),
        // Отправляем приведённый вид: +375291234567 или @username. Менеджер
        // получает контакт в одном формате, а не как покупатель его набрал.
        contact: contactCheck.normalized || contact.trim(),
        // Если промокод применён — дублируем скидку в комментарий: менеджер
        // видит и процент, и итоговую сумму прямо в сообщении о заказе,
        // даже если что-то пойдёт не так на стороне сервера.
        comment:
          [
            method ? `Способ связи: ${CONTACT_LABELS[method]}` : '',
            // Данные для Xbox — в комментарий: поля ps_email у заказа одно,
            // и менеджер должен видеть, к какому аккаунту что относится.
            xboxOwn ? `Xbox Game Pass: на аккаунт Microsoft ${msEmail.trim()}` : '',
            xboxNew ? 'Xbox Game Pass: нужен новый аккаунт Microsoft' : '',
            // Логин Steam — в комментарий, как и данные Xbox: у заказа нет
            // отдельного поля, а менеджеру он нужен сразу.
            steamCount > 0
              ? `Steam: пополнить логин ${steamLogin.trim()} (кошелёк: ${steamRegions})`
              : '',
            comment.trim(),
            promoOk
              ? `Промокод ${promoCode} (−${promoState.percent}%): итог со скидкой ${finalPrice} BYN вместо ${cartTotal} BYN`
              : '',
          ]
            .filter(Boolean)
            .join(' | ') || undefined,
        region: getClientRegion(),
        account_type: (needsPsAccount ? hasAccount : xboxOwn || steamCount > 0) ? 'my_account' : 'no_account',
        ps_email: needsPsAccount && hasAccount ? psEmail.trim() : undefined,
        ps_password: needsPsAccount && hasAccount ? psPassword : undefined,
        // При алиасе (PLUS5, LEVEL5) уходит настоящий код, выданный
        // сервером, — само слово-алиас серверу неизвестно.
        // Баллы и промокод не суммируются: со списанием баллов код не отправляем
        promo_code: usePoints ? undefined : codeToSend ?? (promoCode || undefined),
        points_to_spend: pointsUsed || undefined,
        // Источник визита: UTM / referrer, сохранённые при заходе на сайт
        attribution: getAttribution(),
        ...(ga4 ? { ga4 } : {}),
      }, ctl.signal, tgSession, payment);
      if (payment && !created.payment_quote) {
        setError('Не получена сумма валютного заказа. Напишите менеджеру, чтобы проверить заказ.');
        setStatus('error');
        return;
      }
      setConfirmedPayment(created.payment_quote ?? null);
      setOrderId(created.order_id ?? null);
      // Страховка: код ушёл в заказ, а сервер скидку не посчитал
      // (promo_percent в ответе нулевой) — не притворяемся, что всё хорошо.
      if (codeToSend && !created.promo_percent) setPromoNotApplied(true);
      // Порядок важен: сначала сообщаем странице, потом чистим корзину.
      // Оба обновления попадут в один проход React, страница уже будет знать,
      // что заказ оформлен, и не подменит форму экраном «Корзина пуста».
      onOrdered?.();
      clearCart();
      clearPromo();
      // PLUS5 — одна покупка: после успешного заказа алиас для этого
      // браузера больше не срабатывает. LEVEL5 многоразовый, не помечаем.
      if (promoRealCode && promoCode === PLUS5_CODE && !usePoints) markPlus5Used();
      setStatus('success');
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      if ((err as Error)?.name === 'AbortError') {
        // Ждали 20 секунд и не дождались. Дошёл заказ или нет — мы не знаем,
        // поэтому не зовём повторить вслепую, а ведём к менеджеру.
        setError(
          'Сервер не ответил. Напишите менеджеру в Telegram — он проверит, дошёл ли заказ.'
        );
        setStatus('error');
      } else if (payment && status === 409) {
        requestRates();
        setError((err as Error).message);
        setStatus('error');
      } else if (payment && (status === 404 || status === 405 || status === 503)) {
        setError('Заказ в выбранной валюте временно недоступен. Можно выбрать BYN.');
        setStatus('error');
      } else if (
        (status === 401 || status === 409 || (status === 400 && pointsUsed > 0)) &&
        (err as Error).message
      ) {
        // Баллы: вход истёк, баланс изменился, промокод вместе с баллами —
        // сервер сам объясняет, что не так.
        setError((err as Error).message);
        setStatus('error');
      } else if (status === 404 || status === 405) {
        // Endpoint not deployed yet — show Telegram fallback
        setStatus('fallback');
      } else {
        setError('Произошла ошибка. Попробуйте ещё раз или напишите в Telegram.');
        setStatus('error');
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (status === 'success') {
    return (
      <div className="py-8 text-center">
        <CheckCircle className="mx-auto mb-4 h-14 w-14 text-accent" />
        <h2 className="mb-2 text-xl font-bold">Заказ принят!</h2>
        {orderId !== null && (
          <p className="mb-2 font-semibold text-text-primary">
            Номер заказа: <span className="text-accent">№{orderId}</span>
          </p>
        )}
        {confirmedPayment && (
          <p className="mb-2 font-semibold text-text-primary">
            К оплате {formatForeignMinor(confirmedPayment.amount_minor, confirmedPayment.currency)} с комиссией{' '}
            {formatFee(confirmedPayment.fee_basis_points)}
          </p>
        )}
        <p className="mx-auto mb-6 max-w-sm text-sm text-text-secondary">
          Менеджер свяжется с вами в ближайшее время для подтверждения заказа и оплаты.
          {orderId !== null && ' Номер заказа пригодится, если захотите уточнить статус.'}
        </p>
        {promoNotApplied && (
          <p className="mx-auto mb-6 max-w-md rounded-card border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-400">
            Промокод не применился автоматически — не переживайте: менеджер
            видит сумму со скидкой в комментарии к заказу и пересчитает цену.
          </p>
        )}
        <a
          href={getManagerLink()}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
          Написать менеджеру
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    );
  }

  if (status === 'fallback') {
    const orderSummary = items
      .map((i) => `${i.title}${i.edition_name ? ` (${i.edition_name})` : ''} × ${i.qty}`)
      .join('\n');
    const tgLink = getManagerLink(
      `Заказ:\n${orderSummary}\n\nИмя: ${name}\nСпособ связи: ${method ? CONTACT_LABELS[method] : 'Не выбран'}\nКонтакт: ${contactCheck.normalized || contact}${comment ? `\nКомментарий: ${comment}` : ''}`
    );

    return (
      <div className="py-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-card bg-brand-gradient">
          <svg className="h-7 w-7 text-white" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.447 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.333-.373-.12L7.196 13.98l-2.948-.924c-.64-.203-.653-.64.136-.954l11.52-4.44c.534-.194 1.003.13.99.559z" />
          </svg>
        </div>
        <h2 className="mb-2 text-xl font-bold">Оформить через Telegram</h2>
        <p className="mx-auto mb-6 max-w-sm text-sm text-text-secondary">
          Нажмите кнопку ниже — мы предзаполним сообщение с вашим заказом, остаётся только отправить.
        </p>
        <a href={tgLink} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          Отправить заказ менеджеру
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    );
  }

  return (
    <>
      <form id={FORM_ID} onSubmit={handleSubmit} className="space-y-6">
        <h2 className="text-lg font-bold">Оформление заказа</h2>

        {/* Контакты */}
        <div className="space-y-4">
          <p className="text-2xs font-semibold uppercase tracking-wider text-text-secondary">
            Контакты
          </p>

          <div>
            <label htmlFor="of-name" className="mb-1.5 block text-sm font-medium text-text-secondary">
              Ваше имя <span className="text-accent">*</span>
            </label>
            <input
              id="of-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Иван"
              aria-invalid={!!nameError}
              aria-describedby={nameError ? 'of-name-err' : undefined}
              className={clsx(
                inputBase,
                nameError ? 'border-red-400/60 focus:border-red-400' : 'border-border focus:border-accent/50'
              )}
            />
            {nameError && (
              <p id="of-name-err" className="mt-1 text-xs text-red-400">
                {nameError}
              </p>
            )}
          </div>

          <fieldset className="space-y-2.5">
            <legend className="mb-1.5 block text-sm font-medium text-text-secondary">Удобный способ связи <span className="text-accent">*</span></legend>
            <div className="grid grid-cols-2 gap-2">
              {([{id:'phone',label:'Звонок по телефону'},{id:'messenger',label:'Мессенджер'}] as const).map(option => (
                <button key={option.id} type="button" aria-pressed={channel === option.id} onClick={() => chooseContact(option.id)}
                  className={clsx('min-h-[48px] rounded-lg border px-2 py-2 text-sm font-medium transition-colors flex items-center justify-center gap-2',channel === option.id ? 'border-accent bg-accent/10 text-accent' : 'border-border bg-bg-card text-text-secondary')}>
                  {option.id === 'phone' ? <Phone aria-hidden="true" className="w-5 h-5 shrink-0" /> : <MessageCircle aria-hidden="true" className="w-5 h-5 shrink-0" />}
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
            {channel === 'messenger' && (
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Выберите мессенджер">
                {([{id:'telegram',label:'Telegram'},{id:'viber',label:'Viber'}] as const).map(option => (
                  <button key={option.id} type="button" aria-pressed={messenger === option.id} onClick={() => chooseMessenger(option.id)}
                    className={clsx('min-h-[48px] rounded-lg border px-2 py-2 text-sm font-medium transition-colors flex items-center justify-center gap-2',messenger === option.id ? 'border-accent bg-accent/10 text-accent' : 'border-border bg-bg-card text-text-secondary')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/images/contact/${option.id}.svg`} alt="" width={24} height={24} className="w-6 h-6 shrink-0" />
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            )}
            {method && (
              <div>
                <label htmlFor="of-contact" className="mb-1.5 block text-sm font-medium text-text-secondary">
                  {method === 'telegram' ? 'Ник в Telegram' : method === 'viber' ? 'Номер телефона в Viber' : 'Номер телефона'} <span className="text-accent">*</span>
                </label>
                <input id="of-contact" type={method === 'telegram' ? 'text' : 'tel'}
                  autoComplete={method === 'telegram' ? 'off' : 'tel'}
                  autoCapitalize="none" value={contact} onChange={e => setContact(e.target.value)}
                  onBlur={() => setContactTouched(true)} required
                  placeholder={method === 'telegram' ? '@username' : '+375XXXXXXXXX'}
                  aria-invalid={!!contactError} aria-describedby="of-contact-hint"
                  className={clsx(inputBase,contactError ? 'border-red-400/60 focus:border-red-400' : 'border-border focus:border-accent/50')} />
                <p id="of-contact-hint" className="mt-1 text-xs" aria-live="polite">
                  {contactError ? <span className="text-red-400">{contactError}</span> :
                    contactCheck.ok ? <span className="text-accent">{CONTACT_LABELS[method]}: {contactCheck.normalized}</span> :
                    <span className="text-text-secondary">{method === 'telegram' ? 'Менеджер напишет вам в Telegram. Можно указать ссылку на профиль.' : method === 'viber' ? 'Укажите номер, на который зарегистрирован Viber.' : 'Менеджер позвонит вам по этому номеру.'}</span>}
                </p>
              </div>
            )}
          </fieldset>
        </div>

        {/* Аккаунт PlayStation */}
        {needsPsAccount && (
        <div className="space-y-3 border-t border-border pt-5">
          <p className="text-2xs font-semibold uppercase tracking-wider text-text-secondary">
            Аккаунт PlayStation <span className="text-accent">*</span>
          </p>

          <div
            role="radiogroup"
            aria-label="Тип аккаунта PlayStation"
            className="grid grid-cols-2 gap-2"
          >
            {[
              { value: true, label: 'У меня есть аккаунт' },
              { value: false, label: 'Нужен новый аккаунт' },
            ].map((o) => (
              <label key={String(o.value)} className="cursor-pointer">
                <input
                  type="radio"
                  name="account_type"
                  className="peer sr-only"
                  checked={hasAccount === o.value}
                  onChange={() => setHasAccount(o.value)}
                />
                <span className="flex min-h-[44px] items-center justify-center rounded-control border border-border bg-surface-2 px-3 text-center text-sm font-medium text-text-secondary transition-colors peer-checked:border-accent peer-checked:bg-accent/10 peer-checked:text-text-primary peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                  {o.label}
                </span>
              </label>
            ))}
          </div>

          {hasAccount === true && (
            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor="of-email"
                  className="mb-1.5 block text-sm font-medium text-text-secondary"
                >
                  Email от аккаунта PS <span className="text-accent">*</span>
                </label>
                <input
                  id="of-email"
                  type="email"
                  value={psEmail}
                  onChange={(e) => setPsEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className={clsx(inputBase, 'border-border focus:border-accent/50')}
                />
              </div>
              <p className="rounded-control border border-border bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-text-secondary">
                Пароль вводить здесь не нужно. Данные для входа в аккаунт вы передадите
                менеджеру в переписке уже после оформления заказа.
              </p>
            </div>
          )}

          {hasAccount === false && (
            <p className="rounded-control border border-border bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-text-secondary">
              Создадим для вас новый аккаунт и передадим данные вместе с игрой.
            </p>
          )}
        </div>
        )}

        {/* Аккаунт Microsoft — для Game Pass */}
        {xboxOffers.length > 0 && (
          <div className="space-y-3 border-t border-border pt-5">
            <p className="text-2xs font-semibold uppercase tracking-wider text-text-secondary">
              Аккаунт Microsoft (Xbox){xboxOwn && <span className="text-accent"> *</span>}
            </p>
            {xboxOwn && (
              <div className="space-y-2.5">
                <div>
                  <label
                    htmlFor="of-ms-email"
                    className="mb-1.5 block text-sm font-medium text-text-secondary"
                  >
                    Email аккаунта Microsoft <span className="text-accent">*</span>
                  </label>
                  <input
                    id="of-ms-email"
                    type="email"
                    value={msEmail}
                    onChange={(e) => setMsEmail(e.target.value)}
                    required
                    placeholder="you@outlook.com"
                    className={clsx(inputBase, 'border-border focus:border-accent/50')}
                  />
                </div>
                <p className="rounded-control border border-border bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-text-secondary">
                  Пароль вводить здесь не нужно — передадите его менеджеру в переписке.
                  На аккаунте не должно быть активной подписки Game Pass.
                </p>
              </div>
            )}
            {xboxNew && (
              <p className="rounded-control border border-border bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-text-secondary">
                Для Game Pass на новый аккаунт создадим аккаунт Microsoft с подпиской и
                передадим вам данные для входа.
              </p>
            )}
          </div>
        )}

        {/* Аккаунт Steam — для пополнения по логину */}
        {steamCount > 0 && (
          <div className="space-y-3 border-t border-border pt-5">
            <p className="text-2xs font-semibold uppercase tracking-wider text-text-secondary">
              Аккаунт Steam<span className="text-accent"> *</span>
            </p>
            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor="of-steam-login"
                  className="mb-1.5 block text-sm font-medium text-text-secondary"
                >
                  Логин Steam <span className="text-accent">*</span>
                </label>
                <input
                  id="of-steam-login"
                  type="text"
                  value={steamLogin}
                  onChange={(e) => setSteamLogin(e.target.value)}
                  required
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder="Имя аккаунта, которым вы входите в Steam"
                  className={clsx(inputBase, 'border-border focus:border-accent/50')}
                />
              </div>
              <p className="rounded-control border border-border bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-text-secondary">
                Нужен только логин — это имя аккаунта для входа, а не имя профиля и не email.
                Пароль и код Steam Guard вводить не нужно, их у вас никто не попросит.
              </p>
            </div>
          </div>
        )}

        {/* Баллы лояльности */}
        <div className="space-y-3 border-t border-border pt-5">
          <p className="text-2xs font-semibold uppercase tracking-wider text-text-secondary">
            Баллы
          </p>
          {!tgUser ? (
            <div className="rounded-card border border-accent/30 bg-surface-2 p-4">
              <p className="mb-3 text-sm leading-relaxed text-text-primary">
                Войдите через Telegram —{' '}
                {pointsEarn > 0
                  ? `получите +${pointsEarn} ${pluralPoints(pointsEarn)} за этот заказ`
                  : 'копите баллы за покупки'}
                . Новым клиентам — 50 стартовых баллов. Баланс общий с нашим ботом.
              </p>
              <TelegramLoginButton />
            </div>
          ) : loyalty ? (
            <div className="rounded-card border border-border bg-surface-2 p-4 text-sm">
              <p>
                У вас <b>{loyalty.balance} {pluralPoints(loyalty.balance)}</b>
                <span className="text-text-secondary"> = {pointsToByn(loyalty.balance, perByn)} BYN</span>
              </p>
              {pointsLimit > 0 && (
                <label className="mt-3 flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={usePoints}
                    onChange={(e) => setUsePoints(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
                  />
                  <span>
                    Списать {pointsLimit} {pluralPoints(pointsLimit)} (−{pointsToByn(pointsLimit, perByn)} BYN)
                  </span>
                </label>
              )}
              {usePoints && promoCode && (
                <p className="mt-2 text-xs text-text-secondary">
                  Промокод не применяется вместе с баллами
                </p>
              )}
              {welcomeLocked && (
                <p className="mt-2 text-xs text-text-secondary">
                  Стартовые {loyalty.welcome_left} {pluralPoints(loyalty.welcome_left)} можно потратить в
                  заказе от {loyalty.welcome_min_order_byn} BYN
                </p>
              )}
              {pointsEarn > 0 && (
                <p className="mt-2 text-xs text-accent">
                  За этот заказ начислим +{pointsEarn} {pluralPoints(pointsEarn)} после оплаты
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-text-secondary">Загружаем баланс…</p>
          )}
        </div>

        {/* Промокод и комментарий */}
        <div className="space-y-4 border-t border-border pt-5">
          <p className="text-2xs font-semibold uppercase tracking-wider text-text-secondary">
            Промокод и комментарий
          </p>

          <div>
            <label
              htmlFor="of-promo"
              className="mb-1.5 block text-sm font-medium text-text-secondary"
            >
              Промокод
            </label>
            <input
              id="of-promo"
              type="text"
              value={promo}
              onChange={(e) => setPromo(e.target.value.toUpperCase())}
              disabled={usePoints}
              placeholder={usePoints ? 'Недоступен: вы списываете баллы' : 'Если есть'}
              aria-describedby="of-promo-hint"
              className={clsx(inputBase, 'border-border focus:border-accent/50')}
            />
            <p id="of-promo-hint" className="mt-1 text-xs" aria-live="polite">
              {promoState.status === 'idle' && !promoCode && (plus5Active() || level5Active()) && (
                <span className="text-text-secondary">
                  {plus5Active() && (
                    <>
                      <span className="font-semibold text-accent">PLUS5</span> — скидка 5 % на
                      первую покупку.{' '}
                    </>
                  )}
                  {level5Active() && (
                    <>
                      <span className="font-semibold text-accent">LEVEL5</span> — скидка 5 % на
                      игры до 4 сентября
                    </>
                  )}
                </span>
              )}
              {promoState.status !== 'idle' && (
                <span
                  className={
                    promoState.status === 'ok' ? 'text-accent' : 'text-text-secondary'
                  }
                >
                  {promoState.status === 'checking' && 'Проверяем код…'}
                  {promoState.status === 'ok' &&
                    (promoRealCode
                      ? `Промокод ${promoCode} — скидка ${promoState.percent} % применена`
                      : `Скидка ${promoState.percent} % применена`)}
                  {promoState.status === 'bad' &&
                    `Код не применён${promoState.reason ? `: ${promoState.reason}` : ''}`}
                </span>
              )}
            </p>
          </div>

          <div>
            <label
              htmlFor="of-comment"
              className="mb-1.5 block text-sm font-medium text-text-secondary"
            >
              Комментарий (необязательно)
            </label>
            <textarea
              id="of-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="Уточнения по заказу…"
              className={clsx(inputBase, 'resize-none border-border focus:border-accent/50')}
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-control border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-400"
          >
            {error}
          </p>
        )}

        {/* Итого + основное действие */}
        <div className="space-y-3 border-t border-border pt-4">
          <label className="block text-sm text-text-secondary" htmlFor="payment-currency">
            Валюта оплаты
          </label>
          <select
            id="payment-currency"
            value={paymentCurrency}
            disabled={status === 'loading'}
            className={inputBase}
            onChange={(event) => {
              const next = event.target.value;
              if (!isCurrency(next)) return;
              setPaymentCurrency(next);
              setError('');
              if (next !== 'BYN' && !rates) requestRates();
            }}
          >
            {currencies.map((currency) => (
              <option key={currency} value={currency} disabled={currency !== 'BYN' && rates?.foreign_orders_enabled === false}>
                {currency} · {currencyNames[currency]}
              </option>
            ))}
          </select>
          {waitingForPayment && (
            <p role="status" className="text-xs text-text-secondary">
              {rates?.foreign_orders_enabled === false
                ? 'Приём заказов в RUB и USD пока недоступен. Выберите BYN.'
                : unavailable ? 'Курс временно недоступен. Выберите BYN или попробуйте позже.' : 'Загружаем официальный курс…'}
            </p>
          )}
          {discount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-text-secondary">Скидка по промокоду</span>
              <span className="font-medium text-accent">−{discount} BYN</span>
            </div>
          )}
          {pointsUsed > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-text-secondary">Оплата баллами</span>
              <span className="font-medium text-accent">−{formatSum(pointsUsed / perByn)} BYN</span>
            </div>
          )}
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-text-secondary">Итого к оплате</span>
            <span className="text-xl font-extrabold tracking-tight text-text-primary" aria-live="polite">
              {payLabel}
            </span>
          </div>
          {payment && rates && (
            <p className="text-xs text-text-secondary">
              Товары после скидок — {formatSum(payTotal)} BYN. В итог включена комиссия{' '}
              {formatFee(rates.fee_basis_points)}. Пересчёт по{' '}
              <a href="https://myfin.by/bank/kursy_valjut_nbrb" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                курсу НБРБ на Myfin
              </a>.
            </p>
          )}

          <button
            type="submit"
            disabled={status === 'loading' || !canSubmit}
            className="btn btn-primary btn-block"
          >
            {status === 'loading' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Отправляем…
              </>
            ) : (
              waitingForPayment ? 'Оформить заказ' : `Оформить заказ · ${payLabel}`
            )}
          </button>

          <p className="text-center text-xs text-text-secondary">
            Оплата — после того, как менеджер подтвердит заказ
          </p>
          {/* Момент принятия оферты — у кнопки, а не в подвале. */}
          <p className="text-center text-xs leading-relaxed text-text-secondary">
            Оформляя заказ, вы принимаете{' '}
            <Link href="/offer" className="text-accent hover:underline">
              публичную оферту
            </Link>{' '}
            и соглашаетесь с{' '}
            <Link href="/privacy" className="text-accent hover:underline">
              политикой конфиденциальности
            </Link>
          </p>
        </div>
      </form>

      {/* Мобильная закреплённая панель оформления.
          Портал в body: страница корзины внутри motion.div из template.tsx
          (transform ломает fixed). Кнопка сабмитит форму через form=…
          Экраны успеха/фолбэка сюда не доходят — они выходят раньше по return. */}
      {mounted &&
        createPortal(
          <div
            className="md:hidden fixed inset-x-0 z-40 border-t border-border bg-surface-1/95 backdrop-blur-xl"
            style={{ bottom: 'calc(var(--mobile-nav-h) + env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <span
                  className="text-base font-extrabold tracking-tight text-text-primary"
                  aria-live="polite"
                >
                  {payLabel}
                </span>
                {paymentCurrency === 'BYN' && (discount > 0 || pointsUsed > 0) && (
                  <span className="ml-2 text-xs text-text-muted line-through">{cartTotal} BYN</span>
                )}
                {!canSubmit && status !== 'loading' && submitHint && (
                  <span className="block text-2xs leading-tight text-text-secondary" aria-live="polite">
                    {submitHint}
                  </span>
                )}
              </div>
              <button
                type="submit"
                form={FORM_ID}
                disabled={status === 'loading' || !canSubmit}
                className="btn btn-primary btn-sm shrink-0 px-5"
              >
                {status === 'loading' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Отправляем…
                  </>
                ) : (
                  'Оформить заказ'
                )}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
