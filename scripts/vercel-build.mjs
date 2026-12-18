import { spawnSync } from "node:child_process";
import path from "node:path";

function run(relative, args = [], env = process.env) {
  const result = spawnSync(process.execPath, [path.resolve(relative), ...args], { stdio: "inherit", env });
  if (result.error || result.status !== 0) {
    console.error("Etapa de validação falhou:", relative);
    process.exit(result.status || 1);
  }
}

// Test migrations and persistence on the isolated validation branch first.
if (process.env.TEST_DATABASE_URL && process.env.TEST_DIRECT_URL) {
  const testHost = new URL(process.env.TEST_DIRECT_URL).hostname.replace("-pooler", "");
  const prodHost = process.env.DIRECT_URL ? new URL(process.env.DIRECT_URL).hostname.replace("-pooler", "") : null;
  if (testHost === prodHost) throw new Error("O banco de validação deve ser isolado da produção.");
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
  run("scripts/check-runtime-db.mjs");
  if (process.env.VERCEL_ENV === "production") run("scripts/check-discovery.mjs");
} else if (process.env.VERCEL_ENV === "production") {
  throw new Error("Banco de produção não configurado. Publicação bloqueada.");
}
if (process.env.VERCEL_ENV === "production" && process.env.AI_PROVIDER === "vercel-gateway") {
  let result = "NOT_CONFIGURED";
  try {
    const token = process.env.VERCEL_OIDC_TOKEN;
    if (token && process.env.AI_FREE_ONLY === "true") {
      const catalog = await fetch("https://ai-gateway.vercel.sh/v1/models", { signal: AbortSignal.timeout(10000) });
      const models = catalog.ok ? await catalog.json() : {};
      const pricing = models.data?.find((model) => model.id === process.env.AI_MODEL)?.pricing;
      const free = pricing && pricing.input !== undefined && pricing.output !== undefined &&
        Object.entries(pricing).every(([key, value]) => key === "varies_by_provider" ? !value : Number(value) === 0);
      if (free) {
        const check = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
          method: "POST", signal: AbortSignal.timeout(20000),
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: process.env.AI_MODEL, max_tokens: 64, reasoning: { effort: "none" },
            providerOptions: { gateway: { only: ["nvidia"], models: [] } },
            messages: [{ role: "user", content: "Responda somente OK. Este e um teste ficticio de conexao." }] }),
        });
        result = check.ok ? "OK_FREE_MODEL" : `UNAVAILABLE_HTTP_${check.status}`;
        if (!check.ok) {
          const error = await check.json().catch(() => ({}));
          const code = error.error?.code || error.error?.type;
          if (typeof code === "string" && /^[a-z_]{1,80}$/i.test(code)) result += `_${code}`;
        }
      } else result = "BLOCKED_PRICE_NOT_ZERO";
    }
  } catch { result = "UNAVAILABLE_NETWORK"; }
  // Optional AI never prevents the core CRM from being deployed. No credentials or user data are logged.
  console.log("AI_GATEWAY_CHECK:", result);
}
run("node_modules/next/dist/bin/next", ["build"]);
