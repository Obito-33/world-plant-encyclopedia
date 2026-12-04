import { CONFIG } from "./config.js";
import { searchCommonsImage } from "./api.js";

const imageCache = new Map();
let requestQueue = Promise.resolve();

export function resolvePlantImage(plant, imageElement, creditElement) {
  if (plant.image_url) {
    imageElement.src = plant.image_url;
    return;
  }

  const key = plant.id || plant.scientific_name || plant.name;
  const cached = imageCache.get(key);
  if (cached) {
    applyImage(cached, imageElement, creditElement);
    return;
  }
  if (cached === null) {
    imageElement.src = CONFIG.fallbackImage;
    return;
  }

  requestQueue = requestQueue.then(async () => {
    if (!imageElement.isConnected) return;
    try {
      const result = await searchCommonsImage(plant);
      imageCache.set(key, result);
      if (!imageElement.isConnected) return;
      if (result) applyImage(result, imageElement, creditElement);
      else imageElement.src = CONFIG.fallbackImage;
    } catch (error) {
      imageCache.set(key, null);
      imageElement.src = CONFIG.fallbackImage;
      console.warn("Plant image lookup failed:", plant.name, error);
    }
  });
}

function applyImage(result, imageElement, creditElement) {
  imageElement.src = result.url;
  creditElement.replaceChildren();

  const link = document.createElement("a");
  link.href = result.sourceUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = `Image: ${result.creator} · ${result.license}`;
  creditElement.append(link);
  creditElement.hidden = false;
}
