/**
 * Текст robots.txt.
 *
 * Пишем сами, а не через MetadataRoute.Robots: тот не умеет Clean-param.
 *
 * Отдельный блок для Яндекса. Cloudflare дописывает в начало файла свой блок
 * «User-agent: *» с «Allow: /», и блоков со звёздочкой становится два. Google
 * такие блоки складывает, а как поступает Яндекс, в его справке не сказано.
 * Зато сказано, что при блоке Yandex блок со звёздочкой не учитывается, —
 * поэтому правила для него повторены отдельно и целиком.
 */
const DISALLOW = [
  '/cart',
  '/favourites',
  // Результаты поиска: содержимое собирается из каталога, своей ценности нет,
  // а вариантов запросов бесконечно много — робот будет ходить по ним вместо
  // карточек товаров.
  '/*?search=',
];

/** Рекламные метки: страница с ними та же самая, Яндекс склеит их в один адрес. */
const TRACKING_PARAMS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  'yclid', 'ysclid', 'gclid', 'fbclid',
];

export function robotsTxt(siteUrl: string): string {
  const rules = ['Allow: /', ...DISALLOW.map((path) => `Disallow: ${path}`)];
  return [
    'User-agent: *',
    ...rules,
    '',
    'User-agent: Yandex',
    ...rules,
    `Clean-param: ${TRACKING_PARAMS.join('&')}`,
    '',
    // Stable sitemap index: a temporary API failure must not truncate robots.txt.
    `Sitemap: ${siteUrl}/sitemap-index.xml`,
    '',
  ].join('\n');
}
