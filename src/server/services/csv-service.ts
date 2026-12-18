import crypto from "node:crypto";
import {
  CreateCompanySchema,
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  neutralizeSpreadsheetFormula,
  type Company,
  type CsvColumnField,
  type CsvColumnMapping,
  type ImportConfirmDto,
  type ImportConfirmRequest,
  type ImportPreviewDto,
  type ImportPreviewRequest,
  type ImportPreviewRow,
} from "@/contracts";
import { AppError } from "@/server/http/errors";
import type { CrmRepository } from "@/server/repositories/crm-repository";

const NormalizedCsvCompanySchema = CreateCompanySchema.omit({
  allowDuplicateCreation: true,
});

const HEADER_ALIASES: Record<string, CsvColumnField> = {
  name: "name",
  nome: "name",
  empresa: "name",
  razao_social: "name",
  segment: "segment",
  segmento: "segment",
  nicho: "segment",
  categoria: "segment",
  city: "city",
  cidade: "city",
  municipio: "city",
  district: "district",
  bairro: "district",
  website: "website",
  site: "website",
  url: "website",
  instagram: "instagram",
  ig: "instagram",
  businessemail: "businessEmail",
  business_email: "businessEmail",
  email: "businessEmail",
  "e-mail": "businessEmail",
  businessphone: "businessPhone",
  business_phone: "businessPhone",
  telefone: "businessPhone",
  celular: "businessPhone",
  whatsapp: "businessPhone",
  fone: "businessPhone",
  sourceurl: "sourceUrl",
  source_url: "sourceUrl",
  origem: "sourceUrl",
  fonte: "sourceUrl",
  notes: "notes",
  observacoes: "notes",
  notas: "notes",
};

function detectDelimiter(headerLine: string): "," | ";" {
  let commas = 0;
  let semis = 0;
  let inQuotes = false;
  for (const ch of headerLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === ",") commas += 1;
      else if (ch === ";") semis += 1;
    }
  }
  return semis > commas ? ";" : ",";
}

export function parseCsvMatrix(rawCsv: string): string[][] {
  const cleaned = rawCsv.replace(/^\uFEFF/, "");
  const firstLineEnd = cleaned.search(/\r?\n/);
  const firstLine = firstLineEnd === -1 ? cleaned : cleaned.slice(0, firstLineEnd);
  const delimiter = detectDelimiter(firstLine);

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

function buildAutoMapping(headers: string[], explicit?: CsvColumnMapping): CsvColumnMapping {
  const mapping: Partial<CsvColumnMapping> = {};

  for (const header of headers) {
    const key = header.trim().toLowerCase().replace(/\s+/g, "_");
    const alias = HEADER_ALIASES[key];
    if (alias && !mapping[alias]) {
      mapping[alias] = header;
    }
  }

  if (explicit) {
    for (const [field, header] of Object.entries(explicit)) {
      if (header) {
        mapping[field as CsvColumnField] = header;
      }
    }
  }

  return mapping as CsvColumnMapping;
}

export async function previewCsvImport(
  repo: CrmRepository,
  workspaceId: string,
  input: ImportPreviewRequest
): Promise<ImportPreviewDto> {
  const byteSize = new TextEncoder().encode(input.csvText).length;
  if (byteSize > MAX_CSV_BYTES) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Arquivo CSV excede o limite de 1 MB."
    );
  }

  const matrix = parseCsvMatrix(input.csvText);
  if (matrix.length < 2) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "O arquivo CSV deve conter cabeçalho e ao menos uma linha de dados."
    );
  }

  const headers = matrix[0];
  const dataRows = matrix.slice(1);

  if (dataRows.length > MAX_CSV_ROWS) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      `Arquivo CSV excede o limite máximo de ${MAX_CSV_ROWS} linhas.`
    );
  }

  const appliedMapping = buildAutoMapping(headers, input.mapping);
  const contentHash = crypto
    .createHash("sha256")
    .update(input.csvText)
    .update("\n--mapping--\n")
    .update(JSON.stringify(appliedMapping))
    .digest("hex");

  const previewRows: ImportPreviewRow[] = [];
  let validRows = 0;
  let invalidRows = 0;
  let conflictRows = 0;

  for (let idx = 0; idx < dataRows.length; idx += 1) {
    const cells = dataRows[idx];
    const raw: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      raw[headers[c]] = cells[c] ?? "";
    }

    const pick = (field: CsvColumnField): string | undefined => {
      const headerName = appliedMapping[field];
      if (!headerName) return undefined;
      const val = raw[headerName]?.trim();
      return val ? val : undefined;
    };

    const candidateObj = {
      name: pick("name") ?? "",
      segment: pick("segment") ?? "",
      city: pick("city") ?? "",
      district: pick("district") ?? null,
      website: pick("website") ?? null,
      instagram: pick("instagram") ?? null,
      businessEmail: pick("businessEmail") ?? null,
      businessPhone: pick("businessPhone") ?? null,
      sourceUrl: pick("sourceUrl") ?? null,
      notes: pick("notes") ?? "",
    };

    const parsed = NormalizedCsvCompanySchema.safeParse(candidateObj);
    if (!parsed.success) {
      invalidRows += 1;
      previewRows.push({
        rowNumber: idx + 1,
        raw,
        normalized: null,
        errors: parsed.error.issues.map((i) => i.message),
        conflictCandidate: null,
      });
      continue;
    }

    const duplicates = await repo.findDuplicateCandidates(workspaceId, {
      website: parsed.data.website,
      businessEmail: parsed.data.businessEmail,
      businessPhone: parsed.data.businessPhone,
    });

    const firstDup = duplicates[0] ?? null;
    if (firstDup) {
      conflictRows += 1;
    }
    validRows += 1;

    previewRows.push({
      rowNumber: idx + 1,
      raw,
      normalized: parsed.data,
      errors: [],
      conflictCandidate: firstDup
        ? {
            existingCompanyId: firstDup.companyId,
            existingCompanyName: firstDup.companyName,
            reasons: firstDup.reasons,
          }
        : null,
    });
  }

  const previewId = crypto.randomUUID();
  const dto: ImportPreviewDto = {
    previewId,
    contentHash,
    fileName: input.fileName,
    headers,
    appliedMapping,
    summary: {
      totalRows: dataRows.length,
      validRows,
      invalidRows,
      conflictRows,
    },
    rows: previewRows,
  };

  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
  await repo.createImportPreviewSession(workspaceId, contentHash, dto, expiresAt);

  return dto;
}

