export interface AiConfig {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxConcurrency: number;
  maxCallsPerDay: number;
  maxTokensPerDay: number;
}

export function isAiConfigured(): boolean {
  const provider = process.env.AI_PROVIDER?.trim();
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (!apiKey || !model) return false;
  if (provider && provider !== "openai-compatible") return false;
  return true;
}

export function getAiConfig(): AiConfig | null {
  if (!isAiConfigured()) return null;

  const parsePositiveInt = (raw: string | undefined, fallback: number): number => {
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? Math.trunc(num) : fallback;
  };

  return {
    provider: process.env.AI_PROVIDER?.trim() || "openai-compatible",
    baseUrl: (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, ""),
    apiKey: process.env.AI_API_KEY!.trim(),
    model: process.env.AI_MODEL!.trim(),
    timeoutMs: parsePositiveInt(process.env.AI_TIMEOUT_MS, 20000),
    maxConcurrency: parsePositiveInt(process.env.AI_MAX_CONCURRENCY, 2),
    maxCallsPerDay: parsePositiveInt(process.env.AI_MAX_CALLS_PER_DAY, 50),
    maxTokensPerDay: parsePositiveInt(process.env.AI_MAX_TOKENS_PER_DAY, 150000),
  };
}
