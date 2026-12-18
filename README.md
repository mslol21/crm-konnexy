# Konnexy CRM

## Configuração de infraestrutura — 18/12/2026

Banco Neon e Neon Auth provisionados para este CRM, com branch isolada de validação e variáveis de produção configuradas na Vercel. Login por código de e-mail incluído para o proprietário previamente cadastrado, sem senha provisória. O primeiro código deve ser solicitado e informado pelo próprio usuário.

O pipeline de deploy agora testa migrations na branch isolada e executa lint, tipos e testes antes de aplicar migrations em produção. A IA tem integração com Gateway via OIDC e modo somente gratuito, que bloqueia preço não zero, indisponibilidade do catálogo e envio de evidências privadas. Disponibilidade do Gateway depende também da habilitação da conta; nenhum crédito é comprado automaticamente.

Detalhes operacionais em [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md). As pendências de credenciais nos relatórios originais abaixo descrevem o estado anterior a esta configuração e não comprovam o estado atual do deploy.

CRM operacional interno da Konnexy para organizar prospecção, acompanhar contatos e medir propostas e vendas. Construído em Next.js App Router, TypeScript, Tailwind CSS, Prisma e PostgreSQL (Neon), seguindo a especificação em `Konnexy_CRM_Antigravity.md`.

## Escopo da Entrega Inicial

