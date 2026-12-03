import { getMyfinRates } from '@/lib/myfin-rates';

export async function GET() {
  const rates = await getMyfinRates();
  const headers = { 'Cache-Control': 'no-store' };
  return rates
    ? Response.json(rates, { headers })
    : Response.json({ error: 'Exchange rates unavailable' }, { status: 503, headers });
}
