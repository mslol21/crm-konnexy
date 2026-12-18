import { UpdateDealSchema } from "@/contracts";
import { requireWorkspaceSession } from "@/server/auth/session";
import { AppError, handleApiError } from "@/server/http/errors";
import { jsonItem, parseJsonBody, parseUuidParam } from "@/server/http/route-helpers";
import { getRepositoryForSession } from "@/server/repositories";
import { validateCsrf } from "@/server/security/csrf";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const session = await requireWorkspaceSession(request);
    const { id: rawId } = await context.params;
    const id = parseUuidParam(rawId, "ID da negociação");
    const repo = getRepositoryForSession(session);
    const deal = await repo.getDealById(session.workspace.id, id);
    if (!deal) {
      throw new AppError(404, "NOT_FOUND", "Negociação não encontrada neste workspace.");
    }
    return jsonItem(deal);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    validateCsrf(request);
    const session = await requireWorkspaceSession(request);
    const { id: rawId } = await context.params;
    const id = parseUuidParam(rawId, "ID da negociação");
    const input = await parseJsonBody(request, UpdateDealSchema);
    const repo = getRepositoryForSession(session);
    const updated = await repo.updateDeal(session.workspace.id, id, input);
    return jsonItem(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
