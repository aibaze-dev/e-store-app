// Automatic recovery emails of "Checkouts fallidos", as the server (convex/recovery.ts) sends
// them and the panel (src/panel/recovery-status.js) counts them.

// First and second email, counted from when Stripe reports the checkout as expired or rejected.
export const RECOVERY_DELAYS_MS = [40 * 60_000, 24 * 3_600_000];

// An email that had to go out and did not. Leaving it out on purpose (the person bought, the
// store is not active) is not an error.
export const isRecoveryError = (status, error) => status === 'failed' || (status === 'skipped' && ['not_configured', 'no_recipient'].includes(error));
