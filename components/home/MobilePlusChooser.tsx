'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, ShoppingCart } from 'lucide-react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import type { Variants } from 'framer-motion';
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

// iOS-inspired disclosure: the outgoing card disappears first, then a fresh
// panel expands from the selected tile. Layout and surface motion are separate.
function TierDisclosure({ tierId, children }: { tierId: Tier; children: ReactNode }) {
  const present = useIsPresent();
  const reduced = useReducedMotion();
  const origin = tierId === 'essential' ? '15% top' : tierId === 'extra' ? '50% top' : '85% top';
  const surface: Variants = {
    collapsed: { opacity: 0, y: -24, scale: 0.94 },
    expanded: { opacity: 1, y: 0, scale: 1, transition: {
      opacity: { duration: 0.26, delay: 0.04 },
      y: { type: 'spring', stiffness: 290, damping: 25, mass: 0.8 },
      scale: { type: 'spring', stiffness: 290, damping: 25, mass: 0.8 },
      delayChildren: 0.12, staggerChildren: 0.045,
    }},
    dismiss: { opacity: 0, y: -14, scale: 0.97, transition: { duration: 0.16, ease: 'easeInOut' } },
  };
  return (
    <motion.div
      initial={reduced ? false : { height: 0 }}
      animate={{ height: 'auto', transition: { duration: reduced ? 0 : 0.42, ease: [0.2, 0.85, 0.25, 1] } }}
      exit={{ height: 0, transition: { duration: reduced ? 0 : 0.22, ease: [0.4, 0, 0.7, 0.2] } }}
      aria-hidden={!present}
      ref={node => { if (node) { if (present) node.removeAttribute('inert'); else node.setAttribute('inert', ''); } }}
      style={{ overflow: 'hidden', overflowAnchor: 'none', pointerEvents: present ? 'auto' : 'none' }}
    >
      <motion.div
        variants={reduced ? undefined : surface}
        initial={reduced ? false : 'collapsed'}
        animate="expanded"
        exit="dismiss"
        style={{ transformOrigin: origin }}
        className="pt-2.5 pb-px px-px"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

const benefitList: Variants = {
  collapsed: {},
  expanded: { transition: { staggerChildren: 0.035 } },
  dismiss: {},
};
const benefitRow: Variants = {
  collapsed: { opacity: 0, y: -7 },
  expanded: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } },
  dismiss: {},
};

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
  const tier = TIER_INFO.find(t => t.id === selected);
  const price = selected ? SUB_PRICES[region].psplus[months][selected] : null;
  const id = selected ? PS_IDS[region][selected][months] : null;
  const inCart = mounted && id !== null && items.some(i => i.product_id === id && i.edition_id === null);

  function buy() {
    if (!tier || id === null || price === null || price <= 0 || !mounted) return;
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
      <div id={panelId} style={{ overflowAnchor: 'none' }}>
        <AnimatePresence initial={false} mode="wait">
        {tier && (
          <TierDisclosure key={tier.id} tierId={tier.id}>
          <div className="rounded-xl border bg-bg-card p-3.5 space-y-3.5" style={{borderColor: COLORS[tier.id]}}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-base">PS Plus {tier.label}</h3>
              <button type="button" onClick={() => { tierButtons.current[tier.id]?.focus({ preventScroll: true }); setSelected(null); }} className="min-h-[44px] text-xs text-text-secondary flex items-center gap-1 px-1">Свернуть <ChevronDown className="w-4 h-4 rotate-180" /></button>
            </div>
            <div>
              <p className="text-xs text-text-secondary font-semibold mb-2">Что входит в подписку</p>
              <motion.ul variants={reduced ? undefined : benefitList} className="grid gap-1.5">
                {benefits(tier.id).map(f => <motion.li variants={reduced ? undefined : benefitRow} key={f} className="flex gap-2 items-start text-sm leading-snug"><Check className="w-4 h-4 mt-0.5 text-accent shrink-0" aria-hidden="true" /><span>{f}</span></motion.li>)}
              </motion.ul>
            </div>
            <div>
              <p className="text-xs text-text-secondary font-semibold mb-1.5">Регион аккаунта</p>
              <div className="grid grid-cols-2 gap-2">
                {FLAGS.map(r => <button type="button" key={r.code} aria-pressed={region === r.code} onClick={() => setRegion(r.code)}
                  className={clsx('min-h-[44px] rounded-lg border flex items-center justify-center gap-2 text-xs font-semibold',region === r.code ? 'border-accent bg-accent/10 text-accent' : 'border-border bg-bg-page text-text-secondary')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/images/mobile-nav/flag-${r.code.toLowerCase()}.svg`} alt="" className="w-5 h-4 object-cover rounded-sm" />{r.label}
                </button>)}
              </div>
            </div>
            <div>
              <p className="text-xs text-text-secondary font-semibold mb-1.5">Срок подписки</p>
              <div className="grid grid-cols-3 gap-2">
                {PERIODS.map(m => <button type="button" key={m} aria-pressed={months === m} onClick={() => setMonths(m)}
                  className={clsx('min-h-[44px] rounded-lg border text-xs font-semibold', months === m ? 'border-accent bg-accent/10 text-accent' : 'border-border bg-bg-page text-text-secondary')}>{monthsLabel(m)}</button>)}
              </div>
            </div>
            <div className="border-t border-border pt-3 flex items-center justify-between gap-3">
              <div><p className="text-xs text-text-secondary">Стоимость за {monthsLabel(months)}</p><p className="font-extrabold text-2xl leading-tight">{price} <span className="text-sm">BYN</span></p></div>
              <button type="button" disabled={!mounted || price === null || price <= 0} onClick={buy}
                className="btn btn-primary min-h-[44px] shrink-0 px-3 text-xs">
                {inCart ? <><Check className="w-4 h-4" /> Оформить заказ</> : <><ShoppingCart className="w-4 h-4" /> В корзину</>}
              </button>
            </div>
            <p className="text-xs text-accent" role="status" aria-live="polite">{inCart ? 'Подписка уже в корзине' : ''}</p>
          </div>
          </TierDisclosure>
        )}
        </AnimatePresence>
      </div>
    </div>
  );
}
