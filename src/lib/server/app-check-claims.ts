export interface AppCheckProjectClaims {
  iss?: string;
  aud?: string[];
}

/** Require the exact Firebase project number in both standard JWT claims. */
export function matchesAppCheckProject(
  claims: AppCheckProjectClaims,
  projectNumber: string | undefined,
): boolean {
  if (!projectNumber || !/^\d+$/.test(projectNumber)) return false;
  return claims.iss === `https://firebaseappcheck.googleapis.com/${projectNumber}` &&
    Array.isArray(claims.aud) && claims.aud.includes(`projects/${projectNumber}`);
}
