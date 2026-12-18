"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Download, Upload } from "lucide-react";
import {
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  type CsvColumnField,
  type CsvColumnMapping,
  type ImportConfirmDto,
  type ImportConflictDecision,
  type ImportPreviewDto,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import {
  downloadCsvContent,
  generateIdempotencyKey,
  safeCsvPreviewCell,
} from "@/components/utils/helpers";

const CSV_FIELDS: Array<{ field: CsvColumnField; label: string; required?: boolean }> = [
  { field: "name", label: "Nome da empresa", required: true },
  { field: "segment", label: "Segmento", required: true },
  { field: "city", label: "Cidade", required: true },
  { field: "district", label: "Bairro / Região" },
  { field: "website", label: "Site" },
  { field: "instagram", label: "Instagram" },
  { field: "businessEmail", label: "E-mail comercial" },
  { field: "businessPhone", label: "Telefone comercial" },
  { field: "sourceUrl", label: "URL da fonte" },
  { field: "notes", label: "Observações" },
];

const CONFLICT_REASON_LABELS: Record<string, string> = {
  domain: "domínio",
  email: "e-mail",
  phone: "telefone",
};

function detectCsvHeaders(csvText: string): string[] {
  const firstLine = csvText.split(/\r?\n/).find((line) => line.trim().length > 0);
  if (!firstLine) return [];
  const delimiter = firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  return firstLine
    .split(delimiter)
    .map((h) => h.replace(/^"|"$/g, "").trim())
    .filter(Boolean);
}

export default function ImportacaoPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fileName, setFileName] = useState("empresas.csv");
  const [csvText, setCsvText] = useState("");
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Partial<Record<CsvColumnField, string>>>({});

  const [preview, setPreview] = useState<ImportPreviewDto | null>(null);
  const [conflictDecisions, setConflictDecisions] = useState<
    Record<string, ImportConflictDecision | "">
  >({});
  const [confirmResult, setConfirmResult] = useState<ImportConfirmDto | null>(null);

  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey("import"));

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_CSV_BYTES) {
      setError("O arquivo selecionado excede o limite de 1 MB.");
      return;
    }

    const text = await file.text();
    const linesCount = text.split(/\r?\n/).filter((l) => l.trim().length > 0).length - 1;
    if (linesCount > MAX_CSV_ROWS) {
      setError(`O arquivo excede o limite inicial de ${MAX_CSV_ROWS} linhas de dados.`);
      return;
    }

    setFileName(file.name);
    setCsvText(text);
    setDetectedHeaders(detectCsvHeaders(text));
    setConfirmResult(null);
  }

  function handleAdvanceToMapping() {
    setError(null);
    if (!csvText.trim()) {
      setError("Selecione um arquivo CSV ou cole o conteúdo CSV para continuar.");
      return;
    }
    const bytes = new TextEncoder().encode(csvText).length;
    if (bytes > MAX_CSV_BYTES) {
      setError("O conteúdo CSV excede o limite de 1 MB.");
      return;
    }
    const headers = detectCsvHeaders(csvText);
    setDetectedHeaders(headers);
    setStep(2);
  }

  async function handleGeneratePreview() {
    setError(null);
    setConfirmResult(null);
    setLoadingPreview(true);
    try {
      const cleanedMapping: Partial<CsvColumnMapping> = {};
      let hasAnyMapping = false;
      for (const { field } of CSV_FIELDS) {
        const val = mapping[field];
        if (val) {
          cleanedMapping[field] = val;
          hasAnyMapping = true;
        }
      }

      const res = await apiClient.previewImport({
        fileName: fileName.trim() || "empresas.csv",
        csvText,
        mapping: hasAnyMapping ? (cleanedMapping as CsvColumnMapping) : undefined,
      });

      setPreview(res.data);
      setMapping(res.data.appliedMapping ?? {});
      const initialDecisions: Record<string, ImportConflictDecision | ""> = {};
      for (const row of res.data.rows) {
        if (row.conflictCandidate) {
          initialDecisions[String(row.rowNumber)] = "";
        }
      }
      setConflictDecisions(initialDecisions);
      idempotencyKeyRef.current = generateIdempotencyKey("import");
      setStep(3);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível processar a prévia do CSV.");
      }
    } finally {
      setLoadingPreview(false);
    }
  }

  const conflictRows = preview?.rows.filter((r) => r.conflictCandidate !== null) ?? [];
  const hasUnresolvedConflicts = conflictRows.some(
    (r) => !conflictDecisions[String(r.rowNumber)]
  );

  async function handleConfirmImport() {
    if (!preview || confirming) return;
    setError(null);

    if (hasUnresolvedConflicts) {
      setError(
        "Selecione uma decisão para todas as linhas com conflito antes de confirmar a importação."
      );
      return;
    }

    const resolvedDecisions: Record<string, ImportConflictDecision> = {};
    for (const [rowKey, decision] of Object.entries(conflictDecisions)) {
      if (decision) {
        resolvedDecisions[rowKey] = decision;
      }
    }

    setConfirming(true);
    try {
      const res = await apiClient.confirmImport({
        previewId: preview.previewId,
        contentHash: preview.contentHash,
        idempotencyKey: idempotencyKeyRef.current,
        conflictDecisions: resolvedDecisions,
      });
      setConfirmResult(res.data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível confirmar a importação.");
      }
    } finally {
      setConfirming(false);
    }
  }

  async function handleExportCsv() {
    setExporting(true);
    setError(null);
    try {
      const csv = await apiClient.exportCompaniesCsv(false);
      downloadCsvContent(csv, `konnexy-empresas-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível exportar o CSV.");
      }
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Importação e Exportação CSV</h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Fluxo em 3 passos com validação no servidor, mapeamento de colunas e tratamento explícito de duplicatas (até 1 MB e 1.000 linhas).
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={exporting}
          className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{exporting ? "Exportando..." : "Exportar empresas CSV"}</span>
        </button>
      </div>

      {/* Indicador de passos */}
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Etapas da importação">
        {[
          { num: 1, title: "1. Arquivo CSV" },
          { num: 2, title: "2. Mapeamento de colunas" },
          { num: 3, title: "3. Prévia e conflitos" },
        ].map((item) => (
          <li
            key={item.num}
            className={`rounded-md border px-4 py-2.5 text-sm font-semibold ${
              step === item.num
                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {item.title}
          </li>
        ))}
      </ol>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {confirmResult ? (
        <AlertBanner
          variant="success"
          title="Importação concluída"
          message={`Criadas: ${confirmResult.createdCount} • Atualizadas: ${confirmResult.updatedCount} • Ignoradas: ${confirmResult.skippedCount}`}
        />
      ) : null}

      {/* Passo 1: Leitura do CSV */}
      {step === 1 ? (
        <section className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div>
            <label htmlFor="csv-file" className="block text-sm font-semibold text-[var(--text-primary)]">
              Selecionar arquivo .csv (máx. 1 MB / 1.000 linhas)
            </label>
            <input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="mt-2 block w-full text-sm text-[var(--text-secondary)] file:mr-3 file:rounded-md file:border file:border-[var(--border-subtle)] file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="csv-text" className="block text-sm font-semibold text-[var(--text-primary)]">
              Ou cole o conteúdo CSV abaixo
            </label>
            <textarea
              id="csv-text"
              rows={8}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setDetectedHeaders(detectCsvHeaders(e.target.value));
              }}
              placeholder={"name,segment,city,website,businessEmail,businessPhone\nClínica Exemplo,Odontologia,São Paulo,https://exemplo.com.br,contato@exemplo.com.br,(11) 99999-0000"}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white p-3 font-mono text-xs"
            />
          </div>

          <button
            type="button"
            onClick={handleAdvanceToMapping}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Continuar para mapeamento</span>
          </button>
        </section>
      ) : null}

      {/* Passo 2: Mapeamento de colunas */}
      {step === 2 ? (
        <section className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Mapeamento de colunas ({fileName})
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Associe as colunas detectadas no seu CSV aos campos do CRM (campos não mapeados usam detecção automática do servidor quando aplicável).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CSV_FIELDS.map(({ field, label, required }) => (
              <div key={field}>
                <label
                  htmlFor={`map-${field}`}
                  className="block text-xs font-semibold text-[var(--text-primary)]"
                >
                  {label} {required ? <span className="text-red-700">*</span> : null}
                </label>
                <select
                  id={`map-${field}`}
                  value={mapping[field] ?? ""}
                  onChange={(e) =>
                    setMapping((prev) => ({
                      ...prev,
                      [field]: e.target.value || undefined,
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">Detecção automática / Não mapear</option>
                  {detectedHeaders.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={handleGeneratePreview}
              disabled={loadingPreview}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {loadingPreview ? "Processando prévia..." : "Gerar prévia"}
            </button>
          </div>
        </section>
      ) : null}

      {/* Passo 3: Prévia e decisão de conflitos */}
      {step === 3 && preview ? (
        <section className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Prévia da importação — {preview.fileName}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Total: {preview.summary.totalRows} • Válidas: {preview.summary.validRows} • Com erro:{" "}
                {preview.summary.invalidRows} • Conflitos: {preview.summary.conflictRows}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-medium"
            >
              Ajustar mapeamento
            </button>
          </div>

          {conflictRows.length > 0 ? (
            <AlertBanner
              variant="warning"
              title="Decisão obrigatória para conflitos"
              message="Nenhuma empresa existente será sobrescrita silenciosamente. Escolha uma ação para cada linha com conflito detectado por domínio, e-mail ou telefone."
            />
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] uppercase text-[var(--text-secondary)]">
                  <th className="py-2 pr-3 font-semibold">Linha</th>
                  <th className="py-2 pr-3 font-semibold">Empresa</th>
                  <th className="py-2 pr-3 font-semibold">Segmento / Cidade</th>
                  <th className="py-2 pr-3 font-semibold">Validação</th>
                  <th className="py-2 font-semibold">Conflito / Decisão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {preview.rows.map((row) => {
                  const rowKey = String(row.rowNumber);
                  const hasErrors = row.errors.length > 0;
                  const conflict = row.conflictCandidate;
                  return (
                    <tr
                      key={row.rowNumber}
                      className={
                        hasErrors
                          ? "bg-red-50/70"
                          : conflict
                            ? "bg-amber-50/70"
                            : ""
                      }
                    >
                      <td className="py-2.5 pr-3 font-semibold">{row.rowNumber}</td>
                      <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                        {row.normalized?.name ?? safeCsvPreviewCell(row.raw.name) ?? "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-[var(--text-secondary)]">
                        {row.normalized
                          ? `${row.normalized.segment} • ${row.normalized.city}`
                          : "—"}
                      </td>
                      <td className="py-2.5 pr-3">
                        {hasErrors ? (
                          <ul className="list-disc pl-4 text-red-800">
                            {row.errors.map((err, i) => (
                              <li key={`${i}-${err}`}>{err}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="font-medium text-emerald-800">Válida</span>
                        )}
                      </td>
                      <td className="py-2.5">
                        {conflict ? (
                          <div className="space-y-1.5">
                            <p className="font-medium text-amber-950">
                              Possível duplicata com{" "}
                              <strong>{conflict.existingCompanyName}</strong> (
                              {conflict.reasons
                                .map((r) => CONFLICT_REASON_LABELS[r] ?? r)
                                .join(", ")}
                              )
                            </p>
                            <label htmlFor={`conflict-${rowKey}`} className="sr-only">
                              Decisão para linha {row.rowNumber}
                            </label>
                            <select
                              id={`conflict-${rowKey}`}
                              required
                              value={conflictDecisions[rowKey] ?? ""}
                              onChange={(e) =>
                                setConflictDecisions((prev) => ({
                                  ...prev,
                                  [rowKey]: e.target.value as ImportConflictDecision | "",
                                }))
                              }
                              className="w-full max-w-xs rounded border border-amber-400 bg-white px-2 py-1 text-xs font-medium"
                            >
                              <option value="">Selecione uma decisão...</option>
                              <option value="skip">Ignorar linha (skip)</option>
                              <option value="create_anyway">Criar nova mesmo assim</option>
                              <option value="merge_empty_fields">
                                Mesclar apenas campos vazios
                              </option>
                            </select>
                          </div>
                        ) : (
                          <span className="text-[var(--text-secondary)]">Sem conflito</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setPreview(null);
                setConfirmResult(null);
              }}
              className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium"
            >
              Nova importação
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={confirming || Boolean(confirmResult) || hasUnresolvedConflicts}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {confirming ? "Importando..." : "Confirmar importação"}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
