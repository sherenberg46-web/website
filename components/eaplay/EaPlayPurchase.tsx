'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Check } from 'lucide-react';
import clsx from 'clsx';
import { useCartStore } from '@/store/cartStore';
import { CurrencyPrice } from '@/components/currency/CurrencyPrice';
import { REGIONS, getClientRegion, type Region } from '@/lib/region';
import { RegionBadge } from '@/components/ui/RegionBadge';
import Image from 'next/image';
import { SUB_PRICES, EA_IDS, monthsLabel } from '@/lib/subscriptions';

const EA_PERIODS: (1 | 12)[] = [1, 12];

/**
 * Покупка EA Play — тот же поток, что в PricingTable на странице /subscriptions:
 * те же EA_IDS, те же цены SUB_PRICES, та же корзина.
 */
export function EaPlayPurchase() {
  const addItem = useCartStore((s) => s.addItem);
  const [region, setRegion] = useState<Region>('UA');
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const items = useCartStore(s => s.items);

  // Стартуем с региона из шапки
  useEffect(() => {
    setRegion(getClientRegion());
    setMounted(true);
  }, []);

  function buyEa(m: 1 | 12) {
    if (useCartStore.getState().items.some(i => i.product_id === EA_IDS[region][m] && i.edition_id === null)) {
      router.push('/cart');
      return;
    }
    addItem({
      product_id: EA_IDS[region][m],
      edition_id: null,
      edition_name: null,
      qty: 1,
      title: `EA Play — ${monthsLabel(m)} (${region})`,
      image_url: '/images/ea-play.jpg',
      price_byn: SUB_PRICES[region].eaplay[m],
      original_price_byn: null,
      discount_pct: 0,
      product_type: 'subscription',
    });
  }

  return (
    <div>
      {/* Region tabs — как в таблице цен подписок */}
      <div className="flex justify-center mb-4 md:mb-8">
        <div className="grid grid-cols-2 w-full max-w-2xl gap-2 md:flex md:w-auto md:gap-1 md:bg-bg-card md:border md:border-border md:rounded-full md:p-1">
          {REGIONS.map((r) => (
            <button
              key={r.value}
              onClick={() => setRegion(r.value)}
              className={clsx(
                'px-3 md:px-5 min-h-[48px] md:min-h-0 py-2 rounded-xl md:rounded-full text-sm font-medium transition-colors border md:border-0',
                region === r.value
                  ? 'bg-[#142943] border-[#3295ff] text-white md:bg-brand-gradient md:text-accent-contrast'
                  : 'bg-bg-card border-border text-text-secondary hover:text-text-primary'
              )}
            >
              <span className="inline-flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/images/mobile-nav/flag-${r.value.toLowerCase()}.svg`} alt="" className="md:hidden w-7 h-[21px] object-cover rounded-[4px]" />
                <span className="hidden md:inline-flex"><RegionBadge code={r.value} /></span>
                {r.value === 'UA' ? 'Украина' : 'Турция'}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 md:gap-4 max-w-2xl mx-auto">
        {EA_PERIODS.map((m) => {
          const price = SUB_PRICES[region].eaplay[m];
          const perMonth = Math.round(price / m);
          const inCart = mounted && items.some(i => i.product_id === EA_IDS[region][m] && i.edition_id === null);
          const highlighted = m === 12;
          return (
            <div
              key={m}
              className={clsx(
                'relative bg-bg-card border rounded-2xl overflow-hidden flex flex-col transition-colors',
                highlighted ? 'border-accent/60' : 'border-border hover:border-border-strong'
              )}
            >
              {highlighted && (
                <span className="hidden md:inline absolute top-3 right-3 z-10 bg-accent text-accent-contrast text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                  Выгоднее
                </span>
              )}
              {/* Широкая 16:9-версия обложки — заполняет рамку целиком */}
              <div className="relative aspect-[16/9]">
                <Image
                  src="/images/ea-play-wide.jpg"
                  alt="EA Play"
                  fill
                  sizes="(max-width: 768px) 45vw, 340px"
                  className="object-contain"
                />
              </div>
              <div className="p-2.5 md:p-6 md:pt-4 flex flex-col flex-1">
              <div className="text-sm font-semibold text-text-secondary">{monthsLabel(m)}</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-xl md:text-3xl font-extrabold tracking-tight"><CurrencyPrice byn={price} /></span>
              </div>
              <div className="text-xs text-text-muted mt-1">
                <CurrencyPrice byn={perMonth} base={`≈ ${perMonth} BYN`} /> / мес
              </div>
              <button
                onClick={() => buyEa(m)}
                className={clsx(
                  'mt-3 md:mt-5 flex items-center justify-center gap-1 w-full min-h-[44px] py-2 md:py-3 rounded-lg text-[11px] md:text-sm font-bold transition-colors bg-accent hover:bg-accent-hover text-accent-contrast'
                )}
              >
                {inCart ? (
                  <>
                    <Check className="hidden sm:block w-4 h-4" /> Оформить заказ
                  </>
                ) : (
                  <>
                    <ShoppingCart className="hidden sm:block w-4 h-4" /> В корзину
                  </>
                )}
              </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
