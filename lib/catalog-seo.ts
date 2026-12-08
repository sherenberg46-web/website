const FILTERS = ['category_id','search','product_type','sort','genre','platform','is_preorder','task_type','price_min','price_max','discount_min'] as const;
export function catalogIndexing(base: string, params: Record<string,string|undefined>, pageSize: number) {
  const raw = params.offset;
  const offset = raw && /^\d+$/.test(raw) ? Number(raw) : 0;
  const invalid = raw !== undefined && (!/^\d+$/.test(raw) || !Number.isSafeInteger(offset) || offset % pageSize !== 0);
  const filtered = FILTERS.some(key => Boolean(params[key]));
  if (filtered || invalid) return { page:1, canonical:base, noindex:true };
  return { page:offset/pageSize+1, canonical:offset>0?base+'?offset='+offset:base, noindex:false };
}
export function isTopupOnlyGame(product: {region?:string|null;product_type?:string|null}, region: string) {
  return (product.region==='TR'||region==='TR') && (product.product_type==='game'||product.product_type==='dlc');
}
export function canPublishDirectOffer(product: {region?:string|null;product_type?:string|null;price_byn?:number|null}, region: string) {
  return !isTopupOnlyGame(product,region) && typeof product.price_byn==='number' && Number.isFinite(product.price_byn) && product.price_byn>0;
}

// Keep the default visible checkout price and structured data on the same source.
type PricedProduct = { id: number; price_byn: number | null; price_byn_tr?: number | null };
type PricedEdition = { linked_product_id: number | null; price_byn: number | null; price_byn_tr: number | null; is_free: boolean; price_confirmed?: boolean };

export function editionPrice(ed: PricedEdition, region: string): number | null {
  const p = region === 'TR' ? ed.price_byn_tr : ed.price_byn;
  return typeof p === 'number' && Number.isFinite(p) && p > 0 ? p : null;
}

export function isPriceUsable(ed: PricedEdition): boolean {
  return ed.is_free || ed.price_confirmed !== false;
}

export function productPriceForRegion(product: PricedProduct, region: string): number | null {
  return region === 'TR' ? product.price_byn_tr ?? product.price_byn : product.price_byn;
}

export function initialProductPrice(product: PricedProduct, editions: PricedEdition[], region: string): number | null {
  const selected = editions.find(e => e.linked_product_id === product.id);
  const base = productPriceForRegion(product, region);
  return selected && isPriceUsable(selected) ? editionPrice(selected, region) ?? base : base;
}

type ReviewData = {
  count: number;
  average: number;
  items: { author_name: string; rating: number; text: string; created_at: string }[];
};
type ProductBrandInput = { title: string; product_type?: string | null; brand?: string | null; platform?: string | null };

// Conservative franchise matches. Extend only with confirmed product names.
// Never use a broad publisher guess based on a single word inside a title.
const GAME_BRANDS: readonly [RegExp, string][] = [
  // Exact titles verified against the official PlayStation Store listings.
  [/^winx club\s*[-–—:]\s*moonlight quest(?:\s|$)/i, 'Balio Studio'],
  [/^train sim world\s*6\s*:\s*(?:great western express remastered route add-on|обновлённый маршрут great western express)(?:\s|$)/iu, 'Dovetail Games'],
  [/^(?:grand theft auto\b|gta\s*(?:[1-6]|iv|v|vi|online|san andreas|vice city|iii)\b|red dead redemption\b|red dead online\b|bully\b|l\.?\s*a\.?\s*noire\b)/i, 'Rockstar Games'],
  [/^(?:ea\s+sports\b|ea\s+fc\b|fc\s+\d{2}\b|fifa\s+\d{2}\b|ufc\s+\d+\b|madden\s+nfl\b|nhl\s+\d{2}\b)/i, 'EA Sports'],
  [/^(?:battlefield\b|need for speed\b|the sims\b|dragon age\b|mass effect\b|titanfall\b|dead space\b|star wars jedi\s*[:\-]?\s*(?:fallen order|survivor)\b)/i, 'EA'],
  [/^(?:assassin['’]?\s*s\s+creed\b|assassins creed\b|far cry\b|tom clancy['’]?\s*s\b|watch\s*dogs\b|just dance\b|prince of persia\b|the crew\s+(?:2|motorfest)\b|rainbow six siege\b|ghost recon\b)/i, 'Ubisoft'],
];

function normalizedBrandTitle(title: string): string {
  return title.replace(/[™®©]/g, '').normalize('NFKC').replace(/\s+/g, ' ').trim();
}

