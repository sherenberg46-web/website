import { NextResponse, type NextRequest } from 'next/server';

const pages = new Set(['/games/ps/90665', '/games/ps/90666']);
const home = '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GTA VI: тест карточек</title><body style="font:18px system-ui;margin:3rem auto;max-width:32rem;padding:0 1rem"><h1>GTA VI: тест карточек</h1><p>Только просмотр. Заказы отключены.</p><ul><li><a href="/games/ps/90665">Standard Edition</a></li><li><a href="/games/ps/90666">Ultimate Edition</a></li></ul></body></html>';

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const headers = {
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Content-Security-Policy': "connect-src 'self'; form-action 'none'",
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new NextResponse(null, { status: 405, headers });
  }
  if (path === '/') {
    return new NextResponse(home, { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
  }
  if (pages.has(path) || /^\/(?:_next\/(?:static|image)|images|fonts)\//.test(path) || path === '/_next/image' || path === '/favicon.ico' || path === '/placeholder.png') {
    const response = NextResponse.next();
    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    return response;
  }
  return new NextResponse('Страница недоступна в тестовой версии.', { status: 404, headers });
}
