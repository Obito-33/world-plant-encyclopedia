// WORLD PLANT ENCYCLOPEDIA — Supabase connection
const SUPABASE_URL = "https://gagcyyanawdzcwjuwrnw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_yJK1RFoQAm1AbkebchpwyA_Iwyl4XgR";
const PLANTS_API = `${SUPABASE_URL}/rest/v1/plants`;

const grid = document.getElementById("plantGrid");
const searchInput = document.getElementById("searchInput");
const emptyMessage = document.getElementById("emptyMessage");
const statusMessage = document.getElementById("connectionStatus");
let plants = [];
let activeCategory = "";

function setStatus(message, state = "") {
  if (!statusMessage) return;
  statusMessage.textContent = message;
  statusMessage.dataset.state = state;
  statusMessage.hidden = !message;
}

function displayPlants(list) {
  grid.innerHTML = "";
  emptyMessage.hidden = list.length !== 0;

  list.forEach(plant => {
    const card = document.createElement("article");
    card.className = "plant-card";

    const img = document.createElement("img");
    img.src = plant.image_url || "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=700";
    img.alt = plant.name || "Plant";
    img.loading = "lazy";
    img.onerror = () => {
      img.src = "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=700";
    };

    const info = document.createElement("div");
    info.className = "plant-info";

    const tag = document.createElement("span");
    tag.className = "plant-tag";
    tag.textContent = plant.category || "Plant";

    const heading = document.createElement("h3");
    heading.textContent = plant.name || "Unnamed plant";

    const description = document.createElement("p");
    description.textContent = plant.description || "Plant information will be added soon.";

    const scientific = document.createElement("p");
    scientific.className = "scientific";
    scientific.textContent = plant.scientific_name || "";

    const extra = document.createElement("p");
    extra.className = "plant-extra";
    const details = [plant.family, plant.country, plant.habitat].filter(Boolean);
    extra.textContent = details.join(" • ");

    info.append(tag, heading, description);
    if (scientific.textContent) info.appendChild(scientific);
    if (extra.textContent) info.appendChild(extra);
    card.append(img, info);
    grid.appendChild(card);
  });
}

function filterPlants() {
  const term = searchInput.value.trim().toLowerCase();
  const filtered = plants.filter(plant => {
    const matchesCategory = !activeCategory || plant.category === activeCategory;
    const searchable = [
      plant.name, plant.scientific_name, plant.category, plant.country,
      plant.family, plant.habitat, plant.description, plant.medicinal_uses
    ].filter(Boolean).join(" ").toLowerCase();
    return matchesCategory && searchable.includes(term);
  });
  displayPlants(filtered);
}

async function loadPlants() {
  setStatus("Connecting to the plant database...");
  try {
    const response = await fetch(
      `${PLANTS_API}?select=id,name,scientific_name,family,category,country,habitat,description,medicinal_uses,lifespan,image_url,translations&is_published=eq.true&order=name.asc`,
      {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`
        }
      }
    );

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Database request failed (${response.status}). ${detail}`);
    }

    plants = await response.json();
    setStatus(plants.length
      ? `Successfully connected • ${plants.length} plants loaded from Supabase`
      : "Connected to Supabase, but no published plants were found.", plants.length ? "success" : "empty");
    filterPlants();
  } catch (error) {
    console.error("Supabase connection error:", error);
    plants = [];
    displayPlants([]);
    setStatus("Could not load plants. Check the Supabase Data API and the public SELECT policy, then refresh. Details: " + error.message, "error");
  }
}

document.getElementById("searchBtn").addEventListener("click", filterPlants);
searchInput.addEventListener("input", filterPlants);

document.querySelectorAll(".category").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".category").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    activeCategory = button.dataset.category;
    filterPlants();
    document.getElementById("explore").scrollIntoView({ behavior: "smooth" });
  });
});

document.getElementById("showAll").addEventListener("click", () => {
  searchInput.value = "";
  activeCategory = "";
  document.querySelectorAll(".category").forEach(item => item.classList.remove("active"));
  filterPlants();
});

loadPlants();
