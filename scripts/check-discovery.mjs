// Non-blocking availability check: discovery is optional, core CRM must remain accessible.
try {
  const query = '[out:json][timeout:18][maxsize:4194304];nwr(around:3000,-23.54,-46.41)["name"]["shop"="pet"];out tags center 5;';
  const response = await fetch("https://overpass.private.coffee/api/interpreter", {
    method: "POST", signal: AbortSignal.timeout(25000), redirect: "follow",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "KonnexyCRM/1.0 (+https://crm.konnexy.com.br)" },
    body: new URLSearchParams({ data: query }),
  });
  const payload = response.ok ? await response.json() : null;
  const valid = payload && !payload.remark && Array.isArray(payload.elements);
  console.log("DISCOVERY_SOURCE_CHECK:", valid ? `OK_PUBLIC_OSM_${payload.elements.length}_RESULTS` : `UNAVAILABLE_HTTP_${response.status}`);
} catch (error) { console.log("DISCOVERY_SOURCE_CHECK: UNAVAILABLE_NETWORK", error.name, error.cause?.code || error.code || "NO_CODE", String(error.cause?.message || error.message).slice(0, 120)); }

// Diagnose an independently operated free endpoint without sending user information.
try {
  const response = await fetch("https://maps.vk.com/osm/tools/overpass/api/interpreter", {
    method: "POST", signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "KonnexyCRM/1.0 (+https://crm.konnexy.com.br)" },
    body: new URLSearchParams({ data: '[out:json][timeout:8];nwr(around:3000,-23.54,-46.41)["name"]["shop"="pet"];out tags center 5;' }),
  });
  const payload = response.ok ? await response.json() : null;
  console.log("DISCOVERY_ALTERNATIVE_CHECK:", payload && !payload.remark && Array.isArray(payload.elements) ? `OK_${payload.elements.length}_RESULTS` : `HTTP_${response.status}`);
} catch (error) { console.log("DISCOVERY_ALTERNATIVE_CHECK:", error.name, error.cause?.code || error.code || "NO_CODE", String(error.cause?.message || error.message).slice(0, 120)); }
