import { z } from "zod";
import {
  ActivityKindSchema,
  CentsSchema,
  DealStageSchema,
  EvidenceKindSchema,
  IsoUtcDateTimeSchema,
  TaskStatusSchema,
  UuidSchema,
  VersionSchema,
  WorkspaceRoleSchema,
} from "./common";
import { AnalysisOutputSchema } from "./ai";

export const WorkspaceSchema = z.object({
  id: UuidSchema,
  name: z.string().min(1).max(120),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;

export const MembershipSchema = z.object({
  workspaceId: UuidSchema,
  userId: z.string().min(1).max(200),
  role: WorkspaceRoleSchema,
});
export type Membership = z.infer<typeof MembershipSchema>;

export const ProspectingProfileSchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  name: z.string().min(2).max(120),
  offer: z.string().min(2).max(500),
  segments: z.array(z.string().min(1).max(80)).min(1).max(30),
  regions: z.array(z.string().min(1).max(80)).min(1).max(30),
  needSignals: z.array(z.string().min(1).max(160)).max(30),
  exclusionCriteria: z.array(z.string().min(1).max(160)).max(30),
  createdAt: IsoUtcDateTimeSchema,
  updatedAt: IsoUtcDateTimeSchema,
});
export type ProspectingProfile = z.infer<typeof ProspectingProfileSchema>;

export const CompanySchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  name: z.string().min(2).max(160),
  segment: z.string().min(2).max(100),
  city: z.string().min(2).max(100),
  district: z.string().max(100).nullable(),
  website: z.string().max(300).nullable(),
  instagram: z.string().max(120).nullable(),
  businessEmail: z.string().email().max(160).nullable(),
  businessPhone: z.string().max(40).nullable(),
  sourceUrl: z.string().max(500).nullable(),
  sourceObservedAt: IsoUtcDateTimeSchema.nullable(),
  notes: z.string().max(4000),
  doNotContact: z.boolean(),
  archivedAt: IsoUtcDateTimeSchema.nullable(),
  version: VersionSchema,
  createdAt: IsoUtcDateTimeSchema,
  updatedAt: IsoUtcDateTimeSchema,
});
export type Company = z.infer<typeof CompanySchema>;

export const DealSchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  companyId: UuidSchema,
  prospectingProfileId: UuidSchema.nullable(),
  service: z.string().min(2).max(160),
  estimatedValueCents: CentsSchema.nullable(),
  stage: DealStageSchema,
  lostReason: z.string().max(500).nullable(),
  version: VersionSchema,
  createdAt: IsoUtcDateTimeSchema,
  updatedAt: IsoUtcDateTimeSchema,
  companyName: z.string().optional(),
  prospectingProfileName: z.string().nullable().optional(),
});
export type Deal = z.infer<typeof DealSchema>;

export const ActivitySchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  companyId: UuidSchema,
  dealId: UuidSchema.nullable(),
  kind: ActivityKindSchema,
  occurredAt: IsoUtcDateTimeSchema,
  note: z.string().min(1).max(3000),
  companyName: z.string().optional(),
  dealService: z.string().nullable().optional(),
});
export type Activity = z.infer<typeof ActivitySchema>;

export const TaskSchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  companyId: UuidSchema.nullable(),
  dealId: UuidSchema.nullable(),
  title: z.string().min(2).max(200),
  dueAt: IsoUtcDateTimeSchema,
  status: TaskStatusSchema,
  completedAt: IsoUtcDateTimeSchema.nullable(),
  companyName: z.string().nullable().optional(),
  dealService: z.string().nullable().optional(),
});
export type Task = z.infer<typeof TaskSchema>;

export const EvidenceSchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  companyId: UuidSchema,
  sourceUrl: z.string().min(1).max(500),
  observedAt: IsoUtcDateTimeSchema,
  excerpt: z.string().min(3).max(4000),
  kind: EvidenceKindSchema,
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const AnalysisSchema = z.object({
  id: UuidSchema,
  workspaceId: UuidSchema,
  companyId: UuidSchema,
  prospectingProfileId: UuidSchema,
  evidenceIds: z.array(UuidSchema).min(1),
  inputVersion: z.number().int().min(1),
  output: AnalysisOutputSchema,
  provider: z.string().min(1).max(80),
  model: z.string().min(1).max(120),
  createdAt: IsoUtcDateTimeSchema,
});
export type Analysis = z.infer<typeof AnalysisSchema>;
