// Optional analytics only. Essential shop cookies are independent of this choice.
export type CookieChoice = 'accepted' | 'necessary';
const KEY = 'gamestore-cookie-choice-v1';
const CHANGE = 'gamestore-cookie-choice-change';
export const OPEN_COOKIE_SETTINGS = 'gamestore-open-cookie-settings';
let memory: CookieChoice | null = null;

export function readCookieChoice(): CookieChoice | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(KEY);
    return value === 'accepted' || value === 'necessary' ? value : memory;
  } catch {
    return memory;
  }
}

export function analyticsAllowed(): boolean {
  return readCookieChoice() === 'accepted';
}

export function saveCookieChoice(value: CookieChoice): void {
  if (typeof window === 'undefined') return;
  const previous = readCookieChoice();
  memory = value;
  try { window.localStorage.setItem(KEY, value); } catch {
    // Private browsers can block storage; keep the choice for this page.
  }
  if (previous === 'accepted' && value === 'necessary') {
    // Loaded vendor scripts can keep running after React unmounts.
    // A fresh document does not mount any optional tracking scripts.
    try { window.localStorage.removeItem('gamestore-attribution'); } catch {}
    window.location.reload();
    return;
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function subscribeCookieChoice(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    // Revoke in other open tabs too. Start from denied if the choice was cleared.
    memory = null;
    window.location.reload();
  };
  window.addEventListener(CHANGE, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE, callback);
    window.removeEventListener('storage', onStorage);
  };
}
