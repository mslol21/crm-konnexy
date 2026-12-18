import { z } from "zod";
import {
  ActivityKindSchema,
  CentsSchema,
  DealStageSchema,
  EvidenceKindSchema,
  IsoUtcDateTimeSchema,
  PaginationQuerySchema,
  PositiveCentsSchema,
  TaskStatusSchema,
  UuidSchema,
  VersionSchema,
  createItemResponseSchema,
  createListResponseSchema,
} from "./common";
import {
  ActivitySchema,
  AnalysisSchema,
  CompanySchema,
  DealSchema,
  EvidenceSchema,
  ProspectingProfileSchema,
  TaskSchema,
  WorkspaceSchema,
} from "./entities";
import { CreateAnalysisInputSchema } from "./ai";

// ---------------------------------------------------------------------------
// Sessão e Estado de Configuração
// ---------------------------------------------------------------------------

export const SessionUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  name: z.string().nullable(),
});
export type SessionUser = z.infer<typeof SessionUserSchema>;

export const SystemStatusSchema = z.object({
  demoMode: z.boolean(),
  authConfigured: z.boolean(),
  dbConfigured: z.boolean(),
  aiConfigured: z.boolean(),
  blockers: z.array(z.string()),
});
export type SystemStatus = z.infer<typeof SystemStatusSchema>;

export const SessionStatusDtoSchema = SystemStatusSchema.extend({
  authenticated: z.boolean(),
  user: SessionUserSchema.nullable(),
  workspace: WorkspaceSchema.nullable(),
});
export type SessionStatusDto = z.infer<typeof SessionStatusDtoSchema>;

export const DemoSessionActionSchema = z.object({
  action: z.enum(["login", "logout"]),
});
export type DemoSessionAction = z.infer<typeof DemoSessionActionSchema>;

// ---------------------------------------------------------------------------
// Perfis de Prospecção
// ---------------------------------------------------------------------------

export const CreateProspectingProfileSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do perfil").max(120),
  offer: z.string().trim().min(2, "Informe a oferta principal").max(500),
  segments: z.array(z.string().trim().min(1).max(80)).min(1, "Informe ao menos um segmento").max(30),
  regions: z.array(z.string().trim().min(1).max(80)).min(1, "Informe ao menos uma região").max(30),
  needSignals: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  exclusionCriteria: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
});
export type CreateProspectingProfileInput = z.infer<typeof CreateProspectingProfileSchema>;

export const UpdateProspectingProfileSchema = CreateProspectingProfileSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "Informe ao menos um campo para atualização"
);
export type UpdateProspectingProfileInput = z.infer<typeof UpdateProspectingProfileSchema>;

export const ProspectingProfileItemResponseSchema = createItemResponseSchema(ProspectingProfileSchema);
export const ProspectingProfileListResponseSchema = createListResponseSchema(ProspectingProfileSchema);

// ---------------------------------------------------------------------------
// Empresas
// ---------------------------------------------------------------------------

export const DuplicateMatchReasonSchema = z.enum(["domain", "email", "phone"]);
export type DuplicateMatchReason = z.infer<typeof DuplicateMatchReasonSchema>;

export const DuplicateCandidateSchema = z.object({
  companyId: UuidSchema,
  companyName: z.string(),
  reasons: z.array(DuplicateMatchReasonSchema).min(1),
});
export type DuplicateCandidate = z.infer<typeof DuplicateCandidateSchema>;

export const CompanyListQuerySchema = PaginationQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
  segment: z.string().trim().max(100).optional(),
  city: z.string().trim().max(100).optional(),
  doNotContact: z.enum(["true", "false"]).optional(),
  archived: z.enum(["active", "archived", "all"]).default("active"),
});
export type CompanyListQuery = z.infer<typeof CompanyListQuerySchema>;

export const CreateCompanySchema = z.object({
  name: z.string().trim().min(2, "Nome da empresa obrigatório").max(160),
  segment: z.string().trim().min(2, "Segmento obrigatório").max(100),
  city: z.string().trim().min(2, "Cidade obrigatória").max(100),
  district: z.string().trim().max(100).nullable().optional(),
  website: z.string().trim().max(300).nullable().optional(),
  instagram: z.string().trim().max(120).nullable().optional(),
  businessEmail: z.string().trim().email("E-mail comercial inválido").max(160).nullable().optional(),
  businessPhone: z.string().trim().max(40).nullable().optional(),
  sourceUrl: z.string().trim().max(500).nullable().optional(),
  sourceObservedAt: IsoUtcDateTimeSchema.nullable().optional(),
  notes: z.string().trim().max(4000).default(""),
  allowDuplicateCreation: z.boolean().default(false),
});
export type CreateCompanyInput = z.infer<typeof CreateCompanySchema>;

