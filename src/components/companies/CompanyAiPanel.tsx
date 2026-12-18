"use client";

import { useRef, useState, type FormEvent } from "react";
import { Sparkles, Ban } from "lucide-react";
import {
  ANALYSIS_PLAYBOOKS,
  AUDIT_CONTROL_DOMAIN_LABELS,
  AUDIT_CONTROL_STATUS_LABELS,
  PROSPECTING_BRANCH_LABELS,
  formatDateTimePtBr,
  getPlaybookMetadata,
  type Analysis,
  type AnalysisPlaybookId,
  type AuditControlStatus,
  type Company,
  type Evidence,
  type ProspectingProfile,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { PriorityBadge } from "@/components/ui/StatusBadge";
import { generateIdempotencyKey } from "@/components/utils/helpers";

interface CompanyAiPanelProps {
  company: Company;
  profiles: ProspectingProfile[];
  evidences: Evidence[];
  analyses: Analysis[];
  onAnalysisCreated: (analysis: Analysis) => void;
}

const VERIFICATION_LABELS = {
  user_reported: "Informado pelo usuário",
  externally_verified: "Verificado externamente",
} as const;

const AUDIT_STATUS_STYLES: Record<AuditControlStatus, string> = {
  passed: "border-emerald-300 bg-emerald-50 text-emerald-900",
  gap_observed: "border-amber-300 bg-amber-50 text-amber-900",
  unchecked: "border-slate-300 bg-slate-100 text-slate-700",
};

export function CompanyAiPanel({
  company,
  profiles,
  evidences,
  analyses,
  onAnalysisCreated,
}: CompanyAiPanelProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<string>(profiles[0]?.id ?? "");
  const [selectedPlaybookId, setSelectedPlaybookId] =
    useState<AnalysisPlaybookId>("full_diagnostic");
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>(
    evidences.map((e) => e.id)
  );
  const [prepareOutreachDraft, setPrepareOutreachDraft] = useState<boolean>(!company.doNotContact);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicDataConfirmed, setPublicDataConfirmed] = useState(false);
  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey("analysis"));

  const effectiveProfileId = selectedProfileId || profiles[0]?.id || "";
  const effectivePrepareOutreach = company.doNotContact ? false : prepareOutreachDraft;
  const activePlaybook = getPlaybookMetadata(selectedPlaybookId);

  function toggleEvidence(id: string) {
    idempotencyKeyRef.current = generateIdempotencyKey("analysis");
    setSelectedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleRunAnalysis(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    if (!effectiveProfileId) {
      setError("Selecione um perfil de prospecção antes de analisar.");
      return;
    }
    if (selectedEvidenceIds.length === 0) {
      setError("Selecione pelo menos uma evidência para embasar a análise.");
      return;
    }
    if (!publicDataConfirmed) {
      setError("Confirme que as informações selecionadas são públicas antes de enviar ao provedor de IA.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.createAnalysis(company.id, {
        prospectingProfileId: effectiveProfileId,
        evidenceIds: selectedEvidenceIds,
        idempotencyKey: idempotencyKeyRef.current,
        prepareOutreachDraft: effectivePrepareOutreach,
        publicDataConfirmed,
        playbookId: selectedPlaybookId,
      });
      onAnalysisCreated(res.data);
      idempotencyKeyRef.current = generateIdempotencyKey("analysis");
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 503 || err.code === "NOT_CONFIGURED") {
          setError(
            `Recurso de IA não configurado ou indisponível: ${err.message}`
          );
        } else if (
          err.status === 429 ||
          err.code === "RATE_LIMITED" ||
          err.code === "QUOTA_EXCEEDED"
        ) {
          setError(`Limite de uso atingido (429): ${err.message}`);
        } else {
          setError(err.message);
        }
      } else {
        setError("Não foi possível executar a análise por IA.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const evidenceMap = new Map(evidences.map((ev) => [ev.id, ev]));

  return (
    <section
      aria-label="Análise por IA sob demanda"
      className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Análise por IA sob demanda</span>
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Baseada exclusivamente no perfil selecionado e nas evidências informadas abaixo. Não realiza busca web implícita.
          </p>
        </div>
      </div>

      {company.doNotContact ? (
        <AlertBanner
          variant="warning"
          title="Preparação de abordagem bloqueada (Não contatar)"
          message="Esta empresa está marcada como Não contatar. A geração de rascunho de abordagem está bloqueada; você ainda pode executar apenas a análise técnica sem rascunho."
        />
      ) : null}

      {error ? <AlertBanner variant="error" message={error} /> : null}

      <form onSubmit={handleRunAnalysis} className="space-y-4">
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          <label
            htmlFor="ai-playbook-select"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Playbook de Auditoria e Abordagem (MIT)
          </label>
          <select
            id="ai-playbook-select"
            value={selectedPlaybookId}
            onChange={(e) => {
              idempotencyKeyRef.current = generateIdempotencyKey("analysis");
              setSelectedPlaybookId(e.target.value as AnalysisPlaybookId);
            }}
            disabled={submitting}
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
          >
            {ANALYSIS_PLAYBOOKS.map((pb) => (
              <option key={pb.id} value={pb.id}>
                {pb.name} — {pb.sourceAttribution}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {activePlaybook.summary}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              Evidências recomendadas:
            </span>{" "}
            {activePlaybook.recommendedEvidences.join(" • ")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="ai-profile-select"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Perfil de prospecção
            </label>
            <select
              id="ai-profile-select"
              value={effectiveProfileId}
              onChange={(e) => {
                idempotencyKeyRef.current = generateIdempotencyKey("analysis");
                setSelectedProfileId(e.target.value);
              }}
              disabled={profiles.length === 0 || submitting}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            >
              {profiles.length === 0 ? (
                <option value="">Nenhum perfil cadastrado</option>
              ) : (
                profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={effectivePrepareOutreach}
                disabled={company.doNotContact || submitting}
                onChange={(e) => {
                  idempotencyKeyRef.current = generateIdempotencyKey("analysis");
                  setPrepareOutreachDraft(e.target.checked);
                }}
                className="h-4 w-4 rounded border-[var(--border-subtle)]"
              />
              <span>Preparar rascunho de abordagem</span>
              {company.doNotContact ? (
                <span className="inline-flex items-center gap-1 rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-900">
                  <Ban className="h-3 w-3" aria-hidden="true" /> Bloqueado
                </span>
              ) : null}
            </label>
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-[var(--text-primary)]">
            Evidências selecionadas ({selectedEvidenceIds.length} de {evidences.length})
          </p>
          {evidences.length === 0 ? (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Registre ao menos uma evidência na seção acima para habilitar a análise por IA.
            </p>
          ) : (
            <div className="mt-2 max-h-48 space-y-2 overflow-y-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3">
              {evidences.map((ev) => (
                <label
                  key={ev.id}
                  className="flex cursor-pointer items-start gap-2.5 rounded bg-white p-2 text-xs shadow-2xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedEvidenceIds.includes(ev.id)}
                    onChange={() => toggleEvidence(ev.id)}
                    disabled={submitting}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--border-subtle)]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--text-primary)]">{ev.sourceUrl}</p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{ev.excerpt}</p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>

        <label className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
          <input type="checkbox" checked={publicDataConfirmed} disabled={submitting}
            onChange={(event) => setPublicDataConfirmed(event.target.checked)} className="mt-1" />
          <span>Confirmo que os dados da empresa, perfil e evidências selecionadas são públicos.
            O provedor gratuito pode usar os textos para melhorar seus modelos.
            Não envie mensagens de clientes ou informações confidenciais.</span>
        </label>

        <button
          type="submit"
          disabled={submitting || profiles.length === 0 || evidences.length === 0}
          className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>{submitting ? "Analisando..." : "Executar análise por IA"}</span>
        </button>
      </form>

      {/* Lista de análises geradas */}
      {analyses.length > 0 ? (
        <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            Análises registradas ({analyses.length})
          </h3>

          {analyses.map((analysis) => (
            <article
              key={analysis.id}
              className="space-y-4 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={analysis.output.priority} />
                  {analysis.output.playbookId ? (
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-900">
                      {getPlaybookMetadata(analysis.output.playbookId).name}
                    </span>
                  ) : null}
                  {analysis.output.prospectingBranch ? (
                    <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700">
                      Ramo: {PROSPECTING_BRANCH_LABELS[analysis.output.prospectingBranch]}
                    </span>
                  ) : null}
                  <span className="text-xs text-[var(--text-secondary)]">
                    {analysis.provider} / {analysis.model}
                  </span>
                </div>
                <span className="text-xs text-[var(--text-secondary)]">
                  {formatDateTimePtBr(analysis.createdAt)}
                </span>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                  Justificativa da prioridade
                </h4>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                  {analysis.output.priorityReasons.map((reason, idx) => (
                    <li key={`${idx}-${reason}`}>{reason}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                  Fatos referenciados nas evidências
                </h4>
                {analysis.output.verifiedFacts.length === 0 ? (
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">Nenhum fato listado.</p>
                ) : (
                  <ul className="mt-1 space-y-2">
                    {analysis.output.verifiedFacts.map((fact, idx) => {
                      const refEvidence = evidenceMap.get(fact.evidenceId);
                      return (
                        <li
                          key={`${idx}-${fact.evidenceId}`}
                          className="rounded border border-[var(--border-subtle)] bg-white p-2.5 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-[var(--text-primary)]">
                              {fact.statement}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                                fact.verificationStatus === "externally_verified"
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                  : "border-amber-300 bg-amber-50 text-amber-900"
                              }`}
                            >
                              {VERIFICATION_LABELS[fact.verificationStatus]}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            Referência:{" "}
                            {refEvidence ? refEvidence.sourceUrl : `Evidência ${fact.evidenceId}`}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          <label
            htmlFor="ai-playbook-select"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Playbook de Auditoria e Abordagem (MIT)
          </label>
          <select
            id="ai-playbook-select"
            value={selectedPlaybookId}
            onChange={(e) => {
              idempotencyKeyRef.current = generateIdempotencyKey("analysis");
              setSelectedPlaybookId(e.target.value as AnalysisPlaybookId);
            }}
            disabled={submitting}
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
          >
            {ANALYSIS_PLAYBOOKS.map((pb) => (
              <option key={pb.id} value={pb.id}>
                {pb.name} — {pb.sourceAttribution}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            {activePlaybook.summary}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              Evidências recomendadas:
            </span>{" "}
            {activePlaybook.recommendedEvidences.join(" • ")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Hipóteses
                  </h4>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                    {analysis.output.hypotheses.map((item, idx) => (
                      <li key={`${idx}-${item}`}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Lacunas / Desconhecidos
                  </h4>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-secondary)]">
                    {analysis.output.unknowns.map((item, idx) => (
                      <li key={`${idx}-${item}`}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Adequação ao serviço
                  </h4>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                    {analysis.output.fitReasons.map((item, idx) => (
                      <li key={`${idx}-${item}`}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Sinais de necessidade
                  </h4>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                    {analysis.output.needSignals.map((item, idx) => (
                      <li key={`${idx}-${item}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {analysis.output.auditChecklist && analysis.output.auditChecklist.length > 0 ? (
                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Controles auditados nas evidências
                  </h4>
                  <ul className="mt-1.5 space-y-2">
                    {analysis.output.auditChecklist.map((item, idx) => {
                      const refEvidence = item.evidenceId
                        ? evidenceMap.get(item.evidenceId)
                        : undefined;
                      return (
                        <li
                          key={`${idx}-${item.domain}-${item.control}`}
                          className="rounded border border-[var(--border-subtle)] bg-white p-2.5 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              [{AUDIT_CONTROL_DOMAIN_LABELS[item.domain]}] {item.control}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${AUDIT_STATUS_STYLES[item.status]}`}
                            >
                              {AUDIT_CONTROL_STATUS_LABELS[item.status]}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.detail}</p>
                          {refEvidence ? (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                              Referência: {refEvidence.sourceUrl}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              {analysis.output.quickWins && analysis.output.quickWins.length > 0 ? (
                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Ganhos rápidos sugeridos
                  </h4>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                    {analysis.output.quickWins.map((win, idx) => (
                      <li key={`${idx}-${win}`}>{win}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {analysis.output.qualificationQuestions.length > 0 ? (
                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Perguntas de qualificação sugeridas
                  </h4>
                  <ul className="mt-1 list-decimal space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                    {analysis.output.qualificationQuestions.map((q, idx) => (
                      <li key={`${idx}-${q}`}>{q}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {!company.doNotContact &&
              analysis.output.outreachAngles &&
              analysis.output.outreachAngles.length > 0 ? (
                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Ângulos de abertura sugeridos
                  </h4>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                    {analysis.output.outreachAngles.map((angle, idx) => (
                      <li key={`${idx}-${angle}`}>{angle}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {!company.doNotContact && analysis.output.outreachDraft ? (
                <div className="rounded-md border border-sky-200 bg-sky-50 p-3">
                  <h4 className="text-xs font-bold uppercase text-sky-900">
                    Rascunho de abordagem
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-sky-950">
                    {analysis.output.outreachDraft}
                  </p>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
