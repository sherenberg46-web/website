import { NextResponse, type NextRequest } from 'next/server';
import { gamePath, isPlatformSegment, parseGameRouteId } from '@/lib/product-url';

export function proxy(request: NextRequest) {
  const [, , platformSegment, idSegment] = request.nextUrl.pathname.split('/');
  const notFound = () => NextResponse.rewrite(new URL('/404', request.url), { status: 404 });

  try {
    const platform = decodeURIComponent(platformSegment);
    if (idSegment) {
      const id = parseGameRouteId(decodeURIComponent(idSegment));
      if (!isPlatformSegment(platform) || id === null) return notFound();
    } else if (/^\d+$/.test(platform)) {
      const id = parseGameRouteId(platform);
      if (id === null) return notFound();
      return NextResponse.redirect(new URL(gamePath(id), request.url), 308);
    } else if (!isPlatformSegment(platform) && platform !== 'ps4' && platform !== 'ps5') {
      return notFound();
    }
  } catch (error) {
    if (error instanceof URIError) return notFound();
    throw error;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/games/:platform', '/games/:platform/:id'],
};