export const UpdateCompanySchema = z
  .object({
    version: VersionSchema,
    name: z.string().trim().min(2).max(160).optional(),
    segment: z.string().trim().min(2).max(100).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    district: z.string().trim().max(100).nullable().optional(),
    website: z.string().trim().max(300).nullable().optional(),
    instagram: z.string().trim().max(120).nullable().optional(),
    businessEmail: z.string().trim().email("E-mail comercial inválido").max(160).nullable().optional(),
    businessPhone: z.string().trim().max(40).nullable().optional(),
    sourceUrl: z.string().trim().max(500).nullable().optional(),
    sourceObservedAt: IsoUtcDateTimeSchema.nullable().optional(),
    notes: z.string().trim().max(4000).optional(),
    doNotContact: z.boolean().optional(),
    doNotContactReason: z.string().trim().min(3).max(500).optional(),
    archived: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.doNotContact === true && !data.doNotContactReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["doNotContactReason"],
        message: "Informe o motivo ao marcar a empresa como Não contatar.",
      });
    }
  });
export type UpdateCompanyInput = z.infer<typeof UpdateCompanySchema>;

export const CreateCompanyResultSchema = z.object({
  company: CompanySchema,
  duplicateCandidates: z.array(DuplicateCandidateSchema),
});
export type CreateCompanyResult = z.infer<typeof CreateCompanyResultSchema>;

export const CompanyItemResponseSchema = createItemResponseSchema(CompanySchema);
export const CompanyCreateResponseSchema = createItemResponseSchema(CreateCompanyResultSchema);
export const CompanyListResponseSchema = createListResponseSchema(CompanySchema);

// ---------------------------------------------------------------------------
// Negociações (Deals)
// ---------------------------------------------------------------------------

export const DealListQuerySchema = PaginationQuerySchema.extend({
  companyId: UuidSchema.optional(),
  prospectingProfileId: UuidSchema.optional(),
  stage: DealStageSchema.optional(),
});
export type DealListQuery = z.infer<typeof DealListQuerySchema>;

export const CreateDealSchema = z.object({
  companyId: UuidSchema,
  prospectingProfileId: UuidSchema.nullable().optional(),
  service: z.string().trim().min(2, "Informe o serviço ofertado").max(160),
  estimatedValueCents: CentsSchema.nullable().optional(),
  stage: z.enum(["researched", "contacted", "replied"]).default("researched"),
});
export type CreateDealInput = z.infer<typeof CreateDealSchema>;

export const UpdateDealSchema = z
  .object({
    version: VersionSchema,
    prospectingProfileId: UuidSchema.nullable().optional(),
    service: z.string().trim().min(2).max(160).optional(),
    estimatedValueCents: CentsSchema.nullable().optional(),
    stage: DealStageSchema.optional(),
    confirmedNeedNote: z.string().trim().max(1500).optional(),
    lostReason: z.string().trim().max(500).nullable().optional(),
    agreedValueCents: PositiveCentsSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.stage === "qualified") {
      if (!data.confirmedNeedNote || data.confirmedNeedNote.trim().length < 5) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["confirmedNeedNote"],
          message: "Para marcar como Qualificado, registre a necessidade confirmada (mín. 5 caracteres).",
        });
      }
    }
    if (data.stage === "lost") {
      if (!data.lostReason || data.lostReason.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["lostReason"],
          message: "Para marcar como Perdido, informe o motivo da perda.",
        });
      }
    }
    if (data.stage === "won") {
      const hasValue =
        (typeof data.agreedValueCents === "number" && data.agreedValueCents > 0) ||
        (typeof data.estimatedValueCents === "number" && data.estimatedValueCents > 0);
      if (!hasValue) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["agreedValueCents"],
          message: "Para marcar como Ganho, informe o valor acordado em reais (> 0).",
        });
      }
    }
  });
