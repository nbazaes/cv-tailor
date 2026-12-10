/**
 * Lightweight bridge injected strictly on `<API_ORIGIN>/extension/connect*` (Firefox MV3).
 * Firefox does not support `externally_connectable` from web pages, so this script forwards
 * the authorized token from the web page to the extension background script via runtime messaging.
 */
window.addEventListener('message', (event: MessageEvent) => {
  if (event.source !== window) return;
  if (event.origin !== window.location.origin) return;

  const data = event.data as
    | { type?: unknown; token?: unknown; state?: unknown }
    | null
    | undefined;

  if (!data || data.type !== 'SASTRE_AUTH_TOKEN') return;
  if (typeof data.token !== 'string' || !data.token.startsWith('sl_ext_')) return;

  chrome.runtime.sendMessage(
    {
      type: 'SASTRE_AUTH_TOKEN_BRIDGE',
      token: data.token,
      state: typeof data.state === 'string' ? data.state : '',
    },
    (response?: { ok?: boolean }) => {
      const ok = !chrome.runtime.lastError && Boolean(response?.ok);
      window.postMessage(
        {
          type: 'SASTRE_AUTH_TOKEN_ACK',
          ok,
        },
        window.location.origin
      );
    }
  );
});
