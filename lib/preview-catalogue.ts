import { IS_PREVIEW, previewRead } from './preview-mode';

// Fixed public catalog origin. No arbitrary host, forwarded headers, cookies,
// authentication, reviews, sitemap crawl, or write operations.
const ORIGIN = 'https://tg-shop-production-1b03.up.railway.app';
const API = ORIGIN + '/api/v1';
const LIST = new Set(['/products', '/products/count', '/products/featured', '/recommendations/popular']);
const SIMPLE = new Set(['/products/genres', '/categories', '/banners', '/collections', '/sale-collections']);
const PRODUCT_QUERY = new Set(['category_id','search','product_type','sort','genre','platform','limit','offset','is_preorder','task_type','region','section','price_min','price_max','discount_min']);
const PUBLIC_FIELDS = new Set('id category_id title description image_url price_uah price_try price_inr price_pln price_byn price_byn_tr platform rating is_featured discount_pct discount_until release_date product_type is_preorder task_type region genre requires_ps_plus lang_audio lang_subs editions canonical_id name is_default sort_order edition_name old_price_uah old_price_try ps_store_url is_free linked_product_id price_confirmed edition_label edition_type features top_category subtitle link_ua link_tr link_url gradient collection_slug slug icon products path count'.split(' '));
const blocked = (status = 403) => ({ status, data: { detail: 'Preview catalogue request blocked or unavailable' } });
type Reply = { status: number; data: unknown };

export function previewCataloguePath(input: string): string | null {
  if (input.length > 1024 || !input.startsWith('/') || input.startsWith('//') || /[\\#]/.test(input)) return null;
  let url: URL;
  try { url = new URL(input, 'http://preview.invalid'); } catch { return null; }
  if (url.origin !== 'http://preview.invalid') return null;
  const path = url.pathname;
  const product = /^\/products\/\d{1,9}(?:\/(?:editions|dlc))?$/.test(path);
  const collection = /^\/collections\/[a-zA-Z0-9_-]{1,100}$/.test(path) || /^\/sale-collections\/[a-zA-Z0-9_-]{1,100}(?:\/[a-zA-Z0-9_-]{1,100}){0,2}$/.test(path);
  if (!LIST.has(path) && !SIMPLE.has(path) && !product && !collection) return null;
  const seen = new Set<string>();
  const params = new URLSearchParams();
  for (const [key, value] of Array.from(url.searchParams.entries())) {
    if (seen.has(key) || !value || value.length > 100 || /[\u0000-\u001f\u007f]/.test(value)) return null;
    seen.add(key);
    const permitted = path === '/products' || path === '/products/count' ? PRODUCT_QUERY.has(key)
      : path === '/products/featured' || path === '/recommendations/popular' ? ['limit','region'].includes(key)
      : path.endsWith('/editions') ? key === 'region' : false;
    if (!permitted) return null;
    if (key === 'region' && !['UA','TR','PL','IN'].includes(value)) return null;
    if (key === 'limit' && (!/^\d{1,3}$/.test(value) || +value < 1 || +value > 100)) return null;
    if (key === 'offset' && (!/^\d{1,5}$/.test(value) || +value > 10000)) return null;
    if (['category_id','price_min','price_max','discount_min'].includes(key) && (!/^\d{1,8}(?:\.\d{1,2})?$/.test(value) || +value > 100000)) return null;
    // Temporary preview-only compatibility while the live backend has no GTA aliases.
    // Both list and count use the same canonical query; no extra upstream requests.
    const searchValue = key === 'search' && /^(?:gta|гта|g\.t\.a\.?)$/i.test(value.trim())
      ? 'Grand Theft Auto' : value;
    params.set(key, searchValue);
  }
  if (LIST.has(path) && path !== '/products/count' && !params.has('limit')) params.set('limit', '30');
  params.sort();
  return path + (params.size ? '?' + params.toString() : '');
}

export function previewImage(url: string | null | undefined): string {
  if (!url) return '/placeholder.png';
  if (/^\/(?:images\/[a-zA-Z0-9_./-]+|placeholder\.png|logo\.png)$/.test(url) && !url.includes('..')) return url;
  try {
    const u = new URL(url, ORIGIN);
    if (u.protocol !== 'https:' || u.username || u.password || u.port) return '/placeholder.png';
    if (u.hostname.endsWith('.playstation.net') || u.hostname.endsWith('.playstation.com')) return u.toString();
    if (u.origin === ORIGIN && /^\/(?:static|uploads|media|banners|images)\//.test(u.pathname) && /\.(?:jpe?g|png|webp|avif|gif)$/i.test(u.pathname)) {
      u.search = ''; u.hash = ''; return u.toString();
    }
  } catch { /* keep local placeholder */ }
  return '/placeholder.png';
}

// Keep only the public storefront data model. No supplier cost, user/order
// details or unknown properties, including within nested product collections.
function publicData(value: unknown, depth = 0): unknown {
  if (depth > 12) return null;
  if (Array.isArray(value)) return value.slice(0, 100).map(v => publicData(v, depth + 1));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([k]) => PUBLIC_FIELDS.has(k))
      .map(([k,v]) => [k, k === 'image_url' ? previewImage(typeof v === 'string' ? v : null) : publicData(v, depth + 1)]));
  }
  return value;
}

