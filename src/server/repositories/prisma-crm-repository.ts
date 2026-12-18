import crypto from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import {
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  type Activity,
  type ActivityListQuery,
  type Analysis,
  type AnalysisOutput,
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

function mapProfile(row: {
  id: string;
  workspaceId: string;
  name: string;
  offer: string;
  segments: string[];
  regions: string[];
  needSignals: string[];
  exclusionCriteria: string[];
  createdAt: Date;
  updatedAt: Date;
}): ProspectingProfile {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    offer: row.offer,
    segments: row.segments,
    regions: row.regions,
    needSignals: row.needSignals,
    exclusionCriteria: row.exclusionCriteria,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapCompany(row: {
  id: string;
  workspaceId: string;
  name: string;
  segment: string;
  city: string;
  district: string | null;
  website: string | null;
  instagram: string | null;
  businessEmail: string | null;
  businessPhone: string | null;
  sourceUrl: string | null;
  sourceObservedAt: Date | null;
  notes: string;
  doNotContact: boolean;
  archivedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}): Company {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    segment: row.segment,
    city: row.city,
    district: row.district,
    website: row.website,
    instagram: row.instagram,
    businessEmail: row.businessEmail,
    businessPhone: row.businessPhone,
    sourceUrl: row.sourceUrl,
    sourceObservedAt: row.sourceObservedAt ? row.sourceObservedAt.toISOString() : null,
    notes: row.notes,
    doNotContact: row.doNotContact,
    archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapDeal(row: {
  id: string;
  workspaceId: string;
  companyId: string;
  prospectingProfileId: string | null;
  service: string;
  estimatedValueCents: number | null;
  stage: Deal["stage"];
  lostReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  company?: { name: string } | null;
  prospectingProfile?: { name: string } | null;
}): Deal {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    companyId: row.companyId,
    prospectingProfileId: row.prospectingProfileId,
    service: row.service,
    estimatedValueCents: row.estimatedValueCents,
    stage: row.stage,
    lostReason: row.lostReason,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(row.company ? { companyName: row.company.name } : {}),
    ...(row.prospectingProfile !== undefined
      ? { prospectingProfileName: row.prospectingProfile?.name ?? null }
      : {}),
  };
}

function mapActivity(row: {
  id: string;
  workspaceId: string;
  companyId: string;
  dealId: string | null;
  kind: Activity["kind"];
  occurredAt: Date;
  note: string;
  company?: { name: string } | null;
  deal?: { service: string } | null;
}): Activity {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    companyId: row.companyId,
    dealId: row.dealId,
    kind: row.kind,
    occurredAt: row.occurredAt.toISOString(),
    note: row.note,
    ...(row.company ? { companyName: row.company.name } : {}),
    ...(row.deal !== undefined ? { dealService: row.deal?.service ?? null } : {}),
  };
}

function mapTask(row: {
  id: string;
  workspaceId: string;
  companyId: string | null;
  dealId: string | null;
  title: string;
  dueAt: Date;
  status: Task["status"];
  completedAt: Date | null;
  company?: { name: string } | null;
  deal?: { service: string } | null;
}): Task {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    companyId: row.companyId,
    dealId: row.dealId,
    title: row.title,
    dueAt: row.dueAt.toISOString(),
    status: row.status,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    ...(row.company !== undefined ? { companyName: row.company?.name ?? null } : {}),
    ...(row.deal !== undefined ? { dealService: row.deal?.service ?? null } : {}),
  };
}

function mapEvidence(row: {
  id: string;
  workspaceId: string;
  companyId: string;
  sourceUrl: string;
  observedAt: Date;
  excerpt: string;
  kind: Evidence["kind"];
}): Evidence {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    companyId: row.companyId,
    sourceUrl: row.sourceUrl,
    observedAt: row.observedAt.toISOString(),
    excerpt: row.excerpt,
    kind: row.kind,
  };
}

function mapAnalysis(row: {
  id: string;
  workspaceId: string;
  companyId: string;
  prospectingProfileId: string;
  evidenceIds: string[];
  inputVersion: number;
  output: Prisma.JsonValue;
  provider: string;
  model: string;
  createdAt: Date;
}): Analysis {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    companyId: row.companyId,
    prospectingProfileId: row.prospectingProfileId,
    evidenceIds: row.evidenceIds,
    inputVersion: row.inputVersion,
    output: row.output as unknown as AnalysisOutput,
    provider: row.provider,
    model: row.model,
    createdAt: row.createdAt.toISOString(),
  };
}

