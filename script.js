// WORLD PLANT ENCYCLOPEDIA — Supabase + automatic Wikimedia Commons plant images
const SUPABASE_URL = "https://gagcyyanawdzcwjuwrnw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_yJK1RFoQAm1AbkebchpwyA_Iwyl4XgR";
const PLANTS_API = `${SUPABASE_URL}/rest/v1/plants`;
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=700";

const grid = document.getElementById("plantGrid");
const searchInput = document.getElementById("searchInput");
const emptyMessage = document.getElementById("emptyMessage");
const statusMessage = document.getElementById("connectionStatus");
let plants = [];
let activeCategory = "";
const imageCache = new Map();
let imageSearchQueue = Promise.resolve();

function setStatus(message, state = "") {
  if (!statusMessage) return;
  statusMessage.textContent = message;
  statusMessage.dataset.state = state;
  statusMessage.hidden = !message;
}

async function findCommonsPlantImage(plant) {
  const cacheKey = plant.id || plant.scientific_name || plant.name;
  if (imageCache.has(cacheKey)) return imageCache.get(cacheKey);

  const searchTerm = `${plant.scientific_name || plant.name} plant`;
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: searchTerm,
    gsrnamespace: "6",
    gsrlimit: "8",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "700",
    iiextmetadatafilter: "LicenseShortName|Artist|Credit",
    origin: "*"
  });

  try {
    const response = await fetch(`${COMMONS_API}?${params.toString()}`);
    if (!response.ok) throw new Error(`Commons image search failed: ${response.status}`);
    const data = await response.json();
    const pages = Object.values(data.query?.pages || {});
    const match = pages.find(page => {
      const info = page.imageinfo?.[0];
      return info?.thumburl && info?.descriptionurl;
    });
    if (!match) {
      imageCache.set(cacheKey, null);
      return null;
    }

    const info = match.imageinfo[0];
    const result = {
      url: info.thumburl,
      page: info.descriptionurl,
      license: info.extmetadata?.LicenseShortName?.value || "See source page",
      credit: info.extmetadata?.Artist?.value || info.extmetadata?.Credit?.value || "Wikimedia Commons contributor"
    };
    imageCache.set(cacheKey, result);
    return result;
  } catch (error) {
    console.warn("Automatic image search failed for", plant.name, error);
    imageCache.set(cacheKey, null);
    return null;
  }
}

function addImageCredit(card, result) {
  let credit = card.querySelector(".image-credit");
  if (!credit) {
    credit = document.createElement("p");
    credit.className = "image-credit";
    credit.style.cssText = "font-size:11px;color:#68756b;margin:4px 14px 0;line-height:1.4;";
    card.insertBefore(credit, card.querySelector(".plant-info"));
  }
  const link = document.createElement("a");
  link.href = result.page;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = `Image: ${result.credit} · ${result.license}`;
  link.style.cssText = "color:inherit;text-decoration:underline;";
  credit.replaceChildren(link);
}

function queueAutomaticImage(plant, img, card) {
  if (plant.image_url) return;
  imageSearchQueue = imageSearchQueue.then(async () => {
    const result = await findCommonsPlantImage(plant);
    if (result && img.isConnected) {
      img.src = result.url;
      img.onerror = () => { img.src = FALLBACK_IMAGE; };
      addImageCredit(card, result);
    }
  }).catch(error => console.warn("Plant image queue error:", error));
}


function openPlantDetails(plant, card) {
  const modal = document.getElementById("plantModal");
  const lang = document.getElementById("language")?.value || "en";
  const translation = plant.translations?.[lang] || {};
  const image = card.querySelector("img");
  document.getElementById("detailImage").src = image?.src || plant.image_url || FALLBACK_IMAGE;
  document.getElementById("detailImage").alt = plant.name || "Plant";
  document.getElementById("detailCategory").textContent = plant.category || "Plant";
  document.getElementById("detailName").textContent = translation.name || plant.name || "Unnamed plant";
  document.getElementById("detailScientific").textContent = plant.scientific_name || "";
  document.getElementById("detailDescription").textContent = translation.description || plant.description || "Information will be added soon.";
  document.getElementById("detailAbout").textContent = translation.about || plant.description || "Information will be added soon.";
  document.getElementById("detailUses").textContent = translation.medicinal_uses || plant.medicinal_uses || "Not available yet.";
  const facts = [
    ["Family", plant.family], ["Origin / Country", plant.country],
    ["Habitat", plant.habitat], ["Lifespan", plant.lifespan]
  ];
  const factsBox = document.getElementById("detailFacts");
  factsBox.replaceChildren();
  facts.forEach(([label, value]) => {
    if (!value) return;
    const item = document.createElement("div");
    item.className = "detail-fact";
    const name = document.createElement("span");
    name.textContent = label;
    const text = document.createElement("strong");
    text.textContent = value;
    item.append(name, text);
    factsBox.appendChild(item);
  });
  const translatedText = lang === "ta" && translation.name
    ? "தமிழ் மொழிபெயர்ப்பு கிடைக்கிறது."
    : Object.keys(plant.translations || {}).length
      ? "Other language translations are available in the database."
      : "More translations will be added soon.";
  document.getElementById("detailTranslations").textContent = translatedText;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  document.getElementById("detailClose").focus();
}

function closePlantDetails() {
  const modal = document.getElementById("plantModal");
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

document.getElementById("detailClose").addEventListener("click", closePlantDetails);
document.querySelector("[data-close-modal]").addEventListener("click", closePlantDetails);
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closePlantDetails();
});

function displayPlants(list) {
  grid.innerHTML = "";
  emptyMessage.hidden = list.length !== 0;

  list.forEach(plant => {
    const card = document.createElement("article");
    card.className = "plant-card";\n    card.tabIndex = 0;\n    card.setAttribute("role", "button");\n    card.setAttribute("aria-label", `View details for ${plant.name}`);\n    card.addEventListener("click", () => openPlantDetails(plant, card));\n    card.addEventListener("keydown", event => {\n      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openPlantDetails(plant, card); }\n    });
    card.dataset.plantId = plant.id || plant.name;

    const img = document.createElement("img");
    img.src = plant.image_url || FALLBACK_IMAGE;
    img.alt = plant.name || "Plant";
    img.loading = "lazy";
    img.onerror = () => { img.src = FALLBACK_IMAGE; };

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
    extra.textContent = [plant.family, plant.country, plant.habitat].filter(Boolean).join(" • ");

    info.append(tag, heading, description);
    if (scientific.textContent) info.appendChild(scientific);
    if (extra.textContent) info.appendChild(extra);
    card.append(img, info);
    grid.appendChild(card);

    if (!plant.image_url) {
      const cached = imageCache.get(plant.id || plant.scientific_name || plant.name);
      if (cached) {
        img.src = cached.url;
        addImageCredit(card, cached);
      } else {
        queueAutomaticImage(plant, img, card);
      }
    }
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
      ? `Successfully connected • ${plants.length} plants loaded from Supabase • Finding images automatically...`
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
