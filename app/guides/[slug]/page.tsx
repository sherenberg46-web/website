import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { guides } from '../guides-data';
import { guidePublished, guideRelated, guideMetadataOverrides, guideUpdated } from '../guide-seo';
import { GtaGuideOffer } from '@/components/guides/GtaGuideOffer';
import { jsonLd } from '@/lib/json-ld';
import { getSiteUrl } from '@/lib/site-url';

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) return {};
  const override = guideMetadataOverrides[g.slug];
  const title = override?.title ?? g.metaTitle;
  const description = override?.description ?? g.metaDesc;
  return {
    title,
    description,
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { title, description, type: 'article' },
  };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) notFound();
  const published = guidePublished[g.slug];
  const updated = guideUpdated[g.slug];
  const siteUrl = getSiteUrl();
  const url = `${siteUrl}/guides/${g.slug}`;
  const related = (guideRelated[g.slug] ?? []).flatMap((slug) => {
    const guide = guides.find((item) => item.slug === slug);
    return guide && guide.slug !== g.slug ? [guide] : [];
  });
  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: g.h1,
    description: guideMetadataOverrides[g.slug]?.description ?? g.metaDesc,
    inLanguage: 'ru-BY',
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    author: { '@type': 'Organization', name: 'GAME STORE', url: siteUrl },
    publisher: { '@type': 'Organization', name: 'GAME STORE', url: siteUrl },
    ...(published ? { datePublished: published } : {}),
    ...(updated ? { dateModified: updated } : {}),
  };
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleLd) }} />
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
        <p className="mt-3 text-sm text-text-secondary">
          Автор: GAME STORE
          {published && <> · Опубликовано: <time dateTime={published}>{published.split('-').reverse().join('.')}</time></>}
          {updated && <> · Обновлено: <time dateTime={updated}>{updated.split('-').reverse().join('.')}</time></>}
        </p>
        {g.slug === 'kak-kupit-igru-ps5-v-belarusi' && (
          <div className="mt-5 flex flex-wrap gap-2" aria-label="Каталог PlayStation">
            <Link className="btn btn-primary" href="/games/ps5">Посмотреть игры PS5</Link>
            <Link className="btn btn-secondary" href="/games/ps4">Посмотреть игры PS4</Link>
          </div>
        )}
        {g.slug === 'kak-kupit-gta-6-v-belarusi' && <GtaGuideOffer />}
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
      {related.length > 0 && (
        <section className="mt-8" aria-labelledby="related-guides">
          <h2 id="related-guides" className="text-xl font-bold">Читайте также</h2>
          <ul className="mt-3 space-y-3">
            {related.map((guide) => (
              <li key={guide.slug}>
                <Link className="text-accent hover:underline" href={`/guides/${guide.slug}`}>
                  {guide.h1}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
