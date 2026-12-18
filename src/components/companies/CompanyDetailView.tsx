"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Ban, Archive, RotateCcw, Plus } from "lucide-react";
import {
  ACTIVITY_KINDS,
  ACTIVITY_KIND_LABELS,
  DEAL_STAGES,
  DEAL_STAGE_LABELS,
  EVIDENCE_KINDS,
  EVIDENCE_KIND_LABELS,
  formatCurrencyBrlFromCents,
  formatDateTimePtBr,
  parseBrlInputToCents,
  type Activity,
  type ActivityKind,
  type Analysis,
  type Company,
  type Deal,
  type DealStage,
  type Evidence,
  type EvidenceKind,
  type ProspectingProfile,
  type Task,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { Modal } from "@/components/ui/Modal";
import { DealStageBadge, TaskStatusBadge } from "@/components/ui/StatusBadge";
import { LoadingState } from "@/components/ui/StateBlocks";
import { DealStageModal } from "@/components/deals/DealStageModal";
import { CompanyAiPanel } from "@/components/companies/CompanyAiPanel";
import { OutreachWorkbench } from "@/components/companies/OutreachWorkbench";
import {
  fromLocalDateTimeInputToIsoUtc,
  isTaskOverdue,
  toLocalDateTimeInput,
} from "@/components/utils/helpers";

export function CompanyDetailView({ companyId }: { companyId: string }) {
  const [company, setCompany] = useState<Company | null>(null);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [evidences, setEvidences] = useState<Evidence[]>([]);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [profiles, setProfiles] = useState<ProspectingProfile[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Formulário de edição cadastral
  const [editName, setEditName] = useState("");
  const [editSegment, setEditSegment] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editDistrict, setEditDistrict] = useState("");
  const [editWebsite, setEditWebsite] = useState("");
  const [editInstagram, setEditInstagram] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [savingCompany, setSavingCompany] = useState(false);
  const [companySaveError, setCompanySaveError] = useState<string | null>(null);
  const [companyConflict, setCompanyConflict] = useState(false);
  const [companySaveSuccess, setCompanySaveSuccess] = useState<string | null>(null);

  // Modal Não Contatar
  const [dncModalOpen, setDncModalOpen] = useState(false);
  const [dncReason, setDncReason] = useState("");
  const [dncError, setDncError] = useState<string | null>(null);
  const [dncSubmitting, setDncSubmitting] = useState(false);

  // Nova negociação
  const [newDealOpen, setNewDealOpen] = useState(false);
  const [dealService, setDealService] = useState("");
  const [dealProfileId, setDealProfileId] = useState("");
  const [dealEstimatedBrl, setDealEstimatedBrl] = useState("");
  const [dealStage, setDealStage] = useState<"researched" | "contacted" | "replied">("researched");
  const [dealFormError, setDealFormError] = useState<string | null>(null);
  const [dealSubmitting, setDealSubmitting] = useState(false);

  // Mudança de etapa
  const [stageSelectByDeal, setStageSelectByDeal] = useState<Record<string, DealStage>>({});
  const [stageModalDeal, setStageModalDeal] = useState<Deal | null>(null);
  const [stageModalTarget, setStageModalTarget] = useState<DealStage | null>(null);

  // Nova evidência
  const [evSourceUrl, setEvSourceUrl] = useState("");
  const [evKind, setEvKind] = useState<EvidenceKind>("website");
  const [evObservedAt, setEvObservedAt] = useState("");
  const [evExcerpt, setEvExcerpt] = useState("");
  const [evError, setEvError] = useState<string | null>(null);
  const [evSubmitting, setEvSubmitting] = useState(false);

  // Nova atividade
  const [actKind, setActKind] = useState<ActivityKind>("general_note");
  const [actDealId, setActDealId] = useState("");
  const [actNote, setActNote] = useState("");
  const [actError, setActError] = useState<string | null>(null);
  const [actSubmitting, setActSubmitting] = useState(false);

  // Nova tarefa
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueLocal, setTaskDueLocal] = useState(() =>
    toLocalDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString())
  );
  const [taskDealId, setTaskDealId] = useState("");
  const [taskError, setTaskError] = useState<string | null>(null);
  const [taskSubmitting, setTaskSubmitting] = useState(false);

  const syncEditForm = useCallback((c: Company) => {
    setEditName(c.name);
    setEditSegment(c.segment);
    setEditCity(c.city);
    setEditDistrict(c.district ?? "");
    setEditWebsite(c.website ?? "");
    setEditInstagram(c.instagram ?? "");
    setEditEmail(c.businessEmail ?? "");
    setEditPhone(c.businessPhone ?? "");
    setEditNotes(c.notes ?? "");
  }, []);

  const fetchAll = useCallback(async () => {
    const [compRes, dealsRes, evRes, anRes, actRes, taskRes, profRes] = await Promise.all([
      apiClient.getCompany(companyId),
      apiClient.listDeals({ companyId, pageSize: 100 }),
      apiClient.listEvidence(companyId),
      apiClient.listAnalyses(companyId),
      apiClient.listActivities({ companyId, pageSize: 50 }),
      apiClient.listTasks({ companyId, pageSize: 50 }),
      apiClient.listProfiles(),
    ]);
    return { compRes, dealsRes, evRes, anRes, actRes, taskRes, profRes };
  }, [companyId]);

  const applyAll = useCallback(
    (res: Awaited<ReturnType<typeof fetchAll>>) => {
      setCompany(res.compRes.data);
      syncEditForm(res.compRes.data);
      setDeals(res.dealsRes.data);
      setStageSelectByDeal(
        Object.fromEntries(res.dealsRes.data.map((d) => [d.id, d.stage]))
      );
      setEvidences(res.evRes.data);
      setAnalyses(res.anRes.data);
      setActivities(res.actRes.data);
      setTasks(res.taskRes.data);
      setProfiles(res.profRes.data);
    },
    [syncEditForm]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setCompanyConflict(false);
    try {
      const res = await fetchAll();
      applyAll(res);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setLoadError(err.message);
      } else {
        setLoadError("Não foi possível carregar os dados da empresa.");
      }
    } finally {
      setLoading(false);
    }
  }, [fetchAll, applyAll]);

  useEffect(() => {
    let active = true;
    fetchAll()
      .then((res) => {
        if (!active) return;
        applyAll(res);
        setLoadError(null);
        setCompanyConflict(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ApiClientError
            ? err.message
            : "Não foi possível carregar os dados da empresa."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAll, applyAll]);

  async function handleSaveCompany(event: FormEvent) {
    event.preventDefault();
    if (!company) return;
    setCompanySaveError(null);
    setCompanySaveSuccess(null);
    setCompanyConflict(false);
    setSavingCompany(true);

    try {
      const res = await apiClient.updateCompany(company.id, {
        version: company.version,
        name: editName.trim(),
        segment: editSegment.trim(),
        city: editCity.trim(),
        district: editDistrict.trim() || null,
        website: editWebsite.trim() || null,
        instagram: editInstagram.trim() || null,
        businessEmail: editEmail.trim() || null,
        businessPhone: editPhone.trim() || null,
        notes: editNotes.trim(),
      });
      setCompany(res.data);
      syncEditForm(res.data);
      setCompanySaveSuccess("Cadastro atualizado com sucesso.");
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 409 || err.code === "CONFLICT")) {
        setCompanyConflict(true);
        setCompanySaveError(
          "Conflito de versão (409): esta empresa foi alterada em outro local. Recarregue a versão atual."
        );
      } else if (err instanceof ApiClientError) {
        setCompanySaveError(err.message);
      } else {
        setCompanySaveError("Não foi possível salvar as alterações.");
      }
    } finally {
      setSavingCompany(false);
    }
  }

  async function handleMarkDoNotContact(event: FormEvent) {
    event.preventDefault();
    if (!company) return;
    setDncError(null);
    if (dncReason.trim().length < 3) {
      setDncError("Informe o motivo do bloqueio (mínimo 3 caracteres).");
      return;
    }

    setDncSubmitting(true);
    try {
      const res = await apiClient.updateCompany(company.id, {
        version: company.version,
        doNotContact: true,
        doNotContactReason: dncReason.trim(),
      });
      setCompany(res.data);
      setDncModalOpen(false);
      setDncReason("");
      await loadAll();
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 409 || err.code === "CONFLICT")) {
        setDncError("Conflito de versão (409). Recarregue a ficha antes de continuar.");
      } else if (err instanceof ApiClientError) {
        setDncError(err.message);
      } else {
        setDncError("Não foi possível marcar a empresa como Não contatar.");
      }
    } finally {
      setDncSubmitting(false);
    }
  }

  async function handleToggleArchive() {
    if (!company) return;
    setCompanySaveError(null);
    try {
      const res = await apiClient.updateCompany(company.id, {
        version: company.version,
        archived: !company.archivedAt,
      });
      setCompany(res.data);
      setCompanySaveSuccess(
        res.data.archivedAt ? "Empresa arquivada." : "Empresa reativada."
      );
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 409 || err.code === "CONFLICT")) {
        setCompanyConflict(true);
        setCompanySaveError("Conflito de versão (409). Recarregue a versão atual.");
      } else if (err instanceof ApiClientError) {
        setCompanySaveError(err.message);
      }
    }
  }

  async function handleCreateDeal(event: FormEvent) {
    event.preventDefault();
    if (!company) return;
    setDealFormError(null);

    if (dealService.trim().length < 2) {
      setDealFormError("Informe o serviço ofertado.");
      return;
    }

    let estimatedValueCents: number | null = null;
    if (dealEstimatedBrl.trim()) {
      const parsed = parseBrlInputToCents(dealEstimatedBrl);
      if (parsed === null) {
        setDealFormError("Valor estimado inválido. Use formato em reais, ex.: 3500,00.");
        return;
      }
      estimatedValueCents = parsed;
    }

    setDealSubmitting(true);
    try {
      const res = await apiClient.createDeal({
        companyId: company.id,
        prospectingProfileId: dealProfileId || null,
        service: dealService.trim(),
        estimatedValueCents,
        stage: dealStage,
      });
      setDeals((prev) => [res.data, ...prev]);
      setStageSelectByDeal((prev) => ({ ...prev, [res.data.id]: res.data.stage }));
      setNewDealOpen(false);
      setDealService("");
      setDealEstimatedBrl("");
      setDealProfileId("");
      setDealStage("researched");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setDealFormError(err.message);
      } else {
        setDealFormError("Não foi possível criar a negociação.");
      }
    } finally {
      setDealSubmitting(false);
    }
  }

  async function handleCreateEvidence(event: FormEvent) {
    event.preventDefault();
    if (!company) return;
    setEvError(null);
    if (!evSourceUrl.trim() || evExcerpt.trim().length < 3) {
      setEvError("Informe a origem e o trecho observado (mínimo 3 caracteres).");
      return;
    }

    setEvSubmitting(true);
    try {
      const observedAtIso = evObservedAt ? fromLocalDateTimeInputToIsoUtc(evObservedAt) : null;
      const res = await apiClient.createEvidence(company.id, {
        sourceUrl: evSourceUrl.trim(),
        kind: evKind,
        excerpt: evExcerpt.trim(),
        ...(observedAtIso ? { observedAt: observedAtIso } : {}),
      });
      setEvidences((prev) => [res.data, ...prev]);
      setEvSourceUrl("");
      setEvExcerpt("");
      setEvObservedAt("");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setEvError(err.message);
      } else {
        setEvError("Não foi possível registrar a evidência.");
      }
    } finally {
      setEvSubmitting(false);
    }
  }

  async function handleCreateActivity(event: FormEvent) {
    event.preventDefault();
    if (!company) return;
    setActError(null);
    if (actNote.trim().length < 2) {
      setActError("Descreva a interação realizada.");
      return;
    }

    setActSubmitting(true);
    try {
      const res = await apiClient.createActivity({
        companyId: company.id,
        dealId: actDealId || null,
        kind: actKind,
        note: actNote.trim(),
      });
      setActivities((prev) => [res.data, ...prev]);
      setActNote("");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setActError(err.message);
      } else {
        setActError("Não foi possível registrar a interação.");
      }
    } finally {
      setActSubmitting(false);
    }
  }

  async function handleCreateTask(event: FormEvent) {
    event.preventDefault();
    if (!company) return;
    setTaskError(null);
    const dueIso = fromLocalDateTimeInputToIsoUtc(taskDueLocal);
    if (taskTitle.trim().length < 2 || !dueIso) {
      setTaskError("Informe o título e o prazo da tarefa.");
      return;
    }

    setTaskSubmitting(true);
    try {
      const res = await apiClient.createTask({
        companyId: company.id,
        dealId: taskDealId || null,
        title: taskTitle.trim(),
        dueAt: dueIso,
      });
      setTasks((prev) => [res.data, ...prev]);
      setTaskTitle("");
      setTaskDueLocal(
        toLocalDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString())
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setTaskError(err.message);
      } else {
        setTaskError("Não foi possível criar a tarefa.");
      }
    } finally {
      setTaskSubmitting(false);
    }
  }

  async function handleTaskStatus(taskId: string, status: "completed" | "cancelled") {
    try {
      const res = await apiClient.updateTask(taskId, { status });
      setTasks((prev) => prev.map((t) => (t.id === res.data.id ? res.data : t)));
    } catch {
      // erro silencioso evitado: recarrega
      void loadAll();
    }
  }

  if (loading) {
    return <LoadingState message="Carregando ficha da empresa..." />;
  }

  if (loadError || !company) {
    return (
      <div className="space-y-4">
        <Link
          href="/empresas"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-primary)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Voltar para Empresas</span>
        </Link>
        <AlertBanner
          variant="error"
          title="Não foi possível carregar a empresa"
          message={loadError ?? "Empresa não encontrada."}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/empresas"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Voltar para Empresas</span>
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{company.name}</h1>
            {company.doNotContact ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-red-400 bg-red-100 px-3 py-0.5 text-xs font-bold text-red-950">
                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                NÃO CONTATAR
              </span>
            ) : null}
            {company.archivedAt ? (
              <span className="inline-flex rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                Arquivada
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {company.segment} • {company.city}
            {company.district ? ` (${company.district})` : ""} • Versão {company.version}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!company.doNotContact ? (
            <button
              type="button"
              onClick={() => {
                setDncError(null);
                setDncReason("");
                setDncModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900 hover:bg-red-100"
            >
              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Marcar Não contatar</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleToggleArchive}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            {company.archivedAt ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reativar empresa</span>
              </>
            ) : (
              <>
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Arquivar empresa</span>
              </>
            )}
          </button>
        </div>
      </div>

      <OutreachWorkbench
        company={company}
        deals={deals}
        onActivityCreated={(activity) => setActivities((current) => [activity, ...current])}
        onTaskCreated={(task) => setTasks((current) => [task, ...current])}
      />

      {/* Cadastro com controle de versão */}
      <section
        aria-label="Dados cadastrais"
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <h2 className="text-base font-bold text-[var(--text-primary)]">Dados cadastrais</h2>

        {companySaveError ? (
          <AlertBanner
            variant="error"
            className="mt-3"
            message={companySaveError}
            action={
              companyConflict ? (
                <button
                  type="button"
                  onClick={() => void loadAll()}
                  className="rounded border border-red-400 bg-white px-3 py-1 text-xs font-semibold text-red-900 hover:bg-red-100"
                >
                  Recarregar versão atual
                </button>
              ) : undefined
            }
          />
        ) : null}

        {companySaveSuccess ? (
          <AlertBanner variant="success" className="mt-3" message={companySaveSuccess} />
        ) : null}

        <form onSubmit={handleSaveCompany} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="edit-name" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Nome
            </label>
            <input
              id="edit-name"
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="edit-segment" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Segmento
            </label>
            <input
              id="edit-segment"
              type="text"
              required
              value={editSegment}
              onChange={(e) => setEditSegment(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="edit-city" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Cidade
            </label>
            <input
              id="edit-city"
              type="text"
              required
              value={editCity}
              onChange={(e) => setEditCity(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="edit-district" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Bairro / Região
            </label>
            <input
              id="edit-district"
              type="text"
              value={editDistrict}
              onChange={(e) => setEditDistrict(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="edit-website" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Site
            </label>
            <input
              id="edit-website"
              type="text"
              value={editWebsite}
              onChange={(e) => setEditWebsite(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="edit-instagram" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Instagram
            </label>
            <input
              id="edit-instagram"
              type="text"
              value={editInstagram}
              onChange={(e) => setEditInstagram(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="edit-email" className="block text-xs font-semibold text-[var(--text-secondary)]">
              E-mail comercial
            </label>
            <input
              id="edit-email"
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="edit-phone" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Telefone comercial
            </label>
            <input
              id="edit-phone"
              type="text"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="edit-notes" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Observações
            </label>
            <textarea
              id="edit-notes"
              rows={2}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={savingCompany}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {savingCompany ? "Salvando..." : "Salvar cadastro"}
            </button>
          </div>
        </form>
      </section>

      {/* Negociações */}
      <section
        aria-label="Negociações da empresa"
        className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Negociações ({deals.length})
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Uma empresa pode possuir múltiplas negociações independentes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDealFormError(null);
              setNewDealOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nova negociação</span>
          </button>
        </div>

        {deals.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Nenhuma negociação registrada para esta empresa.
          </p>
        ) : (
          <div className="space-y-3">
            {deals.map((deal) => (
              <div
                key={deal.id}
                className="flex flex-col gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{deal.service}</span>
                    <DealStageBadge stage={deal.stage} />
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Valor estimado: {formatCurrencyBrlFromCents(deal.estimatedValueCents)} • Versão{" "}
                    {deal.version} • Atualizada em {formatDateTimePtBr(deal.updatedAt)}
                  </p>
                  {deal.lostReason ? (
                    <p className="mt-1 text-xs text-red-800">
                      Motivo da perda: {deal.lostReason}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={`deal-stage-${deal.id}`} className="sr-only">
                    Nova etapa para {deal.service}
                  </label>
                  <select
                    id={`deal-stage-${deal.id}`}
                    value={stageSelectByDeal[deal.id] ?? deal.stage}
                    onChange={(e) =>
                      setStageSelectByDeal((prev) => ({
                        ...prev,
                        [deal.id]: e.target.value as DealStage,
                      }))
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs font-medium"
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
                      const target = stageSelectByDeal[deal.id] ?? deal.stage;
                      setStageModalDeal(deal);
                      setStageModalTarget(target);
                    }}
                    className="rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  >
                    Mover etapa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Evidências informadas pelo usuário */}
      <section
        aria-label="Evidências informadas"
        className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Evidências informadas ({evidences.length})
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Registros observados manualmente (não equivalem a verificação automática externa).
          </p>
        </div>

        <form onSubmit={handleCreateEvidence} className="grid grid-cols-1 gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 sm:grid-cols-3">
          {evError ? (
            <div className="sm:col-span-3">
              <AlertBanner variant="error" message={evError} />
            </div>
          ) : null}

          <div>
            <label htmlFor="ev-source" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Origem / URL <span className="text-red-700">*</span>
            </label>
            <input
              id="ev-source"
              type="text"
              required
              value={evSourceUrl}
              onChange={(e) => setEvSourceUrl(e.target.value)}
              placeholder="https://... ou WhatsApp"
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ev-kind" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Tipo
            </label>
            <select
              id="ev-kind"
              value={evKind}
              onChange={(e) => setEvKind(e.target.value as EvidenceKind)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            >
              {EVIDENCE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {EVIDENCE_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ev-date" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Data observada (opcional)
            </label>
            <input
              id="ev-date"
              type="datetime-local"
              value={evObservedAt}
              onChange={(e) => setEvObservedAt(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="ev-excerpt" className="block text-xs font-semibold text-[var(--text-secondary)]">
              Trecho observado <span className="text-red-700">*</span>
            </label>
            <textarea
              id="ev-excerpt"
              rows={2}
              required
              value={evExcerpt}
              onChange={(e) => setEvExcerpt(e.target.value)}
              placeholder="Descreva objetivamente o que foi observado na fonte..."
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={evSubmitting}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {evSubmitting ? "Salvando..." : "Adicionar evidência"}
            </button>
          </div>
        </form>

        {evidences.length > 0 ? (
          <ul className="space-y-2">
            {evidences.map((ev) => (
              <li
                key={ev.id}
                className="rounded-md border border-[var(--border-subtle)] bg-white p-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {EVIDENCE_KIND_LABELS[ev.kind]} — {ev.sourceUrl}
                  </span>
                  <span>Observada em {formatDateTimePtBr(ev.observedAt)}</span>
                </div>
                <p className="mt-1 text-sm text-[var(--text-primary)]">{ev.excerpt}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* Painel de Análise por IA */}
      <CompanyAiPanel
        company={company}
        profiles={profiles}
        evidences={evidences}
        analyses={analyses}
        onAnalysisCreated={(created) => setAnalyses((prev) => [created, ...prev])}
      />

      {/* Atividades e Tarefas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Atividades */}
        <section
          aria-label="Histórico de atividades"
          className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Atividades ({activities.length})
          </h2>

          <form onSubmit={handleCreateActivity} className="space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            {actError ? <AlertBanner variant="error" message={actError} /> : null}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                aria-label="Tipo de atividade"
                value={actKind}
                onChange={(e) => setActKind(e.target.value as ActivityKind)}
                className="rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
              >
                {ACTIVITY_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {ACTIVITY_KIND_LABELS[k]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Negociação vinculada"
                value={actDealId}
                onChange={(e) => setActDealId(e.target.value)}
                className="rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">Empresa (geral)</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.service}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              aria-label="Descrição da interação"
              rows={2}
              required
              value={actNote}
              onChange={(e) => setActNote(e.target.value)}
              placeholder="Registre uma interação com a empresa..."
              className="w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              disabled={actSubmitting}
              className="rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {actSubmitting ? "Registrando..." : "Registrar atividade"}
            </button>
          </form>

          {activities.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">Nenhuma atividade registrada.</p>
          ) : (
            <ul className="space-y-2">
              {activities.map((act) => (
                <li
                  key={act.id}
                  className="rounded-md border border-[var(--border-subtle)] bg-white p-3 text-xs"
                >
                  <div className="flex flex-wrap justify-between gap-2 text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {ACTIVITY_KIND_LABELS[act.kind]}
                      {act.dealService ? ` • ${act.dealService}` : ""}
                    </span>
                    <span>{formatDateTimePtBr(act.occurredAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--text-primary)]">{act.note}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tarefas */}
        <section
          aria-label="Tarefas vinculadas"
          className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
        >
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Tarefas ({tasks.length})
          </h2>

          <form onSubmit={handleCreateTask} className="space-y-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
            {taskError ? <AlertBanner variant="error" message={taskError} /> : null}
            <input
              aria-label="Título da tarefa"
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Ex.: Retornar contato por telefone"
              className="w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-1.5 text-sm"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                aria-label="Prazo da tarefa"
                type="datetime-local"
                required
                value={taskDueLocal}
                onChange={(e) => setTaskDueLocal(e.target.value)}
                className="rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
              />
              <select
                aria-label="Negociação da tarefa"
                value={taskDealId}
                onChange={(e) => setTaskDealId(e.target.value)}
                className="rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">Empresa (geral)</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.service}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={taskSubmitting}
              className="rounded-md bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {taskSubmitting ? "Criando..." : "Criar tarefa"}
            </button>
          </form>

          {tasks.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">Nenhuma tarefa vinculada.</p>
          ) : (
            <ul className="space-y-2">
              {tasks.map((task) => {
                const overdue = isTaskOverdue(task.dueAt, task.status);
                return (
                  <li
                    key={task.id}
                    className="flex flex-col gap-2 rounded-md border border-[var(--border-subtle)] bg-white p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {task.title}
                        </span>
                        <TaskStatusBadge status={task.status} isOverdue={overdue} />
                      </div>
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        Prazo: {formatDateTimePtBr(task.dueAt)}
                        {task.dealService ? ` • ${task.dealService}` : ""}
                      </p>
                    </div>
                    {task.status === "pending" ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleTaskStatus(task.id, "completed")}
                          className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-900 hover:bg-emerald-100"
                        >
                          Concluir
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTaskStatus(task.id, "cancelled")}
                          className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Modal Não contatar */}
      <Modal
        open={dncModalOpen}
        onClose={() => setDncModalOpen(false)}
        title="Marcar empresa como Não contatar"
        description="Esta ação bloqueia a preparação de abordagem por IA e preserva o pedido de interrupção."
      >
        <form onSubmit={handleMarkDoNotContact} className="space-y-4">
          {dncError ? <AlertBanner variant="error" message={dncError} /> : null}
          <div>
            <label
              htmlFor="dnc-reason"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Motivo obrigatório <span className="text-red-700">*</span>
            </label>
            <textarea
              id="dnc-reason"
              rows={3}
              required
              minLength={3}
              value={dncReason}
              onChange={(e) => setDncReason(e.target.value)}
              placeholder="Ex.: Solicitou remoção da lista por e-mail em 18/12."
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDncModalOpen(false)}
              className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={dncSubmitting}
              className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {dncSubmitting ? "Confirmando..." : "Confirmar bloqueio"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Nova Negociação */}
      <Modal
        open={newDealOpen}
        onClose={() => setNewDealOpen(false)}
        title="Nova negociação"
        description={`Empresa: ${company.name}`}
      >
        <form onSubmit={handleCreateDeal} className="space-y-4">
          {dealFormError ? <AlertBanner variant="error" message={dealFormError} /> : null}
          <div>
            <label htmlFor="deal-service" className="block text-sm font-medium text-[var(--text-primary)]">
              Serviço ofertado <span className="text-red-700">*</span>
            </label>
            <input
              id="deal-service"
              type="text"
              required
              value={dealService}
              onChange={(e) => setDealService(e.target.value)}
              placeholder="Ex.: Site + Fluxo de Agendamento"
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="deal-profile" className="block text-sm font-medium text-[var(--text-primary)]">
              Perfil de prospecção (opcional)
            </label>
            <select
              id="deal-profile"
              value={dealProfileId}
              onChange={(e) => setDealProfileId(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            >
              <option value="">Sem perfil vinculado</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="deal-value" className="block text-sm font-medium text-[var(--text-primary)]">
                Valor estimado (R$)
              </label>
              <input
                id="deal-value"
                type="text"
                inputMode="decimal"
                value={dealEstimatedBrl}
                onChange={(e) => setDealEstimatedBrl(e.target.value)}
                placeholder="Ex.: 4500,00"
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="deal-initial-stage" className="block text-sm font-medium text-[var(--text-primary)]">
                Etapa inicial
              </label>
              <select
                id="deal-initial-stage"
                value={dealStage}
                onChange={(e) =>
                  setDealStage(e.target.value as "researched" | "contacted" | "replied")
                }
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
              >
                <option value="researched">Pesquisado</option>
                <option value="contacted">Contatado</option>
                <option value="replied">Respondeu</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewDealOpen(false)}
              className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={dealSubmitting}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {dealSubmitting ? "Criando..." : "Criar negociação"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal de mudança de etapa */}
      <DealStageModal
        deal={stageModalDeal}
        targetStage={stageModalTarget}
        open={Boolean(stageModalDeal && stageModalTarget)}
        onClose={() => {
          setStageModalDeal(null);
          setStageModalTarget(null);
        }}
        onUpdated={(updated) => {
          setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
          setStageSelectByDeal((prev) => ({ ...prev, [updated.id]: updated.stage }));
          void loadAll();
        }}
        onReloadRequired={() => {
          void loadAll();
        }}
      />
    </div>
  );
}