export class PrismaCrmRepository implements CrmRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listProfiles(
    workspaceId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<ProspectingProfile>> {
    const [rows, total] = await Promise.all([
      this.prisma.prospectingProfile.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.prospectingProfile.count({ where: { workspaceId } }),
    ]);

    return {
      data: rows.map(mapProfile),
      total,
    };
  }

  async getProfileById(workspaceId: string, id: string): Promise<ProspectingProfile | null> {
    const row = await this.prisma.prospectingProfile.findFirst({
      where: { id, workspaceId },
    });
    return row ? mapProfile(row) : null;
  }

  async createProfile(
    workspaceId: string,
    input: CreateProspectingProfileInput
  ): Promise<ProspectingProfile> {
    const row = await this.prisma.prospectingProfile.create({
      data: {
        workspaceId,
        name: input.name,
        offer: input.offer,
        segments: input.segments,
        regions: input.regions,
        needSignals: input.needSignals,
        exclusionCriteria: input.exclusionCriteria,
      },
    });
    return mapProfile(row);
  }

  async updateProfile(
    workspaceId: string,
    id: string,
    input: UpdateProspectingProfileInput
  ): Promise<ProspectingProfile | null> {
    const existing = await this.prisma.prospectingProfile.findFirst({
      where: { id, workspaceId },
    });
    if (!existing) return null;

    const updated = await this.prisma.prospectingProfile.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.offer !== undefined ? { offer: input.offer } : {}),
        ...(input.segments !== undefined ? { segments: input.segments } : {}),
        ...(input.regions !== undefined ? { regions: input.regions } : {}),
        ...(input.needSignals !== undefined ? { needSignals: input.needSignals } : {}),
        ...(input.exclusionCriteria !== undefined
          ? { exclusionCriteria: input.exclusionCriteria }
          : {}),
      },
    });
    return mapProfile(updated);
  }

  async listCompanies(
    workspaceId: string,
    query: CompanyListQuery
  ): Promise<PaginatedResult<Company>> {
    const where: Prisma.CompanyWhereInput = {
      workspaceId,
    };

    if (query.archived === "active") {
      where.archivedAt = null;
    } else if (query.archived === "archived") {
      where.archivedAt = { not: null };
    }

    if (query.doNotContact === "true") {
      where.doNotContact = true;
    } else if (query.doNotContact === "false") {
      where.doNotContact = false;
    }

    if (query.segment) {
      where.segment = { contains: query.segment, mode: "insensitive" };
    }

    if (query.city) {
      where.city = { contains: query.city, mode: "insensitive" };
    }

    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: "insensitive" } },
        { segment: { contains: query.q, mode: "insensitive" } },
        { city: { contains: query.q, mode: "insensitive" } },
        { website: { contains: query.q, mode: "insensitive" } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.company.count({ where }),
    ]);

    return {
      data: rows.map(mapCompany),
      total,
    };
  }

  async getCompanyById(workspaceId: string, id: string): Promise<Company | null> {
    const row = await this.prisma.company.findFirst({
      where: { id, workspaceId },
    });
    return row ? mapCompany(row) : null;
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

    const orClauses: Prisma.CompanyWhereInput[] = [];
    if (normDomain) orClauses.push({ normalizedDomain: normDomain });
    if (normEmail) orClauses.push({ normalizedEmail: normEmail });
    if (normPhone) orClauses.push({ normalizedPhone: normPhone });

    if (orClauses.length === 0) return [];

    const matches = await this.prisma.company.findMany({
      where: {
        workspaceId,
        ...(excludeCompanyId ? { id: { not: excludeCompanyId } } : {}),
        OR: orClauses,
      },
      select: {
        id: true,
        name: true,
        normalizedDomain: true,
        normalizedEmail: true,
        normalizedPhone: true,
      },
    });

    return matches
      .map((m) => {
        const reasons: DuplicateMatchReason[] = [];
        if (normDomain && m.normalizedDomain === normDomain) reasons.push("domain");
        if (normEmail && m.normalizedEmail === normEmail) reasons.push("email");
        if (normPhone && m.normalizedPhone === normPhone) reasons.push("phone");
        return {
          companyId: m.id,
          companyName: m.name,
          reasons,
        };
      })
      .filter((c) => c.reasons.length > 0);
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

    const row = await this.prisma.company.create({
      data: {
        workspaceId,
        name: input.name,
        segment: input.segment,
        city: input.city,
        district: input.district ?? null,
        website: input.website ?? null,
        instagram: input.instagram ?? null,
        businessEmail: input.businessEmail ?? null,
        businessPhone: input.businessPhone ?? null,
        normalizedDomain: normalizeDomain(input.website),
        normalizedEmail: normalizeEmail(input.businessEmail),
        normalizedPhone: normalizePhone(input.businessPhone),
        sourceUrl: input.sourceUrl ?? null,
        sourceObservedAt: input.sourceObservedAt ? new Date(input.sourceObservedAt) : null,
        notes: input.notes,
      },
    });

    return {
      company: mapCompany(row),
      duplicateCandidates,
    };
  }

  async updateCompany(
    workspaceId: string,
    id: string,
    input: UpdateCompanyInput
  ): Promise<Company> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.company.findFirst({
        where: { id, workspaceId },
      });

      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
      }

      if (existing.version !== input.version) {
        throw new AppError(
          409,
          "CONFLICT",
          "Empresa foi modificada por outra operação. Recarregue os dados antes de salvar."
        );
      }

      const data: Prisma.CompanyUpdateManyMutationInput = {
        version: { increment: 1 },
      };

      if (input.name !== undefined) data.name = input.name;
      if (input.segment !== undefined) data.segment = input.segment;
      if (input.city !== undefined) data.city = input.city;
      if (input.district !== undefined) data.district = input.district;
      if (input.website !== undefined) {
        data.website = input.website;
        data.normalizedDomain = normalizeDomain(input.website);
      }
      if (input.instagram !== undefined) data.instagram = input.instagram;
      if (input.businessEmail !== undefined) {
        data.businessEmail = input.businessEmail;
        data.normalizedEmail = normalizeEmail(input.businessEmail);
      }
      if (input.businessPhone !== undefined) {
        data.businessPhone = input.businessPhone;
        data.normalizedPhone = normalizePhone(input.businessPhone);
      }
      if (input.sourceUrl !== undefined) data.sourceUrl = input.sourceUrl;
      if (input.sourceObservedAt !== undefined) {
        data.sourceObservedAt = input.sourceObservedAt ? new Date(input.sourceObservedAt) : null;
      }
      if (input.notes !== undefined) data.notes = input.notes;
      if (input.doNotContact !== undefined) data.doNotContact = input.doNotContact;
      if (input.archived !== undefined) {
        data.archivedAt = input.archived ? new Date() : null;
      }

      const res = await tx.company.updateMany({
        where: { id, workspaceId, version: input.version },
        data,
      });

      if (res.count === 0) {
        throw new AppError(
          409,
          "CONFLICT",
          "Conflito de versão ao atualizar empresa. Recarregue e tente novamente."
        );
      }

      if (input.doNotContact === true && !existing.doNotContact && input.doNotContactReason) {
        await tx.activity.create({
          data: {
            workspaceId,
            companyId: id,
            kind: "opt_out_requested",
            note: input.doNotContactReason,
          },
        });
      }

      const updated = await tx.company.findFirstOrThrow({
        where: { id, workspaceId },
      });
      return mapCompany(updated);
    });
  }

  async listAllCompaniesForExport(
    workspaceId: string,
    includeArchived: boolean
  ): Promise<Company[]> {
    const rows = await this.prisma.company.findMany({
      where: {
        workspaceId,
        ...(includeArchived ? {} : { archivedAt: null }),
      },
      orderBy: { name: "asc" },
    });
    return rows.map(mapCompany);
  }

  async listDeals(workspaceId: string, query: DealListQuery): Promise<PaginatedResult<Deal>> {
    const where: Prisma.DealWhereInput = {
      workspaceId,
      ...(query.companyId ? { companyId: query.companyId } : {}),
      ...(query.prospectingProfileId
        ? { prospectingProfileId: query.prospectingProfileId }
        : {}),
      ...(query.stage ? { stage: query.stage } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.deal.findMany({
        where,
        include: {
          company: { select: { name: true } },
          prospectingProfile: { select: { name: true } },
        },
        orderBy: { updatedAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.deal.count({ where }),
    ]);

    return {
      data: rows.map(mapDeal),
      total,
    };
  }

  async getDealById(workspaceId: string, id: string): Promise<Deal | null> {
    const row = await this.prisma.deal.findFirst({
      where: { id, workspaceId },
      include: {
        company: { select: { name: true } },
        prospectingProfile: { select: { name: true } },
      },
    });
    return row ? mapDeal(row) : null;
  }

  async createDeal(workspaceId: string, input: CreateDealInput): Promise<Deal> {
    const company = await this.prisma.company.findFirst({
      where: { id: input.companyId, workspaceId },
      select: { id: true },
    });
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    if (input.prospectingProfileId) {
      const profile = await this.prisma.prospectingProfile.findFirst({
        where: { id: input.prospectingProfileId, workspaceId },
        select: { id: true },
      });
      if (!profile) {
        throw new AppError(
          404,
          "NOT_FOUND",
          "Perfil de prospecção não encontrado neste workspace."
        );
      }
    }

    const row = await this.prisma.deal.create({
      data: {
        workspaceId,
        companyId: input.companyId,
        prospectingProfileId: input.prospectingProfileId ?? null,
        service: input.service,
        estimatedValueCents: input.estimatedValueCents ?? null,
        stage: input.stage,
      },
      include: {
        company: { select: { name: true } },
        prospectingProfile: { select: { name: true } },
      },
    });

    return mapDeal(row);
  }

  async updateDeal(workspaceId: string, id: string, input: UpdateDealInput): Promise<Deal> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.deal.findFirst({
        where: { id, workspaceId },
      });

      if (!existing) {
        throw new AppError(404, "NOT_FOUND", "Negociação não encontrada neste workspace.");
      }

      if (existing.version !== input.version) {
        throw new AppError(
          409,
          "CONFLICT",
          "Negociação foi modificada por outra operação. Recarregue antes de salvar."
        );
      }

      if (input.prospectingProfileId) {
        const profile = await tx.prospectingProfile.findFirst({
          where: { id: input.prospectingProfileId, workspaceId },
          select: { id: true },
        });
        if (!profile) {
          throw new AppError(
            404,
            "NOT_FOUND",
            "Perfil de prospecção não encontrado neste workspace."
          );
        }
      }

      const data: Prisma.DealUncheckedUpdateManyInput = {
        version: { increment: 1 },
      };

      if (input.prospectingProfileId !== undefined) {
        data.prospectingProfileId = input.prospectingProfileId;
      }
      if (input.service !== undefined) data.service = input.service;
      if (input.estimatedValueCents !== undefined) {
        data.estimatedValueCents = input.estimatedValueCents;
      }
      if (input.stage !== undefined) data.stage = input.stage;
      if (input.lostReason !== undefined) data.lostReason = input.lostReason;

      if (input.stage === "won") {
        data.estimatedValueCents =
          input.agreedValueCents ?? input.estimatedValueCents ?? existing.estimatedValueCents;
      }

      const res = await tx.deal.updateMany({
        where: { id, workspaceId, version: input.version },
        data,
      });

      if (res.count === 0) {
        throw new AppError(
          409,
          "CONFLICT",
          "Conflito de versão ao atualizar negociação. Recarregue e tente novamente."
        );
      }

      if (input.stage === "qualified" && input.confirmedNeedNote) {
        await tx.activity.create({
          data: {
            workspaceId,
            companyId: existing.companyId,
            dealId: existing.id,
            kind: "qualification_confirmed",
            note: input.confirmedNeedNote,
          },
        });
      } else if (input.stage === "lost" && input.lostReason) {
        await tx.activity.create({
          data: {
            workspaceId,
            companyId: existing.companyId,
            dealId: existing.id,
            kind: "deal_lost",
            note: input.lostReason,
          },
        });
      } else if (input.stage === "won") {
        await tx.activity.create({
          data: {
            workspaceId,
            companyId: existing.companyId,
            dealId: existing.id,
            kind: "deal_won",
            note: "Negociação marcada como ganha.",
          },
        });
      }

      const updated = await tx.deal.findFirstOrThrow({
        where: { id, workspaceId },
        include: {
          company: { select: { name: true } },
          prospectingProfile: { select: { name: true } },
        },
      });
      return mapDeal(updated);
    });
  }

  async listActivities(
    workspaceId: string,
    query: ActivityListQuery
  ): Promise<PaginatedResult<Activity>> {
    const where: Prisma.ActivityWhereInput = {
      workspaceId,
      ...(query.companyId ? { companyId: query.companyId } : {}),
      ...(query.dealId ? { dealId: query.dealId } : {}),
      ...(query.kind ? { kind: query.kind } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.activity.findMany({
        where,
        include: {
          company: { select: { name: true } },
          deal: { select: { service: true } },
        },
        orderBy: { occurredAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.activity.count({ where }),
    ]);

    return {
      data: rows.map(mapActivity),
      total,
    };
  }

  async createActivity(workspaceId: string, input: CreateActivityInput): Promise<Activity> {
    const company = await this.prisma.company.findFirst({
      where: { id: input.companyId, workspaceId },
      select: { id: true },
    });
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    if (input.dealId) {
      const deal = await this.prisma.deal.findFirst({
        where: { id: input.dealId, workspaceId },
        select: { id: true, companyId: true },
      });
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
    }

    const row = await this.prisma.activity.create({
      data: {
        workspaceId,
        companyId: input.companyId,
        dealId: input.dealId ?? null,
        kind: input.kind,
        occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
        note: input.note,
      },
      include: {
        company: { select: { name: true } },
        deal: { select: { service: true } },
      },
    });
    return mapActivity(row);
  }

  async listTasks(workspaceId: string, query: TaskListQuery): Promise<PaginatedResult<Task>> {
    const where: Prisma.TaskWhereInput = {
      workspaceId,
      ...(query.companyId ? { companyId: query.companyId } : {}),
      ...(query.dealId ? { dealId: query.dealId } : {}),
      ...(query.status ? { status: query.status } : {}),
    };

    if (query.overdueOnly === "true") {
      where.status = "pending";
      where.dueAt = { lt: new Date() };
    }

    const [rows, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        include: {
          company: { select: { name: true } },
          deal: { select: { service: true } },
        },
        orderBy: { dueAt: "asc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      data: rows.map(mapTask),
      total,
    };
  }

  async createTask(workspaceId: string, input: CreateTaskInput): Promise<Task> {
    if (input.companyId) {
      const company = await this.prisma.company.findFirst({
        where: { id: input.companyId, workspaceId },
        select: { id: true },
      });
      if (!company) {
        throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
      }
    }

    if (input.dealId) {
      const deal = await this.prisma.deal.findFirst({
        where: { id: input.dealId, workspaceId },
        select: { id: true, companyId: true },
      });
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
    }

    const row = await this.prisma.task.create({
      data: {
        workspaceId,
        companyId: input.companyId ?? null,
        dealId: input.dealId ?? null,
        title: input.title,
        dueAt: new Date(input.dueAt),
      },
      include: {
        company: { select: { name: true } },
        deal: { select: { service: true } },
      },
    });
    return mapTask(row);
  }

  async updateTask(workspaceId: string, id: string, input: UpdateTaskInput): Promise<Task> {
    const existing = await this.prisma.task.findFirst({
      where: { id, workspaceId },
    });
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "Tarefa não encontrada neste workspace.");
    }

    const data: Prisma.TaskUpdateInput = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.dueAt !== undefined) data.dueAt = new Date(input.dueAt);
    if (input.status !== undefined) {
      data.status = input.status;
      data.completedAt = input.status === "completed" ? new Date() : null;
    }

    const updated = await this.prisma.task.update({
      where: { id: existing.id },
      data,
      include: {
        company: { select: { name: true } },
        deal: { select: { service: true } },
      },
    });
    return mapTask(updated);
  }

  async listEvidence(
    workspaceId: string,
    companyId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<Evidence>> {
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, workspaceId },
      select: { id: true },
    });
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    const [rows, total] = await Promise.all([
      this.prisma.evidence.findMany({
        where: { workspaceId, companyId },
        orderBy: { observedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.evidence.count({ where: { workspaceId, companyId } }),
    ]);

    return {
      data: rows.map(mapEvidence),
      total,
    };
  }

  async createEvidence(
    workspaceId: string,
    companyId: string,
    input: CreateEvidenceInput
  ): Promise<Evidence> {
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, workspaceId },
      select: { id: true },
    });
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    const row = await this.prisma.evidence.create({
      data: {
        workspaceId,
        companyId,
        sourceUrl: input.sourceUrl,
        observedAt: input.observedAt ? new Date(input.observedAt) : new Date(),
        excerpt: input.excerpt,
        kind: input.kind,
      },
    });
    return mapEvidence(row);
  }

  async getEvidencesByIds(
    workspaceId: string,
    companyId: string,
    evidenceIds: string[]
  ): Promise<Evidence[]> {
    const rows = await this.prisma.evidence.findMany({
      where: {
        workspaceId,
        companyId,
        id: { in: evidenceIds },
      },
    });
    return rows.map(mapEvidence);
  }

  async listAnalyses(
    workspaceId: string,
    companyId: string,
    page: number,
    pageSize: number
  ): Promise<PaginatedResult<Analysis>> {
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, workspaceId },
      select: { id: true },
    });
    if (!company) {
      throw new AppError(404, "NOT_FOUND", "Empresa não encontrada neste workspace.");
    }

    const [rows, total] = await Promise.all([
      this.prisma.analysis.findMany({
        where: { workspaceId, companyId },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.analysis.count({ where: { workspaceId, companyId } }),
    ]);

    return {
      data: rows.map(mapAnalysis),
      total,
    };
  }

  async findAnalysisByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): Promise<Analysis | null> {
    const log = await this.prisma.aiRequestLog.findUnique({
      where: {
        workspaceId_idempotencyKey: {
          workspaceId,
          idempotencyKey,
        },
      },
    });
    if (!log?.analysisId) return null;

    const analysis = await this.prisma.analysis.findFirst({
      where: { id: log.analysisId, workspaceId },
    });
    return analysis ? mapAnalysis(analysis) : null;
  }

  async getDailyAiUsage(
    workspaceId: string,
    sinceUtc: Date
  ): Promise<{ callsCount: number; tokensUsed: number }> {
    const agg = await this.prisma.aiRequestLog.aggregate({
      where: {
        workspaceId,
        createdAt: { gte: sinceUtc },
      },
      _count: { _all: true },
      _sum: { tokensUsed: true },
    });
    return {
      callsCount: agg._count._all,
      tokensUsed: agg._sum.tokensUsed ?? 0,
    };
  }

  async saveAnalysisWithLog(params: SaveAnalysisParams): Promise<Analysis> {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.analysis.create({
        data: {
          workspaceId: params.workspaceId,
          companyId: params.companyId,
          prospectingProfileId: params.prospectingProfileId,
          evidenceIds: params.evidenceIds,
          inputVersion: params.inputVersion,
          output: params.output as unknown as Prisma.InputJsonValue,
          provider: params.provider,
          model: params.model,
        },
      });

      await tx.aiRequestLog.create({
        data: {
          workspaceId: params.workspaceId,
          idempotencyKey: params.idempotencyKey,
          analysisId: created.id,
          tokensUsed: params.tokensUsed,
          provider: params.provider,
          model: params.model,
        },
      });

      return mapAnalysis(created);
    });
  }

  async getDashboard(workspaceId: string, periodDays: number): Promise<DashboardDto> {
    const [totalCompaniesActive, deals, tasks] = await Promise.all([
      this.prisma.company.count({
        where: { workspaceId, archivedAt: null },
      }),
      this.prisma.deal.findMany({
        where: { workspaceId },
        select: {
          stage: true,
          estimatedValueCents: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.task.findMany({
        where: { workspaceId },
        select: {
          status: true,
          dueAt: true,
        },
      }),
    ]);

    return computeDashboardDto({
      periodDays,
      totalCompaniesActive,
      deals: deals.map((d) => ({
        stage: d.stage,
        estimatedValueCents: d.estimatedValueCents,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
      })),
      tasks: tasks.map((t) => ({
        status: t.status,
        dueAt: t.dueAt.toISOString(),
      })),
    });
  }

  async createImportPreviewSession(
    workspaceId: string,
    contentHash: string,
    payload: StoredImportPreview["payload"],
    expiresAt: Date
  ): Promise<{ id: string }> {
    const row = await this.prisma.importPreviewSession.create({
      data: {
        id: payload.previewId,
        workspaceId,
        contentHash,
        payload: payload as unknown as Prisma.InputJsonValue,
        expiresAt,
      },
      select: { id: true },
    });
    return row;
  }

  async getImportPreviewSession(
    workspaceId: string,
    previewId: string
  ): Promise<StoredImportPreview | null> {
    const row = await this.prisma.importPreviewSession.findFirst({
      where: { id: previewId, workspaceId },
    });
    if (!row) return null;
    return {
      id: row.id,
      workspaceId: row.workspaceId,
      contentHash: row.contentHash,
      payload: row.payload as unknown as StoredImportPreview["payload"],
      expiresAt: row.expiresAt.toISOString(),
    };
  }

  async findImportBatchByHash(
    workspaceId: string,
    contentHash: string
  ): Promise<StoredImportBatch | null> {
    const row = await this.prisma.importBatchLog.findUnique({
      where: { workspaceId_contentHash: { workspaceId, contentHash } },
    });
    return row;
  }

  async findImportBatchByIdempotencyKey(
    workspaceId: string,
    idempotencyKey: string
  ): Promise<StoredImportBatch | null> {
    const row = await this.prisma.importBatchLog.findUnique({
      where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } },
    });
    return row;
  }

  async executeImportBatch(params: ExecuteImportParams): Promise<ImportConfirmDto> {
    return this.prisma.$transaction(async (tx) => {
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
            const existing = await tx.company.findFirst({
              where: {
                id: row.conflictCandidate.existingCompanyId,
                workspaceId: params.workspaceId,
              },
            });
            if (!existing) {
              skippedCount += 1;
              continue;
            }
            const n = row.normalized;
            await tx.company.update({
              where: { id: existing.id },
              data: {
                district: existing.district ?? n.district ?? null,
                website: existing.website ?? n.website ?? null,
                instagram: existing.instagram ?? n.instagram ?? null,
                businessEmail: existing.businessEmail ?? n.businessEmail ?? null,
                businessPhone: existing.businessPhone ?? n.businessPhone ?? null,
                normalizedDomain:
                  existing.normalizedDomain ?? normalizeDomain(n.website ?? null),
                normalizedEmail:
                  existing.normalizedEmail ?? normalizeEmail(n.businessEmail ?? null),
                normalizedPhone:
                  existing.normalizedPhone ?? normalizePhone(n.businessPhone ?? null),
                sourceUrl: existing.sourceUrl ?? n.sourceUrl ?? null,
                notes: existing.notes || n.notes || "",
                version: { increment: 1 },
              },
            });
            updatedCount += 1;
            continue;
          }
        }

        const n = row.normalized;
        await tx.company.create({
          data: {
            workspaceId: params.workspaceId,
            name: n.name,
            segment: n.segment,
            city: n.city,
            district: n.district ?? null,
            website: n.website ?? null,
            instagram: n.instagram ?? null,
            businessEmail: n.businessEmail ?? null,
            businessPhone: n.businessPhone ?? null,
            normalizedDomain: normalizeDomain(n.website),
            normalizedEmail: normalizeEmail(n.businessEmail),
            normalizedPhone: normalizePhone(n.businessPhone),
            sourceUrl: n.sourceUrl ?? null,
            sourceObservedAt: n.sourceObservedAt ? new Date(n.sourceObservedAt) : null,
            notes: n.notes ?? "",
          },
        });
        createdCount += 1;
      }

      const batch = await tx.importBatchLog.create({
        data: {
          id: crypto.randomUUID(),
          workspaceId: params.workspaceId,
          contentHash: params.contentHash,
          idempotencyKey: params.idempotencyKey,
          createdCount,
          updatedCount,
          skippedCount,
        },
      });

      return {
        batchId: batch.id,
        createdCount,
        updatedCount,
        skippedCount,
      };
    });
  }
}
