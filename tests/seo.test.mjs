import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProductJsonLd, initialProductPrice, catalogIndexing } from '../lib/catalog-seo.ts';
import { jsonLd } from '../lib/json-ld.ts';
import { productSeoTitle, trProductSeo, listDescription } from '../lib/seo.ts';

const product = { id: 1, title: 'Example game', region: 'UA', product_type: 'game', price_byn: 100, price_byn_tr: 120, is_preorder: false };
const noReviews = { count: 0, average: 0, items: [] };
const input = { product, region: 'UA', editions: [], reviews: noReviews, canonical: 'https://www.gamesstore.by/games/ps/1', description: 'Game', image: '/images/cover.png', platforms: ['PS5'] };
const make = (changes = {}) => buildProductJsonLd({ ...input, ...changes });

test('ordinary UA game has a real BYN offer and absolute image', () => {
  const schema = make();
  assert.equal(schema.offers.price, 100);
  assert.equal(schema.offers.priceCurrency, 'BYN');
  assert.equal(schema.offers.availability, 'https://schema.org/InStock');
  assert.equal(schema.image, 'https://www.gamesstore.by/images/cover.png');
  assert.equal(schema.review, undefined);
});
test('preorder keeps PreOrder availability', () => {
  assert.equal(make({ product: { ...product, is_preorder: true } }).offers.availability, 'https://schema.org/PreOrder');
});
test('TR game or DLC never invents a direct offer, even on UA cookie', () => {
  for (const product_type of ['game','dlc']) {
    assert.equal(make({ product: { ...product, region: 'TR', product_type } }), null);
    assert.equal(make({ product: { ...product, product_type }, region: 'TR' }), null);
  }
});
test('missing, free, negative, or invalid price without reviews emits no Product', () => {
  for (const price_byn of [null, 0, -1, NaN, Infinity]) {
    assert.equal(make({ product: { ...product, price_byn } }), null);
  }
});
test('real approved product review permits review-only Product', () => {
  const reviews = { count: 1, average: 5, items: [{ author_name: 'Customer', rating: 5, text: 'Great', created_at: '2026-12-01' }] };
  const schema = make({ product: { ...product, region: 'TR' }, reviews });
  assert.equal(schema.offers, undefined);
  assert.equal(schema.aggregateRating.reviewCount, 1);
  assert.equal(schema.review[0].reviewRating.ratingValue, 5);
});
test('invalid rating and empty review author cannot create an empty Product', () => {
  assert.equal(make({ product: { ...product, price_byn: null }, reviews: { count: 1, average: 7, items: [{ author_name: '', rating: 5 }] } }), null);
});
test('price matches the initial linked, confirmed edition; unconfirmed editions ignored', () => {
  const ed = { linked_product_id: 1, price_byn: 90, price_byn_tr: 110, is_free: false, price_confirmed: true };
  assert.equal(initialProductPrice(product,[ed],'UA'),90);
  assert.equal(make({ editions: [ed] }).offers.price,90);
  assert.equal(make({ editions: [{ ...ed, price_confirmed: false }] }).offers.price,100);
  assert.equal(make({ editions: [{ ...ed, linked_product_id: 2 }] }).offers.price,100);
});
test('TR subscription uses the displayed regional price', () => {
  assert.equal(make({ product: { ...product, product_type: 'subscription' }, region: 'TR' }).offers.price,120);
});
test('catalog filter and pagination keep existing indexing policy', () => {
  assert.deepEqual(catalogIndexing('/games',{},48),{page:1,canonical:'/games',noindex:false});
  assert.equal(catalogIndexing('/games',{offset:'48'},48).canonical,'/games?offset=48');
  assert.equal(catalogIndexing('/games',{search:'abc'},48).noindex,true);
  assert.equal(catalogIndexing('/games',{offset:'NaN'},48).noindex,true);
});
test('JSON-LD retains protection against script injection', () => {
  const value = { text: '</script><script>alert(1)</script>' };
  const encoded = jsonLd(value);
  assert.equal(encoded.includes('<'),false);
  assert.deepEqual(JSON.parse(encoded),value);
});

test('bad image URL cannot crash the entire product page', () => {
  assert.equal(make({ image: 'https://[' }).offers.price,100);
  assert.equal(make({ image: 'https://[' }).image,undefined);
  assert.equal(make({ image: 'javascript:alert(1)' }).image,undefined);
});


