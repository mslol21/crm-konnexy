import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { normalizeDomain, normalizePhone } from "@/contracts";
import { DISCOVERY_REGIONS, DISCOVERY_SEGMENTS, DISCOVERY_SERVICES, type DiscoverySearchInput, type DiscoverySearchResult, type DiscoverySaveInput, type DiscoverySaveResult } from "@/contracts/discovery";
import { AppError } from "@/server/http/errors";
import { DISCOVERY_ATTRIBUTION, DISCOVERY_COVERAGE, fetchDiscoveryCandidates } from "./discovery-provider";

type SearchRow = { id: string; status: string; payload: DiscoverySearchResult; createdAt: Date; expiresAt: Date };
const MAX_DAILY = 8;

export async function searchBusinesses(db: PrismaClient, workspaceId: string, input: DiscoverySearchInput,
  provider = fetchDiscoveryCandidates): Promise<DiscoverySearchResult> {
  const queryKey = `${input.region}:${input.segment}:${input.service}`;
  const now = new Date();
  // Reserve before the network request. The transaction lock prevents concurrent quota bypasses.
  const reservation = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${workspaceId}))`;
    const cached = await tx.$queryRaw<SearchRow[]>`SELECT * FROM "DiscoverySearch" WHERE "workspaceId" = ${workspaceId}::uuid AND "queryKey" = ${queryKey} AND "status" = 'ready' AND "expiresAt" > ${now} ORDER BY "createdAt" DESC LIMIT 1`;
    if (cached[0]) return { cached: cached[0].payload };
    const recent = await tx.$queryRaw<Array<{ count: bigint; latest: Date | null }>>`SELECT count(*) as count, max("createdAt") as latest FROM "DiscoverySearch" WHERE "workspaceId" = ${workspaceId}::uuid AND "createdAt" > ${new Date(now.getTime() - 86400000)}`;
    if (Number(recent[0].count) >= MAX_DAILY) throw new AppError(429, "QUOTA_EXCEEDED", "Você chegou ao limite de 8 novas buscas em 24 horas do piloto gratuito. Buscas já feitas continuam disponíveis por 7 dias.");
    if (recent[0].latest && now.getTime() - recent[0].latest.getTime() < 30000) throw new AppError(429, "RATE_LIMITED", "Aguarde 30 segundos entre novas consultas à fonte gratuita.");
    const id = randomUUID();
    const expiresAt = new Date(now.getTime() + 7 * 86400000);
    await tx.$executeRaw`INSERT INTO "DiscoverySearch" ("id", "workspaceId", "queryKey", "payload", "expiresAt") VALUES (${id}::uuid, ${workspaceId}::uuid, ${queryKey}, '{}'::jsonb, ${expiresAt})`;
    return { id, expiresAt };
  });
  if (reservation.cached) return withExistingCompanies(db, workspaceId, { ...reservation.cached, cached: true });
  try {
    const candidates = await provider(input, now.toISOString());
    const result: DiscoverySearchResult = { id: reservation.id!, input, candidates,
      observedAt: now.toISOString(), expiresAt: reservation.expiresAt!.toISOString(), cached: false,
      attribution: DISCOVERY_ATTRIBUTION, coverageNote: DISCOVERY_COVERAGE };
    await db.$executeRaw`UPDATE "DiscoverySearch" SET "status" = 'ready', "payload" = ${JSON.stringify(result)}::jsonb WHERE "id" = ${result.id}::uuid AND "workspaceId" = ${workspaceId}::uuid`;
    return withExistingCompanies(db, workspaceId, result);
  } catch (error) {
    await db.$executeRaw`UPDATE "DiscoverySearch" SET "status" = 'failed' WHERE "id" = ${reservation.id}::uuid AND "workspaceId" = ${workspaceId}::uuid`;
    throw error;
  }
}

async function withExistingCompanies(db: PrismaClient, workspaceId: string, result: DiscoverySearchResult) {
  const companies = await db.company.findMany({ where: { workspaceId, sourceUrl: { in: result.candidates.map(c => c.sourceUrl) } }, select: { id: true, sourceUrl: true } });
  const bySource = new Map(companies.map(c => [c.sourceUrl, c.id]));
  return { ...result, candidates: result.candidates.map(c => ({ ...c, existingCompanyId: bySource.get(c.sourceUrl) || null })) };
}

export async function saveDiscoveredBusinesses(db: PrismaClient, workspaceId: string, input: DiscoverySaveInput): Promise<DiscoverySaveResult> {
  return db.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${workspaceId}))`;
    const rows = await tx.$queryRaw<SearchRow[]>`SELECT * FROM "DiscoverySearch" WHERE "id" = ${input.searchId}::uuid AND "workspaceId" = ${workspaceId}::uuid AND "status" = 'ready' AND "expiresAt" > NOW() LIMIT 1`;
    if (!rows[0]) throw new AppError(404, "NOT_FOUND", "Pesquisa não encontrada ou expirada. Faça uma nova busca.");
    const search = rows[0].payload;
    const ids = [...new Set(input.candidateIds)];
    const candidates = ids.map(id => search.candidates.find(candidate => candidate.id === id));
    if (candidates.some(c => !c)) throw new AppError(422, "VALIDATION_ERROR", "Uma empresa selecionada não pertence a esta pesquisa.");
    const service = DISCOVERY_SERVICES[search.input.service];
    let profile = await tx.prospectingProfile.findFirst({ where: { workspaceId, name: `Konnexy — ${service.label}` } });
    if (!profile) profile = await tx.prospectingProfile.create({ data: { workspaceId, name: `Konnexy — ${service.label}`, offer: service.offer,
      segments: Object.values(DISCOVERY_SEGMENTS), regions: Object.values(DISCOVERY_REGIONS).map(r => r.label),
      needSignals: ["Necessidade confirmada em conversa com o responsável"], exclusionCriteria: ["Solicitou não receber contato", "Fora da região de atendimento"] } });
    const saved: DiscoverySaveResult["saved"] = [];
    for (const candidate of candidates) {
      const c = candidate!;
      const rawDomain = normalizeDomain(c.website);
      const domain = rawDomain && !["instagram.com", "facebook.com", "linktr.ee", "wa.me", "google.com", "maps.app.goo.gl"].some(host => rawDomain === host || rawDomain.endsWith(`.${host}`)) ? rawDomain : null;
      const phone = normalizePhone(c.businessPhone);
      const duplicate = await tx.company.findFirst({ where: { workspaceId, OR: [
        { sourceUrl: c.sourceUrl }, ...(domain ? [{ normalizedDomain: domain }] : []), ...(phone ? [{ normalizedPhone: phone }] : []),
      ] } });
      // Reuse archived/opt-out records without creating new tasks or negotiations.
      if (duplicate) { saved.push({ candidateId: c.id, companyId: duplicate.id, created: false }); continue; }
      const note = `Pesquisa inicial, necessidade ainda não confirmada.\n${c.reasons.join("\n")}\nA verificar:\n${c.checks.join("\n")}\n\nRascunho de abordagem (não enviado):\n${c.draft}\n\n${DISCOVERY_ATTRIBUTION}`;
      const company = await tx.company.create({ data: { workspaceId, name: c.name, segment: c.segment, city: c.city, district: c.district,
        website: c.website, instagram: c.instagram, businessPhone: c.businessPhone, normalizedDomain: domain, normalizedPhone: phone,
        sourceUrl: c.sourceUrl, sourceObservedAt: new Date(c.observedAt), notes: note.slice(0, 4000) } });
      const deal = await tx.deal.create({ data: { workspaceId, companyId: company.id, prospectingProfileId: profile.id, service: service.label, stage: "researched" } });
      await tx.evidence.create({ data: { workspaceId, companyId: company.id, sourceUrl: c.sourceUrl, kind: "public_document", observedAt: new Date(c.observedAt),
        excerpt: `${c.name}; segmento pesquisado: ${c.segment}; área: ${c.city}. Endereço na fonte: ${c.address || "não informado"}. Site na fonte: ${c.website || "não informado"}. Telefone na fonte: ${c.businessPhone || "não informado"}. Dados não confirmados com a empresa. ${DISCOVERY_ATTRIBUTION}` } });
      await tx.task.create({ data: { workspaceId, companyId: company.id, dealId: deal.id, title: `Verificar dados e oportunidade: ${c.name}`.slice(0, 200), dueAt: new Date(Date.now() + 86400000) } });
      await tx.activity.create({ data: { workspaceId, companyId: company.id, dealId: deal.id, kind: "research_note", note: `Encontrada na busca pública. ${c.sourceUrl}\n${c.checks.join("\n")}\nNenhuma abordagem enviada.` } });
      saved.push({ candidateId: c.id, companyId: company.id, created: true });
    }
    return { saved };
  }, { timeout: 25000 });
}
