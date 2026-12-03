// AGNI — real Firebase Authentication (client) with a mirror-mode fallback.
//
// When the Firebase Web SDK is configured (NEXT_PUBLIC_FIREBASE_* env), this
// module drives genuine Firebase Auth:
//   - email + password sign-up / sign-in (createUserWithEmailAndPassword /
//     signInWithEmailAndPassword)
//   - Google sign-in (signInWithPopup + GoogleAuthProvider)
//   - session lifecycle via onAuthStateChanged, signOut
// and binds the verified Firebase ID token to the AGNI session cookie via
// POST /api/auth/firebase (server verifies the RS256 token against Google's
// public certificates — see that route for the implementation).
//
// When Firebase is NOT configured, the same call signatures transparently use
// the AGNI mirror session (/api/auth) so the app runs with zero config. The
// active mode is surfaced in the UI (AuthGate badge + Settings).

"use client";

import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithPhoneNumber,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
  type ConfirmationResult,
} from "firebase/auth";
import { firebaseConfigured, getFirebaseAuth } from "@/lib/firebase-app";
import type { AgniUser } from "@/lib/store";

export type AuthMode = "firebase" | "mirror";

export function authMode(): AuthMode {
  return firebaseConfigured ? "firebase" : "mirror";
}

/** Hide Google sign-in until a project OAuth provider is configured. */
export const googleAuthEnabled =
  firebaseConfigured && process.env.NEXT_PUBLIC_FIREBASE_GOOGLE_AUTH_ENABLED === "true";

const FRIENDLY_ERRORS: Record<string, string> = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "No account with that email — create one first.",
  "auth/email-already-in-use": "That email already has an account — sign in instead.",
  "auth/weak-password": "Password too short — use at least 6 characters.",
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/too-many-requests": "Too many attempts — wait a moment and try again.",
  "auth/popup-closed-by-user": "Google sign-in was cancelled.",
  "auth/popup-blocked": "The browser blocked the popup — allow popups and retry.",
  "auth/network-request-failed": "Network error — you can keep learning offline as a guest.",
  "auth/invalid-phone-number": "Enter a valid phone number with its country code.",
  "auth/invalid-verification-code": "That verification code is incorrect.",
  "auth/code-expired": "That verification code expired. Request a new one.",
  "auth/quota-exceeded": "SMS verification is temporarily unavailable. Try again later.",
};

let phoneVerifier: RecaptchaVerifier | null = null;
let phoneConfirmation: ConfirmationResult | null = null;

function friendly(code: string): string {
  return FRIENDLY_ERRORS[code] ?? "Sign-in failed — try again.";
}

function userFromFirebase(u: User, extra?: Partial<AgniUser>): AgniUser {
  return {
    id: u.uid,
    email: u.email ?? "",
    name: u.displayName ?? extra?.name ?? "Agni Learner",
    ...(extra ?? {}),
  } as AgniUser;
}

/** Exchange a verified Firebase ID token for the AGNI session cookie. */
async function bindAgniSession(idToken: string, name?: string): Promise<AgniUser> {
  const res = await fetch("/api/auth/firebase", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken, name }),
  });
  const data = (await res.json()) as AgniUser & { error?: string };
  if (!res.ok || data.error) throw new Error(data.error ?? "Could not bind the session");
  return data;
}

async function mirrorSignIn(email: string, name: string): Promise<AgniUser> {
  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, name }),
  });
  const data = (await res.json()) as AgniUser & { error?: string };
  if (!res.ok || data.error) throw new Error(data.error ?? "Could not sign in");
  return data;
}

/** Create an account (Firebase Auth when configured; mirror session otherwise). */
export async function agniSignUp(opts: { name: string; email: string; password?: string }): Promise<AgniUser> {
  const auth = getFirebaseAuth();
  if (auth && opts.password) {
    try {
      const cred = await createUserWithEmailAndPassword(auth, opts.email, opts.password);
      if (opts.name) await updateProfile(cred.user, { displayName: opts.name });
      const idToken = await cred.user.getIdToken();
      return await bindAgniSession(idToken, opts.name);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code && code.startsWith("auth/")) throw new Error(friendly(code));
      throw err;
    }
  }
  return mirrorSignIn(opts.email, opts.name);
}

/** Sign in with email + password (Firebase Auth) or the mirror session. */
export async function agniSignIn(opts: { email: string; password?: string; name?: string }): Promise<AgniUser> {
  const auth = getFirebaseAuth();
  if (auth && opts.password) {
    try {
      const cred = await signInWithEmailAndPassword(auth, opts.email, opts.password);
      const idToken = await cred.user.getIdToken();
      return await bindAgniSession(idToken);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code && code.startsWith("auth/")) throw new Error(friendly(code));
      throw err;
    }
  }
  return mirrorSignIn(opts.email, opts.name ?? "Agni Learner");
}

/** Google sign-in through Firebase Auth (requires Firebase configuration). */
export async function agniSignInWithGoogle(): Promise<AgniUser> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Google sign-in needs Firebase configuration (.env).");
  try {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const idToken = await cred.user.getIdToken();
    return await bindAgniSession(idToken);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code && code.startsWith("auth/")) throw new Error(friendly(code));
    throw err;
  }
}

/** Send a Firebase Phone Auth code after the user completes the visible reCAPTCHA. */
export async function agniSendPhoneCode(phoneNumber: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Phone sign-in needs Firebase configuration.");
  if (typeof window === "undefined" || !document.getElementById("agni-phone-recaptcha")) {
    throw new Error("Phone verification is unavailable in this page.");
  }
  try {
    phoneVerifier?.clear();
    phoneVerifier = new RecaptchaVerifier(auth, "agni-phone-recaptcha", { size: "normal" });
    await phoneVerifier.render();
    phoneConfirmation = await signInWithPhoneNumber(auth, phoneNumber.trim(), phoneVerifier);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code && code.startsWith("auth/")) throw new Error(friendly(code));
    throw err;
  }
}

/** Confirm the SMS code and bind the verified Firebase identity to AGNI. */
export async function agniVerifyPhoneCode(code: string, name: string): Promise<AgniUser> {
  if (!phoneConfirmation) throw new Error("Request a verification code first.");
  try {
    const cred = await phoneConfirmation.confirm(code.trim());
    if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
    phoneConfirmation = null;
    const idToken = await cred.user.getIdToken();
    return await bindAgniSession(idToken, name.trim());
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code && code.startsWith("auth/")) throw new Error(friendly(code));
    throw err;
  }
}

/** Sign out of Firebase Auth and clear the AGNI session cookie. */
export async function agniSignOut(): Promise<void> {
  const auth = getFirebaseAuth();
  if (auth) await signOut(auth);
  await fetch("/api/auth", { method: "DELETE" }).catch(() => void 0);
}

/**
 * Observe the Firebase Auth session (no-op listener in mirror mode).
 * Returns an unsubscribe function, like onAuthStateChanged.
 */
export function onAgniAuthChange(cb: (user: { uid: string; email: string | null; displayName: string | null } | null) => void): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    cb(null);
    return () => void 0;
  }
  return onAuthStateChanged(auth, (u) =>
    cb(u ? { uid: u.uid, email: u.email, displayName: u.displayName } : null),
  );
}
