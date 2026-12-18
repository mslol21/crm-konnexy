// Non-blocking availability check: discovery is optional, core CRM must remain accessible.
try {
  const query = '[out:json][timeout:18][maxsize:4194304];nwr(around:3000,-23.54,-46.41)["name"]["shop"="pet"];out tags center 5;';
  const response = await fetch("https://overpass.private.coffee/api/interpreter", {
    method: "POST", signal: AbortSignal.timeout(25000), redirect: "error",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "KonnexyCRM/1.0 (+https://crm.konnexy.com.br)" },
    body: new URLSearchParams({ data: query }),
  });
  const payload = response.ok ? await response.json() : null;
  const valid = payload && !payload.remark && Array.isArray(payload.elements);
  console.log("DISCOVERY_SOURCE_CHECK:", valid ? `OK_PUBLIC_OSM_${payload.elements.length}_RESULTS` : `UNAVAILABLE_HTTP_${response.status}`);
} catch { console.log("DISCOVERY_SOURCE_CHECK: UNAVAILABLE_NETWORK"); }
