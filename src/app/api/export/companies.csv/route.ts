import { NextResponse } from "next/server";
import { requireWorkspaceSession } from "@/server/auth/session";
import { handleApiError } from "@/server/http/errors";
import { getRepositoryForSession } from "@/server/repositories";
import { exportCompaniesToCsv } from "@/server/services/csv-service";

export async function GET(request: Request) {
  try {
    const session = await requireWorkspaceSession(request);
    const url = new URL(request.url);
    const includeArchived = url.searchParams.get("includeArchived") === "true";
    const repo = getRepositoryForSession(session);
    const companies = await repo.listAllCompaniesForExport(
      session.workspace.id,
      includeArchived
    );
    const csv = exportCompaniesToCsv(companies);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="companies.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
