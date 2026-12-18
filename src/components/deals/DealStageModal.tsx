"use client";

import { useState, type FormEvent } from "react";
import {
  DEAL_STAGE_LABELS,
  formatCurrencyBrlFromCents,
  parseBrlInputToCents,
  type Deal,
  type DealStage,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { Modal } from "@/components/ui/Modal";
import { centsToBrlInputValue } from "@/components/utils/helpers";

interface DealStageModalProps {
  deal: Deal | null;
  targetStage: DealStage | null;
  open: boolean;
  onClose: () => void;
  onUpdated: (updated: Deal) => void;
  onReloadRequired: () => void;
}

function DealStageForm({
  deal,
  targetStage,
  onClose,
  onUpdated,
  onReloadRequired,
}: {
  deal: Deal;
  targetStage: DealStage;
  onClose: () => void;
  onUpdated: (updated: Deal) => void;
  onReloadRequired: () => void;
}) {
  const [confirmedNeedNote, setConfirmedNeedNote] = useState("");
  const [agreedValueBrl, setAgreedValueBrl] = useState(() =>
    centsToBrlInputValue(deal.estimatedValueCents)
  );
  const [lostReason, setLostReason] = useState(deal.lostReason ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);

  const targetLabel = DEAL_STAGE_LABELS[targetStage];

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setIsConflict(false);

    let agreedValueCents: number | undefined;
    if (targetStage === "qualified") {
      if (confirmedNeedNote.trim().length < 5) {
        setErrorMessage(
          "Para marcar como Qualificado, registre a necessidade confirmada (mínimo de 5 caracteres)."
        );
        return;
      }
    }

    if (targetStage === "won") {
      const parsed = parseBrlInputToCents(agreedValueBrl);
      if (parsed === null || parsed <= 0) {
        setErrorMessage("Para marcar como Ganho, informe um valor acordado em R$ maior que zero.");
        return;
      }
      agreedValueCents = parsed;
    }

    if (targetStage === "lost") {
      if (lostReason.trim().length < 3) {
        setErrorMessage(
          "Para marcar como Perdido, informe o motivo da perda (mínimo de 3 caracteres)."
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await apiClient.updateDeal(deal.id, {
        version: deal.version,
        stage: targetStage,
        ...(targetStage === "qualified" ? { confirmedNeedNote: confirmedNeedNote.trim() } : {}),
        ...(targetStage === "won" ? { agreedValueCents } : {}),
        ...(targetStage === "lost" ? { lostReason: lostReason.trim() } : {}),
      });
      onUpdated(res.data);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 409 || err.code === "CONFLICT")) {
        setIsConflict(true);
        setErrorMessage(
          "Esta negociação foi alterada em outro local (conflito de versão 409). Recarregue a versão atual antes de continuar."
        );
      } else if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Não foi possível atualizar a etapa da negociação.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorMessage ? (
        <AlertBanner
          variant="error"
          title={isConflict ? "Conflito de versão (409)" : "Validação / Erro"}
          message={errorMessage}
          action={
            isConflict ? (
              <button
                type="button"
                onClick={() => {
                  onReloadRequired();
                  onClose();
                }}
                className="rounded border border-red-400 bg-white px-3 py-1.5 text-xs font-semibold text-red-900 hover:bg-red-100"
              >
                Recarregar versão atual
              </button>
            ) : undefined
          }
        />
      ) : null}

      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-2 text-xs text-[var(--text-secondary)]">
        Etapa atual:{" "}
        <strong className="text-[var(--text-primary)]">{DEAL_STAGE_LABELS[deal.stage]}</strong> •
        Valor estimado:{" "}
        <strong className="text-[var(--text-primary)]">
          {formatCurrencyBrlFromCents(deal.estimatedValueCents)}
        </strong>{" "}
        • Versão {deal.version}
      </div>

      {targetStage === "qualified" ? (
        <div>
          <label
            htmlFor="deal-confirmed-need-note"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Necessidade confirmada <span className="text-red-700">*</span>
          </label>
          <textarea
            id="deal-confirmed-need-note"
            rows={3}
            required
            minLength={5}
            value={confirmedNeedNote}
            onChange={(e) => setConfirmedNeedNote(e.target.value)}
            placeholder="Descreva a dor ou necessidade confirmada diretamente pelo contato..."
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
          />
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Será registrada no histórico de interações da negociação (mínimo 5 caracteres).
          </p>
        </div>
      ) : null}

      {targetStage === "won" ? (
        <div>
          <label
            htmlFor="deal-agreed-value"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Valor acordado (R$) <span className="text-red-700">*</span>
          </label>
          <input
            id="deal-agreed-value"
            type="text"
            inputMode="decimal"
            required
            value={agreedValueBrl}
            onChange={(e) => setAgreedValueBrl(e.target.value)}
            placeholder="Ex.: 4500,00"
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
          />
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Valores ganhos refletem registros do CRM, não recebimentos bancários.
          </p>
        </div>
      ) : null}

      {targetStage === "lost" ? (
        <div>
          <label
            htmlFor="deal-lost-reason"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Motivo da perda <span className="text-red-700">*</span>
          </label>
          <textarea
            id="deal-lost-reason"
            rows={3}
            required
            minLength={3}
            value={lostReason}
            onChange={(e) => setLostReason(e.target.value)}
            placeholder="Ex.: Sem orçamento no trimestre, contratou fornecedor local..."
            className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm text-[var(--text-primary)]"
          />
        </div>
      ) : null}

      {targetStage !== "qualified" && targetStage !== "won" && targetStage !== "lost" ? (
        <p className="text-sm text-[var(--text-secondary)]">
          Confirma a movimentação desta negociação para a etapa{" "}
          <strong className="text-[var(--text-primary)]">{targetLabel}</strong>?
        </p>
      ) : null}

      <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
        >
          {submitting ? "Salvando..." : `Confirmar ${targetLabel}`}
        </button>
      </div>
    </form>
  );
}

export function DealStageModal({
  deal,
  targetStage,
  open,
  onClose,
  onUpdated,
  onReloadRequired,
}: DealStageModalProps) {
  if (!deal || !targetStage) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Mover negociação para ${DEAL_STAGE_LABELS[targetStage]}`}
      description={`${deal.service}${deal.companyName ? ` — ${deal.companyName}` : ""}`}
    >
      <DealStageForm
        key={`${deal.id}-${targetStage}-${deal.version}`}
        deal={deal}
        targetStage={targetStage}
        onClose={onClose}
        onUpdated={onUpdated}
        onReloadRequired={onReloadRequired}
      />
    </Modal>
  );
}
