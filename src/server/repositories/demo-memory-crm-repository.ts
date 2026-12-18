import crypto from "node:crypto";
import {
  DEMO_ACTIVITIES,
  DEMO_ANALYSES,
  DEMO_COMPANIES,
  DEMO_DEALS,
  DEMO_EVIDENCES,
  DEMO_PROFILES,
  DEMO_TASKS,
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  type Activity,
  type ActivityListQuery,
  type Analysis,
  type Company,
  type CompanyListQuery,
  type CreateActivityInput,
  type CreateCompanyInput,
  type CreateCompanyResult,
  type CreateDealInput,
  type CreateEvidenceInput,
  type CreateProspectingProfileInput,
  type CreateTaskInput,
  type DashboardDto,
  type Deal,
  type DealListQuery,
  type DuplicateCandidate,
  type DuplicateMatchReason,
  type Evidence,
  type ImportConfirmDto,
  type ProspectingProfile,
  type Task,
  type TaskListQuery,
  type UpdateCompanyInput,
  type UpdateDealInput,
  type UpdateProspectingProfileInput,
  type UpdateTaskInput,
} from "@/contracts";
import { AppError } from "@/server/http/errors";
import { computeDashboardDto } from "@/server/services/dashboard-calculator";
import type {
  CrmRepository,
  ExecuteImportParams,
  PaginatedResult,
  SaveAnalysisParams,
  StoredImportBatch,
  StoredImportPreview,
} from "./crm-repository";

interface DemoAiLog {
  workspaceId: string;
  idempotencyKey: string;
  analysisId: string;
  tokensUsed: number;
  createdAt: Date;
}

export class DemoMemoryCrmRepository implements CrmRepository {
  private profiles: ProspectingProfile[];
  private companies: Company[];
  private deals: Deal[];
  private activities: Activity[];
  private tasks: Task[];
  private evidences: Evidence[];
  private analyses: Analysis[];
  private importPreviews: Map<string, StoredImportPreview> = new Map();
  private importBatches: StoredImportBatch[] = [];
  private aiLogs: DemoAiLog[] = [];

  constructor() {
    this.profiles = structuredClone(DEMO_PROFILES);
    this.companies = structuredClone(DEMO_COMPANIES);
    this.deals = structuredClone(DEMO_DEALS);
    this.activities = structuredClone(DEMO_ACTIVITIES);
    this.tasks = structuredClone(DEMO_TASKS);
    this.evidences = structuredClone(DEMO_EVIDENCES);
    this.analyses = structuredClone(DEMO_ANALYSES);
  }

  private paginate<T>(items: T[], page: number, pageSize: number): PaginatedResult<T> {
    const start = (page - 1) * pageSize;
    return {
      data: items.slice(start, start + pageSize),
      total: items.length,
    };
  }

