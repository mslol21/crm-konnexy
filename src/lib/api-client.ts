import type {
  Activity,
  ActivityListQuery,
  Analysis,
  ApiErrorCode,
  ApiErrorResponse,
  Company,
  CompanyListQuery,
  CreateActivityInput,
  CreateAnalysisInput,
  CreateCompanyInput,
  CreateCompanyResult,
  CreateDealInput,
  CreateEvidenceInput,
  CreateProspectingProfileInput,
  CreateTaskInput,
  DashboardDto,
  Deal,
  DealListQuery,
  DemoSessionAction,
  Evidence,
  ImportConfirmDto,
  ImportConfirmRequest,
  ImportPreviewDto,
  ImportPreviewRequest,
  PaginationMeta,
  ProspectingProfile,
  SessionStatusDto,
  Task,
  TaskListQuery,
  UpdateCompanyInput,
  UpdateDealInput,
  UpdateProspectingProfileInput,
  UpdateTaskInput,
} from "@/contracts";

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function buildQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("X-Requested-With", "KonnexyCRM");

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: "same-origin",
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errPayload = parsed as Partial<ApiErrorResponse> | null;
    if (errPayload?.error?.code && errPayload.error.message) {
      throw new ApiClientError(
        response.status,
        errPayload.error.code,
        errPayload.error.message,
        errPayload.error.fieldErrors
      );
    }
    throw new ApiClientError(
      response.status,
      response.status === 401
        ? "UNAUTHORIZED"
        : response.status === 403
          ? "FORBIDDEN"
          : response.status === 404
            ? "NOT_FOUND"
            : response.status === 409
              ? "CONFLICT"
              : "INTERNAL_ERROR",
      `Erro HTTP ${response.status} ao acessar ${path}`
    );
  }

  return parsed as T;
}

export const apiClient = {
  getSession(): Promise<{ data: SessionStatusDto }> {
    return requestJson("/api/session", { method: "GET", cache: "no-store" });
  },

  demoSession(action: DemoSessionAction): Promise<{ data: SessionStatusDto }> {
    return requestJson("/api/demo/session", {
      method: "POST",
      body: JSON.stringify(action),
    });
  },

  async signOutNeonAuth(): Promise<void> {
    await fetch("/api/auth/sign-out", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "KonnexyCRM",
      },
      credentials: "same-origin",
      body: "{}",
    });
  },

  // Perfis de prospecção
  listProfiles(): Promise<{ data: ProspectingProfile[]; pagination: PaginationMeta }> {
    return requestJson("/api/prospecting-profiles", { method: "GET", cache: "no-store" });
  },

  getProfile(id: string): Promise<{ data: ProspectingProfile }> {
    return requestJson(`/api/prospecting-profiles/${encodeURIComponent(id)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  createProfile(input: CreateProspectingProfileInput): Promise<{ data: ProspectingProfile }> {
    return requestJson("/api/prospecting-profiles", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateProfile(
    id: string,
    input: UpdateProspectingProfileInput
  ): Promise<{ data: ProspectingProfile }> {
    return requestJson(`/api/prospecting-profiles/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  // Empresas
  listCompanies(
    query: Partial<CompanyListQuery> = {}
  ): Promise<{ data: Company[]; pagination: PaginationMeta }> {
    const qs = buildQueryString(query);
    return requestJson(`/api/companies${qs}`, { method: "GET", cache: "no-store" });
  },

  getCompany(id: string): Promise<{ data: Company }> {
    return requestJson(`/api/companies/${encodeURIComponent(id)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  createCompany(input: CreateCompanyInput): Promise<{ data: CreateCompanyResult }> {
    return requestJson("/api/companies", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateCompany(id: string, input: UpdateCompanyInput): Promise<{ data: Company }> {
    return requestJson(`/api/companies/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  // Negociações
  listDeals(
    query: Partial<DealListQuery> = {}
  ): Promise<{ data: Deal[]; pagination: PaginationMeta }> {
    const qs = buildQueryString(query);
    return requestJson(`/api/deals${qs}`, { method: "GET", cache: "no-store" });
  },

  getDeal(id: string): Promise<{ data: Deal }> {
    return requestJson(`/api/deals/${encodeURIComponent(id)}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  createDeal(input: CreateDealInput): Promise<{ data: Deal }> {
    return requestJson("/api/deals", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateDeal(id: string, input: UpdateDealInput): Promise<{ data: Deal }> {
    return requestJson(`/api/deals/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  // Interações
  listActivities(
    query: Partial<ActivityListQuery> = {}
  ): Promise<{ data: Activity[]; pagination: PaginationMeta }> {
    const qs = buildQueryString(query);
    return requestJson(`/api/activities${qs}`, { method: "GET", cache: "no-store" });
  },

  createActivity(input: CreateActivityInput): Promise<{ data: Activity }> {
    return requestJson("/api/activities", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  // Tarefas
  listTasks(
    query: Partial<TaskListQuery> = {}
  ): Promise<{ data: Task[]; pagination: PaginationMeta }> {
    const qs = buildQueryString(query);
    return requestJson(`/api/tasks${qs}`, { method: "GET", cache: "no-store" });
  },

  createTask(input: CreateTaskInput): Promise<{ data: Task }> {
    return requestJson("/api/tasks", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateTask(id: string, input: UpdateTaskInput): Promise<{ data: Task }> {
    return requestJson(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  // Evidências e Análises de IA
  listEvidence(companyId: string): Promise<{ data: Evidence[]; pagination: PaginationMeta }> {
    return requestJson(`/api/companies/${encodeURIComponent(companyId)}/evidence`, {
      method: "GET",
      cache: "no-store",
    });
  },

  createEvidence(companyId: string, input: CreateEvidenceInput): Promise<{ data: Evidence }> {
    return requestJson(`/api/companies/${encodeURIComponent(companyId)}/evidence`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  listAnalyses(companyId: string): Promise<{ data: Analysis[]; pagination: PaginationMeta }> {
    return requestJson(`/api/companies/${encodeURIComponent(companyId)}/analyses`, {
      method: "GET",
      cache: "no-store",
    });
  },

  createAnalysis(companyId: string, input: CreateAnalysisInput): Promise<{ data: Analysis }> {
    return requestJson(`/api/companies/${encodeURIComponent(companyId)}/analyses`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  // Dashboard
  getDashboard(periodDays = 30): Promise<{ data: DashboardDto }> {
    return requestJson(`/api/dashboard?periodDays=${encodeURIComponent(String(periodDays))}`, {
      method: "GET",
      cache: "no-store",
    });
  },

  // Importação e Exportação CSV
  previewImport(input: ImportPreviewRequest): Promise<{ data: ImportPreviewDto }> {
    return requestJson("/api/import/preview", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  confirmImport(input: ImportConfirmRequest): Promise<{ data: ImportConfirmDto }> {
    return requestJson("/api/import/confirm", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async exportCompaniesCsv(includeArchived = false): Promise<string> {
    const qs = includeArchived ? "?includeArchived=true" : "";
    const response = await fetch(`/api/export/companies.csv${qs}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!response.ok) {
      throw new ApiClientError(
        response.status,
        response.status === 401 ? "UNAUTHORIZED" : "INTERNAL_ERROR",
        "Não foi possível exportar o CSV de empresas."
      );
    }
    return response.text();
  },
};