const cache = new Map<string, { until: number; reply: Reply }>();
const pending = new Map<string, Promise<Reply>>();
let started: number[] = [];
let failures = 0;
let cooldownUntil = 0;
const TTL = 180_000;

async function upstream(path: string): Promise<Reply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(API + path, {
      method: 'GET', headers: { Accept: 'application/json' },
      credentials: 'omit', redirect: 'error', cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('application/json')) {
      if (response.status === 404) return { status: 404, data: { detail: 'Product or collection not found' } };
      throw new Error('Upstream unavailable');
    }
    const reader = response.body.getReader();
    let bytes = 0;
    const decoder = new TextDecoder();
    let body = '';
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4 * 1024 * 1024) { await reader.cancel(); throw new Error('Response too large'); }
      body += decoder.decode(value, {stream: true});
    }
    body += decoder.decode();
    const reply = {status: 200, data: publicData(JSON.parse(body))};
    failures = 0;
    return reply;
  } catch {
    if (++failures >= 3) { cooldownUntil = Date.now() + 60_000; failures = 0; }
    return blocked(503);
  } finally { clearTimeout(timer); }
}

// Reserve capacity for the shared top-up catalogue, not additional requests.
// The original hard ceiling (8 in-flight / 30 starts per minute) and
// circuit-breaker still apply to every endpoint.
export function previewCapacity(topup: boolean, inFlight: number, recent: number, cooling: boolean): string | null {
  if (cooling) return 'cooldown';
  if (inFlight >= (topup ? 8 : 6)) return 'concurrency';
  if (recent >= (topup ? 30 : 26)) return 'rate';
  return null;
}

export async function readPreviewCatalogue(input: string): Promise<Reply> {
  // Browser and build-time execution can never access the upstream directly.
  if (!IS_PREVIEW || typeof window !== 'undefined' || process.env.PREVIEW_CATALOG_READ !== '1') return previewRead(input);
  if (input === '/health') return {status: 200, data: {mode:'preview',catalogue:'read-only',writes:'disabled'}};
  if (input.startsWith('/products/sitemap') || input === '/store/reviews' || /^\/products\/\d+\/reviews$/.test(input)) return previewRead(input);
  const path = previewCataloguePath(input);
  if (!path) return blocked();
  const now = Date.now();
  const hit = cache.get(path);
  if (hit && hit.until > now) return hit.reply;
  const inFlight = pending.get(path);
  if (inFlight) return inFlight;
  started = started.filter(t => t > now - 60_000);
  const isTopup = path.startsWith('/products?') && new URL(path,'http://preview.invalid').searchParams.get('product_type') === 'topup';
  const reason = previewCapacity(isTopup, pending.size, started.length, cooldownUntil > now);
  if (reason) {
    if (isTopup) console.warn('[preview topup] catalogue protection: '+reason);
    return blocked(503);
  }
  started.push(now);
  const request = upstream(path).then(reply => {
    if (isTopup) console.info('[preview topup] status='+reply.status+' count='+(Array.isArray(reply.data)?reply.data.length:'n/a'));
    if (reply.status === 200) {
      if (cache.size >= 120) cache.delete(cache.keys().next().value!);
      cache.set(path, {until:Date.now() + TTL, reply});
    }
    return reply;
  }).finally(() => pending.delete(path));
  pending.set(path, request);
  return request;
}
