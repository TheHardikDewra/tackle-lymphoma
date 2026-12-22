# Good first issues

47 open tasks, each small enough for one pull request. Every one adds something this repo does not
have yet. Pick one, say so in a GitHub issue with its id in the title (for example
`GFI-034 Hand-check the trial results`), and read [CONTRIBUTING.md](../CONTRIBUTING.md) first.
Finished tasks move to the [last section](#done) and keep their number.

The rules that matter most:

- One claim, one citation. Every fact names a source key from `research/sources.json`.
- Never copy guideline or paper text. Paraphrase in plain words, at most one quoted sentence.
- Run `npm run validate` before you open the pull request. It must pass.
- Mark anything estimated as estimated. Leave a gap empty rather than guess.

Each issue lists the pages it touches, what to do, where to start and how you know it is done.

**Groups:** [Incidence](#incidence-gfi-001-to-gfi-010) ·
[Approvals](#approvals-gfi-011-to-gfi-015) ·
[B-cell stubs](#b-cell-stubs-gfi-017-to-gfi-026) ·
[T and NK-cell stubs](#t-and-nk-cell-stubs-gfi-027-to-gfi-033) ·
[Trials](#trials-gfi-034-to-gfi-036) ·
[Datasets and CIViC](#datasets-and-civic-gfi-037-to-gfi-040) ·
[Analyses](#analyses-gfi-041-and-gfi-042) ·
[Translations](#translations-gfi-043-and-gfi-044) ·
[Guidelines](#guidelines-gfi-045) ·
[Site](#site-gfi-046-to-gfi-048) ·
[Questions](#questions-gfi-049-and-gfi-050) ·
[Done](#done)

---

## Incidence (GFI-001 to GFI-010)

17 entries have a rate today: US rates for DLBCL, follicular lymphoma and CLL from SEER, and a UK registry
table (`hmrn-2015-subtypes`) for 16 types. What is still missing is other countries, regional splits, the
share of cases by cause, and the types those sources do not name. The best published US table is
`teras-2016-us-subtypes` (by WHO subtype); read it through your library or the publisher. Add numbers with
the table number and the years they describe.

### GFI-001 Add incidence for the large B-cell lymphomas

- **Pages:** `dlbcl-hgbl-myc-bcl2`, `pmbcl`, `primary-large-b-cell-lymphoma-immune-privileged-sites`
- **Do:** add one `epidemiology.facts` entry per page with the rate, the years it covers and the country.
- **Start from:** `teras-2016-us-subtypes`, or a registry paper from 2022 or later.
- **Done when:** each page has a cited incidence fact, and `npm run validate` passes.

### GFI-002 Add a follicular lymphoma rate from a third country

- **Pages:** `follicular-lymphoma`
- **Why:** the page has a US and a UK rate. One from another part of the world would show how much it varies.
- **Do:** find a registry paper from another country and add one `epidemiology.facts` entry with the rate and its years. Note whether the source still uses grades 1 to 3B.
- **Done when:** the page has a cited rate from a third country, and the validator passes.

### GFI-003 Add US incidence for mantle cell lymphoma, and the leukaemic non-nodal share

- **Pages:** `mantle-cell-lymphoma`, `leukaemic-non-nodal-mantle-cell-lymphoma`
- **Do:** add the US rate (the UK one is there), then look for a series that reports what share of cases are leukaemic non-nodal.
- **Start from:** `teras-2016-us-subtypes`.
- **Done when:** both pages carry cited facts. If no share is published, say so in the pull request.

### GFI-004 Add incidence for the marginal zone family and lymphoplasmacytic lymphoma

- **Pages:** `nodal-marginal-zone-lymphoma`, `splenic-marginal-zone-lymphoma`, `primary-cutaneous-marginal-zone-lymphoma`, `lymphoplasmacytic-lymphoma`, `malt-lymphoma`
- **Do:** one cited rate for each of the first four, which have none. MALT lymphoma has a UK rate, so add a split by organ there if a source gives one.
- **Done when:** the four pages have a rate, validator passes.

### GFI-005 Add a second source for nodular lymphocyte predominant Hodgkin lymphoma

- **Pages:** `nlphl`
- **Why:** SEER reports Hodgkin lymphoma as one group, so the only rate on the page comes from one UK region.
- **Do:** find a registry paper from another country that reports NLPHL on its own, and add its rate with its citation.
- **Done when:** the `nlphl` page carries a second cited rate.

### GFI-006 Add Burkitt lymphoma incidence by region, and the EBV-positive share

- **Pages:** `burkitt-lymphoma`
- **Why:** WHO-HAEM5 now splits Burkitt lymphoma by EBV status, so the share of EBV-positive cases per region is the number that matters.
- **Do:** one fact per region, each with its own source.
- **Done when:** at least three regions are covered, validator passes.

### GFI-007 Add incidence for the T-cell lymphomas

- **Pages:** `ptcl-nos`, `ntfhl-angioimmunoblastic`, `alcl-alk-positive`, `alcl-alk-negative`, `mycosis-fungoides`, `sezary-syndrome`, `hstcl`
- **Do:** `sezary-syndrome` and `hstcl` have no rate at all: start there. The other five have one UK rate, so add one from another country. For ALCL, split by ALK status and by child versus adult if the source does.
- **Done when:** each page that has a published figure carries it. List the ones with no source in the pull request.

### GFI-008 Add adult T-cell leukaemia/lymphoma incidence and HTLV-1 prevalence by region

- **Pages:** `atll`
- **Why:** the disease follows the virus, and the virus is concentrated in a few regions. OQ-020 depends on these numbers.
- **Do:** one row per region for incidence and one for HTLV-1 prevalence, each cited.
- **Done when:** at least Japan, the Caribbean and West Africa are covered.

### GFI-009 Add extranodal NK/T-cell lymphoma incidence by region

- **Pages:** `enktl`
- **Do:** one cited figure per region where a registry reports it.
- **Done when:** at least three regions are covered, validator passes.

### GFI-010 Add transformation rates per entity

- **Pages:** `transformation-of-indolent-b-cell-lymphoma`
- **Do:** one fact per entity (follicular lymphoma, marginal zone lymphoma, CLL/SLL, lymphoplasmacytic lymphoma) with the rate, the follow-up time and the source.
- **Done when:** four cited facts, validator passes.

---

## Approvals (GFI-011 to GFI-015)

`data/approvals/` holds current US labels (openFDA) and EU authorisations (EMA). What it cannot show
is the date each lymphoma indication was added, because neither API has that field. These issues fill
that in by hand, from dated FDA documents.

### GFI-011 Record each Yescarta indication date

- **Pages:** `dlbcl-nos`, `follicular-lymphoma`, and a new file `data/approvals/us-indication-dates.yaml`
- **Why:** the research counted 18 dated approval letters for Yescarta alone. Each indication date is a small, checkable fact.
- **Do:** read the letters on the FDA product page (`fda-cell-gene-therapy`). Add one row per indication: product, indication in plain words, date, letter URL.
- **Done when:** every lymphoma indication on the current label has a dated row.

### GFI-012 Record each Breyanzi indication date

- **Do:** same as GFI-011, for Breyanzi (lisocabtagene maraleucel).
- **Done when:** every lymphoma indication on the current label has a dated row.

### GFI-013 Record each Kymriah and Tecartus indication date

- **Do:** same as GFI-011, for Kymriah (tisagenlecleucel) and Tecartus (brexucabtagene autoleucel).
- **Done when:** both products are covered.

### GFI-015 Find the US status of odronextamab and valemetostat

- **Why:** both returned no Drugs@FDA record on 21 Dec 2026. That may mean no US approval, a different spelling or a different centre. Today the repo says nothing rather than guess.
- **Do:** check Drugs@FDA, the FDA biologics pages and FDA press releases. Record what you find with links, including "not approved in the US as of" a date.
- **Done when:** both drugs have a cited status in `research/raw/` and the approvals refresh picks it up.

---

## B-cell stubs (GFI-017 to GFI-026)

Each of these entities has a stub page with correct names and lineage. Turning one into a full page
means adding, with citations: a summary, cell of origin, the genetic changes WHO-HAEM5 names,
diagnosis markers, at least one named guideline, a trial count if one exists, and public datasets.
Start from the WHO-HAEM5 section on the entity (`who-haem5`, open access) and the B-cell comparison
(`cmp-bcell-who-icc`). Change `depth` to `full` and `review.status` to `draft`.

### GFI-017 Full page: T-cell/histiocyte-rich large B-cell lymphoma

- **Page:** `thrlbcl`. Note the overlap with pattern E of NLPHL, which WHO-HAEM5 calls hard to separate on a small biopsy.

### GFI-018 Full page: plasmablastic lymphoma

- **Page:** `plasmablastic-lymphoma`. A trial count already exists (`plasmablastic-lymphoma` in the trials file) and CIViC lists the disease with no evidence items.

### GFI-019 Full page: primary effusion lymphoma

- **Page:** `primary-effusion-lymphoma`. A trial count already exists. Explain how it differs from the new fluid overload-associated large B-cell lymphoma.

### GFI-020 Full page: primary cutaneous DLBCL, leg type

- **Page:** `primary-cutaneous-dlbcl-leg-type`. Link it to the skin lymphoma guidelines already in the repo (`esmo-cutaneous-2018`, `nccn-cutaneous-2020`) only if they cover it; check first.

### GFI-021 Full page: EBV-positive diffuse large B-cell lymphoma

- **Page:** `ebv-positive-dlbcl`. Note the ICC adds NOS to the name.

### GFI-023 Full page: mediastinal grey zone lymphoma

- **Page:** `mediastinal-grey-zone-lymphoma`. Explain the new mediastinum-only rule and link to `pmbcl` and `classic-hodgkin-lymphoma`.

### GFI-024 Full pages: duodenal-type and paediatric-type follicular lymphoma

- **Pages:** `duodenal-type-follicular-lymphoma`, `paediatric-type-follicular-lymphoma`. OQ-031 asks why the paediatric-type lymphomas are so slow-growing; cite what is known.

### GFI-025 Full page: high-grade B-cell lymphoma with 11q aberrations

- **Page:** `hgbl-11q`. Note the ICC calls it large B-cell lymphoma with 11q aberration and keeps it provisional.

### GFI-026 Full page: monoclonal B-cell lymphocytosis

- **Page:** `monoclonal-b-cell-lymphocytosis`. The stub already cites the three subtypes. Add what is known about progression to CLL, and link OQ-029.

---

## T and NK-cell stubs (GFI-027 to GFI-033)

Same task as the B-cell stubs. Start from `who-haem5` and the T-cell comparison (`cmp-tcell-who-icc`).
The T-cell guidelines already in the repo (`esmo-eha-ptcl-2025`, `bsh-tcell-2022`, `nccn-tcell-2022`)
may cover some of these; check each before you list it.

### GFI-027 Full page: breast implant-associated ALCL

- **Page:** `bia-alcl`. The stub cites the outcome and JAK-STAT features. Add diagnosis markers and any registry figure.

### GFI-028 Full pages: EATL and MEITL

- **Pages:** `eatl`, `meitl`. Explain how the two intestinal T-cell lymphomas differ, with citations.

### GFI-029 Full page: T-prolymphocytic leukaemia

- **Page:** `t-prolymphocytic-leukaemia`

### GFI-030 Full page: T-large granular lymphocytic leukaemia

- **Page:** `t-lgl-leukaemia`. STAT3 mutation status is a good first fact to look for.

### GFI-031 Full page: subcutaneous panniculitis-like T-cell lymphoma

- **Page:** `subcutaneous-panniculitis-like-tcl`

### GFI-032 Full pages: nodal TFH cell lymphoma, follicular-type and NOS

- **Pages:** `ntfhl-follicular`, `ntfhl-nos`. Reuse the shared TFH facts from `ntfhl-angioimmunoblastic` and add what is specific to each.

### GFI-033 Full pages: lymphomatoid papulosis and primary cutaneous ALCL

- **Pages:** `lymphomatoid-papulosis`, `primary-cutaneous-alcl`. Both sit in the primary cutaneous CD30-positive T-cell lymphoproliferative disorders.

---

## Trials (GFI-034 to GFI-036)

Trial counts come from `research/scripts/refresh_trials.py`, which records two numbers per subtype:
MeSH (precise, under-counts) and a quoted phrase (over-counts). Read "Why there are two trial
counts" in [the research notes](../research/RESEARCH.md#why-there-are-two-trial-counts-for-everything) first.

### GFI-034 Hand-check the adult T-cell leukaemia/lymphoma phrase results

- **Why:** on 21 Dec 2026 the MeSH count was 2 open studies and the phrase count 43, and the phrase results included T-ALL and B-ALL studies.
- **Do:** list the 43 NCT ids, open each, and mark it ATLL, not ATLL, or unclear. Save the list as `research/raw/atll-trial-check-<date>.csv`.
- **Done when:** the CSV is in, and the `atll` page note says how many of the 43 really recruit ATLL.

### GFI-035 Hand-check 20 peripheral T-cell lymphoma phrase results

- **Why:** MeSH gave 73 open studies and the phrase search 180. Which is closer to the truth?
- **Do:** take 20 studies that the phrase finds but MeSH does not. Classify each by hand. Save as `research/raw/ptcl-trial-check-<date>.csv`.
- **Done when:** the CSV is in and the result is summarised on the `ptcl-nos` page with the sample size.

### GFI-036 Add trial counts for six more entities

- **Entities:** transformed lymphoma, hairy cell leukaemia, breast implant-associated ALCL, EATL, T-prolymphocytic leukaemia, subcutaneous panniculitis-like T-cell lymphoma.
- **Do:** add each to `research/scripts/refresh_trials.py` with a MeSH term if one exists and a quoted phrase. Rerun it and add `trials.registry_key` to each page.
- **Done when:** the six pages show counts and the validator passes.

---

## Datasets and CIViC (GFI-037 to GFI-040)

Every dataset id lives in `data/datasets.yaml` first, then on pages. `npm run validate:links` checks
each id against its own API.

### GFI-037 Find public datasets for under-covered B-cell entities

- **Pages:** `mantle-cell-lymphoma` (cohorts with outcome), `follicular-lymphoma` (mutations with outcome), `lymphoplasmacytic-lymphoma`, `pmbcl`, `splenic-marginal-zone-lymphoma`, `nlphl`, `leukaemic-non-nodal-mantle-cell-lymphoma`, `cll-sll` (MBL sequencing)
- **Do:** search cBioPortal, the GDC and GEO. For each real dataset add an entry to `data/datasets.yaml` with its size on the day you checked, then list it on the page.
- **Done when:** at least three new verified ids, and `npm run validate:links` passes.

### GFI-038 Find public mutation datasets for T-cell lymphomas

- **Pages:** `ptcl-nos`, `ntfhl-angioimmunoblastic`, `alcl-alk-positive`, `alcl-alk-negative`, `enktl`, `hstcl`, `atll`
- **Why:** cBioPortal has no dedicated cohort for most of these. The only GDC project is `RC-PTCL`.
- **Do:** same as GFI-037.
- **Done when:** at least two new verified ids, or a pull request note listing where you looked and found nothing.

### GFI-039 Curate one CIViC evidence item for angioimmunoblastic-type lymphoma

- **Why:** CIViC disease 3242 had 0 evidence items on 21 Dec 2026, although TET2, DNMT3A, RHOA and IDH2 changes are well described. CIViC is CC0, so your work helps everyone.
- **Do:** with your own CIViC account, submit one evidence item from a peer-reviewed paper. Link the CIViC submission in your pull request and update the count note on `ntfhl-angioimmunoblastic` once it is accepted.
- **Done when:** the CIViC item is accepted.

### GFI-040 Make validate:links compare GEO sample counts

- **Why:** `scripts/validate.mjs --links` checks cBioPortal and GDC sizes but only checks that GEO ids exist.
- **Do:** use the Entrez esummary call (`db=gds`) to read `n_samples` and warn when it differs from `data/datasets.yaml`. Keep to 3 requests a second.
- **Done when:** a changed GEO size prints a warning.

---

## Analyses (GFI-041 and GFI-042)

Read `analyses/README.md` first. Every analysis is exploratory, pins its data, saves its raw API
responses and says its limits.

### GFI-041 Repeat analysis 01 for follicular lymphoma

- **Do:** copy `analyses/01-mutation-frequencies` to `analyses/03-fl-mutation-frequencies` and point Part A at follicular lymphoma cohorts (start with `mbn_mdacc_2013` filtered to FL and `nhl_bcgsc_2013`).
- **Done when:** the README states the question, method, result and limits, and `python3 -I analysis.py --offline` reproduces the figures.

### GFI-042 Compare trial locations with where lymphoma occurs

- **Question:** OQ-024.
- **Do:** use `analyses/02-trial-landscape/raw/` for trial countries and `data/epidemiology.yaml` for regional burden. Map countries to the GLOBOCAN regions and compare open trials per 1,000 new cases by region.
- **Done when:** a new analysis folder with code, figure, plain-language result and limits.

---

## Translations (GFI-043 and GFI-044)

Translations live in `data/translations/<language>/<slug>.yaml` (schema:
`schema/translation.schema.json`). Translate meaning, keep every source key, and ask a second
speaker to review.

### GFI-043 Hindi translation of the DLBCL summary

- **Page:** `dlbcl-nos`. Translate `summary` and `cell_of_origin` into plain Hindi.
- **Done when:** `data/translations/hi/dlbcl-nos.yaml` passes the validator and names a reviewer.

### GFI-044 Spanish translations for five summaries

- **Pages:** `dlbcl-nos`, `follicular-lymphoma`, `cll-sll`, `classic-hodgkin-lymphoma`, `mantle-cell-lymphoma`
- **Done when:** five files in `data/translations/es/`, validator passes, a reviewer is named.

---

## Guidelines (GFI-045)

### GFI-045 Name the guideline for ten stub entities

- **Entities:** plasmablastic lymphoma, primary effusion lymphoma, primary cutaneous DLBCL leg type, THRLBCL, EBV-positive DLBCL, breast implant-associated ALCL, EATL, MEITL, T-prolymphocytic leukaemia, subcutaneous panniculitis-like T-cell lymphoma.
- **Do:** for each, find a current ESMO, EHA, NCCN or BSH guideline (or say none exists). Add its PubMed id to `research/sources.papers.txt`, rebuild `research/sources.json`, and add a `treatment.guidelines` row with body, title and year. Never copy guideline text.
- **Done when:** each of the ten has a guideline row or a note that none was found.

---

## Site (GFI-046 to GFI-048)

The site is a small static generator in `site/`. Run `npm run build` and `npm run dev`.

### GFI-046 Add a CSV download to every chart

- **Do:** each chart already reads repo data. Add a "Download the data (CSV)" link under it that serves the same rows.
- **Done when:** every chart on the home page and the analysis pages has a working CSV link.

### GFI-047 Add a print stylesheet for subtype pages

- **Do:** a `@media print` block that hides navigation, prints link URLs after link text and keeps each fact with its citation.
- **Done when:** a subtype page prints cleanly on A4 and US Letter.

### GFI-048 Screen reader check of the classification map

- **Do:** test the map with VoiceOver or NVDA. Fix anything that is not announced, then write what you tested in the pull request.
- **Done when:** a screen reader user can filter the map and reach every subtype page.

---

## Questions (GFI-049 and GFI-050)

### GFI-049 Propose one new open question from a recent review

- **Do:** read one peer-reviewed lymphoma review from 2025 or 2026. Turn one open problem it names into `data/questions/OQ-033.yaml`, following `schema/question.schema.json`, with exact public dataset ids that could test it.
- **Done when:** the validator passes and the question is hedged (a question, never a claim).

### GFI-050 Bring OQ-009 up to date

- **Question:** OQ-009, on the order of CAR T-cells and bispecific antibodies in relapsed large B-cell lymphoma.
- **Do:** find one 2026 paper that adds evidence. Add it to the sources list and summarise it in one plain sentence in `evidence_so_far`.
- **Done when:** the validator passes.

---

## Done

Finished tasks, kept so their numbers stay valid.

### GFI-014 Vorinostat, bexarotene and more on the skin lymphoma pages

- **Pages:** `mycosis-fungoides`, `sezary-syndrome`
- **Done:** the drug list now holds vorinostat, bexarotene, mechlorethamine, methotrexate, mogamulizumab, romidepsin, brentuximab vedotin and denileukin diftitox, and the label matcher reads every current US label, so a new skin lymphoma medicine is picked up on its own.

### GFI-016 Withdrawn US approvals listed apart

- **Done:** `data/approvals/us-withdrawn.json` holds every lymphoma approval the FDA has withdrawn that we found, each with its notice: Tazverik, Aliqopa, Imbruvica's mantle cell and marginal zone uses, Ukoniq, Zydelig's two uses, Istodax's PTCL use, Copiktra's follicular lymphoma use and Bexxar. The refresh script keeps those out of the current list and reads the title of every FDA withdrawal notice since 1995, by brand and by ingredient. Each affected page shows them under "Approvals the FDA has withdrawn".

### GFI-022 Full page: hairy cell leukaemia

- **Page:** `hairy-cell-leukaemia`
- **Done:** a full page with incidence, genetics, markers, three guidelines and two GEO datasets. A trial count is still missing and is listed on the page.
