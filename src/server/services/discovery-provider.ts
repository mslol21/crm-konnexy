import { z } from "zod";
import { DISCOVERY_REGIONS, DISCOVERY_SEGMENTS, DISCOVERY_SERVICES, type DiscoveryCandidate, type DiscoverySearchInput } from "@/contracts/discovery";
import { AppError } from "@/server/http/errors";

export const DISCOVERY_ATTRIBUTION = "Dados © OpenStreetMap contributors — ODbL. https://www.openstreetmap.org/copyright";
export const DISCOVERY_ENDPOINT = "https://ovp.dresel.systems/api-sa/interpreter";
export const DISCOVERY_COVERAGE = "Busca em raio aproximado de 3 km do centro da região selecionada, com até 40 registros. A cobertura do OpenStreetMap é parcial e pode estar desatualizada. Site ou telefone ausente na fonte não prova que a empresa não os possui. Prioridade é uma regra de triagem, não uma previsão de compra nem análise de IA.";

const FILTERS: Record<DiscoverySearchInput["segment"], string[]> = {
  petshop: ['["shop"="pet"]'],
  restaurante: ['["amenity"~"^(restaurant|fast_food)$"]'],
  cafeteria: ['["amenity"="cafe"]'], salao: ['["shop"~"^(hairdresser|beauty)$"]'],
  autopecas: ['["shop"="car_parts"]'], oficina: ['["shop"="car_repair"]'],
  otica: ['["shop"="optician"]'], dentista: ['["amenity"="dentist"]', '["healthcare"="dentist"]'],
  fisioterapia: ['["healthcare"="physiotherapist"]'], moveis: ['["shop"="furniture"]'],
  academia: ['["leisure"="fitness_centre"]'],
};
export function buildDiscoveryQuery(input: DiscoverySearchInput): string {
  const area = DISCOVERY_REGIONS[input.region];
  return `[out:json][timeout:18][maxsize:33554432];(${FILTERS[input.segment].map(filter =>
    `nwr(around:3000,${area.lat},${area.lon})["name"]${filter};`).join("")});out tags center 40;`;
}

const ElementSchema = z.object({
  type: z.enum(["node", "way", "relation"]), id: z.number().int().positive(),
  tags: z.record(z.string(), z.string()).optional(),
});
const ResponseSchema = z.object({ elements: z.array(z.unknown()).max(100), remark: z.string().optional() });

export function safePublicUrl(value: string | undefined, maxLength = 300): string | null {
  if (!value || value.length > maxLength) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      !url.hostname.includes(".") || /^(localhost|127\.|10\.|192\.168\.|0\.|\[)/i.test(url.hostname)) return null;
    return url.toString().slice(0, maxLength);
  } catch { return null; }
}

export function qualifyCandidate(candidate: DiscoveryCandidate, service: DiscoverySearchInput["service"]): DiscoveryCandidate {
  const hasContact = Boolean(candidate.businessPhone || candidate.instagram || candidate.website);
  const reasons = ["Segmento e área selecionados na pesquisa.", hasContact ? "A fonte informa ao menos um canal público para verificação." : "A fonte não informa canal direto; pesquise o contato comercial."];
  const checks = ["Confirmar se a empresa está ativa e se atende a região.", "Conferir o canal comercial e identificar quem decide sobre divulgação."];
  if (service === "website") checks.push(candidate.website ? "Revisar o site informado: serviços, celular e facilidade de contato." : "Pesquisar se já existe site; a ausência no mapa não confirma uma necessidade.");
  if (service === "google") checks.push("Abrir o Perfil da Empresa no Google e conferir informações, fotos e avaliações antes de sugerir melhorias.");
  if (service === "cardapio") checks.push("Confirmar se oferece alimentação e como os clientes consultam o cardápio hoje.");
  if (service === "vitrine") checks.push("Confirmar se vende produtos e se já utiliza catálogo ou pedidos pelo WhatsApp.");
  const question = {
    website: "Hoje vocês têm um site para apresentar os serviços e receber contatos, ou concentram isso nas redes sociais?",
    google: "Como vocês cuidam hoje das informações e da apresentação da empresa no Google?",
    cardapio: "Como os clientes consultam o cardápio de vocês hoje? Já utilizam uma versão digital?",
    vitrine: "Como os clientes consultam os produtos e fazem pedidos pelo WhatsApp hoje?",
  }[service];
  return { ...candidate, priority: hasContact ? "review_first" : "research", reasons, checks,
    draft: `Olá, equipe da ${candidate.name}! Sou o Massami, da Konnexy. Trabalho com ${DISCOVERY_SERVICES[service].label.toLocaleLowerCase("pt-BR")} para pequenos negócios. ${question} Se fizer sentido, posso explicar como funciona.`,
  };
}

