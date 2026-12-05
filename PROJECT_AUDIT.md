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
- Image lookup prefers GBIF taxon media and can fall back to Wikimedia Commons. The UI records source, creator, and licence when the provider supplies them.
- Curated knowledge migrations define sources, uses, preparations, cultivation, anatomy, and life-cycle tables with published-read and admin-write RLS policies.
- The UI uses DOM construction and `textContent` for plant and provider text in the inspected rendering paths.

### Verified during this audit

- The live site served its page structure, but JavaScript startup failed at `src/ui.js`; the collection stayed at “Connecting to the botanical collection…”.
- The error was an unmatched closing parenthesis in the empty knowledge-section text assignment. It is fixed on `main` in commit `9e127db`.
- After the fix, all eight JavaScript modules in `src/` parsed successfully as ES modules using Node's `vm.SourceTextModule`.
- The live Pages site later loaded successfully: Supabase reported five published plants; Mango and Tamil Chickpea searches returned GBIF results; global Mango and curated Aloe profiles opened and loaded enrichment. A fresh check also found the Tamil search `வாழை` returned Banana, and a GBIF-indexed Tamil vernacular name returned its taxon. No console errors or warnings were observed during those checks.
- A later live search for the scientific synonym `Mangifera amba` returned no results. The GBIF strict matcher identifies it as a synonym of accepted `Mangifera indica` through `acceptedUsageKey`; the previous code checked the wrong response fields. Fixed the response-field handling in `2c783e1` and the matcher escaping in `e68e210` on `main`; the live site has not yet been observed serving either fix. Source/review labels, pagination, image-source coverage, and the synonym fix still need live verification.

## B. Partially completed

- Global search is dynamic against GBIF rather than a local full catalogue, but it only displays accepted species rank records. Broad scientific coverage therefore depends on GBIF search behavior and service availability.
- Tamil support includes a 35-entry local crop/common-name mapping, Unicode input normalization, and GBIF vernacular-name search where indexed. Names absent from both local mappings and GBIF will not resolve. Most page navigation, form labels, knowledge headings, safety guidance, and profile copy remain English.
- Profile sections cover taxonomy and a broad framework for anatomy, life cycle, uses, food preparation, cultivation, ecology, distribution, conservation, safety, economic importance, images, and sources. Much of this is general guidance rather than verified species-specific information.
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
6. **Search coverage (partially fixed):** the local Tamil/common-name resolver is finite (35 mappings); arbitrary Tamil names depend on GBIF having that vernacular indexed. Tamil search input now normalizes Unicode format characters and whitespace (`ca574f0`, `885b1ebc`); module checks confirm zero-width characters do not break mapped aliases. Live searches for `வாழை` and a GBIF-indexed Tamil vernacular name returned results. Synonym field handling and matcher escaping were fixed in `2c783e1` and `e68e210`; live verification of those commits is pending.

## E. Highest-priority next action

After GitHub Pages serves commit `e68e210`, verify the synonym resolver and source/review labels live, then test pagination and broader search behavior. Separately obtain a read-only Supabase schema and migration-history snapshot before changing migrations, to avoid duplicating or weakening existing tables and RLS policies.
