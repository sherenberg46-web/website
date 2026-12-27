import { CurrencyPrice } from '@/components/currency/CurrencyPrice';
import type { Metadata } from 'next';
import { jsonLd } from '@/lib/json-ld';
import Link from 'next/link';
import { getBanners, getProducts, getPopularProducts, getTelegramLink } from '@/lib/api';
import { faqJsonLd } from '@/lib/faq';
import { getRegion } from '@/lib/region-server';
import type { Banner, Product } from '@/lib/types';
import { HeroSlider } from '@/components/home/HeroSlider';
import { ProductCarousel } from '@/components/home/ProductCarousel';
import { FitImage } from '@/components/ui/FitImage';
import { normalizeImageUrl } from '@/lib/api';
import { gamePath } from '@/lib/product-url';
import { RecentlyViewed } from '@/components/home/RecentlyViewed';
import { Benefits } from '@/components/home/Benefits';
import { HowToBuy } from '@/components/home/HowToBuy';
import { FAQ } from '@/components/home/FAQ';
import { CategoryTiles } from '@/components/home/CategoryTiles';
import { MobilePlusChooser } from '@/components/home/MobilePlusChooser';
import { TrTopupNotice } from '@/components/products/TrTopupNotice';
import { SocialLinks, SocialQuickLinks } from '@/components/layout/SocialLinks';

// Регион берётся из cookie → страница рендерится динамически,
// данные при этом кэшируются на уровне fetch (revalidate в lib/api).
export const dynamic = 'force-dynamic';

// Главная — единственная страница без своих метаданных: заголовок и описание
// берутся из макета. Но каноничный адрес нужен и ей, иначе `/?region=UA`
// и `/?utm_source=...` для робота выглядят как отдельные главные страницы.
export const metadata: Metadata = {
  // Название магазина пишут в поиске и латиницей, и по-русски: «gamestore»,
  // «гейм стор», «геймстор бай». По Search Console (сен–дек 2026) главная по
  // ним стояла на 4–6 месте, а «гейм стор» при 106 показах не дал ни одного
  // клика. Русское написание в заголовке — прямой сигнал, что это мы.
  title: { absolute: 'Купить игры PS4 и PS5 в Беларуси — GAME STORE (Гейм Стор)' },
  description: 'Цифровые игры PlayStation, PS Plus и пополнение PSN в Беларуси. Цены в BYN, оплата удобным способом, гарантия магазина. Смотрите скидки и новинки.',
  alternates: { canonical: '/' },
};

function val<T>(r: PromiseSettledResult<T>, fallback: T): T {
  return r.status === 'fulfilled' ? r.value : fallback;
}

function isGtaBanner(b: { title: string; subtitle: string }) {
  return /(?:grand theft auto|gta)\s*(?:vi|6)(?![a-z0-9])/i.test(`${b.title ?? ''} ${b.subtitle ?? ''}`);
}

function pickGta(products: Product[]) {
  return products.find(p => {
    const title = p.title.replace(/[™®]/g, '').trim();
    return /^(?:grand theft auto vi|gta vi|gta 6)(?:\s*[:–-]?\s*standard edition)?$/i.test(title)
      && p.region === 'UA' && p.product_type === 'game' && !p.is_preorder
      && !!p.image_url && p.price_byn != null && p.price_byn > 0
      && /PS5/i.test(p.platform ?? '')
      && (!p.release_date || new Date(p.release_date).getTime() <= Date.now());
  });
}

