'use client';

import { CurrencyPrice } from '@/components/currency/CurrencyPrice';
import Link from 'next/link';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Wallet } from 'lucide-react';
import { useCartStore } from '@/store/cartStore';
import type { TrPlan } from '@/lib/tr-topup-plan';

const fmt = (value: number) => value.toLocaleString('ru-BY', {maximumFractionDigits:2});

export function TrTopupBundle({ priceTry, plan }: { priceTry: number | null; plan: TrPlan | null }) {
  const router = useRouter();
  const added = useRef(false);
  const [error,setError] = useState('');
  function buy() {
    if (!plan || added.current) return;
    const store=useCartStore.getState();
    const newLines=plan.lines.filter(({card})=>!store.items.some(i=>i.product_id===card.id && i.edition_id===null)).length;
    if(store.items.length+newLines>30 || plan.lines.some(({card,qty})=>(store.items.find(i=>i.product_id===card.id && i.edition_id===null)?.qty??0)+qty>10)) {
      setError('В корзине превышен лимит количества карт. Проверьте корзину и повторите.'); return;
    }
    added.current=true;
    for(const {card,qty} of plan.lines) {
      store.addItem({product_id:card.id,edition_id:null,edition_name:null,qty,title:card.title,image_url:card.image,price_byn:card.byn,original_price_byn:null,discount_pct:0,product_type:'topup'});
    }
    router.push('/cart');
  }
  return (
    <section className="rounded-xl border border-border bg-bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-text-secondary">🇹🇷 Цена игры в PS Store</span>
        <strong className="text-xl text-text-primary">{priceTry != null && priceTry>0 ? fmt(priceTry)+' ₺' : 'Уточнить'}</strong>
      </div>
      <div className="border-t border-border pt-3">
        <h2 className="font-semibold flex items-center gap-2"><Wallet className="w-5 h-5 text-accent"/> Купить через коды пополнения</h2>
        <p className="mt-1 text-xs text-text-secondary">Пополните турецкий кошелёк PSN и купите игру в PS Store самостоятельно.</p>
      </div>
      {plan ? <>
        <div className="space-y-2">
          {plan.lines.map(({card,qty})=><div key={card.id} className="flex items-center gap-3 rounded-lg bg-bg-page p-2">
            <div className="relative w-12 h-12 shrink-0"><Image src={card.image} alt="" fill sizes="48px" className="object-contain rounded"/></div>
            <div className="flex-1 text-sm font-semibold">{fmt(card.tl)} ₺{qty>1?' × '+qty:''}</div>
            <strong className="text-sm"><CurrencyPrice byn={card.byn * qty} base={`${fmt(card.byn * qty)} BYN`} /></strong>
          </div>)}
        </div>
        <p className="text-sm text-text-secondary">{plan.lines.map(({card,qty})=>fmt(card.tl)+(qty>1?' × '+qty:'')).join(' + ')} = <strong className="text-text-primary">{fmt(plan.tl)} ₺</strong></p>
        {priceTry != null && plan.tl>priceTry && <p className="text-xs text-text-secondary">После покупки останется на кошельке: {fmt(plan.tl-priceTry)} ₺</p>}
        <div className="flex items-center justify-between border-t border-border pt-3"><span className="text-sm">Стоимость кодов</span><strong className="text-2xl text-accent"><CurrencyPrice byn={plan.byn} base={`${fmt(plan.byn)} BYN`} /></strong></div>
        <button type="button" className="btn btn-primary btn-block" onClick={buy}><ShoppingCart className="h-5 w-5"/> Купить комплект кодов</button>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <Link href="/topup?region=TR" className="block text-center text-xs text-text-secondary hover:text-accent">Выбрать другие номиналы</Link>
      </>:<>
        <p className="text-sm text-text-secondary">Автоматический подбор сейчас недоступен. Выберите карты в разделе пополнения.</p>
        <Link href="/topup?region=TR" className="btn btn-primary btn-block">Выбрать коды пополнения</Link>
      </>}
    </section>
  );
}
