import Link from 'next/link';
import { CurrencyPrice } from '@/components/currency/CurrencyPrice';
import { getProducts } from '@/lib/api';
import { GTA_VI_STANDARD_ID, GTA_VI_ULTIMATE_ID } from '@/lib/gta-vi-copy';
import { gamePath } from '@/lib/product-url';

/**
 * Два издания GTA 6 с ценами в начале гайда.
 *
 * Тот же запрос, что у баннера на главной (кэш минута), поэтому страница
 * остаётся статической. Нет ответа или цены — показываем ссылки без чисел.
 */
const EDITIONS = [
  { id: GTA_VI_STANDARD_ID, name: 'GTA 6 для PS5' },
  { id: GTA_VI_ULTIMATE_ID, name: 'GTA 6 Ultimate Edition' },
];

export async function GtaGuideOffer() {
  const products = await getProducts({
    search: 'Grand Theft Auto VI', product_type: 'game', region: 'UA', limit: 30,
  }).catch(() => []);

  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2">
      {EDITIONS.map(({ id, name }) => {
        const price = products.find((p) => p.id === id)?.price_byn;
        return (
          <Link
            key={id}
            href={gamePath(id, 'PS5')}
            className="rounded-xl border border-border bg-bg-card p-4 !no-underline transition-colors hover:border-accent"
          >
            <span className="block text-sm text-text-secondary">Купить {name}</span>
            <span className="mt-1 block text-lg font-bold text-text-primary">
              {price != null && price > 0 ? <CurrencyPrice byn={price} /> : 'Цена в карточке'}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
