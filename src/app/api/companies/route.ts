import { CompanyListQuerySchema, CreateCompanySchema } from "@/contracts";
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
    const query = parseSearchQuery(request, CompanyListQuerySchema);
    const repo = getRepositoryForSession(session);
    const result = await repo.listCompanies(session.workspace.id, query);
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
    const input = await parseJsonBody(request, CreateCompanySchema);
    const repo = getRepositoryForSession(session);
    const result = await repo.createCompany(session.workspace.id, input);
    return jsonItem(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
