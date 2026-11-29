import type { Metadata } from 'next';
import { getProducts } from '@/lib/api';
import { getRegion } from '@/lib/region-server';
import { TrTopupNotice } from '@/components/products/TrTopupNotice';
import { ProductGrid } from '@/components/products/ProductGrid';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { DataError } from '@/components/ui/DataError';

export const metadata: Metadata = {
  title: 'Новые игры PS4 и PS5 — новинки в Беларуси',
  description: 'Свежие релизы PlayStation 4 и 5: смотрите новинки, издания и актуальные цены. Цифровые игры для игроков из Беларуси.',
  alternates: { canonical: '/new' },
};

// Preview only: the public catalogue adapter is offline during build and
// reads the live catalogue at runtime. Restore the original ISR for main.
export const dynamic = 'force-dynamic';

export default async function NewPage() {
  const region = getRegion();
  const products = await getProducts(region === 'TR' ? { section: 'new', region, limit: 40 } : { task_type: 'new_games', limit: 40 }).catch(() => null);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <ScrollReveal>
        <div className="mb-10">
          <p className="text-accent text-sm font-semibold uppercase tracking-widest mb-2">
            Только что вышли
          </p>
          <h1 className="text-4xl font-bold tracking-tight">Новинки</h1>
          <p className="text-text-secondary mt-3 max-w-md">
            Самые свежие релизы — играйте первыми.
          </p>
        </div>
      </ScrollReveal>
      {products === null ? (
        <DataError title="Новинки временно недоступны" />
      ) : (
        <ProductGrid products={products} priority />
      )}
      {region === 'TR' && <TrTopupNotice />}
    </div>
  );
}
