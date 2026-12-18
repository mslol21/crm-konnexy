import { UpdateProspectingProfileSchema } from "@/contracts";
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
    const id = parseUuidParam(rawId, "ID do perfil");
    const repo = getRepositoryForSession(session);
    const profile = await repo.getProfileById(session.workspace.id, id);
    if (!profile) {
      throw new AppError(404, "NOT_FOUND", "Perfil de prospecção não encontrado.");
    }
    return jsonItem(profile);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    validateCsrf(request);
    const session = await requireWorkspaceSession(request);
    const { id: rawId } = await context.params;
    const id = parseUuidParam(rawId, "ID do perfil");
    const input = await parseJsonBody(request, UpdateProspectingProfileSchema);
    const repo = getRepositoryForSession(session);
    const updated = await repo.updateProfile(session.workspace.id, id, input);
    if (!updated) {
      throw new AppError(404, "NOT_FOUND", "Perfil de prospecção não encontrado.");
    }
    return jsonItem(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
