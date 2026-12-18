import type {
  Activity,
  ActivityListQuery,
  Analysis,
  AnalysisOutput,
  Company,
  CompanyListQuery,
  CreateActivityInput,
  CreateCompanyInput,
  CreateCompanyResult,
  CreateDealInput,
  CreateEvidenceInput,
  CreateProspectingProfileInput,
  CreateTaskInput,
  DashboardDto,
  Deal,
  DealListQuery,
  DuplicateCandidate,
  Evidence,
  ImportConfirmDto,
  ImportConflictDecision,
  ImportPreviewDto,
  ProspectingProfile,
  Task,
  TaskListQuery,
  UpdateCompanyInput,
  UpdateDealInput,
  UpdateProspectingProfileInput,
  UpdateTaskInput,
} from "@/contracts";

export interface StoredImportPreview {
  id: string;
  workspaceId: string;
  contentHash: string;
  payload: ImportPreviewDto;
  expiresAt: string;
}

export interface StoredImportBatch {
  id: string;
  workspaceId: string;
  contentHash: string;
  idempotencyKey: string;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
}

export interface SaveAnalysisParams {
  workspaceId: string;
  companyId: string;
  prospectingProfileId: string;
  evidenceIds: string[];
  inputVersion: number;
  output: AnalysisOutput;
  provider: string;
  model: string;
  idempotencyKey: string;
  tokensUsed: number;
}

export interface ExecuteImportParams {
  workspaceId: string;
  contentHash: string;
  idempotencyKey: string;
  preview: ImportPreviewDto;
  conflictDecisions: Record<string, ImportConflictDecision>;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
}

export interface CrmRepository {
  // Prospecting Profiles
  listProfiles(
    workspaceId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<ProspectingProfile>>;
  getProfileById(workspaceId: string, id: string): Promise<ProspectingProfile | null>;
  createProfile(
    workspaceId: string,
    input: CreateProspectingProfileInput
  ): Promise<ProspectingProfile>;
  updateProfile(
    workspaceId: string,
    id: string,
    input: UpdateProspectingProfileInput
  ): Promise<ProspectingProfile | null>;

  // Companies
  listCompanies(workspaceId: string, query: CompanyListQuery): Promise<PaginatedResult<Company>>;
  getCompanyById(workspaceId: string, id: string): Promise<Company | null>;
  findDuplicateCandidates(
    workspaceId: string,
    input: {
      website?: string | null;
      businessEmail?: string | null;
      businessPhone?: string | null;
    },
    excludeCompanyId?: string
  ): Promise<DuplicateCandidate[]>;
  createCompany(workspaceId: string, input: CreateCompanyInput): Promise<CreateCompanyResult>;
  updateCompany(workspaceId: string, id: string, input: UpdateCompanyInput): Promise<Company>;
  listAllCompaniesForExport(workspaceId: string, includeArchived: boolean): Promise<Company[]>;

  // Deals
  listDeals(workspaceId: string, query: DealListQuery): Promise<PaginatedResult<Deal>>;
  getDealById(workspaceId: string, id: string): Promise<Deal | null>;
  createDeal(workspaceId: string, input: CreateDealInput): Promise<Deal>;
  updateDeal(workspaceId: string, id: string, input: UpdateDealInput): Promise<Deal>;

  // Activities
  listActivities(
    workspaceId: string,
    query: ActivityListQuery
  ): Promise<PaginatedResult<Activity>>;
  createActivity(workspaceId: string, input: CreateActivityInput): Promise<Activity>;

  // Tasks
  listTasks(workspaceId: string, query: TaskListQuery): Promise<PaginatedResult<Task>>;
  createTask(workspaceId: string, input: CreateTaskInput): Promise<Task>;
  updateTask(workspaceId: string, id: string, input: UpdateTaskInput): Promise<Task>;

  // Evidence
  listEvidence(
    workspaceId: string,
    companyId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<Evidence>>;
  createEvidence(
    workspaceId: string,
    companyId: string,
    input: CreateEvidenceInput
  ): Promise<Evidence>;
  getEvidencesByIds(
    workspaceId: string,
    companyId: string,
    evidenceIds: string[]
  ): Promise<Evidence[]>;

  // Analyses & AI Quotas
  listAnalyses(
    workspaceId: string,
    companyId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<Analysis>>;
  findAnalysisByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): Promise<Analysis | null>;
  getDailyAiUsage(
    workspaceId: string,
    sinceUtc: Date
  ): Promise<{ callsCount: number; tokensUsed: number }>;
  saveAnalysisWithLog(params: SaveAnalysisParams): Promise<Analysis>;

  // Dashboard
  getDashboard(workspaceId: string, periodDays: number): Promise<DashboardDto>;

  // CSV Import
  createImportPreviewSession(
    workspaceId: string,
    contentHash: string,
    payload: ImportPreviewDto,
    expiresAt: Date
  ): Promise<{ id: string }>;
  getImportPreviewSession(
    workspaceId: string,
    previewId: string
  ): Promise<StoredImportPreview | null>;
  findImportBatchByHash(
    workspaceId: string,
    contentHash: string
  ): Promise<StoredImportBatch | null>;
  findImportBatchByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): Promise<StoredImportBatch | null>;
  executeImportBatch(params: ExecuteImportParams): Promise<ImportConfirmDto>;
}
