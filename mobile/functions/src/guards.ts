import { getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { AgniError } from "./types.js";
import { REGION } from "./config.js";

export interface Caller {
  uid: string;
  token: Record<string, unknown>;
}

/**
 * Every callable requires a signed-in user. Anonymous Firebase Auth users count:
 * the product lets a learner use the app without an email, and their documents
 * are still scoped to their own uid.
 */
export function requireCaller(context: { auth?: { uid: string; token: Record<string, unknown> } | null }): Caller {
  if (!context.auth?.uid) {
    throw new AgniError("unauthenticated", "Sign in (or continue as a guest) to sync.", "unauthenticated");
  }
  return { uid: context.auth.uid, token: context.auth.token };
}

/**
 * App Check enforcement is done by the platform when `enforceAppCheck: true` is
 * set on the callable; this is the belt-and-braces check for handlers invoked
 * from tests or from another function.
 */
export function requireAppCheck(context: { app?: { appId?: string } | null }): void {
  if (!context.app?.appId) {
    throw new AgniError("app_check_failed", "App Check attestation is required.", "permission-denied");
  }
}

export const db = () => getFirestore(getApp());

export function userDoc(uid: string) {
  return db().collection("users").doc(uid);
}

export function userCollection(uid: string, collection: string) {
  return userDoc(uid).collection(collection);
}

export const REGION_NAME = REGION;
