"use client";

import { useRef, useState } from "react";
import type { Activity, Company, Deal, Task } from "@/contracts";
import { apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { fromLocalDateTimeInputToIsoUtc, toLocalDateTimeInput } from "@/components/utils/helpers";
import { companyResearchLink, createKonnexyDraft, safePublicLink } from "./prospecting-helpers";

const field = "mt-2 block w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm";
const button = "rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold hover:bg-[var(--bg-muted)] disabled:opacity-50";

export function OutreachWorkbench({ company, deals, onActivityCreated, onTaskCreated }: {
  company: Company; deals: Deal[]; onActivityCreated: (activity: Activity) => void; onTaskCreated: (task: Task) => void;
}) {
  const openDeals = deals.filter((deal) => deal.stage !== "won" && deal.stage !== "lost");
  const [dealId, setDealId] = useState(openDeals[0]?.id || "");
  const [draft, setDraft] = useState(() => createKonnexyDraft(company.name, openDeals[0]?.service || "presença digital"));
  const [confirmedSent, setConfirmedSent] = useState(false);
  const [busy, setBusy] = useState<"contact" | "task" | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const [taskDue, setTaskDue] = useState(() => toLocalDateTimeInput(new Date(Date.now() + 2 * 86400000).toISOString()));
  const [taskTitle, setTaskTitle] = useState("Verificar retorno da abordagem");
  const activeRequest = useRef(false);
  const website = safePublicLink(company.website);
  const source = safePublicLink(company.sourceUrl);
  const blocked = company.doNotContact || Boolean(company.archivedAt);

  async function copy() {
    if (blocked) return;
    try { await navigator.clipboard.writeText(draft); setFeedback({ error: false, message: "Rascunho copiado. Envie pelo canal comercial que você confirmou e depois registre a tentativa." }); }
    catch { setFeedback({ error: true, message: "Não foi possível copiar. Selecione o texto e copie manualmente." }); }
  }
  async function recordContact() {
    if (blocked || !confirmedSent || activeRequest.current || draft.trim().length < 2) return;
    activeRequest.current = true; setBusy("contact"); setFeedback(null);
    try {
      const response = await apiClient.createActivity({ companyId: company.id, dealId: dealId || null, kind: "contact_attempt", note: `Abordagem realizada e confirmada pelo usuário:\n${draft.trim()}` });
      onActivityCreated(response.data); setConfirmedSent(false);
      setFeedback({ error: false, message: "Tentativa registrada no histórico. Atualize a etapa da negociação abaixo se o contato foi feito e agende o próximo retorno." });
    } catch (err) { setFeedback({ error: true, message: err instanceof Error ? err.message : "Não foi possível registrar o contato." }); }
    finally { activeRequest.current = false; setBusy(null); }
  }
  async function createFollowUp() {
    if (blocked || activeRequest.current) return;
    const dueAt = fromLocalDateTimeInputToIsoUtc(taskDue);
    if (!dueAt || taskTitle.trim().length < 2) { setFeedback({ error: true, message: "Informe uma tarefa e um prazo válido para o retorno." }); return; }
    activeRequest.current = true; setBusy("task"); setFeedback(null);
    try {
      const response = await apiClient.createTask({ companyId: company.id, dealId: dealId || null, title: taskTitle.trim(), dueAt });
      onTaskCreated(response.data);
      setFeedback({ error: false, message: "Próximo retorno agendado. A tarefa aparece nesta ficha e em Tarefas." });
    } catch (err) { setFeedback({ error: true, message: err instanceof Error ? err.message : "Não foi possível agendar o retorno." }); }
    finally { activeRequest.current = false; setBusy(null); }
  }
  return (
    <section aria-labelledby="outreach-title" className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <div><p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent-primary)]">Próximo passo</p><h2 id="outreach-title" className="mt-1 text-lg font-bold">Preparar abordagem e retorno</h2><p className="mt-2 text-sm text-[var(--text-secondary)]">Confira a empresa, personalize sua mensagem e registre o que aconteceu. Rascunho por modelo, sem consumo de IA.</p></div>
      {blocked ? <AlertBanner variant="warning" message={company.doNotContact ? "Contato bloqueado: esta empresa está marcada como Não contatar." : "Empresa arquivada. Reative a ficha para preparar novos contatos."} /> : <>
        <div className="flex flex-wrap gap-2 text-xs"><a className={button} href={companyResearchLink(company.name, company.city)} target="_blank" rel="noopener noreferrer">Pesquisar empresa no Maps</a>{website ? <a className={button} href={website} target="_blank" rel="noopener noreferrer">Abrir site informado</a> : null}{source ? <a className={button} href={source} target="_blank" rel="noopener noreferrer">Abrir fonte do cadastro</a> : null}</div>
        <p className="text-xs text-[var(--text-secondary)]">Confirme os serviços, o canal comercial e quem decide a contratação. Dado ausente na fonte precisa ser pesquisado; ainda não comprova uma necessidade.</p>
        {openDeals.length ? <label htmlFor="outreach-deal" className="block text-xs font-semibold">Negociação vinculada<select id="outreach-deal" className={field} value={dealId} disabled={Boolean(busy)} onChange={(event) => { setDealId(event.target.value); setConfirmedSent(false); }}><option value="">Sem negociação vinculada</option>{openDeals.map((deal) => <option key={deal.id} value={deal.id}>{deal.service}</option>)}</select></label> : <p className="text-xs text-[var(--text-secondary)]">Crie uma negociação abaixo para vincular a abordagem ao serviço e acompanhar a etapa.</p>}
        <div className="grid gap-5 xl:grid-cols-2">
          <div><label htmlFor="outreach-draft" className="text-sm font-semibold">Mensagem para adaptar</label><textarea id="outreach-draft" className={field} rows={7} maxLength={2600} value={draft} disabled={Boolean(busy)} onChange={(event) => { setDraft(event.target.value); setConfirmedSent(false); }} /><div className="mt-2 flex flex-wrap gap-2"><button className={button} type="button" disabled={Boolean(busy) || !draft.trim()} onClick={() => void copy()}>Copiar mensagem</button><button className={button} type="button" disabled={Boolean(busy)} onClick={() => { setDraft(createKonnexyDraft(company.name, deals.find((deal) => deal.id === dealId)?.service || "presença digital")); setConfirmedSent(false); }}>Refazer com o serviço selecionado</button></div><p className="mt-2 text-xs text-[var(--text-secondary)]">Copiar não envia a mensagem e não registra um contato.</p><label className="mt-4 flex items-start gap-2 text-xs"><input type="checkbox" checked={confirmedSent} disabled={Boolean(busy)} onChange={(event) => setConfirmedSent(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)]" /><span>Já enviei ou realizei esta abordagem e quero registrá-la no histórico.</span></label><button className={`${button} mt-3`} type="button" disabled={!confirmedSent || Boolean(busy) || draft.trim().length < 2} onClick={() => void recordContact()}>{busy === "contact" ? "Registrando…" : "Registrar tentativa de contato"}</button></div>
          <div className="rounded-lg bg-[var(--bg-muted)] p-4"><h3 className="text-sm font-semibold">Agendar próximo retorno</h3><p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">Após a conversa, defina quando conferir a resposta. Não houve resposta? Faça um retorno breve e respeite pedidos para encerrar o contato.</p><label htmlFor="outreach-task" className="mt-4 block text-xs font-semibold">O que fazer<input id="outreach-task" className={field} maxLength={200} value={taskTitle} disabled={Boolean(busy)} onChange={(event) => setTaskTitle(event.target.value)} /></label><label htmlFor="outreach-due" className="mt-3 block text-xs font-semibold">Data e hora no seu dispositivo<input id="outreach-due" className={field} type="datetime-local" value={taskDue} disabled={Boolean(busy)} onChange={(event) => setTaskDue(event.target.value)} /></label><button type="button" disabled={Boolean(busy)} onClick={() => void createFollowUp()} className={`${button} mt-4`}>{busy === "task" ? "Agendando…" : "Agendar retorno"}</button><p className="mt-4 text-xs leading-relaxed text-[var(--text-secondary)]">Recebeu resposta? Registre em Interações abaixo e mova a negociação. Qualifique somente depois de confirmar uma necessidade com o cliente.</p></div>
        </div>
      </>}
      {feedback ? <AlertBanner variant={feedback.error ? "error" : "success"} message={feedback.message} /> : null}
    </section>
  );
}
