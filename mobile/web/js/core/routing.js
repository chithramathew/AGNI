// Hybrid AI routing decision. Mirrors §A7.
export const REASON = { LOCAL_MODEL_READY: 'local_model_ready', LOCAL_MODEL_UNAVAILABLE: 'local_model_unavailable', CLOUD_CONSENT_GRANTED: 'cloud_consent_granted', CLOUD_CONSENT_DENIED: 'cloud_consent_denied', OFFLINE_NETWORK: 'offline_network', BUDGET_EXHAUSTED: 'budget_exhausted', CACHED_ANSWER: 'cached_answer', SERVING_LOCATION_ESTIMATED: 'serving_location_estimated' };
export const ROUTE = { ON_DEVICE: 'on_device', CLOUD: 'cloud', OFFLINE_CACHE: 'offline_cache', BLOCKED: 'blocked' };
export const MODE = { LOCAL_ONLY: 'LOCAL_ONLY', PREFER_LOCAL: 'PREFER_LOCAL', PREFER_CLOUD: 'PREFER_CLOUD', CLOUD_ONLY: 'CLOUD_ONLY' };

const cloudAllowed = (r) => Boolean(r.cloudConsent) && Boolean(r.online) && !Boolean(r.forceOffline) &&
  Number(r.cloudBudgetRemaining) > 0;
const out = (route, reason) => ({ route, reason, verified: true });

export function decideRoute(r) {
  if (!(r.coreConsent ?? true)) return out(ROUTE.BLOCKED, 'policy_blocked');
  switch (r.mode) {
    case MODE.LOCAL_ONLY:
      return r.onDeviceReady ? out(ROUTE.ON_DEVICE, 'local_model_ready')
        : out(ROUTE.OFFLINE_CACHE, 'local_model_unavailable');
    case MODE.CLOUD_ONLY:
      if (!r.cloudConsent) return out(ROUTE.BLOCKED, 'cloud_consent_denied');
      if (!r.online || r.forceOffline) return out(ROUTE.OFFLINE_CACHE, 'offline_network');
      if (Number(r.cloudBudgetRemaining) <= 0) return out(ROUTE.OFFLINE_CACHE, 'budget_exhausted');
      return out(ROUTE.CLOUD, 'cloud_consent_granted');
    case MODE.PREFER_LOCAL:
      if (r.onDeviceReady && Number(r.promptChars) <= Number(r.localMaxChars)) return out(ROUTE.ON_DEVICE, 'local_model_ready');
      if (cloudAllowed(r)) return out(ROUTE.CLOUD, 'cloud_consent_granted');
      return out(ROUTE.OFFLINE_CACHE, 'local_model_unavailable');
    case MODE.PREFER_CLOUD:
      if (cloudAllowed(r)) return out(ROUTE.CLOUD, 'cloud_consent_granted');
      if (r.onDeviceReady) return out(ROUTE.ON_DEVICE, 'local_model_ready');
      return out(ROUTE.OFFLINE_CACHE, 'local_model_unavailable');
    default:
      throw new Error(`unknown mode ${r.mode}`);
  }
}

/** Namespace mirror of the Kotlin `Routing` object and Swift `Routing` enum. */
export const Routing = { ROUTE, MODE, REASON, decideRoute, decide: decideRoute };
