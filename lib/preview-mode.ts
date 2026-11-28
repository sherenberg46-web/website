// Explicit build-time flag. The production default remains false.
export const IS_PREVIEW = process.env.NEXT_PUBLIC_GAMESTORE_PREVIEW === '1';

// Offline stage: no fabricated catalogue prices and no upstream fallback.
export function previewRead(path: string): { status: number; data: unknown } {
  const url = new URL(path, 'http://preview.invalid');
  if (url.origin !== 'http://preview.invalid') return { status: 403, data: { detail: 'Preview blocked' } };
  const route = url.pathname;
  if (route === '/health') {
    return { status: 200, data: { mode: 'preview', catalogue: 'offline', writes: 'disabled' } };
  }
  if (route === '/products/count' || route === '/products/sitemap/count') {
    return { status: 200, data: { count: 0 } };
  }
  if (route === '/store/reviews' || /^\/products\/\d+\/reviews$/.test(route)) {
    return { status: 200, data: { average: 0, count: 0, items: [] } };
  }
  if (['/products', '/products/sitemap', '/products/featured', '/products/genres', '/banners', '/categories', '/collections', '/sale-collections', '/recommendations/popular'].includes(route)) {
    return { status: 200, data: [] };
  }
  // Never falsely report that an actual cart item has been deleted.
  return { status: 503, data: { detail: 'Offline preview: catalogue not connected' } };
}