export type UpdateDealInput = z.infer<typeof UpdateDealSchema>;

export const DealItemResponseSchema = createItemResponseSchema(DealSchema);
export const DealListResponseSchema = createListResponseSchema(DealSchema);

// ---------------------------------------------------------------------------
// Histórico de Interações (Activities)
// ---------------------------------------------------------------------------

export const ActivityListQuerySchema = PaginationQuerySchema.extend({
  companyId: UuidSchema.optional(),
  dealId: UuidSchema.optional(),
  kind: ActivityKindSchema.optional(),
});
export type ActivityListQuery = z.infer<typeof ActivityListQuerySchema>;

export const CreateActivitySchema = z.object({
  companyId: UuidSchema,
  dealId: UuidSchema.nullable().optional(),
  kind: ActivityKindSchema,
  occurredAt: IsoUtcDateTimeSchema.optional(),
  note: z.string().trim().min(2, "Descreva a interação").max(3000),
});
export type CreateActivityInput = z.infer<typeof CreateActivitySchema>;

export const ActivityItemResponseSchema = createItemResponseSchema(ActivitySchema);
export const ActivityListResponseSchema = createListResponseSchema(ActivitySchema);

// ---------------------------------------------------------------------------
// Tarefas
// ---------------------------------------------------------------------------

export const TaskListQuerySchema = PaginationQuerySchema.extend({
  companyId: UuidSchema.optional(),
  dealId: UuidSchema.optional(),
  status: TaskStatusSchema.optional(),
  overdueOnly: z.enum(["true", "false"]).optional(),
});
export type TaskListQuery = z.infer<typeof TaskListQuerySchema>;

export const CreateTaskSchema = z.object({
  companyId: UuidSchema.nullable().optional(),
  dealId: UuidSchema.nullable().optional(),
  title: z.string().trim().min(2, "Informe o título da tarefa").max(200),
  dueAt: IsoUtcDateTimeSchema,
});
export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;

export const UpdateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  dueAt: IsoUtcDateTimeSchema.optional(),
  status: TaskStatusSchema.optional(),
});
export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;

export const TaskItemResponseSchema = createItemResponseSchema(TaskSchema);
export const TaskListResponseSchema = createListResponseSchema(TaskSchema);

// ---------------------------------------------------------------------------
// Evidências e Análises por IA
// ---------------------------------------------------------------------------

export const CreateEvidenceSchema = z.object({
  sourceUrl: z.string().trim().min(1, "Informe a origem da evidência").max(500),
  observedAt: IsoUtcDateTimeSchema.optional(),
  excerpt: z.string().trim().min(3, "Informe o trecho observado").max(4000),
  kind: EvidenceKindSchema,
});
export type CreateEvidenceInput = z.infer<typeof CreateEvidenceSchema>;

export const EvidenceItemResponseSchema = createItemResponseSchema(EvidenceSchema);
export const EvidenceListResponseSchema = createListResponseSchema(EvidenceSchema);

export { CreateAnalysisInputSchema };
export const AnalysisItemResponseSchema = createItemResponseSchema(AnalysisSchema);
export const AnalysisListResponseSchema = createListResponseSchema(AnalysisSchema);

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export const DashboardQuerySchema = z.object({
  periodDays: z.coerce.number().int().min(7).max(365).default(30),
});
export type DashboardQuery = z.infer<typeof DashboardQuerySchema>;

export const DashboardRateMetricSchema = z.object({
  label: z.string(),
  definition: z.string(),
  numerator: z.number().int().nonnegative(),
  denominator: z.number().int().nonnegative(),
  percentage: z.number().nullable(),
  periodStart: IsoUtcDateTimeSchema,
  periodEnd: IsoUtcDateTimeSchema,
});
export type DashboardRateMetric = z.infer<typeof DashboardRateMetricSchema>;

export const DashboardStageBucketSchema = z.object({
  stage: DealStageSchema,
  count: z.number().int().nonnegative(),
  totalEstimatedValueCents: CentsSchema,
});

