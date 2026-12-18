# Konnexy CRM

## Configura��o de infraestrutura - 18/12/2026

Banco Neon e Neon Auth provisionados para este CRM, com branch isolada de valida��o e vari�veis de produ��o configuradas na Vercel. Login por c�digo de e-mail inclu�do para o propriet�rio previamente cadastrado, sem senha provis�ria. O primeiro c�digo deve ser solicitado e informado pelo pr�prio usu�rio.

O pipeline de deploy agora testa migrations na branch isolada e executa lint, tipos e testes antes de aplicar migrations em produ��o. A IA tem integra��o com Gateway via OIDC e modo somente gratuito, que bloqueia pre�o n�o zero, indisponibilidade do cat�logo e envio de evid�ncias privadas. Disponibilidade do Gateway depende tamb�m da habilita��o da conta; nenhum cr�dito � comprado automaticamente.

Detalhes operacionais em [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md). As pend�ncias de credenciais nos relat�rios originais abaixo descrevem o estado anterior a esta configura��o e n�o comprovam o estado atual do deploy.

CRM operacional interno da Konnexy para organizar prospec��o, acompanhar contatos e medir propostas e vendas. Constru�do em Next.js App Router, TypeScript, Tailwind CSS, Prisma e PostgreSQL (Neon), seguindo a especifica��o em `Konnexy_CRM_Antigravity.md`.

## Escopo da Entrega Inicial

### Implementado
- Autentica��o via Neon Auth (`@neon/auth`, Managed Better Auth) com bloqueio expl�cito de cadastro p�blico (`sign-up` -> `403 FORBIDDEN`) e autoriza��o exclusiva por `Membership` (`role: "owner"`) no workspace interno.
- Perfis de prospec��o (oferta, segmentos, regi�es, sinais de necessidade e crit�rios de descarte).
- Empresas prospectadas com busca, filtros, arquivamento, bloqueio `N�o contatar` (`doNotContact`) com registro de pedido de interrup��o, controle de concorr�ncia otimista (`version` -> `409 CONFLICT`) e detec��o de duplicatas por dom�nio, e-mail e telefone normalizados.
- M�ltiplas negocia��es por empresa sem misturar hist�ricos, com funil em 7 etapas (`Pesquisado`, `Contatado`, `Respondeu`, `Qualificado`, `Proposta`, `Ganho`, `Perdido`) e regras obrigat�rias na transi��o (`Qualificado` exige necessidade confirmada; `Ganho` exige valor acordado em centavos inteiros; `Perdido` exige motivo).
- Hist�rico de intera��es (`Activities`) e tarefas com prazo em UTC exibido em `America/Sao_Paulo` (pt-BR).
- Dashboard com m�tricas definidas por per�odo (numerador, denominador e per�odo) e aviso expl�cito de que valores ganhos representam registros do CRM, n�o recebimentos banc�rios.
- Importa��o CSV (limite 1 MB e 1.000 linhas) com pr�via, mapeamento de colunas, decis�o obrigat�ria de conflitos, preven��o de reimporta��o por `contentHash` + `idempotencyKey`, e exporta��o protegida com neutraliza��o de f�rmulas (`=`, `+`, `-`, `@`, `\t`, `\r`).
- Camada substitu�vel de an�lise por IA sob demanda a partir de evid�ncias informadas pelo usu�rio, com separa��o expl�cita de fatos informados (`user_reported`), hip�teses, lacunas, adequa��o, sinais de necessidade, prioridade justificada, perguntas e rascunho de abordagem (bloqueado quando `doNotContact` est� ativo). Sem credenciais configuradas, retorna `503 NOT_CONFIGURED` sem gerar resultado fict�cio.

### Fora da primeira entrega
Busca autom�tica na internet, coleta em massa, disparos autom�ticos, integra��o WhatsApp, cobran�a, enriquecimento pago e campanhas de an�ncios.

## Stack e Vers�es Validadas (Node `v20.19.0`)

- **Framework:** `next@16.5.3` (App Router + `src/proxy.ts`), `react@19.3.1`, `react-dom@19.3.1`
- **Linguagem e Valida��o:** `typescript@~5.9.3`, `zod@4.6.7`
- **Estilos e �cones:** `tailwindcss@4.3.5`, `@tailwindcss/postcss@4.3.5`, `lucide-react@1.94.0`
- **ORM e Banco:** `prisma@6.19.3`, `@prisma/client@6.19.3` (PostgreSQL / Neon)
- **Autentica��o:** `@neon/auth@0.9.0`
- **Testes:** `vitest@3.2.7`, `@testing-library/react@16.3.3`, `@electric-sql/pglite@0.6.3`

## Vari�veis de Ambiente

Copie `.env.example` para `.env.local` apenas no ambiente local (nunca versione `.env` ou `.env.local` no Git):

- **Banco PostgreSQL / Neon (ambiente isolado, nunca reutilizar banco de cliente):**
  - `DATABASE_URL`
  - `DIRECT_URL`
  - `TEST_DATABASE_URL` (opcional, para su�te de integra��o contra Postgres externo)
- **Neon Auth:**
  - `NEON_AUTH_BASE_URL`
  - `NEON_AUTH_COOKIE_SECRET` (m�nimo 32 caracteres aleat�rios)
- **Workspace e Propriet�rio:**
  - `OWNER_AUTH_USER_ID` e/ou `OWNER_EMAIL` (para bootstrap controlado do �nico propriet�rio)
  - `WORKSPACE_NAME` (padr�o `"Konnexy Interno"`)
  - `APP_ORIGIN` (ex.: `"http://localhost:3000"`)
- **IA sob demanda (opcional):**
  - `AI_PROVIDER` (`""` ou `"openai-compatible"`)
  - `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`
  - `AI_TIMEOUT_MS`, `AI_MAX_CONCURRENCY`, `AI_MAX_CALLS_PER_DAY`, `AI_MAX_TOKENS_PER_DAY`
