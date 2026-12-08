export const SITEMAP_CHUNK = 5000;
export function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
export function sitemapPartIndex(file: string): number | null {
  if (!/^(0|[1-9][0-9]*)\.xml$/.test(file)) return null;
  const index = Number(file.slice(0, -4));
  return Number.isSafeInteger(index * SITEMAP_CHUNK) ? index : null;
}
export function sitemapUnavailable() {
  return new Response('Sitemap temporarily unavailable', { status: 503, headers: { 'Retry-After': '300', 'Cache-Control': 'no-store' } });
}
