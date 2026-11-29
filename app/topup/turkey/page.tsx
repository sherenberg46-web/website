import type { Metadata } from 'next';
import { TopupView } from '@/components/topup/TopupView';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Пополнение PSN Турция — коды в лирах в Беларуси',
  description: 'Купить карты пополнения турецкого PS Store в лирах (TRY). Выберите номинал, узнайте цену в BYN и пополните турецкий аккаунт PlayStation.',
  alternates: {canonical:'/topup/turkey'},
};

export default function TurkeyTopupPage({searchParams}: {searchParams:Record<string,string|string[]|undefined>}) {
  return <TopupView searchParams={searchParams} turkey />;
}
