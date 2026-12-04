import { getSitemapCount } from '@/lib/api';
import { getSiteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';
const CHUNK = 5000;
const xmlEscape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export async function GET() {
  try {
    const total = await getSitemapCount();
    const chunks = Math.max(1, Math.ceil(total / CHUNK));
    const siteUrl = getSiteUrl();
    const entries = Array.from({ length: chunks }, (_, i) =>
      `<sitemap><loc>${xmlEscape(`${siteUrl}/sitemap/${i}.xml`)}</loc></sitemap>`
    ).join('');
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</sitemapindex>`, {
      headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300, stale-if-error=86400' },
    });
  } catch {
    // Do not report a partial/empty sitemap as successful during an API outage.
    return new Response('Sitemap temporarily unavailable', { status: 503, headers: { 'Retry-After': '300', 'Cache-Control': 'no-store' } });
  }
}