export async function confirmCsvImport(
  repo: CrmRepository,
  workspaceId: string,
  input: ImportConfirmRequest
): Promise<ImportConfirmDto> {
  const existingByIdempotency = await repo.findImportBatchByIdempotencyKey(
    workspaceId,
    input.idempotencyKey
  );
  if (existingByIdempotency) {
    return {
      batchId: existingByIdempotency.id,
      createdCount: existingByIdempotency.createdCount,
      updatedCount: existingByIdempotency.updatedCount,
      skippedCount: existingByIdempotency.skippedCount,
    };
  }

  const existingByHash = await repo.findImportBatchByHash(workspaceId, input.contentHash);
  if (existingByHash) {
    throw new AppError(
      409,
      "CONFLICT",
      "Este arquivo CSV já foi importado anteriormente neste workspace."
    );
  }

  const session = await repo.getImportPreviewSession(workspaceId, input.previewId);
  if (!session) {
    throw new AppError(404, "NOT_FOUND", "Sessão de prévia de importação não encontrada.");
  }

  if (session.contentHash !== input.contentHash) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "O hash do arquivo CSV não corresponde à prévia selecionada."
    );
  }

  if (new Date(session.expiresAt).getTime() < Date.now()) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "A prévia de importação expirou. Envie o arquivo novamente."
    );
  }

  return repo.executeImportBatch({
    workspaceId,
    contentHash: input.contentHash,
    idempotencyKey: input.idempotencyKey,
    preview: session.payload,
    conflictDecisions: input.conflictDecisions,
  });
}

function escapeCsvCell(raw: string | null | undefined): string {
  const safe = neutralizeSpreadsheetFormula(raw);
  if (/[",\r\n;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportCompaniesToCsv(companies: Company[]): string {
  const headers = [
    "id",
    "name",
    "segment",
    "city",
    "district",
    "website",
    "instagram",
    "businessEmail",
    "businessPhone",
    "sourceUrl",
    "doNotContact",
    "archivedAt",
    "notes",
    "createdAt",
  ];

  const lines = [headers.join(",")];

  for (const c of companies) {
    const row = [
      c.id,
      c.name,
      c.segment,
      c.city,
      c.district,
      c.website,
      c.instagram,
      c.businessEmail,
      c.businessPhone,
      c.sourceUrl,
      c.doNotContact ? "true" : "false",
      c.archivedAt,
      c.notes,
      c.createdAt,
    ].map(escapeCsvCell);

    lines.push(row.join(","));
  }

  return lines.join("\r\n");
}
