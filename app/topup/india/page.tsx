import type { Metadata } from 'next';
import { TopupView } from '@/components/topup/TopupView';
import { TOPUP_LANDINGS } from '@/lib/topup-landing';

export const dynamic = 'force-dynamic';
const local = TOPUP_LANDINGS.india;
export const metadata: Metadata = {
  title: local.title, description: local.description,
  alternates: { canonical: '/topup/india' },
};

export default async function RegionalTopupPage({ searchParams }: PageProps<'/topup/india'>) {
  return <TopupView searchParams={await searchParams} landing="india" />;
}
