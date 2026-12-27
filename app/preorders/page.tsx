import type { Metadata } from 'next';
import { catalogIndexing } from '@/lib/catalog-seo';
import { listDescription } from '@/lib/seo';
import { Suspense } from 'react';
import { getProducts, getProductCount, getProductGenres } from '@/lib/api';
import { getRegion } from '@/lib/region-server';
import type { ProductFilters } from '@/lib/types';
import { CatalogFilters } from '@/components/products/CatalogFilters';
import { CatalogPagination } from '@/components/products/CatalogPagination';
import { ProductGrid } from '@/components/products/ProductGrid';
import { TrTopupNotice } from '@/components/products/TrTopupNotice';
import { ScrollReveal } from '@/components/ui/ScrollReveal';

export async function generateMetadata({searchParams}: Props): Promise<Metadata> {
  const {page,canonical,noindex}=catalogIndexing('/preorders',await searchParams,PAGE_SIZE);
  return {
    title: 'Предзаказ игр PS4 и PS5 в Беларуси' + (page>1 ? ' — страница '+page : ''),
    description: listDescription('Предстоящие релизы PlayStation. Выбирайте игру и издание, смотрите даты выхода и цены в каталоге.', page),
    alternates:{canonical},
    ...(noindex ? {robots:{index:false,follow:true}} : {}),
  };
}

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 24;

const PRE_SORT = [
  { value: '', label: 'По дате выхода' },
  { value: 'price_asc', label: 'Цена ↑' },
  { value: 'price_desc', label: 'Цена ↓' },
];

interface Props {
  searchParams: Promise<Record<string, string | undefined>>;
}

export default async function PreordersPage({ searchParams: query }: Props) {
  const [region, searchParams] = await Promise.all([getRegion(), query]);


  const offset = Number(searchParams.offset ?? 0);

  // task_type=preorders — тот же фильтр, что в Mini App
  const filters: ProductFilters = {
    task_type: 'preorders',
    region,
    sort: searchParams.sort || undefined,
    platform: searchParams.platform || undefined,
    genre: searchParams.genre || undefined,
    price_min: searchParams.price_min ? Number(searchParams.price_min) : undefined,
    price_max: searchParams.price_max ? Number(searchParams.price_max) : undefined,
    limit: PAGE_SIZE,
    offset,
  };

  const [products, total, genres] = await Promise.all([
    getProducts(filters).catch(() => []),
    getProductCount({ ...filters, sort: undefined, limit: undefined, offset: undefined }),
    getProductGenres(),
  ]);


  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <ScrollReveal>
        <div className="mb-8">
          <p className="text-amber-400 text-sm font-semibold uppercase tracking-widest mb-2">
            Доступны для заказа
          </p>
          <h1 className="text-4xl font-bold tracking-tight">Предзаказы</h1>
          <p className="text-text-secondary mt-3 max-w-md">
            Оплачиваете сегодня — мы сразу оформляем предзаказ на ваш аккаунт PlayStation.
            В день выхода запускаете игру и играете.
          </p>
        </div>
      </ScrollReveal>

      <Suspense>
        <CatalogFilters
          basePath="/preorders"
          hideSearch
          hideDiscount
          sortOptions={PRE_SORT}
          genres={genres}
          baseCountParams={{ task_type: 'preorders' }}
        />
      </Suspense>

      <p className="text-text-secondary text-sm mb-4">
        Доступно: <span className="text-text-primary font-medium">{total}</span> игр
      </p>

      <ProductGrid products={products} />
      <Suspense>
        <CatalogPagination total={total} pageSize={PAGE_SIZE} offset={offset} basePath="/preorders" />
      </Suspense>
      {region === 'TR' && <TrTopupNotice />}
    </div>
  );
}
