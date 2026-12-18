import { CreateAnalysisInputSchema, PaginationQuerySchema } from "@/contracts";
import { runCompanyAnalysis } from "@/server/ai/analysis-service";
import { requireWorkspaceSession } from "@/server/auth/session";
import { handleApiError } from "@/server/http/errors";
import {
  jsonItem,
  jsonList,
  parseJsonBody,
  parseSearchQuery,
  parseUuidParam,
} from "@/server/http/route-helpers";
import { getRepositoryForSession } from "@/server/repositories";
import { validateCsrf } from "@/server/security/csrf";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const session = await requireWorkspaceSession(request);
    const { id: rawId } = await context.params;
    const companyId = parseUuidParam(rawId, "ID da empresa");
    const query = parseSearchQuery(request, PaginationQuerySchema);
    const repo = getRepositoryForSession(session);
    const result = await repo.listAnalyses(
      session.workspace.id,
      companyId,
      query.page,
      query.pageSize
    );
    return jsonList(result.data, {
      page: query.page,
      pageSize: query.pageSize,
      total: result.total,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    validateCsrf(request);
    const session = await requireWorkspaceSession(request);
    const { id: rawId } = await context.params;
    const companyId = parseUuidParam(rawId, "ID da empresa");
    const input = await parseJsonBody(request, CreateAnalysisInputSchema);
    const repo = getRepositoryForSession(session);
    const analysis = await runCompanyAnalysis(
      repo,
      session.workspace.id,
      companyId,
      input
    );
    return jsonItem(analysis, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
