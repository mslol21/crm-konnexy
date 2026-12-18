"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ACTIVITY_KINDS,
  ACTIVITY_KIND_LABELS,
  formatDateTimePtBr,
  type Activity,
  type ActivityKind,
  type Company,
  type Deal,
  type PaginationMeta,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { PaginationControls } from "@/components/ui/PaginationControls";
import { EmptyState, LoadingState } from "@/components/ui/StateBlocks";

export default function HistoricoPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    total: 0,
  });
  const [companyFilter, setCompanyFilter] = useState("");
  const [kindFilter, setKindFilter] = useState<"" | ActivityKind>("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [companies, setCompanies] = useState<Company[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);

  // Novo registro
  const [newCompanyId, setNewCompanyId] = useState("");
  const [newDealId, setNewDealId] = useState("");
  const [newKind, setNewKind] = useState<ActivityKind>("contact_attempt");
  const [newNote, setNewNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listActivities({
        page,
        pageSize: 20,
        companyId: companyFilter || undefined,
        kind: kindFilter || undefined,
      });
      setActivities(res.data);
      setPagination(res.pagination);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível carregar o histórico de interações.");
      }
    } finally {
      setLoading(false);
    }
  }, [page, companyFilter, kindFilter]);

  useEffect(() => {
    let active = true;
    apiClient
      .listActivities({
        page,
        pageSize: 20,
        companyId: companyFilter || undefined,
        kind: kindFilter || undefined,
      })
      .then((res) => {
        if (!active) return;
        setActivities(res.data);
        setPagination(res.pagination);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Não foi possível carregar o histórico de interações."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, companyFilter, kindFilter]);

  useEffect(() => {
    async function loadOptions() {
      try {
        const [compRes, dealsRes] = await Promise.all([
          apiClient.listCompanies({ page: 1, pageSize: 100 }),
          apiClient.listDeals({ page: 1, pageSize: 100 }),
        ]);
        setCompanies(compRes.data);
        setDeals(dealsRes.data);
      } catch {
        // Opcional
      }
    }
    void loadOptions();
  }, []);

  async function handleCreateActivity(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!newCompanyId) {
      setFormError("Selecione a empresa da interação.");
      return;
    }
    if (newNote.trim().length < 2) {
      setFormError("Descreva a interação realizada.");
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.createActivity({
        companyId: newCompanyId,
        dealId: newDealId || null,
        kind: newKind,
        note: newNote.trim(),
      });
      setNewNote("");
      setPage(1);
      await loadActivities();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError("Não foi possível registrar a interação.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const companyDeals = newCompanyId
    ? deals.filter((d) => d.companyId === newCompanyId)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Histórico de Interações</h1>
        <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
          Linha do tempo cronológica de contatos, respostas, propostas e observações.
        </p>
      </div>

      {/* Formulário de registro */}
      <form
        onSubmit={handleCreateActivity}
        className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <h2 className="text-base font-bold text-[var(--text-primary)]">Registrar interação</h2>
        {formError ? <AlertBanner variant="error" message={formError} /> : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="act-company" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Empresa <span className="text-red-700">*</span>
            </label>
            <select
              id="act-company"
              required
              value={newCompanyId}
              onChange={(e) => {
                setNewCompanyId(e.target.value);
                setNewDealId("");
              }}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            >
              <option value="">Selecione uma empresa...</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="act-deal" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Negociação (opcional)
            </label>
            <select
              id="act-deal"
              value={newDealId}
              onChange={(e) => setNewDealId(e.target.value)}
              disabled={!newCompanyId}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm disabled:bg-[var(--bg-muted)]"
            >
              <option value="">Geral da empresa</option>
              {companyDeals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.service}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="act-kind" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Tipo de interação
            </label>
            <select
              id="act-kind"
              value={newKind}
              onChange={(e) => setNewKind(e.target.value as ActivityKind)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            >
              {ACTIVITY_KINDS.map((k) => (
                <option key={k} value={k}>
                  {ACTIVITY_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="act-note" className="block text-xs font-semibold text-[var(--text-secondary)]">
            Descrição <span className="text-red-700">*</span>
          </label>
          <textarea
            id="act-note"
            rows={2}
            required
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Descreva o que foi tratado ou observado..."
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
        >
          {submitting ? "Registrando..." : "Registrar interação"}
        </button>
      </form>

      {/* Filtros */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="hist-filter-company" className="block text-xs font-semibold text-[var(--text-secondary)]">
            Filtrar por empresa
          </label>
          <select
            id="hist-filter-company"
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setPage(1);
            }}
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
          >
            <option value="">Todas as empresas</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="hist-filter-kind" className="block text-xs font-semibold text-[var(--text-secondary)]">
            Filtrar por tipo
          </label>
          <select
            id="hist-filter-kind"
            value={kindFilter}
            onChange={(e) => {
              setKindFilter(e.target.value as "" | ActivityKind);
              setPage(1);
            }}
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
          >
            <option value="">Todos os tipos</option>
            {ACTIVITY_KINDS.map((k) => (
              <option key={k} value={k}>
                {ACTIVITY_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {loading ? (
        <LoadingState message="Carregando histórico..." />
      ) : activities.length === 0 ? (
        <EmptyState
          title="Nenhuma interação registrada"
          description="Registre acima uma tentativa de contato, resposta ou observação."
        />
      ) : (
        <div className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <ol className="space-y-3">
            {activities.map((act) => (
              <li
                key={act.id}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[var(--bg-muted)] px-2 py-0.5 font-semibold text-[var(--text-primary)]">
                      {ACTIVITY_KIND_LABELS[act.kind]}
                    </span>
                    <Link
                      href={`/empresas/${act.companyId}`}
                      className="font-semibold text-[var(--accent-primary)] hover:underline"
                    >
                      {act.companyName || "Ver empresa"}
                    </Link>
                    {act.dealService ? <span>• {act.dealService}</span> : null}
                  </div>
                  <span>{formatDateTimePtBr(act.occurredAt)}</span>
                </div>
                <p className="mt-2 text-sm text-[var(--text-primary)]">{act.note}</p>
              </li>
            ))}
          </ol>

          <PaginationControls pagination={pagination} onPageChange={(p) => setPage(p)} />
        </div>
      )}
    </div>
  );
}
