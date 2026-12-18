import { NextResponse } from "next/server";
import { DemoSessionActionSchema, DEMO_WORKSPACE } from "@/contracts";
import {
  createDemoSessionCookieValue,
  DEMO_COOKIE_NAME,
} from "@/server/auth/demo-cookie";
import {
  DEMO_SESSION_USER,
  getSystemStatus,
  isDemoModeEnabled,
} from "@/server/auth/session";
import { AppError, handleApiError } from "@/server/http/errors";
import { parseJsonBody } from "@/server/http/route-helpers";
import { validateCsrf } from "@/server/security/csrf";

export async function POST(request: Request) {
  try {
    validateCsrf(request);

    if (!isDemoModeEnabled()) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Modo de demonstração local está desativado neste ambiente."
      );
    }

    const input = await parseJsonBody(request, DemoSessionActionSchema);
    const systemStatus = getSystemStatus();

    if (input.action === "login") {
      const response = NextResponse.json({
        data: {
          ...systemStatus,
          authenticated: true,
          user: DEMO_SESSION_USER,
          workspace: DEMO_WORKSPACE,
        },
      });
      response.cookies.set({
        name: DEMO_COOKIE_NAME,
        value: createDemoSessionCookieValue(),
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        path: "/",
        maxAge: 60 * 60 * 8,
      });
      return response;
    }

    const response = NextResponse.json({
      data: {
        ...systemStatus,
        authenticated: false,
        user: null,
        workspace: null,
      },
    });
    response.cookies.delete(DEMO_COOKIE_NAME);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
