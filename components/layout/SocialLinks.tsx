import { Instagram, Send, AtSign, ArrowUpRight } from 'lucide-react';
import { SOCIAL_LINKS } from '@/lib/social-links';

const icons = {instagram:Instagram,telegram:Send,threads:AtSign};
const colors = {instagram:'text-[#f08bb5] bg-[#281b2b]',telegram:'text-[#62c6f5] bg-[#14283b]',threads:'text-text-primary bg-surface-3'};

export function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <section aria-label="Официальные социальные сети GameStore" className={compact ? 'mt-5' : 'rounded-card border border-border bg-surface-1 p-4 md:p-7'}>
      {compact ? <h3 className="font-semibold text-[13px] mb-3">Мы в соцсетях</h3> : <>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight mb-2">Познакомьтесь с GAME STORE</h2>
        <p className="text-sm text-text-secondary mb-5">Посмотрите наши публикации, историю магазина, новости и акции в официальных соцсетях.</p>
      </>}
      <div className={compact ? 'space-y-2' : 'grid grid-cols-1 md:grid-cols-3 gap-3'}>
        {SOCIAL_LINKS.map(s => {
          const Icon=icons[s.id];
          return <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.name+' '+s.handle+' — официальный профиль магазина'} className={compact ? 'flex items-center gap-2 text-xs text-text-secondary hover:text-accent transition-colors py-1' : 'flex items-center gap-3 rounded-xl border border-border bg-surface-0 p-3 min-w-0 hover:border-accent/40 transition-colors group'}>
            <span className={compact ? 'shrink-0' : 'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 '+colors[s.id]}><Icon className={compact ? 'w-4 h-4' : 'w-5 h-5'} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-text-primary">{s.name}</span>
              <span className="block text-xs text-text-secondary break-all">{s.handle}</span>
              {!compact && <span className="block text-xs text-text-secondary mt-1">{s.description}</span>}
            </span>
            {!compact && <ArrowUpRight className="w-4 h-4 shrink-0 text-text-muted group-hover:text-accent" aria-hidden="true" />}
          </a>;
        })}
      </div>
    </section>
  );
}
