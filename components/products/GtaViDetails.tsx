import Link from 'next/link';
import { CurrencyPrice } from '@/components/currency/CurrencyPrice';
import { editionPrice, isPriceUsable } from '@/lib/catalog-seo';
import { GTA_VI_STANDARD_ID, GTA_VI_ULTIMATE_EXTRAS, GTA_VI_ULTIMATE_ID } from '@/lib/gta-vi-copy';
import { gamePath } from '@/lib/product-url';
import type { Region } from '@/lib/region';
import type { CatalogEdition } from '@/lib/types';

/**
 * Подробности о GTA 6 на двух её карточках: цена, состав, язык, место, диск.
 *
 * Обычная карточка отвечает на «купить GTA 6», «цена», «Минск». Ultimate —
 * только на запросы про Ultimate, поэтому тексты разные, а карточки ссылаются
 * друг на друга. Как покупать по шагам — в гайде, сюда его не дублируем.
 *
 * Цены берём из тех же изданий, что стоят у кнопки «Купить», чисел в тексте
 * нет. Источники фактов — в lib/gta-vi-copy.ts.
 */
interface Props {
  productId: number;
  editions: CatalogEdition[];
  region: Region;
}

const GUIDE = '/guides/kak-kupit-gta-6-v-belarusi';
const FACTS: [string, string][] = [
  ['Русский язык', 'Меню и субтитры на русском, озвучка английская.'],
  ['Консоль', 'Только PS5 и PS5 Pro. На PS4 игра не запустится.'],
  ['Место на консоли', 'До 212 ГБ, по данным Rockstar Games. Освободите его до загрузки.'],
  ['Диск', 'Мы продаём цифровую версию, диск для неё не нужен. В коробочном издании, с которым игра вышла, тоже лежит код, а не диск.'],
  ['Режим', 'Одиночная игра. Интернет нужен для загрузки, потом доступна автономная игра.'],
  ['Возраст', '18+'],
];

function priceOf(editions: CatalogEdition[], id: number): number | null {
  const ed = editions.find((e) => e.linked_product_id === id);
  return ed && isPriceUsable(ed) ? editionPrice(ed, 'UA') : null;
}

function Facts() {
  return (
    <dl className="mt-4 divide-y divide-border rounded-card border border-border bg-surface-1 px-4">
      {FACTS.map(([label, value]) => (
        <div key={label} className="py-3 sm:flex sm:gap-6">
          <dt className="text-sm font-medium text-text-primary sm:w-44 sm:shrink-0">{label}</dt>
          <dd className="mt-0.5 text-sm leading-relaxed text-text-secondary sm:mt-0">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const H2 = 'text-2xl font-bold';
const P = 'mt-3 text-sm leading-relaxed text-text-secondary sm:text-base';
const LINK = 'text-accent hover:underline';

export function GtaViDetails({ productId, editions, region }: Props) {
  if (productId !== GTA_VI_STANDARD_ID && productId !== GTA_VI_ULTIMATE_ID) return null;

  // Турецкому региону игру напрямую не продаём (TrTopupOffer), поэтому ни цен
  // в BYN, ни шагов покупки на украинский аккаунт там не показываем.
  const direct = region !== 'TR';
  const standard = direct ? priceOf(editions, GTA_VI_STANDARD_ID) : null;
  const ultimate = direct ? priceOf(editions, GTA_VI_ULTIMATE_ID) : null;

  if (productId === GTA_VI_ULTIMATE_ID) {
    return (
      <section className="mt-16 max-w-3xl space-y-10">
        <div>
          <h2 className={H2}>Что входит в GTA 6 Ultimate Edition</h2>
          <p className={P}>Полная игра Grand Theft Auto VI и дополнительные материалы. Новые бонусы ждут в каждой главе:</p>
          <ul className={`${P} list-disc space-y-1 pl-5`}>
            {GTA_VI_ULTIMATE_EXTRAS.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className={P}>
            {standard != null && ultimate != null && ultimate > standard && (
              <>Доплата к обычному изданию: <CurrencyPrice byn={ultimate - standard} />. </>
            )}
            Если бонусы не нужны, выбирайте обычную{' '}
            <Link href={gamePath(GTA_VI_STANDARD_ID, 'PS5')} className={LINK}>GTA 6 для PS5</Link>.
          </p>
        </div>
        <div>
          <h2 className={H2}>Язык, место и консоль</h2>
          <Facts />
          <p className={P}>
            Как проходит покупка: <Link href={GUIDE} className={LINK}>как купить GTA 6 в Беларуси на PS5</Link>.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-16 max-w-3xl space-y-10">
      {standard != null && (
        <div>
          <h2 className={H2}>Сколько стоит GTA 6 в Беларуси</h2>
          <p className={P}>
            GTA 6 для PS5 стоит <CurrencyPrice byn={standard} />
            {ultimate != null && <>, расширенное издание Ultimate — <CurrencyPrice byn={ultimate} /></>}
            . Это окончательная цена, без комиссий сверху.
          </p>
          <ul className={`${P} list-disc space-y-1 pl-5`}>
            <li><strong className="text-text-primary">Standard Edition:</strong> сама игра Grand Theft Auto VI.</li>
            <li>
              <Link href={gamePath(GTA_VI_ULTIMATE_ID, 'PS5')} className={LINK}>GTA 6 Ultimate Edition</Link>: игра и
              эксклюзивный транспорт, оружие, одежда и мастерские.
            </li>
          </ul>
        </div>
      )}
      <div>
        <h2 className={H2}>GTA 6 на PS5: язык, место и диск</h2>
        <Facts />
      </div>
      <div>
        <h2 className={H2}>Как купить ГТА 6 в Минске и других городах</h2>
        {direct && (
          <>
            <p className={P}>Игра цифровая, поэтому ехать за ней не нужно: порядок одинаковый по всей Беларуси.</p>
            <ol className={`${P} list-decimal space-y-1 pl-5`}>
              <li>Выберите издание и оформите заказ на сайте.</li>
              <li>Менеджер подтвердит заказ, после этого оплатите его картой или через ЕРИП.</li>
              <li>Игра появится в библиотеке вашего украинского аккаунта PlayStation. С 10:00 до 22:00 это обычно занимает около 30 минут.</li>
            </ol>
            <p className={P}>Нет украинского аккаунта? Создадим его за вас, при покупке от 50 BYN это бесплатно.</p>
          </>
        )}
        <p className={P}>
          Про аккаунт, регион и оплату подробнее:{' '}
          <Link href={GUIDE} className={LINK}>как купить GTA 6 в Беларуси на PS5</Link>.
        </p>
      </div>
    </section>
  );
}
