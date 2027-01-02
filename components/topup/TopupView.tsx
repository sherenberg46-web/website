import { jsonLd } from '@/lib/json-ld';
import Link from 'next/link';
import { getProducts, getManagerLink } from '@/lib/api';
import { getSiteUrl } from '@/lib/site-url';
import { COMPANY } from '@/lib/company';
import { topupFaq, topupFaqJsonLd } from '@/lib/topup-faq';
import { TopupTabs, type TopupSection } from '@/components/topup/TopupTabs';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { DataError } from '@/components/ui/DataError';
import { TOPUP_LANDINGS, type TopupLandingSlug } from '@/lib/topup-landing';

// Регионы различаем по валюте в названии (в базе у всех топапов region=UA).
// Русские названия — основной каталог; английские дубли (PSN Poland 50 PLN) не включаем.
function isUA(t: string) {
  return t.includes('гривен') || t.includes('грн') || t.includes('store ua');
}
function isTR(t: string) {
  return t.includes('store tl') || t.includes('лир');
}
function isPL(t: string) {
  return t.includes('злот');
}
function isIN(t: string) {
  return t.includes('рупи');
}

export async function TopupView({ searchParams, landing }: { searchParams: Record<string, string | string[] | undefined>; landing?: TopupLandingSlug }) {
  const local = landing ? TOPUP_LANDINGS[landing] : undefined;
  const faq = topupFaq(local?.code);
  // Общая страница рассказывает про оба способа, страница региона — про свой.
  const showManager = !local || local.code === 'UA';
  const showCode = !local || local.code !== 'UA';
  const result = await getProducts({ product_type: 'topup', limit: 100 }).then(products => Array.isArray(products) ? products : null).catch(() => null);
  const all = result ?? [];
  const byPrice = (a: { price_byn: number | null }, b: { price_byn: number | null }) =>
    (a.price_byn ?? 0) - (b.price_byn ?? 0);
  const pick = (fn: (t: string) => boolean) =>
    all.filter((p) => fn(p.title.toLowerCase())).sort(byPrice);

  const sections: TopupSection[] = [
    {
      code: 'UA',
      title: 'Украина',
      currency: 'грн',
      note: 'Пополнение в гривнах — для аккаунтов региона Украина. Зачисляет менеджер через вход в аккаунт',
      products: pick(isUA),
    },
    {
      code: 'TR',
      title: 'Турция',
      currency: 'лир',
      note: 'Карты пополнения в лирах — для аккаунтов региона Турция. Пришлём код, пароль не нужен',
      products: pick(isTR),
    },
    {
      code: 'PL',
      title: 'Польша',
      currency: 'зл',
      note: 'Карты пополнения в злотых — для аккаунтов региона Польша. Пришлём код, пароль не нужен',
      products: pick(isPL),
    },
    {
      code: 'IN',
      title: 'Индия',
      currency: '₹',
      note: 'Карты пополнения в рупиях — для аккаунтов региона Индия. Пришлём код, пароль не нужен',
      products: pick(isIN),
    },
  ];

  const siteUrl = getSiteUrl();

  const breadcrumbsLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Пополнение кошелька', item: `${siteUrl}/topup` },
      ...(local ? [{ '@type': 'ListItem', position: 3, name: local.country, item: `${siteUrl}/topup/${landing}` }] : []),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbsLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(topupFaqJsonLd(faq)) }}
      />

      <div className="max-w-5xl mx-auto px-4 py-8">
        <ScrollReveal>
          <div className="mb-5 md:mb-10 text-center">
            <p className="text-accent text-sm font-semibold uppercase tracking-widest mb-3">
              Кошелёк PSN
            </p>
            <h1 className="text-2xl md:text-5xl font-bold tracking-tight mb-2 md:mb-4">
              {local ? `Пополнение PSN — ${local.country} в Беларуси` : 'Пополнение кошелька PSN в Беларуси'}
            </h1>
            <p className="text-text-secondary max-w-xl mx-auto">
              {!local
                ? 'Деньги на кошелёк PlayStation Store — и покупайте что угодно сами, по региональным ценам. Оплата в белорусских рублях. Украинский аккаунт пополняет менеджер, для других регионов код приходит в Telegram.'
                : local.code === 'UA'
                  ? 'Пополнение украинского PlayStation Store в гривнах (UAH). Выберите сумму и оплатите в BYN. Менеджер войдёт в ваш аккаунт и зачислит деньги на кошелёк.'
                  : `Коды пополнения ${local.account} PlayStation Store в ${local.currency} (${local.iso}). Выберите номинал для своего аккаунта и оплатите в BYN.`}
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal>
          {result === null ? <DataError title="Не удалось загрузить карты пополнения" message="Каталог временно не ответил. Обновите страницу и попробуйте снова." /> : <TopupTabs sections={local ? sections.filter(s=>s.code===local.code) : sections} preferredRegion={local?.code ?? (searchParams.region === 'TR' ? 'TR' : undefined)} />}
        </ScrollReveal>

        {local && <section className="mt-8 prose-dark"><h2>Пополнение кошелька {local.account} аккаунта PSN</h2><p>{local.tip}</p><p><Link href="/topup">Все регионы пополнения PSN</Link> · <Link href="/games/ps5">Игры PS5</Link></p></section>}
        <div className="mt-16 prose-dark">
          <h2>Зачем пополнять кошелёк</h2>
          <p>
            Готовый код на игру решает одну задачу — купить эту игру. Деньги на кошельке
            решают любую: подписка, дополнение, внутриигровая валюта, предзаказ, скидка,
            которую вы поймали ночью в распродаже. Всё, что продаётся в вашем регионе
            PlayStation Store, покупается с кошелька без посредника.
          </p>
          <p>
            Отдельно это удобно для покупок, которых нет в нашем каталоге: донат в
            конкретной игре, мелкие дополнения, сезонные пропуска.
          </p>

          <h2>Какой регион выбрать</h2>
          <p>
            Тот же, что у аккаунта, на котором будете тратить. Пополнение жёстко
            привязано к региону: гривны зачисляются только на украинский аккаунт, лиры —
            только на турецкий. На аккаунте другого региона код просто не примется.
          </p>
          <p>
            Проверить регион можно на консоли: <strong>Настройки → Пользователи и
            аккаунты → Аккаунт → Информация об аккаунте</strong>. Если аккаунта нужного
            региона ещё нет, как его завести — расписано в разделе{' '}
            <Link href="/how-to-buy">«Как купить»</Link>.
          </p>

          {showManager && (
            <>
              <h2>Как пополнить украинский аккаунт</h2>
              <p>
                Кошелёк в гривнах пополняет менеджер: он входит в ваш аккаунт, поэтому нужны
                почта и пароль от него. Код активировать не придётся.
              </p>
              <ol>
                <li>Выберите сумму и оформите заказ. Пароль в форму заказа вводить не нужно.</li>
                <li>Менеджер напишет вам, подтвердит заказ и пришлёт реквизиты на оплату.</li>
                <li>
                  Оплатите заказ и передайте менеджеру в переписке почту и пароль от аккаунта.
                </li>
                <li>Менеджер войдёт в аккаунт и зачислит сумму на кошелёк.</li>
              </ol>
              <p>
                <strong>Пароль передавайте только менеджеру</strong>, в Telegram это{' '}
                {COMPANY.telegramHandle}. Не пишите его в чат с консультантом на сайте и в
                комментарий к заказу. Перед передачей можно поставить временный пароль, а после
                пополнения сменить его.
              </p>
            </>
          )}

          {showCode && (
            <>
              <h2>{local ? 'Как активировать код' : 'Как активировать код: Турция, Польша, Индия'}</h2>
              <p>
                Код приходит в Telegram, вы активируете его сами. Пароль от аккаунта не нужен.
              </p>
              <ol>
                <li>Войдите на консоли под аккаунтом нужного региона.</li>
                <li>
                  Откройте PlayStation Store и выберите <strong>Активировать код</strong> в
                  меню профиля справа вверху.
                </li>
                <li>Введите код — сумма появится на кошельке сразу.</li>
              </ol>
              <p>
                Коды складываются: если нужной суммы нет в списке, активируйте несколько
                номиналов подряд на один кошелёк.
              </p>
            </>
          )}

          <h2>Что нужно знать заранее</h2>
          <p>
            Деньги на кошельке не сгорают — лежат, пока вы их не потратите. Но и обратно
            их не получить: вывести на карту, перевести на другой аккаунт или обменять на
            деньги нельзя. Это правило Sony, одинаковое для всех продавцов. Поэтому
            пополняйте на ту сумму, которую собираетесь потратить в этом регионе.
          </p>
        </div>

        <div className="mt-16">
          <h2 className="text-2xl font-bold mb-6">Частые вопросы</h2>
          <div className="space-y-4">
            {faq.map((item) => (
              <details
                key={item.q}
                className="bg-bg-card border border-border rounded-xl px-5 py-4 group"
              >
                <summary className="font-medium text-text-primary cursor-pointer list-none flex items-center justify-between gap-4">
                  {item.q}
                  <span className="text-accent shrink-0 transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="text-text-secondary text-sm mt-3 leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </div>

        <div className="mt-16 bg-bg-card border border-border rounded-2xl p-8 text-center">
          <p className="text-text-secondary mb-6">
            Не уверены, какой регион и номинал вам нужен? Напишите — подберём.
          </p>
          <a
            href={getManagerLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-accent hover:bg-accent-hover text-accent-contrast font-bold px-8 py-3.5 rounded-md transition-colors inline-block"
          >
            Написать менеджеру
          </a>
        </div>
      </div>
    </>
  );
}
