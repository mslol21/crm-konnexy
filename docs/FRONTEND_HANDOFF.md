# FRONTEND HANDOFF — Konnexy CRM (Agente A)

**Worktree:** `c:\Users\massa\Desktop\crm_konnexy\.worktrees\frontend`  
**Branch:** `agent-a/frontend`  
**Data:** 18/12/2026

## 1. Arquivos Criados e Alterados

### Layout e Autenticação
- `src/components/layout/AppShell.tsx` — Navegação lateral fixa em desktop (`lg+`), gaveta acessível em mobile/tablet, link `"Pular para o conteúdo"` (`#conteudo-principal`), indicador de workspace/usuário, banner de modo demonstração (`"MODO DEMONSTRAÇÃO LOCAL — DADOS FICTÍCIOS EM MEMÓRIA"`), alerta de bloqueios de infraestrutura e logout real (`demoSession` quando `demoMode === true`, `signOutNeonAuth` caso contrário).
- `src/app/(public)/login/page.tsx` — Consulta inicial a `apiClient.getSession()`, redirecionamento automático quando autenticado, formulário de login por e-mail/senha (`POST /api/auth/sign-in/email` com `X-Requested-With: KonnexyCRM` e `credentials: "same-origin"`), estado informativo quando `authConfigured === false` e botão explícito de modo demonstração local apenas quando `session.demoMode === true`.

### Páginas Protegidas
- `src/app/(protected)/page.tsx` — Dashboard com filtro de período (7/30/90 dias), contagens de negociações por etapa, tarefas pendentes/vencidas, propostas ativas, valores ganhos em R$ (`formatCurrencyBrlFromCents`) com aviso explícito de que refletem registros do CRM e não recebimentos bancários, taxas com numerador/denominador/definição/período e estado vazio quando `isEmpty === true`.
- `src/app/(protected)/perfis/page.tsx` — Listagem, criação e edição de Perfis de Prospecção.
- `src/app/(protected)/empresas/page.tsx` — Busca (`q`), filtros (`segment`, `city`, `doNotContact`, `archived`), paginação, exportação CSV protegida (`apiClient.exportCompaniesCsv`) e cadastro com exibição de `duplicateCandidates` / tratamento de `DUPLICATE_CONFLICT` (`409`).
- `src/app/(protected)/empresas/[id]/page.tsx` — Rota dinâmica utilizando `useParams()` delegando para `CompanyDetailView`.
- `src/app/(protected)/funil/page.tsx` — Visão operacional das 7 etapas, totais por etapa, filtro por perfil de prospecção e movimentação acessível por teclado (`<select>` + `"Mover etapa"`).
- `src/app/(protected)/tarefas/page.tsx` — Filtros (`pending`, `overdue`, `completed`, `cancelled`, `all`), criação vinculada opcionalmente a empresa/negociação e ações de concluir/cancelar.
- `src/app/(protected)/historico/page.tsx` — Linha do tempo de `Activities` com filtros por empresa/tipo e formulário de registro de interação.
- `src/app/(protected)/importacao/page.tsx` — Fluxo em 3 passos (leitura `.csv` <= 1 MB / 1.000 linhas ou texto -> mapeamento de colunas + `previewImport` -> prévia destacando erros e conflitos com `<select>` obrigatório `skip | create_anyway | merge_empty_fields` -> `confirmImport` com `idempotencyKey`), além de exportação CSV.

### Componentes Compartilhados e Utilitários de UI
- `src/components/companies/CompanyDetailView.tsx` — Ficha da empresa com edição otimista (`version` + recuperação de `409`), bloqueio `doNotContact` com motivo obrigatório, arquivamento/reativação, múltiplas negociações, evidências informadas, painel de IA, atividades e tarefas.
- `src/components/companies/CompanyAiPanel.tsx` — Painel de análise por IA sob demanda com seleção de perfil e evidências, `idempotencyKey`, bloqueio explícito de preparação de abordagem quando `doNotContact === true`, exibição separada de fatos (`user_reported` vs `externally_verified`), hipóteses, lacunas, adequação, sinais de necessidade, prioridade justificada, perguntas de qualificação, rascunho de abordagem e tratamento real de `503`/`429`.
- `src/components/deals/DealStageModal.tsx` — Modal reutilizável para mudança de etapa exigindo `confirmedNeedNote` (`Qualificado`), `agreedValueCents` em R$ (`Ganho`), `lostReason` (`Perdido`) e recuperação de `409`.
- `src/components/ui/AlertBanner.tsx`
- `src/components/ui/Modal.tsx`
- `src/components/ui/PaginationControls.tsx`
- `src/components/ui/StateBlocks.tsx`
- `src/components/ui/StatusBadge.tsx`
- `src/components/utils/helpers.ts`

### Testes Frontend
- `tests/frontend/app-shell.test.tsx`
- `tests/frontend/deal-stage-modal.test.tsx`
- `tests/frontend/company-do-not-contact-ai.test.tsx`
- `tests/frontend/importacao-csv.test.tsx`

## 2. Comandos Executados e Resultados

Executados em `c:\Users\massa\Desktop\crm_konnexy\.worktrees\frontend`:
- `npm run typecheck` (`tsc --noEmit`): **0 erros** (código de saída `0`).
- `npx vitest run tests/frontend tests/contracts`: **5 arquivos de teste, 14 testes passaram** (`tests/contracts/contracts.test.ts` 7/7, `tests/frontend/app-shell.test.tsx` 2/2, `tests/frontend/deal-stage-modal.test.tsx` 3/3, `tests/frontend/company-do-not-contact-ai.test.tsx` 1/1, `tests/frontend/importacao-csv.test.tsx` 1/1).
- `npm run lint` (`eslint src tests`): **0 erros e 0 avisos** (código de saída `0`).

## 3. Decisões e Pendências de Integração

- Nenhum arquivo fora do escopo do Agente A foi alterado (`src/contracts/**`, `src/lib/api-client.ts`, `src/app/(protected)/layout.tsx`, `package.json`, etc. permaneceram intactos).
- Os helpers de UI ficaram em `src/components/utils/helpers.ts` para respeitar a propriedade exclusiva de `src/lib/**`.
- A validação ponta a ponta com as rotas reais de API (`/api/*`) e o `src/app/(protected)/layout.tsx` definitivo depende do merge/sincronização com a entrega do Agente B (`agent-b/backend`).
