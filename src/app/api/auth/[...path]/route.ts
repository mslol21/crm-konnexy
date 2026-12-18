import { NextResponse } from "next/server";
import { getNeonAuth } from "@/server/auth/neon";
import { jsonError } from "@/server/http/errors";
import { validateCsrf } from "@/server/security/csrf";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function isSignUpAttempt(request: Request, pathSegments: string[]): boolean {
  const url = new URL(request.url);
  const fullPath = `${url.pathname}/${pathSegments.join("/")}`.toLowerCase();
  return fullPath.includes("sign-up") || fullPath.includes("signup");
}

async function handleAuthProxy(request: Request, context: RouteContext) {
  const { path } = await context.params;

  if (isSignUpAttempt(request, path)) {
    return jsonError(
      403,
      "FORBIDDEN",
      "Cadastro p�blico desativado. Acesso restrito ao propriet�rio autorizado."
    );
  }

  // OTP only signs in the pre-provisioned owner. It cannot create accounts
  // or turn this private CRM into an email-delivery endpoint for third parties.
  const authPath = path.join("/");
  if (request.method === "POST" &&
      ["email-otp/send-verification-otp", "sign-in/email-otp"].includes(authPath)) {
    try {
      validateCsrf(request);
    } catch {
      return jsonError(403, "CSRF_REJECTED", "Origem n�o autorizada.");
    }
    const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
    if (!ownerEmail) {
      return jsonError(503, "NOT_CONFIGURED", "Acesso por c�digo n�o configurado.");
    }
    let body: { email?: unknown; type?: unknown };
    try {
      const raw = await request.clone().text();
      if (raw.length > 4096) return jsonError(422, "VALIDATION_ERROR", "Requisi��o inv�lida.");
      body = JSON.parse(raw);
    } catch {
      return jsonError(422, "VALIDATION_ERROR", "Requisi��o inv�lida.");
    }
    if (!body || typeof body.email !== "string" ||
        body.email.trim().toLowerCase() !== ownerEmail) {
      return jsonError(403, "FORBIDDEN", "Acesso restrito ao propriet�rio autorizado.");
    }
    if (authPath === "email-otp/send-verification-otp" && body.type !== "sign-in") {
      return jsonError(422, "VALIDATION_ERROR", "Tipo de c�digo n�o permitido.");
    }
  }

  const auth = getNeonAuth();
  if (!auth) {
    return jsonError(
      503,
      "NOT_CONFIGURED",
      "Neon Auth n�o est� configurado neste ambiente."
    );
  }

  const handler = auth.handler();
  const method = request.method.toUpperCase() as keyof typeof handler;
  const fn = handler[method];
  if (!fn) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message: "M�todo n�o suportado." } }, { status: 405 });
  }

  return fn(request, { params: Promise.resolve({ path }) });
}

export const GET = handleAuthProxy;
export const POST = handleAuthProxy;
export const PUT = handleAuthProxy;
export const DELETE = handleAuthProxy;
export const PATCH = handleAuthProxy;
