import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site-url';

// Считаем в момент запроса: RAILWAY_PUBLIC_DOMAIN живёт в окружении
// контейнера, а при статической генерации на этапе сборки его нет.
export const dynamic = 'force-dynamic';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const siteUrl = getSiteUrl();

  // Stable sitemap index: a temporary API failure must not truncate robots.txt.
  const sitemaps = [`${siteUrl}/sitemap-index.xml`];

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/cart',
        '/favourites',
        // Результаты поиска: содержимое собирается из каталога, своей
        // ценности нет, а вариантов запросов бесконечно много — робот будет
        // ходить по ним вместо карточек товаров.
        '/*?search=',
      ],
    },
    sitemap: sitemaps,
  };
}
