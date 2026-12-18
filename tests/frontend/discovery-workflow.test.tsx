import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EncontrarClientesPage from "@/app/(protected)/encontrar-clientes/page";
import { discoveryClient } from "@/lib/discovery-client";
import type { DiscoverySearchResult } from "@/contracts/discovery";

const result: DiscoverySearchResult = {
  id: "11111111-1111-4111-8111-111111111111", input: { region: "guaianases", segment: "petshop", service: "website" },
  observedAt: "2026-12-18T15:00:00.000Z", expiresAt: "2026-12-25T15:00:00.000Z", cached: false,
  attribution: "OpenStreetMap", coverageNote: "Cobertura incompleta. Confirme os dados.",
  candidates: [{ id: "node/123", name: "Pet Teste", segment: "Petshops", city: "São Paulo", district: null,
    website: "javascript:alert(1)", instagram: null, businessPhone: null, sourceUrl: "https://www.openstreetmap.org/node/123",
    observedAt: "2026-12-18T15:00:00.000Z", address: null, priority: "research", reasons: ["Segmento selecionado"],
    checks: ["Confirmar contato comercial"], draft: "Olá, equipe! Posso conversar com o responsável?" }],
};

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Descoberta de empresas", () => {
  it("exige seleção e salva os IDs da pesquisa, sem reenviar cadastro do cliente", async () => {
    vi.spyOn(discoveryClient, "search").mockResolvedValue(result);
    const save = vi.spyOn(discoveryClient, "save").mockResolvedValue({ saved: [{ candidateId: "node/123", companyId: "22222222-2222-4222-8222-222222222222", created: true }] });
    const user = userEvent.setup();
    render(<EncontrarClientesPage />);
    await user.click(screen.getByRole("button", { name: "Buscar empresas" }));
    expect(await screen.findByText("Pet Teste")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Site informado" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar 0 selecionada(s)" })).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: "Selecionar Pet Teste" }));
    await user.click(screen.getByRole("button", { name: "Salvar 1 selecionada(s)" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ searchId: result.id, candidateIds: ["node/123"] }));
    expect(await screen.findByRole("link", { name: /Já está no CRM/ })).toHaveAttribute("href", "/empresas/22222222-2222-4222-8222-222222222222");
  });

  it("mostra erro de fonte e mantém alternativas reais sem inventar resultados", async () => {
    vi.spyOn(discoveryClient, "search").mockRejectedValue(new Error("Fonte pública temporariamente indisponível."));
    const user = userEvent.setup();
    render(<EncontrarClientesPage />);
    await user.click(screen.getByRole("button", { name: "Buscar empresas" }));
    expect(await screen.findByText("Fonte pública temporariamente indisponível.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cadastro manual" })).toHaveAttribute("href", "/empresas");
    expect(screen.getByRole("link", { name: "Abrir pesquisa no Maps" })).toHaveAttribute("target", "_blank");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