test('verified product brand is published without changing price or offer', () => {
  const schema = make({ product: { ...product, brand: '  Rockstar Games  ' } });
  assert.deepEqual(schema.brand, { '@type': 'Brand', name: 'Rockstar Games' });
  assert.equal(schema.offers.price, 100);
});
test('unknown PS game uses PlayStation fallback; unrelated platforms do not', () => {
  for (const brand of [null, '', '   ']) {
    assert.equal(make({ product: { ...product, brand } }).brand.name, 'PlayStation');
  }
  assert.equal(make({ product: { ...product, platform: 'Xbox Series X' }, platforms: ['Xbox Series X'] }).brand.name, 'Xbox');
  assert.equal(make({ product: { ...product, platform: 'Steam' }, platforms: ['Steam'] }).brand.name, 'Steam');
  assert.equal(make({ product: { ...product, platform: 'PC' }, platforms: ['PC'] }).brand.name, 'Steam');
  assert.equal(make({ product: { ...product, platform: 'Nintendo Switch' }, platforms: ['Nintendo Switch'] }).brand, undefined);
  assert.equal(make({ product: { ...product, platform: 'Xbox' }, platforms: ['PS5'] }).brand, undefined);
  assert.equal(make({ platforms: [] }).brand.name, 'PlayStation');
});
test('known franchises override PlayStation, Xbox and Steam fallback', () => {
  for (const [title, brand] of [
    ['Grand Theft Auto VI', 'Rockstar Games'], ['GTA V', 'Rockstar Games'], ['Red Dead Redemption 2', 'Rockstar Games'],
    ['EA SPORTS™ UFC® 5', 'EA Sports'], ['UFC 5', 'EA Sports'], ['EA SPORTS FC 27', 'EA Sports'],
    ['Battlefield 6', 'EA'], ['Need for Speed™ Unbound', 'EA'],
    ['Assassin’s Creed® Shadows', 'Ubisoft'], ['Far Cry 6', 'Ubisoft'], ['Watch Dogs 2', 'Ubisoft']
  ]) {
    for (const platform of ['PS5','Xbox','Steam']) {
      assert.equal(make({ product: { ...product, title, platform }, platforms: [platform] }).brand.name, brand);
    }
  }
  assert.equal(make({ product: { ...product, title: 'EA Play example game' } }).brand.name, 'PlayStation');
  assert.equal(make({ product: { ...product, title: 'Grand Theft Auto VI', brand: 'Verified brand' } }).brand.name, 'Verified brand');
});
test('store wallet cards use their own brand; unknown subscription is not a PS game', () => {
  for (const [title, brand] of [['PSN 1000 UAH','PlayStation'], ['Xbox Gift Card','Xbox'], ['Steam Wallet','Steam']]) {
    assert.equal(make({ product: { ...product, title, product_type: 'topup' }, platforms: [] }).brand.name, brand);
  }
  assert.equal(make({ product: { ...product, title: 'GTA+', product_type: 'subscription' } }).brand.name, 'Rockstar Games');
  assert.equal(make({ product: { ...product, title: 'Unknown subscription', product_type: 'subscription' } }).brand, undefined);
});
test('explicitly branded subscription names identify their own brand', () => {
  for (const [title, brand] of [['PS Plus Deluxe', 'PlayStation'], ['EA Play 12 месяцев', 'EA'], ['Xbox Game Pass Ultimate', 'Xbox'], ['Ubisoft+ Classics', 'Ubisoft']]) {
    assert.equal(make({ product: { ...product, title, product_type: 'subscription' } }).brand.name, brand);
  }
  assert.equal(make({ product: { ...product, title: 'Other subscription', product_type: 'subscription' } }).brand, undefined);
});

test('sitemap part names, escaping and temporary failures', async () => {
  const { sitemapPartIndex, SITEMAP_CHUNK, xmlEscape, sitemapUnavailable } = await import('../lib/sitemap-utils.ts');
  assert.equal(SITEMAP_CHUNK,5000);
  assert.equal(sitemapPartIndex('0.xml'),0);
  assert.equal(sitemapPartIndex('8.xml'),8);
  for (const bad of ['-1.xml','01.xml','1','NaN.xml','999999999999999999.xml','1.xml.xml']) assert.equal(sitemapPartIndex(bad),null);
  assert.equal(xmlEscape('a&b<c>"\''),'a&amp;b&lt;c&gt;&quot;&apos;');
  const failure=sitemapUnavailable();
  assert.equal(failure.status,503);
  assert.equal(failure.headers.get('retry-after'),'300');
});

