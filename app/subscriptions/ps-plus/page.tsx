import type { Metadata } from 'next';
import Link from 'next/link';
import { PricingTable } from '@/components/subscriptions/PricingTable';
import { jsonLd } from '@/lib/json-ld';
import { getSiteUrl } from '@/lib/site-url';

export const metadata: Metadata = {
  title:'Купить PS Plus в Беларуси — Essential, Extra, Deluxe',
  description:'Подписки PlayStation Plus для PS4 и PS5. Сравните тарифы Essential, Extra и Deluxe для Украины и Турции, выберите срок и цену в BYN.',
  alternates:{canonical:'/subscriptions/ps-plus'},
};

export default function PSPlusPage() {
  const url=getSiteUrl();
  const breadcrumb={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
    {'@type':'ListItem',position:1,name:'Главная',item:url},
    {'@type':'ListItem',position:2,name:'Подписки',item:url+'/subscriptions'},
    {'@type':'ListItem',position:3,name:'PS Plus',item:url+'/subscriptions/ps-plus'}
  ]};
  return <div className="max-w-5xl mx-auto px-4 py-8">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumb)}} />
    <div className="mb-8 text-center">
      <p className="text-accent text-sm font-semibold uppercase tracking-widest mb-3">PlayStation Plus</p>
      <h1 className="text-2xl md:text-5xl font-bold tracking-tight mb-4">Купить PS Plus в Беларуси</h1>
      <p className="text-text-secondary max-w-xl mx-auto">Essential, Extra и Deluxe для PS4 и PS5. Выберите регион аккаунта, тариф и срок подписки.</p>
    </div>
    <PricingTable />
    <section className="mt-12 prose-dark">
      <h2>Как выбрать тариф PS Plus</h2>
      <h3>Essential</h3><p>Для сетевой игры, ежемесячных игр и облачных сохранений.</p>
      <h3>Extra</h3><p>Возможности Essential и доступ к каталогу игр на время действия подписки.</p>
      <h3>Deluxe</h3><p>Возможности Extra, классические игры и пробные версии отдельных игр.</p>
      <h2>Как выбрать регион и срок</h2><p>Регион подписки должен совпадать с регионом аккаунта. Сравните доступные сроки и цены в таблице выше. При смене действующего тарифа условия пересчёта срока зависят от правил PlayStation.</p>
      <p><Link href="/subscriptions">Все подписки PlayStation</Link> · <Link href="/topup">Пополнение PSN</Link> · <Link href="/games/ps5">Игры PS5</Link></p>
    </section>
  </div>;
}
