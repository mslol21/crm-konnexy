import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ImportacaoPage from "@/app/(protected)/importacao/page";
import { apiClient } from "@/lib/api-client";

describe("ImportacaoPage - Fluxo CSV e decisão obrigatória de conflito", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("exige decisão explícita de conflito antes de confirmar importação", async () => {
    vi.spyOn(apiClient, "previewImport").mockResolvedValueOnce({
      data: {
        previewId: "99999999-9999-4999-8999-999999999901",
        contentHash: "a".repeat(64),
        fileName: "empresas.csv",
        headers: ["name", "segment", "city", "website"],
        appliedMapping: {
          name: "name",
          segment: "segment",
          city: "city",
          district: undefined,
          website: "website",
          instagram: undefined,
          businessEmail: undefined,
          businessPhone: undefined,
          sourceUrl: undefined,
          notes: undefined,
        },
        summary: {
          totalRows: 1,
          validRows: 1,
          invalidRows: 0,
          conflictRows: 1,
        },
        rows: [
          {
            rowNumber: 1,
            raw: {
              name: "Sorriso Paulista",
              segment: "Odontologia",
              city: "São Paulo",
              website: "https://sorriso-demo.example.com",
            },
            normalized: {
              name: "Sorriso Paulista",
              segment: "Odontologia",
              city: "São Paulo",
              website: "https://sorriso-demo.example.com",
              notes: "",
            },
            errors: [],
            conflictCandidate: {
              existingCompanyId: "33333333-3333-4333-8333-333333333301",
              existingCompanyName: "[DEMO] Sorriso Paulista Odontologia",
              reasons: ["domain"],
            },
          },
        ],
      },
    });

    const confirmSpy = vi.spyOn(apiClient, "confirmImport").mockResolvedValueOnce({
      data: {
        batchId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        createdCount: 0,
        updatedCount: 1,
        skippedCount: 0,
      },
    });

    render(<ImportacaoPage />);

    const user = userEvent.setup();
    const csvTextarea = screen.getByLabelText(/Ou cole o conteúdo CSV abaixo/i);
    fireEvent.change(csvTextarea, {
      target: {
        value:
          "name,segment,city,website\nSorriso Paulista,Odontologia,São Paulo,https://sorriso-demo.example.com",
      },
    });

    await user.click(screen.getByRole("button", { name: /Continuar para mapeamento/i }));
    await user.click(screen.getByRole("button", { name: /Gerar prévia/i }));

    await waitFor(() => {
      expect(screen.getByText(/Decisão obrigatória para conflitos/i)).toBeInTheDocument();
    });

    const confirmBtn = screen.getByRole("button", { name: /Confirmar importação/i });
    expect(confirmBtn).toBeDisabled();

    const conflictSelect = screen.getByLabelText(/Decisão para linha 1/i);
    await user.selectOptions(conflictSelect, "merge_empty_fields");

    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          previewId: "99999999-9999-4999-8999-999999999901",
          conflictDecisions: { "1": "merge_empty_fields" },
        })
      );
      expect(screen.getByText(/Importação concluída/i)).toBeInTheDocument();
    });
  });
});
