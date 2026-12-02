# Faro: audit implementation

This ledger tracks the requested audit improvements and the evidence needed before each production release. A stage is complete only after implementation, independent review, regression checks and a production smoke check. Existing historical data must remain auditable. Unknown facts must remain unknown.

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | Correct contract aggregate/average; exact grant and call evidence; unbounded valid page navigation | Live `e7fc2b9`; arithmetic, unrelated grant and page 401 checked |
| 2 | Neutral amount patterns; explicit contract type/value provenance; political identity/date/public-ownership uncertainty; contextual low-capital/statistical signals | Live `b85ac20`; six affected routes checked. Historic detector rebuilds remain separate |
| 2a | Restore distinct official grant identifiers, recalculate totals and preserve source aliases and observations | Reviewed `ea564e1`; isolated migration and totals/integrity validation passed; dependent detectors rebuilt and validated; live in `7f80915` |
| 3 | Deduplicated entity/authority/period investigation queue; independent signal families; evidence quality distinct from heuristic priority; review notes/status and versioned exports | Reviewed `98ca2ff` + corporate/export safeguards `618beec`; live in `7f80915`; materialization and independent integrity checks passed |
| 4 | Complete beneficiary/authority profiles; compact mobile navigation and progressive filters; active chips; coverage, aliases and data/build versions | Profiles reviewed `618beec`, exact authorities `1b47093`; navigation/mobile/quality UI and chart drilldowns live in `7f80915`; 320/390 px, keyboard and contrast checks passed |
| 5 | Official BDNS reconciliation preserving historical snapshots; validated ownership and PLACSP enrichment; verified political terms; source coverage and failure reporting | Bounded capture `14d3de6`, reconciliation/UI `618beec` reviewed; six official captures validated and published in `7f80915`. PLACSP/terms availability below |
| 6 | OCI authorisations, sanctions dates/scope and call documents where publicly retrievable; optional financial accounts with availability reporting | OCI/sanctions/document metadata adapters and readers reviewed; 644 OCI records, four sanctions and call metadata captured in staging. Financial non-coverage is explicit |
| 7 | Repeated similar minor awards; persistent single bidder relative to comparable peers; confirmed extinction; programme share changes; independent convergence | Producers executed, independently validated and live in `7f80915`; eligibility coverage published. Unknown identity, succession and legal scope stay verification work. CPV and peer case/export presentation reviewed |

## Remaining before closing this audit

- [x] Finish dependent detector rebuilds, exact authority aggregates, case materialization and production promotion; validate real affected profiles and routes.
- [x] Run reviewed official adapters against live endpoints on staging and verify request-scoped coverage, reconciliation, snapshots and UI (31 current corporate grants, one call, four sanctions, 10,084 inventory observations and 644 authorisations).
- [x] Implement compact mobile navigation/filters, chart drilldowns, methodology and separate data-quality views. Staged 320/390 px checks passed without horizontal overflow, with labelled filters and 44 px navigation/theme targets; final live 320 px smoke also passed.
- [x] Implement and review repeated similar-object episodes, strict CPV windows, peer comparisons, programme share changes, bounded registry recovery and sanction interval checks, with eligibility coverage and positive/negative fixtures.
- [x] Complete staged additive execution and independent source/count checks. CPV and peer case/export presentation is implemented and reviewed; legacy data remains ineligible for those producers.
- [x] Preserve CPV, bid counts, deadlines, award-value basis and amendments in the reviewed fresh importer; blocked PLACSP refresh means these detectors remain unevaluated on legacy data.
- [x] Expose dated inventory observations and complete BORME alias-aware rematching/reconciliation; current snapshots do not establish earlier ownership or uninterrupted appointments. Baseline-to-final audit: 8,591 gained, 344 lost, 0 changed registry, 94 changed details, 0 contradictory NIFs; independent gained/lost/changed samples reviewed; the comparison covers all changes since the baseline, not just aliases.
- [x] Implement deterministic stratified flagged/unflagged review exports and documented local outcomes. Precision and recall remain **unmeasured** until adjudicated labels exist; unflagged is not a truth label.
- [x] Expose financial-account non-coverage and test official-term access limitations without inventing accounts, dates or eligibility.

Validated restoration: 3,794,474 distinct grant IDs / 3,810,368 source observations, zero substantive same-ID conflicts. Cash grants: 2,953,663 records, €78,910,381,691.66 awarded; guarantees: 825,892 records, €93,701,575,559.68 nominal. These are recorded awards and nominal guarantees, not proof of payment.

## Release requirements

