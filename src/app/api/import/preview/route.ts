import { ImportPreviewRequestSchema } from "@/contracts";
import { requireWorkspaceSession } from "@/server/auth/session";
import { handleApiError } from "@/server/http/errors";
import { jsonItem, parseJsonBody } from "@/server/http/route-helpers";
import { getRepositoryForSession } from "@/server/repositories";
import { validateCsrf } from "@/server/security/csrf";
import { previewCsvImport } from "@/server/services/csv-service";

export async function POST(request: Request) {
  try {
    validateCsrf(request);
    const session = await requireWorkspaceSession(request);
    const input = await parseJsonBody(request, ImportPreviewRequestSchema);
    const repo = getRepositoryForSession(session);
    const preview = await previewCsvImport(repo, session.workspace.id, input);
    return jsonItem(preview);
  } catch (error) {
    return handleApiError(error);
  }
}
