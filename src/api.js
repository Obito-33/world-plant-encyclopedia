import { CONFIG, SELECTED_PLANT_FIELDS } from "./config.js";

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), CONFIG.requestTimeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function fetchPublishedPlants() {
  const query = new URLSearchParams({
    select: SELECTED_PLANT_FIELDS,
    is_published: "eq.true",
    order: "name.asc"
  });
  const response = await fetchWithTimeout(`${CONFIG.plantsEndpoint}?${query}`, {
    headers: {
      apikey: CONFIG.supabaseKey,
      Authorization: `Bearer ${CONFIG.supabaseKey}`
    }
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Plant database returned ${response.status}: ${detail.slice(0, 240)}`);
  }

  const payload = await response.json();
  if (!Array.isArray(payload)) throw new TypeError("Unexpected plant database response.");
  return payload;
}

export async function searchCommonsImage(plant) {
  const query = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `${plant.scientific_name || plant.name} plant`,
    gsrnamespace: "6",
    gsrlimit: "8",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "1000",
    iiextmetadatafilter: "LicenseShortName|Artist|Credit",
    origin: "*"
  });

  const response = await fetchWithTimeout(`${CONFIG.commonsEndpoint}?${query}`);
  if (!response.ok) throw new Error(`Wikimedia Commons returned ${response.status}`);

  const data = await response.json();
  const pages = Object.values(data.query?.pages ?? {});
  const match = pages.find(page => page.imageinfo?.[0]?.thumburl && page.imageinfo?.[0]?.descriptionurl);
  if (!match) return null;

  const info = match.imageinfo[0];
  return {
    url: info.thumburl,
    sourceUrl: info.descriptionurl,
    license: info.extmetadata?.LicenseShortName?.value || "See source page",
    creator: info.extmetadata?.Artist?.value || info.extmetadata?.Credit?.value || "Wikimedia Commons contributor"
  };
}
