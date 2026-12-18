import { z } from "zod";
import { UuidSchema } from "./common";

export const ANALYSIS_PLAYBOOK_IDS = [
  "full_diagnostic",
  "cro_landing",
  "seo_local",
  "paid_ads_tracking",
  "cold_outreach_discovery",
] as const;

export const AnalysisPlaybookIdSchema = z.enum(ANALYSIS_PLAYBOOK_IDS);
export type AnalysisPlaybookId = z.infer<typeof AnalysisPlaybookIdSchema>;

export const PROSPECTING_BRANCHES = [
  "local_smb",
  "b2b_services",
  "saas_digital",
  "demand_signal",
] as const;

export const ProspectingBranchSchema = z.enum(PROSPECTING_BRANCHES);
export type ProspectingBranch = z.infer<typeof ProspectingBranchSchema>;

export const PROSPECTING_BRANCH_LABELS: Record<ProspectingBranch, string> = {
  local_smb: "Negócio Local (SMB)",
  b2b_services: "Serviços / B2B",
  saas_digital: "SaaS / Digital",
  demand_signal: "Sinal de Demanda",
};

export const AUDIT_CONTROL_DOMAINS = [
  "cro",
  "seo_local",
  "paid_ads",
  "tracking",
  "outreach",
] as const;

export const AuditControlDomainSchema = z.enum(AUDIT_CONTROL_DOMAINS);
export type AuditControlDomain = z.infer<typeof AuditControlDomainSchema>;

export const AUDIT_CONTROL_DOMAIN_LABELS: Record<AuditControlDomain, string> = {
  cro: "CRO & Conversão",
  seo_local: "SEO & Presença Local",
  paid_ads: "Tráfego Pago",
  tracking: "Rastreamento",
  outreach: "Abordagem",
};

export const AUDIT_CONTROL_STATUSES = [
  "passed",
  "gap_observed",
  "unchecked",
] as const;

export const AuditControlStatusSchema = z.enum(AUDIT_CONTROL_STATUSES);
export type AuditControlStatus = z.infer<typeof AuditControlStatusSchema>;

export const AUDIT_CONTROL_STATUS_LABELS: Record<AuditControlStatus, string> = {
  passed: "Atendido na evidência",
  gap_observed: "Lacuna observada",
  unchecked: "Não verificado",
};

export const AuditControlFindingSchema = z.object({
  domain: AuditControlDomainSchema,
  control: z.string().min(3).max(160),
  status: AuditControlStatusSchema,
  detail: z.string().min(3).max(400),
  evidenceId: UuidSchema.nullable().optional(),
});
export type AuditControlFinding = z.infer<typeof AuditControlFindingSchema>;

export interface AnalysisPlaybookMetadata {
  id: AnalysisPlaybookId;
  name: string;
  sourceAttribution: string;
  summary: string;
  recommendedEvidences: string[];
  profileTemplate: {
    name: string;
    offer: string;
    segments: string[];
    regions: string[];
    needSignals: string[];
    exclusionCriteria: string[];
  };
}

