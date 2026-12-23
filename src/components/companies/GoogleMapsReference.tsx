"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { DISCOVERY_REGIONS, DISCOVERY_SEGMENTS, type DiscoverySearchInput } from "@/contracts/discovery";
import { MapsReferenceSchema } from "@/contracts/maps-reference";
import { AlertBanner } from "@/components/ui/AlertBanner";

export function GoogleMapsReference({ selection }: { selection: DiscoverySearchInput }) {
  const [name, setName] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [observation, setObservation] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<{companyId: string; created: boolean} | null>(null);
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const query = `${DISCOVERY_SEGMENTS[selection.segment]} ${DISCOVERY_REGIONS[selection.region].label} ${DISCOVERY_REGIONS[selection.region].city}`;
  const field = "mt-1 block w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-sm";
  async function save() {
    if (active.current) return;
    setError(""); setSaved(null);
    const parsed = MapsReferenceSchema.safeParse({ selection, name, mapsUrl, observation });
    if (!parsed.success) { setError(parsed.error.issues[0].message); return; }
    active.current = true; setBusy(true);
    try {
      const response = await fetch("/api/discovery/maps-reference", { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-Requested-With": "KonnexyCRM" }, body: JSON.stringify(parsed.data) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error?.message || "Não foi possível salvar a referência.");
      setSaved(payload.data);
    } catch (err) { setError(err instanceof Error ? err.message : "Falha ao salvar. Seus campos foram mantidos."); }
    finally { active.current = false; setBusy(false); }
  }
  return <section aria-labelledby="maps-reference-title" className="space-y-4 rounded-xl border border-[var(--accent-primary)] bg-[var(--bg-surface)] p-5">
    <div><h2 id="maps-reference-title" className="text-xl font-bold">Google Maps como referência</h2><p className="mt-2 text-sm text-[var(--text-secondary)]">Selecione serviço, segmento e região abaixo. Abra a pesquisa no Google Maps, escolha uma empresa e vincule o perfil à sua oportunidade.</p></div>
    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg bg-[var(--accent-primary)] px-4 py-3 text-sm font-semibold text-white">Pesquisar empresas no Google Maps</a>
    <p className="text-xs text-[var(--text-secondary)]">A pesquisa abre em outra aba. O CRM não recebe automaticamente a lista do Google nem importa avaliações, fotos ou notas. Confirme dados comerciais no site ou com a empresa.</p>
    <details><summary className="cursor-pointer text-sm font-semibold">Registrar empresa escolhida e oportunidade</summary>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm" htmlFor="maps-company-name">Empresa que você confirmou<input id="maps-company-name" className={field} value={name} maxLength={160} disabled={busy} onChange={e=>{setName(e.target.value);setSaved(null);}} /></label>
        <label className="text-sm" htmlFor="maps-profile-url">Link do perfil no Google Maps<input id="maps-profile-url" className={field} type="url" value={mapsUrl} maxLength={500} placeholder="https://maps.app.goo.gl/..." disabled={busy} onChange={e=>{setMapsUrl(e.target.value);setSaved(null);}} /></label>
        <label className="text-sm sm:col-span-2" htmlFor="maps-observation">Sua observação e próximo passo<textarea id="maps-observation" className={field} rows={3} maxLength={1500} value={observation} disabled={busy} onChange={e=>{setObservation(e.target.value);setSaved(null);}} placeholder="Ex.: conferir no site como os clientes pedem orçamento e perguntar quem cuida da divulgação." /></label>
      </div>
      <p className="my-3 text-xs text-[var(--text-secondary)]">Registre suas próprias observações. Poucas avaliações ou site não informado são pistas para conferir, sem comprovar necessidade ou interesse.</p>
      <button type="button" disabled={busy || Boolean(saved)} onClick={()=>void save()} className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Salvando…" : "Salvar oportunidade com referência do Maps"}</button>
      <p className="mt-2 text-xs text-[var(--text-secondary)]">Cria empresa, negociação em Pesquisado e tarefa de conferência. Nenhuma mensagem é enviada.</p>
    </details>
    {error ? <AlertBanner variant="error" message={error} /> : null}
    {saved ? <p role="status" className="text-sm">{saved.created ? "Oportunidade salva." : "Este link já está cadastrado; a ficha existente foi mantida."} <Link className="font-semibold underline" href={`/empresas/${saved.companyId}`}>Abrir ficha da empresa</Link></p> : null}
  </section>;
}
