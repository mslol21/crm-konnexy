import { UpdateTaskSchema } from "@/contracts";
import { requireWorkspaceSession } from "@/server/auth/session";
import { handleApiError } from "@/server/http/errors";
import { jsonItem, parseJsonBody, parseUuidParam } from "@/server/http/route-helpers";
import { getRepositoryForSession } from "@/server/repositories";
import { validateCsrf } from "@/server/security/csrf";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    validateCsrf(request);
    const session = await requireWorkspaceSession(request);
    const { id: rawId } = await context.params;
    const id = parseUuidParam(rawId, "ID da tarefa");
    const input = await parseJsonBody(request, UpdateTaskSchema);
    const repo = getRepositoryForSession(session);
    const updated = await repo.updateTask(session.workspace.id, id, input);
    return jsonItem(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
