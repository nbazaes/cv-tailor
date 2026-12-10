import { useEffect, useState } from 'react';
import { EXT_MESSAGES } from '../../lib/i18n';
import type { ExtLocale } from '../../lib/storage';

interface Props {
  locale: ExtLocale;
  jobTitle?: string;
  companyName?: string;
  onCancel: () => void;
}

export default function TailoringProgressView({
  locale,
  jobTitle,
  companyName,
  onCancel,
}: Props) {
  const t = EXT_MESSAGES[locale];
  const steps = t.generatingSteps;
  const [activeStep, setActiveStep] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setActiveStep(0);
    setElapsedSec(0);

    const stepTimer = window.setInterval(() => {
      setActiveStep((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 2400);

    const clockTimer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(clockTimer);
    };
  }, [steps.length]);

  const progressPct = Math.min(92, Math.round(((activeStep + 0.65) / steps.length) * 100));
  const subtitle = [jobTitle, companyName].filter(Boolean).join(' · ');

  return (
    <section className="sp-card sp-progress-card" aria-live="polite" aria-busy="true">
      <div className="sp-progress-card__top">
        <span className="sp-badge">
          {String(activeStep + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}
        </span>
        <span className="sp-progress-card__clock">{elapsedSec}s</span>
      </div>

      {/* Animated tailor's basting stitch rail */}
      <div className="sp-stitch-stage" aria-hidden="true">
        <svg className="sp-stitch-svg" viewBox="0 0 280 28" fill="none">
          <line
            x1="8"
            y1="14"
            x2="272"
            y2="14"
            className="sp-stitch-svg__track"
            strokeWidth="2"
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
          <line
            x1="8"
            y1="14"
            x2={8 + Math.round((264 * progressPct) / 100)}
            y2="14"
            className="sp-stitch-svg__active"
            strokeWidth="2.5"
            strokeDasharray="7 5"
            strokeLinecap="round"
          />
        </svg>
        <div className="sp-progress-bar">
          <div
            className="sp-progress-bar__fill"
            style={{ transform: `scaleX(${progressPct / 100})` }}
          />
        </div>
      </div>

      <div>
        <h1 className="sp-title">{t.generatingTitle}</h1>
        {subtitle && <p className="sp-copy">{subtitle}</p>}
      </div>

      <ol className="sp-steps">
        {steps.map((label, idx) => {
          const state =
            idx < activeStep ? 'done' : idx === activeStep ? 'active' : 'pending';
          return (
            <li key={label} className={`sp-step sp-step--${state}`}>
              <span className="sp-step__dot" aria-hidden="true">
                {state === 'done' && (
                  <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                    <path
                      d="M2.5 6.5L5 9L9.5 3.5"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
              <span className="sp-step__label">{label}</span>
            </li>
          );
        })}
      </ol>

      <div className="sp-progress-card__foot">
        <button type="button" className="sp-link-btn" onClick={onCancel}>
          {t.cancelGenerateBtn}
        </button>
      </div>
    </section>
  );
}
