// Purpose-wise consent gating. Mirrors §A8.
export const PURPOSES = ['core_local', 'cloud_ai', 'analytics', 'crash', 'personalisation'];
export const FEATURE_REQUIREMENTS = {
  app: ['core_local'],
  cloud_ai: ['core_local', 'cloud_ai'],
  analytics_upload: ['core_local', 'analytics'],
  crash_upload: ['core_local', 'crash'],
  personalisation: ['core_local', 'personalisation', 'cloud_ai'],
};
export const emptyConsent = () => Object.fromEntries(PURPOSES.map((p) => [p, false]));

export function canUse(feature, purposes) {
  const req = FEATURE_REQUIREMENTS[feature];
  if (!req) throw new Error(`unknown feature ${feature}`);
  return req.every((p) => purposes[p] === true);
}

export function applyConsentChange(current, change) {
  const next = { ...emptyConsent(), ...current };
  for (const p of PURPOSES) {
    if (change[p] === undefined) continue;
    next[p] = change[p] === true;
  }
  if (next.core_local === false) {
    // Core local processing is the floor of the product: withdrawing it means
    // leaving the app, not degrading it silently.
    for (const p of PURPOSES) if (p !== 'core_local') next[p] = false;
  }
  return next;
}

export const purgedOnWithdraw = (before, after) =>
  PURPOSES.filter((p) => p !== 'core_local' && before[p] === true && after[p] === false);

/**
 * Namespace object mirroring the Kotlin `Consent` and Swift `Consent` types, so a
 * reader moving between platforms finds the same verbs.
 */
export const Consent = {
  canUse,
  apply: applyConsentChange,
  purgedOnWithdraw,
  PURPOSES,
  FEATURE_REQUIREMENTS,
};
