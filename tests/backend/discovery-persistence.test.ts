// @vitest-environment node
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, it, vi } from "vitest";
import { parseDiscoveryResponse } from "@/server/services/discovery-provider";
import { saveDiscoveredBusinesses, searchBusinesses } from "@/server/services/discovery-service";

it.skipIf(!process.env.TEST_DATABASE_URL)("busca, salva tudo em transação e impede duplicação e acesso cruzado", async () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.TEST_DATABASE_URL } } });
  const workspaceId = randomUUID();
  const otherId = randomUUID();
  try {
    await db.workspace.createMany({ data: [{ id: workspaceId, name: "[TESTE] Busca" }, { id: otherId, name: "[TESTE] Isolamento" }] });
    const input = { region: "guaianases", segment: "petshop", service: "website" } as const;
    const provider = vi.fn(async () => parseDiscoveryResponse({ elements: [{ type: "node", id: 99, tags: { name: "Pet fictício de teste", website: "https://discovery.example.invalid" } }] }, input, new Date().toISOString()));
    const result = await searchBusinesses(db, workspaceId, input, provider);
    const cached = await searchBusinesses(db, workspaceId, input, provider);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(cached.cached).toBe(true);
    expect(cached.id).toBe(result.id);
    await expect(searchBusinesses(db, workspaceId, { ...input, segment: "oficina" }, provider)).rejects.toMatchObject({ code: "RATE_LIMITED" });
    await expect(saveDiscoveredBusinesses(db, otherId, { searchId: result.id, candidateIds: ["node/99"] })).rejects.toMatchObject({ status: 404 });
    await expect(saveDiscoveredBusinesses(db, workspaceId, { searchId: result.id, candidateIds: ["node/999"] })).rejects.toMatchObject({ status: 422 });
    expect(await db.company.count({ where: { workspaceId } })).toBe(0);
    const saved = await saveDiscoveredBusinesses(db, workspaceId, { searchId: result.id, candidateIds: ["node/99"] });
    expect(saved.saved[0].created).toBe(true);
    const companyId = saved.saved[0].companyId;
    expect(await db.deal.count({ where: { workspaceId, companyId, stage: "researched" } })).toBe(1);
    expect(await db.task.count({ where: { workspaceId, companyId, status: "pending" } })).toBe(1);
    expect(await db.evidence.count({ where: { workspaceId, companyId, kind: "public_document" } })).toBe(1);
    expect(await db.activity.count({ where: { workspaceId, kind: "contact_attempt" } })).toBe(0);
    await db.company.update({ where: { id: companyId }, data: { doNotContact: true } });
    const again = await saveDiscoveredBusinesses(db, workspaceId, { searchId: result.id, candidateIds: ["node/99"] });
    expect(again.saved[0]).toMatchObject({ created: false, companyId });
    expect(await db.deal.count({ where: { workspaceId } })).toBe(1);
    expect(await db.task.count({ where: { workspaceId } })).toBe(1);
    const refreshed = await searchBusinesses(db, workspaceId, input, provider);
    expect(refreshed.candidates[0].existingCompanyId).toBe(companyId);
  } finally {
    await db.workspace.deleteMany({ where: { id: { in: [workspaceId, otherId] } } });
    await db.$disconnect();
  }
}, 60000);
