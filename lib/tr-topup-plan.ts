import type { Product } from './types';

export type TrCard = { id: number; title: string; tl: number; byn: number; image: string };
export type TrPlan = { lines: { card: TrCard; qty: number }[]; tl: number; byn: number };
const KNOWN = [250,500,750,1000,1500,2000,2500,3000,4000,5000];

export function trCards(products: Product[]): TrCard[] {
  const seen = new Set<number>();
  const out: TrCard[] = [];
  for (const p of products) {
    if (p.product_type !== 'topup' || !/store tl|лир/i.test(p.title) ||
        !Number.isSafeInteger(p.id) || p.id <= 0 || seen.has(p.id)) continue;
    // Same denomination markers as the existing wallet page, including grouped thousands.
    const raw = p.title.match(/\b\d{1,3}(?:[ \u00a0\u202f]\d{3})+\b|\b\d+\b/)?.[0];
    const tl = Number(raw?.replace(/\s/g, ''));
    const byn = p.price_byn;
    if (!KNOWN.includes(tl) || typeof byn !== 'number' || !Number.isFinite(byn) || byn <= 0) continue;
    seen.add(p.id);
    out.push({id:p.id,title:p.title,tl,byn,image:'/images/topup'+tl+'-tr.jpg'});
  }
  return out.sort((a,b)=>b.tl-a.tl || a.byn-b.byn || a.id-b.id);
}

type Node = { cost: number; count: number; previous: Node | null; card?: TrCard; qty: number };

/** Cheapest sufficient bundle, then fewer codes, then smaller excess.
 * Bounded to the existing order API's 10 units per product. No price conversion.
 */
export function cheapestTrPlan(cards: TrCard[], priceTry: number | null): TrPlan | null {
  if (priceTry == null || !Number.isFinite(priceTry) || priceTry <= 0 || priceTry > 50000 || !cards.length) return null;
  const target = Math.ceil(priceTry);
  const limit = target + Math.max(...cards.map(c=>c.tl)) - 1;
  const dp: (Node | undefined)[] = Array(limit+1);
  dp[0] = {cost:0,count:0,previous:null,qty:0};
  // Binary decomposition of ten copies: 1+2+4+3. Descending sums prevent reuse.
  for (const card of cards) {
    for (const qty of [1,2,4,3]) {
      const tl = card.tl*qty;
      const cents = Math.round(card.byn*100)*qty;
      for (let sum=limit;sum>=tl;sum--) {
        const prev = dp[sum-tl];
        if (!prev) continue;
        const cost=prev.cost+cents, count=prev.count+qty, old=dp[sum];
        if (!old || cost<old.cost || (cost===old.cost && count<old.count)) {
          dp[sum]={cost,count,previous:prev,card,qty};
        }
      }
    }
  }
  let best=-1;
  for(let sum=target;sum<=limit;sum++) {
    const n=dp[sum], old=best<0?undefined:dp[best];
    if(n && (!old || n.cost<old.cost || (n.cost===old.cost && n.count<old.count))) best=sum;
  }
  if(best<0) return null;
  const lines=new Map<number,{card:TrCard;qty:number}>();
  for(let n=dp[best];n?.card;n=n.previous ?? undefined) {
    const old=lines.get(n.card.id);
    lines.set(n.card.id,{card:n.card,qty:(old?.qty??0)+n.qty});
  }
  return {lines:Array.from(lines.values()).sort((a,b)=>b.card.tl-a.card.tl),tl:best,byn:dp[best]!.cost/100};
}
