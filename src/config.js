export const CONFIG = Object.freeze({
  supabaseUrl: "https://gagcyyanawdzcwjuwrnw.supabase.co",
  supabaseKey: "sb_publishable_yJK1RFoQAm1AbkebchpwyA_Iwyl4XgR",
  plantsEndpoint: "https://gagcyyanawdzcwjuwrnw.supabase.co/rest/v1/plants",
  commonsEndpoint: "https://commons.wikimedia.org/w/api.php",
  fallbackImage: "data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 900 600%27%3E%3Crect width=%27900%27 height=%27600%27 fill=%27%23edf3e9%27/%3E%3Cpath d=%27M450 440V170m0 110c-135 0-190-82-190-150 98 0 190 46 190 150Zm0 70c135 0 190-82 190-150-98 0-190 46-190 150Z%27 fill=%27%23b9cdae%27 stroke=%27%23557b54%27 stroke-width=%2718%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E",
  requestTimeoutMs: 12000
});

export const SELECTED_PLANT_FIELDS = [
  "id", "name", "scientific_name", "family", "category", "country",
  "habitat", "description", "medicinal_uses", "lifespan",
  "image_url", "translations"
].join(",");
