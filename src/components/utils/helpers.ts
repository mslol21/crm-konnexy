import { neutralizeSpreadsheetFormula } from "@/contracts";

export function generateIdempotencyKey(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function centsToBrlInputValue(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (Math.trunc(cents) / 100).toFixed(2).replace(".", ",");
}

export function downloadCsvContent(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function isTaskOverdue(dueAtIso: string, status: string): boolean {
  if (status !== "pending") return false;
  const due = new Date(dueAtIso).getTime();
  if (Number.isNaN(due)) return false;
  return due < Date.now();
}

export function toLocalDateTimeInput(isoUtc?: string | null): string {
  if (!isoUtc) return "";
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalDateTimeInputToIsoUtc(localValue: string): string | null {
  if (!localValue.trim()) return null;
  const d = new Date(localValue);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function safeCsvPreviewCell(val: string | undefined): string {
  return neutralizeSpreadsheetFormula(val ?? "");
}
