export type ExtLocale = 'es' | 'en';
export type ExtTheme = 'system' | 'light' | 'dark';

const STORAGE_KEYS = {
  AUTH_TOKEN: 'sastre_auth_token',
  LOCALE: 'sastre_locale',
  THEME: 'sastre_theme',
  AUTH_STATE_NONCE: 'sastre_auth_state_nonce',
} as const;

export async function getStoredToken(): Promise<string | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.AUTH_TOKEN);
  const val = result[STORAGE_KEYS.AUTH_TOKEN];
  return typeof val === 'string' && val.startsWith('sl_ext_') ? val : null;
}

export async function saveStoredToken(token: string): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.AUTH_TOKEN]: token });
}

export async function clearStoredToken(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEYS.AUTH_TOKEN);
}

export async function getStoredLocale(): Promise<ExtLocale | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.LOCALE);
  const val = result[STORAGE_KEYS.LOCALE];
  return val === 'es' || val === 'en' ? val : null;
}

export async function saveStoredLocale(locale: ExtLocale): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.LOCALE]: locale });
}

export async function getStoredTheme(): Promise<ExtTheme> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.THEME);
  const val = result[STORAGE_KEYS.THEME];
  return val === 'light' || val === 'dark' ? val : 'system';
}

export async function saveStoredTheme(theme: ExtTheme): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.THEME]: theme });
}

export async function saveAuthStateNonce(nonce: string): Promise<void> {
  await chrome.storage.session.set({ [STORAGE_KEYS.AUTH_STATE_NONCE]: nonce });
}

export async function consumeAuthStateNonce(): Promise<string | null> {
  const result = await chrome.storage.session.get(STORAGE_KEYS.AUTH_STATE_NONCE);
  const val = result[STORAGE_KEYS.AUTH_STATE_NONCE];
  await chrome.storage.session.remove(STORAGE_KEYS.AUTH_STATE_NONCE);
  return typeof val === 'string' && val.length > 0 ? val : null;
}