export function parseDiscoveryResponse(data: unknown, input: DiscoverySearchInput, observedAt: string): DiscoveryCandidate[] {
  const parsed = ResponseSchema.safeParse(data);
  // Overpass may return partial elements AND an error remark with HTTP 200.
  if (!parsed.success || parsed.data.remark) throw new AppError(503, "UPSTREAM_UNAVAILABLE", "A fonte de empresas não concluiu a consulta. Tente novamente mais tarde ou use a pesquisa manual.");
  const seen = new Set<string>();
  return parsed.data.elements.flatMap(raw => {
    const element = ElementSchema.safeParse(raw);
    if (!element.success) return [];
    const { tags: t = {}, type, id } = element.data;
    const name = t.name?.trim();
    if (!name || name.length < 2 || /^(yes|no|unknown)$/i.test(name) || t.disused === "yes" || t.abandoned === "yes") return [];
    const key = `${type}/${id}`;
    if (seen.has(key)) return [];
    seen.add(key);
    const rawPhone = t["contact:phone"] || t.phone || t["contact:mobile"];
    const phone = rawPhone && /^[+\d\s().-]{8,40}$/.test(rawPhone) ? rawPhone : null;
    return [qualifyCandidate({
      id: key, name: name.slice(0, 160), segment: DISCOVERY_SEGMENTS[input.segment],
      city: (t["addr:city"] || DISCOVERY_REGIONS[input.region].city).slice(0, 100),
      district: t["addr:suburb"]?.slice(0, 100) || null,
      website: safePublicUrl(t["contact:website"] || t.website),
      instagram: (() => { const url = safePublicUrl(t["contact:instagram"] || t.instagram, 120); return url && /(^|\.)instagram\.com$/.test(new URL(url).hostname) ? url : null; })(),
      businessPhone: phone, sourceUrl: `https://www.openstreetmap.org/${key}`, observedAt,
      address: [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(", ").slice(0, 200) || null,
      priority: "research", reasons: [], checks: [], draft: "",
    }, input.service)];
  }).slice(0, 40).sort((a, b) => Number(b.priority === "review_first") - Number(a.priority === "review_first") || a.name.localeCompare(b.name, "pt-BR"));
}

export async function fetchDiscoveryCandidates(input: DiscoverySearchInput, observedAt: string): Promise<DiscoveryCandidate[]> {
  try {
    // The provider explicitly permits commercial use without API keys. Never send user/company notes.
    const response = await fetch(DISCOVERY_ENDPOINT, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(25000), redirect: "follow",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "KonnexyCRM/1.0 (+https://crm.konnexy.com.br)", Accept: "application/json" },
      body: new URLSearchParams({ data: buildDiscoveryQuery(input) }),
    });
    if (!response.ok) throw new Error(`Provider HTTP ${response.status}`);
    const text = await response.text();
    if (text.length > 2_000_000) throw new Error("Provider response too large");
    return parseDiscoveryResponse(JSON.parse(text), input, observedAt);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(503, "UPSTREAM_UNAVAILABLE", "A busca gratuita de empresas está indisponível no momento. Tente mais tarde; você também pode consultar o Google Maps e cadastrar a empresa manualmente.");
  }
}
