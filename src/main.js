import { fetchPublishedPlants, searchGlobalPlantSpecies } from "./api.js";
import { CONFIG } from "./config.js";
import { signInAsAdmin, getAdminSession, clearAdminSession } from "./auth.js";
import { renderPlantGrid, setConnectionStatus, openPlantDialog, closePlantDialog, refreshOpenPlantDialog } from "./ui.js";
/* Remove legacy credentials accidentally placed in the query string. */
if (new URL(location.href).searchParams.has("password") || new URL(location.href).searchParams.has("email")) {
  const cleanUrl = new URL(location.href);
  cleanUrl.searchParams.delete("email");
  cleanUrl.searchParams.delete("password");
  history.replaceState(null, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
}


const $ = (selector, root = document) => root.querySelector(selector);
const state = {
  plants: [],
  category: "",
  searchTerm: "",
  globalQuery: "",
  globalOffset: 0,
  globalTotal: 0,
  globalResults: [],
  globalLoading: false,
  globalRequestId: 0,
  globalError: ""
};

function getVisiblePlants() {
  const term = state.searchTerm.trim().toLocaleLowerCase();
  return state.plants.filter(plant => {
    const categoryMatch = !state.category || plant.category === state.category;
    const searchable = [
      plant.name, plant.scientific_name, plant.category, plant.country,
      plant.family, plant.habitat, plant.description, plant.medicinal_uses
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return categoryMatch && searchable.includes(term);
  });
}

function render() {
  renderPlantGrid(getVisiblePlants(), (plant, image) => openPlantDialog(plant, image));
}

function setCategory(category, sourceButton) {
  state.category = category;
  document.querySelectorAll(".category").forEach(button => {
    const selected = button === sourceButton;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  render();
}

function renderGlobalResults() {
  const grid = $("#globalPlantGrid");
  const fragment = document.createDocumentFragment();
  state.globalResults.forEach(plant => {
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

    const credit = document.createElement("small");
    credit.className = "image-credit";
    credit.hidden = true;

    const content = document.createElement("div");
    content.className = "plant-info";
    const tag = document.createElement("span");
    tag.className = "plant-tag";
    tag.textContent = plant.category || "Global species";
    const title = document.createElement("h3");
    title.textContent = plant.name || "Unnamed species";
    if (plant.tamil_name) {
      const tamil = document.createElement("p");
      tamil.className = "plant-extra";
      tamil.lang = "ta";
      tamil.textContent = plant.tamil_name;
      content.append(tamil);
    }
    const description = document.createElement("p");
    description.textContent = plant.description || "Taxonomic record from GBIF.";
    const scientific = document.createElement("p");
    scientific.className = "scientific";
    scientific.textContent = plant.scientific_name || "";
    const meta = document.createElement("p");
    meta.className = "plant-extra";
    meta.textContent = [plant.family, plant.genus].filter(Boolean).join(" · ");
    content.append(tag, title, description, scientific);
    if (meta.textContent) content.append(meta);
    card.append(image, credit, content);
    const activate = () => openPlantDialog(plant, image);
    card.addEventListener("click", activate);
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        activate();
      }
    });
    fragment.append(card);
    import("./images.js").then(({ resolvePlantImage }) => resolvePlantImage(plant, image, credit));
  });
  grid.replaceChildren(fragment);
  $("#globalStatus").textContent = state.globalLoading
    ? "Searching the global botanical index…"
    : state.globalError
      ? state.globalError
      : state.globalResults.length
      ? `Showing ${state.globalResults.length.toLocaleString()} of ${state.globalTotal.toLocaleString()} matching records · Tamil / English aliases where available · Source: GBIF`
      : "Search a plant name to explore the global species index.";
  $("#loadMoreGlobal").hidden = state.globalLoading || state.globalResults.length === 0 || state.globalOffset >= state.globalTotal;
  $("#globalEmpty").hidden = state.globalLoading || state.globalResults.length > 0 || !state.globalQuery;
}

function renderPlantGridInto(fragment, plants, onSelect) {
  plants.forEach(plant => {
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
    const credit = document.createElement("small");
    credit.className = "image-credit";
    credit.hidden = true;
    const content = document.createElement("div");
    content.className = "plant-info";
    const tag = document.createElement("span");
    tag.className = "plant-tag";
    tag.textContent = plant.category;
    const title = document.createElement("h3");
    title.textContent = plant.name;
    const description = document.createElement("p");
    description.textContent = plant.description;
    const scientific = document.createElement("p");
    scientific.className = "scientific";
    scientific.textContent = plant.scientific_name;
    const meta = document.createElement("p");
    meta.className = "plant-extra";
    meta.textContent = [plant.family, plant.genus].filter(Boolean).join(" · ");
    content.append(tag, title, description, scientific);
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
    fragment.append(card);
    import("./images.js").then(({ resolvePlantImage }) => resolvePlantImage(plant, image, credit));
  });
}

async function loadGlobalSpecies({ append = false, term = "" } = {}) {
  term = (term || $("#searchInput").value).trim();
  if (!term || (append && state.globalLoading)) return;
  const requestId = append ? state.globalRequestId : ++state.globalRequestId;
  state.globalQuery = term;
  state.globalError = "";
  state.globalLoading = true;
  if (!append) {
    state.globalOffset = 0;
    state.globalResults = [];
    state.globalTotal = 0;
  }
  renderGlobalResults();
  $("#loadMoreGlobal").disabled = true;
  try {
    const page = await searchGlobalPlantSpecies(term, state.globalOffset, 24);
    if (requestId !== state.globalRequestId) return;
    state.globalResults = [...new Map(
      (append ? [...state.globalResults, ...page.results] : page.results)
        .map(plant => [plant.id || plant.gbifKey || plant.scientific_name, plant])
    ).values()];
    state.globalOffset = page.offset + page.limit;
    state.globalTotal = page.count;
    state.globalError = "";
  } catch (error) {
    if (requestId !== state.globalRequestId) return;
    console.error("Global plant search failed:", error);
    state.globalError = error.message || "Unable to search global species right now.";
  } finally {
    if (requestId === state.globalRequestId) {
      state.globalLoading = false;
      $("#loadMoreGlobal").disabled = false;
      renderGlobalResults();
    }
  }
}

async function initialise() {
  setConnectionStatus("Connecting securely to the botanical database…");
  try {
    state.plants = await fetchPublishedPlants();
    setConnectionStatus(
      state.plants.length
        ? `Database connected · ${state.plants.length} published plants loaded`
        : "Database connected · No published plants found yet",
      state.plants.length ? "success" : "warning"
    );
    render();
  } catch (error) {
    console.error("WORLD PLANTS initialisation failed:", error);
    setConnectionStatus("Unable to load the plant collection. Please refresh or try again shortly.", "error");
    renderPlantGrid([], () => {});
  }
}

$("#searchInput").addEventListener("input", event => {
  state.searchTerm = event.currentTarget.value;
  state.category = "";
  state.globalRequestId += 1;
  state.globalLoading = false;
  state.globalQuery = "";
  state.globalResults = [];
  state.globalOffset = 0;
  state.globalTotal = 0;
  document.querySelectorAll(".category").forEach(button => {
    button.classList.remove("active");
    button.setAttribute("aria-pressed", "false");
  });
  render();
  renderGlobalResults();
});

$("#searchForm").addEventListener("submit", event => {
  event.preventDefault();
  const term = $("#searchInput").value.trim();
  state.searchTerm = term;
  state.category = "";
  document.querySelectorAll(".category").forEach(button => {
    button.classList.remove("active");
    button.setAttribute("aria-pressed", "false");
  });
  render();

  if (term) {
    $("#global-explorer").scrollIntoView({ behavior: "smooth", block: "start" });
    loadGlobalSpecies({ term });
  } else {
    state.globalRequestId += 1;
    state.globalQuery = "";
    state.globalResults = [];
    state.globalOffset = 0;
    state.globalTotal = 0;
    renderGlobalResults();
    $("#explore").scrollIntoView({ behavior: "smooth", block: "start" });
  }
});

document.querySelectorAll(".category").forEach(button => {
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", () => {
    setCategory(button.dataset.category, button);
    $("#explore").scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

$("#showAll").addEventListener("click", () => {
  state.category = "";
  state.searchTerm = "";
  state.globalRequestId += 1;
  state.globalQuery = "";
  state.globalResults = [];
  state.globalOffset = 0;
  state.globalTotal = 0;
  $("#searchInput").value = "";
  document.querySelectorAll(".category").forEach(button => {
    button.classList.remove("active");
    button.setAttribute("aria-pressed", "false");
  });
  render();
  renderGlobalResults();
});

$("#detailClose").addEventListener("click", closePlantDialog);
$("[data-close-modal]").addEventListener("click", closePlantDialog);
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closePlantDialog();
});

$("#language").addEventListener("change", event => {
  document.documentElement.lang = event.currentTarget.value;
  refreshOpenPlantDialog();
});
$("#loadMoreGlobal").addEventListener("click", () => loadGlobalSpecies({ append: true }));

initialise();

