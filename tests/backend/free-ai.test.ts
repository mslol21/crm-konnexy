import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAiCompatibleProvider } from "@/server/ai/openai-compatible-provider";
import { getAiConfig, isAiConfigured } from "@/server/ai/config";
import { DEMO_COMPANIES, DEMO_PROFILES, DEMO_WORKSPACE } from "@/contracts";
import { runCompanyAnalysis } from "@/server/ai/analysis-service";
import { DemoMemoryCrmRepository } from "@/server/repositories/demo-memory-crm-repository";

const config = { provider: "vercel-gateway", baseUrl: "https://ai-gateway.vercel.sh/v1", apiKey: "fake-oidc",
  model: "nvidia/nemotron-3.5-lightning-free", timeoutMs: 5000, maxConcurrency: 1,
  maxCallsPerDay: 10, maxTokensPerDay: 20000, freeOnly: true };
const input = { company: { name: "Empresa fict�cia", segment: "Loja", city: "SP", district: null, website: null, notes: "" },
  profile: { name: "Perfil", offer: "Site", segments: ["Loja"], regions: ["SP"], needSignals: [], exclusionCriteria: [] },
  evidences: [], prepareOutreachDraft: false };
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("IA somente gratuita", () => {
  it("usa OIDC apenas para o gateway, sem exigir chave de provedor", () => {
    vi.stubEnv("AI_PROVIDER", "vercel-gateway"); vi.stubEnv("AI_API_KEY", "");
    vi.stubEnv("AI_MODEL", config.model); vi.stubEnv("VERCEL_OIDC_TOKEN", "fake-oidc");
    expect(isAiConfigured()).toBe(true);
    expect(getAiConfig()?.apiKey).toBe("fake-oidc");
    vi.stubEnv("AI_PROVIDER", "openai-compatible");
    expect(isAiConfigured()).toBe(false);
  });
  it("bloqueia antes da gera��o quando o cat�logo mostra pre�o maior que zero", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ data: [
      { id: config.model, pricing: { input: "0", output: "0.00001" } },
    ] }));
    await expect(new OpenAiCompatibleProvider(config).analyze(input)).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("bloqueia gera��o se n�o conseguir verificar o cat�logo", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network"));
    await expect(new OpenAiCompatibleProvider(config).analyze(input)).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("permite somente pre�o zero e n�o configura fallback para outro modelo", async () => {
    const output = { verifiedFacts: [], hypotheses: [], unknowns: [], fitReasons: [], needSignals: [],
      priority: "low", priorityReasons: ["Informa��es p�blicas insuficientes."], qualificationQuestions: [], outreachDraft: null };
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ data: [{ id: config.model, pricing: { input: "0", output: "0" } }] }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: JSON.stringify(output) } }], usage: { total_tokens: 42 } }));
    expect((await new OpenAiCompatibleProvider(config).analyze(input)).tokensUsed).toBe(42);
    const payload = JSON.parse(fetchMock.mock.calls[1][1]?.body as string);
    expect(payload.providerOptions.gateway).toEqual({ only: ["nvidia"], models: [] });
    expect(payload.max_tokens).toBe(1500);
  });
  it("n�o envia mensagens privadas ao provedor gratuito", async () => {
    const repo = new DemoMemoryCrmRepository();
    const evidence = await repo.createEvidence(DEMO_WORKSPACE.id, DEMO_COMPANIES[0].id, {
      kind: "customer_message", excerpt: "Mensagem privada do cliente", sourceUrl: "https://example.com",
    });
    const analyze = vi.fn();
    await expect(runCompanyAnalysis(repo, DEMO_WORKSPACE.id, DEMO_COMPANIES[0].id, {
      prospectingProfileId: DEMO_PROFILES[0].id, evidenceIds: [evidence.id], idempotencyKey: "public-only-1234",
      prepareOutreachDraft: false, publicDataConfirmed: true,
    }, { configOverride: config, providerOverride: { analyze, providerName: config.provider, modelName: config.model } }))
      .rejects.toMatchObject({ status: 422 });
    expect(analyze).not.toHaveBeenCalled();
  });
});
