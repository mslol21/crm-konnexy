import { cookies } from "next/headers";
import {
  DEMO_WORKSPACE,
  type SessionStatusDto,
  type SessionUser,
  type SystemStatus,
  type Workspace,
} from "@/contracts";
import { isAiConfigured } from "@/server/ai/config";
import { isDbConfigured, getPrismaClient } from "@/server/db/prisma";
import { AppError } from "@/server/http/errors";
import { DEMO_COOKIE_NAME, verifyDemoSessionCookieValue } from "./demo-cookie";
import { getNeonAuth, isNeonAuthConfigured } from "./neon";

export const DEMO_SESSION_USER: SessionUser = {
  id: "demo-owner",
  email: "demo@konnexy.local",
  name: "Proprietário [DEMO]",
};

export interface WorkspaceSessionContext {
  user: SessionUser;
  workspace: Workspace;
  isDemo: boolean;
  systemStatus: SystemStatus;
}

export function isDemoModeEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.KONNEXY_DEMO_MODE === "true";
}

export function getSystemStatus(): SystemStatus {
  const demoMode = isDemoModeEnabled();
  const authConfigured = isNeonAuthConfigured();
  const dbConfigured = isDbConfigured();
  const aiConfigured = isAiConfigured();
  const blockers: string[] = [];

  if (!authConfigured) {
    blockers.push("Autenticação Neon Auth não configurada (NEON_AUTH_BASE_URL / NEON_AUTH_COOKIE_SECRET).");
  }
  if (!dbConfigured) {
    blockers.push("Banco de dados PostgreSQL não configurado (DATABASE_URL).");
  }
  if (!aiConfigured) {
    blockers.push("Provedor de IA não configurado (AI_API_KEY / AI_MODEL).");
  }

  return {
    demoMode,
    authConfigured,
    dbConfigured,
    aiConfigured,
    blockers,
  };
}

function readCookieFromRequest(request: Request | undefined, name: string): string | undefined {
  if (!request) return undefined;
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return undefined;
}

async function hasValidDemoCookie(request?: Request): Promise<boolean> {
  if (!isDemoModeEnabled()) return false;

  const fromReq = readCookieFromRequest(request, DEMO_COOKIE_NAME);
  if (fromReq !== undefined) {
    return verifyDemoSessionCookieValue(fromReq);
  }

  try {
    const store = await cookies();
    const token = store.get(DEMO_COOKIE_NAME)?.value;
    return verifyDemoSessionCookieValue(token);
  } catch {
    return false;
  }
}

async function resolveAuthenticatedUser(
  request?: Request
): Promise<(SessionUser & { isDemo: boolean }) | null> {
  if (isNeonAuthConfigured()) {
    const auth = getNeonAuth();
    if (auth) {
      try {
        const { data } = await auth.getSession();
        if (data?.user?.id && data?.user?.email) {
          return {
            id: data.user.id,
            email: data.user.email,
            name: data.user.name ?? null,
            isDemo: false,
          };
        }
      } catch {
        // Fallback to demo cookie check below if outside request/cookies context
      }
    }
  }

  if (await hasValidDemoCookie(request)) {
    return {
      ...DEMO_SESSION_USER,
      isDemo: true,
    };
  }

  return null;
}

function matchesBootstrapOwner(user: SessionUser): boolean {
  const ownerId = process.env.OWNER_AUTH_USER_ID?.trim();
  const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();

  if (ownerId && user.id === ownerId) {
    return true;
  }
  if (ownerEmail && user.email.toLowerCase() === ownerEmail) {
    return true;
  }
  return false;
}

async function resolveOrBootstrapOwnerMembership(user: SessionUser): Promise<Workspace> {
  if (!isDbConfigured()) {
    throw new AppError(
      503,
      "NOT_CONFIGURED",
      "Banco de dados não configurado para validar o workspace."
    );
  }

  const prisma = getPrismaClient();
  const existing = await prisma.membership.findFirst({
    where: {
      userId: user.id,
      role: "owner",
    },
    include: {
      workspace: true,
    },
  });

  if (existing) {
    return {
      id: existing.workspace.id,
      name: existing.workspace.name,
    };
  }

  if (!matchesBootstrapOwner(user)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Usuário autenticado não possui permissão de proprietário neste workspace."
    );
  }

  const workspace = await prisma.$transaction(async (tx) => {
    let ws = await tx.workspace.findFirst({
      orderBy: { createdAt: "asc" },
    });

    if (!ws) {
      ws = await tx.workspace.create({
        data: {
          name: process.env.WORKSPACE_NAME?.trim() || "Konnexy Interno",
        },
      });
    }

    await tx.membership.upsert({
      where: {
        workspaceId_userId: {
          workspaceId: ws.id,
          userId: user.id,
        },
      },
      update: {
        role: "owner",
      },
      create: {
        workspaceId: ws.id,
        userId: user.id,
        role: "owner",
      },
    });

    return ws;
  });

  return {
    id: workspace.id,
    name: workspace.name,
  };
}

export async function requireWorkspaceSession(
  request?: Request
): Promise<WorkspaceSessionContext> {
  const systemStatus = getSystemStatus();
  const resolved = await resolveAuthenticatedUser(request);

  if (!resolved) {
    throw new AppError(401, "UNAUTHORIZED", "Autenticação necessária para acessar este recurso.");
  }

  if (resolved.isDemo) {
    if (!isDemoModeEnabled()) {
      throw new AppError(401, "UNAUTHORIZED", "Modo demonstração indisponível.");
    }
    return {
      user: DEMO_SESSION_USER,
      workspace: DEMO_WORKSPACE,
      isDemo: true,
      systemStatus,
    };
  }

  const workspace = await resolveOrBootstrapOwnerMembership({
    id: resolved.id,
    email: resolved.email,
    name: resolved.name,
  });

  return {
    user: {
      id: resolved.id,
      email: resolved.email,
      name: resolved.name,
    },
    workspace,
    isDemo: false,
    systemStatus,
  };
}

export async function getSessionStatus(request?: Request): Promise<SessionStatusDto> {
  const systemStatus = getSystemStatus();
  try {
    const ctx = await requireWorkspaceSession(request);
    return {
      ...systemStatus,
      authenticated: true,
      user: ctx.user,
      workspace: ctx.workspace,
    };
  } catch {
    return {
      ...systemStatus,
      authenticated: false,
      user: null,
      workspace: null,
    };
  }
}

export async function getProtectedLayoutContext(): Promise<WorkspaceSessionContext | null> {
  try {
    return await requireWorkspaceSession();
  } catch {
    return null;
  }
}