export default async function HomePage() {
  const region = await getRegion();
  const isTR = region === 'TR';

  const empty: Product[] = [];
  const [bannersR, newGamesR, preordersR, top10R, onSaleR, popularR, gtaR] =
    await Promise.allSettled([
      getBanners(),
      // new_games всегда отдаёт UA-каталог (несёт цены обоих регионов) — как в Mini App
      getProducts(isTR ? { section: 'new', region, limit: 12 } : { task_type: 'new_games', limit: 12 }),
      getProducts({ task_type: 'preorders', region, limit: 12 }),
      getProducts({ section: 'top15', region, limit: 10 }),
      // Полка «Скидки» — от дорогих: иначе сортировка по размеру скидки
      // выцарапывала наверх игры по 10 BYN с −90 %.
      getProducts({ task_type: 'sales', sort: 'price_desc', region, limit: 12 }),
      getPopularProducts(20, region),
      isTR ? Promise.resolve(empty) : getProducts({ search: 'Grand Theft Auto VI', product_type: 'game', region: 'UA', limit: 30 }),
    ]);

  const allBanners = val<Banner[]>(bannersR, []);
  const banners = allBanners.filter(b => !isGtaBanner(b));
  const gta = isTR ? undefined : pickGta(val(gtaR, empty));
  const newGames = val(newGamesR, empty);
  const preorders = val(preordersR, empty);
  const top10 = val(top10R, empty);
  const onSale = val(onSaleR, empty);
  // Спрос: одинаковые названия из разных регионов схлопываем, а то, что уже
  // стоит в «Топ 10», из полки убираем — иначе две соседние карусели
  // показывают одни и те же игры.
  //
  // Фильтр по региону оставлен как страховка: сервер теперь отбирает регион
  // сам, но до его выката витрина не должна показывать турецкие карточки в
  // украинской полке.
  const seen = new Set<string>();
  const inTop = new Set(top10.map((p) => p.id));
  const popularOwn = val(popularR, empty)
    .filter((p) => p.region === region)
    .filter((p) => !inTop.has(p.id))
    .filter((p) => {
      const key = p.title.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 12);

  return (
    <>
      {/* Те же вопросы, что в блоке ниже, но в виде разметки: Google умеет
          разворачивать их прямо в выдаче под ссылкой на сайт. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(faqJsonLd()) }}
      />

      {/* Остальные акции сохраняются; GTA VI получает компактную карточку. */}
      {(banners.length > 0 || (!gta && allBanners.length === 0)) && <HeroSlider banners={banners} />}
      {gta && (
        <section className="max-w-7xl mx-auto px-4 pt-4" aria-label="Рекомендуемая игра">
          <Link href={gamePath(gta.id, gta.platform)} prefetch={false}
            className="flex w-full items-center gap-4 overflow-hidden rounded-xl border border-border bg-surface-1 p-3 transition-colors hover:border-accent lg:gap-0 lg:p-0">
            <div className="relative w-24 shrink-0 aspect-[2/3] overflow-hidden rounded-lg bg-surface-2 lg:h-[340px] lg:w-[55%] lg:aspect-auto lg:rounded-none">
              <FitImage src={normalizeImageUrl(gta.image_url)} alt={gta.title} className="absolute inset-0" sizes="(min-width: 1280px) 686px, (min-width: 1024px) 55vw, 96px" />
              {/* Десктоп: официальный широкий арт Rockstar. FitImage под ним
                  остаётся резервом при недоступности внешнего изображения. */}
              <div aria-hidden="true"
                className="pointer-events-none absolute inset-0 hidden bg-cover bg-[center_18%] lg:block"
                style={{ backgroundImage: 'url("https://www.rockstargames.com/VI/_next/static/media/Jason_and_Lucia_01_landscape.12x2gvspcm_3m.jpg?akim=1&imdensity=1&imwidth=3840")' }}
              />
            </div>
            <div className="min-w-0 flex-1 lg:px-10 lg:py-6">
              <p className="text-xs font-semibold text-accent lg:text-sm lg:uppercase lg:tracking-wider">Рекомендуемая игра</p>
              <p className="mt-1 text-lg font-bold text-text-primary lg:mt-3 lg:text-3xl">GTA 6 (Grand Theft Auto VI)</p>
              <p className="mt-1 text-sm text-text-secondary lg:mt-3 lg:text-lg">
                PS5{gta.price_byn != null && <> · <CurrencyPrice byn={gta.price_byn} /></>}
              </p>
              <span className="mt-3 inline-block font-semibold text-accent lg:mt-5 lg:rounded-lg lg:bg-accent lg:px-7 lg:py-3 lg:text-accent-contrast">Купить игру →</span>
            </div>
          </Link>
        </section>
      )}

      {/* Заголовок страницы, обещание и первичный CTA.
          У главной не было своего h1 вовсе: единственный h1 жил внутри
          баннера и менялся вместе со слайдом — для поисковика страница
          называлась то «GTA VI», то названием следующей акции. А покупатель,
          пришедший из выдачи, за первые секунды должен понять три вещи: что
          здесь продают, в чём платить и когда получит — и сразу иметь кнопку
          к товарам. Обещания те же, что дальше по странице, — расходиться им
          нельзя. */}
      <section className="max-w-7xl mx-auto px-4 pt-6 pb-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
          Цифровые игры PlayStation в Беларуси
        </h1>
        <p className="text-text-secondary mt-2 max-w-2xl">
          Игры PS4 и PS5, подписки PS Plus и пополнение кошелька PSN. Оплата в
          белорусских рублях, выдача обычно за 30 минут, гарантия на каждый заказ.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link href="/games" className="btn btn-primary">
            Смотреть каталог
          </Link>
          <Link href="/sale" className="btn btn-secondary">
            Скидки
          </Link>
        </div>
      </section>

      <div className="md:hidden max-w-7xl mx-auto px-4 pt-3"><SocialQuickLinks /></div>

      {/* Mobile subscription chooser: existing plan prices, IDs and cart. */}
      <section className="md:hidden mx-auto px-4 pt-5" aria-label="Подписки PlayStation Plus">
        <MobilePlusChooser initialRegion={region} />
        <Link href="/topup" prefetch={false} className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#294a76] bg-[#14233a] px-3 py-2.5">
          <span className="min-w-0"><strong className="block text-sm">Пополнение PSN</strong><span className="block text-xs text-text-secondary mt-1">Выбрать регион и номинал →</span></span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/tiles/psn.png" alt="" className="h-14 w-20 object-contain shrink-0" />
        </Link>
      </section>

      {/* Товары идут первыми — до преимуществ и плиток разделов: покупатель
          должен увидеть, что можно купить сейчас, не проматывая пол-экрана
          инфоблоков. */}
      <div className="max-w-7xl mx-auto px-4 space-y-10 py-8">

        {newGames.length > 0 && (
          <ProductCarousel title="Новинки" products={newGames} viewAllHref="/new" accentTitle />
        )}

        {preorders.length > 0 && (
          <ProductCarousel title="Предзаказы" products={preorders} viewAllHref="/preorders" />
        )}

        {/* «Все» для Топ 10 ведёт в каталог по рейтингу: отдельной страницы
            чарта на сайте нет, а сортировка «По рейтингу» — ближайший
            честный аналог. */}
        {top10.length > 0 && (
          <ProductCarousel title="Топ 10" products={top10} viewAllHref="/games?sort=rating" />
        )}

        {onSale.length > 0 && (
          <ProductCarousel title="Скидки" products={onSale} viewAllHref="/sale" />
        )}

        {/* «Сейчас покупают» — наш собственный спрос: заказы и просмотры.
            Раньше полка звалась «Популярное», подписывалась «чаще всего
            смотрят», а на деле сортировалась по размеру скидки — ни одного
            просмотра в этом не участвовало. И ссылка «все» вела на страницу
            распродажи, что честно отражало содержимое, но не название.

            Из полки убираем то, что уже стоит в «Топ 10»: тот берёт чарт
            PS Store, и без вычитания две полки подряд показывали бы одно и
            то же. */}
        {popularOwn.length > 0 && (
          <ProductCarousel
            title="Сейчас покупают"
            eyebrow="Заказы и просмотры в нашем магазине"
            products={popularOwn}
          />
        )}

        <RecentlyViewed />
        {isTR && <TrTopupNotice />}
      </div>

      {/* Преимущества — компактной строкой уже после первых товаров */}
      <Benefits />

      {/* Визуальная навигация по разделам — ниже товаров, чтобы не оттеснять их */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <CategoryTiles />
      </div>

      {/* Telegram CTA */}
      <section className="section-pad">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <div className="rounded-card border border-border bg-surface-1 px-6 py-9 md:py-11">
            <h2 className="text-2xl font-bold tracking-tight mb-2.5">
              Удобнее в Telegram
            </h2>
            <p className="text-text-secondary text-sm mb-6">
              Скидки, каталог и поддержка — прямо в мессенджере
            </p>
            <a
              href={getTelegramLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              Открыть бота
            </a>
          </div>
        </div>
      </section>

      <div className="hidden md:block max-w-7xl mx-auto px-4 py-8"><SocialLinks /></div>
      <HowToBuy />
      <FAQ />
    </>
  );
}
