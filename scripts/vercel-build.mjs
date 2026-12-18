import { spawnSync } from "node:child_process";
import path from "node:path";

function run(relative, args = [], env = process.env) {
  const result = spawnSync(process.execPath, [path.resolve(relative), ...args], { stdio: "inherit", env });
  if (result.error || result.status !== 0) {
    console.error("Etapa de valida��o falhou:", relative);
    process.exit(result.status || 1);
  }
}

// Test migrations and persistence on the isolated validation branch first.
if (process.env.TEST_DATABASE_URL && process.env.TEST_DIRECT_URL) {
  const testHost = new URL(process.env.TEST_DIRECT_URL).hostname.replace("-pooler", "");
  const prodHost = process.env.DIRECT_URL ? new URL(process.env.DIRECT_URL).hostname.replace("-pooler", "") : null;
  if (testHost === prodHost) throw new Error("O banco de valida��o deve ser isolado da produ��o.");
  run("node_modules/prisma/build/index.js", ["migrate", "deploy"], {
    ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL, DIRECT_URL: process.env.TEST_DIRECT_URL,
  });
}

run("node_modules/eslint/bin/eslint.js", ["src", "tests"]);
run("node_modules/typescript/bin/tsc", ["--noEmit"]);
const testEnv = { ...process.env, NODE_ENV: "test" };
for (const key of Object.keys(testEnv)) {
  if (/^(DATABASE_URL|DIRECT_URL|NEON_AUTH_|OWNER_|AI_|VERCEL_OIDC_TOKEN)/.test(key)) delete testEnv[key];
}
run("node_modules/vitest/vitest.mjs", ["run"], testEnv);

// Apply only the versioned Prisma migrations after validation has passed.
if (process.env.DIRECT_URL && process.env.DATABASE_URL) {
  run("node_modules/prisma/build/index.js", ["migrate", "deploy"]);
} else if (process.env.VERCEL_ENV === "production") {
  throw new Error("Banco de produ��o n�o configurado. Publica��o bloqueada.");
}
run("node_modules/next/dist/bin/next", ["build"]);
