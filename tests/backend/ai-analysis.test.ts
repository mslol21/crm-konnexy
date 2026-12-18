import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_COMPANIES, DEMO_PROFILES, DEMO_WORKSPACE } from "@/contracts";
import { DemoMemoryCrmRepository } from "@/server/repositories/demo-memory-crm-repository";
import {
  resetAiConcurrencyCounterForTests,
  runCompanyAnalysis,
} from "@/server/ai/analysis-service";
import type { AiConfig } from "@/server/ai/config";
import type { AiAnalysisProvider } from "@/server/ai/provider";
import { OpenAiCompatibleProvider } from "@/server/ai/openai-compatible-provider";

const TEST_AI_CONFIG: AiConfig = {
  provider: "openai-compatible",
  baseUrl: "https://api.example.com/v1",
  apiKey: "test-key-not-real",
  model: "gpt-test",
  timeoutMs: 5000,
  maxConcurrency: 2,
  maxCallsPerDay: 2,
  maxTokensPerDay: 5000,
};

const originalEnv = { ...process.env };

describe("AI Analysis Service & Provider Safety", () => {
  beforeEach(() => {
    resetAiConcurrencyCounterForTests();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    for (const key of Object.keys(process.env)) {
      if (!(key in originalEnv)) delete process.env[key];
    }
    Object.assign(process.env, originalEnv);
  });

  it("returns 503 NOT_CONFIGURED when AI_API_KEY or AI_MODEL is missing", async () => {
    delete process.env.AI_API_KEY;
    delete process.env.AI_MODEL;

    const repo = new DemoMemoryCrmRepository();
    const companyId = DEMO_COMPANIES[0].id;
    const profileId = DEMO_PROFILES[0].id;
    const ev = await repo.createEvidence(DEMO_WORKSPACE.id, companyId, {
      sourceUrl: "https://example.com",
      excerpt: "Sem formulário de contato.",
      kind: "website",
    });

    await expect(
      runCompanyAnalysis(repo, DEMO_WORKSPACE.id, companyId, {
        prospectingProfileId: profileId,
        evidenceIds: [ev.id],
        idempotencyKey: "ai-no-key-12345678",
        prepareOutreachDraft: true,
      })
    ).rejects.toMatchObject({ status: 503, code: "NOT_CONFIGURED" });
  });

  it("returns 503 UPSTREAM_UNAVAILABLE on timeout/network failure or invalid JSON", async () => {
    const provider = new OpenAiCompatibleProvider(TEST_AI_CONFIG);

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new DOMException("Aborted", "AbortError"));
    await expect(
      provider.analyze({
        company: {
          name: "Empresa",
          segment: "Tech",
          city: "SP",
          district: null,
          website: null,
          notes: "",
        },
        profile: {
          name: "Perfil",
          offer: "Oferta",
          segments: ["Tech"],
          regions: ["SP"],
          needSignals: [],
          exclusionCriteria: [],
        },
        evidences: [],
        prepareOutreachDraft: false,
      })
    ).rejects.toMatchObject({ status: 503, code: "UPSTREAM_UNAVAILABLE" });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "not-json-at-all" } }],
        }),
        { status: 200 }
      )
    );

    await expect(
      provider.analyze({
        company: {
          name: "Empresa",
          segment: "Tech",
          city: "SP",
          district: null,
          website: null,
          notes: "",
        },
        profile: {
          name: "Perfil",
          offer: "Oferta",
          segments: ["Tech"],
          regions: ["SP"],
          needSignals: [],
          exclusionCriteria: [],
        },
        evidences: [],
        prepareOutreachDraft: false,
      })
    ).rejects.toMatchObject({ status: 503, code: "UPSTREAM_UNAVAILABLE" });
  });

  it("enforces idempotency, forces user_reported status, and enforces daily quota (429)", async () => {
    const repo = new DemoMemoryCrmRepository();
    const companyId = DEMO_COMPANIES[0].id;
    const profileId = DEMO_PROFILES[0].id;
    const ev = await repo.createEvidence(DEMO_WORKSPACE.id, companyId, {
      sourceUrl: "https://example.com",
      excerpt: "Site sem agendamento.",
      kind: "website",
    });

    let calls = 0;
    const mockProvider: AiAnalysisProvider = {
      providerName: "mock",
      modelName: "mock-1",
      async analyze() {
        calls += 1;
        return {
          provider: "mock",
          model: "mock-1",
          tokensUsed: 300,
          output: {
            verifiedFacts: [
              {
                statement: "Site sem agendamento online.",
                evidenceId: ev.id,
                // Attempt to claim externally_verified -> must be forced to user_reported!
                verificationStatus: "externally_verified",
              },
            ],
            hypotheses: ["Pode perder leads fora do horário comercial."],
            unknowns: ["Volume mensal de atendimentos."],
            fitReasons: ["Segmento compatível com o perfil."],
            needSignals: ["Ausência de agendamento online."],
            priority: "high",
            priorityReasons: ["Sinal claro no site informado."],
            qualificationQuestions: ["Como vocês agendam hoje?"],
            outreachDraft: "Olá! Vi o site de vocês...",
          },
        };
      },
    };

    const a1 = await runCompanyAnalysis(
      repo,
      DEMO_WORKSPACE.id,
      companyId,
      {
        prospectingProfileId: profileId,
        evidenceIds: [ev.id],
        idempotencyKey: "ai-idem-key-0001",
        prepareOutreachDraft: true,
      },
      { providerOverride: mockProvider, configOverride: TEST_AI_CONFIG }
    );

    expect(calls).toBe(1);
    expect(a1.output.verifiedFacts[0].verificationStatus).toBe("user_reported");

    // Same idempotencyKey -> returns cached without calling provider
    const a1Repeat = await runCompanyAnalysis(
      repo,
      DEMO_WORKSPACE.id,
      companyId,
      {
        prospectingProfileId: profileId,
        evidenceIds: [ev.id],
        idempotencyKey: "ai-idem-key-0001",
        prepareOutreachDraft: true,
      },
      { providerOverride: mockProvider, configOverride: TEST_AI_CONFIG }
    );
    expect(calls).toBe(1);
    expect(a1Repeat.id).toBe(a1.id);

    // Second unique call succeeds (maxCallsPerDay = 2)
    await runCompanyAnalysis(
      repo,
      DEMO_WORKSPACE.id,
      companyId,
      {
        prospectingProfileId: profileId,
        evidenceIds: [ev.id],
        idempotencyKey: "ai-idem-key-0002",
        prepareOutreachDraft: true,
      },
      { providerOverride: mockProvider, configOverride: TEST_AI_CONFIG }
    );
    expect(calls).toBe(2);

    // Third unique call exceeds maxCallsPerDay -> 429 QUOTA_EXCEEDED
    await expect(
      runCompanyAnalysis(
        repo,
        DEMO_WORKSPACE.id,
        companyId,
        {
          prospectingProfileId: profileId,
          evidenceIds: [ev.id],
          idempotencyKey: "ai-idem-key-0003",
          prepareOutreachDraft: true,
        },
        { providerOverride: mockProvider, configOverride: TEST_AI_CONFIG }
      )
    ).rejects.toMatchObject({ status: 429, code: "QUOTA_EXCEEDED" });
  });

  it("enforces concurrency limit (429 RATE_LIMITED)", async () => {
    const repo = new DemoMemoryCrmRepository();
    const companyId = DEMO_COMPANIES[0].id;
    const profileId = DEMO_PROFILES[0].id;
    const ev = await repo.createEvidence(DEMO_WORKSPACE.id, companyId, {
      sourceUrl: "https://example.com",
      excerpt: "Site lento.",
      kind: "website",
    });

    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const slowProvider: AiAnalysisProvider = {
      providerName: "slow",
      modelName: "slow-1",
      async analyze() {
        await firstGate;
        return {
          provider: "slow",
          model: "slow-1",
          tokensUsed: 100,
          output: {
            verifiedFacts: [],
            hypotheses: [],
            unknowns: [],
            fitReasons: [],
            needSignals: [],
            priority: "medium",
            priorityReasons: ["Teste de concorrência."],
            qualificationQuestions: [],
            outreachDraft: null,
          },
        };
      },
    };

    const tightConfig: AiConfig = { ...TEST_AI_CONFIG, maxConcurrency: 1 };

    const p1 = runCompanyAnalysis(
      repo,
      DEMO_WORKSPACE.id,
      companyId,
      {
        prospectingProfileId: profileId,
        evidenceIds: [ev.id],
        idempotencyKey: "ai-conc-key-0001",
        prepareOutreachDraft: false,
      },
      { providerOverride: slowProvider, configOverride: tightConfig }
    );

    // Wait a microtask so p1 enters provider.analyze
    await Promise.resolve();
    await Promise.resolve();

    await expect(
      runCompanyAnalysis(
        repo,
        DEMO_WORKSPACE.id,
        companyId,
        {
          prospectingProfileId: profileId,
          evidenceIds: [ev.id],
          idempotencyKey: "ai-conc-key-0002",
          prepareOutreachDraft: false,
        },
        { providerOverride: slowProvider, configOverride: tightConfig }
      )
    ).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });

    releaseFirst();
    await p1;
  });

  it("repassa playbookId, sanitiza evidenceId do auditChecklist e suprime outreachAngles quando prepareOutreachDraft=false", async () => {
    const repo = new DemoMemoryCrmRepository();
    const companyId = DEMO_COMPANIES[0].id;
    const profileId = DEMO_PROFILES[0].id;
    const ev = await repo.createEvidence(DEMO_WORKSPACE.id, companyId, {
      kind: "website",
      sourceUrl: "https://site-playbook.example.com",
      excerpt: "Landing page sem formulário acima da dobra.",
    });

    let capturedPlaybookId: string | undefined;
    const provider: AiAnalysisProvider = {
      providerName: "mock",
      modelName: "mock-model",
      async analyze(request) {
        capturedPlaybookId = request.playbookId;
        return {
          provider: "mock",
          model: "mock-model",
          tokensUsed: 90,
          output: {
            playbookId: "cro_landing",
            prospectingBranch: "local_smb",
            verifiedFacts: [
              {
                statement: "Sem formulário acima da dobra.",
                evidenceId: ev.id,
                verificationStatus: "user_reported",
              },
            ],
            hypotheses: ["Atrito reduz agendamentos."],
            unknowns: ["Taxa de conversão atual."],
            fitReasons: ["Oferta inclui CRO."],
            needSignals: ["CTA ausente."],
            priority: "high",
            priorityReasons: ["Lacuna direta na dobra principal."],
            qualificationQuestions: ["Quantos contatos chegam pelo site hoje?"],
            auditChecklist: [
              {
                domain: "cro",
                control: "CTA acima da dobra",
                status: "gap_observed",
                detail: "Evidência aponta ausência de formulário inicial.",
                evidenceId: ev.id,
              },
              {
                domain: "tracking",
                control: "Disparo de tag",
                status: "unchecked",
                detail: "ID inventado pelo LLM deve ser limpo.",
                evidenceId: "99999999-9999-4999-8999-999999999999",
              },
            ],
            quickWins: ["Inserir botão de agendamento no topo."],
            outreachAngles: ["Ângulo que deve ser suprimido quando prepareOutreachDraft=false."],
            outreachDraft: "Rascunho que também deve ser suprimido.",
          },
        };
      },
    };

    const result = await runCompanyAnalysis(
      repo,
      DEMO_WORKSPACE.id,
      companyId,
      {
        prospectingProfileId: profileId,
        evidenceIds: [ev.id],
        idempotencyKey: "ai-playbook-0001",
        prepareOutreachDraft: false,
        playbookId: "cro_landing",
      },
      { providerOverride: provider, configOverride: TEST_AI_CONFIG }
    );

    expect(capturedPlaybookId).toBe("cro_landing");
    expect(result.output.playbookId).toBe("cro_landing");
    expect(result.output.auditChecklist?.[0].evidenceId).toBe(ev.id);
    expect(result.output.auditChecklist?.[1].evidenceId).toBeNull();
    expect(result.output.outreachDraft).toBeNull();
    expect(result.output.outreachAngles).toEqual([]);
  });
});
