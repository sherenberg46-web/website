// Isolated full Next.js build + HTTP/browser checks. No production API or real orders.
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const apiPort = 3191, sitePort = 3190;
const origin = 'http://127.0.0.1:' + sitePort;
const apiOrigin = 'http://127.0.0.1:' + apiPort;
const canonicalOrigin = 'https://www.gamesstore.by';
const base = { category_id:1, title:'Fixture game', description:'Test game description', image_url:'/images/mobile-nav/playstation.svg', price_uah:1000, price_try:500, price_inr:null, price_pln:null, price_byn:100, price_byn_tr:120, platform:'PS5', rating:0, is_featured:false, discount_pct:0, discount_until:null, release_date:'2026-11-01', product_type:'game', is_preorder:false, store_price:null, cost_byn:null, task_type:null, region:'UA', genre:'Action', requires_ps_plus:false, lang_audio:[], lang_subs:[], editions:[], canonical_id:null };
const products = [
  { ...base, id:101, title:'Fixture UA game' },
  { ...base, id:102, title:'Fixture TR game', region:'TR' },
  { ...base, id:103, title:'Fixture unavailable', price_byn:null, price_byn_tr:null },
  { ...base, id:104, title:'Fixture preorder', is_preorder:true },
  { ...base, id:105, title:'Fixture TR reviewed', region:'TR' },
  { ...base, id:106, title:'Grand Theft Auto VI' },
  { ...base, id:107, title:'EA SPORTS™ UFC® 5' },
  { ...base, id:108, title:'Assassin’s Creed® Shadows' },
  { ...base, id:109, title:'Fixture Xbox game', platform:'Xbox Series X' },
  { ...base, id:110, title:'Fixture Steam game', platform:'Steam' },
  { ...base, id:111, title:'EA Play 12 месяцев', product_type:'subscription' },
  { ...base, id:112, title:'PS Plus Deluxe', product_type:'subscription' },
  { ...base, id:113, title:'Ubisoft+ Classics', product_type:'subscription' },
  { ...base, id:114, title:'GTA+', product_type:'subscription' },
  { ...base, id:115, title:'Xbox Game Pass Ultimate', product_type:'subscription', platform:'Xbox' },
  { ...base, id:116, title:'PSN 1000 UAH', product_type:'topup' },
  { ...base, id:117, title:'Fixture Unknown subscription', product_type:'subscription' },
  { ...base, id:118, title:'Fixture TR duplicate', region:'TR', canonical_id:101 },
  { ...base, id:119, title:'Fixture cheap game', price_byn:25 },
  { ...base, id:99637, title:'Winx Club - Moonlight Quest', platform:'PS4', price_byn:145 },
  { ...base, id:91967, title:'Стандартное издание EA SPORTS FC™ 27 для PS4 и PS5', platform:'PS4, PS5', price_byn:234 },
  { ...base, id:88258, title:'Train Sim World® 6: Обновлённый маршрут Great Western Express', platform:'PS4, PS5', price_byn:111 },
];
const edition = { id:201, linked_product_id:101, edition_name:'Standard', price_uah:900, price_try:450, price_byn:90, price_byn_tr:110, old_price_uah:null, old_price_try:null, discount_pct:0, platform:'PS5', ps_store_url:null, region:'UA', is_free:false, price_confirmed:true };
const emptyReviews = { count:0, average:0, items:[] };
const approvedReviews = { count:1, average:5, items:[{id:1,author_name:'Fixture reviewer',rating:5,text:'Test review',created_at:'2026-12-01'}] };
const orders = [];
let failLastPart = true;
const mock = http.createServer(async (req,res) => {
  const url = new URL(req.url,apiOrigin);
  const path = url.pathname.replace(/^\/api\/v1/,'');
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','*');
  res.setHeader('Content-Type','application/json');
  const send = (body,status=200) => {res.statusCode=status;res.end(JSON.stringify(body));};
  if(req.method==='OPTIONS'){res.statusCode=204;res.end();return;}
  if(path==='/products/sitemap/count')return send({count:10001});
  if(path==='/products/sitemap'){
    const offset=Number(url.searchParams.get('offset')||0);
    if(offset===10000 && failLastPart){failLastPart=false;return send({detail:'Temporary unavailable'},503);}
    if(offset>=15000)return send([]);
    return send([{id:[101,109,104][offset/5000],platform:offset===5000?'Xbox':'PS5',updated_at:'2026-12-01T00:00:00Z'}]);
  }
  if(path==='/products/count')return send({count:60});
  if(path==='/products/genres')return send(['Action']);
  if(path==='/store/reviews')return send(emptyReviews);
  const match=path.match(/^\/products\/(\d+)(?:\/(editions|dlc|reviews))?$/);
  if(match){
    const p=products.find(v=>v.id===Number(match[1]));
    if(!p)return send({detail:'Not found'},404);
    if(match[2]==='editions')return send(p.id===101?[edition]:[]);
    if(match[2]==='dlc')return send([]);
    if(match[2]==='reviews')return send(p.id===105?approvedReviews:emptyReviews);
    return send(p);
  }
  if(path==='/products'||path==='/products/featured'||path==='/recommendations/popular'){
    if(url.searchParams.get('product_type')==='topup')return send([]);
    return send(products.filter(p=>p.region==='UA'));
  }
  if(path==='/web-orders'&&req.method==='POST'){
    let body='';for await(const chunk of req)body+=chunk;
    const order = JSON.parse(body);
    orders.push(order);
    const discount = order.promo_code === 'FIXTURE' ? 5 : 0;
    return send({order_id:1234,message:'ok',total_byn:90-discount-(order.points_to_spend||0)/10,promo_percent:discount?5:0},201);
  }
  if(path==='/web-orders/check-promo'){
    let body='';for await(const chunk of req)body+=chunk;
    const valid=JSON.parse(body).code==='FIXTURE';
    return send({valid,percent:valid?5:0,discount_byn:valid?5:0,reason:valid?'':'Код не найден'});
  }
  if(path==='/loyalty/me')return send({enabled:true,balance:50,points_per_byn:10,earn_step_byn:10,max_spend_share:.25,welcome_left:0,welcome_min_order_byn:null});
  if(path==='/web-orders/cart-promo')return send({code:'FIXTURE',percent:5});
  if(path==='/settings')return send({new_account_price_byn:10,new_account_free_from_byn:50});
  if(path==='/recommendations/view')return send({ok:true});
  return send([]);
});
mock.listen(apiPort,'127.0.0.1');
await once(mock,'listening');

