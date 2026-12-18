import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  __konnexyPrisma?: PrismaClient;
};

export function isDbConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && !url.includes("USER:PASSWORD@ep-example"));
}

export function getPrismaClient(): PrismaClient {
  if (!isDbConfigured()) {
    throw new Error("DATABASE_URL não está configurado.");
  }
  if (!globalForPrisma.__konnexyPrisma) {
    globalForPrisma.__konnexyPrisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
  }
  return globalForPrisma.__konnexyPrisma;
}
