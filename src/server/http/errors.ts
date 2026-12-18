import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { ApiErrorCode, ApiErrorResponse } from "@/contracts";

export class AppError extends Error {
  public readonly status: number;
  public readonly code: ApiErrorCode;
  public readonly fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function zodErrorToFieldErrors(error: ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    if (!fieldErrors[key]) {
      fieldErrors[key] = [];
    }
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

export function jsonError(
  status: number,
  code: ApiErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>
): NextResponse<ApiErrorResponse> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(fieldErrors ? { fieldErrors } : {}),
      },
    },
    { status }
  );
}

export function handleApiError(error: unknown): NextResponse<ApiErrorResponse> {
  if (error instanceof AppError) {
    return jsonError(error.status, error.code, error.message, error.fieldErrors);
  }

  if (error instanceof ZodError) {
    return jsonError(
      422,
      "VALIDATION_ERROR",
      "Dados inválidos enviados na requisição.",
      zodErrorToFieldErrors(error)
    );
  }

  if (error instanceof SyntaxError) {
    return jsonError(422, "VALIDATION_ERROR", "JSON inválido no corpo da requisição.");
  }

  console.error("[KonnexyCRM API Error]", error instanceof Error ? error.message : "Unknown error");
  return jsonError(500, "INTERNAL_ERROR", "Erro interno inesperado no servidor.");
}