const env={...process.env,NEXT_TELEMETRY_DISABLED:'1',NEXT_PUBLIC_API_URL:apiOrigin+'/api/v1',NEXT_PUBLIC_SITE_URL:canonicalOrigin,NEXT_PUBLIC_GA4_PURCHASE_ENABLED:'0'};
const next=process.execPath;
const nextBin='./node_modules/next/dist/bin/next';
function run(args){
  return new Promise((resolve,reject)=>{
    const p=spawn(next,[nextBin,...args],{env,stdio:'inherit'});
    p.once('error',reject);p.once('exit',code=>code===0?resolve():reject(new Error('Next '+args.join(' ')+' exited '+code)));
  });
}
let site,browser;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function get(path,cookie){
  return fetch(origin+path,{headers:{'User-Agent':'Googlebot',...(cookie?{Cookie:cookie}:{})},redirect:'manual'});
}
function schemas(html){
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>JSON.parse(m[1]));
}
const productLd=html=>schemas(html).find(x=>x['@type']==='Product');
const title=html=>html.match(/<title>(.*?)<\/title>/s)?.[1];
try{
  await run(['build']);
  site=spawn(next,[nextBin,'start','--hostname','127.0.0.1','--port',String(sitePort)],{env,stdio:'inherit'});
  let ready=false;
  for(let i=0;i<60;i++){try{const response=await get('/robots.txt');if(response.ok){ready=true;break;}}catch{}await wait(500);}
  assert.ok(ready,'Next server started');
  const robots=await (await get('/robots.txt')).text();
  assert.ok(robots.includes('Sitemap: '+canonicalOrigin+'/sitemap-index.xml'));
  const index=await get('/sitemap-index.xml');
  assert.equal(index.status,200);
  const xml=await index.text();
  assert.equal([...xml.matchAll(/<loc>/g)].length,3);
  assert.equal((await get('/sitemap/2.xml')).status,503,'Transient API failure must not become 404 or empty XML');
  for(let i=0;i<3;i++){
    assert.ok(xml.includes(canonicalOrigin+'/sitemap/'+i+'.xml'));
    const part=await get('/sitemap/'+i+'.xml');
    assert.equal(part.status,200,'Existing sitemap part '+i);
    const partXml=await part.text();
    assert.match(partXml,/<urlset/);
    assert.ok(partXml.includes(canonicalOrigin+['/games/ps/101','/games/xbox/109','/games/ps/104'][i]));
    assert.ok(!partXml.includes('/games/118'));
    assert.ok(!partXml.includes('/games/ps/109'));
  }
  assert.equal((await get('/sitemap/3.xml')).status,404);
  assert.equal((await get('/sitemap/4.xml')).status,404);
  assert.equal((await get('/sitemap/99999999.xml')).status,404);
  assert.equal((await get('/sitemap/invalid.xml')).status,404);
  const uaRes=await get('/games/ps/101');
  assert.equal(uaRes.status,200);
  const ua=await uaRes.text();
  assert.equal(productLd(ua).offers.price,90);
  assert.equal(productLd(ua).offers.priceCurrency,'BYN');
  assert.ok(ua.includes(canonicalOrigin+'/games/ps/101'));
  assert.ok(schemas(ua).some(x=>x['@type']==='BreadcrumbList'));
  assert.equal(productLd(ua).brand.name,'PlayStation');
  assert.ok(!ua.includes('Бренд: PlayStation'),'Platform fallback must not be presented as verified publisher');
  for (const [id,platform,brand,visible] of [
    [106,'ps','Rockstar Games',true],[107,'ps','EA Sports',true],[108,'ps','Ubisoft',true],
    [109,'xbox','Xbox',false],[110,'steam','Steam',false],
    [111,'ps','EA',true],[112,'ps','PlayStation',true],[113,'ps','Ubisoft',true],
    [114,'ps','Rockstar Games',true],[115,'xbox','Xbox',true],[116,'ps','PlayStation',true],
    [117,'ps',undefined,false]
  ]) {
    const path='/games/'+platform+'/'+id;
    const res=await get(path);
    assert.equal(res.status,200,path);
    const html=await res.text();
    const ld=productLd(html);
    assert.ok(ld,'Product JSON-LD exists '+path);
    assert.equal(ld.brand?.name,brand,'Brand '+path);
    assert.equal(ld.offers.price,100,'Offer stays unchanged '+path);
    assert.equal(ld.offers.priceCurrency,'BYN');
    assert.equal(ld.aggregateRating,undefined);
    assert.equal(ld.review,undefined);
    assert.equal(html.includes('Бренд:'),visible,'Verified brand label '+path);
    assert.ok(schemas(html).some(x=>x['@type']==='BreadcrumbList'));
    assert.match(html,new RegExp('<link[^>]+rel="canonical"[^>]+href="'+canonicalOrigin.replaceAll('.','\\.')+path+'"'));
  }
  const organization=schemas(ua).find(x=>x['@type']==='OnlineStore');
  assert.equal(organization.image,canonicalOrigin+'/og-cover.jpg');
  assert.deepEqual(organization.hasMerchantReturnPolicy,{'@type':'MerchantReturnPolicy',merchantReturnLink:canonicalOrigin+'/refund'});
  assert.equal((await get('/og-cover.jpg')).status,200);
  assert.equal((await get('/refund')).status,200);
  for(const [id,price,brand] of [[99637,145,'Balio Studio'],[91967,234,'EA Sports'],[88258,111,'Dovetail Games']]){
    const response=await get('/games/ps/'+id);
    assert.equal(response.status,200);
    const html=await response.text();
    const products=schemas(html).filter(x=>x['@type']==='Product');
    assert.equal(products.length,1);
    assert.equal(products[0].brand.name,brand);
    assert.equal(products[0].offers.price,price);
    assert.equal(products[0].offers.priceCurrency,'BYN');
    assert.equal(products[0].review,undefined);
    assert.equal(products[0].aggregateRating,undefined);
  }
  console.log('Merchant markup: organization image, refund link and all three reported Product fixtures passed');
  const duplicate=await get('/games/ps/118');
  assert.equal(duplicate.status,200);
  const duplicateHtml=await duplicate.text();
  assert.match(duplicateHtml,/<link[^>]+rel="canonical"[^>]+href="https:\/\/www\.gamesstore\.by\/games\/ps\/101"/);
  assert.equal(productLd(duplicateHtml),undefined);
  console.log('Extended brand checks passed: 12 product pages, real HTML JSON-LD, visible brand labels, price invariants and regional duplicate canonical');
  const uaTr=await (await get('/games/ps/101','region=TR')).text();
  assert.equal(title(uaTr),title(ua));
  assert.equal(productLd(uaTr),undefined);
  for(const id of [102,103]){
    const res=await get('/games/ps/'+id);
    assert.equal(res.status,200);
    const html=await res.text();
    assert.equal(productLd(html),undefined,'No invalid Product for '+id);
    assert.ok(schemas(html).some(x=>x['@type']==='BreadcrumbList'));
    assert.ok(html.includes(canonicalOrigin+'/games/ps/'+id));
  }
  assert.equal(productLd(await(await get('/games/ps/104')).text()).offers.availability,'https://schema.org/PreOrder');
  const reviewed=productLd(await(await get('/games/ps/105')).text());
  assert.equal(reviewed.offers,undefined);
  assert.equal(reviewed.aggregateRating.reviewCount,1);
  const old=await get('/games/101');
  assert.equal(old.status,308);
  assert.ok(old.headers.get('location').endsWith('/games/ps/101'));
  assert.equal((await get('/games/ps/NaN')).status,404);
  for (const userAgent of ['Googlebot', 'Mozilla/5.0']) {
    const missing = await fetch(origin+'/games/ps/999999', {headers:{'User-Agent':userAgent},redirect:'manual'});
    assert.equal(missing.status,404,'Missing product must return HTTP 404 for '+userAgent);
    const html=await missing.text();
    assert.match(html,/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/);
    assert.equal(productLd(html),undefined);
  }
  assert.equal((await get('/games/unknown-platform')).status,404);
  assert.equal((await get('/games/ps/101')).status,200);
  const listing=await(await get('/games/ps5')).text();
  assert.ok(listing.includes(canonicalOrigin+'/games/ps5'));
  const filtered=await(await get('/games?search=Fixture')).text();
  assert.match(filtered,/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/);
  console.log('HTTP checks passed: product pages, canonical, filtered catalog, redirects, robots and all three sitemap parts');

  browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}:{})});
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const external=[];
  await ctx.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===origin||url.origin===apiOrigin)return route.continue();
    external.push(url.hostname);return route.abort();
  });
  const page=await ctx.newPage();
  await page.goto(origin+'/games/ps/101',{waitUntil:'domcontentloaded'});
  const reject=page.getByRole('button',{name:'Отклонить все',exact:true});
  await reject.waitFor({state:'visible'});
  const cta=page.locator('button[aria-label="Добавить в корзину"]');
  await cta.waitFor({state:'visible'});
  // Banner must not hide the sticky mobile purchase action.
  await page.waitForFunction(()=>{
    const a=document.querySelector('section[aria-label="Настройки cookie"]'),b=document.querySelector('button[aria-label="Добавить в корзину"]');
    return a&&b&&a.getBoundingClientRect().bottom<=b.getBoundingClientRect().top+2;
  });
  await reject.click();
  await cta.click();
  await page.locator('button[aria-label="Оформить заказ"]').click();
  await page.waitForURL('**/cart');
  await page.locator('#of-name').fill('Тестовый покупатель');
  assert.equal(await page.locator('#of-contact').getAttribute('type'),'tel','Phone is shown on arrival');
  await page.getByRole('button',{name:'Viber',exact:true}).click();
  assert.equal(await page.locator('#of-contact').getAttribute('type'),'tel');
  await page.getByRole('button',{name:'Telegram',exact:true}).click();
  await page.locator('#of-contact').fill('@fixture_test');
  const newAccount=page.getByRole('checkbox',{name:/^Создать новый аккаунт/});
  await page.getByRole('checkbox',{name:/^Создать новый аккаунт Бесплатно/}).waitFor();
  assert.equal(await newAccount.isChecked(),false,'New account is opt-in');
  await newAccount.check();
  assert.equal(await page.locator('#of-email').count(),0,'No PS email for a new account');
  assert.equal(await page.locator('#of-promo').isVisible(),false);
  assert.equal(await page.locator('#of-comment').isVisible(),false);
  const promoBlock=page.locator('summary').filter({hasText:'Промокод или баллы'});
  await promoBlock.click();
  await page.locator('#of-promo').fill('FIXTURE');
  await page.getByText('Скидка 5 % применена',{exact:true}).waitFor();
  await promoBlock.click();
  assert.match(await promoBlock.innerText(),/−5 BYN/);
  const submit=page.getByRole('button',{name:'Отправить заявку · 85 BYN',exact:true});
  await submit.waitFor();
  assert.equal(await submit.count(),1,'Only the sticky submit is visible on mobile');
  await submit.click();
  await page.getByText('№1234',{exact:true}).waitFor({state:'visible'});
  assert.equal(orders.length,1);
  assert.equal(orders[0].items[0].product_id,101);
  assert.equal(orders[0].items[0].edition_id,201);
  assert.equal(orders[0].contact,'@fixture_test');
  assert.equal(orders[0].region,'UA');
  assert.equal(orders[0].account_type,'no_account');
  assert.equal(orders[0].new_account,true);
  assert.equal(orders[0].ps_email,undefined);
  assert.equal(orders[0].ga4,undefined);
  assert.equal(orders[0].promo_code,'FIXTURE');
  assert.equal(orders[0].points_to_spend,undefined);
  assert.ok(!external.some(host=>/googletagmanager|google-analytics|mc\.yandex/.test(host)),'No analytics requests before consent or after rejection');
  console.log('Mobile checkout passed: cookie dismissal, cart, contact, account selection, mock order and confirmation; no real order sent');
  await ctx.close();
  const desktop=await browser.newContext({viewport:{width:1280,height:900}});
  await desktop.route('**/*',route=>[origin,apiOrigin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
  await desktop.addInitScript(()=>localStorage.setItem('gamestore-tg-session',JSON.stringify({session:'fixture-session',user:{id:11111,first_name:'Тест'}})));
  const desk=await desktop.newPage();
  await desk.goto(origin+'/games/ps/101',{waitUntil:'domcontentloaded'});
  await desk.getByRole('button',{name:'Отклонить все',exact:true}).click();
  await desk.getByRole('button',{name:/^Купить за/}).click();
  await desk.getByRole('button',{name:'Оформить заказ',exact:true}).click();
  await desk.waitForURL('**/cart');
  await desk.locator('#of-name').fill('Тестовый покупатель');
  await desk.getByRole('button',{name:'Viber',exact:true}).click();
  await desk.locator('#of-contact').fill('+375 29 0000000');
  assert.equal(await desk.getByRole('checkbox',{name:/^Создать новый аккаунт/}).isChecked(),false);
  assert.equal(await desk.getByRole('button',{name:'Отправить заявку · 90 BYN',exact:true}).isDisabled(),true,'Own account needs a PS email');
  await desk.locator('#of-email').fill('buyer@example.com');
  await desk.locator('summary').filter({hasText:'Промокод или баллы'}).click();
  await desk.locator('#of-promo').fill('FIXTURE');
  await desk.getByText('Скидка 5 % применена',{exact:true}).waitFor();
  const spend=desk.getByRole('checkbox',{name:'Списать 5 BYN',exact:true});
  await spend.check();
  assert.equal(await desk.locator('#of-promo').isDisabled(),true);
  await desk.locator('summary').filter({hasText:'Промокод или баллы'}).click();
  await desk.locator('summary').filter({hasText:'Добавить комментарий'}).click();
  await desk.locator('#of-comment').fill('Тестовый комментарий');
  const deskSubmit=desk.getByRole('button',{name:'Отправить заявку · 85 BYN',exact:true});
  await deskSubmit.waitFor();
  assert.equal(await deskSubmit.count(),1,'Only in-form submit is visible on desktop');
  await deskSubmit.click();
  await desk.getByText('№1234',{exact:true}).waitFor();
  assert.equal(orders.length,2);
  assert.equal(orders[1].contact,'+375290000000');
  assert.match(orders[1].comment,/Способ связи: Viber/);
  assert.match(orders[1].comment,/Тестовый комментарий/);
  assert.equal(orders[1].account_type,'my_account');
  assert.equal(orders[1].new_account,false);
  assert.equal(orders[1].ps_email,'buyer@example.com');
  assert.equal(orders[1].points_to_spend,50);
  assert.equal(orders[1].promo_code,undefined);
  await desktop.close();
  console.log('Desktop checkout passed: Viber, own PS account, points instead of promo, comment and mock confirmation.');

  // «Создать новый аккаунт»: 10 BYN за покупку до 50 BYN, от 50 BYN бесплатно.
  const cheap=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await cheap.route('**/*',route=>[origin,apiOrigin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
  const low=await cheap.newPage();
  await low.goto(origin+'/games/ps/119',{waitUntil:'domcontentloaded'});
  await low.getByRole('button',{name:'Отклонить все',exact:true}).click();
  await low.locator('button[aria-label="Добавить в корзину"]').click();
  await low.locator('button[aria-label="Оформить заказ"]').click();
  await low.waitForURL('**/cart');
  await low.locator('#of-name').fill('Тестовый покупатель');
  await low.locator('#of-contact').fill('+375290000000');
  const paid=low.getByRole('checkbox',{name:/^Создать новый аккаунт 10 BYN/});
  const free=low.getByRole('checkbox',{name:/^Создать новый аккаунт Бесплатно/});
  const send=sum=>low.getByRole('button',{name:'Отправить заявку · '+sum+' BYN',exact:true});
  await paid.waitFor();
  assert.equal(await paid.isChecked(),false);
  await low.getByText(/добавьте товаров ещё на 25 BYN/).waitFor();
  await low.locator('#of-email').waitFor({state:'visible'});
  assert.equal(await send(25).isDisabled(),true,'Without the option a PS email is required');
  await low.getByText('Укажите email аккаунта PS или создайте новый',{exact:true}).first().waitFor();
  await paid.check();
  await send(35).waitFor();
  assert.equal(await low.locator('#of-email').count(),0);
  assert.equal(await send(35).isEnabled(),true,'With the option no PS email is needed');
  await low.getByRole('button',{name:'Увеличить количество',exact:true}).click();
  await free.waitFor();
  assert.equal(await free.isChecked(),true);
  await send(50).waitFor();
  await low.getByRole('button',{name:'Уменьшить количество',exact:true}).click();
  await paid.waitFor();
  await paid.uncheck();
  await send(25).waitFor();
  await low.locator('#of-email').waitFor({state:'visible'});
  assert.equal(await send(25).isDisabled(),true);
  await paid.check();
  await send(35).click();
  await low.getByText('№1234',{exact:true}).waitFor({state:'visible'});
  assert.equal(orders.length,3);
  assert.equal(orders[2].items[0].product_id,119);
  assert.equal(orders[2].items[0].qty,1);
  assert.equal(orders[2].new_account,true);
  assert.equal(orders[2].account_type,'no_account');
  assert.equal(orders[2].ps_email,undefined);
  await cheap.close();
  console.log('New PS account option passed: 10 BYN below 50 BYN, free from 50 BYN, PS email required without it.');

}finally{
  await browser?.close();
  site?.kill('SIGTERM');
  mock.close();
}
