import { NextResponse } from "next/server";
import type { z } from "zod";
import { UuidSchema, type PaginationMeta } from "@/contracts";
import { AppError } from "./errors";

export function parseUuidParam(rawId: string, label = "ID"): string {
  const parsed = UuidSchema.safeParse(rawId);
  if (!parsed.success) {
    throw new AppError(422, "VALIDATION_ERROR", `${label} inválido (UUID esperado).`);
  }
  return parsed.data;
}

export async function parseJsonBody<T extends z.ZodTypeAny>(
  request: Request,
  schema: T
): Promise<z.infer<T>> {
  const body = await request.json();
  return schema.parse(body);
}

export function parseSearchQuery<T extends z.ZodTypeAny>(
  request: Request,
  schema: T
): z.infer<T> {
  const url = new URL(request.url);
  const raw: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    raw[key] = value;
  });
  return schema.parse(raw);
}

export function jsonItem<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function jsonList<T>(data: T[], pagination: PaginationMeta, status = 200) {
  return NextResponse.json({ data, pagination }, { status });
}
