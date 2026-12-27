import { Suspense } from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { catalogIndexing } from '@/lib/catalog-seo';
import { listDescription } from '@/lib/seo';
import { permanentRedirect, notFound } from 'next/navigation';
import { getCategories, getProductGenres, getProducts, getProductCount } from '@/lib/api';
import { getRegion } from '@/lib/region-server';
import { CatalogFilters } from '@/components/products/CatalogFilters';
import { ProductGrid } from '@/components/products/ProductGrid';
import { CatalogPagination } from '@/components/products/CatalogPagination';
import { DataError } from '@/components/ui/DataError';
import { TrTopupNotice } from '@/components/products/TrTopupNotice';
import { gamePath, isPlatformSegment } from '@/lib/product-url';
import type { ProductFilters } from '@/lib/types';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 20;

/**
 * Настройки платформенного листинга.
 *
 * `apiPlatform` — значение фильтра для бэкенда. Он матчит по LIKE, так что
 * 'PS' ловит и 'PS4', и 'PS5', и 'PS4, PS5'. Пока платформа одна, список
 * из одного элемента; Xbox и Steam добавятся строками, без правки структуры.
 */
const PLATFORMS: Record<string, { label: string; apiPlatform: string; intro: string }> = {
  ps: {
    label: 'PlayStation',
    apiPlatform: 'PS',
    intro:
      'Цифровые игры для PlayStation 4 и PlayStation 5 с активацией на ваш аккаунт. ' +
      'Цены в BYN, оплата удобным способом, доставка кода после оплаты.',
  },
  ps4: {
    label: 'PS4', apiPlatform: 'PS4',
    intro: 'Цифровые игры для PlayStation 4 в Беларуси: классика PS4, совместимые издания PS4/PS5, скидки и цены в BYN. Проверьте совместимость перед покупкой.',
  },
  ps5: {
    label: 'PS5', apiPlatform: 'PS5',
    intro: 'Цифровые игры для PlayStation 5 в Беларуси. Выберите игры и издания для PS5, включая совместимые версии PS4/PS5. В каталоге — актуальные цены в BYN, скидки и новинки.',
  },
  xbox: {
    label: 'Xbox',
    apiPlatform: 'Xbox',
    intro: 'Цифровые игры и подписки для Xbox с активацией на ваш аккаунт.',
  },
  steam: {
    label: 'Steam',
    apiPlatform: 'Steam',
    intro: 'Цифровые игры для Steam с активацией на ваш аккаунт.',
  },
};

interface Props {
  params: Promise<{ platform: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { platform } = await params;
  // Старый адрес карточки был /games/{id} — один числовой сегмент, как здесь.
  // Такой запрос уводится 308-редиректом в default(), метаданные ему не нужны.
  if (/^\d+$/.test(platform)) {
    return {};
  }

  const conf = PLATFORMS[platform];
  if (!conf) return { title: 'Игры' };

  const base = `/games/${platform}`;
  const {page,canonical,noindex} = catalogIndexing(base,await searchParams,PAGE_SIZE);

  return {
    title:
      page > 1
        ? `Игры ${conf.label} — страница ${page}`
        : `Игры ${conf.label} — купить в Беларуси`,
    description: listDescription(conf.intro, page),
    // Своя посадочная под платформу: под запрос «купить игры <платформа>»
    // это отдельная страница, а не фильтр каталога.
    alternates: { canonical },
    ...(noindex ? { robots: { index:false, follow:true } } : {}),
  };
}

async function PlatformCatalog({ platform, searchParams: query }: { platform: string; searchParams: Props['searchParams'] }) {
  const [region, searchParams] = await Promise.all([getRegion(), query]);
  const conf = PLATFORMS[platform];
  const offset = Number(searchParams.offset ?? 0);

  const filters: ProductFilters = {
    product_type: 'game',
    platform: platform === 'ps' && ['PS4', 'PS5'].includes(searchParams.platform ?? '') ? searchParams.platform : conf.apiPlatform,
    category_id: searchParams.category_id ? Number(searchParams.category_id) : undefined,
    // Пользовательские сужения поверх платформы — жанр, цена, сортировка.
    search: searchParams.search || undefined,
    sort: searchParams.sort || undefined,
    genre: searchParams.genre || undefined,
    is_preorder: searchParams.is_preorder === 'true' ? true : undefined,
    price_min: searchParams.price_min ? Number(searchParams.price_min) : undefined,
    price_max: searchParams.price_max ? Number(searchParams.price_max) : undefined,
    discount_min: searchParams.discount_min ? Number(searchParams.discount_min) : undefined,
    region,
    limit: PAGE_SIZE,
    offset,
  };

  let products, total;
  try {
    [products, total] = await Promise.all([
      getProducts(filters),
      getProductCount({ ...filters, limit: undefined, offset: undefined }),
    ]);
  } catch {
    return <DataError title="Каталог временно недоступен" />;
  }

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-text-secondary text-sm">
          Найдено: <span className="text-text-primary font-medium">{total}</span> товаров
        </p>
      </div>
      <ProductGrid products={products} />
      <CatalogPagination total={total} pageSize={PAGE_SIZE} offset={offset} basePath={`/games/${platform}`} />
    </>
  );
}

