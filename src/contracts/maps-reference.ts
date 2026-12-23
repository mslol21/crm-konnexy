import { z } from "zod";
import { DiscoverySearchInputSchema } from "./discovery";

export function isGoogleMapsReference(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    return url.hostname === "maps.app.goo.gl" ||
      (url.hostname === "goo.gl" && url.pathname.startsWith("/maps/")) ||
      (["google.com", "www.google.com", "google.com.br", "www.google.com.br"].includes(url.hostname) && url.pathname.startsWith("/maps")) ||
      ["maps.google.com", "maps.google.com.br"].includes(url.hostname);
  } catch { return false; }
}
export const MapsReferenceSchema = z.object({
  selection: DiscoverySearchInputSchema,
  name: z.string().trim().min(2).max(160),
  mapsUrl: z.string().trim().max(500).refine(isGoogleMapsReference, "Cole um link HTTPS do Google Maps."),
  observation: z.string().trim().min(10, "Descreva o que você confirmou ou ainda precisa verificar.").max(1500),
});
