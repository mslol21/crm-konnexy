import { z } from "zod";
import { AnalysisPrioritySchema, UuidSchema } from "./common";

export const EvidenceVerificationStatusSchema = z.enum([
  "user_reported",
  "externally_verified",
]);
export type EvidenceVerificationStatus = z.infer<
  typeof EvidenceVerificationStatusSchema
>;

export const AnalysisReferencedFactSchema = z.object({
  statement: z.string().min(3).max(400),
  evidenceId: UuidSchema,
  verificationStatus: EvidenceVerificationStatusSchema,
});
export type AnalysisReferencedFact = z.infer<typeof AnalysisReferencedFactSchema>;

export const AnalysisOutputSchema = z.object({
  verifiedFacts: z.array(AnalysisReferencedFactSchema).max(20),
  hypotheses: z.array(z.string().min(3).max(400)).max(15),
  unknowns: z.array(z.string().min(3).max(400)).max(15),
  fitReasons: z.array(z.string().min(3).max(400)).max(15),
  needSignals: z.array(z.string().min(3).max(400)).max(15),
  priority: AnalysisPrioritySchema,
  priorityReasons: z.array(z.string().min(3).max(400)).min(1).max(10),
  qualificationQuestions: z.array(z.string().min(3).max(400)).max(10),
  outreachDraft: z.string().max(1500).nullable(),
});
export type AnalysisOutput = z.infer<typeof AnalysisOutputSchema>;

export const CreateAnalysisInputSchema = z.object({
  prospectingProfileId: UuidSchema,
  evidenceIds: z.array(UuidSchema).min(1, "Selecione pelo menos uma evid�ncia").max(20),
  idempotencyKey: z.string().min(8).max(128),
  prepareOutreachDraft: z.boolean().default(true),
  publicDataConfirmed: z.boolean().optional(),
});
export type CreateAnalysisInput = z.infer<typeof CreateAnalysisInputSchema>;
