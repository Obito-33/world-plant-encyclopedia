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
- GBIF media is taxon-linked, so accepted still images no longer require the taxon name in their title; obvious charts and research graphics are filtered. The UI displays attribution, retries an exact-name Wikimedia Commons lookup if the selected image fails, and caps concurrent image lookups at four. Mocked broken-GBIF-image fallback passed; live image loading after deployment remains unverified.
- Curated knowledge migrations define sources, uses, preparations, cultivation, anatomy, and life-cycle tables with published-read and admin-write RLS policies.
- The UI uses DOM construction and `textContent` for plant and provider text in the inspected rendering paths.

### Verified during this audit

- The live site served its page structure, but JavaScript startup failed at `src/ui.js`; the collection stayed at “Connecting to the botanical collection…”.
- The error was an unmatched closing parenthesis in the empty knowledge-section text assignment. It is fixed on `main` in commit `9e127db`.
- At the current source revision, all eight JavaScript modules in `src/` parse as ES modules and every relative module import resolves. This is a source-level check, not an end-to-end browser or live deployment test.
- The live Pages site later loaded successfully: Supabase reported five published plants; Mango and Tamil Chickpea searches returned GBIF results; global Mango and curated Aloe profiles opened and loaded enrichment. A fresh check also found the Tamil search `வாழை` returned Banana, and a GBIF-indexed Tamil vernacular name returned its taxon. No console errors or warnings were observed during those checks.
- A later live search for the scientific synonym `Mangifera amba` returned no results. The GBIF strict matcher identifies it as a synonym of accepted `Mangifera indica` through `acceptedUsageKey`; the previous code checked the wrong response fields. Fixed the response-field handling in `2c783e1` and matcher escaping in `e68e210` on `main`; live verification remains pending.
- Mocked GBIF detail/media checks passed: taxon-linked still images without a name in the title are accepted, obvious research graphics are filtered, and titles containing `photograph` are no longer mistaken for `graph`. The mock confirms GBIF-linked versus scientific-name-matched image labels, attribution, and the Commons retry. A Commons name match is explicitly labelled as not independently verified. These checks do not confirm real image accuracy or live browser rendering.
- A mocked search for `banana` resolves the accepted *Musa × paradisiaca* hybrid plus its related *Musa acuminata* and *Musa balbisiana* taxa; Tamil `வாழை` resolves to the same cultivated hybrid search. This avoids presenting the common crop name as exactly one botanical species.

## B. Partially completed

- Global search is dynamic against GBIF, but filters to accepted `SPECIES` records. It omits accepted infraspecific ranks and does not guarantee coverage of cultivars or every hybrid name. GBIF's current documentation marks the legacy Species API as deprecated in favor of Taxon API. Search coverage also depends on GBIF indexing and service availability.
- Tamil support includes 37 local crop/common-name mappings, Unicode input normalization, and GBIF vernacular-name search where indexed. The selected plant remains open when the profile language changes, and some profile headings/states switch to Tamil. Most site navigation, forms, profile prose, science labels, safety guidance, and global-detail panels remain English; this is not full bilingual support.
- Global profiles render GBIF taxonomy, common names, synonyms, descriptions, habitat, distribution, conservation data, matching media, and references where GBIF supplies them. Anatomy, life cycle, uses, preparation, cultivation, and safety remain a mix of curated records and clearly labelled general guidance; full species-specific coverage is not available for every taxon.
- Some fields now explicitly say research is pending when curated descriptions, uses, or translations are absent. Database-driven empty states and language coverage have not been audited against live rows.
- The profile dialog now traps keyboard focus, restores focus to its plant card when closed, and refreshes the selected plant on language change. This was source-reviewed but not browser-tested.
- The admin flow supports sign-in, permission checking, and password recovery only. It has no plant editor, publishing controls, source review workflow, or research approval interface. Curated records now display review status and linked source titles/URLs in code; that latest display change has not yet been checked on the live site.
- The SQL includes five starter anatomy profiles (Aloe Vera, Lotus, Neem, Rose, and Tulsi). New rows created by the seed use `reviewed = false`; existing database values and actual row counts were not available for inspection.
- Life-cycle stages are backfilled from anatomy JSON with `reviewed = false` for new rows; existing rows are left untouched by the conflict clause.

