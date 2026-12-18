import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DealStageModal } from "@/components/deals/DealStageModal";
import { DEMO_DEALS } from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";

describe("DealStageModal", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("exige confirmedNeedNote ao mover para Qualificado", async () => {
    const updateSpy = vi.spyOn(apiClient, "updateDeal").mockResolvedValueOnce({
      data: { ...DEMO_DEALS[0], stage: "qualified", version: 2 },
    });
    const onUpdated = vi.fn();

    render(
      <DealStageModal
        deal={DEMO_DEALS[0]}
        targetStage="qualified"
        open={true}
        onClose={vi.fn()}
        onUpdated={onUpdated}
        onReloadRequired={vi.fn()}
      />
    );

    const user = userEvent.setup();
    const input = screen.getByLabelText(/Necessidade confirmada/i);
    await user.type(input, "Precisam de agendamento online imediato.");
    await user.click(screen.getByRole("button", { name: /Confirmar Qualificado/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(DEMO_DEALS[0].id, {
        version: DEMO_DEALS[0].version,
        stage: "qualified",
        confirmedNeedNote: "Precisam de agendamento online imediato.",
      });
      expect(onUpdated).toHaveBeenCalled();
    });
  });

  it("exige agreedValueCents em reais ao mover para Ganho", async () => {
    const updateSpy = vi.spyOn(apiClient, "updateDeal").mockResolvedValueOnce({
      data: { ...DEMO_DEALS[0], stage: "won", version: 2 },
    });

    render(
      <DealStageModal
        deal={{ ...DEMO_DEALS[0], estimatedValueCents: null }}
        targetStage="won"
        open={true}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
        onReloadRequired={vi.fn()}
      />
    );

    const user = userEvent.setup();
    const input = screen.getByLabelText(/Valor acordado/i);
    await user.clear(input);
    await user.type(input, "5.250,50");
    await user.click(screen.getByRole("button", { name: /Confirmar Ganho/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(DEMO_DEALS[0].id, {
        version: DEMO_DEALS[0].version,
        stage: "won",
        agreedValueCents: 525050,
      });
    });
  });

  it("exige lostReason ao mover para Perdido e trata conflito 409", async () => {
    vi.spyOn(apiClient, "updateDeal").mockRejectedValueOnce(
      new ApiClientError(409, "CONFLICT", "Versão desatualizada")
    );
    const onReloadRequired = vi.fn();

    render(
      <DealStageModal
        deal={DEMO_DEALS[0]}
        targetStage="lost"
        open={true}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
        onReloadRequired={onReloadRequired}
      />
    );

    const user = userEvent.setup();
    const input = screen.getByLabelText(/Motivo da perda/i);
    await user.type(input, "Sem orçamento no momento");
    await user.click(screen.getByRole("button", { name: /Confirmar Perdido/i }));

    await waitFor(() => {
      expect(screen.getByText(/Conflito de versão \(409\)/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Recarregar versão atual/i }));
    expect(onReloadRequired).toHaveBeenCalledTimes(1);
  });
});