export const ANALYSIS_PLAYBOOKS: AnalysisPlaybookMetadata[] = [
  {
    id: "full_diagnostic",
    name: "Diagnóstico Completo (CRO + SEO + Tráfego + Abordagem)",
    sourceAttribution: "Marketing Skills + Claude Ads (MIT)",
    summary:
      "Avalia clareza da oferta, presença local/SEO, sinais de tráfego pago e gera perguntas de qualificação e abordagem.",
    recommendedEvidences: [
      "Página inicial ou landing page principal (site)",
      "Ficha no Google ou perfil no Instagram",
      "Anúncios ativos ou página de destino de campanha (se houver)",
    ],
    profileTemplate: {
      name: "Diagnóstico Digital Completo — Empresas Locais e Serviços",
      offer: "Reestruturação de conversão (CRO), SEO local e acompanhamento de aquisição",
      segments: ["Clínicas", "Serviços B2B", "Comércio Local"],
      regions: ["São Paulo", "Região Metropolitana"],
      needSignals: [
        "Site sem CTA claro acima da dobra",
        "Ausência de agendamento ou formulário simples",
        "Perfil local desatualizado ou sem prova social visível",
      ],
      exclusionCriteria: [
        "Empresa com equipe interna dedicada de growth e CRO",
        "Negócio marcado como Não contatar",
      ],
    },
  },
  {
    id: "cro_landing",
    name: "Auditoria de CRO e Página de Conversão",
    sourceAttribution: "Marketing Skills — CRO (MIT)",
    summary:
      "Analisa proposta de valor em 5s, hierarquia visual, fricção em formulários/agendamento, prova social e fluxo mobile.",
    recommendedEvidences: [
      "Texto e estrutura da página inicial ou landing page",
      "Fluxo de contato, orçamento ou agendamento observado",
    ],
    profileTemplate: {
      name: "Otimização de Conversão (CRO) para Páginas e Formulários",
      offer: "Redesenho de landing page e redução de fricção na captação de leads",
      segments: ["Serviços Especializados", "Saúde e Estética", "B2B"],
      regions: ["Brasil"],
      needSignals: [
        "Proposta de valor genérica ou enterrada abaixo da dobra",
        "Formulário longo ou contato apenas por telefone fixo",
        "Falta de prova social específica próxima ao CTA",
      ],
      exclusionCriteria: [
        "E-commerce de grande porte com plataforma fechada sem autonomia",
      ],
    },
  },
  {
    id: "seo_local",
    name: "Auditoria de SEO Técnico e Presença Local",
    sourceAttribution: "Marketing Skills — SEO Audit (MIT)",
    summary:
      "Verifica clareza de título/H1 para busca local, estrutura de URLs/HTTPS, consistência de endereço e sinais no Google.",
    recommendedEvidences: [
      "URL, título e cabeçalhos visíveis do site",
      "Perfil no Google (Google Business Profile) ou diretório local",
    ],
    profileTemplate: {
      name: "SEO Local e Posicionamento Orgânico Regional",
      offer: "Otimização de páginas locais, títulos/H1 e ficha no Google",
      segments: ["Negócios Locais", "Clínicas", "Escritórios"],
      regions: ["São Paulo", "Capitais"],
      needSignals: [
        "Título da página sem serviço nem cidade",
        "Ficha do Google incompleta ou com site quebrado",
        "Ausência de páginas dedicadas por serviço",
      ],
      exclusionCriteria: [
        "Marca nacional já dominante em buscas locais",
      ],
    },
  },
  {
    id: "paid_ads_tracking",
    name: "Auditoria de Tráfego Pago & Rastreamento (Somente Leitura)",
    sourceAttribution: "Claude Ads + Marketing Skills Tracking (MIT)",
    summary:
      "Audita alinhamento entre anúncio e página de destino, sinais de rastreamento/UTMs e marca itens internos sem evidência como Não verificado.",
    recommendedEvidences: [
      "URL de destino ou página de campanha anunciada",
      "Métricas/exportação informada pelo usuário ou observação de pixels/UTMs públicos",
    ],
    profileTemplate: {
      name: "Diagnóstico de Mídia Paga e Rastreamento de Conversões",
      offer: "Auditoria de desperdício, alinhamento de landing page e tracking confiável",
      segments: ["Empresas com anúncios ativos", "Serviços", "SaaS"],
      regions: ["Brasil"],
      needSignals: [
        "Anúncio enviando tráfego para home genérica em vez de landing dedicada",
        "Ausência de parâmetros UTM ou página de obrigado confirmada",
        "Conversão configurada apenas no clique e não na confirmação",
      ],
      exclusionCriteria: [
        "Empresa que não investe nem pretende investir em tráfego pago",
      ],
    },
  },
  {
    id: "cold_outreach_discovery",
    name: "Prospecção Consultiva e Abordagem Par-a-Par",
    sourceAttribution: "Marketing Skills — Prospecting & Cold Email (MIT)",
    summary:
      "Classifica o ramo da empresa, gera perguntas de qualificação baseadas na dor observada e redige abordagem curta sem clichês.",
    recommendedEvidences: [
      "Site ou Instagram público com dor/oportunidade observável",
      "Contexto público recente da empresa (serviço, expansão ou oferta)",
    ],
    profileTemplate: {
      name: "Prospecção Ativa B2B Consultiva",
      offer: "Diagnóstico comercial inicial e implantação de funil/site de conversão",
      segments: ["PMEs B2B", "Serviços", "Clínicas"],
      regions: ["São Paulo", "Sudeste"],
      needSignals: [
        "Canal digital ativo sem fluxo claro de captação",
        "Sinal público de expansão ou novo serviço",
      ],
      exclusionCriteria: [
        "Empresa marcada como Não contatar",
      ],
    },
  },
];

export function getPlaybookMetadata(id: AnalysisPlaybookId): AnalysisPlaybookMetadata {
  return ANALYSIS_PLAYBOOKS.find((item) => item.id === id) ?? ANALYSIS_PLAYBOOKS[0];
}