## C. Missing or not verified

- Live Supabase schema, row counts, RLS state, and reviewed flags. The repository does not include the base `plants` table migration or a definition of `public.is_plant_admin()`, although later migrations and authentication depend on them.
- End-to-end browser tests and automated deployment checks. The current source has no syntax-check command or test harness; the inspected latest commit had no GitHub Actions push runs/status checks.
- Full English/Tamil localization. Profile switching now refreshes the selected profile, but most page copy and detailed records are not translated.
- Admin CRUD and data review workflows.
- A background enrichment pipeline with fact-level provenance, confidence, duplicate handling, and review-safe updates.
- Measured numbers for published plants, verified profiles, translated profiles, or source coverage.

## D. Bugs and risks

1. **Fixed on main:** the unmatched `)` in `src/ui.js` prevented all modules that import it from loading. The published site was observed in this failed state before the fix. Syntax parsing passes now; live deployment and runtime behavior have not yet been confirmed.
2. **Citation presentation (fixed in current main source; live verification pending):** curated records previously displayed only a generic linked-source note and did not expose the citation title or URL. The renderer now resolves source IDs to source records and displays safe HTTP(S) links plus review state.
3. **Migration version, dependency, and provenance risks:** all three migration files use the same date-only `20261204` prefix. Supabase migration tooling tracks timestamp versions and requires the local and remote migration histories to line up; uniqueness/order for these files is unresolved. Also, `20261204_plant_anatomy_lifecycle.sql` references `public.plant_sources`, created by `20261204_plant_knowledge_library.sql`, while filename order places anatomy first. The README gives a manual order, but the remote migration history was not checked. The anatomy seed refers to source titles but does not create those source records, so seeded `source_id` values may be null. Its `ON CONFLICT` update also has no guard against replacing reviewed profiles if replayed. Do not run or repair these migrations before a read-only history/schema review.
4. **Undeclared database prerequisites:** migrations assume `public.plants` and `public.is_plant_admin()` exist. No migration in this repository creates them.
5. **Session expiry:** the admin access token is stored in `sessionStorage` with an expiry timestamp, but the client has no refresh-token flow. The UI clears expired sessions on page load.
6. **Plant card and image behavior (partially fixed):** empty card copy has been replaced with a prompt to open available profile information. Taxon-linked GBIF images and Commons fallback are implemented with attribution; Commons name matches are not presented as taxonomically verified. Concurrent image lookups are capped at four, though provider rate-limit behavior is not yet measured. A substring filter that rejected `photograph` titles because they contained `graph` is fixed. Real image accuracy, provider availability, licence correctness, and live rendering remain unverified.
7. **Search behavior (partially fixed):** a request counter now prevents an older GBIF search from overwriting a newer result. The local Tamil/common-name resolver contains 37 mappings; other Tamil terms depend on GBIF indexing. Search still filters to accepted species rank, and spelling variants, all infraspecific names, hybrids/cultivars, and broader Tamil vocabulary are not comprehensively covered. The latest code has source-level module parse/import checks; current live search and pagination remain unverified.
8. **Language handling (partially fixed):** opening-profile language changes refresh the selected plant; lifecycle records no longer mix Tamil records into English results, and untranslated curated records are labelled when the other-language source is shown. Most site and profile copy is still English.
9. **External link validation (partially fixed):** image credit and life-cycle image-source links now accept HTTP/HTTPS only. Live data and browser interaction still need review.
10. **Taxon source lifecycle:** the code still calls GBIF's legacy Species API, which GBIF documents as deprecated in favor of its Taxon API. Search is working against the legacy service in earlier live checks; migration needs compatibility tests.

## E. Highest-priority next action

Run a read-only Supabase schema and migration-history audit before touching migrations; the base `plants` table, admin function, source rows, RLS state, and applied versions are not established by this repository. In parallel, verify the current `main` deployment in a real browser, then exercise Tamil/English names, synonyms, pagination, profile opening, and real image load/credit behavior. The current commit has no recorded Actions checks, so a repeatable static/browser check is still needed.
