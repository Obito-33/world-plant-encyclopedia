import { CONFIG } from "./config.js";
import { fetchGlobalPlantMedia, searchCommonsImage } from "./api.js";

const imageCache = new Map();
const pendingLookups = new Map();
const imageLookupQueue = [];
let activeImageLookups = 0;
const maxConcurrentImageLookups = 4;

function runLimitedImageLookup(task) {
  return new Promise((resolve, reject) => {
    imageLookupQueue.push({ task, resolve, reject });
    drainImageLookupQueue();
  });
}

function drainImageLookupQueue() {
  while (activeImageLookups < maxConcurrentImageLookups && imageLookupQueue.length) {
    const { task, resolve, reject } = imageLookupQueue.shift();
    activeImageLookups += 1;
    Promise.resolve()
      .then(task)
      .then(resolve, reject)
      .finally(() => {
        activeImageLookups -= 1;
        drainImageLookupQueue();
      });
  }
}

export function resolvePlantImage(plant, imageElement, creditElement) {
  const key = String(plant.id || plant.scientific_name || plant.name || "").trim().toLowerCase();
  imageElement.dataset.imageState = plant.image_url ? "provided" : "pending";
  imageElement.addEventListener("error", async () => {
    if (imageElement.dataset.imageState === "unavailable") return;
    const currentSource = imageElement.dataset.imageSource || "";
    if (currentSource.includes("commons.wikimedia.org/wiki/File:") || imageElement.dataset.imageCommonsRetried === "true") {
      applyUnavailableImage(plant, imageElement, creditElement);
      return;
    }
    imageElement.dataset.imageCommonsRetried = "true";
    try {
      const fallback = await runLimitedImageLookup(() => searchCommonsImage(plant));
      if (fallback) {
        const candidate = { ...fallback, matchType: fallback.matchType || "name-matched" };
        imageCache.set(key, candidate);
        imageElement.addEventListener("error", () => applyUnavailableImage(plant, imageElement, creditElement), { once: true });
        applyImage(candidate, imageElement, creditElement);
      } else {
        imageCache.set(key, null);
        applyUnavailableImage(plant, imageElement, creditElement);
      }
    } catch (error) {
      imageCache.set(key, null);
      console.warn("Wikimedia fallback image lookup failed:", plant.name, error);
      applyUnavailableImage(plant, imageElement, creditElement);
    }
  });

  if (plant.image_url) {
    imageElement.dataset.imageSource = "profile";
    imageElement.src = plant.image_url;
    return;
  }

  if (!key) {
    applyUnavailableImage(plant, imageElement, creditElement);
    return;
  }

  if (imageCache.has(key)) {
    const cached = imageCache.get(key);
    if (cached) applyImage(cached, imageElement, creditElement);
    else applyUnavailableImage(plant, imageElement, creditElement);
    return;
  }

  let lookup = pendingLookups.get(key);
  if (!lookup) {
    lookup = runLimitedImageLookup(async () => {
      // Prefer images linked directly to this GBIF taxon.
      if (plant.gbifKey) {
        try {
          const mediaItems = await fetchGlobalPlantMedia(plant.gbifKey, plant.canonical_scientific_name || plant.scientific_name, [plant.name]);
          const media = mediaItems.find(item => item.url);
          if (media) {
            return {
              url: media.url,
              sourceUrl: media.source || plant.gbifUrl || ("https://www.gbif.org/species/" + plant.gbifKey),
              title: media.title,
              creator: media.creator || "GBIF media contributor",
              license: media.license || "See image source",
              matchType: "taxon-linked"
            };
          }
        } catch (error) {
          console.warn("GBIF species image lookup failed:", plant.scientific_name, error);
        }
      }
      const commonsImage = await searchCommonsImage(plant);
      return commonsImage ? { ...commonsImage, matchType: commonsImage.matchType || "name-matched" } : null;
    })
      .then(result => {
        imageCache.set(key, result || null);
        return result;
      })
      .catch(error => {
        imageCache.set(key, null);
        console.warn("Plant image lookup failed:", plant.name, error);
        return null;
      })
      .finally(() => pendingLookups.delete(key));
    pendingLookups.set(key, lookup);
  }

  lookup.then(result => {
    if (!imageElement.isConnected) return;
    if (result) applyImage(result, imageElement, creditElement);
    else applyUnavailableImage(plant, imageElement, creditElement);
  });
}

function applyUnavailableImage(plant, imageElement, creditElement) {
  imageElement.dataset.imageState = "unavailable";
  imageElement.src = CONFIG.fallbackImage;
  imageElement.alt = `No usable image source found for ${plant.name || plant.scientific_name || "this plant"}`;
  creditElement.textContent = "No usable image source was found for this taxon.";
  creditElement.hidden = false;
}

function applyImage(result, imageElement, creditElement) {
  imageElement.dataset.imageState = "source-linked";
  imageElement.dataset.imageMatchType = result.matchType || "name-matched";
  imageElement.dataset.imageSource = result.sourceUrl || "";
  imageElement.src = result.url;
  imageElement.alt = result.title
    ? `${result.title} — ${imageElement.alt || "plant"}`
    : imageElement.alt;
  creditElement.replaceChildren();

  const matchLabel = result.matchType === "taxon-linked"
    ? "GBIF taxon-linked image"
    : result.matchType === "genus-matched"
      ? "Genus-matched image; species not specified"
      : "Scientific-name-matched image; identification not independently verified";
  const creditText = `${matchLabel} · ${result.creator} · ${result.license}`;
  if (/^https?:\/\//i.test(result.sourceUrl || "")) {
    const link = document.createElement("a");
    link.href = result.sourceUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = creditText;
    link.setAttribute("aria-label", `Image source and license: ${result.creator}, ${result.license}`);
    creditElement.append(link);
  } else {
    creditElement.textContent = creditText + " · source link unavailable";
  }
  creditElement.hidden = false;
}
