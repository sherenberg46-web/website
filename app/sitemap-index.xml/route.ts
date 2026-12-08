import { getSitemapCount } from '@/lib/api';
import { getSiteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';
import { SITEMAP_CHUNK, xmlEscape, sitemapUnavailable } from '@/lib/sitemap-utils';

export async function GET() {
  try {
    const total = await getSitemapCount();
    const chunks = Math.max(1, Math.ceil(total / SITEMAP_CHUNK));
    const siteUrl = getSiteUrl();
    const entries = Array.from({ length: chunks }, (_, i) =>
      `<sitemap><loc>${xmlEscape(`${siteUrl}/sitemap/${i}.xml`)}</loc></sitemap>`
    ).join('');
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</sitemapindex>`, {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300, stale-if-error=86400' },
    });
  } catch {
    // Do not report a partial/empty sitemap as successful during an API outage.
    return sitemapUnavailable();
  }
}
