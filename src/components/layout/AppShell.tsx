"use client";

import type { AppShellProps } from "@/contracts/ui-shell";

export function AppShell({ user, workspace, systemStatus, children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <span className="font-semibold">{workspace.name}</span>
          <span className="text-sm text-[var(--text-secondary)]">
            {user.email} {systemStatus.demoMode ? "(DEMO)" : ""}
          </span>
        </div>
      </header>
      <main id="conteudo-principal" className="mx-auto max-w-7xl p-4">
        {children}
      </main>
    </div>
  );
}
