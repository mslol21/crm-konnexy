import type { Analysis, AnalysisOutput, CreateAnalysisInput } from "@/contracts";
import { AppError } from "@/server/http/errors";
import type { CrmRepository } from "@/server/repositories/crm-repository";
import { getAiConfig, type AiConfig } from "./config";
import { OpenAiCompatibleProvider } from "./openai-compatible-provider";
import type { AiAnalysisProvider } from "./provider";

let activeInFlightRequests = 0;

function getStartOfUtcDay(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
}

export function resetAiConcurrencyCounterForTests(): void {
  activeInFlightRequests = 0;
}

export interface RunAnalysisDeps {
  providerOverride?: AiAnalysisProvider;
  configOverride?: AiConfig;
}

export async function runCompanyAnalysis(
  repo: CrmRepository,
  workspaceId: string,
  companyId: string,
  input: CreateAnalysisInput,
  deps: RunAnalysisDeps = {}
): Promise<Analysis> {
  const company = await repo.getCompanyById(workspaceId, companyId);
  if (!company) {
    throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
  }

  if (company.doNotContact && input.prepareOutreachDraft) {
    throw new AppError(
      422,
      "DO_NOT_CONTACT",
      "Empresa marcada como Não contatar. Preparação de abordagem bloqueada."
    );
  }

  const existingByKey = await repo.findAnalysisByIdempotencyKey(
    workspaceId,
    input.idempotencyKey
  );
  if (existingByKey) {
    return existingByKey;
  }

  const profile = await repo.getProfileById(workspaceId, input.prospectingProfileId);
  if (!profile) {
    throw new AppError(
      404,
      "NOT_FOUND",
      "Perfil de prospecção não encontrado neste workspace."
    );
  }

  const uniqueEvidenceIds = Array.from(new Set(input.evidenceIds));
  const evidences = await repo.getEvidencesByIds(workspaceId, companyId, uniqueEvidenceIds);
  if (evidences.length !== uniqueEvidenceIds.length) {
    throw new AppError(
      404,
      "NOT_FOUND",
      "Uma ou mais evidências informadas não pertencem a esta empresa."
    );
  }

  const config = deps.configOverride ?? getAiConfig();
  if (!config) {
    throw new AppError(
      503,
      "NOT_CONFIGURED",
      "Análise por IA não configurada. Defina AI_API_KEY e AI_MODEL no servidor."
    );
  }

  if (config.freeOnly && (input.publicDataConfirmed !== true ||
      evidences.some((e) => !["website", "instagram", "google_listing", "public_document"].includes(e.kind)))) {
    throw new AppError(422, "VALIDATION_ERROR", "No modo gratuito, confirme o uso apenas de informações públicas e selecione fontes públicas. Mensagens de clientes e anotações privadas não podem ser enviadas.");
  }

  const usage = await repo.getDailyAiUsage(workspaceId, getStartOfUtcDay());
  if (usage.callsCount >= config.maxCallsPerDay || usage.tokensUsed >= config.maxTokensPerDay) {
    throw new AppError(
      429,
      "QUOTA_EXCEEDED",
      "Cota diária de chamadas ou tokens de IA excedida para este workspace."
    );
  }

  if (activeInFlightRequests >= config.maxConcurrency) {
    throw new AppError(
      429,
      "RATE_LIMITED",
      "Limite de análises simultâneas atingido. Aguarde a conclusão da análise atual."
    );
  }

  const provider = deps.providerOverride ?? new OpenAiCompatibleProvider(config);

  activeInFlightRequests += 1;
  let result;
  try {
    result = await provider.analyze({
      company: {
        name: company.name,
        segment: company.segment,
        city: company.city,
        district: company.district,
        website: company.website,
        notes: config.freeOnly ? "" : company.notes,
      },
      profile: {
        name: profile.name,
        offer: profile.offer,
        segments: profile.segments,
        regions: profile.regions,
        needSignals: profile.needSignals,
        exclusionCriteria: profile.exclusionCriteria,
      },
      evidences: evidences.map((e) => ({
        id: e.id,
        kind: e.kind,
        sourceUrl: e.sourceUrl,
        observedAt: e.observedAt,
        excerpt: e.excerpt,
      })),
      prepareOutreachDraft: input.prepareOutreachDraft,
      playbookId: input.playbookId ?? "full_diagnostic",
    });
  } finally {
    activeInFlightRequests = Math.max(0, activeInFlightRequests - 1);
  }

  const validEvidenceSet = new Set(uniqueEvidenceIds);
  const canPrepareOutreach = !company.doNotContact && input.prepareOutreachDraft;
  const sanitizedChecklist = result.output.auditChecklist?.map((finding) => ({
    ...finding,
    evidenceId:
      finding.evidenceId && validEvidenceSet.has(finding.evidenceId)
        ? finding.evidenceId
        : null,
  }));

  const sanitizedOutput: AnalysisOutput = {
    ...result.output,
    playbookId: input.playbookId ?? result.output.playbookId ?? "full_diagnostic",
    verifiedFacts: result.output.verifiedFacts
      .filter((fact) => validEvidenceSet.has(fact.evidenceId))
      .map((fact) => ({
        ...fact,
        verificationStatus: "user_reported" as const,
      })),
    ...(sanitizedChecklist ? { auditChecklist: sanitizedChecklist } : {}),
    outreachDraft: canPrepareOutreach ? result.output.outreachDraft : null,
    ...(canPrepareOutreach
      ? {}
      : { outreachAngles: [] }),
  };

  return repo.saveAnalysisWithLog({
    workspaceId,
    companyId,
    prospectingProfileId: profile.id,
    evidenceIds: uniqueEvidenceIds,
    inputVersion: company.version,
    output: sanitizedOutput,
    provider: result.provider,
    model: result.model,
    idempotencyKey: input.idempotencyKey,
    tokensUsed: result.tokensUsed,
  });
}
