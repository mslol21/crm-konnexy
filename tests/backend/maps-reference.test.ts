import { expect, it } from "vitest";
import { isGoogleMapsReference, MapsReferenceSchema } from "@/contracts/maps-reference";
it("aceita links de referência do Google Maps e rejeita imitações e protocolos ativos", () => {
  expect(isGoogleMapsReference("https://maps.app.goo.gl/exemplo")).toBe(true);
  expect(isGoogleMapsReference("https://www.google.com/maps/place/Exemplo")).toBe(true);
  expect(isGoogleMapsReference("https://google.com.evil.test/maps/place/Exemplo")).toBe(false);
  expect(isGoogleMapsReference("javascript:alert(1)")).toBe(false);
  expect(isGoogleMapsReference("https://user:pass@google.com/maps")).toBe(false);
  expect(MapsReferenceSchema.safeParse({ selection: {region:"guaianases",segment:"petshop",service:"website"}, name:"Pet teste", mapsUrl:"https://maps.app.goo.gl/teste", observation:"Perguntar como recebe contatos hoje." }).success).toBe(true);
});
