import { useState } from 'react';
import { API_ORIGIN } from '../../lib/api';
import { EXT_MESSAGES } from '../../lib/i18n';
import { saveAuthStateNonce, saveStoredToken, type ExtLocale } from '../../lib/storage';

declare const __SASTRE_BROWSER__: 'chrome' | 'firefox';

interface Props {
  locale: ExtLocale;
  notice?: string;
  onTokenSaved: () => void;
}

export default function ConnectView({ locale, notice, onTokenSaved }: Props) {
  const t = EXT_MESSAGES[locale];
  const [showManual, setShowManual] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleConnect = async () => {
    const nonceBytes = new Uint8Array(16);
    crypto.getRandomValues(nonceBytes);
    const state = Array.from(nonceBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    await saveAuthStateNonce(state);

    const extId = chrome.runtime.id;
    const browserParam = __SASTRE_BROWSER__ === 'firefox' ? 'firefox' : 'chrome';
    const url = `${API_ORIGIN}/extension/connect?state=${encodeURIComponent(state)}&ext_id=${encodeURIComponent(extId)}&browser=${browserParam}`;
    await chrome.tabs.create({ url });
  };

  const handleManualSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = manualCode.trim();
    if (!trimmed.startsWith('sl_ext_') || trimmed.length < 30) {
      setManualError(t.manualInvalid);
      return;
    }
    setManualError('');
    setSaving(true);
    try {
      await saveStoredToken(trimmed);
      onTokenSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="sp-card">
      {notice && (
        <p className="sp-notice sp-notice--error" role="status">
          {notice}
        </p>
      )}
      <h1 className="sp-title">{t.connectTitle}</h1>
      <p className="sp-copy">{t.connectBody}</p>

      <button type="button" className="sp-btn sp-btn--primary sp-btn--full" onClick={handleConnect}>
        {t.connectBtn}
      </button>

      <div>
        <button
          type="button"
          className="sp-link-btn"
          onClick={() => setShowManual((prev) => !prev)}
        >
          {t.manualToggle}
        </button>

        {showManual && (
          <form className="sp-actions-stack" onSubmit={handleManualSubmit}>
            <input
              type="text"
              className="sp-input"
              placeholder={t.manualPlaceholder}
              value={manualCode}
              onChange={(e) => {
                setManualCode(e.target.value);
                if (manualError) setManualError('');
              }}
            />
            {manualError && (
              <p className="sp-notice sp-notice--error" role="alert">
                {manualError}
              </p>
            )}
            <button
              type="submit"
              className="sp-btn sp-btn--secondary sp-btn--full"
              disabled={saving}
            >
              {t.manualSubmit}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