/** Known product/service brands take precedence over the platform fallback. */
export function verifiedProductBrand(product: ProductBrandInput): string | undefined {
  const brand = typeof product.brand === 'string' ? product.brand.trim() : '';
  if (brand) return brand;
  const title = normalizedBrandTitle(product.title);
  if (product.product_type === 'subscription') {
    if (/^(?:PlayStation|PS)\s*Plus\b/i.test(title)) return 'PlayStation';
    if (/^EA\s+Play\b/i.test(title)) return 'EA';
    if (/^(?:Xbox\s+)?Game\s+Pass\b/i.test(title) || /^Xbox\s+Live\s+Gold\b/i.test(title)) return 'Xbox';
    if (/^Ubisoft\s*(?:\+|Plus\b|Classics?\b)/i.test(title)) return 'Ubisoft';
    if (/^(?:GTA|Grand Theft Auto)\s*\+/i.test(title)) return 'Rockstar Games';
    return undefined;
  }
  if (product.product_type === 'topup' || product.product_type === 'key') {
    if (/^(?:PlayStation\b|PSN\b|PS\s+Store\b)/i.test(title)) return 'PlayStation';
    if (/^Xbox\b/i.test(title)) return 'Xbox';
    if (/^Steam\b/i.test(title)) return 'Steam';
  }
  if (product.product_type === 'game' || product.product_type === 'dlc' || product.product_type === 'key') {
    // Strip only explicit edition prefixes; don't search arbitrary substrings.
    const gameTitle = title.replace(/^(?:(?:стандартное|расширенное|полное|золотое|премиальное|делюкс|окончательное)\s+издание|(?:standard|deluxe|ultimate|gold|premium|complete)\s+edition)\s*[:–—-]?\s+/iu, '');
    return GAME_BRANDS.find(([pattern]) => pattern.test(gameTitle))?.[1];
  }
  return undefined;
}

/** Owner-selected SEO fallback: use the storefront platform when a brand is unknown.
 * This is not a verified publisher. Do not display the fallback as an actual publisher.
 * Do not apply a console fallback to unrecognized subscriptions or unrelated platforms.
 */
export function productSeoBrand(product: ProductBrandInput, platforms: string[] = []): string | undefined {
  const known = verifiedProductBrand(product);
  if (known) return known;
  if (product.product_type === 'subscription') return undefined;
  if (!['game', 'dlc', 'topup', 'key'].includes(product.product_type ?? '')) return undefined;
  const platform = [product.platform ?? '', ...platforms].join(' ').toLowerCase();
  const xbox = /\bxbox\b/.test(platform);
  const steam = /\b(?:steam|pc)\b/.test(platform);
  const ps = /\b(?:ps[345]?|playstation\s*[345]?)\b/.test(platform);
  // Mixed platform data does not identify one storefront unambiguously.
  if (Number(xbox) + Number(steam) + Number(ps) > 1) return undefined;
  if (xbox) return 'Xbox';
  if (steam) return 'Steam';
  if (ps) return 'PlayStation';
  // Existing PlayStation catalog uses PS, PS4, PS5, or null for legacy games.
  // Exclude unknown explicit platforms rather than assigning PlayStation to them.
  if (!platform.trim() && (product.product_type === 'game' || product.product_type === 'dlc')) return 'PlayStation';
  return undefined;
}

type ProductMarkupInput = {
  product: PricedProduct & ProductBrandInput & { region?: string | null; is_preorder?: boolean | number | null };
  editions: PricedEdition[];
  region: string;
  reviews: ReviewData;
  canonical: string;
  description: string;
  image: string;
  platforms: string[];
};

const validRating = (rating: number) => Number.isFinite(rating) && rating >= 1 && rating <= 5;

function absoluteImage(image: string, canonical: string): string | undefined {
  try {
    const url = new URL(image, canonical);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Never emit an empty Product entity or invent an offer/review. */
export function buildProductJsonLd({ product, editions, region, reviews, canonical, description, image, platforms }: ProductMarkupInput) {
  const price = initialProductPrice(product, editions, region);
  const hasOffer = !isTopupOnlyGame(product, region) &&
    typeof price === 'number' && Number.isFinite(price) && price > 0;
  const hasAggregate = Number.isSafeInteger(reviews.count) && reviews.count > 0 && validRating(reviews.average);
  const approved = reviews.count > 0 ? reviews.items.filter(r => validRating(r.rating) && r.author_name?.trim()).slice(0, 20) : [];
  if (!hasOffer && !hasAggregate && approved.length === 0) return null;

  const brand = productSeoBrand(product, platforms);
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description,
    image: absoluteImage(image, canonical),
    sku: String(product.id),
    url: canonical,
    ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}),
    ...(platforms.length ? { gamePlatform: platforms } : {}),
    ...(hasAggregate ? { aggregateRating: {
      '@type': 'AggregateRating', ratingValue: reviews.average, reviewCount: reviews.count, bestRating: 5, worstRating: 1,
    } } : {}),
    ...(approved.length ? { review: approved.map(r => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.author_name.trim() },
      reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
      ...(r.text ? { reviewBody: r.text } : {}),
      ...(r.created_at ? { datePublished: r.created_at.slice(0, 10) } : {}),
    })) } : {}),
    ...(hasOffer ? { offers: {
      '@type': 'Offer', url: canonical, price, priceCurrency: 'BYN',
      availability: product.is_preorder ? 'https://schema.org/PreOrder' : 'https://schema.org/InStock',
      seller: { '@type': 'Organization', name: 'GAME STORE' },
    } } : {}),
  };
}
