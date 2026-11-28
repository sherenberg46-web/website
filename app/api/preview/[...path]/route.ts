import { IS_PREVIEW } from '@/lib/preview-mode';
import { readPreviewCatalogue } from '@/lib/preview-catalogue';
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function denied() {
  return NextResponse.json({ detail: 'Preview: write operations disabled' }, { status: IS_PREVIEW ? 403 : 404 });
}

export async function GET(request: NextRequest) {
  if (!IS_PREVIEW) return NextResponse.json({ detail: 'Not found' }, { status: 404 });
  const path = request.nextUrl.pathname.slice('/api/preview'.length);
  const result = await readPreviewCatalogue(path + request.nextUrl.search);
  return NextResponse.json(result.data, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
}

export const POST = denied;
export const PUT = denied;
export const PATCH = denied;
export const DELETE = denied;
