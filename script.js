
const plants = [
  {
    name: "Neem",
    scientific: "Azadirachta indica",
    category: "Trees",
    description: "A tropical tree widely known for its traditional uses.",
    image: "https://images.unsplash.com/photo-1518531933037-91b2f5f229cc?w=700"
  },
  {
    name: "Rose",
    scientific: "Rosa",
    category: "Flowers",
    description: "A flowering plant famous for its beautiful blooms.",
    image: "https://images.unsplash.com/photo-1494972308805-463bc619d34e?w=700"
  },
  {
    name: "Aloe Vera",
    scientific: "Aloe barbadensis miller",
    category: "Medicinal",
    description: "A succulent plant used in skincare and traditional remedies.",
    image: "https://images.unsplash.com/photo-1501004318641-b39e6451bec6?w=700"
  },
  {
    name: "Tulsi",
    scientific: "Ocimum tenuiflorum",
    category: "Herbs",
    description: "An aromatic herb used in traditional Indian practices.",
    image: "https://images.unsplash.com/photo-1504545102780-26774c1bb073?w=700"
  },
  {
    name: "Cactus",
    scientific: "Cactaceae",
    category: "Cactus",
    description: "A desert-adapted plant that stores water in its tissues.",
    image: "https://images.unsplash.com/photo-1459411552884-841db9b3cc2a?w=700"
  },
  {
    name: "Lotus",
    scientific: "Nelumbo nucifera",
    category: "Aquatic",
    description: "An aquatic flowering plant with distinctive floating leaves.",
    image: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=700"
  }
];

const grid = document.getElementById("plantGrid");
const searchInput = document.getElementById("searchInput");
const emptyMessage = document.getElementById("emptyMessage");

function displayPlants(list) {
  grid.innerHTML = "";

  emptyMessage.hidden = list.length !== 0;

  list.forEach(plant => {
    const card = document.createElement("article");
    card.className = "plant-card";

    const img = document.createElement("img");
    img.src = plant.image;
    img.alt = plant.name;
    img.loading = "lazy";

    const info = document.createElement("div");
    info.className = "plant-info";

    const tag = document.createElement("span");
    tag.className = "plant-tag";
    tag.textContent = plant.category;

    const heading = document.createElement("h3");
    heading.textContent = plant.name;

    const description = document.createElement("p");
    description.textContent = plant.description;

    const scientific = document.createElement("p");
    scientific.className = "scientific";
    scientific.textContent = plant.scientific;

    info.append(tag, heading, description, scientific);
    card.append(img, info);
    grid.appendChild(card);
  });
}

function searchPlants() {
  const term = searchInput.value.trim().toLowerCase();

  const filtered = plants.filter(plant =>
    plant.name.toLowerCase().includes(term) ||
    plant.scientific.toLowerCase().includes(term) ||
    plant.category.toLowerCase().includes(term)
  );

  displayPlants(filtered);
}

document.getElementById("searchBtn")
  .addEventListener("click", searchPlants);

searchInput.addEventListener("input", searchPlants);

document.querySelectorAll(".category").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".category")
      .forEach(item => item.classList.remove("active"));

    button.classList.add("active");

    const category = button.dataset.category;

    displayPlants(plants.filter(plant =>
      plant.category === category
    ));

    document.getElementById("explore")
      .scrollIntoView({ behavior: "smooth" });
  });
});

document.getElementById("showAll")
  .addEventListener("click", () => {
    searchInput.value = "";
    document.querySelectorAll(".category")
      .forEach(item => item.classList.remove("active"));
    displayPlants(plants);
  });

displayPlants(plants);
