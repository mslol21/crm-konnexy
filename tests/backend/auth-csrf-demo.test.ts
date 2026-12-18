import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@neon/auth/next/server", () => ({
  createNeonAuth: vi.fn(() => ({
    getSession: vi.fn(async () => ({ data: null })),
    handler: vi.fn(() => ({
      GET: vi.fn(),
      POST: vi.fn(),
      PUT: vi.fn(),
      DELETE: vi.fn(),
      PATCH: vi.fn(),
    })),
  })),
}));

import { POST as authPost } from "@/app/api/auth/[...path]/route";
import { GET as companiesGet, POST as companiesPost } from "@/app/api/companies/route";
import { POST as demoSessionPost } from "@/app/api/demo/session/route";
import { proxy } from "@/proxy";
import { isDemoModeEnabled } from "@/server/auth/session";
import { validateCsrf } from "@/server/security/csrf";

const originalEnv = { ...process.env };

function restoreEnv() {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, originalEnv);
}

describe("Auth, CSRF, Sign-Up Block, and Demo Mode Guard", () => {
  beforeEach(() => {
    restoreEnv();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    restoreEnv();
  });

  it("returns 401 UNAUTHORIZED when accessing protected API without session", async () => {
    process.env.KONNEXY_DEMO_MODE = "false";
    const req = new Request("http://localhost:3000/api/companies", { method: "GET" });
    const res = await companiesGet(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("blocks public sign-up routes with 403 FORBIDDEN", async () => {
    const req = new Request("http://localhost:3000/api/auth/sign-up/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "intruder@example.com", password: "123" }),
    });
    const res = await authPost(req, {
      params: Promise.resolve({ path: ["sign-up", "email"] }),
    });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error.code).toBe("FORBIDDEN");
  });

  it("rejects mutating requests missing X-Requested-With or valid Origin (403 CSRF_REJECTED)", async () => {
    const noHeaderReq = new Request("http://localhost:3000/api/companies", {
      method: "POST",
      headers: {
        Origin: "http://localhost:3000",
        Host: "localhost:3000",
      },
      body: "{}",
    });
    expect(() => validateCsrf(noHeaderReq)).toThrowError();

    const resMissingHeader = await companiesPost(noHeaderReq);
    expect(resMissingHeader.status).toBe(403);
    expect((await resMissingHeader.json()).error.code).toBe("CSRF_REJECTED");

    const evilOriginReq = new Request("http://localhost:3000/api/companies", {
      method: "POST",
      headers: {
        "X-Requested-With": "KonnexyCRM",
        Origin: "https://evil.example.com",
        Host: "localhost:3000",
      },
      body: "{}",
    });
    const resEvilOrigin = await companiesPost(evilOriginReq);
    expect(resEvilOrigin.status).toBe(403);
    expect((await resEvilOrigin.json()).error.code).toBe("CSRF_REJECTED");
  });

  it("disables KONNEXY_DEMO_MODE when NODE_ENV === production", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.KONNEXY_DEMO_MODE = "true";

    expect(isDemoModeEnabled()).toBe(false);

    const req = new Request("http://localhost:3000/api/demo/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "KonnexyCRM",
        Origin: "http://localhost:3000",
        Host: "localhost:3000",
      },
      body: JSON.stringify({ action: "login" }),
    });
    const res = await demoSessionPost(req);
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error.code).toBe("FORBIDDEN");
  });

  it("returns 503 NOT_CONFIGURED when DB is not configured and demo mode is off", async () => {
    process.env.KONNEXY_DEMO_MODE = "false";
    delete process.env.DATABASE_URL;
    process.env.NEON_AUTH_BASE_URL = "https://auth.example.com/auth";
    process.env.NEON_AUTH_COOKIE_SECRET = "a".repeat(32);

    const neonModule = await import("@/server/auth/neon");
    vi.spyOn(neonModule, "getNeonAuth").mockReturnValue({
      getSession: async () => ({
        data: {
          user: { id: "user-123", email: "owner@example.com", name: "Owner" },
        },
      }),
    } as never);

    const req = new Request("http://localhost:3000/api/companies", { method: "GET" });
    const res = await companiesGet(req);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error.code).toBe("NOT_CONFIGURED");
  });

  it("proxy redirects unauthenticated page requests to /login and lets /login pass", () => {
    process.env.KONNEXY_DEMO_MODE = "false";
    const protectedReq = new NextRequest("http://localhost:3000/");
    const protectedRes = proxy(protectedReq);
    expect(protectedRes.status).toBe(307);
    expect(protectedRes.headers.get("location")).toContain("/login");

    const loginReq = new NextRequest("http://localhost:3000/login");
    const loginRes = proxy(loginReq);
    expect(loginRes.status).toBe(200);
  });
});