- Arithmetic, evidence scoping and pagination have meaningful regression fixtures.
- Old databases remain usable; new fields do not convert unknown historic values into verified facts.
- Evidence retains underlying source identifiers; sampled links never define the complete population.
- Public review state is local to the browser unless authenticated shared storage is implemented.
- New ingestion is described as validated only after checking real official responses. A missing source or unavailable field is exposed rather than fabricated.
- Each release records its reviewed commit, tests and live checks in the delivery report.

## Known data limitations to address

- Historic grants cover a different interval from calls; 2022 is partial. Territory describes granting authority, not beneficiary residence.
- Historical de minimis eligibility, scheme and undertaking aggregation are not established by an amount pattern.
- Existing procurement ingestion is restricted to grant beneficiaries and is not a complete procurement monitor.
- BORME name matches, unknown appointments/cessations, unverified public ownership and corporate reorganisations require distinct uncertainty labels.
- Legal form, shared director/address, capital ratios, direct-award procedure, calendar proximity and numerical distributions alone do not establish wrongdoing.
- Financial records and external registers have their own publication, coverage and effective-date limits.

## Detailed acceptance backlog

- Preserve full underlying grant/contract identifiers while rendering bounded samples.
- Preserve distinct source grant IDs even when their beneficiary, call, date, instrument and amount coincide; expose suspected duplicates instead of silently hiding them.
- Canonical beneficiary names use a documented source policy and preserve all aliases; a local branch name must not imply that all NIF-wide funding belongs to that branch.
- Beneficiary profiles surface every attributable detector, including repeated-amount patterns, while authority-only statistics remain authority context.
- Authority profiles expose programmes, financing concentration and source coverage.
- Cases disclose their entity, authority, period, distinct evidence, contextual signals, review reason and amount semantics; money is not double-counted across detectors.
- Case filters include detector and review state; browser-local notes support saved, explained and identity-mismatch states, with versioned evidence export.
- Navigation groups overview, exploration, investigations and methodology. Mobile filters collapse progressively, show active chips and keep the first result near the viewport.
- Charts drill into their represented scope; data quality has a separate review queue.
- Statistical cohorts disclose adequacy and programme/seasonality limitations; partial 2022 and calendar-window limits remain visible.
- Fresh-source reconciliation stores retrieval time, official identifiers, raw response hash and source URL alongside its effective dates; historical and current names and authorities remain distinguishable.
- PLACSP enrichment preserves actual contract type, CPV, bid count, deadlines, award amounts and amendments, plus missingness and collection population.
- OCI authorisations, sanctions, verified terms and ownership never establish identity or historical applicability solely from a name or a current record.

## Validated source inputs for the next ingestion stage

- Official BDNS API returned call 498146, document metadata and four sanction records. Preserve official grant ID, internal call ID and BDNS call number as different fields. A current authority name must not replace its historical name.
- INVENTE public SOAP returned 4,789 current entities and 5,295 entities at 2020-12-31. Snapshot/entity code is the primary key; NIF can be blank or repeated. An entity's appearance does not supply an ownership percentage or prove continuity between snapshots.
- OCI's official export returned 644 authorisation records. It contains names and dated roles/activities, without a unique person identifier. Authorisation is not misconduct, and name matches require identity review.
- The current municipal officeholder service was under maintenance and the tested 2023 election download returned HTTP 403. No verified 2023 term dates have been ingested from those responses.
- Live PLACSP archive attempts encountered a TLS trust error locally and connection resets from the server. No refreshed CPV/bid-count coverage is claimed. Existing procurement rows can still support descriptive short-window leads, with missing provenance disclosed.
- Official current-grant API validation returned December 2026 grants from a feed reporting 32,308,108 records. The bounded observations remain separate from historical aggregates and incomplete-year statistical cohorts. The staged 50-row request retained 31 corporate grant observations.
- The six source captures and additive outputs have been validated in staging. They are now published in production; none of these bounded captures makes a complete source population.

## Production runbook

