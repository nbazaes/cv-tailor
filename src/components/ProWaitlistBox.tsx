import { useState } from 'react';
import { getMessages, type Locale } from '../lib/i18n';
import BastingSpinner from './BastingSpinner';

interface Props {
  locale?: Locale;
  isSignedIn?: boolean;
  defaultEmail?: string;
  source?: 'landing' | 'quota_limit' | 'dashboard';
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

  const canOneClick = isSignedIn && (!email || SIMPLE_EMAIL_CHECK.test(email.trim()));

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();

    if (!isSignedIn && !SIMPLE_EMAIL_CHECK.test(trimmed)) {
      setErrorMsg(t.invalidEmailError);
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
