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
