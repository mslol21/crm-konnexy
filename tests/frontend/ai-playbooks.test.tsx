import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CompanyAiPanel } from "@/components/companies/CompanyAiPanel";
import {
  DEMO_COMPANIES,
  DEMO_EVIDENCES,
  DEMO_PROFILES,
} from "@/contracts";
import { apiClient } from "@/lib/api-client";

describe("CompanyAiPanel - Playbooks MIT (Marketing Skills + Claude Ads)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("permite escolher playbook, envia playbookId e renderiza matriz de controles, ganhos rápidos e ângulos", async () => {
    const createAnalysisSpy = vi.spyOn(apiClient, "createAnalysis").mockResolvedValueOnce({
      data: {
        id: "88888888-8888-4888-8888-888888888899",
        workspaceId: DEMO_COMPANIES[0].workspaceId,
        companyId: DEMO_COMPANIES[0].id,
        prospectingProfileId: DEMO_PROFILES[0].id,
        evidenceIds: [DEMO_EVIDENCES[0].id],
        inputVersion: 1,
        provider: "vercel-gateway",
        model: "nvidia/nemotron-3.5-lightning-free",
        createdAt: "2026-12-18T16:00:00.000Z",
        output: {
          playbookId: "paid_ads_tracking",
          prospectingBranch: "local_smb",
          verifiedFacts: [
            {
              statement: "Página inicial exibe apenas telefone fixo.",
              evidenceId: DEMO_EVIDENCES[0].id,
              verificationStatus: "user_reported",
            },
          ],
          hypotheses: ["Tráfego pago pode estar chegando sem rastreamento de agendamento."],
          unknowns: ["Valor investido em Google Ads."],
          fitReasons: ["Perfil focado em agendamento e conversão."],
          needSignals: ["Ausência de CTA de agendamento online."],
          priority: "high",
          priorityReasons: ["Lacuna clara na conversão da página de destino."],
          qualificationQuestions: ["Vocês já rodam anúncios para essa página?"],
          auditChecklist: [
            {
              domain: "tracking",
              control: "Conversão confirmada vs clique",
              status: "unchecked",
              detail: "Não há evidência de disparo de conversão na página de obrigado.",
              evidenceId: null,
            },
            {
              domain: "cro",
              control: "CTA principal acima da dobra",
              status: "gap_observed",
              detail: "Apenas telefone fixo sem botão de agendamento.",
              evidenceId: DEMO_EVIDENCES[0].id,
            },
          ],
          quickWins: ["Adicionar botão de agendamento acima da dobra com UTM dedicado."],
          outreachAngles: ["Vi que a página inicial ainda depende de telefone fixo para agendar."],
          outreachDraft: "Olá! Notei que o site ainda concentra os agendamentos só no telefone fixo.",
        },
      },
    });

    const onCreated = vi.fn();
    render(
      <CompanyAiPanel
        company={DEMO_COMPANIES[0]}
        profiles={DEMO_PROFILES}
        evidences={DEMO_EVIDENCES}
        analyses={[]}
        onAnalysisCreated={onCreated}
      />
    );

    const user = userEvent.setup();
    const playbookSelect = screen.getByLabelText(/Playbook de Auditoria e Abordagem/i);
    await user.selectOptions(playbookSelect, "paid_ads_tracking");

    await user.click(screen.getByRole("checkbox", { name: /Confirmo que os dados/i }));
    await user.click(screen.getByRole("button", { name: /Executar análise por IA/i }));

    await waitFor(() => {
      expect(createAnalysisSpy).toHaveBeenCalledWith(
        DEMO_COMPANIES[0].id,
        expect.objectContaining({
          playbookId: "paid_ads_tracking",
          publicDataConfirmed: true,
        })
      );
      expect(onCreated).toHaveBeenCalledTimes(1);
    });

    // Simula re-render com a análise retornada na lista
    render(
      <CompanyAiPanel
        company={DEMO_COMPANIES[0]}
        profiles={DEMO_PROFILES}
        evidences={DEMO_EVIDENCES}
        analyses={[createAnalysisSpy.mock.results[0].value ? (await createAnalysisSpy.mock.results[0].value).data : neverThrow()]}
        onAnalysisCreated={onCreated}
      />
    );

    expect(screen.getByText(/Controles auditados nas evidências/i)).toBeInTheDocument();
    expect(screen.getByText(/Conversão confirmada vs clique/i)).toBeInTheDocument();
    expect(screen.getByText("Não verificado")).toBeInTheDocument();
    expect(screen.getByText("Lacuna observada")).toBeInTheDocument();
    expect(screen.getByText(/Ganhos rápidos sugeridos/i)).toBeInTheDocument();
    expect(screen.getByText(/Ângulos de abertura sugeridos/i)).toBeInTheDocument();
  });
});

function neverThrow(): never {
  throw new Error("Resultado inesperado");
}