- The service runs an immutable archive in `/opt/faro-releases/<sha>`. `/etc/systemd/system/faro.service.d/release.conf` selects the release; `db.conf` selects `BDNS_DB`. Pulling Git in `/opt/faro` no longer changes the running application.
- Build the pinned archive without an external `data` directory symlink: Turbopack's CSS scanner follows that link outside its roots. Add a pipeline data link only after the build succeeds. Application reads use the explicit `BDNS_DB` path.
- Supply the same full commit as `FARO_BUILD_SHA` at build and runtime. Rebuild and validate on an isolated SQLite copy, with a single writer. Use SQLite backup for a WAL database, never copy only its main file while it is being written.
- Base rebuild order: preserve legacy minor context; rebuild all BDNS detectors; rebuild grant/contract joins; restore the explicitly unverified legacy minor context; rebuild BORME matching and dependent political/trajectory modules. Exact aliases and source IDs must already be installed.
- Once the base is validated, set its nonempty `detector_generation` once and `detectors_stale=0`. Run source-scoped additive detectors and their revision capture, then coverage, cases, and optional calibration. Changing the base generation afterwards invalidates the derived materializations.
- Smoke-test the pinned release against the staged database before changing service overrides. Save the prior `release.conf` and `db.conf`, update both for the reviewed deployment, reload systemd and restart `faro`, then verify external responses and actual evidence examples.
- The immutable initial backup is `/opt/faro-deployments/20261202-baseline`. Previous release overrides are also retained per deployment. Rollback restores the paired previous release and database overrides, reloads systemd and restarts the service; do not modify the baseline in place.
- Live application: `7f8091598ca666077a844382ab46e8288ec4df05`; `BDNS_DB=/opt/faro-deployments/distinct-source-records/bdns.sqlite`. Cutover verified 2026-12-02 at 11:39 UTC. Paired rollback overrides: `/opt/faro-deployments/7f80915-production`. Documentation-only commits after this revision do not change the running application.

## Staged additive acceptance (2026-12-02)

- 3,914 procurement episodes preserve 7,340 original windows, 39,774 window memberships and 24,549 unique episode references. Independent validation found no missing references, incorrect dates or windows exceeding 90 days. A merged episode may span longer.
- 63 observed programme-share changes from 101,107 eligible beneficiary pairs preserve 362 grant references; independent checks found no mismatched beneficiary, call, year, instrument, amount or denominator.
- All 22 selected BORME documents were fetched and their hashes independently verified. None of 25 selected associations established the exact NIF/act evidence required for an extinction lead. This was bounded source verification, not a comprehensive registry clearance.
- Four captured sanction intervals begin in March 2024, with zero overlaps in the historical grant snapshot. Legal scope is not inferred.
- Current municipal service: maintenance response; two election-source checks: HTTP 403. No term dates inferred. Legacy procurement lacks the documented enriched fields needed to evaluate CPV or peer detectors.
- Final case materialization produced 63,075 cases: 52,141 requiring source verification and 10,934 descriptive context, with zero high/normal-priority cases. They retain 149,990 unique grant references across 58,394 grant cases. Independent amount, count, authority, NIF, date and reference checks passed. The calibration export contains 2,834 review rows across 436 strata (2,634 flagged and 200 unflagged), from 2,953,576 eligible grant records. Flags and provenance were independently checked; no precision/recall estimate is claimed. Production acceptance passed; the calibration labels remain unadjudicated.

## Final staged interface checks

- Server builds passed through `f2962b7`; Python suite: 82 distinct tests, including exact result parity for indexed case construction. TypeScript, relevant lint and final coverage regression checks passed.
- At 320 px and 390 px, navigation and pagination fit without horizontal overflow; navigation and theme controls have 44 px targets. Filter inputs are labelled and theme switching works. Earlier keyboard and contrast checks passed.
- Pagination advances from 401 to 402. Grant 49468722 has no unrelated procurement crossing; call 498146 exposes its relevant evidence.
- Exact authority profiles expose 4,003 distinct authority tuples. Homepage amounts distinguish awarded cash from nominal guarantees, and chart links preserve instrument/year scope.
- The first case build was interrupted and rolled back after a view-expanded query plan scanned the grant corpus. Reviewed `7f80915` replaces it with source-first primary-key lookups and stage progress reporting; no detector rules or base generation changed. The optimized unique-grant stage completed in 3.8 seconds.
- Live application revision is `7f80915`. Staged local review status/notes persisted across reload, saved filtering worked, and a procurement case export retained complete references, windows, hashes and versions; temporary acceptance notes were removed.

## Production acceptance

The deployment lead verified the live Caddy endpoint and application at 11:39 UTC on 2026-12-02. `/fuentes` returned HTTP 200 and the exact application revision; the default verification queue showed 52,141 cases, beneficiary 232237 showed 13 attributable cases, and the live 320 px layout had no horizontal overflow. The prior release/database overrides are preserved together for rollback.

There are no qualified high/normal-priority cases in this generation. Source-verification candidates remain unverified, and the 2,834-row calibration sample has no adjudicated labels or measured precision/recall. Bulk PLACSP refresh remains blocked by the tested endpoint/network failures; verified current municipal terms remain unavailable from maintenance/403 responses. The enriched CPV/peer importers and projections are implemented and tested but not evaluated on the retained legacy procurement capture. Financial accounts were not incorporated or evaluated.
