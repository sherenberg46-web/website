import type { Metadata } from 'next';
import { TopupView } from '@/components/topup/TopupView';
import { TOPUP_LANDINGS } from '@/lib/topup-landing';

export const dynamic = 'force-dynamic';
const local = TOPUP_LANDINGS.poland;
export const metadata: Metadata = {
  title: local.title, description: local.description,
  alternates: { canonical: '/topup/poland' },
};

export default function RegionalTopupPage({searchParams}: {searchParams:Record<string,string|string[]|undefined>}) {
  return <TopupView searchParams={searchParams} landing="poland" />;
}
