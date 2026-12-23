import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";

export function ProspectingGuide() {
  return (
    <section aria-labelledby="prospecting-guide-title" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">Seu teste com a Konnexy</p>
          <h2 id="prospecting-guide-title" className="mt-1 text-xl font-bold">Da pesquisa ao próximo contato</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">Encontre empresas da região, confira uma oportunidade para seu serviço e acompanhe cada conversa até a proposta.</p>
        </div>
        <Link href="/encontrar-clientes" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)]">
          <Search className="h-4 w-4" aria-hidden="true" /> Encontrar clientes <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <ol className="mt-6 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["1", "Pesquisar", "Escolha o público e pesquise no Google Maps."],
          ["2", "Conferir", "Confira o perfil, o site e a necessidade com a empresa."],
          ["3", "Conversar", "Adapte o rascunho e faça a abordagem."],
          ["4", "Acompanhar", "Registre a resposta, a tarefa e a proposta."],
        ].map(([number, title, description]) => (
          <li key={number} className="rounded-lg bg-[var(--bg-muted)] p-3">
            <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bg-surface)] text-xs font-bold text-[var(--accent-primary)]">{number}</span>
            <strong>{title}</strong><p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
