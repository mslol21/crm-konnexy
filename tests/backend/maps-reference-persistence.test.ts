// @vitest-environment node
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, it, vi } from "vitest";
vi.mock("@/server/auth/session", () => ({ requireWorkspaceSession: vi.fn() }));
vi.mock("@/server/db/prisma", () => ({ getPrismaClient: vi.fn() }));
vi.mock("@/server/security/csrf", () => ({ validateCsrf: vi.fn() }));
import { requireWorkspaceSession } from "@/server/auth/session";
import { getPrismaClient } from "@/server/db/prisma";
import { POST } from "@/app/api/discovery/maps-reference/route";

it.skipIf(!process.env.TEST_DATABASE_URL)("salva referência, negociação e tarefa atomicamente sem repetir ou reativar contatos bloqueados", async () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.TEST_DATABASE_URL } } });
  const workspaceId = randomUUID();
  try {
    await db.workspace.create({ data: { id: workspaceId, name: "[TESTE] Referência Maps" } });
    vi.mocked(getPrismaClient).mockReturnValue(db);
    vi.mocked(requireWorkspaceSession).mockResolvedValue({ isDemo: false, workspace: { id: workspaceId, name: "Teste" }, user: { id: "test-owner", email: "test@example.invalid", name: "Teste" }, systemStatus: { demoMode: false, authConfigured: true, dbConfigured: true, aiConfigured: false, blockers: [] } });
    const body = { selection: { region: "guaianases", segment: "petshop", service: "website" }, name: "Empresa fictícia de teste", mapsUrl: "https://maps.app.goo.gl/teste", observation: "Confirmar no site como recebe novos contatos." };
    const request = () => new Request("https://crm.test/api/discovery/maps-reference", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(body) });
    const first = await POST(request());
    expect(first.status).toBe(201);
    const companyId = (await first.json()).data.companyId;
    expect(await db.deal.count({ where: { workspaceId, companyId, stage: "researched" } })).toBe(1);
    expect(await db.task.count({ where: { workspaceId, companyId } })).toBe(1);
    expect(await db.activity.count({ where: { workspaceId, companyId, kind: "contact_attempt" } })).toBe(0);
    await db.company.update({ where: { id: companyId }, data: { doNotContact: true } });
    const again = await POST(request());
    expect((await again.json()).data).toEqual({ companyId, created: false });
    expect(await db.company.count({ where: { workspaceId } })).toBe(1);
    expect(await db.task.count({ where: { workspaceId } })).toBe(1);
    expect((await db.company.findUnique({ where: {id:companyId} }))?.doNotContact).toBe(true);
  } finally {
    await db.workspace.deleteMany({ where: { id: workspaceId } });
    await db.$disconnect();
    vi.restoreAllMocks();
  }
}, 60000);
