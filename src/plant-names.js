const PLANT_NAMES = [
  { scientific: "Punica granatum", en: "Pomegranate", ta: "மாதுளை", aliases: ["pomegranate", "மாதுளை"] },
  { scientific: "Vitis vinifera", en: "Grapes", ta: "திராட்சை", aliases: ["grape", "grapes", "திராட்சை"] },
  { scientific: "Cicer arietinum", en: "Chickpea", ta: "கொண்டைக்கடலை", aliases: ["chickpea", "chickpeas", "bengal gram", "garbanzo", "கொண்டைக்கடலை"] },
  { scientific: "Cajanus cajan", en: "Pigeon pea", ta: "துவரை", aliases: ["pigeon pea", "red gram", "துவரை"] },
  { scientific: "Vigna mungo", en: "Black gram", ta: "உளுந்து", aliases: ["black gram", "urad", "உளுந்து"] },
  { scientific: "Vigna radiata", en: "Mung bean", ta: "பாசிப்பயறு", aliases: ["mung bean", "green gram", "பாசிப்பயறு"] },
  { scientific: "Vigna unguiculata", en: "Cowpea", ta: "தட்டைப்பயறு", aliases: ["cowpea", "black eyed pea", "தட்டைப்பயறு"] },
  { scientific: "Oryza sativa", en: "Rice", ta: "நெல்", aliases: ["rice", "paddy", "நெல்", "அரிசி"] },
  { scientific: "Triticum aestivum", en: "Bread wheat", ta: "கோதுமை", aliases: ["wheat", "கோதுமை"] },
  { scientific: "Zea mays", en: "Maize", ta: "மக்காச்சோளம்", aliases: ["maize", "corn", "மக்காச்சோளம்"] },
  { scientific: "Sorghum bicolor", en: "Sorghum", ta: "சோளம்", aliases: ["sorghum", "சோளம்"] },
  { scientific: "Pennisetum glaucum", en: "Pearl millet", ta: "கம்பு", aliases: ["pearl millet", "millet", "கம்பு"] },
  { scientific: "Eleusine coracana", en: "Finger millet", ta: "கேழ்வரகு", aliases: ["finger millet", "ragi", "கேழ்வரகு", "ராகி"] },
  { scientific: "Setaria italica", en: "Foxtail millet", ta: "தினை", aliases: ["foxtail millet", "தினை"] },
  { scientific: "Mangifera indica", en: "Mango", ta: "மாம்பழம்", aliases: ["mango", "மாம்பழம்", "மாங்காய்"] },
  { scientific: "Musa × paradisiaca", en: "Cultivated banana / plantain hybrid", ta: "பயிரிடப்பட்ட வாழை", aliases: ["banana", "bananas", "plantain", "plantains", "வாழைப்பழம்", "வாழை"], relatedScientific: ["Musa acuminata", "Musa balbisiana"] },
  { scientific: "Musa acuminata", en: "Wild banana ancestor", ta: "காட்டு வாழை", aliases: ["wild banana", "musa acuminata", "காட்டு வாழை"] },
  { scientific: "Musa balbisiana", en: "Wild plantain ancestor", ta: "", aliases: ["musa balbisiana"] },
  { scientific: "Malus domestica", en: "Apple", ta: "ஆப்பிள்", aliases: ["apple", "ஆப்பிள்"] },
  { scientific: "Psidium guajava", en: "Guava", ta: "கொய்யா", aliases: ["guava", "கொய்யா"] },
  { scientific: "Carica papaya", en: "Papaya", ta: "பப்பாளி", aliases: ["papaya", "pawpaw", "பப்பாளி"] },
  { scientific: "Citrus sinensis", en: "Sweet orange", ta: "ஆரஞ்சு", aliases: ["orange", "sweet orange", "ஆரஞ்சு"] },
  { scientific: "Citrullus lanatus", en: "Watermelon", ta: "தர்பூசணி", aliases: ["watermelon", "தர்பூசணி"] },
  { scientific: "Solanum lycopersicum", en: "Tomato", ta: "தக்காளி", aliases: ["tomato", "தக்காளி"] },
  { scientific: "Solanum melongena", en: "Eggplant", ta: "கத்தரிக்காய்", aliases: ["eggplant", "brinjal", "கத்தரிக்காய்"] },
  { scientific: "Abelmoschus esculentus", en: "Okra", ta: "வெண்டைக்காய்", aliases: ["okra", "lady's finger", "வெண்டைக்காய்"] },
  { scientific: "Allium cepa", en: "Onion", ta: "வெங்காயம்", aliases: ["onion", "வெங்காயம்"] },
  { scientific: "Arachis hypogaea", en: "Groundnut", ta: "நிலக்கடலை", aliases: ["groundnut", "peanut", "நிலக்கடலை"] },
  { scientific: "Saccharum officinarum", en: "Sugarcane", ta: "கரும்பு", aliases: ["sugarcane", "கரும்பு"] },
  { scientific: "Gossypium hirsutum", en: "Upland cotton", ta: "பருத்தி", aliases: ["cotton", "பருத்தி"] },
  { scientific: "Sesamum indicum", en: "Sesame", ta: "எள்", aliases: ["sesame", "til", "எள்"] },
  { scientific: "Cocos nucifera", en: "Coconut", ta: "தென்னை", aliases: ["coconut", "தேங்காய்", "தென்னை"] },
  { scientific: "Azadirachta indica", en: "Neem", ta: "வேம்பு", aliases: ["neem", "வேம்பு"] },
  { scientific: "Ocimum tenuiflorum", en: "Holy basil", ta: "துளசி", aliases: ["tulsi", "holy basil", "துளசி"] },
  { scientific: "Aloe vera", en: "Aloe vera", ta: "கற்றாழை", aliases: ["aloe", "aloe vera", "கற்றாழை"] },
  { scientific: "Rosa indica", en: "China rose", ta: "ரோஜா", aliases: ["rose", "ரோஜா"] },
  { scientific: "Nelumbo nucifera", en: "Sacred lotus", ta: "தாமரை", aliases: ["lotus", "தாமரை"] }
];

const normalize = value => String(value || "")
  .normalize("NFC")
  .replace(/\p{Cf}/gu, "")
  .replace(/[×✕]/gu, "x")
  .replace(/\s+/gu, " ")
  .trim()
  .toLocaleLowerCase();

export function resolvePlantSearch(term) {
  const value = normalize(term);
  const match = PLANT_NAMES.find(item =>
    item.aliases.some(alias => normalize(alias) === value) ||
    normalize(item.en) === value ||
    normalize(item.ta) === value ||
    normalize(item.scientific) === value
  );
  return match
    ? { query: match.scientific, en: match.en, ta: match.ta, scientific: match.scientific, relatedScientific: match.relatedScientific || [] }
    : { query: normalize(term), en: "", ta: "", scientific: "" };
}

export function getBilingualPlantNames(scientificName) {
  const value = normalize(scientificName);
  const match = PLANT_NAMES.find(item => normalize(item.scientific) === value);
  return match ? { en: match.en, ta: match.ta } : { en: "", ta: "" };
}
