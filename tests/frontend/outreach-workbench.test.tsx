import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OutreachWorkbench } from "@/components/companies/OutreachWorkbench";
import { DEMO_COMPANIES } from "@/contracts";
import { apiClient } from "@/lib/api-client";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Abordagem assistida", () => {
  it("copiar não registra contato; exige confirmação do contato realizado", async () => {
    const company = { ...DEMO_COMPANIES[0], doNotContact: false, archivedAt: null };
    const activity = { id: "33333333-3333-4333-8333-333333333333", workspaceId: company.workspaceId, companyId: company.id, dealId: null, kind: "contact_attempt" as const, note: "Contato confirmado", occurredAt: "2026-12-18T15:00:00.000Z" };
    const create = vi.spyOn(apiClient, "createActivity").mockResolvedValue({ data: activity });
    const changed = vi.fn();
    const user = userEvent.setup();
    render(<OutreachWorkbench company={company} deals={[]} onActivityCreated={changed} onTaskCreated={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Registrar tentativa de contato" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Copiar mensagem" }));
    expect(create).not.toHaveBeenCalled();
    await user.click(screen.getByRole("checkbox", { name: /Já enviei ou realizei esta abordagem/ }));
    await user.click(screen.getByRole("button", { name: "Registrar tentativa de contato" }));
    await waitFor(() => expect(changed).toHaveBeenCalledWith(activity));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ companyId: company.id, kind: "contact_attempt" }));
  });

  it("empresa Não contatar não permite preparar mensagem nem agendar abordagem", () => {
    render(<OutreachWorkbench company={{ ...DEMO_COMPANIES[0], doNotContact: true }} deals={[]} onActivityCreated={vi.fn()} onTaskCreated={vi.fn()} />);
    expect(screen.getByText(/Contato bloqueado:/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copiar mensagem" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Agendar retorno" })).not.toBeInTheDocument();
  });
});
