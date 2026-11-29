// Run before the isolated Next.js build. No network, no credentials.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
assert.equal(process.env.NEXT_PUBLIC_GAMESTORE_PREVIEW, '1', 'Preview flag must be explicitly enabled');
const source = fs.readFileSync('lib/preview-mode.ts', 'utf8');
const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, reportDiagnostics: true });
assert.equal(result.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
const sandbox = { exports: {} };
new Function('exports', 'process', result.outputText)(sandbox.exports, process);
const { IS_PREVIEW, previewRead } = sandbox.exports;
assert.equal(IS_PREVIEW, true);
for (const [path, expected] of [
  ['/health', 200], ['/products?limit=12', 200], ['/products/count', 200],
  ['/products/sitemap/count', 200], ['/products/123', 503],
  ['/products/123/editions', 503], ['/loyalty/me', 503],
  ['/web-orders', 503], ['/web-orders/check-promo', 503],
  ['/consultant/chat', 503], ['https://example.invalid/products', 403],
  ['//example.invalid/products', 403],
]) assert.equal(previewRead(path).status, expected, path);
assert.deepEqual(previewRead('/products').data, []);
assert.deepEqual(previewRead('/health').data, { mode: 'preview', catalogue: 'offline', writes: 'disabled' });
const config = require('../next.config.js');
(async () => {
  const rules = await config.headers();
  const headers = rules.flatMap(rule => rule.headers);
  assert.ok(headers.some(h => h.key === 'X-Robots-Tag' && h.value.includes('noindex')));
  assert.ok(headers.some(h => h.key === 'Content-Security-Policy' && h.value.includes("connect-src 'self'") && h.value.includes("form-action 'none'")));
  console.log('Offline preview checks passed; Next.js build follows.');
})().catch(e => { console.error(e); process.exitCode = 1; });

// Verify URL allowlist and image policy in a mocked module without network.
const catalogueSource = fs.readFileSync('lib/preview-catalogue.ts','utf8');
const compiled = ts.transpileModule(catalogueSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});
assert.equal(compiled.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
const cat = {exports:{}};
new Function('exports','require','process',compiled.outputText)(cat.exports,id=>{assert.equal(id,'./preview-mode');return sandbox.exports;},process);
const {previewCataloguePath,previewImage}=cat.exports;
for(const path of ['/products?limit=12&region=UA','/products?task_type=sales&limit=12','/products/count?product_type=game','/products/123','/products/123/editions?region=UA','/recommendations/popular?limit=20','/banners','/collections/ea-play']) assert.ok(previewCataloguePath(path),path);
for(const path of ['/web-orders','/loyalty/me','/recommendations/view','/products/123/reviews','/products/sitemap','//example.invalid/products','/products?limit=500','/products?limit=1&limit=2','/products?token=x','/products?offset=999999']) assert.equal(previewCataloguePath(path),null,path);
assert.equal(previewImage('https://example.invalid/x.jpg'),'/placeholder.png');
assert.equal(previewImage('/api/v1/loyalty/me'),'/placeholder.png');
assert.equal(previewImage('/images/ea-play-wide.jpg'),'/images/ea-play-wide.jpg');
for (const q of ['gta','ГТА','GTA','G.T.A.']) {
  for (const path of ['/products','/products/count']) {
    const result = previewCataloguePath(path+'?search='+encodeURIComponent(q)+'&region=UA&product_type=game');
    assert.ok(result);
    assert.equal(new URL(result,'http://preview.invalid').searchParams.get('search'),'Grand Theft Auto');
  }
}
console.log('Public catalogue allowlist checks passed (no network).');

const trPlanSource = fs.readFileSync('lib/tr-topup-plan.ts','utf8');
const trPlanCompiled = ts.transpileModule(trPlanSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});
assert.equal(trPlanCompiled.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
const trPlanModule = {exports:{}};
new Function('exports',trPlanCompiled.outputText)(trPlanModule.exports);
const {trCards,cheapestTrPlan}=trPlanModule.exports;
const testCards=trCards([
 {id:1,title:'PlayStation Store TL 1 000',product_type:'topup',price_byn:80},
 {id:2,title:'250 лир',product_type:'topup',price_byn:21},
 {id:3,title:'500 лир',product_type:'topup',price_byn:45},
 {id:4,title:'1500 лир',product_type:'topup',price_byn:125},
 {id:5,title:'1000 гривен',product_type:'topup',price_byn:1},
 {id:6,title:'1000 лир',product_type:'topup',price_byn:0}
]);
const example=cheapestTrPlan(testCards,1250);
assert.equal(example.tl,1250);assert.equal(example.byn,101);
assert.deepEqual(example.lines.map(x=>[x.card.tl,x.qty]),[[1000,1],[250,1]]);
assert.equal(cheapestTrPlan(testCards,1250.01).tl,1500);
assert.equal(cheapestTrPlan(testCards,null),null);
assert.equal(cheapestTrPlan(testCards,0),null);
assert.equal(cheapestTrPlan([testCards.find(c=>c.id===2)],2750),null);
assert.equal(cheapestTrPlan([],1250),null);
console.log('Turkish PSN bundle checks passed (synthetic prices, no network).');

const seoSource=fs.readFileSync('lib/catalog-seo.ts','utf8');
const seoCompiled=ts.transpileModule(seoSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true});
assert.equal(seoCompiled.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
const seoModule={exports:{}};
new Function('exports',seoCompiled.outputText)(seoModule.exports);
const {catalogIndexing,canPublishDirectOffer}=seoModule.exports;
assert.deepEqual(catalogIndexing('/games/ps',{},20),{page:1,canonical:'/games/ps',noindex:false});
assert.deepEqual(catalogIndexing('/games/ps',{offset:'20'},20),{page:2,canonical:'/games/ps?offset=20',noindex:false});
assert.equal(catalogIndexing('/games/ps',{platform:'PS5'},20).noindex,true);
assert.equal(catalogIndexing('/sale',{sort:'price_asc',offset:'24'},24).noindex,true);
assert.equal(catalogIndexing('/games',{offset:'-1'},20).noindex,true);
assert.equal(catalogIndexing('/games',{utm_source:'test'},20).noindex,false);
assert.equal(canPublishDirectOffer({region:'TR',product_type:'game',price_byn:120},'UA'),false);
assert.equal(canPublishDirectOffer({region:'UA',product_type:'game',price_byn:120},'TR'),false);
assert.equal(canPublishDirectOffer({region:'UA',product_type:'game',price_byn:120},'UA'),true);
assert.equal(canPublishDirectOffer({region:'UA',product_type:'game',price_byn:null},'UA'),false);
console.log('SEO indexing and direct-offer checks passed (no network).');

const {previewCapacity}=cat.exports;
assert.equal(previewCapacity(false,6,0,false),'concurrency');
assert.equal(previewCapacity(true,6,26,false),null);
assert.equal(previewCapacity(false,0,26,false),'rate');
assert.equal(previewCapacity(true,8,0,false),'concurrency');
assert.equal(previewCapacity(true,0,30,false),'rate');
assert.equal(previewCapacity(true,0,0,true),'cooldown');
console.log('Preview top-up reservation checks passed (hard protection ceilings unchanged).');
