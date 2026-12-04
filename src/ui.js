import { CONFIG } from "./config.js";
import { resolvePlantImage } from "./images.js";

const $ = (selector, root = document) => root.querySelector(selector);

export function createPlantCard(plant, onSelect) {
  const card = document.createElement("article");
  card.className = "plant-card";
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", `View details for ${plant.name}`);

  const image = document.createElement("img");
  image.className = "plant-card__image";
  image.src = plant.image_url || CONFIG.fallbackImage;
  image.alt = `${plant.name} plant`;
  image.loading = "lazy";
  image.decoding = "async";
  image.addEventListener("error", () => { image.src = CONFIG.fallbackImage; }, { once: true });

  const credit = document.createElement("small");
  credit.className = "image-credit";
  credit.hidden = true;

  const content = document.createElement("div");
  content.className = "plant-info";

  const tag = document.createElement("span");
  tag.className = "plant-tag";
  tag.textContent = plant.category || "Plant";

  const title = document.createElement("h3");
  title.textContent = plant.name || "Unnamed plant";

  const description = document.createElement("p");
  description.textContent = plant.description || "Plant information will be added soon.";

  const scientific = document.createElement("p");
  scientific.className = "scientific";
  scientific.textContent = plant.scientific_name || "";

  const meta = document.createElement("p");
  meta.className = "plant-extra";
  meta.textContent = [plant.family, plant.country, plant.habitat].filter(Boolean).join(" · ");

  content.append(tag, title, description);
  if (scientific.textContent) content.append(scientific);
  if (meta.textContent) content.append(meta);
  card.append(image, credit, content);

  const activate = () => onSelect(plant, image);
  card.addEventListener("click", activate);
  card.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate();
    }
  });

  resolvePlantImage(plant, image, credit);
  return card;
}

export function renderPlantGrid(plants, onSelect) {
  const grid = $("#plantGrid");
  const fragment = document.createDocumentFragment();
  plants.forEach(plant => fragment.append(createPlantCard(plant, onSelect)));
  grid.replaceChildren(fragment);
  grid.setAttribute("aria-busy", "false");
  $("#emptyMessage").hidden = plants.length > 0;
}

export function setConnectionStatus(message, state = "info") {
  const status = $("#connectionStatus");
  status.textContent = message;
  status.dataset.state = state;
  status.hidden = !message;
}

export function openPlantDialog(plant, imageElement) {
  const modal = $("#plantModal");
  const translation = plant.translations?.[$("#language").value] || {};
  $("#detailImage").src = imageElement?.src || plant.image_url || CONFIG.fallbackImage;
  $("#detailImage").alt = plant.name || "Plant";
  $("#detailCategory").textContent = plant.category || "Plant";
  $("#detailName").textContent = translation.name || plant.name || "Unnamed plant";
  $("#detailScientific").textContent = plant.scientific_name || "";
  $("#detailDescription").textContent = translation.description || plant.description || "Information will be added soon.";
  $("#detailAbout").textContent = translation.about || plant.description || "Information will be added soon.";
  $("#detailUses").textContent = translation.medicinal_uses || plant.medicinal_uses || "Not available yet.";

  const facts = [
    ["Family", plant.family], ["Origin / Country", plant.country],
    ["Habitat", plant.habitat], ["Lifespan", plant.lifespan],
    ["Kingdom", plant.kingdom], ["Genus", plant.genus]
  ];
  const factsContainer = $("#detailFacts");
  const fragment = document.createDocumentFragment();
  facts.filter(([, value]) => value).forEach(([label, value]) => {
    const item = document.createElement("div");
    item.className = "detail-fact";
    const caption = document.createElement("span");
    caption.textContent = label;
    const detail = document.createElement("strong");
    detail.textContent = value;
    item.append(caption, detail);
    fragment.append(item);
  });
  factsContainer.replaceChildren(fragment);

  const languages = Object.keys(plant.translations || {});
  $("#detailTranslations").textContent = languages.length
    ? `Translation data available: ${languages.join(", ")}`
    : "More translations will be added soon.";

  const source = $("#detailSource");
  source.replaceChildren();
  if (plant.gbifUrl) {
    const sourceLink = document.createElement("a");
    sourceLink.href = plant.gbifUrl;
    sourceLink.target = "_blank";
    sourceLink.rel = "noopener noreferrer";
    sourceLink.textContent = "View taxonomic record on GBIF ↗";
    source.append(sourceLink);
    source.hidden = false;
  } else {
    source.hidden = true;
  }

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  $("#detailClose").focus();
}

export function closePlantDialog() {
  const modal = $("#plantModal");
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}
