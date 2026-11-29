'use client';

import { useRef, useState, type ComponentType } from 'react';
import { MessageCircle, Loader2 } from 'lucide-react';

export function SupportChatLauncher({ preview = false }: { preview?: boolean }) {
  const [Chat, setChat] = useState<ComponentType<{ initialOpen?: boolean; preview?: boolean }> | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);

  async function open() {
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const mod = await import('./SupportChat');
      setChat(() => mod.SupportChat);
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }

  // Keep the mounted chat and its conversation after closing the panel.
  if (Chat) return <Chat initialOpen preview={preview} />;

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={loading}
        aria-label={loading ? 'Загрузка консультанта' : failed ? 'Повторить загрузку консультанта' : 'Чат с консультантом'}
        aria-busy={loading}
        className="fixed right-5 bottom-[calc(var(--mobile-nav-h)_+_env(safe-area-inset-bottom)_+_var(--pdp-cta-h,0px)_+_1rem)] md:bottom-5 z-40 w-14 h-14 rounded-full bg-accent hover:bg-accent-hover text-accent-contrast shadow-lg shadow-accent/30 flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
      >
        {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <MessageCircle className="w-6 h-6" />}
        <span className="absolute top-0 right-0 w-3.5 h-3.5 rounded-full bg-green-400 border-2 border-bg-page" />
      </button>
      {failed && <span role="status" className="sr-only">Не удалось загрузить чат. Нажмите кнопку ещё раз.</span>}
    </>
  );
}
