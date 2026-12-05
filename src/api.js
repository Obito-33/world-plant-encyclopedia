import { CONFIG, SELECTED_PLANT_FIELDS } from "./config.js";
import { resolvePlantSearch, getBilingualPlantNames } from "./plant-names.js";

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), CONFIG.requestTimeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}

function isUsableTaxonImage(item) {
  // GBIF's /species/{key}/media endpoint already links media to this taxon.
  // Keep directly linked photos even when their title omits the scientific name,
  // but reject clearly non-photographic research graphics. Word boundaries
  // avoid rejecting photographs because "photograph" contains "graph".
  const title = String(item.title || "");
  const researchGraphicTitle = /\\b(?:spectrum|spectra|chart|graph|plot|table)\\b|\\bdistribution map\\b/i;
  return !researchGraphicTitle.test(title);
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
  const scientificName = (plant.canonical_scientific_name || plant.scientific_name || "").trim();
  if (!scientificName) return null;
  const searchTerms = [
    '"' + scientificName + '" plant',
    scientificName + " botanical specimen"
  ];
  const seen = new Set();
  const tokens = scientificName.toLowerCase().split(/[^a-z0-9]+/).filter(token => token.length > 2 && token !== "hybrid");
  for (const term of searchTerms) {
    const query = new URLSearchParams({
      action: "query", format: "json", generator: "search", gsrsearch: term,
      gsrnamespace: "6", gsrlimit: "20", gsrsort: "relevance",
      prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "1000",
      iiextmetadatafilter: "LicenseShortName|Artist|Credit|ImageDescription|ObjectName", origin: "*"
    });
    const response = await fetchWithTimeout(CONFIG.commonsEndpoint + "?" + query);
    if (!response.ok) throw new Error("Wikimedia Commons returned " + response.status);
    const data = await response.json();
    const candidates = Object.values(data.query?.pages ?? {}).filter(page => {
      const info = page.imageinfo?.[0];
      return info?.thumburl && info?.descriptionurl && /^https?:\/\//i.test(info.thumburl) && /^https?:\/\//i.test(info.descriptionurl) && !seen.has(page.pageid);
    }).map(page => {
      seen.add(page.pageid);
      const info = page.imageinfo[0];
      const metadata = info.extmetadata || {};
      const title = (page.title || "").replace(/^File:/i, "").toLowerCase().replace(/[^a-z0-9]+/g, " ");
      const description = [metadata.ImageDescription?.value, metadata.ObjectName?.value].filter(Boolean).join(" ").replace(/<[^>]*>/g, " ").toLowerCase();
      const searchable = title + " " + description;
      const matches = tokens.filter(token => searchable.includes(token));
      const valid = matches.length === tokens.length;
      const titleMatches = tokens.filter(token => title.includes(token)).length;
      return { page, valid, score: valid ? 100 + titleMatches * 10 : 0 };
    }).filter(item => item.valid).sort((a, b) => b.score - a.score);
    const best = candidates[0]?.page;
    if (!best) continue;
    const info = best.imageinfo[0];
    const metadataText = value => {
      if (!value) return "";
      const parsed = new DOMParser().parseFromString(value, "text/html");
      return (parsed.body.textContent || "").replace(/\s+/g, " ").trim();
    };
    return {
      url: info.thumburl, sourceUrl: info.descriptionurl,
      title: (best.title || "").replace(/^File:/i, ""),
      license: metadataText(info.extmetadata?.LicenseShortName?.value) || "See source page",
      creator: metadataText(info.extmetadata?.Artist?.value || info.extmetadata?.Credit?.value) || "Wikimedia Commons contributor",
      matchType: tokens.length === 1 ? "genus-matched" : "name-matched"
    };
  }
  return null;
}

