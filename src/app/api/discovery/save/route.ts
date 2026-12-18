import { DiscoverySaveInputSchema } from "@/contracts/discovery";
import { requireWorkspaceSession } from "@/server/auth/session";
import { getPrismaClient } from "@/server/db/prisma";
import { AppError, handleApiError } from "@/server/http/errors";
import { jsonItem, parseJsonBody } from "@/server/http/route-helpers";
import { validateCsrf } from "@/server/security/csrf";
import { saveDiscoveredBusinesses } from "@/server/services/discovery-service";

export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    validateCsrf(request);
    const session = await requireWorkspaceSession(request);
    if (session.isDemo) throw new AppError(503, "NOT_CONFIGURED", "Use uma sessão conectada ao banco para salvar empresas reais.");
    const input = await parseJsonBody(request, DiscoverySaveInputSchema);
    return jsonItem(await saveDiscoveredBusinesses(getPrismaClient(), session.workspace.id, input), 201);
  } catch (error) { return handleApiError(error); }
}
