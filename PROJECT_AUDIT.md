# Project Audit

Audit date: 2026-12-05  
Repository: [Obito-33/world-plant-encyclopedia](https://github.com/Obito-33/world-plant-encyclopedia)  
Starting revision: `02b5388854e3e0113968d203009860d30f3bf1a1`

## A. Completed

### Implemented in the repository

- Static HTML, CSS, and modular JavaScript ES modules are used; there is no framework build step.
- The curated plant collection is loaded from Supabase with a published-only filter.
- The UI has local collection search, category filters, a global GBIF species search, pagination controls, and a plant details dialog.
- GBIF helpers request accepted Plantae species, taxon details, vernacular names, synonyms, distributions, profiles, references, media, and IUCN category where available.
- Exact English/Tamil crop-name mappings can resolve to scientific names. The current mapping contains 35 entries.
- GBIF media is taxon-linked, so accepted still images no longer require the taxon name in their title; obvious charts and research graphics are filtered. The UI displays attribution and retries an exact-name Wikimedia Commons lookup if the selected image fails to load. Mocked broken-GBIF-image fallback passed; live image loading after deployment remains unverified.
- Curated knowledge migrations define sources, uses, preparations, cultivation, anatomy, and life-cycle tables with published-read and admin-write RLS policies.
- The UI uses DOM construction and `textContent` for plant and provider text in the inspected rendering paths.

### Verified during this audit

- The live site served its page structure, but JavaScript startup failed at `src/ui.js`; the collection stayed at “Connecting to the botanical collection…”.
- The error was an unmatched closing parenthesis in the empty knowledge-section text assignment. It is fixed on `main` in commit `9e127db`.
- After the fix, all eight JavaScript modules in `src/` parsed successfully as ES modules using Node's `vm.SourceTextModule`.
- The live Pages site later loaded successfully: Supabase reported five published plants; Mango and Tamil Chickpea searches returned GBIF results; global Mango and curated Aloe profiles opened and loaded enrichment. A fresh check also found the Tamil search `வாழை` returned Banana, and a GBIF-indexed Tamil vernacular name returned its taxon. No console errors or warnings were observed during those checks.
- A later live search for the scientific synonym `Mangifera amba` returned no results. The GBIF strict matcher identifies it as a synonym of accepted `Mangifera indica` through `acceptedUsageKey`; the previous code checked the wrong response fields. Fixed the response-field handling in `2c783e1` and matcher escaping in `e68e210` on `main`; live verification remains pending.
- Mocked GBIF detail/media checks passed: five changed JavaScript modules parse, research-chart and unrelated image titles are filtered out, taxon-linked media without a scientific-name title is accepted, matched images retain a source, and `eng`/`tam` vernacular names appear in the profile. After the image retry change, all eight modules parsed and the mocked broken-GBIF-image → Commons retry retained attribution. The plant detail dialog now retries Commons independently if its copied image URL fails. Pages deployment and actual browser image rendering remain unconfirmed.

## B. Partially completed

- Global search is dynamic against GBIF rather than a local full catalogue, but it only displays accepted species rank records. Broad scientific coverage therefore depends on GBIF search behavior and service availability.
- Tamil support includes a 35-entry local crop/common-name mapping, Unicode input normalization, and GBIF vernacular-name search where indexed. Names absent from both local mappings and GBIF will not resolve. Most page navigation, form labels, knowledge headings, safety guidance, and profile copy remain English.
- Global profiles render GBIF taxonomy, common names, synonyms, descriptions, habitat, distribution, conservation data, matching media, and references where GBIF supplies them. Anatomy, life cycle, uses, preparation, cultivation, and safety remain a mix of curated records and clearly labelled general guidance; full species-specific coverage is not available for every taxon.
- Some fields now explicitly say research is pending when curated descriptions, uses, or translations are absent. Database-driven empty states and language coverage have not been audited against live rows.
- The admin flow supports sign-in, permission checking, and password recovery only. It has no plant editor, publishing controls, source review workflow, or research approval interface. Curated records now display review status and linked source titles/URLs in code; that latest display change has not yet been checked on the live site.
- The SQL includes five starter anatomy profiles (Aloe Vera, Lotus, Neem, Rose, and Tulsi). New rows created by the seed use `reviewed = false`; existing database values and actual row counts were not available for inspection.
- Life-cycle stages are backfilled from anatomy JSON with `reviewed = false` for new rows; existing rows are left untouched by the conflict clause.

## C. Missing or not verified

- Live Supabase schema, row counts, RLS state, and reviewed flags. The repository does not include the base `plants` table migration or a definition of `public.is_plant_admin()`, although later migrations and authentication depend on them.
- End-to-end automated tests, a syntax-check command, CI workflow, and an automated deployment check.
- Complete English/Tamil localization and reliable language switching across the currently open profile.
- Admin CRUD and data review workflows.
- A background enrichment pipeline with fact-level provenance, confidence, duplicate handling, and review-safe updates.
- Measured numbers for published plants, verified profiles, translated profiles, or source coverage.

## D. Bugs and risks

1. **Fixed on main:** the unmatched `)` in `src/ui.js` prevented all modules that import it from loading. The published site was observed in this failed state before the fix. Syntax parsing passes now; live deployment and runtime behavior have not yet been confirmed.
2. **Citation presentation (fixed in current main source; live verification pending):** curated records previously displayed only a generic linked-source note and did not expose the citation title or URL. The renderer now resolves source IDs to source records and displays safe HTTP(S) links plus review state.
3. **Migration dependency:** `20261204_plant_anatomy_lifecycle.sql` references `public.plant_sources`, while `20261204_plant_knowledge_library.sql` creates it. In filename order, anatomy comes first and a fresh migration run can fail.
4. **Undeclared database prerequisites:** migrations assume `public.plants` and `public.is_plant_admin()` exist. No migration in this repository creates them.
5. **Session expiry:** the admin access token is stored in `sessionStorage` with an expiry timestamp, but the client has no refresh-token flow. The UI clears expired sessions on page load.
6. **Plant card and image behavior (partially fixed):** card descriptions no longer use an empty “information will be added soon” message; an available-profile prompt appears instead. GBIF-linked still images are selected by taxon media association rather than title alone, with obvious research graphics filtered. Broken card images retry Commons once, then show an explicit unavailable state; the detail dialog has its own Commons retry and attribution. Live loading, image identification accuracy, and licence coverage still need browser review.
7. **Search coverage (partially fixed):** the local Tamil/common-name resolver is finite (35 mappings); other Tamil names depend on GBIF indexing that vernacular. Unicode formatting and whitespace are normalized (`ca574f0`, `885b1ebc`), and live searches for `வாழை` and a GBIF-indexed Tamil name returned results. Synonym handling was fixed in `2c783e1` and `e68e210`, awaiting live deployment verification. GBIF-linked still images are selected by taxon media association rather than title alone, with obvious research graphics filtered. Broken card images retry Commons once, then show an explicit unavailable state; the detail dialog has its own Commons retry and attribution. Live loading, image identification accuracy, and licence coverage still need browser review.

## E. Highest-priority next action

After GitHub Pages serves the latest `main` commits, verify synonym search, taxon-matched images and profile image credits live, then test pagination and broader search behavior. Separately obtain a read-only Supabase schema and migration-history snapshot before changing migrations, to avoid duplicating or weakening existing tables and RLS policies.
