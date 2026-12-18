import { PrismaClient } from "@prisma/client";

// Exercise the application's DATABASE_URL, independently from the migration
// connection (DIRECT_URL). A successful migration alone cannot validate it.
const prisma = new PrismaClient({ log: [] });
try {
  const host = new URL(process.env.DATABASE_URL).hostname;
  if (host.includes("-pooler-pooler")) throw new Error("INVALID_DATABASE_HOST");
  await prisma.membership.count();
  console.log("RUNTIME_DATABASE_CHECK: OK");
} catch (error) {
  const code = typeof error?.code === "string" && /^P\d+$/.test(error.code) ? error.code : "CONNECTION_FAILED";
  console.error("RUNTIME_DATABASE_CHECK:", code);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
