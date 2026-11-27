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
    cardBox: 'sl-clerk-card-box',
    card: 'sl-clerk-card',
    headerTitle: 'sl-clerk-title',
    headerSubtitle: 'sl-clerk-subtitle',
    socialButtonsBlockButton: 'sl-clerk-social-btn',
    socialButtonsBlockButtonText: 'sl-clerk-social-text',
    dividerLine: 'sl-clerk-divider-line',
    dividerText: 'sl-clerk-divider-text',
    formFieldLabel: 'sl-clerk-label',
    formFieldInput: 'sl-clerk-input',
    formButtonPrimary: 'btn btn--primary',
    footer: 'sl-clerk-footer',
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
