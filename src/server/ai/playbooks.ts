import { getPlaybookMetadata, type AnalysisPlaybookId } from "@/contracts";

export function getPlaybookPromptInstructions(playbookId: AnalysisPlaybookId): string {
  const meta = getPlaybookMetadata(playbookId);

  const specificRules: Record<AnalysisPlaybookId, string[]> = {
    full_diagnostic: [
      "Execute diagnóstico integrado cobrindo CRO (clareza em 5s, CTA e fricção), SEO Local (título/H1, presença regional), Tráfego Pago/Rastreamento (alinhamento de landing e tracking observável) e Abordagem Consultiva.",
      "Classifique o ramo em prospectingBranch: 'local_smb' | 'b2b_services' | 'saas_digital' | 'demand_signal'.",
    ],
    cro_landing: [
      "Aplique o framework de CRO (Marketing Skills - MIT):",
      "- Teste dos 5 segundos: fica claro o que a empresa faz e para quem?",
      "- Hierarquia e CTA principal acima da dobra; atrito em formulários ou agendamento.",
      "- Prova social verificável (depoimentos reais, casos, credenciais) próxima ao ponto de decisão.",
      "- Priorize controles do domínio 'cro' no auditChecklist.",
    ],
    seo_local: [
      "Aplique o framework de SEO Técnico e Local (Marketing Skills - MIT):",
      "- Clareza de título/H1 para serviço + cidade/região.",
      "- Estrutura de URLs/HTTPS, páginas dedicadas por serviço e sinais no Google Business Profile.",
      "- Nunca invente posição no Google ou volume de buscas sem evidência; marque como 'unchecked'.",
      "- Priorize controles do domínio 'seo_local' no auditChecklist.",
    ],
    paid_ads_tracking: [
      "Aplique o framework Paid Ads + Conversion Tracking (Claude Ads + Marketing Skills - MIT):",
      "- Postura estritamente somente-leitura e baseada em evidências.",
      "- Avalie message match entre anúncio/origem e página de destino, presença observável de UTMs, pixel ou página de confirmação.",
      "- Diferencie disparo no clique de conversão confirmada no servidor/obrigado.",
      "- Qualquer métrica interna ausente das evidências (CPA, ROAS, orçamento, disparo real de tag) DEVE aparecer com status 'unchecked'.",
      "- Priorize controles dos domínios 'paid_ads' e 'tracking' no auditChecklist.",
    ],
    cold_outreach_discovery: [
      "Aplique o framework de Prospecção e Cold Email (Marketing Skills - MIT):",
      "- Classifique o ramo em prospectingBranch ('local_smb' | 'b2b_services' | 'saas_digital' | 'demand_signal').",
      "- Formule qualificationQuestions focadas em confirmar a dor observada na evidência.",
      "- Escreva outreachDraft curto, tom de par-para-par (você/sua empresa antes de nós), abrindo pela observação concreta da evidência, sem clichês de IA ('não é apenas X, é Y'), com 1 pergunta de baixa fricção no final.",
      "- Gere 1 a 3 outreachAngles distintos em outreachAngles.",
    ],
  };

  return [
    `PLAYBOOK ATIVO: ${meta.name} (${meta.id}) — Referência: ${meta.sourceAttribution}.`,
    ...specificRules[playbookId],
    "ORÇAMENTO DE RESPOSTA (mantenha JSON enxuto):",
    "- auditChecklist: retorne de 3 a 6 controles objetivos ({ domain, control, status: 'passed' | 'gap_observed' | 'unchecked', detail, evidenceId }).",
    "- quickWins: retorne de 2 a 4 ações prioritárias práticas e curtas.",
    "- outreachAngles: se prepareOutreachDraft=true, retorne de 1 a 3 ângulos de abertura; se false, retorne [].",
  ].join("\n");
}
