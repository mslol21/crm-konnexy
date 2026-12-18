import type { WorkspaceSessionContext } from "@/server/auth/session";
import { getPrismaClient, isDbConfigured } from "@/server/db/prisma";
import { AppError } from "@/server/http/errors";
import type { CrmRepository } from "./crm-repository";
import { DemoMemoryCrmRepository } from "./demo-memory-crm-repository";
import { PrismaCrmRepository } from "./prisma-crm-repository";

const globalForDemoRepo = globalThis as unknown as {
  __konnexyDemoRepo?: DemoMemoryCrmRepository;
};

export function getDemoRepository(): DemoMemoryCrmRepository {
  if (!globalForDemoRepo.__konnexyDemoRepo) {
    globalForDemoRepo.__konnexyDemoRepo = new DemoMemoryCrmRepository();
  }
  return globalForDemoRepo.__konnexyDemoRepo;
}

export function getRepositoryForSession(session: WorkspaceSessionContext): CrmRepository {
  if (session.isDemo) {
    return getDemoRepository();
  }
  if (!isDbConfigured()) {
    throw new AppError(
      503,
      "NOT_CONFIGURED",
      "Banco de dados PostgreSQL não configurado (DATABASE_URL)."
    );
  }
  return new PrismaCrmRepository(getPrismaClient());
}