async function FiltersSection({ platform }: { platform: string }) {
  const [categories, genres] = await Promise.all([
    getCategories().catch(() => []),
    getProductGenres(),
  ]);
  return (
    <Suspense>
      <CatalogFilters
      categories={categories}
      genres={genres}
      basePath={`/games/${platform}`}
      hidePlatform={platform !== 'ps'}
      baseCountParams={{ product_type: 'game', platform: PLATFORMS[platform].apiPlatform }}
    />
    </Suspense>
  );
}

export default async function PlatformPage({ params, searchParams }: Props) {
  const { platform } = await params;
  // Совместимость со старыми адресами: раньше карточка жила на /games/{id} —
  // один числовой сегмент, который теперь попадает сюда. Только чисто
  // числовой сегмент считаем legacy-id и постоянным редиректом (308) уводим
  // на новый адрес /games/{platform}/{id}. Весь текущий каталог —
  // PlayStation, поэтому платформа 'ps'. Прочие неизвестные сегменты — 404.
  if (!['ps4','ps5'].includes(platform) && !isPlatformSegment(platform)) {
    if (/^\d+$/.test(platform)) {
      permanentRedirect(gamePath(Number(platform), 'PS'));
    }
    notFound();
  }

  const conf = PLATFORMS[platform];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight mb-2">Игры {conf.label}</h1>
      <p className="text-text-secondary text-sm max-w-2xl mb-6">{conf.intro}</p>
      {['ps4','ps5'].includes(platform) && <Link href="/games/ps" className="inline-block text-sm text-accent hover:underline mb-4">← Все игры PlayStation</Link>}
      <FiltersSection platform={platform} />
      <Suspense fallback={<div className="animate-pulse space-y-4"><div className="h-64 bg-bg-card rounded-xl" /></div>}>
        <PlatformCatalog platform={platform} searchParams={searchParams} />
      </Suspense>
      {platform === 'ps5' && <section className="mt-10 prose-dark"><h2>Как выбрать игру для PS5</h2><p>Проверьте платформу и состав издания в карточке игры. Некоторые игры доступны одновременно на PS4 и PS5, а дополнения требуют базовую игру. Для турецкого аккаунта используйте <Link href="/topup/turkey">коды пополнения PSN в лирах</Link>. Если нужна другая платформа, откройте <Link href="/games/ps">полный каталог PlayStation</Link>.</p></section>}
      {platform === 'ps4' && <section className="mt-10 prose-dark"><h2>Как выбрать игру для PS4</h2><p>В этом разделе собраны игры с версией для PlayStation 4. Проверяйте платформу и состав издания: игра только для PS5 не запустится на PS4. Если переходите на новую консоль, смотрите <Link href="/games/ps5">каталог PS5</Link> и условия обновления конкретного издания. Для сетевой игры в большинстве платных игр нужна <Link href="/subscriptions/ps-plus">подписка PS Plus</Link>.</p></section>}
      {(await getRegion()) === 'TR' && ['ps','ps4','ps5'].includes(platform) && <TrTopupNotice />}
    </div>
  );
}
