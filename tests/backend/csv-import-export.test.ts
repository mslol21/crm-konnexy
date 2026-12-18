import { describe, expect, it } from "vitest";
import { DEMO_WORKSPACE, MAX_CSV_BYTES, MAX_CSV_ROWS } from "@/contracts";
import { DemoMemoryCrmRepository } from "@/server/repositories/demo-memory-crm-repository";
import {
  confirmCsvImport,
  exportCompaniesToCsv,
  previewCsvImport,
} from "@/server/services/csv-service";

describe("CSV Import Preview/Confirm and Safe Export", () => {
  it("rejects CSV larger than 1 MB with 422 VALIDATION_ERROR", async () => {
    const repo = new DemoMemoryCrmRepository();
    const oversized = "name,segment,city\n" + "a".repeat(MAX_CSV_BYTES + 10);

    await expect(
      previewCsvImport(repo, DEMO_WORKSPACE.id, {
        fileName: "big.csv",
        csvText: oversized,
      })
    ).rejects.toMatchObject({ status: 422, code: "VALIDATION_ERROR" });
  });

  it("rejects CSV with more than 1,000 data rows with 422 VALIDATION_ERROR", async () => {
    const repo = new DemoMemoryCrmRepository();
    const lines = ["name,segment,city"];
    for (let i = 0; i < MAX_CSV_ROWS + 1; i += 1) {
      lines.push(`Empresa ${i},Saúde,São Paulo`);
    }

    await expect(
      previewCsvImport(repo, DEMO_WORKSPACE.id, {
        fileName: "many.csv",
        csvText: lines.join("\n"),
      })
    ).rejects.toMatchObject({ status: 422, code: "VALIDATION_ERROR" });
  });

  it("detects duplicates by normalized domain/email/phone, never by name alone, and blocks re-import (409)", async () => {
    const repo = new DemoMemoryCrmRepository();

    // DEMO_COMPANIES[0] has website "https://sorriso-demo.example.com" and name "[DEMO] Sorriso Paulista Odontologia"
    const csvText = [
      "name,segment,city,website,businessEmail,businessPhone",
      // Same domain (without https/www) -> conflict!
      "Outro Nome Qualquer,Odontologia,São Paulo,www.sorriso-demo.example.com/contato,,",
      // Similar name, NO matching domain/email/phone -> NOT a duplicate!
      "Sorriso Paulista Odontologia Filial 2,Odontologia,Campinas,https://filial2.example.com,,",
    ].join("\n");

    const preview = await previewCsvImport(repo, DEMO_WORKSPACE.id, {
      fileName: "leads.csv",
      csvText,
    });

    expect(preview.summary.totalRows).toBe(2);
    expect(preview.summary.conflictRows).toBe(1);
    expect(preview.rows[0].conflictCandidate?.reasons).toContain("domain");
    expect(preview.rows[1].conflictCandidate).toBeNull();

    const confirm1 = await confirmCsvImport(repo, DEMO_WORKSPACE.id, {
      previewId: preview.previewId,
      contentHash: preview.contentHash,
      idempotencyKey: "import-idem-key-0001",
      conflictDecisions: { "1": "skip" },
    });

    expect(confirm1.createdCount).toBe(1);
    expect(confirm1.skippedCount).toBe(1);

    // Same idempotencyKey returns cached batch result
    const confirmIdem = await confirmCsvImport(repo, DEMO_WORKSPACE.id, {
      previewId: preview.previewId,
      contentHash: preview.contentHash,
      idempotencyKey: "import-idem-key-0001",
      conflictDecisions: { "1": "skip" },
    });
    expect(confirmIdem.batchId).toBe(confirm1.batchId);

    // Different idempotencyKey with same contentHash -> 409 CONFLICT
    await expect(
      confirmCsvImport(repo, DEMO_WORKSPACE.id, {
        previewId: preview.previewId,
        contentHash: preview.contentHash,
        idempotencyKey: "import-idem-key-0002",
        conflictDecisions: { "1": "skip" },
      })
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
  });

  it("neutralizes spreadsheet formulas in exported CSV", async () => {
    const repo = new DemoMemoryCrmRepository();
    await repo.createCompany(DEMO_WORKSPACE.id, {
      name: "=CMD|' /C calc'!A0",
      segment: "+SUM(1,2)",
      city: "-1+1",
      notes: "@HYPERLINK(\"http://evil.example\")",
      allowDuplicateCreation: false,
    });

    const companies = await repo.listAllCompaniesForExport(DEMO_WORKSPACE.id, false);
    const csv = exportCompaniesToCsv(companies);

    expect(csv).toContain("'=CMD|' /C calc'!A0");
    expect(csv).toContain("'+SUM(1,2)");
    expect(csv).toContain("'-1+1");
    expect(csv).toContain("'@HYPERLINK(");
  });
});