- **Modo de demonstra��o local:**
  - `KONNEXY_DEMO_MODE="false"` (habilita dados fict�cios em mem�ria apenas quando `NODE_ENV !== "production"` e `KONNEXY_DEMO_MODE === "true"`; sempre ignorado e bloqueado em produ��o).

## Instala��o, Migrations e Execu��o Local

```bash
npm install
npx prisma generate
```

### Aplicar migrations em banco Neon isolado
Com `DATABASE_URL` e `DIRECT_URL` configurados no `.env.local`:

```bash
npx prisma migrate deploy
```

### Executar em modo normal (autentica��o e banco reais)
```bash
npm run dev
```

### Executar em modo de demonstra��o local (dados fict�cios em mem�ria)
Exclusivo para valida��o local sem credenciais externas (desativado automaticamente em `NODE_ENV=production`):

```bash
# PowerShell
$env:KONNEXY_DEMO_MODE="true"
npm run dev
```

### Scripts de valida��o
```bash
npx prisma validate
npm run lint
npm run typecheck
npm test
npm run build
```

## Arquitetura de Seguran�a e Concorr�ncia

- **Escopo no servidor:** `workspaceId` � sempre resolvido a partir da sess�o e do `Membership` (`owner`) no servidor, nunca aceito do corpo ou query da requisi��o.
- **Prote��o CSRF:** muta��es (`POST`, `PATCH`, `PUT`, `DELETE`) em `/api/*` (exceto `/api/auth/*`) validam `Origin`/`Referer` contra `APP_ORIGIN`/`Host` e exigem o cabe�alho `X-Requested-With: KonnexyCRM`.
- **Concorr�ncia otimista:** atualiza��es de `Company` e `Deal` exigem `version`; diverg�ncias retornam `409 CONFLICT`.
- **Governan�a de IA:** sem chave configurada retorna `503 NOT_CONFIGURED`; evid�ncias informadas pelo usu�rio s�o delimitadas como dados n�o confi�veis; h� controle de timeout, concorr�ncia (`429 RATE_LIMITED`), cota di�ria de chamadas/tokens (`429 QUOTA_EXCEEDED`) e deduplica��o por `idempotencyKey`.

## Hist�rico de Desenvolvimento Paralelo

- **Base comum:** branch `main` (commit `7684b5c`) com contratos congelados em `src/contracts/`, cliente HTTP em `src/lib/api-client.ts` e `AGENTS.md`.
- **Agente A (Frontend):** worktree `.worktrees/frontend` / branch `agent-a/frontend` - relat�rio em `docs/FRONTEND_HANDOFF.md`.
- **Agente B (Backend):** worktree `.worktrees/backend` / branch `agent-b/backend` - relat�rio em `docs/BACKEND_HANDOFF.md`.
- **Integra��o:** branch `integration/mvp` unindo ambas as entregas e incorporando os ajustes finais de valida��o.

## Crit�rios de Aceite (Se��o 11)

- [x] **Login real / prote��o de acesso** - validado em c�digo, testes e build (`@neon/auth` lazy, bloqueio `sign-up` `403`, bloqueio sem sess�o `401` e redirect `307 /login`); **valida��o contra servidor Neon Auth real pendente de credenciais externas (`NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`)**.
- [x] **Cadastro, edi��o, arquivamento e recarga preservam dados** - validado em modo demo no navegador (com reload) e via SQL PostgreSQL real em `@electric-sql/pglite` executando `migration.sql`; **persist�ncia em Neon externo pendente de `DATABASE_URL`**.
- [x] **M�ltiplas negocia��es por empresa sem misturar hist�ricos** - validado em testes de backend e fluxo E2E no navegador.
- [x] **Datas (`America/Sao_Paulo`) e dinheiro (centavos inteiros em R$) exibidos corretamente** - validado em testes de contrato, backend, frontend e navegador.
- [x] **Funil, tarefas, hist�rico e m�tricas refletem o estado real do reposit�rio** - validado em testes e navegador.
- [x] **CSV valida (<= 1 MB / 1.000 linhas), oferece pr�via, exige decis�o de conflito e evita reimporta��o duplicada** - validado em testes e navegador (incluindo neutraliza��o de f�rmulas na exporta��o).
- [x] **Nenhum endpoint permite ler ou alterar outro workspace** - validado na su�te `tests/backend/workspace-isolation-and-rules.test.ts`.
- [x] **IA diferencia evid�ncia informada (`user_reported`), fato verificado, hip�tese e desconhecido** - validado na su�te `tests/backend/ai-analysis.test.ts`.
- [x] **IA indispon�vel ou sem chave n�o produz resultado fict�cio (`503 NOT_CONFIGURED`)** - validado em testes e no navegador.
- [x] **Limites de uso da IA (concorr�ncia, cota di�ria, timeout, idempot�ncia) aplicados no servidor** - validado em `tests/backend/ai-analysis.test.ts`.
- [x] **Nenhum prospect recebe mensagem automaticamente** - validado; sem integra��es de envio autom�tico e `doNotContact` bloqueia prepara��o de rascunho.
- [x] **Build, tipos, lint e testes passam; bloqueios externos registrados** - `prisma validate`, `eslint`, `tsc --noEmit`, `vitest run` (`33 passed`, `1 skipped` de `TEST_DATABASE_URL`) e `next build` passando.
- [x] **Interface revisada em desktop (`1440px`), celular (`390px`) e teclado (`Tab`)** - validado via subagente `browser`.
- [x] **Arquivos de ambiente reais n�o aparecem no Git** - `.gitignore` bloqueia `.env*` (exceto `.env.example`).
