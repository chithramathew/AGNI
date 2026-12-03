import "server-only";

const CACHE_TTL_MS = 60_000;

interface CachedSecret {
  secretId: string;
  versionNumber: number;
  value: string;
  expiresAt: number;
}

let cachedSecret: CachedSecret | undefined;
let pendingSecret: Promise<CachedSecret> | undefined;

export interface GeminiCredential {
  apiKey: string;
  generation: string;
}

/**
 * Resolve Gemini credentials from OCI Vault on the Oracle VM using its
 * instance principal. When OCI_GEMINI_SECRET_OCID is absent, local/dev and
 * non-OCI deployments keep using the existing environment variable path.
 */
export async function getGeminiCredential(): Promise<GeminiCredential> {
  const secretId = process.env.OCI_GEMINI_SECRET_OCID?.trim();
  if (!secretId) {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new Error(
        "Server cloud fallback is not configured (set GEMINI_API_KEY or OCI_GEMINI_SECRET_OCID).",
      );
    }
    return { apiKey, generation: "environment" };
  }

  if (cachedSecret?.secretId === secretId && cachedSecret.expiresAt > Date.now()) {
    return {
      apiKey: cachedSecret.value,
      generation: `${secretId}:${cachedSecret.versionNumber}`,
    };
  }

  if (!pendingSecret || cachedSecret?.secretId !== secretId) {
    pendingSecret = fetchOciSecret(secretId).finally(() => {
      pendingSecret = undefined;
    });
  }

  cachedSecret = await pendingSecret;
  return {
    apiKey: cachedSecret.value,
    generation: `${secretId}:${cachedSecret.versionNumber}`,
  };
}

async function fetchOciSecret(secretId: string): Promise<CachedSecret> {
  const [{ InstancePrincipalsAuthenticationDetailsProviderBuilder }, { SecretsClient }] =
    await Promise.all([import("oci-common"), import("oci-secrets")]);
  const provider = await new InstancePrincipalsAuthenticationDetailsProviderBuilder().build();
  const client = new SecretsClient({ authenticationDetailsProvider: provider });

  try {
    const response = await client.getSecretBundle({ secretId });
    const bundle = response.secretBundle;
    const contents = bundle?.secretBundleContent;
    if (contents?.contentType !== "BASE64" || !contents.content) {
      throw new Error("OCI Gemini secret has no current base64 content.");
    }

    const value = Buffer.from(contents.content, "base64").toString("utf8").trim();
    if (!value) throw new Error("OCI Gemini secret is empty.");

    return {
      secretId,
      versionNumber: bundle.versionNumber,
      value,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
  } finally {
    client.close();
    provider.closeProvider();
  }
}
