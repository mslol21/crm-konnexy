import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  "prisma/migrations/20261218000000_init/migration.sql"
);

describe("PostgreSQL Migration & Constraints via PGlite", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    const sql = fs.readFileSync(MIGRATION_PATH, "utf8");
    await db.exec(sql);
  }, 30000);

  afterAll(async () => {
    await db.close();
  });

  it("applies migration.sql cleanly and enforces FK, unique constraints, and atomic version updates", async () => {
    const wsId = crypto.randomUUID();
    const userId = "neon-owner-1";

    await db.query(
      `INSERT INTO "Workspace" ("id", "name", "updatedAt") VALUES ($1, $2, NOW())`,
      [wsId, "Konnexy Test Workspace"]
    );

    // Membership unique (workspaceId, userId)
    await db.query(
      `INSERT INTO "Membership" ("id", "workspaceId", "userId", "role") VALUES ($1, $2, $3, 'owner')`,
      [crypto.randomUUID(), wsId, userId]
    );

    await expect(
      db.query(
        `INSERT INTO "Membership" ("id", "workspaceId", "userId", "role") VALUES ($1, $2, $3, 'owner')`,
        [crypto.randomUUID(), wsId, userId]
      )
    ).rejects.toThrow();

    // FK constraint on Company -> Workspace
    await expect(
      db.query(
        `INSERT INTO "Company" ("id", "workspaceId", "name", "segment", "city", "updatedAt")
         VALUES ($1, $2, 'Fake', 'Tech', 'SP', NOW())`,
        [crypto.randomUUID(), crypto.randomUUID()]
      )
    ).rejects.toThrow();

    // Atomic version update on Company
    const companyId = crypto.randomUUID();
    await db.query(
      `INSERT INTO "Company" ("id", "workspaceId", "name", "segment", "city", "updatedAt")
       VALUES ($1, $2, 'Empresa SQL', 'Saúde', 'SP', NOW())`,
      [companyId, wsId]
    );

    const updateOk = await db.query<{ version: number }>(
      `UPDATE "Company" SET "city" = 'Campinas', "version" = "version" + 1, "updatedAt" = NOW()
       WHERE "id" = $1 AND "workspaceId" = $2 AND "version" = 1
       RETURNING "version"`,
      [companyId, wsId]
    );
    expect(updateOk.rows[0]?.version).toBe(2);

    // Stale version = 1 affects 0 rows
    const updateStale = await db.query(
      `UPDATE "Company" SET "city" = 'Santos', "version" = "version" + 1, "updatedAt" = NOW()
       WHERE "id" = $1 AND "workspaceId" = $2 AND "version" = 1
       RETURNING "version"`,
      [companyId, wsId]
    );
    expect(updateStale.rows.length).toBe(0);

    // ImportBatchLog unique (workspaceId, contentHash) & (workspaceId, idempotencyKey)
    await db.query(
      `INSERT INTO "ImportBatchLog" ("id", "workspaceId", "contentHash", "idempotencyKey", "createdCount", "updatedCount", "skippedCount")
       VALUES ($1, $2, 'hash-abc', 'idem-1', 1, 0, 0)`,
      [crypto.randomUUID(), wsId]
    );

    await expect(
      db.query(
        `INSERT INTO "ImportBatchLog" ("id", "workspaceId", "contentHash", "idempotencyKey", "createdCount", "updatedCount", "skippedCount")
         VALUES ($1, $2, 'hash-abc', 'idem-2', 1, 0, 0)`,
        [crypto.randomUUID(), wsId]
      )
    ).rejects.toThrow();
  });
});

describe("External PostgreSQL Integration (TEST_DATABASE_URL)", () => {
  it.skipIf(!process.env.TEST_DATABASE_URL)(
    "connects to TEST_DATABASE_URL and queries workspaces",
    async () => {
      const prisma = new PrismaClient({
        datasources: {
          db: { url: process.env.TEST_DATABASE_URL },
        },
      });
      try {
        const count = await prisma.workspace.count();
        expect(typeof count).toBe("number");
      } finally {
        await prisma.$disconnect();
      }
    }
  );
});
