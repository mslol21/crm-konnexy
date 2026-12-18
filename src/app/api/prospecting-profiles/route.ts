import { CreateProspectingProfileSchema, PaginationQuerySchema } from "@/contracts";
import { requireWorkspaceSession } from "@/server/auth/session";
import { handleApiError } from "@/server/http/errors";
import {
  jsonItem,
  jsonList,
  parseJsonBody,
  parseSearchQuery,
} from "@/server/http/route-helpers";
import { getRepositoryForSession } from "@/server/repositories";
import { validateCsrf } from "@/server/security/csrf";

export async function GET(request: Request) {
  try {
    const session = await requireWorkspaceSession(request);
    const query = parseSearchQuery(request, PaginationQuerySchema);
    const repo = getRepositoryForSession(session);
    const result = await repo.listProfiles(session.workspace.id, query.page, query.pageSize);
    return jsonList(result.data, {
      page: query.page,
      pageSize: query.pageSize,
      total: result.total,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    validateCsrf(request);
    const session = await requireWorkspaceSession(request);
    const input = await parseJsonBody(request, CreateProspectingProfileSchema);
    const repo = getRepositoryForSession(session);
    const created = await repo.createProfile(session.workspace.id, input);
    return jsonItem(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
