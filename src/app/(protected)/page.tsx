"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  DEAL_STAGE_LABELS,
  formatCurrencyBrlFromCents,
  formatDatePtBr,
  type DashboardDto,
  type DashboardRateMetric,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { DealStageBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingState } from "@/components/ui/StateBlocks";
import { ProspectingGuide } from "@/components/companies/ProspectingGuide";

const PERIOD_OPTIONS = [
  { value: 7, label: "Últimos 7 dias" },
  { value: 30, label: "Últimos 30 dias" },
  { value: 90, label: "Últimos 90 dias" },
] as const;

function RateCard({ rate }: { rate: DashboardRateMetric }) {
  const formattedPct =
    rate.percentage === null || Number.isNaN(rate.percentage)
      ? "—"
      : `${rate.percentage.toFixed(1).replace(".", ",")}%`;

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{rate.label}</h3>
        <span className="text-xl font-bold text-[var(--accent-primary)]">{formattedPct}</span>
      </div>
      <p className="mt-1 text-xs text-[var(--text-secondary)]">{rate.definition}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2 text-xs text-[var(--text-secondary)]">
        <span>
          Numerador/Denominador:{" "}
          <strong className="text-[var(--text-primary)]">
            {rate.numerator} / {rate.denominator}
          </strong>
        </span>
        <span>
          Período: {formatDatePtBr(rate.periodStart)} a {formatDatePtBr(rate.periodEnd)}
        </span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [data, setData] = useState<DashboardDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(async (days: number) => {
    try {
      const res = await apiClient.getDashboard(days);
      setData(res.data);
      setError(null);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível carregar os indicadores do dashboard.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDashboard = useCallback(
    async (days: number) => {
      setLoading(true);
      setError(null);
      await fetchDashboard(days);
    },
    [fetchDashboard]
  );

  useEffect(() => {
    let active = true;
    apiClient
      .getDashboard(periodDays)
      .then((res) => {
        if (!active) return;
        setData(res.data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Não foi possível carregar os indicadores do dashboard."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [periodDays]);

  return (
    <div className="space-y-6">
      <ProspectingGuide />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Dashboard</h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Acompanhamento operacional de prospecção, funil e vendas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="dashboard-period"
            className="text-sm font-medium text-[var(--text-secondary)]"
          >
            Período:
          </label>
          <select
            id="dashboard-period"
            value={periodDays}
            onChange={(e) => setPeriodDays(Number(e.target.value))}
            className="rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--text-primary)]"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <AlertBanner
          variant="error"
          title="Erro ao carregar dashboard"
          message={error}
          action={
            <button
              type="button"
              onClick={() => void loadDashboard(periodDays)}
              className="rounded border border-red-400 bg-white px-3 py-1 text-xs font-semibold text-red-900 hover:bg-red-100"
            >
              Tentar novamente
            </button>
          }
        />
      ) : null}

      {loading ? (
        <LoadingState message="Carregando métricas do dashboard..." />
      ) : data ? (
        data.isEmpty ? (
          <EmptyState
            title="Ainda não há dados no período selecionado"
            description="Busque empresas para seu serviço e salve as que deseja pesquisar. Cada nova empresa entra no funil com uma tarefa para conferir os dados antes da abordagem."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link
                  href="/encontrar-clientes"
                  className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  Buscar primeiras empresas
                </Link>
                <Link
                  href="/importacao"
                  className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                >
                  Importar CSV
                </Link>
              </div>
            }
          />
        ) : (
          <>
            <AlertBanner
              variant="info"
              title="Escopo dos valores financeiros"
              message={
                data.valueDisclaimer ||
                "Valores ganhos refletem exclusivamente registros de negociações no CRM, não recebimentos bancários."
              }
            />

            {/* Cards principais */}
            <section
              aria-label="Indicadores gerais"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Empresas ativas
                </p>
                <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
                  {data.totalCompaniesActive}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Não arquivadas no workspace
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Tarefas pendentes / vencidas
                </p>
                <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
                  {data.pendingTasksCount}{" "}
                  <span className="text-base font-semibold text-red-700">
                    ({data.overdueTasksCount} {data.overdueTasksCount === 1 ? "vencida" : "vencidas"})
                  </span>
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  <Link href="/tarefas" className="font-medium text-[var(--accent-primary)] underline">
                    Abrir lista de tarefas
                  </Link>
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Propostas ativas
                </p>
                <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
                  {formatCurrencyBrlFromCents(data.proposalsValueCents)}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {data.proposalsCount} {data.proposalsCount === 1 ? "negociação" : "negociações"} na
                  etapa Proposta
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Valores ganhos (CRM)
                </p>
                <p className="mt-2 text-2xl font-bold text-emerald-800">
                  {formatCurrencyBrlFromCents(data.wonValueCents)}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {data.wonDealsCount} {data.wonDealsCount === 1 ? "negociação ganha" : "negociações ganhas"} no período (registro CRM)
                </p>
              </div>
            </section>

            {/* Negociações por etapa */}
            <section
              aria-label="Negociações por etapa"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Negociações por etapa
                </h2>
                <Link
                  href="/funil"
                  className="text-sm font-medium text-[var(--accent-primary)] hover:underline"
                >
                  Ver funil completo
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                      <th className="py-2 pr-4 font-semibold">Etapa</th>
                      <th className="py-2 pr-4 font-semibold">Quantidade</th>
                      <th className="py-2 font-semibold">Valor estimado (R$)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {data.dealsByStage.map((bucket) => (
                      <tr key={bucket.stage}>
                        <td className="py-2.5 pr-4">
                          <DealStageBadge stage={bucket.stage} />
                          <span className="sr-only">{DEAL_STAGE_LABELS[bucket.stage]}</span>
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">
                          {bucket.count}
                        </td>
                        <td className="py-2.5 font-medium text-[var(--text-primary)]">
                          {formatCurrencyBrlFromCents(bucket.totalEstimatedValueCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Taxas de conversão */}
            <section aria-label="Taxas de conversão" className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Taxas de conversão no período
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Janela: {formatDatePtBr(data.periodStart)} a {formatDatePtBr(data.periodEnd)}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <RateCard rate={data.rates.contactToReply} />
                <RateCard rate={data.rates.replyToQualified} />
                <RateCard rate={data.rates.proposalToWon} />
              </div>
            </section>
          </>
        )
      ) : null}
    </div>
  );
}
