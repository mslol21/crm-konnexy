import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAiCompatibleProvider } from "@/server/ai/openai-compatible-provider";
import { getAiConfig, isAiConfigured } from "@/server/ai/config";
import { DEMO_COMPANIES, DEMO_PROFILES, DEMO_WORKSPACE } from "@/contracts";
import { runCompanyAnalysis } from "@/server/ai/analysis-service";
import { DemoMemoryCrmRepository } from "@/server/repositories/demo-memory-crm-repository";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-vercel-oidc-token": "request-oidc" }) }));

const config = { provider: "vercel-gateway", baseUrl: "https://ai-gateway.vercel.sh/v1", apiKey: "fake-oidc",
  model: "nvidia/nemotron-3.5-lightning-free", timeoutMs: 5000, maxConcurrency: 1,
  maxCallsPerDay: 10, maxTokensPerDay: 20000, freeOnly: true };
const input = { company: { name: "Empresa fictícia", segment: "Loja", city: "SP", district: null, website: null, notes: "" },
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
  it("bloqueia antes da geração quando o catálogo mostra preço maior que zero", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ data: [
      { id: config.model, pricing: { input: "0", output: "0.00001" } },
    ] }));
    await expect(new OpenAiCompatibleProvider(config).analyze(input)).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("bloqueia geração se não conseguir verificar o catálogo", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("network"));
    await expect(new OpenAiCompatibleProvider(config).analyze(input)).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("permite somente preço zero e não configura fallback para outro modelo", async () => {
    const output = { verifiedFacts: [], hypotheses: [], unknowns: [], fitReasons: [], needSignals: [],
      priority: "low", priorityReasons: ["Informações públicas insuficientes."], qualificationQuestions: [], outreachDraft: null };
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ data: [{ id: config.model, pricing: { input: "0", output: "0" } }] }))
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: JSON.stringify(output) } }], usage: { total_tokens: 42 } }));
    expect((await new OpenAiCompatibleProvider(config).analyze(input)).tokensUsed).toBe(42);
    const payload = JSON.parse(fetchMock.mock.calls[1][1]?.body as string);
    expect(payload.providerOptions.gateway).toEqual({ only: ["nvidia"], models: [] });
    expect(payload.max_tokens).toBe(1500);
  });
  it("não envia mensagens privadas ao provedor gratuito", async () => {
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
  it("lê OIDC do pedido em runtime sem armazenar o token na configuração", async () => {
    vi.stubEnv("VERCEL", "1"); vi.stubEnv("AI_PROVIDER", "vercel-gateway");
    vi.stubEnv("AI_API_KEY", ""); vi.stubEnv("VERCEL_OIDC_TOKEN", ""); vi.stubEnv("AI_MODEL", config.model);
    expect(isAiConfigured()).toBe(true);
    const runtimeConfig = getAiConfig()!;
    expect(runtimeConfig.apiKey).toBe("");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("{}", { status: 403 }));
    await expect(new OpenAiCompatibleProvider({ ...runtimeConfig, freeOnly: false }).analyze(input))
      .rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer request-oidc" }),
    }));
    expect(runtimeConfig.apiKey).toBe("");
  });
});
