# Faro: audit implementation

This ledger tracks the requested audit improvements and the evidence needed before each production release. A stage is complete only after implementation, independent review, regression checks and a production smoke check. Existing historical data must remain auditable. Unknown facts must remain unknown.

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | Correct contract aggregate/average; exact grant and call evidence; unbounded valid page navigation | Live `e7fc2b9`; arithmetic, unrelated grant and page 401 checked |
| 2 | Neutral amount patterns; explicit contract type/value provenance; political identity/date/public-ownership uncertainty; contextual low-capital/statistical signals | Live `b85ac20`; six affected routes checked. Historic detector rebuilds remain separate |
| 2a | Restore distinct official grant identifiers, recalculate totals and preserve source aliases and observations | Reviewed `ea564e1`; isolated migration and totals/integrity validation passed; dependent detectors rebuilding |
| 3 | Deduplicated entity/authority/period investigation queue; independent signal families; evidence quality distinct from heuristic priority; review notes/status and versioned exports | Reviewed `98ca2ff` + corporate/export safeguards `618beec`; staged materialization and live checks pending |
| 4 | Complete beneficiary/authority profiles; compact mobile navigation and progressive filters; active chips; coverage, aliases and data/build versions | Profiles reviewed `618beec`, exact authorities `1b47093`; navigation/mobile/quality UI in review |
| 5 | Official BDNS reconciliation preserving historical snapshots; validated ownership and PLACSP enrichment; verified political terms; source coverage and failure reporting | Bounded capture `14d3de6`, reconciliation/UI `618beec` reviewed; staged network capture pending. PLACSP/terms availability below |
| 6 | OCI authorisations, sanctions dates/scope and call documents where publicly retrievable; optional financial accounts with availability reporting | OCI/sanctions/document metadata adapters and readers reviewed; staged capture pending. Financial availability still to expose |
| 7 | Repeated similar minor awards; persistent single bidder relative to comparable peers; confirmed extinction; programme share changes; independent convergence | Pending |

## Remaining before closing this audit

- [ ] Finish staged dependent detector rebuilds, exact authority aggregates, case materialization and production promotion; validate real affected profiles and routes.
- [ ] Run reviewed official adapters against live endpoints on staging and verify request-scoped coverage, reconciliation, snapshots and UI.
- [ ] Finish compact mobile navigation/filters, chart drilldowns, methodology and separate data-quality views; verify at 390 px and desktop.
- [ ] Add repeated similar-object short-window procurement leads with explicit missing type/CPV/value provenance, plus the other new detectors with positive/negative fixtures and eligibility coverage.
- [ ] Preserve CPV, bid counts, deadlines, award-value basis and amendments when present; expose blocked refreshes and unevaluable detectors rather than zero findings.
- [ ] Complete source-backed ownership/date application and BORME alias-match reconciliation; current snapshots do not establish earlier ownership or uninterrupted appointments.
- [ ] Add deterministic stratified flagged/unflagged review exports and documented local outcomes. Precision and recall remain **unmeasured** until adjudicated labels exist; unflagged is not a truth label.
- [ ] Expose financial-account availability and outstanding official-term access limitations without inventing accounts, dates or eligibility.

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
- Official current-grant API validation returned December 2026 grants from a feed reporting 32,308,108 records. The bounded observations remain separate from historical aggregates and incomplete-year statistical cohorts.
- These are successful source validations, not a claim that production has ingested the sources or that any source population is complete.