### Implementado
- Autenticação via Neon Auth (`@neon/auth`, Managed Better Auth) com bloqueio explícito de cadastro público (`sign-up` -> `403 FORBIDDEN`) e autorização exclusiva por `Membership` (`role: "owner"`) no workspace interno.
- Perfis de prospecção (oferta, segmentos, regiões, sinais de necessidade e critérios de descarte).
- Empresas prospectadas com busca, filtros, arquivamento, bloqueio `Não contatar` (`doNotContact`) com registro de pedido de interrupção, controle de concorrência otimista (`version` -> `409 CONFLICT`) e detecção de duplicatas por domínio, e-mail e telefone normalizados.
- Múltiplas negociações por empresa sem misturar históricos, com funil em 7 etapas (`Pesquisado`, `Contatado`, `Respondeu`, `Qualificado`, `Proposta`, `Ganho`, `Perdido`) e regras obrigatórias na transição (`Qualificado` exige necessidade confirmada; `Ganho` exige valor acordado em centavos inteiros; `Perdido` exige motivo).
- Histórico de interações (`Activities`) e tarefas com prazo em UTC exibido em `America/Sao_Paulo` (pt-BR).
- Dashboard com métricas definidas por período (numerador, denominador e período) e aviso explícito de que valores ganhos representam registros do CRM, não recebimentos bancários.
- Importação CSV (limite 1 MB e 1.000 linhas) com prévia, mapeamento de colunas, decisão obrigatória de conflitos, prevenção de reimportação por `contentHash` + `idempotencyKey`, e exportação protegida com neutralização de fórmulas (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Camada substituível de análise por IA sob demanda a partir de evidências informadas pelo usuário, com separação explícita de fatos informados (`user_reported`), hipóteses, lacunas, adequação, sinais de necessidade, prioridade justificada, perguntas e rascunho de abordagem (bloqueado quando `doNotContact` está ativo). Sem credenciais configuradas, retorna `503 NOT_CONFIGURED` sem gerar resultado fictício.
- **Playbooks MIT integrados na IA e nos Perfis:** 5 playbooks selecionáveis (`Diagnóstico Completo`, `CRO e Página de Conversão`, `SEO Técnico e Presença Local`, `Tráfego Pago & Rastreamento Somente Leitura` e `Prospecção Consultiva e Abordagem Par-a-Par`) com matriz de controles auditados (`Atendido na evidência`, `Lacuna observada`, `Não verificado`), ganhos rápidos, ângulos de abertura e templates de criação em `/perfis`, adaptados exclusivamente de projetos MIT (`coreyhaines31/marketingskills` e `AgriciDaniel/claude-ads`). Veja [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

### Fora da primeira entrega
Busca automática na internet, coleta em massa, disparos automáticos, integração WhatsApp, cobrança, enriquecimento pago e campanhas de anúncios.

## Stack e Versões Validadas (Node `v20.19.0`)

- **Framework:** `next@16.5.3` (App Router + `src/proxy.ts`), `react@19.3.1`, `react-dom@19.3.1`
- **Linguagem e Validação:** `typescript@~5.9.3`, `zod@4.6.7`
- **Estilos e Ícones:** `tailwindcss@4.3.5`, `@tailwindcss/postcss@4.3.5`, `lucide-react@1.94.0`
- **ORM e Banco:** `prisma@6.19.3`, `@prisma/client@6.19.3` (PostgreSQL / Neon)
- **Autenticação:** `@neon/auth@0.9.0`
- **Testes:** `vitest@3.2.7`, `@testing-library/react@16.3.3`, `@electric-sql/pglite@0.6.3`

## Variáveis de Ambiente

Copie `.env.example` para `.env.local` apenas no ambiente local (nunca versione `.env` ou `.env.local` no Git):

- **Banco PostgreSQL / Neon (ambiente isolado, nunca reutilizar banco de cliente):**
  - `DATABASE_URL`
  - `DIRECT_URL`
  - `TEST_DATABASE_URL` (opcional, para suíte de integração contra Postgres externo)
- **Neon Auth:**
  - `NEON_AUTH_BASE_URL`
  - `NEON_AUTH_COOKIE_SECRET` (mínimo 32 caracteres aleatórios)
- **Workspace e Proprietário:**
  - `OWNER_AUTH_USER_ID` e/ou `OWNER_EMAIL` (para bootstrap controlado do único proprietário)
  - `WORKSPACE_NAME` (padrão `"Konnexy Interno"`)
  - `APP_ORIGIN` (ex.: `"http://localhost:3000"`)
- **IA sob demanda (opcional):**
  - `AI_PROVIDER` (`""` ou `"openai-compatible"`)
  - `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`
  - `AI_TIMEOUT_MS`, `AI_MAX_CONCURRENCY`, `AI_MAX_CALLS_PER_DAY`, `AI_MAX_TOKENS_PER_DAY`
- **Modo de demonstração local:**
  - `KONNEXY_DEMO_MODE="false"` (habilita dados fictícios em memória apenas quando `NODE_ENV !== "production"` e `KONNEXY_DEMO_MODE === "true"`; sempre ignorado e bloqueado em produção).

## Instalação, Migrations e Execução Local

```bash
npm install
npx prisma generate
```

### Aplicar migrations em banco Neon isolado
Com `DATABASE_URL` e `DIRECT_URL` configurados no `.env.local`:

```bash
npx prisma migrate deploy
```

### Executar em modo normal (autenticação e banco reais)
```bash
npm run dev
```

### Executar em modo de demonstração local (dados fictícios em memória)
Exclusivo para validação local sem credenciais externas (desativado automaticamente em `NODE_ENV=production`):

```bash
# PowerShell
$env:KONNEXY_DEMO_MODE="true"
npm run dev
```

### Scripts de validação
```bash
npx prisma validate
npm run lint
npm run typecheck
npm test
npm run build
```

## Arquitetura de Segurança e Concorrência

- **Escopo no servidor:** `workspaceId` é sempre resolvido a partir da sessão e do `Membership` (`owner`) no servidor, nunca aceito do corpo ou query da requisição.
- **Proteção CSRF:** mutações (`POST`, `PATCH`, `PUT`, `DELETE`) em `/api/*` (exceto `/api/auth/*`) validam `Origin`/`Referer` contra `APP_ORIGIN`/`Host` e exigem o cabeçalho `X-Requested-With: KonnexyCRM`.
- **Concorrência otimista:** atualizações de `Company` e `Deal` exigem `version`; divergências retornam `409 CONFLICT`.
- **Governança de IA:** sem chave configurada retorna `503 NOT_CONFIGURED`; evidências informadas pelo usuário são delimitadas como dados não confiáveis; há controle de timeout, concorrência (`429 RATE_LIMITED`), cota diária de chamadas/tokens (`429 QUOTA_EXCEEDED`) e deduplicação por `idempotencyKey`.

## Histórico de Desenvolvimento Paralelo

- **Base comum:** branch `main` (commit `7684b5c`) com contratos congelados em `src/contracts/`, cliente HTTP em `src/lib/api-client.ts` e `AGENTS.md`.
- **Agente A (Frontend):** worktree `.worktrees/frontend` / branch `agent-a/frontend` — relatório em `docs/FRONTEND_HANDOFF.md`.
- **Agente B (Backend):** worktree `.worktrees/backend` / branch `agent-b/backend` — relatório em `docs/BACKEND_HANDOFF.md`.
- **Integração:** branch `integration/mvp` unindo ambas as entregas e incorporando os ajustes finais de validação.

## Critérios de Aceite (Seção 11)

- [x] **Login real / proteção de acesso** — validado em código, testes e build (`@neon/auth` lazy, bloqueio `sign-up` `403`, bloqueio sem sessão `401` e redirect `307 /login`); **validação contra servidor Neon Auth real pendente de credenciais externas (`NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`)**.
- [x] **Cadastro, edição, arquivamento e recarga preservam dados** — validado em modo demo no navegador (com reload) e via SQL PostgreSQL real em `@electric-sql/pglite` executando `migration.sql`; **persistência em Neon externo pendente de `DATABASE_URL`**.
- [x] **Múltiplas negociações por empresa sem misturar históricos** — validado em testes de backend e fluxo E2E no navegador.
- [x] **Datas (`America/Sao_Paulo`) e dinheiro (centavos inteiros em R$) exibidos corretamente** — validado em testes de contrato, backend, frontend e navegador.
- [x] **Funil, tarefas, histórico e métricas refletem o estado real do repositório** — validado em testes e navegador.
- [x] **CSV valida (<= 1 MB / 1.000 linhas), oferece prévia, exige decisão de conflito e evita reimportação duplicada** — validado em testes e navegador (incluindo neutralização de fórmulas na exportação).
- [x] **Nenhum endpoint permite ler ou alterar outro workspace** — validado na suíte `tests/backend/workspace-isolation-and-rules.test.ts`.
- [x] **IA diferencia evidência informada (`user_reported`), fato verificado, hipótese e desconhecido** — validado na suíte `tests/backend/ai-analysis.test.ts`.
- [x] **IA indisponível ou sem chave não produz resultado fictício (`503 NOT_CONFIGURED`)** — validado em testes e no navegador.
- [x] **Limites de uso da IA (concorrência, cota diária, timeout, idempotência) aplicados no servidor** — validado em `tests/backend/ai-analysis.test.ts`.
- [x] **Nenhum prospect recebe mensagem automaticamente** — validado; sem integrações de envio automático e `doNotContact` bloqueia preparação de rascunho.
- [x] **Build, tipos, lint e testes passam; bloqueios externos registrados** — `prisma validate`, `eslint`, `tsc --noEmit`, `vitest run` (`33 passed`, `1 skipped` de `TEST_DATABASE_URL`) e `next build` passando.
- [x] **Interface revisada em desktop (`1440px`), celular (`390px`) e teclado (`Tab`)** — validado via subagente `browser`.
- [x] **Arquivos de ambiente reais não aparecem no Git** — `.gitignore` bloqueia `.env*` (exceto `.env.example`).
