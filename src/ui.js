import { CONFIG } from "./config.js";
import { resolvePlantImage } from "./images.js";
import { fetchGlobalPlantDetails, fetchPlantKnowledge, fetchPublishedPlantKnowledgeByScientificName, searchCommonsImage } from "./api.js";

const $ = (selector, root = document) => root.querySelector(selector);
let detailRequestId = 0;
let activeDialogSelection = null;
let dialogTrigger = null;

const plantModal = $("#plantModal");
plantModal?.addEventListener("keydown", event => {
  if (event.key !== "Tab") return;
  const focusable = [...plantModal.querySelectorAll(
    'a[href], button:not([disabled]):not(.plant-modal__backdrop), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )].filter(element => !element.closest("[hidden]"));
  if (!focusable.length) {
    event.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!plantModal.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  } else if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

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
  description.textContent = plant.description || "Open this profile to view the information and sources currently available.";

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
  if (!modal.classList.contains("open")) {
    dialogTrigger = document.activeElement?.closest?.(".plant-card") || imageElement?.closest(".plant-card") || null;
  }
  activeDialogSelection = { plant, imageElement };
  const requestId = ++detailRequestId;
  const translation = plant.translations?.[$("#language").value] || {};
  const detailImage = $("#detailImage");
  detailImage.dataset.commonsRetried = "false";
  detailImage.onerror = async () => {
    if (detailImage.dataset.commonsRetried === "true") {
      detailImage.src = CONFIG.fallbackImage;
      detailImage.alt = `No usable image source found for ${plant.name || "this plant"}`;
      imageCredit.textContent = "No usable image source was found for this taxon.";
      return;
    }
    detailImage.dataset.commonsRetried = "true";
    try {
      const fallback = await searchCommonsImage(plant);
      if (requestId !== detailRequestId || !modal.classList.contains("open")) return;
      if (!fallback) throw new Error("No Commons image found");
      detailImage.src = fallback.url;
      detailImage.alt = `${fallback.title || plant.name || "Plant"} — ${fallback.matchType === "genus-matched" ? "genus-matched image; species not specified" : "scientific-name-matched image; identification not independently verified"}`;
      const link = document.createElement("a");
      link.href = fallback.sourceUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = `${fallback.matchType === "genus-matched" ? "Genus-matched image; species not specified" : "Scientific-name-matched image; identification not independently verified"} · ${fallback.creator} · ${fallback.license}`;
      imageCredit.replaceChildren(link);
      imageCredit.hidden = false;
    } catch (error) {
      if (requestId !== detailRequestId) return;
      detailImage.src = CONFIG.fallbackImage;
      detailImage.alt = `No usable image source found for ${plant.name || "this plant"}`;
      imageCredit.textContent = "No usable image source was found for this taxon.";
    }
  };
  detailImage.src = imageElement?.src || plant.image_url || CONFIG.fallbackImage;
  const imageState = imageElement?.dataset.imageState || (plant.image_url ? "provided" : "pending");
  const imageCredit = $("#detailImageCredit");
  imageCredit.replaceChildren();
  if (imageState === "unavailable") {
    detailImage.alt = `No usable image source found for ${plant.name || "this plant"}`;
    imageCredit.textContent = "No usable image source was found for this taxon.";
  } else if (imageState === "pending") {
    detailImage.alt = `Image lookup in progress for ${plant.name || "plant"}`;
    imageCredit.textContent = "Checking for a taxon-linked or name-matched image…";
  } else if (imageState === "source-linked") {
    detailImage.alt = imageElement?.dataset.imageMatchType === "taxon-linked"
      ? `${plant.name || "Plant"} — GBIF taxon-linked image`
      : `${plant.name || "Plant"} — ${imageElement?.dataset.imageMatchType === "genus-matched" ? "genus-matched image; species not specified" : "scientific-name-matched image; identification not independently verified"}`;
    const source = imageElement?.closest(".plant-card")?.querySelector(".image-credit a");
    if (source) {
      const link = document.createElement("a");
      link.href = source.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = source.textContent;
      imageCredit.append(link);
    } else {
      imageCredit.textContent = "Image source details are unavailable.";
    }
  } else {
    detailImage.alt = `${plant.name || "Plant"} — image supplied by the curated profile`;
    imageCredit.textContent = "Image supplied by the curated profile; source attribution is not recorded here.";
  }
  imageCredit.hidden = false;
  $("#detailCategory").textContent = plant.category || (language === "ta" ? "தாவரம்" : "Plant");
  const profileHeadings = language === "ta"
    ? { "#detailCommonNamesSection h3": "பொதுப் பெயர்கள்", "#detailAbout": "இந்தத் தாவரத்தைப் பற்றி", "#detailUses": "பாரம்பரிய / மருத்துவப் பயன்பாடுகள்", "#detailTranslations": "மொழிபெயர்ப்புகள்", "#detailSource h3": "ஆதாரங்கள் மற்றும் மேற்கோள்கள்" }
    : { "#detailCommonNamesSection h3": "Common names", "#detailAbout": "About this plant", "#detailUses": "Medicinal uses", "#detailTranslations": "Translations", "#detailSource h3": "Sources & references" };
  for (const [selector, text] of Object.entries(profileHeadings)) {
    const heading = $(selector);
    if (heading?.tagName === "H3") heading.textContent = text;
    else if (heading) heading.closest(".detail-section")?.querySelector("h3")?.replaceChildren(document.createTextNode(text));
  }
  $("#detailName").textContent = (language === "ta" ? [plant.tamil_name || translation.name || plant.name, plant.name] : [translation.name || plant.name, plant.tamil_name]).filter(Boolean).join(" · ") || "Unnamed plant";
  $("#detailScientific").textContent = plant.scientific_name || "";
  $("#detailDescription").textContent = translation.description || plant.description || "Research pending: no species-specific description is available in this curated profile.";
  $("#detailAbout").textContent = translation.about || plant.description || "Research pending: no species-specific description is available in this curated profile.";
  $("#detailCommonNames").textContent = plant.tamil_name ? `தமிழ்: ${plant.tamil_name}` : "Loading common names…";
  $("#detailCommonNamesSection").hidden = !plant.gbifKey;
  $("#detailUses").closest(".detail-section").hidden = Boolean(plant.gbifKey);
  $("#detailTranslations").closest(".detail-section").hidden = Boolean(plant.gbifKey);
  $("#detailUses").textContent = translation.medicinal_uses || plant.medicinal_uses || "Research pending: no source-backed use information is available for this curated profile.";
  $("#detailGlobalKnowledge").replaceChildren();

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
    : "Translation status: no English or Tamil translation is recorded for this curated profile.";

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

  renderKnowledgeLoading();
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  $("#detailClose").focus();

  if (plant.id && !plant.gbifKey) {
    fetchPlantKnowledge(plant.id).then(data => {
      if (requestId !== detailRequestId || !modal.classList.contains("open")) return;
      renderPlantKnowledge(data);
    }).catch(error => {
      if (requestId !== detailRequestId) return;
      renderKnowledgeError(error);
    });
  }

  if (plant.gbifKey) {
    fetchPublishedPlantKnowledgeByScientificName(plant.canonical_scientific_name || plant.scientific_name).then(data => {
      if (requestId !== detailRequestId || !modal.classList.contains("open")) return;
      renderPlantKnowledge(data || {});
    }).catch(error => {
      if (requestId !== detailRequestId) return;
      renderPlantKnowledge({});
      console.warn("Curated plant knowledge match unavailable:", error);
    });
    fetchGlobalPlantDetails(plant.gbifKey).then(details => {
      if (requestId !== detailRequestId || !modal.classList.contains("open")) return;
      const names = details.commonNames;
      const bilingualNames = [
        details.englishNames?.length ? "English: " + details.englishNames.join(", ") : "",
        details.tamilNames?.length ? "தமிழ்: " + details.tamilNames.join(", ") : "",
        names.length ? "Other recorded names: " + names.join(" · ") : ""
      ].filter(Boolean);
      $("#detailCommonNames").textContent = bilingualNames.length
        ? bilingualNames.join(" | ")
        : "No common names are recorded in this GBIF entry.";
      $("#detailDescription").textContent = details.description || "Research pending: GBIF has no descriptive text for this taxon in the records queried.";
      $("#detailAbout").textContent = details.habitats.length
        ? `Recorded habitat / life-form information: ${details.habitats.join(", ")}.`
        : "Taxonomic information supplied by the GBIF Backbone Taxonomy.";
      const facts = [
        ["Kingdom", details.taxonomy.kingdom],
        ["Phylum", details.taxonomy.phylum],
        ["Class", details.taxonomy.class],
        ["Order", details.taxonomy.order],
        ["Family", details.taxonomy.family],
        ["Genus", details.taxonomy.genus],
        ["Species", details.taxonomy.species],
        ["Rank", details.taxonomy.rank],
        ["Taxonomic status", details.taxonomy.status],
        ["Authorship", details.taxonomy.authorship],
        ["Recorded distribution", details.recordedPlaces.join(", ")],
        ["Habitat / life form", details.habitats.join(", ")]
      ];
      const factsFragment = document.createDocumentFragment();
      facts.filter(([, value]) => value).forEach(([label, value]) => {
        const item = document.createElement("div");
        item.className = "detail-fact";
        const caption = document.createElement("span");
        caption.textContent = label;
        const detail = document.createElement("strong");
        detail.textContent = value;
        item.append(caption, detail);
        factsFragment.append(item);
      });
      $("#detailFacts").replaceChildren(factsFragment);

      const knowledge = $("#detailGlobalKnowledge");
      const appendInfoSection = (heading, content) => {
        const section = document.createElement("section");
        section.className = "detail-section knowledge-section";
        const title = document.createElement("h3");
        title.textContent = heading;
        section.append(title);
        if (content instanceof Node) section.append(content);
        else {
          const paragraph = document.createElement("p");
          paragraph.textContent = content || "No verified information is currently recorded for this species.";
          section.append(paragraph);
        }
        knowledge.append(section);
      };

      if (details.synonyms?.length) {
        const list = document.createElement("ul");
        details.synonyms.forEach(item => {
          const li = document.createElement("li");
          li.textContent = `${item.name} — ${item.status}`;
          list.append(li);
        });
        appendInfoSection("Scientific synonyms & names", list);
      } else {
        appendInfoSection("Scientific synonyms & names", "No synonyms are listed in this GBIF taxonomic record.");
      }

      appendInfoSection("Conservation status", details.threatStatus
        ? `IUCN category recorded by GBIF: ${details.threatStatus}. Check the linked source for assessment details.`
        : "No IUCN category is recorded in this GBIF taxonomic record.");

      const mediaList = document.createElement("div");
      mediaList.className = "species-media-grid";
      (details.media || []).forEach(item => {
        const figure = document.createElement("figure");
        const image = document.createElement("img");
        image.src = item.url;
        image.alt = `${item.title} — associated with this GBIF taxon; identification not independently verified`;
        image.loading = "lazy";
        image.referrerPolicy = "no-referrer";
        const caption = document.createElement("figcaption");
        caption.textContent = ["GBIF taxon-linked image", item.title, item.creator, item.license].filter(Boolean).join(" · ");
        figure.append(image, caption);
        if (item.source && /^https?:\/\//i.test(item.source)) {
          const link = document.createElement("a");
          link.href = item.source;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "Image source ↗";
          figure.append(link);
        }
        mediaList.append(figure);
      });
      appendInfoSection("Species images & credits", mediaList.children.length ? mediaList : "No image is currently attached to this GBIF taxon record.");

      const profiles = details.speciesProfiles || [];
      const profileContent = document.createElement("div");
      profiles.forEach(profile => {
        [profile.description, profile.habitat, profile.lifeForm, profile.lifeFormDescription].filter(Boolean).forEach(value => {
          const paragraph = document.createElement("p");
          paragraph.textContent = value;
          profileContent.append(paragraph);
        });
      });
      appendInfoSection("Habitat, ecology & species profile", profileContent.children.length ? profileContent : "No species-profile description or habitat record is supplied by GBIF for this taxon.");

      const referenceList = document.createElement("ul");
      (details.references || []).forEach(reference => {
        const item = document.createElement("li");
        if (reference.url && /^https?:\/\//i.test(reference.url)) {
          const link = document.createElement("a");
          link.href = reference.url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = reference.citation || reference.url;
          item.append(link);
        } else {
          item.textContent = reference.citation || reference.doi;
        }
        if (reference.doi) {
          const doi = document.createElement("small");
          doi.textContent = " DOI: " + reference.doi;
          item.append(doi);
        }
        referenceList.append(item);
      });
      appendInfoSection("Taxonomic references", referenceList.children.length ? referenceList : "No reference list is attached to this GBIF taxon record.");

      // Feed available, species-linked GBIF evidence into the universal profile.
      // Never infer missing anatomy, uses, recipes, or cultivation requirements.
      const curated = $("#detailKnowledge");
      const globalFacts = [
        ["Habitat & ecology", [...(details.habitats || []), ...profiles.map(item => item.description).filter(Boolean)].join("\\n\\n")],
        ["Geographic distribution", (details.recordedPlaces || []).join(", ")],
        ["Conservation status", details.threatStatus ? "GBIF-linked IUCN category: " + details.threatStatus + ". See the taxonomic record and assessment source for scope and date." : ""],
        ["Images & identification references", (details.media || []).length ? (details.media.length + " species-linked image record(s) are available above with credits where supplied.") : ""],
        ["Scientific synonyms & names", (details.synonyms || []).map(item => item.name).join("; ")]
      ];
      globalFacts.forEach(([heading, value]) => {
        if (!value) return;
        const section = [...curated.querySelectorAll("section")].find(node =>
          node.querySelector("h3")?.textContent.trim().toLowerCase() === heading.toLowerCase()
        );
        if (!section) return;
        const note = section.querySelector(".knowledge-status");
        if (note) {
          note.textContent = value;
          note.classList.add("externally-sourced");
        }
      });

      // GBIF life-form terms belong under anatomy/growth form, not identification.
      const lifeForms = [...new Set(profiles.map(item =>
        [item.lifeForm, item.lifeFormDescription].filter(Boolean).join(": ")
      ).filter(Boolean))];
      const anatomySection = [...curated.querySelectorAll("section")].find(node =>
        node.querySelector("h3")?.textContent.trim().toLowerCase() === "plant anatomy & life cycle"
      );
      if (anatomySection && lifeForms.length) {
        const note = anatomySection.querySelector(".knowledge-status");
        if (note) note.textContent = "Recorded growth form: " + lifeForms.join("; ") + ". General anatomy: roots typically anchor and absorb; stems support and transport; leaves commonly photosynthesise; reproductive structures and seeds vary by plant group. Exact anatomy and life-cycle details for this species need a dedicated botanical source.";
      }
      if (curated && details.references?.length) {
        const sourceSection = [...curated.querySelectorAll("section")].find(node =>
          node.querySelector("h3")?.textContent.trim().toLowerCase() === "sources & references"
        );
        if (sourceSection) {
          const pending = sourceSection.querySelector(".knowledge-status");
          if (pending) pending.textContent = "GBIF taxonomic references are listed in the Global botanical data panel above.";
        }
      }

      const source = $("#detailSource");
      if (details.descriptionSource) {
        const note = document.createElement("p");
        note.textContent = `Description source: ${details.descriptionSource}`;
        source.append(note);
      }
      source.hidden = false;
    }).catch(error => {
      if (requestId !== detailRequestId) return;
      $("#detailCommonNames").textContent = "Common-name information could not be loaded.";
      console.warn("GBIF plant detail enrichment failed:", error);
    });
  }
}


function renderKnowledgeLoading() {
  let container = $("#detailKnowledge");
  if (!container) return;
  container.replaceChildren();
  const note = document.createElement("p");
  note.className = "knowledge-status";
  note.textContent = "Loading detailed plant knowledge…";
  container.append(note);
}

function renderKnowledgeError(error) {
  const container = $("#detailKnowledge");
  if (!container) return;
  container.replaceChildren();
  const note = document.createElement("p");
  note.className = "knowledge-status";
  note.textContent = "Detailed knowledge is not available right now. Please try again later.";
  container.append(note);
  console.warn("Plant knowledge loading failed:", error);
}

function renderPlantKnowledge(data) {
  const container = $("#detailKnowledge");
  if (!container) return;
  container.replaceChildren();
  const language = $("#language").value;
  const sourceById = new Map((data.plant_sources || []).map(source => [source.id, source]));
  const appendRecordMeta = (parent, record) => {
    if (typeof record.reviewed === "boolean") {
      const review = document.createElement("small");
      review.className = "knowledge-review " + (record.reviewed ? "knowledge-review--reviewed" : "knowledge-review--pending");
      review.textContent = language === "ta"
        ? (record.reviewed ? "மதிப்பாய்வு நிலை: மதிப்பாய்வு செய்யப்பட்டது" : "மதிப்பாய்வு நிலை: ஆய்வு நிலுவையில் உள்ளது")
        : (record.reviewed ? "Review status: reviewed" : "Review status: research pending · not reviewed");
      parent.append(review);
    }
    if (!record.source_id) return;
    const source = sourceById.get(record.source_id);
    const sourceNote = document.createElement("small");
    sourceNote.className = "knowledge-source-note";
    if (!source) {
      sourceNote.textContent = language === "ta"
        ? "ஆதாரக் குறிப்பின் விவரங்கள் கிடைக்கவில்லை."
        : "Source reference is linked, but its citation details are unavailable.";
      parent.append(sourceNote);
      return;
    }
    sourceNote.textContent = (language === "ta" ? "ஆதாரம்: " : "Source: ") + (source.title || "Referenced source");
    parent.append(sourceNote);
    if (/^https?:\/\//i.test(source.source_url || "")) {
      const link = document.createElement("a");
      link.href = source.source_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = language === "ta" ? "ஆதாரத்தைத் திற ↗" : "Open source ↗";
      parent.append(link);
    }
  };
  const anatomyRecords = data.plant_anatomy || [];
  const matchingAnatomy = anatomyRecords.filter(item => !item.language_code || item.language_code === language);
  const fallbackLanguage = language === "ta" ? "en" : "ta";
  const anatomyFallback = anatomyRecords.filter(item => item.language_code === fallbackLanguage);
  const anatomy = matchingAnatomy[0] || anatomyFallback[0] || anatomyRecords[0] || null;
  const anatomyNeedsLanguageNote = !matchingAnatomy.length && Boolean(anatomy);
  {
    const section = document.createElement("section");
    section.className = "detail-section knowledge-section anatomy-section";
    const heading = document.createElement("h3");
    heading.textContent = language === "ta" ? "தாவர உடற்கூறு மற்றும் வாழ்க்கைச் சுழற்சி" : "Plant Anatomy & Life Cycle";
    section.append(heading);

    const anatomyFields = [
      ["Growth form", anatomy?.growth_form],
      ["Root system", anatomy?.root_system],
      ["Stem structure", anatomy?.stem_structure],
      ["Leaf structure", anatomy?.leaf_structure],
      ["Flower structure", anatomy?.flower_structure],
      ["Fruit & seed", anatomy?.fruit_and_seed],
      ["Life-cycle type", anatomy?.life_cycle_type],
      ["Biological notes", anatomy?.biological_notes]
    ];
    const grid = document.createElement("div");
    grid.className = "anatomy-grid";
    anatomyFields.filter(([, value]) => value).forEach(([label, value]) => {
      const item = document.createElement("article");
      item.className = "anatomy-fact";
      const title = document.createElement("h4");
      title.textContent = label;
      const paragraph = document.createElement("p");
      paragraph.textContent = value;
      item.append(title, paragraph);
      grid.append(item);
    });
    section.append(grid);
    if (anatomyNeedsLanguageNote) {
      const languageNote = document.createElement("p");
      languageNote.className = "knowledge-status";
      languageNote.textContent = language === "ta"
        ? "இந்தப் பகுதியின் தமிழ் பதிவு இல்லை; ஆங்கில மூலப் பதிவு காட்டப்படுகிறது."
        : "No English translation is available for this section; the Tamil source record is shown.";
      section.append(languageNote);
    }

    if (!grid.children.length) {
      const pending = document.createElement("p");
      pending.className = "knowledge-status";
      pending.textContent = "General botanical anatomy: roots commonly anchor plants and absorb water and minerals; stems support the plant and transport materials; leaves commonly carry out photosynthesis and gas exchange; flowers or cones contain reproductive structures where present; fruits and seeds occur in seed plants. Plant life cycles differ among annuals, biennials, perennials, ferns, mosses and other groups. The recorded growth form for this taxon is shown separately; exact organ structures and life-cycle timing require a species-level reference.";
      section.append(pending);
    }

    const allStages = data.plant_life_cycle_stages || [];
    const matchingStages = allStages.filter(stage => !stage.language_code || stage.language_code === language);
    const stageFallbacks = allStages.filter(stage => stage.language_code === fallbackLanguage);
    const stages = (matchingStages.length ? matchingStages : stageFallbacks.length ? stageFallbacks : [])
      .sort((a, b) => a.stage_order - b.stage_order);
    if (stages.length) {
      const cycleTitle = document.createElement("h4");
      cycleTitle.className = "life-cycle-title";
      cycleTitle.textContent = language === "ta" ? "வாழ்க்கைச் சுழற்சி நிலைகள்" : "Life-cycle journey";
      const timeline = document.createElement("ol");
      timeline.className = "life-cycle-timeline";
      stages.forEach(stage => {
        const item = document.createElement("li");
        item.className = "life-cycle-stage";
        const marker = document.createElement("span");
        marker.className = "life-cycle-stage__marker";
        marker.setAttribute("aria-hidden", "true");
        marker.textContent = String(stage.stage_order).padStart(2, "0");
        const body = document.createElement("div");
        body.className = "life-cycle-stage__body";
        const title = document.createElement("h5");
        title.textContent = stage.stage_name;
        body.append(title);
        if (stage.stage_description) {
          const description = document.createElement("p");
          description.textContent = stage.stage_description;
          body.append(description);
        }
        if (stage.duration_text || stage.duration_min_days !== null || stage.duration_max_days !== null) {
          const duration = document.createElement("small");
          const range = stage.duration_min_days !== null && stage.duration_max_days !== null
            ? `${stage.duration_min_days}–${stage.duration_max_days} days`
            : stage.duration_min_days !== null ? `From ${stage.duration_min_days} days`
            : stage.duration_max_days !== null ? `Up to ${stage.duration_max_days} days` : "";
          duration.textContent = stage.duration_text || range;
          body.append(duration);
        }
        if (stage.image_url && /^https?:\/\//i.test(stage.image_url)) {
          const image = document.createElement("img");
          image.className = "life-cycle-stage__image";
          image.src = stage.image_url;
          image.alt = stage.stage_name;
          image.loading = "lazy";
          image.referrerPolicy = "no-referrer";
          image.addEventListener("error", () => image.remove(), { once: true });
          body.append(image);
        }
        if (stage.source_id && /^https?:\/\//i.test(stage.image_source_url || "")) {
          const source = document.createElement("a");
          source.href = stage.image_source_url;
          source.target = "_blank";
          source.rel = "noopener noreferrer";
          source.textContent = "Image source ↗";
          body.append(source);
        }
        appendRecordMeta(body, stage);
        item.append(marker, body);
        timeline.append(item);
      });
      if (!matchingStages.length) {
        const languageNote = document.createElement("p");
        languageNote.className = "knowledge-status";
        languageNote.textContent = language === "ta"
          ? "தமிழ் வாழ்க்கைச் சுழற்சி மொழிபெயர்ப்பு இல்லை; ஆங்கில மூலப் பதிவுகள் காட்டப்படுகின்றன."
          : "No English life-cycle translation is available; the Tamil source records are shown.";
        section.append(languageNote);
      }
      section.append(cycleTitle, timeline);
    } else if (Array.isArray(anatomy?.life_cycle) && anatomy.life_cycle.length) {
      const cycleTitle = document.createElement("h4");
      cycleTitle.className = "life-cycle-title";
      cycleTitle.textContent = language === "ta" ? "வாழ்க்கைச் சுழற்சி நிலைகள்" : "Life-cycle stages";
      const list = document.createElement("ol");
      list.className = "life-cycle-list";
      anatomy.life_cycle.forEach(stage => {
        const item = document.createElement("li");
        item.textContent = typeof stage === "string" ? stage : (stage.title || stage.description || JSON.stringify(stage));
        list.append(item);
      });
      section.append(cycleTitle, list);
    }
    if (anatomy) appendRecordMeta(section, anatomy);
    container.append(section);
  }

  const sections = [
    ["Uses & purposes", data.plant_uses || [], item => [
      item.use_category, item.plant_part && `Part: ${item.plant_part}`,
      item.use_description, item.condition_or_purpose && `Purpose: ${item.condition_or_purpose}`,
      `Evidence: ${(item.evidence_level || "not specified").replaceAll("_", " ")}`,
      item.safety_notes && `Safety: ${item.safety_notes}`
    ].filter(Boolean)],
    ["Preparation & cooking", data.plant_preparations || [], item => [
      item.title, item.preparation_type,
      ...(Array.isArray(item.plant_parts) ? item.plant_parts : []),
      ...(Array.isArray(item.ingredients) ? item.ingredients.map(value => typeof value === "string" ? value : JSON.stringify(value)) : []),
      ...(Array.isArray(item.instructions) ? item.instructions.map((value, index) => `${index + 1}. ${typeof value === "string" ? value : JSON.stringify(value)}`) : []),
      item.serving_or_usage_notes, item.safety_warnings && `Warning: ${item.safety_warnings}`
    ].filter(Boolean)],
    ["Cultivation & growing", data.plant_cultivation || [], item => [
      item.propagation_methods?.length && `Propagation: ${item.propagation_methods.join(", ")}`,
      item.sowing_season && `Sowing season: ${item.sowing_season}`,
      item.sowing_depth && `Sowing depth: ${item.sowing_depth}`,
      item.seed_spacing && `Seed spacing: ${item.seed_spacing}`,
      item.germination_time && `Germination: ${item.germination_time}`,
      item.soil_texture && `Soil: ${item.soil_texture}`,
      item.soil_ph && `Soil pH: ${item.soil_ph}`,
      item.drainage && `Drainage: ${item.drainage}`,
      item.sunlight && `Sunlight: ${item.sunlight}`,
      item.watering && `Watering: ${item.watering}`,
      item.temperature_range && `Temperature: ${item.temperature_range}`,
      item.climate && `Climate: ${item.climate}`,
      item.fertilizer_notes, ...(Array.isArray(item.growing_steps) ? item.growing_steps.map((step, index) => `${index + 1}. ${typeof step === "string" ? step : JSON.stringify(step)}`) : []),
      item.harvest_notes && `Harvest: ${item.harvest_notes}`
    ].filter(Boolean)],
    ["Sources & references", data.plant_sources || [], item => [
      item.title, item.authors, item.publisher, item.publication_year,
      item.license, item.page_start && `Pages: ${item.page_start}${item.page_end ? `–${item.page_end}` : ""}`,
      item.citation_note
    ].filter(Boolean)]
  ];
  for (const [heading, records, describe] of sections) {
    const section = document.createElement("section");
    section.className = "detail-section knowledge-section";
    const title = document.createElement("h3");
    title.textContent = language === "ta" ? ({ "Uses & purposes": "பயன்பாடுகள்", "Preparation & cooking": "தயாரிப்பு மற்றும் சமையல்", "Cultivation & growing": "சாகுபடி மற்றும் வளர்ப்பு", "Sources & references": "ஆதாரங்கள் மற்றும் மேற்கோள்கள்" })[heading] || heading : heading;
    section.append(title);
    if (!records.length) {
      const empty = document.createElement("p");
      empty.textContent = ({ "Uses & purposes": "General plant-use categories include food, fodder, materials, fibre, timber, ornamental horticulture, habitat support, soil protection and other ecosystem services. These are categories only, not confirmed uses of this particular species.", "Preparation & cooking": "Food use must be confirmed for the exact species and plant part. Some plants are poisonous or require specialised processing. Do not eat or prepare this plant based on a common name or general botanical information; no species-specific edible use is verified here.", "Cultivation & growing": "Cultivation is determined by species-specific needs: propagation method, sowing season, soil texture and pH, drainage, sunlight, water, temperature, climate, spacing, nutrition and harvest stage. These requirements vary greatly, so genus-level or general advice should not be treated as this species’ growing instructions.", "Sources & references": "The linked GBIF taxonomic record provides a starting point for accepted name, classification, synonyms, occurrence data and any references attached to the taxon. Anatomy, cultivation, uses, preparation and safety statements should each be supported by sources that directly discuss this species and topic." })[heading] || "Research pending: no verified entry is currently available for this section.";
      section.append(empty);
    } else {
      const matchingRecords = records.filter(item => !item.language_code || item.language_code === language);
      const fallbackRecords = matchingRecords.length ? [] : records.filter(item => item.language_code === fallbackLanguage);
      const visibleRecords = matchingRecords.length ? matchingRecords : fallbackRecords;
      if (!matchingRecords.length && fallbackRecords.length) {
        const languageNote = document.createElement("p");
        languageNote.className = "knowledge-status";
        languageNote.textContent = language === "ta"
          ? "தமிழ் மொழிபெயர்ப்பு இல்லை; ஆங்கில மூலத் தகவல் காட்டப்படுகிறது."
          : "No English translation is available; the Tamil source record is shown.";
        section.append(languageNote);
      } else if (!visibleRecords.length) {
        const languageNote = document.createElement("p");
        languageNote.className = "knowledge-status";
        languageNote.textContent = language === "ta"
          ? "இந்தப் பகுதியின் தமிழ் பதிவு இன்னும் இல்லை."
          : "No English-language entry is available for this section yet.";
        section.append(languageNote);
      }
      visibleRecords.forEach(record => {
          const article = document.createElement("article");
          article.className = "knowledge-entry";
          describe(record).forEach(line => {
            const paragraph = document.createElement("p");
            paragraph.textContent = String(line);
            article.append(paragraph);
          });
          appendRecordMeta(article, record);
          section.append(article);
        });
    }
    container.append(section);
  }

  // A consistent profile framework is displayed for every species, even when
  // a particular field has not yet been researched or sourced.
  const universalSections = [
    ["Identification & diagnostic features", "Identification should use a combination of diagnostic characters: growth form; roots and stems; leaf arrangement, shape, venation and margins; flowers or cones; fruits and seeds; and, where relevant, spores. Compare these characters with a taxonomic key or herbarium specimen. Similar species may require reproductive characters or expert examination. The exact diagnostic characters for this species must be confirmed from a species-level flora or taxonomic treatment."],
    ["Reproduction & propagation", "Plant reproduction varies across major groups. Flowering plants commonly reproduce through seeds; ferns and mosses reproduce through spores and alternating life-cycle stages; some plants also spread vegetatively through bulbs, corms, rhizomes, stolons, tubers, offsets, or fragments. Horticultural propagation may use cuttings, layering, division, or grafting when suitable. These are general possibilities, not confirmed methods for this species."],
    ["Habitat & ecology", "A plant’s ecology includes the physical habitat it occupies, its climate and soil conditions, interactions with pollinators or other reproductive partners, seed or spore dispersal, competition, herbivory, and relationships with fungi and other organisms. A GBIF habitat or growth-form label is a recorded database term and should not be treated as a complete ecological description. Species-specific interactions need supporting observations or literature."],
    ["Geographic distribution", "Distribution records may include native, introduced, cultivated, naturalised, or uncertain occurrences. Occurrence points and country/region lists do not by themselves establish a plant’s native range. Interpret records with the taxonomic name, record date, coordinate quality, and a flora or distribution reference."],
    ["Conservation status", "Conservation assessments should identify the assessment authority, category, assessment date, geographic scope, population trend, and principal threats. A database-linked IUCN category is useful only when its underlying assessment can be checked; absence of a category does not mean the species is safe or unthreatened."],
    ["Toxicity & safety", "Do not eat, brew, apply to skin, or use medicinally based only on a common name or an image. Toxicity can differ between related species and between plant parts or growth stages. Check authoritative poison-control, pharmacology, or botanical references for toxic compounds, exposure routes, symptoms, and handling precautions. Until species-specific evidence is available, edibility and medicinal safety are unverified."],
    ["Economic & cultural importance", "Plants may have documented roles in agriculture, food, fibre, timber, horticulture, medicine, crafts, cultural practices, and ecosystem services. These roles must be attributed to the correct species, region, community, and source; broad uses of a plant family or genus should not automatically be assigned to every species."],
    ["Images & identification references", "A reliable image record should identify the taxon, photographer or rights holder, source page, licence, and the plant part or life stage shown. Images can support identification but may not show diagnostic features; verify the scientific name and compare with a flora, herbarium specimen, or taxonomic key. Never assume an image is correctly identified solely from its caption."]
  ];
  for (const [heading, guidance] of universalSections) {
    const section = document.createElement("section");
    section.className = "detail-section knowledge-section";
    const title = document.createElement("h3");
    title.textContent = heading;
    const note = document.createElement("p");
    note.className = "knowledge-status";
    note.textContent = guidance;
    section.append(title, note);
    container.append(section);
  }
}

export function refreshOpenPlantDialog() {
  if (!activeDialogSelection || !$("#plantModal")?.classList.contains("open")) return;
  openPlantDialog(activeDialogSelection.plant, activeDialogSelection.imageElement);
}

export function closePlantDialog() {
  const modal = $("#plantModal");
  detailRequestId += 1;
  activeDialogSelection = null;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  if (dialogTrigger?.isConnected) dialogTrigger.focus();
  dialogTrigger = null;
}
