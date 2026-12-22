# Tackle Lymphoma: the research behind the atlas

How the atlas was researched, what already exists, the gap this project fills, how the two 2022
classifications differ, and what is still missing. First written 21 December 2026, updated
22 December 2026.

The facts about each subtype are not repeated here. They live in the data files, each with its source
([where every fact lives](#5-where-every-fact-lives)). Keys in `[square brackets]` point at entries in
[`sources.json`](sources.json); run `python3 -I research/scripts/build_sources.py --check` to confirm
that every one of them still resolves to the paper it claims to be.

**This is not medical advice.** Nothing in this repository tells anyone how to treat a person.
Treatments are named only as public guidelines and peer-reviewed papers name them, with the source.
See [MEDICAL-DISCLAIMER.md](../MEDICAL-DISCLAIMER.md).

---

## Contents

1. [How this research was done](#1-how-this-research-was-done)
2. [The landscape: what already exists](#2-the-landscape-what-already-exists)
3. [The gap this project fills](#3-the-gap-this-project-fills)
4. [The classification: WHO-HAEM5 and the ICC](#4-the-classification-who-haem5-and-the-icc)
5. [Where every fact lives](#5-where-every-fact-lives)
6. [Notes on method](#6-notes-on-method)
7. [What is missing, and who could fill it](#7-what-is-missing-and-who-could-fill-it)

---

## 1. How this research was done

### Sources used

Open and legal only: PubMed and PubMed Central, the Europe PMC REST API, SEER, the fact sheets of the
IARC Global Cancer Observatory, cBioPortal, the NCI Genomic Data Commons, GEO, CIViC, ClinicalTrials.gov
API v2, openFDA, the FDA's own product pages and Federal Register notices, the EMA medicines report, and
the WHO-HAEM5 and ICC classification papers.

### Sources deliberately not used

**No Anna's Archive. No Sci-Hub.** Pirated copies of papers would put a public, open-source project
at legal risk, and a project asking people to trust its citations cannot be built on files it has no
right to hold. Where a paper is paywalled, this repo cites it and holds no copy. See
[`raw/README.md`](raw/README.md) for exactly which files are kept and under which licence.

### Rules followed

- **One claim, one citation.** A sentence that states a fact names where it came from.
- **Every PMID is verified.** Each one was sent to the PubMed esummary API and checked against the
  title it was cited for. This caught two real errors during this work: a PMID remembered for a
  follicular lymphoma risk model resolved to a paper on sperm motility, and one remembered for a
  DLBCL sequencing cohort resolved to a Xenopus antibody protocol. Both were replaced with the
  correct records. This is why the rule exists.
- **Counts carry dates.** Trial counts, database counts and approval dates change. Every one of them
  is written with the day it was pulled and the script that pulled it.
- **Estimates are labelled.** SEER's figures for 2026 are projections and are called estimates here.
- **Quote almost nothing.** No paper is quoted beyond a sentence, no guideline text is copied, and
  no figure from any paper is reproduced. Charts in this project are drawn from data, by us.

### Scripts that can be run again

| Script | What it pulls | Output |
|---|---|---|
| `research/scripts/refresh_trials.py` | ClinicalTrials.gov API v2 counts per subtype | `raw/trials-<date>.json` |
| `research/scripts/refresh_civic.py` | CIViC evidence coverage for lymphoma | `raw/civic-lymphoma-<date>.json` |
| `research/scripts/refresh_fda.py` | First US approval per active ingredient | `raw/fda-approvals-<date>.json` |
| `scripts/refresh_approvals.py` | US labels, EU authorisations and FDA withdrawal notices | `../data/approvals/` |
| `research/scripts/build_sources.py` | PubMed metadata for every cited paper | `sources.json` |

---

## 2. The landscape: what already exists

Before deciding what to build, here is what is already there, what each one does well, and where it
stops. This matters: a new project that duplicates a working one wastes everyone's time.

| Resource | What it is | Where it stops |
|---|---|---|
| **[cBioPortal](https://www.cbioportal.org/)** | Open portal over published cancer genomics studies, with a real API | Genomics only. Of 556 studies, 24 hold lymphoid neoplasms (checked 21 Dec 2026). No epidemiology, no trials, no diagnosis, nothing for a patient's family |
| **[NCI Genomic Data Commons](https://portal.gdc.cancer.gov/)** | The US national store of cancer genomic data | 12 projects hold lymphoid cases. Raw data is controlled access through dbGaP. Built for researchers with institutional accounts |
| **[CIViC](https://civicdb.org/)** | Community-curated clinical interpretations of cancer variants, CC0 | Variant-level only, and lymphoma coverage is thin: 535 evidence items across 57 lymphoma diseases, 24 of which have none at all (21 Dec 2026) |
| **[OncoKB](https://www.oncokb.org/)** | Curated precision-oncology knowledge base | Not freely redistributable: academic licence and an API token. Cannot be mirrored or built on openly |
| **[LymphGen](https://llmpp.nih.gov/lymphgen/index.php)** | NCI tool that assigns a DLBCL genetic subtype | One subtype, one job. No surrounding context, no other lymphomas `[wright-2020-lymphgen]` |
| **[ClinicalTrials.gov](https://clinicaltrials.gov/)** | The trial registry, with a good open API | Searching it correctly is hard. A plain condition search for "Hodgkin Lymphoma" returns B-ALL and atopic dermatitis studies (checked 21 Dec 2026). Nothing maps trials to WHO-HAEM5 entities |
| **[SEER](https://seer.cancer.gov/)** | US cancer statistics, including Cancer Stat Facts pages | Public pages cover non-Hodgkin lymphoma, Hodgkin lymphoma, CLL, DLBCL and follicular lymphoma. Other subtypes need SEER\*Explorer, whose API requires a key |
| **[IARC Global Cancer Observatory](https://gco.iarc.who.int/today/)** | GLOBOCAN global estimates | Two lymphoma categories only: non-Hodgkin and Hodgkin. No subtypes. Numbers come as fact sheets, with no documented open API |
| **[Lymphoma Action](https://lymphoma-action.org.uk/)**, **[LRF](https://lymphoma.org/)**, **[Blood Cancer United](https://bloodcancerunited.org/)** | Patient charities with genuinely good plain-language information | Written for patients, not machine-readable, not citable per claim, and not linked to the data |
| **[Our World in Data](https://ourworldindata.org/cancer)** | Open, cited, beautifully presented global health data | Cancer as a whole. No lymphoma subtypes |
| **WHO-HAEM5 and the ICC** | The two 2022 classifications `[who-haem5]` `[icc-2022]` | Papers and books, not data. The ICC paper is not open access. Neither ships a machine-readable entity list |

### What the published literature already pools

Worth naming so we do not pretend to be first at anything: the **LEO Consortium** pools follicular
lymphoma outcome data `[pod24-leo-2025]`, the UK **Haematological Malignancy Research Network**
publishes population-based subtype statistics `[hmrn-2015-subtypes]` `[lacy-2020-hmrn]`, and
**DESCAR-T** and similar registries collect cell therapy outcomes `[cart-late-failure-2026]`. These
are real, serious efforts. They publish papers. They do not publish an open, per-entity, citable
dataset anyone can fork.

---

## 3. The gap this project fills

Put the landscape together and three holes show up, each of them measurable.

**1. No open, machine-readable list of lymphoma entities exists.**

WHO-HAEM5 and the ICC both came out in 2022 and they disagree. There is no open file anyone can
import that says: here is every entity, here is its name in each classification, here is its
lineage. This repo ships one: [`entities.json`](entities.json), 124 entries, 111 in scope, built
from the WHO-HAEM5 tables `[who-haem5]` and the two open-access comparisons
`[cmp-bcell-who-icc]` `[cmp-tcell-who-icc]`.

**2. The facts about each subtype are scattered across resources that do not know about each
other.**

To answer "what is mantle cell lymphoma, how common is it, which genes drive it, what is approved
for it, which trials are open, which public datasets hold it", a person today visits six sites and
reads four papers. Nothing joins them per entity. That join is the atlas.

**3. The thin parts are invisible, so nobody fixes them.**

Gaps that are not measured do not get filled. This research measured three of them:

- **Curated variant evidence is almost absent for most lymphomas.** CIViC holds 535 evidence items
  across 57 lymphoma diseases, and **24 of those diseases hold none at all** (21 Dec 2026,
  `raw/civic-lymphoma-2026-12-21.json`). The evidence that exists is concentrated in diffuse large
  B-cell lymphoma and B-lymphoblastic leukaemia/lymphoma.
- **Trials are wildly uneven across subtypes.** 247 interventional trials were open for diffuse
  large B-cell lymphoma (by MeSH term; 311 by phrase) and 2 for hepatosplenic T-cell lymphoma (by
  phrase, as it has no MeSH term) on the same day (21 Dec 2026, `raw/trials-2026-12-21.json`).
- **Registry coding hides whole diseases.** Adult T-cell leukaemia/lymphoma returned 2 open
  interventional studies under its exact MeSH term and 43 under a quoted phrase search, because
  NLM's MeSH tagging and the registry's own synonym expansion disagree. Anyone counting trials for
  this disease gets a different answer depending on which they use, and almost nobody says which
  they used.

**So the mission is narrow:** put what is known about lymphoma, and the public data behind it, in one open
place that is easy to cite and easy to work on, so research can use it. This project claims no cure, raises no
money and advises nobody.

---

## 4. The classification: WHO-HAEM5 and the ICC

### The two books

In 2022 two classifications of lymphoid tumours were published months apart:

- **WHO-HAEM5**, the 5th edition of the WHO Classification of Haematolymphoid Tumours, lymphoid
  neoplasms `[who-haem5]` (Alaggio et al., *Leukemia* 2022;36:1720-1748, CC BY 4.0).
- **The ICC**, the International Consensus Classification of Mature Lymphoid Neoplasms
  `[icc-2022]` (Campo et al., *Blood* 2022;140:1229-1253). Not open access, which is why this repo
  reads its entity names through two open-access side-by-side comparisons
  `[cmp-bcell-who-icc]` `[cmp-tcell-who-icc]`.

### The entity list

[`entities.json`](entities.json) holds the whole list: **124 entries in 28 families**, of which
**111 are in scope** for this atlas (106 in WHO-HAEM5 and 5 that only the ICC lists) and 13 are listed as context (plasma cell neoplasms and
stroma-derived tumours, which WHO-HAEM5 covers in the same paper but which are not lymphomas).
**26 get a full-depth page** in the first pass; the rest become cited stubs with a visible
"needs a contributor" marker.

### Where the two classifications disagree, and why it matters

These are not academic quarrels. A diagnosis name decides trial eligibility, registry coding and
sometimes reimbursement.

| Entity | WHO-HAEM5 | ICC 2022 |
|---|---|---|
| Nodular lymphocyte predominant Hodgkin lymphoma | Kept as Hodgkin lymphoma, explicitly so ongoing trials are not disrupted, while accepting that "nodular lymphocyte predominant B-cell lymphoma" is more accurate | Moved to the large B-cell lymphomas as **nodular lymphocyte predominant B-cell lymphoma** |
| B-cell prolymphocytic leukaemia | **Deleted**, split between mantle cell lymphoma, prolymphocytic progression of CLL, and the new splenic B-cell lymphoma/leukaemia with prominent nucleoli | **Kept** as an entity |
| MYC + BCL6 rearranged aggressive lymphoma | **Excluded** from the double-hit entity; classified as DLBCL NOS or HGBL NOS by morphology | Kept as a **provisional entity** |
| Primary cutaneous marginal zone disease | A **lymphoma** | A **lymphoproliferative disorder** |
| Testicular follicular lymphoma | Not an entity | A **distinct entity** |
| Fluid overload-associated large B-cell lymphoma | A **new entity** | Named **HHV8 and EBV-negative primary effusion-based lymphoma** (provisional) |
| Primary cutaneous peripheral T-cell lymphoma NOS, and EBV-positive nodal T- and NK-cell lymphoma | **New entities** | **Not included** |

Source for this table: `[who-haem5]`, `[cmp-bcell-who-icc]`, `[cmp-tcell-who-icc]`. The full
extracted tables are in [`raw/who-haem5-tables.txt`](raw/who-haem5-tables.txt) and
[`raw/icc-vs-who-tables.txt`](raw/icc-vs-who-tables.txt).

### The biggest changes WHO-HAEM5 made

- **Follicular lymphoma grading is no longer mandatory.** WHO-HAEM5 gives the reasons plainly: the
  size of a "high-power field" has changed over the years even at the same magnification, there is
  no consensus on the morphological spectrum of a centroblast, and outcomes for grades 1, 2 and 3A
  do not appear to differ meaningfully with modern therapy `[who-haem5]`.
- **Large B-cell lymphomas of immune-privileged sites** became one entity covering central nervous
  system, vitreoretinal and testicular primaries, on the grounds that they share an activated B-cell
  phenotype, concomitant MYD88 and CD79B mutations, and immune-evasion through loss of MHC class I
  and II and B2M `[who-haem5]`.
- **The nodal T-follicular helper cell lymphomas** became one family: angioimmunoblastic T-cell
  lymphoma, follicular T-cell lymphoma and PTCL with TFH phenotype are now nTFHL-AI, nTFHL-F and
  nTFHL-NOS `[who-haem5]`.
- **Burkitt lymphoma is split by EBV status**, not by geography, because EBV-positive and
  EBV-negative cases form discrete biological groups regardless of where the patient lives
  `[who-haem5]`.
- **Transformation of indolent B-cell lymphomas** got its own section for the first time
  `[who-haem5]`.

---

## 5. Where every fact lives

An earlier version of this file repeated the facts about each subtype. A second copy goes out of date
when the first one is corrected, so each fact now lives in one place, with its source next to it.

| Topic | The file | What to know |
|---|---|---|
| Facts per subtype | [`../data/subtypes/`](../data/subtypes/) | One file per entry. Every fact names its source keys |
| Case numbers, rates and survival | [`../data/epidemiology.yaml`](../data/epidemiology.yaml) | US estimates for 2026 from SEER, rates by type from SEER and one UK registry, world numbers from GLOBOCAN 2024 |
| US labels and EU authorisations | [`../data/approvals/`](../data/approvals/) | Which current labels name which entry, read from openFDA and the EMA |
| Approvals the FDA has withdrawn | [`../data/approvals/us-withdrawn.json`](../data/approvals/us-withdrawn.json) | Each with its Federal Register notice. A label file can stay online after the approval ends |
| First US approval of each medicine | [`raw/`](raw/), the `fda-approvals` file | For any use, not for lymphoma |
| Trial counts | [`raw/`](raw/), the `trials` file | Two counts per entry, with every API call |
| Curated variant evidence | [`raw/`](raw/), the `civic-lymphoma` file | 57 lymphoma diseases in CIViC |
| Public datasets | [`../data/datasets.yaml`](../data/datasets.yaml) | Exact ids, sizes and the entries each one covers |
| Open questions | [`../data/questions/`](../data/questions/) | One file per question, each hedged, with the data that could test it |
| Sources | [`sources.json`](sources.json) | Every paper and database, with its PubMed id, DOI or address |

---

## 6. Notes on method

### Why there are two trial counts for everything

The obvious method is wrong. A plain condition search (`query.cond=Hodgkin Lymphoma`) returned
1,113 open studies on 21 December 2026, and the first results included B-cell acute lymphoblastic
leukaemia and atopic dermatitis studies. The registry expands synonyms aggressively, and "Hodgkin"
matches "non-Hodgkin".

So two counts are recorded, both reproducible:

- **MeSH:** interventional studies NLM tagged with that exact MeSH term. Precise, but tagging lags,
  so new or rare entities are under-counted.
- **Phrase:** the registry's own condition search for a quoted phrase. Matches what a person sees on
  the website, but over-counts.

A trial can match several subtypes, so the counts do not add up to a total. Several entries have no MeSH
term of their own, so a standard registry pipeline cannot count them at all without special handling.
[Analysis 02](../analyses/02-trial-landscape/) works this out in full.

### What a first approval date does not say

Drugs@FDA has no structured field for the use of a medicine. A drug first approved for another disease
carries that earlier date. Rituximab's 1997 date is its first approval for any disease, not its date in a
particular lymphoma. Mapping each lymphoma use to its own date needs a person reading the dated FDA
approval letters, and that is written up as a set of tasks. CAR T-cell products are not in Drugs@FDA,
because a different FDA centre licenses them, so their dates were read from the FDA's product pages.

### Reading mutation counts from cBioPortal

One API call, proven on 21 December 2026, returns the number of altered and profiled cases per gene,
which is everything needed for an honest mutation frequency with a denominator:

```
POST https://www.cbioportal.org/api/mutated-genes/fetch
Content-Type: application/json
{"studyIds":["dlbcl_dfci_2018"]}
```

**A well-known cohort that is not there:** the NCI genetic-subtype cohort `[schmitz-2018]` is not in
cBioPortal. Its data lives in the GDC as `NCICCR-DLBCL` and in the paper's supplementary tables.

---

## 7. What is missing, and who could fill it

What this research could not finish, with the route for each. Most of these are tasks in
[`../issues/GOOD-FIRST-ISSUES.md`](../issues/GOOD-FIRST-ISSUES.md).

| Missing | Why | Route |
|---|---|---|
| **Incidence for most entries** | SEER's public pages cover three types, and the one open UK table covers 16 | Request a free SEER API key, or transcribe `[teras-2016-us-subtypes]` by hand with the citation, one subtype per pull request |
| **The date each lymphoma use was approved** | Drugs@FDA has no field for the use | Read the dated FDA approval letters per product. Yescarta alone has 18 of them; each is one small, real contribution |
| **Which of the two trial counts is right per subtype** | MeSH and phrase counts disagree, sometimes by 20-fold | Sample 20 studies per subtype and classify them by hand |
| **CIViC evidence for 24 lymphoma diseases** | Nobody has curated them | Curate upstream in CIViC, which is CC0, and link the evidence here |
| **Full pages for the 85 stubs** | Not written yet | One subtype at a time, one cited fact per line, reviewed before merge |
| **A review by a clinician** | No clinician has read the pages yet | Haematologists, oncologists and pathologists are welcome as reviewers. See [MAINTAINERS.md](../MAINTAINERS.md) |
| **Translations** | English only today | One page at a time, with a second speaker as reviewer |

---

*Last updated 22 December 2026. If something here is wrong, the source that proves it is all we need to fix it.*
