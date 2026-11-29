import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { guides } from '../guides-data';

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const g = guides.find((x) => x.slug === params.slug);
  if (!g) return {};
  return {
    title: g.metaTitle,
    description: g.metaDesc,
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { title: g.metaTitle, description: g.metaDesc, type: 'article' },
  };
}

export default function GuidePage({ params }: { params: { slug: string } }) {
  const g = guides.find((x) => x.slug === params.slug);
  if (!g) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: g.breadcrumbJsonLd }} />
      {g.faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: g.faqJsonLd }} />
      )}
      <Link
        href="/guides"
        className="text-sm text-text-muted transition-colors hover:text-accent"
      >
        ← Все гайды
      </Link>
      <article className="guide-content mt-4 text-text-primary">
        <h1 className="text-3xl font-extrabold">{g.h1}</h1>
        <div className="mt-6" dangerouslySetInnerHTML={{ __html: g.bodyHtml }} />
      </article>
      <section className="mt-8 rounded-xl border border-border bg-bg-card p-4">
        <h2 className="text-xl font-bold">Выберите игры и пополнение PlayStation</h2>
        <p className="mt-2 text-sm text-text-secondary">Посмотрите действующие цены и доступные товары в магазине.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link className="btn btn-primary" href={g.cta?.href ?? (g.slug === 'region-ua-akkaunt-playstation' ? '/topup' : '/games/ps')}>{g.cta?.label ?? (g.slug === 'region-ua-akkaunt-playstation' ? 'Пополнение PSN' : 'Каталог игр PS4 и PS5')}</Link>
          <Link className="btn btn-secondary" href="/subscriptions/ps-plus">Подписки PS Plus</Link>
          <Link className="btn btn-secondary" href="/sale">Скидки на игры</Link>
          {g.slug === 'kak-kupit-igru-ps5-v-belarusi' && <><Link className="btn btn-secondary" href="/games/ps5">Игры PS5</Link><Link className="btn btn-secondary" href="/games/ps4">Игры PS4</Link></>}
          {g.slug === 'region-ua-akkaunt-playstation' && <Link className="btn btn-secondary" href="/topup/ukraine">Пополнение PSN Украина</Link>}
        </div>
      </section>
    </div>
  );
}
