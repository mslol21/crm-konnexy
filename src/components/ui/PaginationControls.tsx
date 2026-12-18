"use client";

import type { PaginationMeta } from "@/contracts";

interface PaginationControlsProps {
  pagination: PaginationMeta;
  onPageChange: (nextPage: number) => void;
}

export function PaginationControls({ pagination, onPageChange }: PaginationControlsProps) {
  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.pageSize));
  const canPrev = pagination.page > 1;
  const canNext = pagination.page < totalPages;

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-sm text-[var(--text-secondary)] sm:flex-row">
      <p>
        Página <strong className="text-[var(--text-primary)]">{pagination.page}</strong> de{" "}
        <strong className="text-[var(--text-primary)]">{totalPages}</strong> ({pagination.total}{" "}
        {pagination.total === 1 ? "registro" : "registros"})
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(pagination.page - 1)}
          disabled={!canPrev}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Anterior
        </button>
        <button
          type="button"
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={!canNext}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Próxima
        </button>
      </div>
    </div>
  );
}
