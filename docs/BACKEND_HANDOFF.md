# BACKEND_HANDOFF.md — Konnexy CRM (Agente B)

## 1. Resumo da Entrega

Backend completo implementado na worktree `c:\Users\massa\Desktop\crm_konnexy\.worktrees\backend` (branch `agent-b/backend`), cobrindo:
- Schema Prisma + migration SQL versionada para PostgreSQL/Neon (`prisma/schema.prisma`, `prisma/migrations/20261218000000_init/migration.sql`).
- Autenticação via Neon Auth (`@neon/auth@0.9.0`) com inicialização lazy, bloqueio explícito de cadastro público (`sign-up` -> `403 FORBIDDEN`), validação de `Membership` (`role: "owner"`) com bootstrap controlado por `OWNER_AUTH_USER_ID` / `OWNER_EMAIL`, e proteção de páginas em `src/proxy.ts` + `src/app/(protected)/layout.tsx`.
- Proteção CSRF (`Origin` / `Referer` + `X-Requested-With: KonnexyCRM`) em todas as mutações `/api/*` (exceto `/api/auth/*`).
- Modo de demonstração local (`KONNEXY_DEMO_MODE="true"`) estritamente bloqueado quando `NODE_ENV === "production"`, usando cookie assinado HMAC-SHA256 e `DemoMemoryCrmRepository` isolado em memória.
- Repositório `PrismaCrmRepository` e todas as 17 rotas contratadas em `src/app/api/**`.
- Importação CSV com prévia (limite 1 MB / 1.000 linhas), detecção de duplicatas por domínio/e-mail/telefone normalizados, confirmação idempotente por `contentHash` + `idempotencyKey`, e exportação CSV com neutralização de fórmulas (`neutralizeSpreadsheetFormula`).
- Camada de IA substituível (`AiAnalysisProvider` + `OpenAiCompatibleProvider`) com timeout (`AbortSignal.timeout`), semáforo de concorrência (`429 RATE_LIMITED`), cota diária de chamadas/tokens (`429 QUOTA_EXCEEDED`), idempotência, bloqueio `doNotContact` (`422 DO_NOT_CONTACT`), demarcação de evidências não confiáveis e `verificationStatus: "user_reported"`.

## 2. Migrations e Banco de Dados

- `prisma/migrations/migration_lock.toml` (`provider = "postgresql"`).
- `prisma/migrations/20261218000000_init/migration.sql` gerada com `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` em UTF-8 sem BOM.
- Modelos implementados: `Workspace`, `Membership`, `ProspectingProfile`, `Company`, `Deal`, `Activity`, `Task`, `Evidence`, `Analysis`, `ImportPreviewSession`, `ImportBatchLog`, `AiRequestLog`.
- Para aplicar em um banco Neon/PostgreSQL isolado (quando configurado):
  ```bash
  npx prisma migrate deploy
  ```

## 3. Variáveis de Ambiente Necessárias (sem valores)

Definidas em `.env.example`:
- Banco de dados: `DATABASE_URL`, `DIRECT_URL`, `TEST_DATABASE_URL` (opcional para testes em Postgres externo)
- Neon Auth: `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (mínimo 32 caracteres)
- Proprietário / Workspace: `OWNER_AUTH_USER_ID`, `OWNER_EMAIL`, `WORKSPACE_NAME`, `APP_ORIGIN`
- IA: `AI_PROVIDER` (`"openai-compatible"` ou `""`), `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_MS`, `AI_MAX_CONCURRENCY`, `AI_MAX_CALLS_PER_DAY`, `AI_MAX_TOKENS_PER_DAY`
- Demonstração local: `KONNEXY_DEMO_MODE` (`"false"` por padrão; ignorado em `NODE_ENV=production`)

## 4. Dependências e Manifestos

Nenhuma dependência adicional foi necessária; todas as dependências já estavam congeladas no `package.json` da base (`@neon/auth@0.9.0`, `@prisma/client@6.19.3`, `prisma@6.19.3`, `zod@4.6.7`, `@electric-sql/pglite@0.6.3`).

## 5. Decisões Técnicas e Segurança

- **Inicialização lazy do Neon Auth**: `createNeonAuth()` só é instanciado quando `NEON_AUTH_BASE_URL` e `NEON_AUTH_COOKIE_SECRET` válidos estão presentes, evitando quebra no `next build` sem credenciais.
- **`src/proxy.ts` (Next.js 16)**: exporta `proxy(request: NextRequest)` no runtime Node.js padrão (sem `runtime = "edge"`). Rotas `/api/*` retornam `401 JSON` diretamente nos handlers em vez de redirecionar para `/login`.
- **Escopo estrito de `workspaceId`**: `workspaceId` nunca é lido do body ou query; vem sempre da sessão/membership no servidor. Leituras ou vínculos entre workspaces retornam `404`/`422`.
- **Concorrência otimista**: `Company` e `Deal` usam `updateMany` atômico com `version` no `WHERE` e `version: { increment: 1 }`, retornando `409 CONFLICT` em divergência.

## 6. Resultados dos Comandos e Testes Executados

- `npx prisma validate` (com `DATABASE_URL` e `DIRECT_URL` de exemplo no ambiente): **OK**
- `npx prisma generate`: **OK** (Prisma Client v6.19.3 gerado)
- `npm run typecheck`: **OK** (após correção final)
- `npx vitest run tests/backend tests/contracts`: **OK** (inclui suíte SQL real via `@electric-sql/pglite` executando `migration.sql`; teste de `TEST_DATABASE_URL` permanece `skipped` por ausência de Postgres externo configurado)
- `npm run lint`: **OK**

## 7. Bloqueios Externos Pendentes para Integração / Produção

1. Credenciais reais do **Neon PostgreSQL** (`DATABASE_URL`, `DIRECT_URL`) para execução de `npx prisma migrate deploy` e validação em banco Neon real.
2. Credenciais reais do **Neon Auth** (`NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`) e configuração de `OWNER_AUTH_USER_ID` / `OWNER_EMAIL` para login real em ambiente integrado.
3. Credenciais e orçamento de **IA** (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`) para chamadas reais de análise em produção.
