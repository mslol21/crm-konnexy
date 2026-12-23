"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Search } from "lucide-react";
import { DISCOVERY_REGIONS, DISCOVERY_SEGMENTS, DISCOVERY_SERVICES, discoveryServiceMatchesSegment, type DiscoveryCandidate, type DiscoverySearchInput, type DiscoverySearchResult } from "@/contracts/discovery";
import { discoveryClient } from "@/lib/discovery-client";
import { GoogleMapsReference } from "@/components/companies/GoogleMapsReference";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { companyResearchLink, safePublicLink } from "@/components/companies/prospecting-helpers";

const fieldClass = "mt-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm text-[var(--text-primary)]";
const secondaryClass = "inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-muted)] disabled:opacity-50";

function CandidateCard({ candidate, selected, disabled, onToggle }: { candidate: DiscoveryCandidate; selected: boolean; disabled: boolean; onToggle: () => void }) {
  const [draft, setDraft] = useState(candidate.draft);
  const [copyStatus, setCopyStatus] = useState("");
  const website = safePublicLink(candidate.website);
  const instagram = safePublicLink(candidate.instagram);
  async function copyDraft() {
    try { await navigator.clipboard.writeText(draft); setCopyStatus("Rascunho copiado. Faça o envio pelo canal que você confirmou."); }
    catch { setCopyStatus("Não foi possível copiar. Selecione o texto do rascunho e copie manualmente."); }
  }
  return (
    <article className={`rounded-xl border bg-[var(--bg-surface)] p-5 ${selected ? "border-[var(--accent-primary)]" : "border-[var(--border-subtle)]"}`}>
      <div className="flex items-start justify-between gap-3">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" checked={selected} disabled={disabled || Boolean(candidate.existingCompanyId)} onChange={onToggle} className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent-primary)]" aria-label={`Selecionar ${candidate.name}`} />
          <span><strong className="block text-lg">{candidate.name}</strong><span className="mt-1 block text-xs text-[var(--text-secondary)]">{candidate.segment} · {candidate.city}{candidate.district ? ` · ${candidate.district}` : ""}</span></span>
        </label>
        <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-medium ${candidate.priority === "review_first" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{candidate.priority === "review_first" ? "Conferir primeiro" : "Pesquisar contato"}</span>
      </div>
      {candidate.address ? <p className="mt-3 text-xs text-[var(--text-secondary)]">{candidate.address}</p> : null}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Por que entrou na lista</h3><ul className="mt-2 list-disc space-y-1 pl-4 text-sm">{candidate.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></div>
        <div><h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Confirmar antes de abordar</h3><ul className="mt-2 list-disc space-y-1 pl-4 text-sm">{candidate.checks.map((check) => <li key={check}>{check}</li>)}</ul></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <a className={secondaryClass} href={candidate.sourceUrl} target="_blank" rel="noopener noreferrer">Fonte OSM <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
        <a className={secondaryClass} href={companyResearchLink(candidate.name, candidate.city)} target="_blank" rel="noopener noreferrer">Conferir no Maps <ExternalLink className="h-3 w-3" aria-hidden="true" /></a>
        {website ? <a className={secondaryClass} href={website} target="_blank" rel="noopener noreferrer">Site informado</a> : null}
        {instagram ? <a className={secondaryClass} href={instagram} target="_blank" rel="noopener noreferrer">Instagram informado</a> : null}
      </div>
      <p className="mt-3 text-xs text-[var(--text-secondary)]">Contato na fonte: {candidate.businessPhone || "não informado"}. Consulte a fonte e confirme se é comercial e está atualizado.</p>
      <details className="mt-4 rounded-lg border border-[var(--border-subtle)] p-3">
        <summary className="cursor-pointer text-sm font-semibold">Preparar abordagem</summary>
        <label className="mt-3 block text-xs font-medium" htmlFor={`draft-${candidate.id}`}>Rascunho para copiar — adapte após pesquisar</label>
        <textarea id={`draft-${candidate.id}`} value={draft} maxLength={2600} onChange={(event) => { setDraft(event.target.value); setCopyStatus(""); }} rows={5} className={fieldClass} />
        <button type="button" onClick={() => void copyDraft()} disabled={!draft.trim()} className={`${secondaryClass} mt-2`}><Copy className="h-3 w-3" aria-hidden="true" /> Copiar rascunho</button>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">Texto baseado em um modelo, sem análise de IA. Esta edição serve para copiar; não é enviada ou salva como contato realizado.</p>
        {copyStatus ? <p role="status" className="mt-2 text-xs">{copyStatus}</p> : null}
      </details>
      <p className="mt-3 text-xs text-[var(--text-secondary)]">Consultado em {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(candidate.observedAt))}. Necessidade e interesse ainda não confirmados.</p>
      {candidate.existingCompanyId ? <Link href={`/empresas/${candidate.existingCompanyId}`} className="mt-3 inline-block text-sm font-semibold text-[var(--accent-primary)] underline">Já está no CRM — abrir ficha</Link> : null}
    </article>
  );
}

export default function EncontrarClientesPage() {
  const [input, setInput] = useState<DiscoverySearchInput>({ region: "guaianases", segment: "petshop", service: "website" });
  const [result, setResult] = useState<DiscoverySearchResult | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Array<{ candidateId: string; companyId: string; created: boolean }>>([]);
  const requestActive = useRef(false);
  async function search(event: FormEvent) {
    event.preventDefault();
    if (requestActive.current) return;
    requestActive.current = true; setLoading(true); setError(null); setResult(null); setSelected([]); setSaved([]);
    try { setResult(await discoveryClient.search(input)); }
    catch (err) { setError(err instanceof Error ? err.message : "Não foi possível pesquisar agora."); }
    finally { requestActive.current = false; setLoading(false); }
  }
  async function saveSelected() {
    if (!result || !selected.length || requestActive.current) return;
    requestActive.current = true; setSaving(true); setError(null);
    try {
      const response = await discoveryClient.save({ searchId: result.id, candidateIds: selected });
      setSaved(response.saved); setSelected([]);
      setResult((current) => current ? { ...current, candidates: current.candidates.map((candidate) => ({ ...candidate, existingCompanyId: response.saved.find((item) => item.candidateId === candidate.id)?.companyId || candidate.existingCompanyId })) } : current);
    } catch (err) { setError(err instanceof Error ? err.message : "Não foi possível salvar. Sua seleção foi mantida."); }
    finally { requestActive.current = false; setSaving(false); }
  }
  const fallbackQuery = `${DISCOVERY_SEGMENTS[input.segment]} ${DISCOVERY_REGIONS[input.region].label}`;
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-primary)]">Prospecção Konnexy</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Encontrar clientes</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">Use o Google Maps como referência para pesquisar e conferir empresas. Registre sua oportunidade com o link do perfil e acompanhe a abordagem no CRM.</p>
      </header>
      <GoogleMapsReference selection={input} />
      <form onSubmit={(event) => void search(event)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="text-sm font-semibold" htmlFor="discovery-service">Seu serviço<select id="discovery-service" className={fieldClass} value={input.service} disabled={loading || saving} onChange={(event) => { const service = event.target.value as DiscoverySearchInput["service"]; setInput({ ...input, service, segment: discoveryServiceMatchesSegment(service, input.segment) ? input.segment : service === "cardapio" ? "restaurante" : "petshop" }); }}>{Object.entries(DISCOVERY_SERVICES).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></label>
          <label className="text-sm font-semibold" htmlFor="discovery-segment">Tipo de negócio<select id="discovery-segment" className={fieldClass} value={input.segment} disabled={loading || saving} onChange={(event) => setInput({ ...input, segment: event.target.value as DiscoverySearchInput["segment"] })}>{Object.entries(DISCOVERY_SEGMENTS).filter(([key]) => discoveryServiceMatchesSegment(input.service, key)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label className="text-sm font-semibold" htmlFor="discovery-region">Região<select id="discovery-region" className={fieldClass} value={input.region} disabled={loading || saving} onChange={(event) => setInput({ ...input, region: event.target.value as DiscoverySearchInput["region"] })}>{Object.entries(DISCOVERY_REGIONS).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></label>
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">Busca gratuita em dados abertos do OpenStreetMap, em uma área aproximada de 3 km. Os resultados podem ser incompletos ou antigos. A prioridade organiza a conferência; não indica chance de compra.</p>
          <button disabled={loading || saving} type="submit" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"><Search className="h-4 w-4" aria-hidden="true" />{loading ? "Pesquisando empresas…" : "Buscar empresas"}</button>
        </div>
      </form>
      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">Até 8 pesquisas novas em 24 horas, com 30 segundos entre elas. Resultados recentes são reutilizados por até 7 dias. A consulta de segmento e região é feita pela <a href="https://ovp.dresel.systems/faq.html" target="_blank" rel="noopener noreferrer" className="underline">Overpass da Dresel</a>.</p>
      {error ? <AlertBanner variant="error" title="Não foi possível concluir" message={error} /> : null}
      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]"><span>Também pode pesquisar e cadastrar:</span><a className="font-semibold text-[var(--accent-primary)] underline" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`} target="_blank" rel="noopener noreferrer">Abrir pesquisa no Maps</a><Link href="/empresas" className="font-semibold text-[var(--accent-primary)] underline">Cadastro manual</Link><Link href="/importacao" className="font-semibold text-[var(--accent-primary)] underline">Importar CSV</Link></div>
      {loading ? <p role="status" className="rounded-lg bg-[var(--bg-muted)] p-4 text-sm">Consultando a fonte pública. Isso pode levar alguns segundos.</p> : null}
      {saved.length ? <section role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"><h2 className="flex items-center gap-2 font-semibold"><Check className="h-4 w-4" aria-hidden="true" />{saved.filter((item) => item.created).length} empresa(s) adicionada(s) · {saved.filter((item) => !item.created).length} já cadastrada(s)</h2><p className="mt-2">Abra a ficha para conferir os dados e preparar o contato. As novas empresas têm negociação em Pesquisado e tarefa de verificação.</p><div className="mt-3 flex flex-wrap gap-3">{saved.map((item) => <Link key={item.candidateId} href={`/empresas/${item.companyId}`} className="font-semibold underline">{result?.candidates.find((candidate) => candidate.id === item.candidateId)?.name || "Abrir empresa"}</Link>)}<Link href="/funil" className="font-semibold underline">Ver funil</Link><Link href="/tarefas" className="font-semibold underline">Ver tarefas</Link></div></section> : null}
      {result ? <section aria-labelledby="discovery-results-title" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 id="discovery-results-title" className="text-lg font-bold">{result.candidates.length} empresa(s) para pesquisar</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">{DISCOVERY_SEGMENTS[result.input.segment]} · {DISCOVERY_REGIONS[result.input.region].label} · {DISCOVERY_SERVICES[result.input.service].label}{result.cached ? " · Pesquisa recente reutilizada" : ""}</p></div><button type="button" disabled={!selected.length || saving} onClick={() => void saveSelected()} className="rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Salvando…" : `Salvar ${selected.length} selecionada(s)`}</button></div>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{result.coverageNote} Selecione até 20. Salvar cria empresa, evidência, negociação e tarefa; nenhuma mensagem é enviada.</p>
        {!result.candidates.length ? <div className="rounded-lg border border-[var(--border-subtle)] p-6 text-sm">Nenhuma empresa encontrada nesta fonte para a seleção. Tente outro segmento ou região, ou use a pesquisa no Maps e o cadastro manual. Isso não significa que não existam empresas no local.</div> : null}
        <div className="grid gap-4 xl:grid-cols-2">{result.candidates.map((candidate) => <CandidateCard key={`${result.id}-${candidate.id}`} candidate={candidate} selected={selected.includes(candidate.id)} disabled={saving || (selected.length >= 20 && !selected.includes(candidate.id))} onToggle={() => setSelected((current) => current.includes(candidate.id) ? current.filter((id) => id !== candidate.id) : current.length < 20 ? [...current, candidate.id] : current)} />)}</div>
        <p className="text-xs text-[var(--text-secondary)]"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">© OpenStreetMap contributors · Dados sob ODbL</a>. {result.attribution}</p>
      </section> : null}
      {!result && !loading ? <section className="rounded-xl bg-[var(--bg-muted)] p-5 text-sm"><h2 className="font-semibold">Comece com uma lista pequena</h2><p className="mt-2 max-w-3xl leading-relaxed text-[var(--text-secondary)]">Pesquise petshops de Guaianases para oferecer presença digital. Salve até 5 empresas, confirme os canais e faça uma abordagem personalizada. Registre as respostas na ficha e use o funil para acompanhar propostas e vendas.</p><p className="mt-3 text-xs text-[var(--text-secondary)]">Este fluxo funciona sem créditos de IA. A análise de IA, quando liberada pelo provedor, é uma etapa opcional na ficha.</p></section> : null}
    </div>
  );
}
