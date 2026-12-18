# AGENTS.md — Konnexy CRM

## 1. Visão Geral e Propriedade de Arquivos

Este repositório segue a divisão estrita definida em `Konnexy_CRM_Antigravity.md`:

| Responsável | Arquivos de Propriedade Exclusiva |
| --- | --- |
| **Base comum (congelada após o commit de base)** | `package.json` (somente B pode alterar se necessário no paralelo), `package-lock.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`, `src/contracts/**`, `src/lib/api-client.ts`, `src/app/layout.tsx`, `AGENTS.md`, `tests/contracts/**`, `tests/setup.ts` |
| **Agente A (Frontend / Interface)** | `src/app/(public)/**`, `src/app/(protected)/**/page.tsx`, `src/components/**`, `src/app/globals.css`, `tests/frontend/**`, `docs/FRONTEND_HANDOFF.md` |
| **Agente B (Backend / Auth / Prisma / IA)** | `src/app/api/**`, `src/server/**`, `prisma/**`, `src/app/(protected)/layout.tsx`, `src/proxy.ts`, `.env.example`, `package.json` / `package-lock.json` (se precisar de dependência), `tests/backend/**`, `docs/BACKEND_HANDOFF.md` |

### Regras de Isolamento
- `src/contracts/**` é **SOMENTE LEITURA** para os Agentes A e B durante o trabalho paralelo.
- Qualquer proposta de mudança de contrato deve ser registrada em `docs/CONTRACT_CHANGE_REQUEST.md` e integrada uma única vez na sincronização.
- Nunca editar diretamente a worktree do outro agente nem fazer `git reset --hard` ou `git push`.

## 2. Fronteira Exata do Layout Protegido

- `src/app/(protected)/layout.tsx` pertence ao **Agente B**. Ele valida a sessão real no servidor, verifica `Membership` (`owner`) do workspace, redireciona para `/login` quando não autenticado e renderiza `<AppShell>` passando exatamente `AppShellProps` definidos em `src/contracts/ui-shell.ts`.
- `src/components/layout/AppShell.tsx` pertence ao **Agente A**. Ele recebe `{ user, workspace, systemStatus, children }` conforme `AppShellProps` e implementa navegação, menu responsivo, avisos de modo demo / bloqueios e logout.

## 3. Decisões de Autenticação, Autorização e CSRF

- **Provedor escolhido**: Neon Auth (`@neon/auth@0.9.0`, Managed Better Auth) via `@neon/auth/next/server` (`createNeonAuth`).
- **Inicialização lazy**: `createNeonAuth()` deve ser instanciado sob demanda (lazy) somente quando `NEON_AUTH_BASE_URL` e `NEON_AUTH_COOKIE_SECRET` estiverem presentes, evitando falhas no `next build` quando credenciais externas ainda não foram configuradas.
- **Sem cadastro público aberto**: rotas de `sign-up` devem ser bloqueadas (`403 FORBIDDEN`). Apenas o proprietário autorizado (`Membership` com `role: "owner"` ou bootstrap controlado por `OWNER_AUTH_USER_ID` / `OWNER_EMAIL`) acessa o workspace.
- **Escopo no servidor**: `workspaceId` nunca vem do corpo ou query do cliente; é sempre resolvido no servidor a partir da sessão/membership.
- **Proteção CSRF em mutações**: toda rota `POST`/`PATCH`/`PUT`/`DELETE` em `/api/*` (exceto callbacks internos `/api/auth/*` geridos pelo Neon Auth) deve validar `Origin` (ou `Referer` quando `Origin` ausente) contra `APP_ORIGIN` / `Host` e exigir o cabeçalho `X-Requested-With: KonnexyCRM` (já enviado por `src/lib/api-client.ts`).
- **Modo Demonstração Local**: habilitado exclusivamente quando `NODE_ENV !== "production"` e `KONNEXY_DEMO_MODE === "true"`. Nunca ativo em produção.

## 4. Convenções Técnicas (Next.js 16 + Zod v4)

- Consulte a documentação versionada em `node_modules/next/dist/docs/` antes de usar APIs do Next.js.
- Em Next.js 16, `params` e `searchParams` são `Promise<...>` e devem ser aguardados com `await`.
- Use `src/proxy.ts` (`export function proxy(request: NextRequest)`) no runtime Node.js padrão; não use `export const runtime = "edge"`.
- Em Zod v4 (`zod@4.6.7`), `z.record(keySchema, valueSchema)` exige sempre 2 argumentos.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
