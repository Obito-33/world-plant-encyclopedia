# World Plant Encyclopedia

A static botanical encyclopedia using Supabase for curated records and GBIF for dynamic taxonomic search.

## Current status

The JavaScript startup parse error in the profile renderer has been fixed on `main`. Check [PROJECT_AUDIT.md](PROJECT_AUDIT.md) for what was verified, [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md) for next stages, and [DATA_COVERAGE.md](DATA_COVERAGE.md) for measured and unmeasured coverage.

## Supabase prerequisites

The existing SQL migrations assume that `public.plants` and `public.is_plant_admin()` already exist. They are not defined by the current migration set. Do not run the migrations on a fresh or production database until its current schema and migration history have been inspected.

The anatomy migration references `public.plant_sources`, which is created by the knowledge-library migration. The knowledge-library migration must therefore run first, followed by anatomy, life-cycle stages, and source metadata, after confirming the base prerequisites. Review the RLS policies against the actual project before applying changes.

## Local / Pages hosting

Serve the repository root so `index.html`, `style.css`, and `src/` retain their relative paths. The site uses browser ES modules and calls Supabase, GBIF, Wikimedia Commons, Google Fonts, and Unsplash directly.

The Supabase publishable key in `src/config.js` is intended for browser use. Never place a service-role key or other private credential in frontend code.

## Current admin capability

The admin section supports Supabase sign-in, permission verification, and password recovery. It does not yet provide a content-management interface.
