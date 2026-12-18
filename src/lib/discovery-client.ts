import type { DiscoverySaveInput, DiscoverySaveResult, DiscoverySearchInput, DiscoverySearchResult } from "@/contracts/discovery";

async function post<T>(path: string, input: unknown): Promise<T> {
  const response = await fetch(path, {
    method: "POST", credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-Requested-With": "KonnexyCRM" },
    body: JSON.stringify(input),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message || "Não foi possível concluir. Tente novamente.");
  return payload.data as T;
}
export const discoveryClient = {
  search: (input: DiscoverySearchInput) => post<DiscoverySearchResult>("/api/discovery/search", input),
  save: (input: DiscoverySaveInput) => post<DiscoverySaveResult>("/api/discovery/save", input),
};
