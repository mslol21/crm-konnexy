import { NextResponse } from "next/server";
import { getNeonAuth } from "@/server/auth/neon";
import { jsonError } from "@/server/http/errors";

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
      "Cadastro público desativado. Acesso restrito ao proprietário autorizado."
    );
  }

  const auth = getNeonAuth();
  if (!auth) {
    return jsonError(
      503,
      "NOT_CONFIGURED",
      "Neon Auth não está configurado neste ambiente."
    );
  }

  const handler = auth.handler();
  const method = request.method.toUpperCase() as keyof typeof handler;
  const fn = handler[method];
  if (!fn) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message: "Método não suportado." } }, { status: 405 });
  }

  return fn(request, { params: Promise.resolve({ path }) });
}

export const GET = handleAuthProxy;
export const POST = handleAuthProxy;
export const PUT = handleAuthProxy;
export const DELETE = handleAuthProxy;
export const PATCH = handleAuthProxy;
