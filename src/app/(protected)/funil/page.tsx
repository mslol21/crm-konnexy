"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  DEAL_STAGES,
  DEAL_STAGE_LABELS,
  formatCurrencyBrlFromCents,
  formatDateTimePtBr,
  type Deal,
  type DealStage,
  type ProspectingProfile,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { DealStageBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingState } from "@/components/ui/StateBlocks";
import { DealStageModal } from "@/components/deals/DealStageModal";

export default function FunilPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [profiles, setProfiles] = useState<ProspectingProfile[]>([]);
  const [profileFilter, setProfileFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedStageByDeal, setSelectedStageByDeal] = useState<Record<string, DealStage>>({});
  const [modalDeal, setModalDeal] = useState<Deal | null>(null);
  const [modalTargetStage, setModalTargetStage] = useState<DealStage | null>(null);

  const loadFunnel = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dealsRes, profilesRes] = await Promise.all([
        apiClient.listDeals({
          page: 1,
          pageSize: 100,
          prospectingProfileId: profileFilter || undefined,
        }),
        apiClient.listProfiles(),
      ]);
      setDeals(dealsRes.data);
      setProfiles(profilesRes.data);
      setSelectedStageByDeal(
        Object.fromEntries(dealsRes.data.map((d) => [d.id, d.stage]))
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível carregar o funil de negociações.");
      }
    } finally {
      setLoading(false);
    }
  }, [profileFilter]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.listDeals({
        page: 1,
        pageSize: 100,
        prospectingProfileId: profileFilter || undefined,
      }),
      apiClient.listProfiles(),
    ])
      .then(([dealsRes, profilesRes]) => {
        if (!active) return;
        setDeals(dealsRes.data);
        setProfiles(profilesRes.data);
        setSelectedStageByDeal(
          Object.fromEntries(dealsRes.data.map((d) => [d.id, d.stage]))
        );
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Não foi possível carregar o funil de negociações."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profileFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Funil de Negociações</h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Visão operacional das 7 etapas com movimentação acessível por teclado.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="funnel-profile-filter"
            className="text-sm font-medium text-[var(--text-secondary)]"
          >
            Perfil:
          </label>
          <select
            id="funnel-profile-filter"
            value={profileFilter}
            onChange={(e) => setProfileFilter(e.target.value)}
            className="rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
          >
            <option value="">Todos os perfis</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <AlertBanner
          variant="error"
          title="Erro ao carregar funil"
          message={error}
          action={
            <button
              type="button"
              onClick={() => void loadFunnel()}
              className="rounded border border-red-400 bg-white px-3 py-1 text-xs font-semibold text-red-900"
            >
              Tentar novamente
            </button>
          }
        />
      ) : null}

      {loading ? (
        <LoadingState message="Carregando etapas do funil..." />
      ) : deals.length === 0 ? (
        <EmptyState
          title="Nenhuma negociação no funil"
          description="Abra a ficha de uma empresa para criar negociações e acompanhar o avanço pelas etapas."
          action={
            <Link
              href="/empresas"
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              Ir para Empresas
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Resumo por etapa */}
          <section
            aria-label="Totais por etapa"
            className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7"
          >
            {DEAL_STAGES.map((stage) => {
              const stageDeals = deals.filter((d) => d.stage === stage);
              const totalCents = stageDeals.reduce(
                (acc, d) => acc + (d.estimatedValueCents ?? 0),
                0
              );
              return (
                <div
                  key={stage}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                >
                  <DealStageBadge stage={stage} />
                  <p className="mt-2 text-xl font-bold text-[var(--text-primary)]">
                    {stageDeals.length}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {formatCurrencyBrlFromCents(totalCents)}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Colunas / Listas por etapa */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {DEAL_STAGES.map((stage) => {
              const stageDeals = deals.filter((d) => d.stage === stage);
              return (
                <section
                  key={stage}
                  aria-label={`Etapa ${DEAL_STAGE_LABELS[stage]}`}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                    <div className="flex items-center gap-2">
                      <DealStageBadge stage={stage} />
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        ({stageDeals.length})
                      </span>
                    </div>
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      {formatCurrencyBrlFromCents(
                        stageDeals.reduce((acc, d) => acc + (d.estimatedValueCents ?? 0), 0)
                      )}
                    </span>
                  </div>

                  {stageDeals.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Nenhuma negociação nesta etapa.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {stageDeals.map((deal) => (
                        <li
                          key={deal.id}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
                        >
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <p className="text-sm font-semibold text-[var(--text-primary)]">
                                {deal.service}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)]">
                                <Link
                                  href={`/empresas/${deal.companyId}`}
                                  className="font-medium text-[var(--accent-primary)] hover:underline"
                                >
                                  {deal.companyName || "Ver empresa"}
                                </Link>
                                {deal.prospectingProfileName
                                  ? ` • ${deal.prospectingProfileName}`
                                  : ""}
                              </p>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                Valor: {formatCurrencyBrlFromCents(deal.estimatedValueCents)} •
                                Atualizada em {formatDateTimePtBr(deal.updatedAt)}
                              </p>
                              {deal.lostReason ? (
                                <p className="mt-1 text-xs text-red-800">
                                  Motivo: {deal.lostReason}
                                </p>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <label htmlFor={`funnel-stage-${deal.id}`} className="sr-only">
                                Selecionar etapa para {deal.service}
                              </label>
                              <select
                                id={`funnel-stage-${deal.id}`}
                                value={selectedStageByDeal[deal.id] ?? deal.stage}
                                onChange={(e) =>
                                  setSelectedStageByDeal((prev) => ({
                                    ...prev,
                                    [deal.id]: e.target.value as DealStage,
                                  }))
                                }
                                className="rounded border border-[var(--border-subtle)] bg-white px-2 py-1 text-xs"
                              >
                                {DEAL_STAGES.map((st) => (
                                  <option key={st} value={st}>
                                    {DEAL_STAGE_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  const target = selectedStageByDeal[deal.id] ?? deal.stage;
                                  setModalDeal(deal);
                                  setModalTargetStage(target);
                                }}
                                className="rounded border border-[var(--border-subtle)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                              >
                                Mover etapa
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      <DealStageModal
        deal={modalDeal}
        targetStage={modalTargetStage}
        open={Boolean(modalDeal && modalTargetStage)}
        onClose={() => {
          setModalDeal(null);
          setModalTargetStage(null);
        }}
        onUpdated={(updated) => {
          setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
          setSelectedStageByDeal((prev) => ({ ...prev, [updated.id]: updated.stage }));
        }}
        onReloadRequired={() => {
          void loadFunnel();
        }}
      />
    </div>
  );
}
