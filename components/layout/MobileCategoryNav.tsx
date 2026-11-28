'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { usePlatform } from './usePlatform';

const psLinks = [
  { href: '/games', label: 'Игры', art: '/images/tiles/ps5.png', color: '#244f89' },
  { href: '/subscriptions', label: 'PS Plus', art: '/images/tiles/psplus.png', color: '#7c641b' },
  { href: '/topup', label: 'Пополнение', art: '/images/tiles/psn.png', color: '#1e448b' },
  { href: '/sale', label: 'Скидки', art: '/images/mobile-nav/sale.svg', color: '#3d4c78' },
  { href: '/new', label: 'Новинки', art: '/images/mobile-nav/new.svg', color: '#30385b' },
  { href: '/preorders', label: 'Предзаказы', art: '/images/mobile-nav/preorders.svg', color: '#24446b' },
  { href: '/ea-play', label: 'EA Play', art: '/images/ea-play-wide.jpg', color: '#542b3e' },
];

export function MobileCategoryNav() {
  const pathname = usePathname();
  const platform = usePlatform();
  const links = platform === 'playstation' ? psLinks : platform === 'xbox'
    ? [{ href: '/xbox', label: 'Game Pass Ultimate', art: '/images/gamepass-ultimate.jpg', color: '#123a20' }]
    : [{ href: '/steam', label: 'Пополнение Steam', art: '/images/steam-topup.jpg', color: '#123653' }];
  const accent = platform === 'playstation' ? '#3295ff' : platform === 'xbox' ? '#4bc750' : '#66c0f4';

  return (
    <nav aria-label="Разделы витрины" className="md:hidden px-3 pt-2 pb-2.5 grid grid-cols-12 gap-1.5 border-b border-border/60">
      {links.map((link, i) => {
        const primary = platform === 'playstation' && i < 4;
        const active = (pathname === '/' && link.href === '/games') || pathname === link.href || pathname.startsWith(link.href + '/');
        return (
          <Link key={link.href} href={link.href} prefetch={false}
            aria-current={active ? 'page' : undefined}
            className={clsx('min-w-0 flex items-center justify-center border rounded-[10px] text-center font-semibold leading-tight transition-transform active:scale-[.97] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent',
              primary ? 'col-span-3 min-h-[64px] flex-col gap-[3px] px-0.5 py-1.5 text-[10px] min-[370px]:text-[11px]' :
              platform === 'playstation' ? 'col-span-4 min-h-[44px] gap-[3px] px-0.5 py-1 text-[10px] min-[370px]:text-[11px]' :
              'col-span-12 min-h-[44px] gap-2 px-3 py-1 text-xs')}
            style={{ borderColor: active ? accent : '#29313d', background: primary ? 'radial-gradient(ellipse at 65% 0%, '+link.color+'70, transparent 85%), #141922' : active ? link.color : '#141922' }}>
            {/* Original approved local artwork; no external image requests. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={link.art} alt="" className={clsx('shrink-0 object-contain',primary?'h-[31px] w-[86%]':'h-6 w-[22px] min-[370px]:w-[29px]')} />
            <span className="min-w-0 text-text-primary break-words">{link.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
