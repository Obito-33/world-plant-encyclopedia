# Data Coverage

Last checked: 2026-12-05

This report separates source-code inventory from live database coverage. The configured Supabase project could not be queried during this audit, so database totals and review states are **not measured**.

| Measure | Observed value | Basis / limitation |
|---|---:|---|
| Published curated plant records | 5 | The live site reported “5 published plants loaded” during browser verification on 2026-12-05. |
| Accepted Plantae species discoverable through GBIF | Not measured | Search is query-dependent and currently restricts results to accepted `SPECIES`; no full indexed-taxa count was retrieved. |
| Local English/Tamil/common-name mappings | 37 | Static entries in `src/plant-names.js`; this is a resolver list, not catalogue coverage. |
| Starter anatomy profiles in the migration seed | 5 | Aloe Vera, Lotus, Neem, Rose, and Tulsi are defined in the migration. The seed joins against existing plant rows, so inserted-row count is unknown. |
| Starter anatomy records marked reviewed by the seed | 0 | New seed rows are inserted with `reviewed = false`; pre-existing rows may retain their prior review state. |
| Life-cycle stage rows | Not measured | The migration backfills from existing anatomy JSON and leaves existing conflicting rows unchanged. |
| Reviewed life-cycle stages | Not measured | Requires live database values; backfilled new rows are assigned `reviewed = false`. |
| Uses, preparations, and cultivation rows | Not measured | Table schemas exist in migrations; live contents were not accessible. |
| Safety fact coverage | Not measured | Safety notes exist on uses and preparations; no dedicated safety table or live counts were verified. |
| Source/reference coverage | Not measured | A `plant_sources` table and GBIF reference display path exist; live record counts and completeness are unknown. |
| Concurrent image lookups configured | 4 | Source-code cap in `src/images.js`; provider-side rate limits and live request behavior are not measured. |
| Images with creator/licence attribution | Not measured | Taxon-linked GBIF still-image selection, `photograph` title acceptance, confidence labels, and a mocked broken-image → Commons retry with attribution passed. Live image coverage, rendering, identification accuracy, and licence correctness remain unmeasured. |
| English/Tamil translated profiles | Not measured | Static name mapping has 37 entries, but profile translation completeness depends on live `translations` data. |

| JavaScript source validation | 8 modules | Latest checked `main` source: all 8 modules parse and relative imports resolve. This is not a runtime/browser test. |
| Automated browser/runtime checks | 0 verified | No Actions push runs/status checks were returned for the inspected revision; no browser test harness is present in the inspected files. |
| Taxonomic ranks searchable | 1 rank | Global search currently filters accepted species rank only. |
| Common-name disambiguation checked | 1 name family | Mock Banana search returns the accepted *Musa × paradisiaca* hybrid plus *M. acuminata* and *M. balbisiana* related taxa; this is one targeted mapping, not broad crop-name coverage. |

## Measurement needed

Run read-only count queries against the configured project after access is available. Count published plants separately from GBIF search results, and count a profile as verified only when its relevant source-backed data is present and its review flag is true. Include the query timestamp and definitions in any future totals.
