// Public data only. Core CRM remains available during provider outages.
const query = '[out:json][timeout:18][maxsize:33554432];nwr(around:3000,-23.54,-46.41)["name"]["shop"="pet"];out tags center 5;';
try {
  const response = await fetch("https://ovp.dresel.systems/api-sa/interpreter", {
    method: "POST", signal: AbortSignal.timeout(25000),
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "KonnexyCRM/1.0 (+https://crm.konnexy.com.br)", Accept: "application/json" },
    body: new URLSearchParams({ data: query }),
  });
  const body = await response.text();
  let payload;
  try { payload = JSON.parse(body); } catch { /* Inspect source errors without user data. */ }
  console.log("DISCOVERY_SOURCE_CHECK:", response.ok && payload && !payload.remark && Array.isArray(payload.elements)
    ? `OK_PUBLIC_OSM_${payload.elements.length}_RESULTS`
    : `UNAVAILABLE_HTTP_${response.status}`);
} catch (error) {
  console.log("DISCOVERY_SOURCE_CHECK: UNAVAILABLE_NETWORK", error.name, error.cause?.code || error.code || "NO_CODE", String(error.cause?.message || error.message).slice(0, 120));
}
