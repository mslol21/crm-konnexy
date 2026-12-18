"use client";

import {
  ANALYSIS_PRIORITY_LABELS,
  DEAL_STAGE_LABELS,
  TASK_STATUS_LABELS,
  type AnalysisPriority,
  type DealStage,
  type TaskStatus,
} from "@/contracts";

const DEAL_STAGE_CLASSES: Record<DealStage, string> = {
  researched: "border-slate-300 bg-slate-100 text-slate-800",
  contacted: "border-blue-300 bg-blue-50 text-blue-900",
  replied: "border-indigo-300 bg-indigo-50 text-indigo-900",
  qualified: "border-cyan-300 bg-cyan-50 text-cyan-900",
  proposal: "border-amber-300 bg-amber-50 text-amber-900",
  won: "border-emerald-300 bg-emerald-50 text-emerald-900",
  lost: "border-red-300 bg-red-50 text-red-900",
};

const TASK_STATUS_CLASSES: Record<TaskStatus, string> = {
  pending: "border-amber-300 bg-amber-50 text-amber-900",
  completed: "border-emerald-300 bg-emerald-50 text-emerald-900",
  cancelled: "border-slate-300 bg-slate-100 text-slate-700",
};

const PRIORITY_CLASSES: Record<AnalysisPriority, string> = {
  low: "border-slate-300 bg-slate-100 text-slate-800",
  medium: "border-amber-300 bg-amber-50 text-amber-900",
  high: "border-red-300 bg-red-50 text-red-900",
};

export function DealStageBadge({ stage }: { stage: DealStage }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${DEAL_STAGE_CLASSES[stage]}`}
    >
      {DEAL_STAGE_LABELS[stage]}
    </span>
  );
}

export function TaskStatusBadge({ status, isOverdue }: { status: TaskStatus; isOverdue?: boolean }) {
  if (status === "pending" && isOverdue) {
    return (
      <span className="inline-flex items-center rounded-full border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-900">
        Vencida
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TASK_STATUS_CLASSES[status]}`}
    >
      {TASK_STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: AnalysisPriority }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${PRIORITY_CLASSES[priority]}`}
    >
      Prioridade {ANALYSIS_PRIORITY_LABELS[priority]}
    </span>
  );
}
