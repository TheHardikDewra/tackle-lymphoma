# Tackle Lymphoma

An open, cited atlas of lymphoma and an open board of research questions, built so that anyone can help.

> Version 0.1.0, 22 December 2026. The site is open to everyone at <https://tackle-lymphoma.vercel.app>.
> Contributions are open on GitHub, through issues and pull requests. Nothing here is medical
> advice (see [Medical note](#medical-note)).

Three numbers from the data, all pulled on 21 December 2026:

- **247** open interventional trials for diffuse large B-cell lymphoma, and **5** for primary effusion
  lymphoma, counted the same way on the same day. A phrase search gives 311 and 4.
- **2 or 43.** Adult T-cell leukaemia/lymphoma has 2 open trials by its MeSH term and 43 by a phrase
  search. For rare lymphomas the counting method can matter more than the disease
  ([analysis 02](analyses/02-trial-landscape/)).
- CIViC holds curated evidence for lymphoma across 57 diseases, and **24 of them hold none at all**.

## What is here

| Path | What it holds |
|---|---|
| [`data/subtypes/`](data/subtypes/) | One file per lymphoid entity across the WHO-HAEM5 and ICC 2022 classifications, 111 in all (106 in WHO-HAEM5, plus 5 the ICC lists separately), with the ICC name where it differs. 27 are full, cited pages; 84 are stubs that ask for a contributor |
| [`data/questions/`](data/questions/) | 32 open research questions, hedged, each with the public datasets that could test it and a difficulty |
| [`data/datasets.yaml`](data/datasets.yaml) | 61 public datasets with exact ids: 21 cBioPortal studies, 6 GDC projects, 34 GEO series |
| [`data/epidemiology.yaml`](data/epidemiology.yaml), [`data/approvals/`](data/approvals/) | US, UK and world case numbers (estimates marked), US drug labels, EU authorisations, and the approvals the FDA has withdrawn |
| [`schema/`](schema/), [`scripts/validate.mjs`](scripts/validate.mjs) | JSON Schemas for every data file and the validator that checks them |
| [`analyses/`](analyses/) | Two reproducible analyses on public data, with the code that made every number and figure |
| [`issues/GOOD-FIRST-ISSUES.md`](issues/GOOD-FIRST-ISSUES.md) | 47 small, real first tasks, each with the pages to touch, where to start and how to check the result |
| [`research/`](research/) | The research notes, 158 verified sources (122 papers, 36 other), the entity list and raw API output |
| [`site/`](site/) | The static site generator: plain Node, no framework, no tracking |
| [`tests/`](tests/) | Site QA: layout, accessibility (axe, WCAG 2.2 AA), contrast, motion and links, at 320 to 1920 px in light and dark |
| [`CHANGELOG.md`](CHANGELOG.md) | What changed, in plain words, newest first |

## What this is

Lymphoma is not one disease. The 2022 WHO classification (WHO-HAEM5) and the 2022 International Consensus
Classification (ICC) together name more than a hundred lymphoid entities. What is known about each one is spread
across thousands of papers, guidelines, trial registries and data portals.

Tackle Lymphoma puts it in one place, in a form people and programs can both read:

- **A subtype atlas.** One file per entity: its names in both classifications, who gets it, its key genetic
  changes, how it is diagnosed, which treatments the public guidelines name, which medicines' labels name it, how
  many trials are open, and which public datasets hold it. Every fact has a citation.
- **An open questions board.** Real, unsolved research questions from recent papers, each with the evidence so far
  and the exact public datasets that could test it.
- **Reproducible analyses.** Small analyses on public data, with the code that made every figure.

## Why

Research moves faster when knowledge and data are open and easy to work on. The big resources already exist
(cBioPortal, CIViC, the NCI Genomic Data Commons, ClinicalTrials.gov, the patient charities). Tackle Lymphoma does not
copy them. It links them per subtype, adds the citations, and turns open questions into small tasks people can pick
up. See [`research/RESEARCH.md`](research/RESEARCH.md) for the landscape and the gap this fills.

## Run it

Node 20 or newer. The analyses need only Python 3 and its standard library.

```bash
npm ci                 # three small dependencies, plus Playwright for the QA suite
npx playwright install chromium   # once, only for npm run qa
npm run validate       # checks every data file against its schema and every cross-reference
npm run build          # writes the site to dist/
npm run dev            # serves dist/ at http://localhost:4321
npm run qa             # headless checks at 402, 1376 and 1440 in light and dark, plus wider screens
python3 -I analyses/01-mutation-frequencies/analysis.py --offline   # re-runs an analysis on its saved data
```

`npm run qa` takes a lock (`~/.local/state/qa-suite.lock`) so two browser suites never run at once on one
machine, and it keeps browsers muted. The build also packs every file of the project into one zip,
`dist/tackle-lymphoma.zip`, so anyone can take the whole thing from the site.

## How to help

Start with [`CONTRIBUTING.md`](CONTRIBUTING.md). Each contribution is meant to be small and real:

- add or fix one fact, with one citation;
- add one public dataset entry with its exact id;
- turn one stub into a page, one section at a time;
- add one open question, with its evidence and a dataset that could test it;
- add one analysis on public data, with its code.

[`MAINTAINERS.md`](MAINTAINERS.md) has the review rules: one claim needs one citation, no copied guideline text, no
AI-generated filler. Contributions are open on GitHub, through issues and pull requests.

## Sources

Only open, legal sources: PubMed and PubMed Central, Europe PMC, arXiv, bioRxiv and medRxiv, SEER, the IARC Global
Cancer Observatory (GLOBOCAN 2024), cBioPortal, the NCI Genomic Data Commons, GEO, CIViC, ClinicalTrials.gov,
Drugs@FDA, openFDA and DailyMed, and the EMA. Every source is listed in [`research/sources.json`](research/sources.json)
and on the site's sources page.

## Licences

- Code: [MIT](LICENSE).
- Content and data written for this project: [CC BY 4.0](LICENSE-CONTENT.txt). Please credit "Tackle Lymphoma
  contributors". [`CITATION.cff`](CITATION.cff) has the citation.
- Data pulled from other resources keeps its own terms (for example, CIViC is CC0 and SEER and GLOBOCAN have their
  own terms of use). Each data file names its source.

## Medical note

Tackle Lymphoma is for learning and research. It is not medical advice and does not replace a doctor. Treatment
names here are listed only as public guidelines name them, with the guideline and year. If you or someone you love
has lymphoma, please talk to a haematologist or oncologist, and see the patient groups listed on each subtype page.
The full note is in [`MEDICAL-DISCLAIMER.md`](MEDICAL-DISCLAIMER.md).

## Who is behind it

Volunteers, credited together as "Tackle Lymphoma contributors". [`MAINTAINERS.md`](MAINTAINERS.md) says how changes
are reviewed. People are named only when they ask to be (see
[Licences and credit](CONTRIBUTING.md#licences-and-credit)).