test('sitemap list and count are never served from a saved copy', async () => {
  // lib/api.ts импортирует соседний модуль без расширения — так его находит Next, но не node.
  const { registerHooks } = await import('node:module');
  const hooks = registerHooks({
    resolve: (specifier, context, next) =>
      next(/^\.\.?\/[\w/-]+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
  });
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), revalidate: init.next.revalidate });
    return Response.json(String(url).endsWith('/count') ? { count: 1 } : [{ id: 1, platform: 'PS5', updated_at: null }]);
  };
  try {
    const { getSitemapCount, getSitemapEntries } = await import('../lib/api.ts');
    assert.equal(await getSitemapCount(), 1);
    assert.equal((await getSitemapEntries(5000, 5000))[0].id, 1);
    assert.equal(calls.length, 2);
    assert.ok(calls[1].url.endsWith('/products/sitemap?limit=5000&offset=5000'));
    for (const call of calls) assert.equal(call.revalidate, 0);
  } finally {
    globalThis.fetch = realFetch;
    hooks.deregister();
  }
});

test('reported product titles keep real offers and verified brand', () => {
  for (const [id,title,price,brand] of [
    [99637,'Winx Club - Moonlight Quest',145,'Balio Studio'],
    [91967,'Стандартное издание EA SPORTS FC™ 27 для PS4 и PS5',234,'EA Sports'],
    [88258,'Train Sim World® 6: Обновлённый маршрут Great Western Express',111,'Dovetail Games'],
  ]) {
    const schema=make({product:{...product,id,title,price_byn:price,platform:'PS4, PS5'}});
    assert.equal(schema.brand.name,brand);
    assert.equal(schema.offers.price,price);
    assert.equal(schema.offers.priceCurrency,'BYN');
    assert.equal(schema.review,undefined);
    assert.equal(schema.aggregateRating,undefined);
  }
  assert.equal(make({product:{...product,title:'Deluxe Edition EA SPORTS FC 27'}}).brand.name,'EA Sports');
  assert.equal(make({product:{...product,title:'A guide to EA SPORTS FC 27'}}).brand.name,'PlayStation');
  assert.equal(make({product:{...product,title:'Стандартное издание EA SPORTS FC 27',brand:'Verified brand'}}).brand.name,'Verified brand');
});

test('robots.txt gives Yandex its own complete block', async () => {
  const { robotsTxt } = await import('../lib/robots-txt.ts');
  const text = robotsTxt('https://www.gamesstore.by');
  const [all, yandex] = text.split('\n\n');
  const rules = block => block.split('\n').filter(line => /^(Allow|Disallow):/.test(line));
  assert.deepEqual(rules(all), ['Allow: /', 'Disallow: /cart', 'Disallow: /favourites', 'Disallow: /*?search=']);
  assert.match(yandex, /^User-agent: Yandex\n/);
  assert.deepEqual(rules(yandex), rules(all), 'Yandex ignores the * block, so its own block must repeat every rule');
  assert.doesNotMatch(all, /Clean-param/);
  assert.match(yandex, /\nClean-param: utm_source&.*yclid/);
  assert.ok(text.includes('\nSitemap: https://www.gamesstore.by/sitemap-index.xml\n'));
});

test('cards of one game for PS4 and PS5 get different titles, other titles stay', () => {
  const long = 'Hunting Simulator 2 Elite Edition';
  assert.equal(productSeoTitle(long, 'PS4'), `Купить ${long}`); // одна карточка: как было
  assert.equal(productSeoTitle(long, 'PS4', true), `Купить ${long} для PS4`);
  assert.equal(productSeoTitle(long, 'PS5', true), `Купить ${long} для PS5`);
  // Где консоль и так помещается, признак ничего не меняет.
  for (const [name, plat] of [['PRAGMATA', 'PS5'], ['God of War', 'PS4']]) {
    assert.equal(productSeoTitle(name, plat, true), productSeoTitle(name, plat));
  }
  assert.equal(productSeoTitle(long, null, true), productSeoTitle(long, null));
});
test('Turkish PS4 and PS5 cards differ in title and description; single cards unchanged', () => {
  assert.deepEqual(trProductSeo('Game', 'PS5'), {
    title: 'Game — PS Store Турция',
    description: 'Game для PlayStation: цена в турецких лирах, подбор кодов PSN и оплата пополнения в BYN.',
  });
  const a = trProductSeo('Game', 'PS4', true), b = trProductSeo('Game', 'PS5', true);
  assert.equal(a.title, 'Game для PS4 — PS Store Турция');
  assert.notEqual(a.title, b.title);
  assert.notEqual(a.description, b.description);
});
test('list pages from the second one name the page in the description', () => {
  assert.equal(listDescription('Каталог.', 1), 'Каталог.');
  assert.equal(listDescription('Каталог.', 3), 'Страница 3. Каталог.');
});

