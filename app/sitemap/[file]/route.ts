import { getSitemapCount, getSitemapEntries } from '@/lib/api';
import { getSiteUrl } from '@/lib/site-url';
import { gamePath } from '@/lib/product-url';
import { guides } from '../../guides/guides-data';
import { SITEMAP_CHUNK, xmlEscape, sitemapPartIndex, sitemapUnavailable } from '@/lib/sitemap-utils';

export const dynamic = 'force-dynamic';

const STATIC_PAGES: {
  path: string;
  priority: number;
  changeFrequency: 'daily' | 'weekly';
}[] = [
  { path: '', priority: 1.0, changeFrequency: 'daily' },
  { path: '/games', priority: 0.9, changeFrequency: 'daily' },
  // Посадочная под платформу. Пока каталог целиком PlayStation, платформа
  // одна; с добавлением Xbox/Steam здесь появятся /games/xbox и /games/steam.
  { path: '/games/ps', priority: 0.9, changeFrequency: 'daily' },
  { path: '/games/ps4', priority: 0.8, changeFrequency: 'daily' },
  { path: '/games/ps5', priority: 0.8, changeFrequency: 'daily' },
  { path: '/sale', priority: 0.9, changeFrequency: 'daily' },
  { path: '/new', priority: 0.8, changeFrequency: 'daily' },
  { path: '/preorders', priority: 0.8, changeFrequency: 'daily' },
  { path: '/subscriptions', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/subscriptions/ps-plus', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/ea-play', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/topup', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/topup/turkey', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/topup/ukraine', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/topup/poland', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/topup/india', priority: 0.8, changeFrequency: 'weekly' },
  // Витрина Xbox — пока одна страница: Game Pass Ultimate.
  { path: '/xbox', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/steam', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/how-to-buy', priority: 0.5, changeFrequency: 'weekly' },
  { path: '/payment', priority: 0.5, changeFrequency: 'weekly' },
  // Гайды — SEO-статьи с покупательским намерением, обновляются редко.
  { path: '/guides', priority: 0.7, changeFrequency: 'weekly' },
  ...guides.map(g => ({ path: '/guides/' + g.slug, priority: 0.7, changeFrequency: 'weekly' as const })),
  { path: '/guarantees', priority: 0.5, changeFrequency: 'weekly' },
  { path: '/contacts', priority: 0.5, changeFrequency: 'weekly' },
  // Правовые документы. Приоритет низкий — по ним не ищут, но в индексе они
  // нужны: поисковики считают их признаком настоящего магазина, а не витрины.
  { path: '/offer', priority: 0.3, changeFrequency: 'weekly' },
  { path: '/privacy', priority: 0.3, changeFrequency: 'weekly' },
  { path: '/refund', priority: 0.3, changeFrequency: 'weekly' },
];


export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const index = sitemapPartIndex((await params).file);
  if (index === null) return new Response('Not found', { status: 404 });
  try {
    const count = await getSitemapCount();
    const chunks = Math.max(1, Math.ceil(count / SITEMAP_CHUNK));
    if (index >= chunks) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    const rows = count === 0 ? [] : await getSitemapEntries(SITEMAP_CHUNK, index * SITEMAP_CHUNK);
    if (!Array.isArray(rows) || rows.length > SITEMAP_CHUNK) throw new Error('Invalid sitemap entries');
    if (count > 0 && rows.length === 0) return sitemapUnavailable();
    const siteUrl = getSiteUrl();
    const seen = new Set<number>();
    const products = rows.map(row => {
      if (!Number.isSafeInteger(row.id) || row.id <= 0 || seen.has(row.id)) throw new Error('Invalid or duplicate sitemap id');
      seen.add(row.id);
      const last = row.updated_at ? new Date(row.updated_at) : null;
      const lastmod = last && Number.isFinite(last.getTime()) ? '<lastmod>' + last.toISOString() + '</lastmod>' : '';
      return '<url><loc>' + xmlEscape(siteUrl + gamePath(row.id, row.platform)) + '</loc>' + lastmod + '</url>';
    });
    const staticPages = index === 0 ? STATIC_PAGES.map(p => '<url><loc>' + xmlEscape(siteUrl + p.path) + '</loc></url>') : [];
    return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + [...staticPages, ...products].join('') + '</urlset>', {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    });
  } catch {
    return sitemapUnavailable();
  }
}
