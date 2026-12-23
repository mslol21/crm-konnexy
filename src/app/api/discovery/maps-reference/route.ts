import { MapsReferenceSchema } from "@/contracts/maps-reference";
import { DISCOVERY_REGIONS, DISCOVERY_SEGMENTS, DISCOVERY_SERVICES } from "@/contracts/discovery";
import { requireWorkspaceSession } from "@/server/auth/session";
import { getPrismaClient } from "@/server/db/prisma";
import { AppError, handleApiError } from "@/server/http/errors";
import { jsonItem, parseJsonBody } from "@/server/http/route-helpers";
import { validateCsrf } from "@/server/security/csrf";

export async function POST(request: Request) {
  try {
    validateCsrf(request);
    const session = await requireWorkspaceSession(request);
    if (session.isDemo) throw new AppError(503, "NOT_CONFIGURED", "Use uma sessão conectada ao banco para registrar a referência.");
    const input = await parseJsonBody(request, MapsReferenceSchema);
    const workspaceId = session.workspace.id;
    const result = await getPrismaClient().$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${workspaceId}))`;
      const existing = await tx.company.findFirst({ where: { workspaceId, sourceUrl: input.mapsUrl } });
      if (existing) return { companyId: existing.id, created: false };
      const company = await tx.company.create({ data: { workspaceId, name: input.name,
        city: DISCOVERY_REGIONS[input.selection.region].city, segment: DISCOVERY_SEGMENTS[input.selection.segment],
        sourceUrl: input.mapsUrl, sourceObservedAt: new Date(),
        notes: `Referência de pesquisa no Google Maps, vinculada pelo usuário. Sem importação automática de dados do Google.\nObservação do usuário:\n${input.observation}\nNecessidade e interesse a confirmar com a empresa.` } });
      const deal = await tx.deal.create({ data: { workspaceId, companyId: company.id, service: DISCOVERY_SERVICES[input.selection.service].label, stage: "researched" } });
      await tx.task.create({ data: { workspaceId, companyId: company.id, dealId: deal.id,
        title: `Confirmar oportunidade e canal comercial: ${input.name}`.slice(0, 200), dueAt: new Date(Date.now() + 86400000) } });
      await tx.activity.create({ data: { workspaceId, companyId: company.id, dealId: deal.id, kind: "research_note", note: `Referência Google Maps: ${input.mapsUrl}\nObservação do usuário: ${input.observation}\nNenhum contato enviado.` } });
      return { companyId: company.id, created: true };
    });
    return jsonItem(result, result.created ? 201 : 200);
  } catch (error) { return handleApiError(error); }
}
