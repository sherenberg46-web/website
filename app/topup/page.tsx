import type { Metadata } from 'next';
import { TopupView } from '@/components/topup/TopupView';

export const metadata: Metadata = {
  title: 'Пополнение кошелька PSN в Беларуси — Украина, Турция, Польша, Индия',
  description:
    'Пополнение кошелька PlayStation Store из Беларуси: гривны (UA), лиры (TR), злотые (PL), рупии (IN). Как выбрать регион, как зачисляются деньги и что важно знать заранее.',
  alternates: { canonical: '/topup' },
};

export const revalidate = 300;

export default async function TopupPage({ searchParams }: PageProps<'/topup'>) {
  return <TopupView searchParams={await searchParams} />;
}
