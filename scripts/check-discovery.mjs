// Public data only. Core CRM remains available during provider outages.
const query = '[out:json][timeout:18][maxsize:4194304];nwr(around:3000,-23.54,-46.41)["name"]["shop"="pet"];out tags center 5;';
try {
  const response = await fetch(`https://overpass.private.coffee/api/interpreter?${new URLSearchParams({ data: query })}`, {
    method: "GET", signal: AbortSignal.timeout(25000),
    headers: { "User-Agent": "KonnexyCRM/1.0 (+https://crm.konnexy.com.br)", Accept: "application/json" },
  });
  const body = await response.text();
  let payload;
  try { payload = JSON.parse(body); } catch { /* Inspect source errors without user data. */ }
  console.log("DISCOVERY_SOURCE_CHECK:", response.ok && payload && !payload.remark && Array.isArray(payload.elements)
    ? `OK_PUBLIC_OSM_${payload.elements.length}_RESULTS`
    : `UNAVAILABLE_HTTP_${response.status}_${body.slice(0, 550).replace(/\s+/g, " ")}`);
} catch (error) {
  console.log("DISCOVERY_SOURCE_CHECK: UNAVAILABLE_NETWORK", error.name, error.cause?.code || error.code || "NO_CODE", String(error.cause?.message || error.message).slice(0, 120));
}
