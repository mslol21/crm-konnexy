import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "@/app/(public)/login/page";
import { apiClient } from "@/lib/api-client";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
const status = { demoMode: false, authConfigured: true, dbConfigured: true, aiConfigured: false,
  blockers: [], authenticated: false, user: null, workspace: null };

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

describe("Login por código", () => {
  it("solicita código apenas após ação e só navega com sessão autorizada", async () => {
    vi.spyOn(apiClient, "getSession").mockResolvedValueOnce({ data: status }).mockResolvedValueOnce({
      data: { ...status, authenticated: true, user: { id: "owner", name: "Owner", email: "owner@example.com" },
        workspace: { id: "11111111-1111-4111-8111-111111111111", name: "CRM" } },
    });
    const post = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("{}", { status: 200 }));
    render(<LoginPage />);
    const user = userEvent.setup();
    const send = await screen.findByRole("button", { name: "Enviar código de acesso" });
    expect(post).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("E-mail"), "owner@example.com");
    await user.click(send);
    expect(post).toHaveBeenCalledWith("/api/auth/email-otp/send-verification-otp", expect.objectContaining({
      body: JSON.stringify({ email: "owner@example.com", type: "sign-in" }),
    }));
    await user.type(await screen.findByLabelText("Código de acesso"), "123456");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
  });

  it("exibe erro e não navega quando a sessão não tem acesso ao workspace", async () => {
    vi.spyOn(apiClient, "getSession").mockResolvedValue({ data: status });
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("{}", { status: 200 }));
    render(<LoginPage />);
    const user = userEvent.setup();
    await screen.findByRole("button", { name: "Enviar código de acesso" });
    await user.type(screen.getByLabelText("E-mail"), "owner@example.com");
    await user.click(screen.getByRole("button", { name: "Enviar código de acesso" }));
    await user.type(await screen.findByLabelText("Código de acesso"), "123456");
    await user.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText(/Não foi possível liberar o acesso ao CRM/)).toBeInTheDocument();
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});
