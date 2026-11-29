// Essential shop storage is independent of optional analytics and advertising.
export type CookieChoice = 'accepted' | 'necessary' | 'analytics' | 'marketing';
const KEY = 'gamestore-cookie-choice-v1';
const CHANGE = 'gamestore-cookie-choice-change';
export const OPEN_COOKIE_SETTINGS = 'gamestore-open-cookie-settings';
let memory: CookieChoice | null = null;

export function decodeCookieChoice(value: unknown): CookieChoice | null {
  return value === 'accepted' || value === 'necessary' || value === 'analytics' || value === 'marketing' ? value : null;
}

export function choiceFromCategories(analytics: boolean, marketing: boolean): CookieChoice {
  return analytics ? (marketing ? 'accepted' : 'analytics') : (marketing ? 'marketing' : 'necessary');
}

export function categoriesForChoice(choice: CookieChoice | null) {
  return { analytics: choice === 'accepted' || choice === 'analytics',
    marketing: choice === 'accepted' || choice === 'marketing' };
}

export function readCookieChoice(): CookieChoice | null {
  if (typeof window === 'undefined') return null;
  if (memory !== null) return memory;
  try { return decodeCookieChoice(window.localStorage.getItem(KEY)); }
  catch { return null; }
}

export function analyticsAllowed(): boolean {
  return categoriesForChoice(readCookieChoice()).analytics;
}

export function marketingAllowed(): boolean {
  return categoriesForChoice(readCookieChoice()).marketing;
}

function clearAttribution() {
  try { window.localStorage.removeItem('gamestore-attribution'); } catch {}
}

export function saveCookieChoice(value: CookieChoice): void {
  if (typeof window === 'undefined') return;
  const before = categoriesForChoice(readCookieChoice());
  const after = categoriesForChoice(value);
  memory = value;
  let persisted = false;
  try {
    window.localStorage.setItem(KEY, value);
    persisted = window.localStorage.getItem(KEY) === value;
  } catch {}
  if (!after.analytics) clearAttribution();
  // Unmounting does not stop already-loaded third-party scripts. Reload on revocation.
  if ((before.analytics && !after.analytics) || (before.marketing && !after.marketing)) {
    if (!persisted) {
      // If writing fails, remove the stale grant so the next document defaults to denial.
      try { window.localStorage.removeItem(KEY); } catch {}
    }
    window.location.reload();
    return;
  }
  window.dispatchEvent(new Event(CHANGE));
}

export function subscribeCookieChoice(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    memory = null;
    if (!analyticsAllowed()) clearAttribution();
    window.location.reload();
  };
  window.addEventListener(CHANGE, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE, callback);
    window.removeEventListener('storage', onStorage);
  };
}