  async listProfiles(
    workspaceId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<ProspectingProfile>> {
    const filtered = this.profiles
      .filter((p) => p.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return this.paginate(filtered, page, pageSize);
  }

  async getProfileById(workspaceId: string, id: string): Promise<ProspectingProfile | null> {
    return this.profiles.find((p) => p.id === id && p.workspaceId === workspaceId) ?? null;
  }

  async createProfile(
    workspaceId: string,
    input: CreateProspectingProfileInput
  ): Promise<ProspectingProfile> {
    const now = new Date().toISOString();
    const profile: ProspectingProfile = {
      id: crypto.randomUUID(),
      workspaceId,
      name: input.name,
      offer: input.offer,
      segments: [...input.segments],
      regions: [...input.regions],
      needSignals: [...input.needSignals],
      exclusionCriteria: [...input.exclusionCriteria],
      createdAt: now,
      updatedAt: now,
    };
    this.profiles.push(profile);
    return profile;
  }

  async updateProfile(
    workspaceId: string,
    id: string,
    input: UpdateProspectingProfileInput
  ): Promise<ProspectingProfile | null> {
    const idx = this.profiles.findIndex((p) => p.id === id && p.workspaceId === workspaceId);
    if (idx === -1) return null;

    const current = this.profiles[idx];
    const updated: ProspectingProfile = {
      ...current,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.offer !== undefined ? { offer: input.offer } : {}),
      ...(input.segments !== undefined ? { segments: [...input.segments] } : {}),
      ...(input.regions !== undefined ? { regions: [...input.regions] } : {}),
      ...(input.needSignals !== undefined ? { needSignals: [...input.needSignals] } : {}),
      ...(input.exclusionCriteria !== undefined
        ? { exclusionCriteria: [...input.exclusionCriteria] }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    this.profiles[idx] = updated;
    return updated;
  }

  async listCompanies(
    workspaceId: string,
    query: CompanyListQuery
  ): Promise<PaginatedResult<Company>> {
    const q = query.q?.toLowerCase();
    const seg = query.segment?.toLowerCase();
    const city = query.city?.toLowerCase();

    const filtered = this.companies
      .filter((c) => {
        if (c.workspaceId !== workspaceId) return false;
        if (query.archived === "active" && c.archivedAt !== null) return false;
        if (query.archived === "archived" && c.archivedAt === null) return false;
        if (query.doNotContact === "true" && !c.doNotContact) return false;
        if (query.doNotContact === "false" && c.doNotContact) return false;
        if (seg && !c.segment.toLowerCase().includes(seg)) return false;
        if (city && !c.city.toLowerCase().includes(city)) return false;
        if (q) {
          const hay = `${c.name} ${c.segment} ${c.city} ${c.website ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return this.paginate(filtered, query.page, query.pageSize);
  }

  async getCompanyById(workspaceId: string, id: string): Promise<Company | null> {
    return this.companies.find((c) => c.id === id && c.workspaceId === workspaceId) ?? null;
  }

  async findDuplicateCandidates(
    workspaceId: string,
    input: {
      website?: string | null;
      businessEmail?: string | null;
      businessPhone?: string | null;
    },
    excludeCompanyId?: string
  ): Promise<DuplicateCandidate[]> {
    const normDomain = normalizeDomain(input.website);
    const normEmail = normalizeEmail(input.businessEmail);
    const normPhone = normalizePhone(input.businessPhone);

    const results: DuplicateCandidate[] = [];
    for (const c of this.companies) {
      if (c.workspaceId !== workspaceId) continue;
      if (excludeCompanyId && c.id === excludeCompanyId) continue;

      const reasons: DuplicateMatchReason[] = [];
      if (normDomain && normalizeDomain(c.website) === normDomain) reasons.push("domain");
      if (normEmail && normalizeEmail(c.businessEmail) === normEmail) reasons.push("email");
      if (normPhone && normalizePhone(c.businessPhone) === normPhone) reasons.push("phone");

      if (reasons.length > 0) {
        results.push({
          companyId: c.id,
          companyName: c.name,
          reasons,
        });
      }
    }
    return results;
  }

  async createCompany(
    workspaceId: string,
    input: CreateCompanyInput
  ): Promise<CreateCompanyResult> {
    const duplicateCandidates = await this.findDuplicateCandidates(workspaceId, {
      website: input.website,
      businessEmail: input.businessEmail,
      businessPhone: input.businessPhone,
    });

    if (duplicateCandidates.length > 0 && !input.allowDuplicateCreation) {
      throw new AppError(
        409,
        "DUPLICATE_CONFLICT",
        "Empresa com domínio, e-mail ou telefone já cadastrado no workspace."
      );
    }

    const now = new Date().toISOString();
    const company: Company = {
      id: crypto.randomUUID(),
      workspaceId,
      name: input.name,
      segment: input.segment,
      city: input.city,
      district: input.district ?? null,
      website: input.website ?? null,
      instagram: input.instagram ?? null,
      businessEmail: input.businessEmail ?? null,
      businessPhone: input.businessPhone ?? null,
      sourceUrl: input.sourceUrl ?? null,
      sourceObservedAt: input.sourceObservedAt ?? null,
      notes: input.notes,
      doNotContact: false,
      archivedAt: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.companies.push(company);
    return { company, duplicateCandidates };
  }

  async updateCompany(
    workspaceId: string,
    id: string,
    input: UpdateCompanyInput
  ): Promise<Company> {
    const idx = this.companies.findIndex((c) => c.id === id && c.workspaceId === workspaceId);
    if (idx === -1) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    const existing = this.companies[idx];
    if (existing.version !== input.version) {
      throw new AppError(
        409,
        "CONFLICT",
        "Empresa foi modificada por outra operação. Recarregue os dados antes de salvar."
      );
    }

    const now = new Date().toISOString();
    const updated: Company = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.segment !== undefined ? { segment: input.segment } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.district !== undefined ? { district: input.district } : {}),
      ...(input.website !== undefined ? { website: input.website } : {}),
      ...(input.instagram !== undefined ? { instagram: input.instagram } : {}),
      ...(input.businessEmail !== undefined ? { businessEmail: input.businessEmail } : {}),
      ...(input.businessPhone !== undefined ? { businessPhone: input.businessPhone } : {}),
      ...(input.sourceUrl !== undefined ? { sourceUrl: input.sourceUrl } : {}),
      ...(input.sourceObservedAt !== undefined ? { sourceObservedAt: input.sourceObservedAt } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.doNotContact !== undefined ? { doNotContact: input.doNotContact } : {}),
      ...(input.archived !== undefined ? { archivedAt: input.archived ? now : null } : {}),
      version: existing.version + 1,
      updatedAt: now,
    };

    this.companies[idx] = updated;

    if (input.doNotContact === true && !existing.doNotContact && input.doNotContactReason) {
      this.activities.push({
        id: crypto.randomUUID(),
        workspaceId,
        companyId: id,
        dealId: null,
        kind: "opt_out_requested",
        occurredAt: now,
        note: input.doNotContactReason,
        companyName: updated.name,
        dealService: null,
      });
    }

    return updated;
  }

  async listAllCompaniesForExport(
    workspaceId: string,
    includeArchived: boolean
  ): Promise<Company[]> {
    return this.companies
      .filter((c) => c.workspaceId === workspaceId && (includeArchived || c.archivedAt === null))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private enrichDeal(deal: Deal): Deal {
    const company = this.companies.find(
      (c) => c.id === deal.companyId && c.workspaceId === deal.workspaceId
    );
    const profile = deal.prospectingProfileId
      ? this.profiles.find(
          (p) => p.id === deal.prospectingProfileId && p.workspaceId === deal.workspaceId
        )
      : null;
    return {
      ...deal,
      companyName: company?.name,
      prospectingProfileName: profile?.name ?? null,
    };
  }

  async listDeals(workspaceId: string, query: DealListQuery): Promise<PaginatedResult<Deal>> {
    const filtered = this.deals
      .filter((d) => {
        if (d.workspaceId !== workspaceId) return false;
        if (query.companyId && d.companyId !== query.companyId) return false;
        if (query.prospectingProfileId && d.prospectingProfileId !== query.prospectingProfileId) {
          return false;
        }
        if (query.stage && d.stage !== query.stage) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((d) => this.enrichDeal(d));

    return this.paginate(filtered, query.page, query.pageSize);
  }

  async getDealById(workspaceId: string, id: string): Promise<Deal | null> {
    const deal = this.deals.find((d) => d.id === id && d.workspaceId === workspaceId);
    return deal ? this.enrichDeal(deal) : null;
  }

  async createDeal(workspaceId: string, input: CreateDealInput): Promise<Deal> {
    const company = await this.getCompanyById(workspaceId, input.companyId);
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    if (input.prospectingProfileId) {
      const profile = await this.getProfileById(workspaceId, input.prospectingProfileId);
      if (!profile) {
        throw new AppError(
          404,
          "NOT_FOUND",
          "Perfil de prospecção não encontrado neste workspace."
        );
      }
    }

    const now = new Date().toISOString();
    const deal: Deal = {
      id: crypto.randomUUID(),
      workspaceId,
      companyId: input.companyId,
      prospectingProfileId: input.prospectingProfileId ?? null,
      service: input.service,
      estimatedValueCents: input.estimatedValueCents ?? null,
      stage: input.stage,
      lostReason: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.deals.push(deal);
    return this.enrichDeal(deal);
  }

  async updateDeal(workspaceId: string, id: string, input: UpdateDealInput): Promise<Deal> {
    const idx = this.deals.findIndex((d) => d.id === id && d.workspaceId === workspaceId);
    if (idx === -1) {
      throw new AppError(404, "NOT_FOUND", "Negociação não encontrada neste workspace.");
    }

    const existing = this.deals[idx];
    if (existing.version !== input.version) {
      throw new AppError(
        409,
        "CONFLICT",
        "Negociação foi modificada por outra operação. Recarregue antes de salvar."
      );
    }

    if (input.prospectingProfileId) {
      const profile = await this.getProfileById(workspaceId, input.prospectingProfileId);
      if (!profile) {
        throw new AppError(
          404,
          "NOT_FOUND",
          "Perfil de prospecção não encontrado neste workspace."
        );
      }
    }

    const now = new Date().toISOString();
    const nextEstimated =
      input.stage === "won"
        ? (input.agreedValueCents ?? input.estimatedValueCents ?? existing.estimatedValueCents)
        : input.estimatedValueCents !== undefined
          ? input.estimatedValueCents
          : existing.estimatedValueCents;

    const updated: Deal = {
      ...existing,
      ...(input.prospectingProfileId !== undefined
        ? { prospectingProfileId: input.prospectingProfileId }
        : {}),
      ...(input.service !== undefined ? { service: input.service } : {}),
      estimatedValueCents: nextEstimated,
      ...(input.stage !== undefined ? { stage: input.stage } : {}),
      ...(input.lostReason !== undefined ? { lostReason: input.lostReason } : {}),
      version: existing.version + 1,
      updatedAt: now,
    };

    this.deals[idx] = updated;

    const company = await this.getCompanyById(workspaceId, existing.companyId);
    if (input.stage === "qualified" && input.confirmedNeedNote) {
      this.activities.push({
        id: crypto.randomUUID(),
        workspaceId,
        companyId: existing.companyId,
        dealId: existing.id,
        kind: "qualification_confirmed",
        occurredAt: now,
        note: input.confirmedNeedNote,
        companyName: company?.name,
        dealService: updated.service,
      });
    } else if (input.stage === "lost" && input.lostReason) {
      this.activities.push({
        id: crypto.randomUUID(),
        workspaceId,
        companyId: existing.companyId,
        dealId: existing.id,
        kind: "deal_lost",
        occurredAt: now,
        note: input.lostReason,
        companyName: company?.name,
        dealService: updated.service,
      });
    } else if (input.stage === "won") {
      this.activities.push({
        id: crypto.randomUUID(),
        workspaceId,
        companyId: existing.companyId,
        dealId: existing.id,
        kind: "deal_won",
        occurredAt: now,
        note: "Negociação marcada como ganha.",
        companyName: company?.name,
        dealService: updated.service,
      });
    }

    return this.enrichDeal(updated);
  }

  async listActivities(
    workspaceId: string,
    query: ActivityListQuery
  ): Promise<PaginatedResult<Activity>> {
    const filtered = this.activities
      .filter((a) => {
        if (a.workspaceId !== workspaceId) return false;
        if (query.companyId && a.companyId !== query.companyId) return false;
        if (query.dealId && a.dealId !== query.dealId) return false;
        if (query.kind && a.kind !== query.kind) return false;
        return true;
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

    return this.paginate(filtered, query.page, query.pageSize);
  }

  async createActivity(workspaceId: string, input: CreateActivityInput): Promise<Activity> {
    const company = await this.getCompanyById(workspaceId, input.companyId);
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    let dealService: string | null = null;
    if (input.dealId) {
      const deal = await this.getDealById(workspaceId, input.dealId);
      if (!deal) {
        throw new AppError(404, "NOT_FOUND", "Negociação não encontrada neste workspace.");
      }
      if (deal.companyId !== input.companyId) {
        throw new AppError(
          422,
          "BUSINESS_RULE_VIOLATION",
          "A negociação informada não pertence à empresa selecionada."
        );
      }
      dealService = deal.service;
    }

    const activity: Activity = {
      id: crypto.randomUUID(),
      workspaceId,
      companyId: input.companyId,
      dealId: input.dealId ?? null,
      kind: input.kind,
      occurredAt: input.occurredAt ?? new Date().toISOString(),
      note: input.note,
      companyName: company.name,
      dealService,
    };
    this.activities.push(activity);
    return activity;
  }

  async listTasks(workspaceId: string, query: TaskListQuery): Promise<PaginatedResult<Task>> {
    const nowMs = Date.now();
    const filtered = this.tasks
      .filter((t) => {
        if (t.workspaceId !== workspaceId) return false;
        if (query.companyId && t.companyId !== query.companyId) return false;
        if (query.dealId && t.dealId !== query.dealId) return false;
        if (query.status && t.status !== query.status) return false;
        if (query.overdueOnly === "true") {
          if (t.status !== "pending") return false;
          if (new Date(t.dueAt).getTime() >= nowMs) return false;
        }
        return true;
      })
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));

    return this.paginate(filtered, query.page, query.pageSize);
  }

  async createTask(workspaceId: string, input: CreateTaskInput): Promise<Task> {
    let companyName: string | null = null;
    if (input.companyId) {
      const company = await this.getCompanyById(workspaceId, input.companyId);
      if (!company) {
        throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
      }
      companyName = company.name;
    }

    let dealService: string | null = null;
    if (input.dealId) {
      const deal = await this.getDealById(workspaceId, input.dealId);
      if (!deal) {
        throw new AppError(404, "NOT_FOUND", "Negociação não encontrada neste workspace.");
      }
      if (input.companyId && deal.companyId !== input.companyId) {
        throw new AppError(
          422,
          "BUSINESS_RULE_VIOLATION",
          "A negociação informada não pertence à empresa selecionada."
        );
      }
      dealService = deal.service;
    }

    const task: Task = {
      id: crypto.randomUUID(),
      workspaceId,
      companyId: input.companyId ?? null,
      dealId: input.dealId ?? null,
      title: input.title,
      dueAt: input.dueAt,
      status: "pending",
      completedAt: null,
      companyName,
      dealService,
    };
    this.tasks.push(task);
    return task;
  }

  async updateTask(workspaceId: string, id: string, input: UpdateTaskInput): Promise<Task> {
    const idx = this.tasks.findIndex((t) => t.id === id && t.workspaceId === workspaceId);
    if (idx === -1) {
      throw new AppError(404, "NOT_FOUND", "Tarefa não encontrada neste workspace.");
    }

    const existing = this.tasks[idx];
    const updated: Task = {
      ...existing,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.dueAt !== undefined ? { dueAt: input.dueAt } : {}),
      ...(input.status !== undefined
        ? {
            status: input.status,
            completedAt: input.status === "completed" ? new Date().toISOString() : null,
          }
        : {}),
    };
    this.tasks[idx] = updated;
    return updated;
  }

  async listEvidence(
    workspaceId: string,
    companyId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<Evidence>> {
    const company = await this.getCompanyById(workspaceId, companyId);
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }
    const filtered = this.evidences
      .filter((e) => e.workspaceId === workspaceId && e.companyId === companyId)
      .sort((a, b) => b.observedAt.localeCompare(a.observedAt));
    return this.paginate(filtered, page, pageSize);
  }

  async createEvidence(
    workspaceId: string,
    companyId: string,
    input: CreateEvidenceInput
  ): Promise<Evidence> {
    const company = await this.getCompanyById(workspaceId, companyId);
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    const evidence: Evidence = {
      id: crypto.randomUUID(),
      workspaceId,
      companyId,
      sourceUrl: input.sourceUrl,
      observedAt: input.observedAt ?? new Date().toISOString(),
      excerpt: input.excerpt,
      kind: input.kind,
    };
    this.evidences.push(evidence);
    return evidence;
  }

  async getEvidencesByIds(
    workspaceId: string,
    companyId: string,
    evidenceIds: string[]
  ): Promise<Evidence[]> {
    const idSet = new Set(evidenceIds);
    return this.evidences.filter(
      (e) => e.workspaceId === workspaceId && e.companyId === companyId && idSet.has(e.id)
    );
  }

  async listAnalyses(
    workspaceId: string,
    companyId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<Analysis>> {
    const company = await this.getCompanyById(workspaceId, companyId);
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }
    const filtered = this.analyses
      .filter((a) => a.workspaceId === workspaceId && a.companyId === companyId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return this.paginate(filtered, page, pageSize);
  }

  async findAnalysisByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): Promise<Analysis | null> {
    const log = this.aiLogs.find(
      (l) => l.workspaceId === workspaceId && l.idempotencyKey === idempotencyKey
    );
    if (!log) return null;
    return (
      this.analyses.find((a) => a.id === log.analysisId && a.workspaceId === workspaceId) ?? null
    );
  }

  async getDailyAiUsage(
    workspaceId: string,
    sinceUtc: Date
  ): Promise<{ callsCount: number; tokensUsed: number }> {
    const sinceMs = sinceUtc.getTime();
    const matching = this.aiLogs.filter(
      (l) => l.workspaceId === workspaceId && l.createdAt.getTime() >= sinceMs
    );
    return {
      callsCount: matching.length,
      tokensUsed: matching.reduce((acc, l) => acc + l.tokensUsed, 0),
    };
  }

  async saveAnalysisWithLog(params: SaveAnalysisParams): Promise<Analysis> {
    const now = new Date();
    const analysis: Analysis = {
      id: crypto.randomUUID(),
      workspaceId: params.workspaceId,
      companyId: params.companyId,
      prospectingProfileId: params.prospectingProfileId,
      evidenceIds: [...params.evidenceIds],
      inputVersion: params.inputVersion,
      output: params.output,
      provider: params.provider,
      model: params.model,
      createdAt: now.toISOString(),
    };
    this.analyses.push(analysis);
    this.aiLogs.push({
      workspaceId: params.workspaceId,
      idempotencyKey: params.idempotencyKey,
      analysisId: analysis.id,
      tokensUsed: params.tokensUsed,
      createdAt: now,
    });
    return analysis;
  }

  async getDashboard(workspaceId: string, periodDays: number): Promise<DashboardDto> {
    const totalCompaniesActive = this.companies.filter(
      (c) => c.workspaceId === workspaceId && c.archivedAt === null
    ).length;
    const deals = this.deals.filter((d) => d.workspaceId === workspaceId);
    const tasks = this.tasks.filter((t) => t.workspaceId === workspaceId);

    return computeDashboardDto({
      periodDays,
      totalCompaniesActive,
      deals,
      tasks,
    });
  }

  async createImportPreviewSession(
    workspaceId: string,
    contentHash: string,
    payload: StoredImportPreview["payload"],
    expiresAt: Date
  ): Promise<{ id: string }> {
    this.importPreviews.set(payload.previewId, {
      id: payload.previewId,
      workspaceId,
      contentHash,
      payload,
      expiresAt: expiresAt.toISOString(),
    });
    return { id: payload.previewId };
  }

  async getImportPreviewSession(
    workspaceId: string,
    previewId: string
  ): Promise<StoredImportPreview | null> {
    const found = this.importPreviews.get(previewId);
    if (!found || found.workspaceId !== workspaceId) return null;
    return found;
  }

  async findImportBatchByHash(
    workspaceId: string,
    contentHash: string
  ): Promise<StoredImportBatch | null> {
    return (
      this.importBatches.find(
        (b) => b.workspaceId === workspaceId && b.contentHash === contentHash
      ) ?? null
    );
  }

  async findImportBatchByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): Promise<StoredImportBatch | null> {
    return (
      this.importBatches.find(
        (b) => b.workspaceId === workspaceId && b.idempotencyKey === idempotencyKey
      ) ?? null
    );
  }

  async executeImportBatch(params: ExecuteImportParams): Promise<ImportConfirmDto> {
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    for (const row of params.preview.rows) {
      if (!row.normalized || row.errors.length > 0) {
        skippedCount += 1;
        continue;
      }

      if (row.conflictCandidate) {
        const decision = params.conflictDecisions[String(row.rowNumber)] ?? "skip";
        if (decision === "skip") {
          skippedCount += 1;
          continue;
        }
        if (decision === "merge_empty_fields") {
          const idx = this.companies.findIndex(
            (c) =>
              c.id === row.conflictCandidate!.existingCompanyId &&
              c.workspaceId === params.workspaceId
          );
          if (idx === -1) {
            skippedCount += 1;
            continue;
          }
          const existing = this.companies[idx];
          const n = row.normalized;
          this.companies[idx] = {
            ...existing,
            district: existing.district ?? n.district ?? null,
            website: existing.website ?? n.website ?? null,
            instagram: existing.instagram ?? n.instagram ?? null,
            businessEmail: existing.businessEmail ?? n.businessEmail ?? null,
            businessPhone: existing.businessPhone ?? n.businessPhone ?? null,
            sourceUrl: existing.sourceUrl ?? n.sourceUrl ?? null,
            notes: existing.notes || n.notes || "",
            version: existing.version + 1,
            updatedAt: new Date().toISOString(),
          };
          updatedCount += 1;
          continue;
        }
      }

      await this.createCompany(params.workspaceId, {
        ...row.normalized,
        allowDuplicateCreation: true,
      });
      createdCount += 1;
    }

    const batch: StoredImportBatch = {
      id: crypto.randomUUID(),
      workspaceId: params.workspaceId,
      contentHash: params.contentHash,
      idempotencyKey: params.idempotencyKey,
      createdCount,
      updatedCount,
      skippedCount,
    };
    this.importBatches.push(batch);

    return {
      batchId: batch.id,
      createdCount,
      updatedCount,
      skippedCount,
    };
  }
}
