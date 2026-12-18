"use client";

import { useRef, useState, type FormEvent } from "react";
import { Sparkles, Ban } from "lucide-react";
import {
  formatDateTimePtBr,
  type Analysis,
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
  user_reported: "Informado pelo usu�rio",
  externally_verified: "Verificado externamente",
} as const;

export function CompanyAiPanel({
  company,
  profiles,
  evidences,
  analyses,
  onAnalysisCreated,
}: CompanyAiPanelProps) {
  const [selectedProfileId, setSelectedProfileId] = useState<string>(profiles[0]?.id ?? "");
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
      setError("Selecione um perfil de prospec��o antes de analisar.");
      return;
    }
    if (selectedEvidenceIds.length === 0) {
      setError("Selecione pelo menos uma evid�ncia para embasar a an�lise.");
      return;
    }
    if (!publicDataConfirmed) {
      setError("Confirme que as informa��es selecionadas s�o p�blicas antes de enviar ao provedor de IA.");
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
      });
      onAnalysisCreated(res.data);
      idempotencyKeyRef.current = generateIdempotencyKey("analysis");
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 503 || err.code === "NOT_CONFIGURED") {
          setError(
            `Recurso de IA n�o configurado ou indispon�vel: ${err.message}`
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
        setError("N�o foi poss�vel executar a an�lise por IA.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const evidenceMap = new Map(evidences.map((ev) => [ev.id, ev]));

  return (
    <section
      aria-label="An�lise por IA sob demanda"
      className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>An�lise por IA sob demanda</span>
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Baseada exclusivamente no perfil selecionado e nas evid�ncias informadas abaixo. N�o realiza busca web impl�cita.
          </p>
        </div>
      </div>

      {company.doNotContact ? (
        <AlertBanner
          variant="warning"
          title="Prepara��o de abordagem bloqueada (N�o contatar)"
          message="Esta empresa est� marcada como N�o contatar. A gera��o de rascunho de abordagem est� bloqueada; voc� ainda pode executar apenas a an�lise t�cnica sem rascunho."
        />
      ) : null}

      {error ? <AlertBanner variant="error" message={error} /> : null}

      <form onSubmit={handleRunAnalysis} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="ai-profile-select"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Perfil de prospec��o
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
            Evid�ncias selecionadas ({selectedEvidenceIds.length} de {evidences.length})
          </p>
          {evidences.length === 0 ? (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Registre ao menos uma evid�ncia na se��o acima para habilitar a an�lise por IA.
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
          <span>Confirmo que os dados da empresa, perfil e evid�ncias selecionadas s�o p�blicos.
            O provedor gratuito pode usar os textos para melhorar seus modelos.
            N�o envie mensagens de clientes ou informa��es confidenciais.</span>
        </label>

        <button
          type="submit"
          disabled={submitting || profiles.length === 0 || evidences.length === 0}
          className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>{submitting ? "Analisando..." : "Executar an�lise por IA"}</span>
        </button>
      </form>

      {/* Lista de an�lises geradas */}
      {analyses.length > 0 ? (
        <div className="space-y-4 border-t border-[var(--border-subtle)] pt-4">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            An�lises registradas ({analyses.length})
          </h3>

          {analyses.map((analysis) => (
            <article
              key={analysis.id}
              className="space-y-4 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                <div className="flex items-center gap-2">
                  <PriorityBadge priority={analysis.output.priority} />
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
                  Fatos referenciados nas evid�ncias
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
                            Refer�ncia:{" "}
                            {refEvidence ? refEvidence.sourceUrl : `Evid�ncia ${fact.evidenceId}`}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Hip�teses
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
                    Adequa��o ao servi�o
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

              {analysis.output.qualificationQuestions.length > 0 ? (
                <div>
                  <h4 className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                    Perguntas de qualifica��o sugeridas
                  </h4>
                  <ul className="mt-1 list-decimal space-y-0.5 pl-4 text-sm text-[var(--text-primary)]">
                    {analysis.output.qualificationQuestions.map((q, idx) => (
                      <li key={`${idx}-${q}`}>{q}</li>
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
