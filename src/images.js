import { CONFIG } from "./config.js";
import { searchCommonsImage } from "./api.js";

const imageCache = new Map();
const pendingLookups = new Map();

export function resolvePlantImage(plant, imageElement, creditElement) {
  if (plant.image_url) {
    imageElement.src = plant.image_url;
    return;
  }

  const key = String(plant.id || plant.scientific_name || plant.name || "").trim().toLowerCase();
  if (!key) {
    imageElement.src = CONFIG.fallbackImage;
    return;
  }

  if (imageCache.has(key)) {
    const cached = imageCache.get(key);
    if (cached) applyImage(cached, imageElement, creditElement);
    else imageElement.src = CONFIG.fallbackImage;
    return;
  }

  let lookup = pendingLookups.get(key);
  if (!lookup) {
    lookup = searchCommonsImage(plant)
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
    else imageElement.src = CONFIG.fallbackImage;
  });
}

function applyImage(result, imageElement, creditElement) {
  imageElement.src = result.url;
  imageElement.alt = result.title
    ? `${result.title} — ${imageElement.alt || "plant"}`
    : imageElement.alt;
  creditElement.replaceChildren();

  const link = document.createElement("a");
  link.href = result.sourceUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = `Image: ${result.creator} · ${result.license}`;
  link.setAttribute("aria-label", `Image source and license: ${result.creator}, ${result.license}`);
  creditElement.append(link);
  creditElement.hidden = false;
}
