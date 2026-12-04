export const CONFIG = Object.freeze({
  supabaseUrl: "https://gagcyyanawdzcwjuwrnw.supabase.co",
  supabaseKey: "sb_publishable_yJK1RFoQAm1AbkebchpwyA_Iwyl4XgR",
  plantsEndpoint: "https://gagcyyanawdzcwjuwrnw.supabase.co/rest/v1/plants",
  commonsEndpoint: "https://commons.wikimedia.org/w/api.php",
  fallbackImage: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=900",
  requestTimeoutMs: 12000
});

export const SELECTED_PLANT_FIELDS = [
  "id", "name", "scientific_name", "family", "category", "country",
  "habitat", "description", "medicinal_uses", "lifespan",
  "image_url", "translations"
].join(",");
