import { DashboardQuerySchema } from "@/contracts";
import { requireWorkspaceSession } from "@/server/auth/session";
import { handleApiError } from "@/server/http/errors";
import { jsonItem, parseSearchQuery } from "@/server/http/route-helpers";
import { getRepositoryForSession } from "@/server/repositories";

export async function GET(request: Request) {
  try {
    const session = await requireWorkspaceSession(request);
    const query = parseSearchQuery(request, DashboardQuerySchema);
    const repo = getRepositoryForSession(session);
    const dashboard = await repo.getDashboard(session.workspace.id, query.periodDays);
    return jsonItem(dashboard);
  } catch (error) {
    return handleApiError(error);
  }
}
