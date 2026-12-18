import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "@/components/layout/AppShell";
import { apiClient } from "@/lib/api-client";

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/empresas",
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

describe("AppShell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renderiza links de navegação, banner demo e executa logout em modo demonstração", async () => {
    const demoSessionSpy = vi
      .spyOn(apiClient, "demoSession")
      .mockResolvedValueOnce({
        data: {
          demoMode: true,
          authConfigured: false,
          dbConfigured: false,
          aiConfigured: false,
          blockers: [],
          authenticated: false,
          user: null,
          workspace: null,
        },
      });

    render(
      <AppShell
        user={{ id: "u1", email: "demo@konnexy.local", name: "Proprietário Demo" }}
        workspace={{ id: "11111111-1111-4111-8111-111111111111", name: "Konnexy Interno [DEMO]" }}
        systemStatus={{
          demoMode: true,
          authConfigured: false,
          dbConfigured: false,
          aiConfigured: false,
          blockers: ["Sem banco configurado"],
        }}
      >
        <div>Conteúdo principal</div>
      </AppShell>
    );

    expect(screen.getByText("Pular para o conteúdo")).toHaveAttribute("href", "#conteudo-principal");
    expect(screen.getByText("MODO DEMONSTRAÇÃO LOCAL — DADOS FICTÍCIOS EM MEMÓRIA")).toBeInTheDocument();
    expect(screen.getByText("Sem banco configurado")).toBeInTheDocument();

    for (const label of [
      "Dashboard",
      "Perfis",
      "Empresas",
      "Funil",
      "Tarefas",
      "Histórico",
      "Importação CSV",
    ]) {
      expect(screen.getAllByRole("link", { name: label }).length).toBeGreaterThan(0);
    }

    const user = userEvent.setup();
    const logoutButtons = screen.getAllByRole("button", { name: /Sair/i });
    await user.click(logoutButtons[0]);

    await waitFor(() => {
      expect(demoSessionSpy).toHaveBeenCalledWith({ action: "logout" });
      expect(pushMock).toHaveBeenCalledWith("/login");
    });
  });

  it("chama signOutNeonAuth no logout quando demoMode é false", async () => {
    const signOutSpy = vi.spyOn(apiClient, "signOutNeonAuth").mockResolvedValueOnce();

    render(
      <AppShell
        user={{ id: "u1", email: "owner@konnexy.com.br", name: "Proprietário" }}
        workspace={{ id: "11111111-1111-4111-8111-111111111111", name: "Konnexy Interno" }}
        systemStatus={{
          demoMode: false,
          authConfigured: true,
          dbConfigured: true,
          aiConfigured: true,
          blockers: [],
        }}
      >
        <div>OK</div>
      </AppShell>
    );

    expect(
      screen.queryByText("MODO DEMONSTRAÇÃO LOCAL — DADOS FICTÍCIOS EM MEMÓRIA")
    ).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: /Sair/i })[0]);

    await waitFor(() => {
      expect(signOutSpy).toHaveBeenCalledTimes(1);
      expect(pushMock).toHaveBeenCalledWith("/login");
    });
  });
});
