# Project Roadmap

## Stage 0 — Restore and verify production startup

**Status:** Startup and core runtime previously verified live. Recent source work adds synonym resolution, Tamil language-code handling, taxon-linked still-image selection, image attribution, and a Commons retry when the chosen image fails. Mocked card-image retry passed with attribution; the detail dialog now has the same retry path. Pages deployment and rendered live images still need verification.

- Confirm the GitHub Pages deployment includes the fixed `src/ui.js`.
- Confirm `initialise()` runs, the Supabase query succeeds, and published cards render.
- Re-test the `Mangifera amba` synonym after Pages deploys `e68e210`; verify accepted `Mangifera indica` appears.
- Test user-reported Tamil words not in the 35 local mappings; GBIF can only return Tamil common names it has indexed.
- Verify GBIF taxon-linked image selection, Commons retry after a broken card or dialog image, image-credit links, and the unavailable-image state on live profiles.
- Exercise English, Tamil, scientific-name GBIF searches, pagination, profile opening, and enrichment.
- Capture console and failed network requests.
- Add a lightweight automated syntax check and a browser smoke test after confirming the GitHub Pages workflow and preferred test runner.

**Dependency:** Pages deployment of the current main revision.

## Stage 1 — Database and migration audit

**Status:** Static migration review completed; live database schema/history unavailable.

- Obtain a read-only schema and row-count snapshot for `plants`, `plant_admins` (if present), `plant_sources`, uses, preparations, cultivation, anatomy, and life-cycle tables.
- Inspect policies, grants, functions, triggers, migration history, and reviewed flags.
- Document exact prerequisites and execution order.
- Prepare a forward-only migration that resolves dependency order without changing existing access semantics.
- Run it against a disposable Supabase project or restored schema before production.

**Dependency:** Read-only access to the configured Supabase project or a schema export. Do not apply guessed schema changes.

## Stage 2 — Search reliability and coverage

- Add tested matching for accepted names, synonyms, hybrids, common names, Tamil aliases, and spelling variants.
- Deduplicate results across pages and make loading/error states resilient to repeated submissions.
- Measure API behavior and rate limits for common search classes.
- Audit actual GBIF and Commons images for taxon match, attribution, licence, and chart/figure false positives.
- Add filters for botanical group and useful taxonomic ranks while keeping broad coverage.
- Keep the result catalogue dynamic; do not replace it with a short hardcoded list.

**Dependency:** Stage 0 browser smoke tests.

## Stage 3 — Bilingual experience

- Localize navigation, categories, forms, profile headings, status and safety copy.
- Preserve search term and selected plant when switching languages.
- Show a clear unavailable-translation state without inventing translations.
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
