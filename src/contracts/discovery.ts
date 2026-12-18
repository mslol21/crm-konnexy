import { z } from "zod";

export const DISCOVERY_REGIONS = {
  guaianases: { label: "Guaianases e arredores", city: "São Paulo", lat: -23.54, lon: -46.41 },
  itaquera: { label: "Itaquera e arredores", city: "São Paulo", lat: -23.54, lon: -46.46 },
  tatuape: { label: "Tatuapé e arredores", city: "São Paulo", lat: -23.54, lon: -46.57 },
  mooca: { label: "Mooca e arredores", city: "São Paulo", lat: -23.56, lon: -46.60 },
  suzano: { label: "Suzano — região central", city: "Suzano", lat: -23.54, lon: -46.31 },
  mogi: { label: "Mogi das Cruzes — região central", city: "Mogi das Cruzes", lat: -23.52, lon: -46.19 },
} as const;

export const DISCOVERY_SEGMENTS = {
  petshop: "Petshops", restaurante: "Restaurantes e lanchonetes", cafeteria: "Cafeterias",
  salao: "Salões de beleza", autopecas: "Autopeças", oficina: "Oficinas mecânicas",
  otica: "Óticas", dentista: "Dentistas", fisioterapia: "Fisioterapia",
  moveis: "Lojas de móveis", academia: "Academias",
} as const;

export const DISCOVERY_SERVICES = {
  website: { label: "Site e presença digital", offer: "Criação de site com apresentação dos serviços e contato pelo WhatsApp" },
  google: { label: "Google Perfil da Empresa", offer: "Organização da presença no Google e informações comerciais" },
  cardapio: { label: "Cardápio digital", offer: "Cardápio digital por QR Code para facilitar a consulta dos clientes" },
  vitrine: { label: "Vitrine e catálogo no WhatsApp", offer: "Vitrine digital de produtos com pedidos pelo WhatsApp" },
} as const;

export const DiscoverySearchInputSchema = z.object({
  region: z.enum(Object.keys(DISCOVERY_REGIONS) as [keyof typeof DISCOVERY_REGIONS, ...Array<keyof typeof DISCOVERY_REGIONS>]),
  segment: z.enum(Object.keys(DISCOVERY_SEGMENTS) as [keyof typeof DISCOVERY_SEGMENTS, ...Array<keyof typeof DISCOVERY_SEGMENTS>]),
  service: z.enum(Object.keys(DISCOVERY_SERVICES) as [keyof typeof DISCOVERY_SERVICES, ...Array<keyof typeof DISCOVERY_SERVICES>]),
}).superRefine((input, ctx) => {
  if (!discoveryServiceMatchesSegment(input.service, input.segment)) ctx.addIssue({
    code: "custom", path: ["segment"], message: "Selecione um segmento compatível com o serviço oferecido.",
  });
});

export function discoveryServiceMatchesSegment(service: string, segment: string): boolean {
  if (service === "cardapio") return ["restaurante", "cafeteria"].includes(segment);
  if (service === "vitrine") return ["petshop", "autopecas", "otica", "moveis"].includes(segment);
  return true;
}
export type DiscoverySearchInput = z.infer<typeof DiscoverySearchInputSchema>;
export interface DiscoveryCandidate {
  id: string; name: string; segment: string; city: string; district: string | null;
  website: string | null; instagram: string | null; businessPhone: string | null;
  sourceUrl: string; observedAt: string; address: string | null;
  priority: "review_first" | "research"; reasons: string[]; checks: string[];
  draft: string; existingCompanyId?: string | null;
}
export interface DiscoverySearchResult {
  id: string; input: DiscoverySearchInput; candidates: DiscoveryCandidate[];
  observedAt: string; expiresAt: string; cached: boolean;
  attribution: string; coverageNote: string;
}
export const DiscoverySaveInputSchema = z.object({
  searchId: z.string().uuid(), candidateIds: z.array(z.string().regex(/^(node|way|relation)\/\d+$/)).min(1).max(20),
});
export type DiscoverySaveInput = z.infer<typeof DiscoverySaveInputSchema>;
export interface DiscoverySaveResult {
  saved: Array<{ candidateId: string; companyId: string; created: boolean }>;
}
