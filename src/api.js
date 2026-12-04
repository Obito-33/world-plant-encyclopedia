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


/** Search GBIF's global taxonomic backbone for accepted plant species. */
export async function searchGlobalPlantSpecies(term, offset = 0, limit = 24) {
  const query = new URLSearchParams({
    q: term,
    rank: "SPECIES",
    highertaxon_key: "6",
    limit: String(limit),
    offset: String(offset)
  });
  const response = await fetchWithTimeout(`https://api.gbif.org/v1/species/search?${query}`);
  if (!response.ok) {
    if (response.status === 429) throw new Error("GBIF is receiving many requests. Please wait a moment and try again.");
    throw new Error(`Global species service returned ${response.status}`);
  }
  const data = await response.json();
  const results = (data.results || [])
    .filter(item => item.kingdom === "Plantae" && item.rank === "SPECIES" && item.taxonomicStatus === "ACCEPTED")
    .map(item => ({
      id: `gbif-${item.key}`,
      gbifKey: item.key,
      name: item.vernacularName || item.canonicalName || item.scientificName,
      scientific_name: item.scientificName || item.canonicalName,
      family: item.family || "",
      genus: item.genus || "",
      kingdom: item.kingdom || "Plantae",
      category: "Global species",
      country: "",
      habitat: "",
      description: "Accepted plant species in the GBIF taxonomic backbone.",
      medicinal_uses: "",
      lifespan: "",
      image_url: "",
      translations: {},
      gbifUrl: `https://www.gbif.org/species/${item.key}`
    }));
  return { results, count: data.count || 0, offset: data.offset || offset, limit: data.limit || limit };
}


/** Fetch detailed taxonomy and descriptive data for a GBIF backbone taxon. */
export async function fetchGlobalPlantDetails(key) {
  const base = `https://api.gbif.org/v1/species/${encodeURIComponent(key)}`;
  const getJson = async url => {
    const response = await fetchWithTimeout(url);
    if (!response.ok) throw new Error(`GBIF detail request failed (${response.status})`);
    return response.json();
  };
  const optionalList = async endpoint => {
    try {
      const payload = await getJson(`${base}/${endpoint}`);
      return payload.results || [];
    } catch (error) {
      console.warn(`GBIF ${endpoint} data unavailable:`, error);
      return [];
    }
  };

  const [taxon, vernacularNames, descriptions, distributions, profiles] = await Promise.all([
    getJson(`${base}?language=en`),
    optionalList("vernacularNames"),
    optionalList("descriptions"),
    optionalList("distributions"),
    optionalList("speciesProfiles")
  ]);

  const englishDescription = descriptions.find(item =>
    (!item.language || item.language.toLowerCase().startsWith("en")) &&
    item.description && item.description.trim().length > 30
  ) || descriptions.find(item => item.description && item.description.trim().length > 30);

  const commonNames = [...new Set(
    vernacularNames.map(item => item.vernacularName).filter(Boolean)
  )].slice(0, 12);

  const recordedPlaces = [...new Set(
    distributions.map(item => item.locality).filter(Boolean)
  )].slice(0, 8);

  const habitats = [...new Set(
    profiles.flatMap(item => [item.habitat, item.lifeForm, item.lifeFormDescription]).filter(Boolean)
  )].slice(0, 6);

  return {
    taxonomy: {
      kingdom: taxon.kingdom,
      phylum: taxon.phylum,
      class: taxon.class,
      order: taxon.order,
      family: taxon.family,
      genus: taxon.genus,
      species: taxon.species,
      rank: taxon.rank,
      status: taxon.taxonomicStatus,
      authorship: taxon.authorship
    },
    commonNames,
    description: englishDescription?.description || "",
    descriptionSource: englishDescription?.source || "",
    recordedPlaces,
    habitats
  };
}
