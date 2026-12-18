import type {
  Activity,
  Analysis,
  Company,
  Deal,
  Evidence,
  ProspectingProfile,
  Task,
  Workspace,
} from "./entities";
import type { DashboardDto } from "./routes";

/**
 * Dados exclusivamente fictícios para validação de contrato e modo de demonstração local.
 * Nunca representam clientes reais e nunca são carregados em produção.
 */
export const DEMO_WORKSPACE: Workspace = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Konnexy Interno [DEMO]",
};

export const DEMO_PROFILES: ProspectingProfile[] = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    workspaceId: DEMO_WORKSPACE.id,
    name: "[DEMO] Clínicas Odontológicas SP",
    offer: "Automação de agendamento e site de conversão",
    segments: ["Odontologia", "Saúde"],
    regions: ["São Paulo - Zona Sul", "ABC Paulista"],
    needSignals: ["Site desatualizado sem agendamento online", "Demora no retorno de orçamento"],
    exclusionCriteria: ["Franquia nacional com equipe interna fixa"],
    createdAt: "2026-12-01T12:00:00.000Z",
    updatedAt: "2026-12-01T12:00:00.000Z",
  },
];

export const DEMO_COMPANIES: Company[] = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    workspaceId: DEMO_WORKSPACE.id,
    name: "[DEMO] Sorriso Paulista Odontologia",
    segment: "Odontologia",
    city: "São Paulo",
    district: "Moema",
    website: "https://sorriso-demo.example.com",
    instagram: "@sorrisopaulistademo",
    businessEmail: "contato@sorriso-demo.example.com",
    businessPhone: "(11) 99999-0101",
    sourceUrl: "https://sorriso-demo.example.com",
    sourceObservedAt: "2026-12-10T14:00:00.000Z",
    notes: "Registro fictício de demonstração para validar fluxo de ficha e funil.",
    doNotContact: false,
    archivedAt: null,
    version: 1,
    createdAt: "2026-12-10T14:00:00.000Z",
    updatedAt: "2026-12-10T14:00:00.000Z",
  },
];

export const DEMO_DEALS: Deal[] = [
  {
    id: "44444444-4444-4444-8444-444444444401",
    workspaceId: DEMO_WORKSPACE.id,
    companyId: DEMO_COMPANIES[0].id,
    prospectingProfileId: DEMO_PROFILES[0].id,
    service: "Site + Fluxo de Agendamento",
    estimatedValueCents: 450000,
    stage: "proposal",
    lostReason: null,
    version: 1,
    createdAt: "2026-12-11T15:00:00.000Z",
    updatedAt: "2026-12-15T16:30:00.000Z",
    companyName: DEMO_COMPANIES[0].name,
    prospectingProfileName: DEMO_PROFILES[0].name,
  },
];

export const DEMO_ACTIVITIES: Activity[] = [
  {
    id: "55555555-5555-4555-8555-555555555501",
    workspaceId: DEMO_WORKSPACE.id,
    companyId: DEMO_COMPANIES[0].id,
    dealId: DEMO_DEALS[0].id,
    kind: "proposal_sent",
    occurredAt: "2026-12-15T16:30:00.000Z",
    note: "[DEMO] Proposta enviada por e-mail para avaliação da sócia.",
    companyName: DEMO_COMPANIES[0].name,
    dealService: DEMO_DEALS[0].service,
  },
];

export const DEMO_TASKS: Task[] = [
  {
    id: "66666666-6666-4666-8666-666666666601",
    workspaceId: DEMO_WORKSPACE.id,
    companyId: DEMO_COMPANIES[0].id,
    dealId: DEMO_DEALS[0].id,
    title: "[DEMO] Confirmar retorno sobre proposta enviada",
    dueAt: "2026-12-17T17:00:00.000Z",
    status: "pending",
    completedAt: null,
    companyName: DEMO_COMPANIES[0].name,
    dealService: DEMO_DEALS[0].service,
  },
];

export const DEMO_EVIDENCES: Evidence[] = [
  {
    id: "77777777-7777-4777-8777-777777777701",
    workspaceId: DEMO_WORKSPACE.id,
    companyId: DEMO_COMPANIES[0].id,
    sourceUrl: "https://sorriso-demo.example.com",
    observedAt: "2026-12-10T14:00:00.000Z",
    excerpt: "[DEMO] Página inicial informa apenas telefone fixo sem botão de agendamento.",
    kind: "website",
  },
];

export const DEMO_ANALYSES: Analysis[] = [];

export const DEMO_DASHBOARD_SAMPLE: DashboardDto = {
  periodDays: 30,
  periodStart: "2026-11-18T15:00:00.000Z",
  periodEnd: "2026-12-18T15:00:00.000Z",
  isEmpty: false,
  totalCompaniesActive: 1,
  dealsByStage: [
    { stage: "researched", count: 0, totalEstimatedValueCents: 0 },
    { stage: "contacted", count: 0, totalEstimatedValueCents: 0 },
    { stage: "replied", count: 0, totalEstimatedValueCents: 0 },
    { stage: "qualified", count: 0, totalEstimatedValueCents: 0 },
    { stage: "proposal", count: 1, totalEstimatedValueCents: 450000 },
    { stage: "won", count: 0, totalEstimatedValueCents: 0 },
    { stage: "lost", count: 0, totalEstimatedValueCents: 0 },
  ],
  overdueTasksCount: 1,
  pendingTasksCount: 1,
  proposalsCount: 1,
  proposalsValueCents: 450000,
  wonDealsCount: 0,
  wonValueCents: 0,
  valueDisclaimer:
    "Valores ganhos refletem exclusivamente valores registrados nas negociações do CRM, não recebimentos bancários.",
  rates: {
    contactToReply: {
      label: "Contato -> Resposta",
      definition: "Negociações que avançaram para Respondeu ou além / Negociações contatadas no período",
      numerator: 1,
      denominator: 1,
      percentage: 100,
      periodStart: "2026-11-18T15:00:00.000Z",
      periodEnd: "2026-12-18T15:00:00.000Z",
    },
    replyToQualified: {
      label: "Resposta -> Qualificado",
      definition: "Negociações qualificadas ou além / Negociações que responderam no período",
      numerator: 1,
      denominator: 1,
      percentage: 100,
      periodStart: "2026-11-18T15:00:00.000Z",
      periodEnd: "2026-12-18T15:00:00.000Z",
    },
    proposalToWon: {
      label: "Proposta -> Ganho",
      definition: "Negociações ganhas / Negociações que chegaram a Proposta no período",
      numerator: 0,
      denominator: 1,
      percentage: 0,
      periodStart: "2026-11-18T15:00:00.000Z",
      periodEnd: "2026-12-18T15:00:00.000Z",
    },
  },
};
