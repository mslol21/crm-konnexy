"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import {
  formatDateTimePtBr,
  type Company,
  type Deal,
  type PaginationMeta,
  type Task,
} from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { Modal } from "@/components/ui/Modal";
import { PaginationControls } from "@/components/ui/PaginationControls";
import { TaskStatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState, LoadingState } from "@/components/ui/StateBlocks";
import {
  fromLocalDateTimeInputToIsoUtc,
  isTaskOverdue,
  toLocalDateTimeInput,
} from "@/components/utils/helpers";

type TaskFilter = "pending" | "overdue" | "completed" | "cancelled" | "all";

export default function TarefasPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    total: 0,
  });
  const [filter, setFilter] = useState<TaskFilter>("pending");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [companies, setCompanies] = useState<Company[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [dueLocal, setDueLocal] = useState(() => toLocalDateTimeInput(new Date().toISOString()));
  const [companyId, setCompanyId] = useState("");
  const [dealId, setDealId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listTasks({
        page,
        pageSize: 20,
        ...(filter === "overdue"
          ? { status: "pending", overdueOnly: "true" }
          : filter === "all"
            ? {}
            : { status: filter }),
      });
      setTasks(res.data);
      setPagination(res.pagination);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Não foi possível carregar as tarefas.");
      }
    } finally {
      setLoading(false);
    }
  }, [page, filter]);

  useEffect(() => {
    let active = true;
    apiClient
      .listTasks({
        page,
        pageSize: 20,
        ...(filter === "overdue"
          ? { status: "pending", overdueOnly: "true" }
          : filter === "all"
            ? {}
            : { status: filter }),
      })
      .then((res) => {
        if (!active) return;
        setTasks(res.data);
        setPagination(res.pagination);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError ? err.message : "Não foi possível carregar as tarefas."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, filter]);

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
        // Opcional para criação de tarefa
      }
    }
    void loadOptions();
  }, []);

  async function handleCreateTask(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const dueIso = fromLocalDateTimeInputToIsoUtc(dueLocal);
    if (title.trim().length < 2 || !dueIso) {
      setFormError("Informe o título da tarefa e um prazo válido.");
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.createTask({
        title: title.trim(),
        dueAt: dueIso,
        companyId: companyId || null,
        dealId: dealId || null,
      });
      setModalOpen(false);
      setTitle("");
      setCompanyId("");
      setDealId("");
      setPage(1);
      await loadTasks();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError("Não foi possível criar a tarefa.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateStatus(id: string, status: "completed" | "cancelled") {
    try {
      const res = await apiClient.updateTask(id, { status });
      setTasks((prev) => prev.map((t) => (t.id === res.data.id ? res.data : t)));
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      }
    }
  }

  const availableDeals = companyId
    ? deals.filter((d) => d.companyId === companyId)
    : deals;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Tarefas</h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Acompanhamento de prazos e retornos pendentes, vencidos e concluídos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nova tarefa</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtros de tarefas">
        {(
          [
            { key: "pending", label: "Pendentes" },
            { key: "overdue", label: "Vencidas" },
            { key: "completed", label: "Concluídas" },
            { key: "cancelled", label: "Canceladas" },
            { key: "all", label: "Todas" },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setFilter(item.key);
              setPage(1);
            }}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium ${
              filter === item.key
                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                : "border-[var(--border-subtle)] bg-white text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? <AlertBanner variant="error" message={error} /> : null}

      {loading ? (
        <LoadingState message="Carregando tarefas..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          title="Nenhuma tarefa encontrada"
          description="Não há tarefas correspondentes ao filtro selecionado."
        />
      ) : (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  <th className="py-2.5 pr-4 font-semibold">Tarefa</th>
                  <th className="py-2.5 pr-4 font-semibold">Empresa / Negociação</th>
                  <th className="py-2.5 pr-4 font-semibold">Prazo</th>
                  <th className="py-2.5 pr-4 font-semibold">Situação</th>
                  <th className="py-2.5 font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {tasks.map((task) => {
                  const overdue = isTaskOverdue(task.dueAt, task.status);
                  return (
                    <tr key={task.id}>
                      <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">
                        {task.title}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[var(--text-secondary)]">
                        {task.companyId ? (
                          <Link
                            href={`/empresas/${task.companyId}`}
                            className="font-medium text-[var(--accent-primary)] hover:underline"
                          >
                            {task.companyName || "Ver empresa"}
                          </Link>
                        ) : (
                          <span>Geral</span>
                        )}
                        {task.dealService ? <p>{task.dealService}</p> : null}
                      </td>
                      <td className="py-3 pr-4 text-xs text-[var(--text-primary)]">
                        {formatDateTimePtBr(task.dueAt)}
                      </td>
                      <td className="py-3 pr-4">
                        <TaskStatusBadge status={task.status} isOverdue={overdue} />
                      </td>
                      <td className="py-3">
                        {task.status === "pending" ? (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleUpdateStatus(task.id, "completed")}
                              className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                            >
                              Concluir
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleUpdateStatus(task.id, "cancelled")}
                              className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-secondary)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <PaginationControls pagination={pagination} onPageChange={(p) => setPage(p)} />
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Nova tarefa">
        <form onSubmit={handleCreateTask} className="space-y-4">
          {formError ? <AlertBanner variant="error" message={formError} /> : null}

          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-[var(--text-primary)]">
              Título <span className="text-red-700">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Confirmar recebimento da proposta"
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="task-due" className="block text-sm font-medium text-[var(--text-primary)]">
              Prazo <span className="text-red-700">*</span>
            </label>
            <input
              id="task-due"
              type="datetime-local"
              required
              value={dueLocal}
              onChange={(e) => setDueLocal(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="task-company" className="block text-sm font-medium text-[var(--text-primary)]">
              Empresa (opcional)
            </label>
            <select
              id="task-company"
              value={companyId}
              onChange={(e) => {
                setCompanyId(e.target.value);
                setDealId("");
              }}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            >
              <option value="">Sem empresa vinculada</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="task-deal" className="block text-sm font-medium text-[var(--text-primary)]">
              Negociação (opcional)
            </label>
            <select
              id="task-deal"
              value={dealId}
              onChange={(e) => setDealId(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm"
            >
              <option value="">Sem negociação vinculada</option>
              {availableDeals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.service} {d.companyName ? `(${d.companyName})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {submitting ? "Salvando..." : "Criar tarefa"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
