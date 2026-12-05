# Project Roadmap

## Stage 0 — Restore and verify production startup

**Status:** Startup and core runtime were verified live before the latest source changes. Current `main` has eight modules parsing with relative imports resolved. Search request races and mixed-language lifecycle results were fixed; profile language changes preserve the selected plant and label language fallback. Card and dialog images retry Commons with attribution. Latest deployment, live image rendering, and end-to-end behavior remain unverified; no Actions push checks were recorded.

- Confirm the GitHub Pages deployment includes the fixed `src/ui.js`.
- Confirm `initialise()` runs, the Supabase query succeeds, and published cards render.
- Re-test the `Mangifera amba` synonym after Pages deploys `e68e210`; verify accepted `Mangifera indica` appears.
- Test user-reported Tamil names not covered by the 37 local mappings; other names depend on GBIF vernacular-name indexing.
- Verify GBIF taxon-linked image selection, Commons retry after a broken card or dialog image, image-credit links, and the unavailable-image state on live profiles.
- Observe request volume and failure behavior with the four-at-a-time image lookup cap against the live provider.
- Exercise English, Tamil, scientific-name GBIF searches, pagination, profile opening, language switching, focus trapping/restoration, and enrichment.
- Capture console and failed network requests.
- Add a repeatable static check and browser smoke test; no workflow/test harness was found in the inspected source paths.

**Dependency:** Pages deployment of the current main revision.

## Stage 1 — Database and migration audit

**Status:** Static migration review completed; live database schema/history unavailable. All three migration filenames share the date-only `20261204` version prefix. Their version uniqueness/order is unresolved. Anatomy references `plant_sources`, but anatomy sorts before the migration creating that table; the seed names sources without inserting those records.

- Obtain a read-only schema and row-count snapshot for `plants`, `plant_admins` (if present), `plant_sources`, uses, preparations, cultivation, anatomy, and life-cycle tables.
- Inspect policies, grants, functions, triggers, migration history, and reviewed flags.
- Check whether the starter anatomy upsert can overwrite reviewed rows before any replay or repair; prepare a forward-only guarded fix if the remote migration already ran.
- Document exact prerequisites and execution order.
- Reconcile duplicate/date-only migration versions with the remote migration history before selecting safe forward-only filenames.
- Resolve migration ordering and source seeding only after checking live migration history; never rename or replay an already-applied migration blindly.
- Prepare a forward-only migration that resolves dependency order without changing existing access semantics.
- Run it against a disposable Supabase project or restored schema before production.

**Dependency:** Read-only access to the configured Supabase project or a schema export. Do not apply guessed schema changes.

## Stage 2 — Search reliability and coverage

- Migrate the legacy GBIF Species API integration toward the documented Taxon API.
- Add tested matching for accepted names, synonyms, infraspecific taxa, hybrids, cultivars, common names, Tamil aliases, and spelling variants; keep taxonomic rank/status explicit. Banana now resolves to an accepted Musa hybrid and related parental taxa, but common-name coverage still needs taxonomist review.
- Deduplicate results across pages and make loading/error states resilient to repeated submissions. A request counter now protects against stale responses; add runtime coverage.
- Measure API behavior and rate limits for common search classes.
- Audit actual GBIF and Commons images for taxon match, attribution, licence, and chart/figure false positives. Source links are now restricted to HTTP/HTTPS in card and life-cycle image credits.
- Add filters for botanical group and useful taxonomic ranks while keeping broad coverage.
- Keep the result catalogue dynamic; do not replace it with a short hardcoded list.

**Dependency:** Stage 0 browser smoke tests.

## Stage 3 — Bilingual experience

- Localize navigation, categories, forms, profile headings, status and safety copy.
- Preserve search term and selected plant when switching languages.
- Show a clear unavailable-translation state without inventing translations. The profile can now preserve the selected plant and label source-language fallback; the page and most profile text still need localization.
- Have Tamil scientific terminology reviewed by a qualified source.

## Stage 4 — Admin and research review

- Build authenticated plant create/edit/publish flows.
- Add editors for anatomy, life-cycle stages, uses, preparations, cultivation, safety, sources, and image credits.
- Track per-fact source, confidence, review status, and language.
- Prevent duplicate taxa and ensure enrichment never overwrites reviewed facts.
- Verify all writes are protected by RLS and server-side validation.

**Dependency:** Stage 1 schema and policy audit.

## Stage 5 — Measured content coverage

- Query live table counts and compute verified profile coverage by section.
- Publish a coverage report with query date, definitions, and reproducible SQL.
- Separate GBIF indexed taxa from curated, reviewed encyclopedia profiles.
- Keep unavailable database measurements explicitly marked as unmeasured.
