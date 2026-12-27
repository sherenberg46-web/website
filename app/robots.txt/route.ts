import { getSiteUrl } from '@/lib/site-url';
import { robotsTxt } from '@/lib/robots-txt';

// Считаем в момент запроса: RAILWAY_PUBLIC_DOMAIN живёт в окружении
// контейнера, а при статической генерации на этапе сборки его нет.
export const dynamic = 'force-dynamic';

export function GET() {
  return new Response(robotsTxt(getSiteUrl()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
