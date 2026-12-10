import { useState } from 'react';
import { getMessages, type Locale } from '../lib/i18n';
import BastingSpinner from './BastingSpinner';
import TurnstileWidget, { getPublicTurnstileSitekey } from './TurnstileWidget';

interface Props {
  locale?: Locale;
  isSignedIn?: boolean;
  defaultEmail?: string;
  source?: 'landing' | 'quota_limit' | 'dashboard' | 'jobs_gate';
}

const SIMPLE_EMAIL_CHECK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ProWaitlistBox({
  locale = 'es',
  isSignedIn = false,
  defaultEmail = '',
  source = 'landing',
}: Props) {
  const t = getMessages(locale).waitlist;
  const [email, setEmail] = useState(defaultEmail);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileRequired = !isSignedIn && Boolean(getPublicTurnstileSitekey());

  const canOneClick = isSignedIn && (!email || SIMPLE_EMAIL_CHECK.test(email.trim()));

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();

    if (!isSignedIn && !SIMPLE_EMAIL_CHECK.test(trimmed)) {
      setErrorMsg(t.invalidEmailError);
      return;
    }

    if (turnstileRequired && !turnstileToken) {
      setErrorMsg(
        locale === 'en'
          ? 'Please complete the security check before continuing.'
          : 'Completa la verificación de seguridad antes de continuar.'
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/waitlist-pro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed || undefined,
          locale,
          source,
          'cf-turnstile-response': turnstileToken || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || t.genericError);
        setSubmitting(false);
        return;
      }
      setDone(true);
    } catch {
      setErrorMsg(t.genericError);
    } finally {
      setSubmitting(false);
      if (turnstileRequired) {
        setTurnstileToken('');
        setTurnstileResetKey((prev) => prev + 1);
      }
    }
  };

  if (done) {
    return (
      <div className="waitlist-box waitlist-box--done" role="status" aria-live="polite">
        <span className="badge badge--ready">{t.successMsg}</span>
      </div>
    );
  }

  return (
    <form className="waitlist-box" onSubmit={handleSubmit} noValidate>
      {!canOneClick && (
        <div className="field-box">
          <label htmlFor={`pro-waitlist-email-${source}`}>
            {t.emailLabel}
            <span className="req-mark" aria-hidden="true">*</span>
          </label>
          <input
            id={`pro-waitlist-email-${source}`}
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            aria-required="true"
            aria-describedby={`pro-waitlist-help-${source}`}
            aria-invalid={errorMsg ? 'true' : undefined}
            placeholder={t.emailPlaceholder}
            value={email}
            disabled={submitting}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
          />
        </div>
      )}

      {turnstileRequired && (
        <TurnstileWidget
          action="waitlist-pro"
          locale={locale}
          resetKey={turnstileResetKey}
          onTokenChange={(token) => {
            setTurnstileToken(token);
            if (token && errorMsg) setErrorMsg('');
          }}
        />
      )}

      <div className="waitlist-box__actions">
        <button type="submit" className="btn btn--quiet" disabled={submitting}>
          <BastingSpinner active={submitting} />
          <span>{submitting ? t.submittingBtn : canOneClick ? t.oneClickBtn : t.submitBtn}</span>
        </button>
        <p
          id={`pro-waitlist-help-${source}`}
          className={errorMsg ? 'field-help field-help--error' : 'field-help'}
          role={errorMsg ? 'alert' : 'status'}
          aria-live="polite"
        >
          {errorMsg || t.privacyHint}
        </p>
      </div>
    </form>
  );
}