test('Ukrainian top-up pages never promise a code, other regions never ask for a password', async () => {
  const { topupFaq } = await import('../lib/topup-faq.ts');
  const { TOPUP_LANDINGS, isUkraineTopup } = await import('../lib/topup-landing.ts');
  const { productFaq } = await import('../lib/product-faq.ts');
  const text = (items) => items.map((f) => `${f.q} ${f.a}`).join(' ');
  const card = (ukraineTopup) => text(productFaq({ region: 'UA', isPreorder: false, hasEditions: false, productType: 'topup', ukraineTopup }));

  assert.match(text(topupFaq('UA')), /пополняет менеджер/);
  assert.doesNotMatch(text(topupFaq('UA')), /полученным кодом|Активировать код/);
  for (const region of ['TR', 'PL', 'IN']) assert.doesNotMatch(text(topupFaq(region)), /почта и пароль/);
  assert.equal(topupFaq().length, 8);
  assert.doesNotMatch(`${TOPUP_LANDINGS.ukraine.title} ${TOPUP_LANDINGS.ukraine.description} ${TOPUP_LANDINGS.ukraine.tip}`, /код/i);
  assert.match(card(true), /пополняет менеджер/);
  assert.doesNotMatch(card(true), /придёт код|код не сработает/);
  assert.match(card(false), /Когда придёт код пополнения/);

  assert.ok(isUkraineTopup('Пополнение PlayStation Store UA на 400 гривен'));
  assert.ok(!isUkraineTopup('Карта пополнения PlayStation Store TL на 250 лир'));
  assert.ok(!isUkraineTopup('Карта пополнения PSN на 50 злотых (Польша)'));
  assert.ok(!isUkraineTopup('Карта пополнения PSN на 1000 рупий (Индия)'));
});

test('a top-up card names the country of its currency, not the catalogue region', async () => {
  const { topupCountry } = await import('../lib/topup-landing.ts');
  const { productFaq } = await import('../lib/product-faq.ts');
  const cases = [
    ['Пополнение PlayStation Store UA на 400 гривен', 'Украина (UA)', 'Украины'],
    ['Карта пополнения PlayStation Store TL на 250 лир', 'Турция (TR)', 'Турции'],
    ['Карта пополнения PSN на 50 злотых (Польша)', 'Польша (PL)', 'Польши'],
    ['Карта пополнения PSN на 1000 рупий (Индия)', 'Индия (IN)', 'Индии'],
    ['PSN Poland 50 PLN', 'Польша (PL)', 'Польши'],
    ['PSN Turkey 250 TL', 'Турция (TR)', 'Турции'],
    ['PSN Ukraine 400 UAH', 'Украина (UA)', 'Украины'],
    ['PSN India 1000 INR', 'Индия (IN)', 'Индии'],
  ];
  for (const [title, label, genitive] of cases) {
    assert.deepEqual(topupCountry(title), { label, genitive });
    for (const region of ['UA', 'TR']) {
      const [first] = productFaq({ region, isPreorder: false, hasEditions: false, productType: 'topup', topupCountryName: genitive });
      assert.ok(first.a.includes(`аккаунт региона ${genitive}`));
    }
  }
  for (const title of ['Пополнение Steam Украина на 300 ₴ (по логину)', 'Пополнение Steam Россия на 500 ₽ (по логину)']) {
    assert.equal(topupCountry(title), null);
  }
  const [game] = productFaq({ region: 'TR', isPreorder: false, hasEditions: false, productType: 'game' });
  assert.match(game.a, /аккаунт региона Турции/);
});
