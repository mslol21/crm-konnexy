import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CompanyDetailView } from "@/components/companies/CompanyDetailView";
import {
  DEMO_ACTIVITIES,
  DEMO_COMPANIES,
  DEMO_DEALS,
  DEMO_EVIDENCES,
  DEMO_PROFILES,
  DEMO_TASKS,
} from "@/contracts";
import { apiClient } from "@/lib/api-client";

describe("CompanyDetailView - Bloqueio doNotContact e Painel de IA", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("exibe badge NÃO CONTATAR e bloqueia preparação de rascunho de abordagem na IA", async () => {
    const blockedCompany = { ...DEMO_COMPANIES[0], doNotContact: true };

    vi.spyOn(apiClient, "getCompany").mockResolvedValue({ data: blockedCompany });
    vi.spyOn(apiClient, "listDeals").mockResolvedValue({
      data: DEMO_DEALS,
      pagination: { page: 1, pageSize: 100, total: 1 },
    });
    vi.spyOn(apiClient, "listEvidence").mockResolvedValue({
      data: DEMO_EVIDENCES,
      pagination: { page: 1, pageSize: 20, total: 1 },
    });
    vi.spyOn(apiClient, "listAnalyses").mockResolvedValue({
      data: [],
      pagination: { page: 1, pageSize: 20, total: 0 },
    });
    vi.spyOn(apiClient, "listActivities").mockResolvedValue({
      data: DEMO_ACTIVITIES,
      pagination: { page: 1, pageSize: 50, total: 1 },
    });
    vi.spyOn(apiClient, "listTasks").mockResolvedValue({
      data: DEMO_TASKS,
      pagination: { page: 1, pageSize: 50, total: 1 },
    });
    vi.spyOn(apiClient, "listProfiles").mockResolvedValue({
      data: DEMO_PROFILES,
      pagination: { page: 1, pageSize: 20, total: 1 },
    });

    const createAnalysisSpy = vi.spyOn(apiClient, "createAnalysis").mockResolvedValueOnce({
      data: {
        id: "88888888-8888-4888-8888-888888888801",
        workspaceId: blockedCompany.workspaceId,
        companyId: blockedCompany.id,
        prospectingProfileId: DEMO_PROFILES[0].id,
        evidenceIds: [DEMO_EVIDENCES[0].id],
        inputVersion: 1,
        provider: "openai",
        model: "gpt-4o-mini",
        createdAt: "2026-12-18T12:00:00.000Z",
        output: {
          verifiedFacts: [
            {
              statement: "Site exibe apenas telefone fixo.",
              evidenceId: DEMO_EVIDENCES[0].id,
              verificationStatus: "user_reported",
            },
          ],
          hypotheses: ["Atendimento manual pode gerar perda de leads."],
          unknowns: ["Volume mensal de pacientes."],
          fitReasons: ["Segmento compatível com o perfil."],
          needSignals: ["Ausência de agendamento online."],
          priority: "low",
          priorityReasons: ["Empresa marcada como Não contatar."],
          qualificationQuestions: [],
          outreachDraft: null,
        },
      },
    });

    render(<CompanyDetailView companyId={blockedCompany.id} />);

    await waitFor(() => {
      expect(screen.getByText("NÃO CONTATAR")).toBeInTheDocument();
    });

    expect(
      screen.getByText(/Preparação de abordagem bloqueada \(Não contatar\)/i)
    ).toBeInTheDocument();

    const outreachCheckbox = screen.getByRole("checkbox", {
      name: /Preparar rascunho de abordagem/i,
    });
    expect(outreachCheckbox).toBeDisabled();
    expect(outreachCheckbox).not.toBeChecked();

    const user = userEvent.setup();
    await user.click(screen.getByRole("checkbox", { name: /Confirmo que os dados/i }));
    await user.click(screen.getByRole("button", { name: /Executar análise por IA/i }));

    await waitFor(() => {
      expect(createAnalysisSpy).toHaveBeenCalledWith(
        blockedCompany.id,
        expect.objectContaining({
          prepareOutreachDraft: false,
          prospectingProfileId: DEMO_PROFILES[0].id,
          evidenceIds: [DEMO_EVIDENCES[0].id],
        })
      );
      expect(screen.getByText("Informado pelo usuário")).toBeInTheDocument();
    });
  });
});