/** Search GBIF's global taxonomic backbone, resolving known Tamil/English crop names first. */
export async function searchGlobalPlantSpecies(term, offset = 0, limit = 24) {
  const resolved = resolvePlantSearch(term);
  const query = new URLSearchParams({
    q: resolved.query,
    rank: "SPECIES",
    status: "ACCEPTED",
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
  const exactTaxa = [];
  // A common name can refer to more than one accepted taxon. For example,
  // cultivated bananas include distinct hybrid and Musa acuminata lineages.
  // Resolve each mapped scientific name through GBIF instead of assigning one
  // common name to a single taxon.
  const scientificMatches = [...new Set([
    resolved.scientific,
    ...(resolved.relatedScientific || []),
    /^[A-Z][a-z-]+\s+[a-z-]+(?:\s+[×x][a-z-]+)?$/.test(term.trim()) ? term.trim() : ""
  ].filter(Boolean))];
  if (scientificMatches.length && offset === 0) {
    for (const matchName of scientificMatches) {
      try {
        const matchQuery = new URLSearchParams({ name: matchName, strict: "true", kingdom: "Plantae" });
        const matchResponse = await fetchWithTimeout(`https://api.gbif.org/v1/species/match?${matchQuery}`);
        if (!matchResponse.ok) continue;
        const match = await matchResponse.json();
        const status = match.status || match.taxonomicStatus;
        const acceptedKey = status === "SYNONYM" ? match.acceptedUsageKey : match.usageKey;
        if (match.kingdom !== "Plantae" || match.rank !== "SPECIES" || !acceptedKey || exactTaxa.some(item => item.key === acceptedKey)) continue;
        const acceptedResult = (data.results || []).find(item => item.key === acceptedKey);
        exactTaxa.push(acceptedResult || {
          key: acceptedKey,
          scientificName: match.species || match.scientificName || match.canonicalName || matchName,
          canonicalName: match.species || match.canonicalName || matchName,
          kingdom: match.kingdom,
          rank: match.rank,
          taxonomicStatus: "ACCEPTED",
          family: match.family,
          genus: match.genus
        });
      } catch (error) {
        console.warn("Strict GBIF name match unavailable; using search results:", matchName, error);
      }
    }
  }

  const accepted = (data.results || []).filter(item =>
    item.kingdom === "Plantae" &&
    item.rank === "SPECIES" &&
    item.taxonomicStatus === "ACCEPTED"
  );
  const exactKeys = new Set(exactTaxa.map(item => item.key));
  const combined = [...exactTaxa, ...accepted.filter(item => !exactKeys.has(item.key))];

  const results = combined.map(item => {
    const names = getBilingualPlantNames(item.canonicalName || item.scientificName);
    const englishName = names.en || item.vernacularName || item.canonicalName || item.scientificName;
    const tamilName = names.ta || "";
    const scientificName = item.scientificName || item.canonicalName;
    const canonicalScientificName = item.canonicalName || item.scientificName;
    const isHybrid = /[×✕]/.test(scientificName || "");
    return {
      id: `gbif-${item.key}`,
      gbifKey: item.key,
      name: englishName,
      tamil_name: tamilName,
      scientific_name: scientificName,
      canonical_scientific_name: canonicalScientificName,
      family: item.family || "",
      genus: item.genus || "",
      kingdom: item.kingdom || "Plantae",
      category: isHybrid ? "Hybrid species" : names.en ? "Food / crop plant" : "Global species",
      isPreferredMatch: exactKeys.has(item.key),
      country: "",
      habitat: "",
      description: tamilName
        ? `${englishName} (${tamilName}) — accepted plant species in the global taxonomic index.`
        : "Accepted plant species in the global taxonomic index.",
      medicinal_uses: "",
      lifespan: "",
      image_url: "",
      translations: {},
      gbifUrl: `https://www.gbif.org/species/${item.key}`
    };
  });

  return {
    results,
    count: Math.max(data.count || 0, results.length),
    offset: data.offset || offset,
    limit: data.limit || limit,
    matchedNames: resolved
  };
}

/** Fetch only image media for a taxon; used by search cards to avoid loading every detail endpoint. */
export async function fetchGlobalPlantMedia(key, scientificName, commonNames = []) {
  const url = `https://api.gbif.org/v1/species/${encodeURIComponent(key)}/media`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) throw new Error(`GBIF media request failed (${response.status})`);
  const payload = await response.json();
  return (payload.results || [])
    .filter(item => item.type === "StillImage" && item.identifier && /^https?:\/\//i.test(item.identifier))
    .filter(item => isUsableTaxonImage(item))
    .slice(0, 8)
    .map(item => ({
      url: item.identifier,
      title: item.title || "Species image",
      creator: item.creator || "",
      license: item.license || "",
      source: item.references || `https://www.gbif.org/species/${key}`
    }));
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

  const [taxon, vernacularNames, descriptions, distributions, profiles, synonyms, media, references, threat] = await Promise.all([
    getJson(`${base}?language=en`),
    optionalList("vernacularNames"),
    optionalList("descriptions"),
    optionalList("distributions"),
    optionalList("speciesProfiles"),
    optionalList("synonyms"),
    optionalList("media"),
    optionalList("references"),
    getJson(`${base}/iucnRedListCategory`).catch(() => null)
  ]);

  const englishDescription = descriptions.find(item =>
    (!item.language || item.language.toLowerCase().startsWith("en")) &&
    item.description && item.description.trim().length > 30
  ) || descriptions.find(item => item.description && item.description.trim().length > 30);

  const commonNames = [...new Set(
    vernacularNames.map(item => item.vernacularName).filter(Boolean)
  )].slice(0, 20);
  const tamilNames = [...new Set(vernacularNames
    .filter(item => /^(?:ta|tam)(?:-|$)/i.test(item.language || ""))
    .map(item => item.vernacularName).filter(Boolean))].slice(0, 12);
  const englishNames = [...new Set(vernacularNames
    .filter(item => /^(?:en|eng)(?:-|$)/i.test(item.language || ""))
    .map(item => item.vernacularName).filter(Boolean))].slice(0, 12);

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
    tamilNames,
    englishNames,
    description: englishDescription?.description || "",
    descriptionSource: englishDescription?.source || "",
    recordedPlaces,
    habitats,
    synonyms: synonyms
      .filter(item => item.scientificName || item.canonicalName)
      .slice(0, 20)
      .map(item => ({
        name: item.scientificName || item.canonicalName,
        status: item.taxonomicStatus || "Synonym"
      })),
    media: media
      .filter(item => item.type === "StillImage" && item.identifier && /^https?:\/\//i.test(item.identifier))
      .filter(item => isUsableTaxonImage(item))
      .slice(0, 8)
      .map(item => ({
        url: item.identifier,
        title: item.title || "Species image",
        creator: item.creator || "",
        license: item.license || "",
        source: item.references || `https://www.gbif.org/species/${key}`
      })),
    speciesProfiles: profiles.slice(0, 12).map(item => ({
      description: item.description || "",
      habitat: item.habitat || "",
      lifeForm: item.lifeForm || "",
      lifeFormDescription: item.lifeFormDescription || "",
      source: item.source || "",
      sourceId: item.sourceId || ""
    })).filter(item => item.description || item.habitat || item.lifeForm || item.lifeFormDescription),
    references: references.slice(0, 20).map(item => ({
      citation: item.citation || item.title || item.identifier || "",
      type: item.type || "",
      doi: item.doi || "",
      url: item.identifier || item.url || ""
    })).filter(item => item.citation || item.url || item.doi),
    threatStatus: threat?.category?.code || threat?.category || threat?.iucnRedListCategory || ""
  };
}


/** Match a global GBIF taxon to an existing curated plant profile by exact scientific name. */
export async function fetchPublishedPlantKnowledgeByScientificName(scientificName) {
  const name = (scientificName || "").trim();
  if (!name) return null;
  const query = new URLSearchParams({
    select: "id,scientific_name",
    scientific_name: `eq.${name}`,
    is_published: "eq.true",
    limit: "1"
  });
  const headers = { apikey: CONFIG.supabaseKey, Authorization: `Bearer ${CONFIG.supabaseKey}` };
  const response = await fetchWithTimeout(`${CONFIG.plantsEndpoint}?${query}`, { headers });
  if (!response.ok) throw new Error(`Unable to match curated plant profile (${response.status})`);
  const matches = await response.json();
  if (!matches.length) return null;
  return fetchPlantKnowledge(matches[0].id);
}

/** Load reviewed knowledge records attached to a published plant. */
export async function fetchPlantKnowledge(plantId) {
  const tables = ["plant_uses", "plant_preparations", "plant_cultivation", "plant_anatomy", "plant_life_cycle_stages", "plant_sources"];
  const headers = { apikey: CONFIG.supabaseKey, Authorization: `Bearer ${CONFIG.supabaseKey}` };
  const entries = await Promise.all(tables.map(async table => {
    const query = new URLSearchParams({ select: "*", plant_id: `eq.${plantId}`, order: "created_at.asc" });
    const response = await fetchWithTimeout(`${CONFIG.supabaseUrl}/rest/v1/${table}?${query}`, { headers });
    if (!response.ok) throw new Error(`Unable to load ${table} (${response.status})`);
    return [table, await response.json()];
  }));
  return Object.fromEntries(entries);
}
