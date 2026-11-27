import { enUS, esES } from '@clerk/localizations';
import type { Locale } from './i18n';

const ES_LOCALIZATION = {
  ...esES,
  formFieldInputPlaceholder__password: 'Crea una contraseña',
};

export function getClerkLocalization(locale: Locale) {
  return locale === 'es' ? ES_LOCALIZATION : enUS;
}

/**
 * Shared Clerk appearance configuration.
 * Avoid passing CSS `var(...)` strings inside `appearance.variables` because
 * Clerk's JS color parser cannot compute derived luminance/alpha shades from
 * CSS custom properties and falls back to white text in light mode.
 * Color theming for both Light and Dark modes is handled natively via `.cl-*`
 * token rules in `src/styles/app.css`.
 */
export const CLERK_APPEARANCE = {
  elements: {
    rootBox: 'sl-clerk-root',
    cardBox: 'sl-clerk-card-box',
    card: 'sl-clerk-card',
    headerTitle: 'sl-clerk-title',
    headerSubtitle: 'sl-clerk-subtitle',
    socialButtonsBlockButton: 'sl-clerk-social-btn',
    socialButtonsBlockButtonText: 'sl-clerk-social-text',
    lastAuthenticationStrategyBadge: 'sl-clerk-last-used-badge',
    dividerLine: 'sl-clerk-divider-line',
    dividerText: 'sl-clerk-divider-text',
    formFieldLabel: 'sl-clerk-label',
    formFieldInput: 'sl-clerk-input',
    formFieldInputShowPasswordButton: 'sl-clerk-password-toggle',
    formFieldInputShowPasswordIcon: 'sl-clerk-password-icon',
    formFieldErrorText: 'sl-clerk-error-text',
    formFieldSuccessText: 'sl-clerk-success-text',
    formFieldHintText: 'sl-clerk-hint-text',
    formButtonPrimary: 'btn btn--primary btn--full sl-clerk-submit-btn',
    formResendCodeLink: 'sl-clerk-footer-link',
    identityPreview: 'sl-clerk-identity-preview',
    identityPreviewText: 'sl-clerk-identity-text',
    identityPreviewEditButton: 'sl-clerk-footer-link',
    otpCodeFieldInput: 'sl-clerk-input sl-clerk-otp-input',
    alert: 'sl-clerk-alert',
    alertText: 'sl-clerk-alert-text',
    footer: 'sl-clerk-footer',
    footerAction: 'sl-clerk-footer-action',
    footerActionText: 'sl-clerk-footer-text',
    footerActionLink: 'sl-clerk-footer-link',
    badge: 'sl-clerk-badge',
    userButtonPopoverCard: 'sl-clerk-popover-card',
    userButtonPopoverMain: 'sl-clerk-popover-main',
    userButtonPopoverFooter: 'sl-clerk-popover-footer',
    userPreviewMainIdentifier: 'sl-clerk-user-name',
    userPreviewSecondaryIdentifier: 'sl-clerk-user-email',
    userButtonPopoverActionButton: 'sl-clerk-popover-btn',
    userButtonPopoverActionButtonText: 'sl-clerk-popover-btn-text',
    userButtonPopoverActionButtonIcon: 'sl-clerk-popover-btn-icon',
  },
};

export const CLERK_MODAL_APPEARANCE = {
  elements: {
    ...CLERK_APPEARANCE.elements,
    rootBox: 'sl-clerk-root sl-clerk-modal-root',
    cardBox: 'sl-clerk-card-box sl-clerk-modal-card-box',
    card: 'sl-clerk-card sl-clerk-modal-card',
    header: 'sl-clerk-modal-header',
    footer: 'sl-clerk-footer sl-clerk-modal-footer',
    footerAction: 'sl-clerk-footer-action sl-clerk-modal-footer-action',
  },
};
