"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  CheckSquare,
  FileSpreadsheet,
  Filter,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Target,
  X,
} from "lucide-react";
import type { AppShellProps } from "@/contracts/ui-shell";
import { apiClient } from "@/lib/api-client";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/encontrar-clientes", label: "Encontrar clientes", icon: Search },
  { href: "/perfis", label: "Perfis", icon: Target },
  { href: "/empresas", label: "Empresas", icon: Building2 },
  { href: "/funil", label: "Funil", icon: Filter },
  { href: "/tarefas", label: "Tarefas", icon: CheckSquare },
  { href: "/historico", label: "Histórico", icon: History },
  { href: "/importacao", label: "Importação CSV", icon: FileSpreadsheet },
] as const;

export function AppShell({ user, workspace, systemStatus, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const hasBlockers =
    !systemStatus.dbConfigured ||
    !systemStatus.authConfigured ||
    systemStatus.blockers.length > 0;

  function isActivePath(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      if (systemStatus.demoMode) {
        await apiClient.demoSession({ action: "logout" });
      } else {
        await apiClient.signOutNeonAuth();
      }
      router.push("/login");
      router.refresh();
    } catch {
      setLogoutError("Não foi possível encerrar a sessão. Tente novamente.");
      setLoggingOut(false);
    }
  }

  const navContent = (
    <nav aria-label="Navegação principal" className="flex-1 space-y-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActivePath(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileMenuOpen(false)}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-[var(--accent-primary)] text-white"
                : "text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Pular para o conteúdo
      </a>

      {/* Barra lateral fixa em desktop (lg+) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-[var(--border-subtle)] lg:bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-subtle)] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Konnexy CRM
          </p>
          <p className="mt-0.5 truncate text-sm font-bold text-[var(--text-primary)]">
            {workspace.name}
          </p>
        </div>

        {navContent}

        <div className="border-t border-[var(--border-subtle)] p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
              {user.name || "Proprietário"}
            </p>
            <p className="truncate text-xs text-[var(--text-secondary)]">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{loggingOut ? "Saindo..." : "Sair"}</span>
          </button>
        </div>
      </aside>

      {/* Gaveta móvel / tablet (< lg) */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-[var(--bg-surface)] shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Konnexy CRM
                </p>
                <p className="text-sm font-bold text-[var(--text-primary)]">{workspace.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {navContent}

            <div className="border-t border-[var(--border-subtle)] p-4">
              <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                {user.name || "Proprietário"}
              </p>
              <p className="mb-3 truncate text-xs text-[var(--text-secondary)]">{user.email}</p>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{loggingOut ? "Saindo..." : "Sair"}</span>
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        {/* Cabeçalho mobile/tablet */}
        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
              aria-expanded={mobileMenuOpen}
              className="rounded-md border border-[var(--border-subtle)] p-2 text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div>
              <p className="text-sm font-bold text-[var(--text-primary)]">{workspace.name}</p>
              <p className="text-xs text-[var(--text-secondary)]">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="rounded-md border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            {loggingOut ? "Saindo..." : "Sair"}
          </button>
        </header>

        {/* Banner inequívoco de modo demonstração */}
        {systemStatus.demoMode ? (
          <div
            role="status"
            className="border-b border-amber-400 bg-amber-100 px-4 py-2.5 text-center text-xs font-bold tracking-wide text-amber-950 sm:text-sm"
          >
            MODO DEMONSTRAÇÃO LOCAL — DADOS FICTÍCIOS EM MEMÓRIA
          </div>
        ) : null}

        {/* Aviso de bloqueios de infraestrutura */}
        {hasBlockers ? (
          <div
            role="alert"
            className="border-b border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <div className="mx-auto flex max-w-7xl items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Atenção: pendências de configuração do ambiente</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs sm:text-sm">
                  {!systemStatus.dbConfigured ? (
                    <li>Banco de dados não configurado no servidor (dbConfigured = false).</li>
                  ) : null}
                  {!systemStatus.authConfigured ? (
                    <li>Autenticação não configurada no servidor (authConfigured = false).</li>
                  ) : null}
                  {systemStatus.blockers.map((blocker, idx) => (
                    <li key={`${idx}-${blocker}`}>{blocker}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : null}

        {logoutError ? (
          <div role="alert" className="bg-red-50 px-4 py-2 text-sm text-red-900">
            {logoutError}
          </div>
        ) : null}

        <main id="conteudo-principal" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
