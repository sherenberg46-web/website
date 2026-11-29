import type { Metadata } from 'next';
import { TopupView } from '@/components/topup/TopupView';

export const metadata: Metadata = {
  title: 'Пополнение кошелька PSN в Беларуси — Украина, Турция, Польша, Индия',
  description:
    'Пополнение кошелька PlayStation Store из Беларуси: гривны (UA), лиры (TR), злотые (PL), рупии (IN). Как выбрать регион, активировать код и что важно знать заранее.',
  alternates: { canonical: '/topup' },
};

// Preview integration: avoid a build-time empty catalogue snapshot. Restore ISR before main.
export const dynamic = 'force-dynamic';

export default async function TopupPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  return <TopupView searchParams={searchParams} />;
}
