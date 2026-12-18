"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import {
  CreateCompanySchema,
  formatDateTimePtBr,
  type Company,
  type DuplicateCandidate,
  type PaginationMeta,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { Modal } from "@/components/ui/Modal";
import { PaginationControls } from "@/components/ui/PaginationControls";
import { EmptyState, LoadingState } from "@/components/ui/StateBlocks";
import { downloadCsvContent } from "@/components/utils/helpers";

const DUPLICATE_REASON_LABELS: Record<string, string> = {
  domain: "domínio",
  email: "e-mail",
  phone: "telefone",
};

export default function EmpresasPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtros
  const [q, setQ] = useState("");
  const [segment, setSegment] = useState("");
  const [city, setCity] = useState("");
  const [doNotContact, setDoNotContact] = useState<"" | "true" | "false">("");
  const [archived, setArchived] = useState<"active" | "archived" | "all">("active");
  const [page, setPage] = useState(1);

  // Exportação
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Modal de criação
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [newSegment, setNewSegment] = useState("");
  const [newCity, setNewCity] = useState("");
  const [district, setDistrict] = useState("");
  const [website, setWebsite] = useState("");
  const [instagram, setInstagram] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [duplicateAlert, setDuplicateAlert] = useState<DuplicateCandidate[] | null>(null);
  const [conflictAllowDuplicate, setConflictAllowDuplicate] = useState(false);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listCompanies({
        page,
        pageSize: 20,
        q: q.trim() || undefined,
        segment: segment.trim() || undefined,
        city: city.trim() || undefined,
        doNotContact: doNotContact || undefined,
        archived,
      });
      setCompanies(res.data);
      setPagination(res.pagination);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível carregar a lista de empresas.");
      }
    } finally {
      setLoading(false);
    }
  }, [page, q, segment, city, doNotContact, archived]);

  useEffect(() => {
    let active = true;
    apiClient
      .listCompanies({
        page,
        pageSize: 20,
        q: q.trim() || undefined,
        segment: segment.trim() || undefined,
        city: city.trim() || undefined,
        doNotContact: doNotContact || undefined,
        archived,
      })
      .then((res) => {
        if (!active) return;
        setCompanies(res.data);
        setPagination(res.pagination);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Não foi possível carregar a lista de empresas."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, q, segment, city, doNotContact, archived]);

  function handleFilterSubmit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    void loadCompanies();
  }

  async function handleExportCsv() {
    setExporting(true);
    setExportError(null);
    try {
      const csv = await apiClient.exportCompaniesCsv(archived !== "active");
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadCsvContent(csv, `konnexy-empresas-${dateTag}.csv`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setExportError(err.message);
      } else {
        setExportError("Não foi possível exportar o arquivo CSV.");
      }
    } finally {
      setExporting(false);
    }
  }

  function resetCreateForm() {
    setName("");
    setNewSegment("");
    setNewCity("");
    setDistrict("");
    setWebsite("");
    setInstagram("");
    setBusinessEmail("");
    setBusinessPhone("");
    setSourceUrl("");
    setNotes("");
    setFormError(null);
    setConflictAllowDuplicate(false);
  }

  async function submitCreateCompany(allowDuplicate: boolean) {
    setFormError(null);
    const payload = {
      name: name.trim(),
      segment: newSegment.trim(),
      city: newCity.trim(),
      district: district.trim() || null,
      website: website.trim() || null,
      instagram: instagram.trim() || null,
      businessEmail: businessEmail.trim() || null,
      businessPhone: businessPhone.trim() || null,
      sourceUrl: sourceUrl.trim() || null,
      notes: notes.trim(),
      allowDuplicateCreation: allowDuplicate,
    };

    const parsed = CreateCompanySchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Verifique os campos obrigatórios.");
      return;
    }

    setCreating(true);
    try {
      const res = await apiClient.createCompany(parsed.data);
      setCreateOpen(false);
      resetCreateForm();
      if (res.data.duplicateCandidates.length > 0) {
        setDuplicateAlert(res.data.duplicateCandidates);
      } else {
        setDuplicateAlert(null);
      }
      setPage(1);
      await loadCompanies();
    } catch (err) {
      if (err instanceof ApiClientError && (err.code === "DUPLICATE_CONFLICT" || err.status === 409)) {
        setConflictAllowDuplicate(true);
        setFormError(err.message);
      } else if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError("Não foi possível cadastrar a empresa.");
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Empresas</h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Base de empresas prospectadas, status de contato e acesso à ficha completa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-white px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exporting ? "Exportando..." : "Exportar CSV"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetCreateForm();
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nova empresa</span>
          </button>
        </div>
      </div>

      {exportError ? <AlertBanner variant="error" message={exportError} /> : null}

      {duplicateAlert && duplicateAlert.length > 0 ? (
        <AlertBanner
          variant="warning"
          title="Possíveis duplicatas detectadas no cadastro"
          message={`A empresa foi cadastrada, mas encontramos registros semelhantes por ${duplicateAlert
            .map(
              (c) =>
                `${c.companyName} (${c.reasons.map((r) => DUPLICATE_REASON_LABELS[r] ?? r).join(", ")})`
            )
            .join("; ")}.`}
          action={
            <button
              type="button"
              onClick={() => setDuplicateAlert(null)}
              className="rounded border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950"
            >
              Dispensar
            </button>
          }
        />
      ) : null}

      {/* Barra de filtros */}
      <form
        onSubmit={handleFilterSubmit}
        className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="lg:col-span-2">
          <label htmlFor="filter-q" className="block text-xs font-semibold text-[var(--text-secondary)]">
            Buscar
          </label>
          <div className="relative mt-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              id="filter-q"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nome, site ou e-mail..."
              className="w-full rounded-md border border-[var(--border-subtle)] bg-white py-1.5 pl-8 pr-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-segment"
            className="block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Segmento
          </label>
          <input
            id="filter-segment"
            type="text"
            value={segment}
            onChange={(e) => setSegment(e.target.value)}
            placeholder="Ex.: Odontologia"
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="filter-city"
            className="block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Cidade
          </label>
          <input
            id="filter-city"
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Ex.: São Paulo"
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="filter-dnc"
            className="block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Contato
          </label>
          <select
            id="filter-dnc"
            value={doNotContact}
            onChange={(e) => {
              setDoNotContact(e.target.value as "" | "true" | "false");
              setPage(1);
            }}
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
          >
            <option value="">Todos</option>
            <option value="false">Permitido</option>
            <option value="true">Não contatar</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-archived"
            className="block text-xs font-semibold text-[var(--text-secondary)]"
          >
            Situação
          </label>
          <select
            id="filter-archived"
            value={archived}
            onChange={(e) => {
              setArchived(e.target.value as "active" | "archived" | "all");
              setPage(1);
            }}
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
          >
            <option value="active">Ativas</option>
            <option value="archived">Arquivadas</option>
            <option value="all">Todas</option>
          </select>
        </div>

        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-6">
          <button
            type="submit"
            className="rounded-md bg-[var(--accent-primary)] px-4 py-1.5 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)]"
          >
            Aplicar filtros
          </button>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setSegment("");
              setCity("");
              setDoNotContact("");
              setArchived("active");
              setPage(1);
            }}
            className="rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            Limpar
          </button>
        </div>
      </form>

      {error ? (
        <AlertBanner
          variant="error"
          title="Erro ao listar empresas"
          message={error}
          action={
            <button
              type="button"
              onClick={() => void loadCompanies()}
              className="rounded border border-red-400 bg-white px-3 py-1 text-xs font-semibold text-red-900"
            >
              Tentar novamente
            </button>
          }
        />
      ) : null}

      {loading ? (
        <LoadingState message="Carregando empresas..." />
      ) : companies.length === 0 ? (
        <EmptyState
          title="Nenhuma empresa encontrada"
          description="Ajuste os filtros ou cadastre uma nova empresa para iniciar a prospecção."
        />
      ) : (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  <th className="py-2.5 pr-4 font-semibold">Empresa</th>
                  <th className="py-2.5 pr-4 font-semibold">Segmento</th>
                  <th className="py-2.5 pr-4 font-semibold">Cidade</th>
                  <th className="py-2.5 pr-4 font-semibold">Contato</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 font-semibold">Atualizada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {companies.map((company) => (
                  <tr key={company.id} className="hover:bg-[var(--bg-muted)]/60">
                    <td className="py-3 pr-4">
                      <Link
                        href={`/empresas/${company.id}`}
                        className="font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        {company.name}
                      </Link>
                      {company.website ? (
                        <p className="text-xs text-[var(--text-secondary)]">{company.website}</p>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4 text-[var(--text-primary)]">{company.segment}</td>
                    <td className="py-3 pr-4 text-[var(--text-primary)]">
                      {company.city}
                      {company.district ? ` (${company.district})` : ""}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[var(--text-secondary)]">
                      {company.businessEmail ? <p>{company.businessEmail}</p> : null}
                      {company.businessPhone ? <p>{company.businessPhone}</p> : null}
                      {!company.businessEmail && !company.businessPhone ? "—" : null}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1">
                        {company.doNotContact ? (
                          <span className="inline-flex rounded-full border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-900">
                            Não contatar
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-900">
                            Ativa
                          </span>
                        )}
                        {company.archivedAt ? (
                          <span className="inline-flex rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            Arquivada
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 text-xs text-[var(--text-secondary)]">
                      {formatDateTimePtBr(company.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <PaginationControls
              pagination={pagination}
              onPageChange={(nextPage) => setPage(nextPage)}
            />
          </div>
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Cadastrar empresa"
        maxWidthClass="max-w-xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCreateCompany(false);
          }}
          className="space-y-4"
        >
          {formError ? (
            <AlertBanner
              variant={conflictAllowDuplicate ? "warning" : "error"}
              message={formError}
              action={
                conflictAllowDuplicate ? (
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void submitCreateCompany(true)}
                    className="rounded border border-amber-500 bg-white px-3 py-1 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                  >
                    Cadastrar mesmo assim
                  </button>
                ) : undefined
              }
            />
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="company-name"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Nome da empresa <span className="text-red-700">*</span>
              </label>
              <input
                id="company-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="company-segment"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Segmento <span className="text-red-700">*</span>
              </label>
              <input
                id="company-segment"
                type="text"
                required
                value={newSegment}
                onChange={(e) => setNewSegment(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="company-city"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Cidade <span className="text-red-700">*</span>
              </label>
              <input
                id="company-city"
                type="text"
                required
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="company-district"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Bairro / Região
              </label>
              <input
                id="company-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="company-website"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Site
              </label>
              <input
                id="company-website"
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="company-email"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                E-mail comercial
              </label>
              <input
                id="company-email"
                type="email"
                value={businessEmail}
                onChange={(e) => setBusinessEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="company-phone"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Telefone comercial
              </label>
              <input
                id="company-phone"
                type="text"
                value={businessPhone}
                onChange={(e) => setBusinessPhone(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="company-instagram"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Instagram
              </label>
              <input
                id="company-instagram"
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="@empresa"
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="company-source"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                URL da fonte
              </label>
              <input
                id="company-source"
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="company-notes"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Observações
              </label>
              <textarea
                id="company-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
              className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {creating ? "Cadastrando..." : "Cadastrar empresa"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
