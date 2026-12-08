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
type ProductBrandInput = { title: string; product_type?: string | null; brand?: string | null };

/** Only publish an actual product brand, never infer it from the console or seller. */
export function verifiedProductBrand(product: ProductBrandInput): string | undefined {
  const brand = typeof product.brand === 'string' ? product.brand.trim() : '';
  if (brand) return brand;
  // The service's own brand is explicitly present in these subscription names.
  if (product.product_type !== 'subscription') return undefined;
  const title = product.title.normalize('NFKC').trim();
  if (/^(?:PlayStation|PS)\s*Plus\b/i.test(title)) return 'PlayStation';
  if (/^EA\s+Play\b/i.test(title)) return 'EA';
  if (/^(?:Xbox\s+)?Game\s+Pass\b/i.test(title)) return 'Xbox';
  if (/^Ubisoft\s*\+/i.test(title)) return 'Ubisoft';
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

  const brand = verifiedProductBrand(product);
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
