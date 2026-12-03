import { CurrencyPrice } from '@/components/currency/CurrencyPrice';
import Link from 'next/link';

export function TrTopupNotice({ priceByn, priceTry }: { priceByn?: number | null; priceTry?: number | null }) {
  return (
    <div className="mt-4 rounded-xl border border-border bg-bg-card p-4 text-sm">
      <p className="font-semibold text-text-primary">🇹🇷 Покупка через коды пополнения PSN</p>
      {priceByn != null && priceByn > 0 && <p className="mt-2 text-xl font-bold text-accent">Ориентир: <CurrencyPrice byn={priceByn} /></p>}
      {priceTry != null && priceTry > 0 && <p className="mt-1 text-text-secondary">Цена в PS Store: {priceTry} TRY</p>}
      <p className="mt-2 text-text-secondary">Для турецкого аккаунта пополните кошелёк PSN кодами в лирах и купите игру. Итоговая стоимость зависит от выбранных номиналов.</p>
      <Link href="/topup?region=TR" className="btn btn-primary btn-block mt-3">Выбрать коды пополнения</Link>
    </div>
  );
}