export const DashboardDtoSchema = z.object({
  periodDays: z.number().int(),
  periodStart: IsoUtcDateTimeSchema,
  periodEnd: IsoUtcDateTimeSchema,
  isEmpty: z.boolean(),
  totalCompaniesActive: z.number().int().nonnegative(),
  dealsByStage: z.array(DashboardStageBucketSchema),
  overdueTasksCount: z.number().int().nonnegative(),
  pendingTasksCount: z.number().int().nonnegative(),
  proposalsCount: z.number().int().nonnegative(),
  proposalsValueCents: CentsSchema,
  wonDealsCount: z.number().int().nonnegative(),
  wonValueCents: CentsSchema,
  valueDisclaimer: z.string(),
  rates: z.object({
    contactToReply: DashboardRateMetricSchema,
    replyToQualified: DashboardRateMetricSchema,
    proposalToWon: DashboardRateMetricSchema,
  }),
});
export type DashboardDto = z.infer<typeof DashboardDtoSchema>;
export const DashboardResponseSchema = createItemResponseSchema(DashboardDtoSchema);

// ---------------------------------------------------------------------------
// Importação e Exportação CSV
// ---------------------------------------------------------------------------

export const MAX_CSV_BYTES = 1_048_576; // 1 MB
export const MAX_CSV_ROWS = 1_000;

export const CsvColumnFieldSchema = z.enum([
  "name",
  "segment",
  "city",
  "district",
  "website",
  "instagram",
  "businessEmail",
  "businessPhone",
  "sourceUrl",
  "notes",
]);
export type CsvColumnField = z.infer<typeof CsvColumnFieldSchema>;

export const CsvColumnMappingSchema = z.record(CsvColumnFieldSchema, z.string().min(1).optional());
export type CsvColumnMapping = z.infer<typeof CsvColumnMappingSchema>;

export const ImportPreviewRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  csvText: z
    .string()
    .min(1, "Arquivo CSV vazio")
    .refine(
      (val) => new TextEncoder().encode(val).length <= MAX_CSV_BYTES,
      "Arquivo CSV excede o limite de 1 MB."
    ),
  mapping: CsvColumnMappingSchema.optional(),
});
export type ImportPreviewRequest = z.infer<typeof ImportPreviewRequestSchema>;

export const ImportConflictCandidateSchema = z.object({
  existingCompanyId: UuidSchema,
  existingCompanyName: z.string(),
  reasons: z.array(DuplicateMatchReasonSchema).min(1),
});

export const ImportPreviewRowSchema = z.object({
  rowNumber: z.number().int().min(1),
  raw: z.record(z.string(), z.string()),
  normalized: CreateCompanySchema.omit({ allowDuplicateCreation: true }).nullable(),
  errors: z.array(z.string()),
  conflictCandidate: ImportConflictCandidateSchema.nullable(),
});
export type ImportPreviewRow = z.infer<typeof ImportPreviewRowSchema>;

export const ImportPreviewDtoSchema = z.object({
  previewId: UuidSchema,
  contentHash: z.string().min(32).max(128),
  fileName: z.string(),
  headers: z.array(z.string()),
  appliedMapping: CsvColumnMappingSchema,
  summary: z.object({
    totalRows: z.number().int().nonnegative(),
    validRows: z.number().int().nonnegative(),
    invalidRows: z.number().int().nonnegative(),
    conflictRows: z.number().int().nonnegative(),
  }),
  rows: z.array(ImportPreviewRowSchema),
});
export type ImportPreviewDto = z.infer<typeof ImportPreviewDtoSchema>;
export const ImportPreviewResponseSchema = createItemResponseSchema(ImportPreviewDtoSchema);

export const ImportConflictDecisionSchema = z.enum([
  "skip",
  "create_anyway",
  "merge_empty_fields",
]);
export type ImportConflictDecision = z.infer<typeof ImportConflictDecisionSchema>;

export const ImportConfirmRequestSchema = z.object({
  previewId: UuidSchema,
  contentHash: z.string().min(32).max(128),
  idempotencyKey: z.string().min(8).max(128),
  conflictDecisions: z.record(z.string(), ImportConflictDecisionSchema).default({}),
});
export type ImportConfirmRequest = z.infer<typeof ImportConfirmRequestSchema>;

export const ImportConfirmDtoSchema = z.object({
  batchId: UuidSchema,
  createdCount: z.number().int().nonnegative(),
  updatedCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
});
export type ImportConfirmDto = z.infer<typeof ImportConfirmDtoSchema>;
export const ImportConfirmResponseSchema = createItemResponseSchema(ImportConfirmDtoSchema);
