'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, ShoppingCart } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import clsx from 'clsx';
import { useCartStore } from '@/store/cartStore';
import { SUB_PRICES, PS_IDS, TIER_INFO, monthsLabel, type Tier, type Months } from '@/lib/subscriptions';
import type { Region } from '@/lib/region';

const PERIODS: Months[] = [1, 3, 12];
const COLORS: Record<Tier, string> = { essential: '#7b8593', extra: '#d5b800', deluxe: '#9d8260' };
const FLAGS: { code: Region; label: string }[] = [{code:'UA',label:'Украина'},{code:'TR',label:'Турция'}];

// Expand inherited benefits so every tier can be understood on its own.
// Use the store's existing plan descriptions; do not invent prices or IDs.
function benefits(tier: Tier): string[] {
  const end = TIER_INFO.findIndex(t => t.id === tier);
  return Array.from(new Set(TIER_INFO.slice(0, end + 1).flatMap(t => t.features.filter(f => !f.startsWith('Всё из ')))));
}

export function MobilePlusChooser({ initialRegion }: { initialRegion: Region }) {
  const [selected, setSelected] = useState<Tier | null>(null);
  const [region, setRegion] = useState<Region>(initialRegion);
  const [months, setMonths] = useState<Months>(12);
  const [mounted, setMounted] = useState(false);
  const items = useCartStore(s => s.items);
  const router = useRouter();
  const panelId = useId();
  const reduced = useReducedMotion();
  const tierButtons = useRef<Record<Tier, HTMLButtonElement | null>>({ essential: null, extra: null, deluxe: null });
  useEffect(() => setMounted(true), []);
  useEffect(() => setRegion(initialRegion), [initialRegion]);
  function buy(tierId: Tier) {
    if (selected !== tierId || !mounted) return;
    const tier = TIER_INFO.find(t => t.id === tierId);
    const price = SUB_PRICES[region].psplus[months][tierId];
    const id = PS_IDS[region][tierId][months];
    if (!tier || price <= 0) return;
    const store = useCartStore.getState();
    if (store.items.some(i => i.product_id === id && i.edition_id === null)) {
      router.push('/cart');
      return;
    }
    store.addItem({
      product_id: id,
      edition_id: null,
      edition_name: null,
      qty: 1,
      title: `PS Plus ${tier.label} — ${monthsLabel(months)} (${region})`,
      image_url: `/images/ps-${tier.id}.jpg`,
      price_byn: price,
      original_price_byn: null,
      discount_pct: 0,
      product_type: 'subscription',
    });
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-xl font-bold">PlayStation Plus</h2>
        <Link href="/subscriptions" prefetch={false} className="text-accent text-xs font-semibold py-2">Все подписки →</Link>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {TIER_INFO.map(t => {
          const active = selected === t.id;
          return (
            <button type="button" key={t.id} ref={node => { tierButtons.current[t.id] = node; }} aria-expanded={active} aria-controls={panelId}
              onClick={() => setSelected(current => current === t.id ? null : t.id)}
              className={clsx('min-w-0 overflow-hidden rounded-xl border bg-bg-card flex flex-col items-center text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent', active && 'ring-1 ring-accent bg-surface-1')}
              style={{borderColor: active ? 'var(--accent, #f5d90a)' : COLORS[t.id]}}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/images/ps-${t.id}-wide.jpg`} alt="" className="w-full aspect-video object-contain" />
              <span className="font-bold text-xs pt-2">{t.label}</span>
              <span className="flex items-center justify-center gap-0.5 text-[10px] text-accent font-semibold py-1.5">
                {active ? 'Свернуть' : 'Подробнее'} <ChevronDown className={clsx('w-3 h-3 transition-transform motion-reduce:transition-none',active && 'rotate-180')} />
              </span>
            </button>
          );
        })}
      </div>
      {/* All three panels occupy the same grid cell. The tallest sets the
          intrinsic height for the entire open session, so switching tiers
          never collapses the space or moves the products below. Only opacity
          changes; inactive panels cannot receive pointer or keyboard input. */}
      <div id={panelId} hidden={!selected}>
        {selected && (
        <div className="grid grid-cols-1 mt-2.5" style={{ overflowAnchor: 'none' }}>
        {TIER_INFO.map(tier => {
          const active = selected === tier.id;
          const price = SUB_PRICES[region].psplus[months][tier.id];
          const id = PS_IDS[region][tier.id][months];
          const inCart = mounted && items.some(i => i.product_id === id && i.edition_id === null);
          return (
          <motion.div key={tier.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: active ? 1 : 0 }}
            transition={reduced ? { duration: 0 } : {
              duration: active ? 0.22 : 0.12,
              delay: active ? 0.12 : 0,
              ease: 'easeInOut',
            }}
            aria-hidden={!active}
            ref={node => { if (node) { if (active) node.removeAttribute('inert'); else node.setAttribute('inert', ''); } }}
            className="col-start-1 row-start-1 min-w-0 flex"
            style={{ pointerEvents: active ? 'auto' : 'none', zIndex: active ? 1 : 0 }}
          >
          <div className="w-full rounded-xl border bg-bg-card p-2.5 flex flex-col gap-2" style={{borderColor: COLORS[tier.id] + "66"}}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-sm">PS Plus {tier.label}</h3>
              <button type="button" onClick={() => { tierButtons.current[tier.id]?.focus({ preventScroll: true }); setSelected(null); }} className="min-h-[36px] text-[11px] text-text-secondary flex items-center gap-1 px-1">Свернуть <ChevronDown className="w-3.5 h-3.5 rotate-180" /></button>
            </div>
            <div className="flex-1">
              <p className="text-[11px] text-text-secondary font-medium mb-1.5">Что входит в подписку</p>
              <ul className="grid gap-0.5">
                {benefits(tier.id).map(f => <li key={f} className="flex gap-1.5 items-start text-[12px] leading-[1.4] text-text-secondary"><Check className="w-3.5 h-3.5 mt-px text-accent shrink-0" aria-hidden="true" /><span>{f}</span></li>)}
              </ul>
            </div>
            <div>
              <p className="text-[11px] text-text-secondary font-medium mb-1">Регион аккаунта</p>
              <div className="grid grid-cols-2 gap-1.5">
                {FLAGS.map(r => <button type="button" key={r.code} aria-pressed={region === r.code} onClick={() => setRegion(r.code)}
                  className={clsx('min-h-[40px] rounded-md border flex items-center justify-center gap-2 text-xs font-medium',region === r.code ? 'border-accent/60 bg-accent/10 text-accent' : 'border-border/70 bg-transparent text-text-secondary')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/images/mobile-nav/flag-${r.code.toLowerCase()}.svg`} alt="" className="w-5 h-4 object-cover rounded-sm" />{r.label}
                </button>)}
              </div>
            </div>
            <div>
              <p className="text-[11px] text-text-secondary font-medium mb-1">Срок подписки</p>
              <div className="grid grid-cols-3 gap-1.5">
                {PERIODS.map(m => <button type="button" key={m} aria-pressed={months === m} onClick={() => setMonths(m)}
                  className={clsx('min-h-[40px] rounded-md border text-xs font-medium', months === m ? 'border-accent/60 bg-accent/10 text-accent' : 'border-border/70 bg-transparent text-text-secondary')}>{monthsLabel(m)}</button>)}
              </div>
            </div>
            <div className="border-t border-border pt-2 flex items-center justify-between gap-2">
              <div><p className="text-[11px] text-text-secondary">Стоимость за {monthsLabel(months)}</p><p className="font-bold text-xl leading-tight">{price} <span className="text-sm">BYN</span></p></div>
              <button type="button" disabled={!active || !mounted || price <= 0} onClick={() => buy(tier.id)}
                className="btn btn-primary min-h-[44px] shrink-0 px-3 text-xs">
                {inCart ? <><Check className="w-4 h-4" /> Оформить заказ</> : <><ShoppingCart className="w-4 h-4" /> В корзину</>}
              </button>
            </div>
            <p className="sr-only" role="status" aria-live={active ? "polite" : "off"}>{inCart ? 'Подписка уже в корзине' : ''}</p>
          </div>
          </motion.div>
          );
        })}
        </div>
        )}
      </div>
    </div>
  );
}
