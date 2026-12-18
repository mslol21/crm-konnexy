import { describe, expect, it, vi } from "vitest";
import { DiscoverySearchInputSchema } from "@/contracts/discovery";
import { buildDiscoveryQuery, fetchDiscoveryCandidates, parseDiscoveryResponse, safePublicUrl } from "@/server/services/discovery-provider";

const input = DiscoverySearchInputSchema.parse({ region: "guaianases", segment: "petshop", service: "website" });
const observedAt = "2026-12-18T18:00:00.000Z";
describe("busca pública e triagem honesta", () => {
  it("limita regiões e segmentos, sem aceitar consultas arbitrárias", () => {
    expect(DiscoverySearchInputSchema.safeParse({ ...input, region: '"];out;' }).success).toBe(false);
    const query = buildDiscoveryQuery(input);
    expect(DiscoverySearchInputSchema.safeParse({ ...input, service: "cardapio" }).success).toBe(false);
    expect(query).toContain("around:3000");
    expect(query).toContain("out tags center 40");
    expect(query).toContain('["shop"="pet"]');
  });
  it("aceita só fontes reais identificáveis, remove repetidos e URLs perigosas", () => {
    const candidates = parseDiscoveryResponse({ elements: [
      { type: "node", id: 1, tags: { name: "Pet de teste", website: "javascript:alert(1)", phone: "+55 11 99999-0000" } },
      { type: "node", id: 1, tags: { name: "Duplicado" } },
      { type: "way", id: 2, tags: {} }, { type: "way", id: 3, tags: { name: "Fechado", disused: "yes" } },
    ] }, input, observedAt);
    expect(candidates).toHaveLength(1);
    expect(candidates[0].sourceUrl).toBe("https://www.openstreetmap.org/node/1");
    expect(candidates[0].website).toBeNull();
    expect(candidates[0].checks.join(" ")).toContain("não confirma uma necessidade");
    expect(candidates[0].draft).not.toContain("vocês não têm site");
    expect(candidates[0].priority).toBe("review_first");
    expect(safePublicUrl("https://example.com")).toBe("https://example.com/");
    expect(safePublicUrl("https://user:pass@example.com")).toBeNull();
  });
  it("rejeita resultado parcial acompanhado de erro da fonte", () => {
    expect(() => parseDiscoveryResponse({ elements: [], remark: "runtime error" }, input, observedAt)).toThrow();
    expect(() => parseDiscoveryResponse({ error: "no elements" }, input, observedAt)).toThrow();
  });
  it("falha explicitamente sem inventar empresas quando a fonte está fora do ar", async () => {
    const mock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("unavailable", { status: 503 }));
    try { await expect(fetchDiscoveryCandidates(input, observedAt)).rejects.toMatchObject({ status: 503, code: "UPSTREAM_UNAVAILABLE" }); }
    finally { mock.mockRestore(); }
  });
  it("consulta o endpoint da América do Sul com consulta limitada e recebe empresas", async () => {
    const mock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ elements: [
      { type: "node", id: 2, tags: { name: "Empresa fictícia do teste de protocolo" } },
    ] }), { status: 200 }));
    try {
      expect(await fetchDiscoveryCandidates(input, observedAt)).toHaveLength(1);
      const [url, options] = mock.mock.calls[0];
      expect(url).toBe("https://ovp.dresel.systems/api-sa/interpreter");
      expect(options?.method).toBe("POST");
      expect(String(options?.body)).toContain("data=");
    } finally { mock.mockRestore(); }
  });
});
