// AGNI — Firebase Web SDK bootstrap.
// Firebase products are optional: core learning remains available without them.
// App Check uses the official browser debug-provider flow in development and
// reCAPTCHA Enterprise in production. Never mint or trust homemade App Check tokens.

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  getToken,
  type AppCheck,
} from "firebase/app-check";
import { getAI, GoogleAIBackend, type AI } from "firebase/ai";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import {
  getRemoteConfig as firebaseGetRemoteConfig,
  fetchAndActivate,
  getValue,
  type RemoteConfig,
} from "firebase/remote-config";
import webConfig from "./firebase-web-config.json";

const FIREBASE_CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || webConfig.apiKey,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || webConfig.authDomain,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || webConfig.projectId,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || webConfig.appId,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || webConfig.storageBucket,
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || webConfig.messagingSenderId,
};

const RECAPTCHA_SITE_KEY =
  process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY || webConfig.recaptchaSiteKey;

export const firebaseConfigured = Boolean(
  FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.appId && FIREBASE_CONFIG.projectId,
);

let appCheck: AppCheck | null = null;
let ai: AI | null = null;
let auth: Auth | null = null;
let firestore: Firestore | null = null;
let remoteConfig: RemoteConfig | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!firebaseConfigured) return null;
  return getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
}

/** Initialize App Check before Firebase product requests. */
export function getAppCheck(): AppCheck | null {
  if (typeof window === "undefined") return null;
  const app = getFirebaseApp();
  if (!app) return null;
  if (appCheck) return appCheck;

  if (!RECAPTCHA_SITE_KEY) return null;

  // Firebase's official debug provider reads this global before initialization.
  // Register the generated token in Firebase Console > App Check > Debug tokens.
  if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_APPCHECK_DEBUG === "true") {
    (self as typeof self & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string })
      .FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }

  appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  });
  return appCheck;
}

export async function getFirebaseAppCheckToken(forceRefresh = false): Promise<string | null> {
  const instance = getAppCheck();
  if (!instance) return null;
  try {
    const result = await getToken(instance, forceRefresh);
    return result.token || null;
  } catch {
    return null;
  }
}

export function getAgnI(): AI | null {
  const app = getFirebaseApp();
  if (!app) return null;
  // App Check must be initialized before the AI Logic client is used.
  getAppCheck();
  if (!ai) ai = getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true });
  return ai;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!auth) auth = getAuth(app);
  return auth;
}

export function getFirebaseFirestore(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  if (!firestore) firestore = getFirestore(app);
  return firestore;
}

export function getFirebaseRemoteConfig(): RemoteConfig | null {
  if (typeof window === "undefined") return null;
  const app = getFirebaseApp();
  if (!app) return null;
  if (!remoteConfig) {
    remoteConfig = firebaseGetRemoteConfig(app);
    remoteConfig.settings.minimumFetchIntervalMillis =
      process.env.NODE_ENV === "development" ? 0 : 60 * 60 * 1000;
    remoteConfig.defaultConfig = {
      onDeviceEnabled: true,
      onDeviceCharBudget: 4000,
      cloudModel: process.env.NEXT_PUBLIC_FIREBASE_CLOUD_MODEL || "gemini-4-hydrogen",
      quizQuestionsPerQuiz: 5,
      summarizeThreshold: 3000,
      streakBoostXp: 15,
      dailyGoalSessions: 3,
      fundingResearchEnabled: false,
    };
  }
  return remoteConfig;
}

export async function activateFirebaseRemoteConfig(): Promise<Record<string, string | number | boolean> | null> {
  const instance = getFirebaseRemoteConfig();
  if (!instance) return null;
  try {
    await fetchAndActivate(instance);
    return {
      onDeviceEnabled: getValue(instance, "onDeviceEnabled").asBoolean(),
      onDeviceCharBudget: getValue(instance, "onDeviceCharBudget").asNumber(),
      cloudModel: getValue(instance, "cloudModel").asString(),
      quizQuestionsPerQuiz: getValue(instance, "quizQuestionsPerQuiz").asNumber(),
      summarizeThreshold: getValue(instance, "summarizeThreshold").asNumber(),
      streakBoostXp: getValue(instance, "streakBoostXp").asNumber(),
      dailyGoalSessions: getValue(instance, "dailyGoalSessions").asNumber(),
      fundingResearchEnabled: getValue(instance, "fundingResearchEnabled").asBoolean(),
    };
  } catch {
    return null;
  }
}
