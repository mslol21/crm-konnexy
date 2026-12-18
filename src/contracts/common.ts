import { z } from "zod";

export const UuidSchema = z.string().uuid("ID inválido (UUID esperado)");

export const IsoUtcDateTimeSchema = z
  .string()
  .datetime({ offset: true, message: "Data/hora ISO 8601 em UTC esperada" });

export const CentsSchema = z
  .number()
  .int("Valor deve ser inteiro em centavos")
  .nonnegative("Valor não pode ser negativo")
  .max(1_000_000_000_00, "Valor excede o limite suportado");

export const PositiveCentsSchema = z
  .number()
  .int("Valor deve ser inteiro em centavos")
  .positive("Valor deve ser maior que zero")
  .max(1_000_000_000_00, "Valor excede o limite suportado");

export const VersionSchema = z.number().int().min(1);

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 20;

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const PaginationMetaSchema = z.object({
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1).max(MAX_PAGE_SIZE),
  total: z.number().int().nonnegative(),
});

export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;

export const ApiErrorCodeSchema = z.enum([
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "VALIDATION_ERROR",
  "BUSINESS_RULE_VIOLATION",
  "DO_NOT_CONTACT",
  "DUPLICATE_CONFLICT",
  "RATE_LIMITED",
  "QUOTA_EXCEEDED",
  "NOT_CONFIGURED",
  "UPSTREAM_UNAVAILABLE",
  "CSRF_REJECTED",
  "INTERNAL_ERROR",
]);

export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorResponseSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export function createItemResponseSchema<T extends z.ZodTypeAny>(itemSchema: T) {
  return z.object({
    data: itemSchema,
  });
}

export function createListResponseSchema<T extends z.ZodTypeAny>(itemSchema: T) {
  return z.object({
    data: z.array(itemSchema),
    pagination: PaginationMetaSchema,
  });
}

export const DEAL_STAGES = [
  "researched",
  "contacted",
  "replied",
  "qualified",
  "proposal",
  "won",
  "lost",
] as const;

export const DealStageSchema = z.enum(DEAL_STAGES);
export type DealStage = z.infer<typeof DealStageSchema>;

export const DEAL_STAGE_LABELS: Record<DealStage, string> = {
  researched: "Pesquisado",
  contacted: "Contatado",
  replied: "Respondeu",
  qualified: "Qualificado",
  proposal: "Proposta",
  won: "Ganho",
  lost: "Perdido",
};

export const ACTIVITY_KINDS = [
  "research_note",
  "contact_attempt",
  "reply_received",
  "qualification_confirmed",
  "proposal_sent",
  "deal_won",
  "deal_lost",
  "opt_out_requested",
  "general_note",
] as const;

export const ActivityKindSchema = z.enum(ACTIVITY_KINDS);
export type ActivityKind = z.infer<typeof ActivityKindSchema>;

export const ACTIVITY_KIND_LABELS: Record<ActivityKind, string> = {
  research_note: "Pesquisa",
  contact_attempt: "Tentativa de contato",
  reply_received: "Resposta recebida",
  qualification_confirmed: "Qualificação confirmada",
  proposal_sent: "Proposta enviada",
  deal_won: "Negociação ganha",
  deal_lost: "Negociação perdida",
  opt_out_requested: "Pedido de interrupção",
  general_note: "Observação geral",
};

export const TASK_STATUSES = ["pending", "completed", "cancelled"] as const;
export const TaskStatusSchema = z.enum(TASK_STATUSES);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pendente",
  completed: "Concluída",
  cancelled: "Cancelada",
};

export const EVIDENCE_KINDS = [
  "website",
  "instagram",
  "google_listing",
  "customer_message",
  "public_document",
  "manual_observation",
] as const;

export const EvidenceKindSchema = z.enum(EVIDENCE_KINDS);
export type EvidenceKind = z.infer<typeof EvidenceKindSchema>;

export const EVIDENCE_KIND_LABELS: Record<EvidenceKind, string> = {
  website: "Site público",
  instagram: "Instagram",
  google_listing: "Perfil no Google",
  customer_message: "Mensagem do contato",
  public_document: "Documento público",
  manual_observation: "Observação manual",
};

export const ANALYSIS_PRIORITIES = ["low", "medium", "high"] as const;
export const AnalysisPrioritySchema = z.enum(ANALYSIS_PRIORITIES);
export type AnalysisPriority = z.infer<typeof AnalysisPrioritySchema>;

export const ANALYSIS_PRIORITY_LABELS: Record<AnalysisPriority, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
};

export const WORKSPACE_ROLES = ["owner"] as const;
export const WorkspaceRoleSchema = z.enum(WORKSPACE_ROLES);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

/**
 * Formata centavos inteiros em Real brasileiro (pt-BR) sem somas em ponto flutuante.
 */
export function formatCurrencyBrlFromCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  const safeCents = Math.trunc(cents);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(safeCents / 100);
}

/**
 * Converte entrada textual em reais (ex.: "1.500,50" ou "1500.50") para centavos inteiros.
 * Retorna null se inválida ou negativa.
 */
export function parseBrlInputToCents(raw: string): number | null {
  const cleaned = raw.replace(/[R$\s]/g, "").trim();
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(",")) {
    normalized = cleaned.replace(",", ".");
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [wholePart, fracPart = ""] = normalized.split(".");
  const paddedFrac = fracPart.padEnd(2, "0");
  const cents = Number(wholePart) * 100 + Number(paddedFrac);
  if (!Number.isSafeInteger(cents) || cents < 0) return null;
  return cents;
}

export function formatDateTimePtBr(isoUtc: string | null | undefined): string {
  if (!isoUtc) return "—";
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDatePtBr(isoUtc: string | null | undefined): string {
  if (!isoUtc) return "—";
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function normalizeDomain(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProtocol);
    const hostname = url.hostname.replace(/^www\./, "").trim();
    return hostname || null;
  } catch {
    const fallback = trimmed
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      ?.split("?")[0]
      ?.trim();
    return fallback || null;
  }
}

export function normalizeEmail(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim().toLowerCase();
  return trimmed || null;
}

export function normalizePhone(input?: string | null): string | null {
  if (!input) return null;
  const digits = input.replace(/\D/g, "");
  if (digits.length < 8) return null;
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return digits.slice(2);
  }
  return digits;
}

/**
 * Neutraliza fórmulas em células CSV para evitar CSV/Formula Injection no Excel/Sheets.
 */
export function neutralizeSpreadsheetFormula(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  const trimmedStart = str.replace(/^[\s\u00A0]+/, "");
  if (
    trimmedStart.startsWith("=") ||
    trimmedStart.startsWith("+") ||
    trimmedStart.startsWith("-") ||
    trimmedStart.startsWith("@") ||
    str.startsWith("\t") ||
    str.startsWith("\r")
  ) {
    return `'${str}`;
  }
  return str;
}
