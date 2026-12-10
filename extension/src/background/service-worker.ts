import { extractJobFromDocument, type DomExtractedJob } from '../content/extract-job';
import { consumeAuthStateNonce, saveStoredToken } from '../lib/storage';

declare const __SASTRE_API_ORIGIN__: string;

export type ExtensionMessage =
  | { type: 'EXTRACT_ACTIVE_TAB' }
  | { type: 'AUTH_UPDATED' }
  | { type: 'SASTRE_AUTH_TOKEN_BRIDGE'; token: string; state?: string };

export type ExtractTabResponse =
  | { ok: true; job: DomExtractedJob }
  | { ok: false; errorCode: 'NO_ACTIVE_TAB' | 'RESTRICTED_PAGE' | 'SCRIPT_FAILED'; message?: string };

interface FirefoxSidebarAction {
  toggle?: () => Promise<void>;
}

function getFirefoxSidebarAction(): FirefoxSidebarAction | null {
  const b = (globalThis as unknown as { browser?: { sidebarAction?: FirefoxSidebarAction } })
    .browser;
  return b?.sidebarAction ?? null;
}

// Chrome: open Side Panel directly on toolbar icon click
function configureChromeSidePanel() {
  if (chrome.sidePanel?.setPanelBehavior) {
    void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  }
}

chrome.runtime.onInstalled.addListener(() => {
  configureChromeSidePanel();
});

configureChromeSidePanel();

// Firefox: toggle Sidebar directly on toolbar icon click
const firefoxSidebar = getFirefoxSidebarAction();
if (firefoxSidebar?.toggle && chrome.action?.onClicked) {
  chrome.action.onClicked.addListener(() => {
    void firefoxSidebar.toggle!();
  });
}

async function handleIncomingAuthToken(
  token: unknown,
  incomingState: unknown,
  senderUrl: string | undefined
): Promise<{ ok: boolean; error?: string }> {
  const allowedOrigin = __SASTRE_API_ORIGIN__;
  if (!senderUrl || !senderUrl.startsWith(allowedOrigin)) {
    return { ok: false, error: 'ORIGIN_NOT_ALLOWED' };
  }

  if (typeof token !== 'string' || !token.startsWith('sl_ext_')) {
    return { ok: false, error: 'INVALID_TOKEN' };
  }

  try {
    const expectedState = await consumeAuthStateNonce();
    if (expectedState && incomingState !== expectedState) {
      return { ok: false, error: 'STATE_MISMATCH' };
    }

    await saveStoredToken(token);
    chrome.runtime.sendMessage({ type: 'AUTH_UPDATED' } satisfies ExtensionMessage).catch(() => {
      // Side panel / sidebar may be closed when message arrives
    });
    return { ok: true };
  } catch {
    return { ok: false, error: 'STORAGE_ERROR' };
  }
}

// Chrome: receive token directly from <API_ORIGIN>/extension/connect via externally_connectable
if (chrome.runtime.onMessageExternal?.addListener) {
  chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
    if (
      !message ||
      typeof message !== 'object' ||
      (message as { type?: unknown }).type !== 'SASTRE_AUTH_TOKEN'
    ) {
      return false;
    }

    const token = (message as { token?: unknown }).token;
    const incomingState = (message as { state?: unknown }).state;
    void handleIncomingAuthToken(token, incomingState, sender.url).then(sendResponse);
    return true;
  });
}

async function extractFromActiveTab(): Promise<ExtractTabResponse> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url) {
    return { ok: false, errorCode: 'NO_ACTIVE_TAB' };
  }

  if (!/^https?:\/\//i.test(tab.url)) {
    return { ok: false, errorCode: 'RESTRICTED_PAGE' };
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractJobFromDocument,
    });
    const job = results?.[0]?.result as DomExtractedJob | undefined;
    if (!job) {
      return { ok: false, errorCode: 'SCRIPT_FAILED' };
    }
    return { ok: true, job };
  } catch (err) {
    return {
      ok: false,
      errorCode: 'SCRIPT_FAILED',
      message: err instanceof Error ? err.message : undefined,
    };
  }
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  if (message?.type === 'EXTRACT_ACTIVE_TAB') {
    void extractFromActiveTab().then(sendResponse);
    return true;
  }
  if (message?.type === 'SASTRE_AUTH_TOKEN_BRIDGE') {
    void handleIncomingAuthToken(message.token, message.state, sender.url).then(sendResponse);
    return true;
  }
  return false;
});
