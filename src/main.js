import { fetchPublishedPlants } from "./api.js";
import { renderPlantGrid, setConnectionStatus, openPlantDialog, closePlantDialog } from "./ui.js";

const $ = (selector, root = document) => root.querySelector(selector);
const state = {
  plants: [],
  category: "",
  searchTerm: ""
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

initialise();
