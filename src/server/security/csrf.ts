import { AppError } from "@/server/http/errors";

const MUTATING_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);
export const CSRF_HEADER_NAME = "x-requested-with";
export const CSRF_HEADER_VALUE = "KonnexyCRM";

function normalizeOrigin(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function getAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();

  const appOrigin = normalizeOrigin(process.env.APP_ORIGIN?.trim() ?? null);
  if (appOrigin) {
    allowed.add(appOrigin);
  }

  const host = request.headers.get("host")?.trim();
  if (host) {
    const protoHeader = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    if (protoHeader === "http" || protoHeader === "https") {
      allowed.add(`${protoHeader}://${host}`.toLowerCase());
    } else {
      allowed.add(`http://${host}`.toLowerCase());
      allowed.add(`https://${host}`.toLowerCase());
    }
  }

  return allowed;
}

export function validateCsrf(request: Request): void {
  const method = request.method.toUpperCase();
  if (!MUTATING_METHODS.has(method)) {
    return;
  }

  const requestedWith = request.headers.get(CSRF_HEADER_NAME);
  if (requestedWith !== CSRF_HEADER_VALUE) {
    throw new AppError(
      403,
      "CSRF_REJECTED",
      "Cabeçalho de proteção CSRF ausente ou inválido."
    );
  }

  const originHeader = request.headers.get("origin");
  const refererHeader = request.headers.get("referer");
  const sourceOrigin = normalizeOrigin(originHeader) ?? normalizeOrigin(refererHeader);

  if (!sourceOrigin) {
    throw new AppError(
      403,
      "CSRF_REJECTED",
      "Origem da requisição não informada para proteção CSRF."
    );
  }

  const allowedOrigins = getAllowedOrigins(request);
  if (!allowedOrigins.has(sourceOrigin)) {
    throw new AppError(
      403,
      "CSRF_REJECTED",
      "Origem não autorizada para esta mutação."
    );
  }
}
