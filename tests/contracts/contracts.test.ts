import { describe, expect, it } from "vitest";
import {
  ANALYSIS_PLAYBOOKS,
  AnalysisOutputSchema,
  AnalysisPlaybookIdSchema,
  AuditControlFindingSchema,
  CreateAnalysisInputSchema,
  CreateCompanySchema,
  DEMO_COMPANIES,
  DEMO_DASHBOARD_SAMPLE,
  DEMO_DEALS,
  DEMO_PROFILES,
  DashboardDtoSchema,
  ImportPreviewRequestSchema,
  MAX_CSV_BYTES,
  UpdateCompanySchema,
  UpdateDealSchema,
  formatCurrencyBrlFromCents,
  formatDateTimePtBr,
  neutralizeSpreadsheetFormula,
  normalizeDomain,
  normalizeEmail,
  normalizePhone,
  parseBrlInputToCents,
} from "@/contracts";

describe("Contratos Konnexy CRM", () => {
  it("valida fixtures de demonstração contra os schemas oficiais", () => {
    expect(() => CreateCompanySchema.parse({
      name: DEMO_COMPANIES[0].name,
      segment: DEMO_COMPANIES[0].segment,
      city: DEMO_COMPANIES[0].city,
      website: DEMO_COMPANIES[0].website,
      businessEmail: DEMO_COMPANIES[0].businessEmail,
      businessPhone: DEMO_COMPANIES[0].businessPhone,
      notes: DEMO_COMPANIES[0].notes,
    })).not.toThrow();
    expect(DEMO_PROFILES[0].segments.length).toBeGreaterThan(0);
    expect(DEMO_DEALS[0].estimatedValueCents).toBe(450000);
    expect(() => DashboardDtoSchema.parse(DEMO_DASHBOARD_SAMPLE)).not.toThrow();
  });

  it("exige motivo ao marcar empresa como doNotContact", () => {
    const missingReason = UpdateCompanySchema.safeParse({
      version: 1,
      doNotContact: true,
    });
    expect(missingReason.success).toBe(false);

    const valid = UpdateCompanySchema.safeParse({
      version: 1,
      doNotContact: true,
      doNotContactReason: "Solicitou não receber novos contatos por e-mail.",
    });
    expect(valid.success).toBe(true);
  });

  it("aplica regras de negócio nas transições de etapa da negociação", () => {
    expect(
      UpdateDealSchema.safeParse({ version: 1, stage: "qualified" }).success
    ).toBe(false);
    expect(
      UpdateDealSchema.safeParse({
        version: 1,
        stage: "qualified",
        confirmedNeedNote: "Confirmou interesse em novo fluxo de agenda.",
      }).success
    ).toBe(true);

    expect(
      UpdateDealSchema.safeParse({ version: 1, stage: "lost" }).success
    ).toBe(false);
    expect(
      UpdateDealSchema.safeParse({
        version: 1,
        stage: "lost",
        lostReason: "Sem orçamento neste trimestre",
      }).success
    ).toBe(true);

    expect(
      UpdateDealSchema.safeParse({ version: 1, stage: "won" }).success
    ).toBe(false);
    expect(
      UpdateDealSchema.safeParse({
        version: 1,
        stage: "won",
        agreedValueCents: 350000,
      }).success
    ).toBe(true);
  });

  it("formata e converte moeda BRL em centavos inteiros e datas em America/Sao_Paulo", () => {
    expect(formatCurrencyBrlFromCents(450050)).toContain("4.500,50");
    expect(parseBrlInputToCents("4.500,50")).toBe(450050);
    expect(parseBrlInputToCents("R$ 1200,05")).toBe(120005);
    expect(parseBrlInputToCents("-10")).toBeNull();
    expect(formatDateTimePtBr("2026-12-18T15:00:00.000Z")).toBe("18/12/2026, 12:00");
  });

  it("normaliza domínio, e-mail e telefone para detecção de duplicatas", () => {
    expect(normalizeDomain("https://www.Exemplo.com.br/contato?x=1")).toBe("exemplo.com.br");
    expect(normalizeEmail("  Contato@Empresa.COM ")).toBe("contato@empresa.com");
    expect(normalizePhone("+55 (11) 98888-7766")).toBe("11988887766");
  });

  it("neutraliza fórmulas maliciosas para exportação CSV", () => {
    expect(neutralizeSpreadsheetFormula("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(neutralizeSpreadsheetFormula("+SUM(1,1)")).toBe("'+SUM(1,1)");
    expect(neutralizeSpreadsheetFormula("-1+2")).toBe("'-1+2");
    expect(neutralizeSpreadsheetFormula("@HYPERLINK(\"http://x\")")).toBe("'@HYPERLINK(\"http://x\")");
    expect(neutralizeSpreadsheetFormula("  =1+1")).toBe("'  =1+1");
    expect(neutralizeSpreadsheetFormula("Empresa Normal Ltda")).toBe("Empresa Normal Ltda");
  });

  it("rejeita CSV acima de 1 MB e exige evidências na análise de IA", () => {
    const oversized = "a".repeat(MAX_CSV_BYTES + 1);
    expect(
      ImportPreviewRequestSchema.safeParse({
        fileName: "grande.csv",
        csvText: oversized,
      }).success
    ).toBe(false);

    expect(
      CreateAnalysisInputSchema.safeParse({
        prospectingProfileId: DEMO_PROFILES[0].id,
        evidenceIds: [],
        idempotencyKey: "12345678",
      }).success
    ).toBe(false);
  });

  it("valida playbooks MIT, retrocompatibilidade de AnalysisOutputSchema e checklist auditável", () => {
    expect(ANALYSIS_PLAYBOOKS.length).toBe(5);
    expect(AnalysisPlaybookIdSchema.safeParse("paid_ads_tracking").success).toBe(true);
    expect(AnalysisPlaybookIdSchema.safeParse("desconhecido").success).toBe(false);

    const parsedInput = CreateAnalysisInputSchema.parse({
      prospectingProfileId: DEMO_PROFILES[0].id,
      evidenceIds: [DEMO_PROFILES[0].id],
      idempotencyKey: "12345678",
      playbookId: "cro_landing",
    });
    expect(parsedInput.playbookId).toBe("cro_landing");

    const legacyOutput = {
      verifiedFacts: [],
      hypotheses: [],
      unknowns: [],
      fitReasons: [],
      needSignals: [],
      priority: "medium",
      priorityReasons: ["Sinal inicial."],
      qualificationQuestions: [],
      outreachDraft: null,
    };
    expect(AnalysisOutputSchema.safeParse(legacyOutput).success).toBe(true);

    expect(
      AuditControlFindingSchema.safeParse({
        domain: "tracking",
        control: "Conversão confirmada no destino",
        status: "unchecked",
        detail: "Sem evidência de página de confirmação.",
        evidenceId: null,
      }).success
    ).toBe(true);
  });
});
