import { createNeonAuth, type NeonAuth } from "@neon/auth/next/server";

let cachedAuth: NeonAuth | null = null;
let cachedConfigKey: string | null = null;

export function isNeonAuthConfigured(): boolean {
  const baseUrl = process.env.NEON_AUTH_BASE_URL?.trim();
  const secret = process.env.NEON_AUTH_COOKIE_SECRET?.trim();
  if (!baseUrl || !secret) return false;
  if (baseUrl.includes("ep-example.neonauth")) return false;
  if (secret.length < 32) return false;
  try {
    new URL(baseUrl);
    return true;
  } catch {
    return false;
  }
}

export function getNeonAuth(): NeonAuth | null {
  if (!isNeonAuthConfigured()) {
    return null;
  }

  const baseUrl = process.env.NEON_AUTH_BASE_URL!.trim();
  const secret = process.env.NEON_AUTH_COOKIE_SECRET!.trim();
  const configKey = `${baseUrl}:${secret.length}`;

  if (!cachedAuth || cachedConfigKey !== configKey) {
    cachedAuth = createNeonAuth({
      baseUrl,
      cookies: {
        secret,
        sessionDataTtl: 300,
      },
    });
    cachedConfigKey = configKey;
  }

  return cachedAuth;
}
