import type { AnalysisOutput, AnalysisPlaybookId, EvidenceKind } from "@/contracts";

export interface AiAnalysisRequest {
  company: {
    name: string;
    segment: string;
    city: string;
    district: string | null;
    website: string | null;
    notes: string;
  };
  profile: {
    name: string;
    offer: string;
    segments: string[];
    regions: string[];
    needSignals: string[];
    exclusionCriteria: string[];
  };
  evidences: Array<{
    id: string;
    kind: EvidenceKind;
    sourceUrl: string;
    observedAt: string;
    excerpt: string;
  }>;
  prepareOutreachDraft: boolean;
  playbookId?: AnalysisPlaybookId;
}

export interface AiAnalysisResult {
  output: AnalysisOutput;
  tokensUsed: number;
  provider: string;
  model: string;
}

export interface AiAnalysisProvider {
  readonly providerName: string;
  readonly modelName: string;
  analyze(request: AiAnalysisRequest): Promise<AiAnalysisResult>;
}
