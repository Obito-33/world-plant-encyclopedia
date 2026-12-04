import { fetchPublishedPlants, searchGlobalPlantSpecies } from "./api.js";
import { signInAsAdmin, getAdminSession, clearAdminSession } from "./auth.js";
import { renderPlantGrid, setConnectionStatus, openPlantDialog, closePlantDialog } from "./ui.js";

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
    image.src = plant.image_url || "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=900";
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
      ? `Showing ${state.globalResults.length.toLocaleString()} of ${state.globalTotal.toLocaleString()} matching records · Source: GBIF`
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
    image.src = plant.image_url || "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=900";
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

async function loadGlobalSpecies({ append = false } = {}) {
  const term = $("#globalSearchInput").value.trim();
  if (!term || state.globalLoading) return;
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
    state.globalResults = append ? [...state.globalResults, ...page.results] : page.results;
    state.globalOffset = page.offset + page.limit;
    state.globalTotal = page.count;
    state.globalError = "";
  } catch (error) {
    console.error("Global plant search failed:", error);
    state.globalError = error.message || "Unable to search global species right now.";
  } finally {
    state.globalLoading = false;
    $("#loadMoreGlobal").disabled = false;
    renderGlobalResults();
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
  render();
});

$("#searchForm").addEventListener("submit", event => {
  event.preventDefault();
  state.searchTerm = $("#searchInput").value;
  render();
  $("#explore").scrollIntoView({ behavior: "smooth", block: "start" });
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
  $("#searchInput").value = "";
  document.querySelectorAll(".category").forEach(button => {
    button.classList.remove("active");
    button.setAttribute("aria-pressed", "false");
  });
  render();
});

$("#detailClose").addEventListener("click", closePlantDialog);
$("[data-close-modal]").addEventListener("click", closePlantDialog);
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closePlantDialog();
});

$("#globalSearchForm").addEventListener("submit", event => {
  event.preventDefault();
  loadGlobalSpecies();
});
$("#loadMoreGlobal").addEventListener("click", () => loadGlobalSpecies({ append: true }));

initialise();


const adminForm = $("#adminLoginForm");
adminForm.addEventListener("submit", async event => {
  event.preventDefault();
  const button = $("#adminLoginButton");
  const status = $("#adminStatus");
  button.disabled = true;
  button.textContent = "Verifying access…";
  status.dataset.state = "info";
  status.textContent = "Checking your Supabase account and administrator permission…";
  try {
    const session = await signInAsAdmin($("#adminEmail").value.trim(), $("#adminPassword").value);
    status.dataset.state = "success";
    status.textContent = `Administrator verified: ${session.email}. Admin tools will be added in the next step.`;
    adminForm.reset();
  } catch (error) {
    status.dataset.state = "error";
    status.textContent = error.message || "Unable to sign in.";
  } finally {
    button.disabled = false;
    button.textContent = "Sign in securely";
  }
});

const existingAdminSession = getAdminSession();
if (existingAdminSession?.access_token && existingAdminSession.expires_at > Date.now()) {
  $("#adminStatus").dataset.state = "success";
  $("#adminStatus").textContent = `Administrator session available: ${existingAdminSession.email}`;
} else if (existingAdminSession) {
  clearAdminSession();
}
