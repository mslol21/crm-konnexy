import crypto from "node:crypto";

export const DEMO_COOKIE_NAME = "konnexy_demo_session";
const DEMO_PAYLOAD_VALUE = "konnexy-local-demo-owner";

const globalForDemoSecret = globalThis as unknown as {
  __konnexyDemoCookieSecret?: string;
};

function getDemoSecret(): string {
  const envSecret = process.env.NEON_AUTH_COOKIE_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (!globalForDemoSecret.__konnexyDemoCookieSecret) {
    globalForDemoSecret.__konnexyDemoCookieSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForDemoSecret.__konnexyDemoCookieSecret;
}

export function createDemoSessionCookieValue(): string {
  const issuedAt = Date.now().toString();
  const payload = `${DEMO_PAYLOAD_VALUE}.${issuedAt}`;
  const sig = crypto
    .createHmac("sha256", getDemoSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyDemoSessionCookieValue(value: string | undefined | null): boolean {
  if (!value) return false;
  const parts = value.split(".");
  if (parts.length !== 3) return false;
  const [prefix, issuedAt, sig] = parts;
  if (prefix !== DEMO_PAYLOAD_VALUE || !issuedAt || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", getDemoSecret())
    .update(`${prefix}.${issuedAt}`)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}
