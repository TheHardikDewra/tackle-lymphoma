# Contributing to Tackle Lymphoma

Thank you for being here. This project makes lymphoma knowledge and public lymphoma data easier to
find, check and use. Every fact carries its source, so anyone can verify it in a minute.

You do not need to be a doctor or a scientist to help. Many tasks need care more than training.

**Not medical advice.** Read [MEDICAL-DISCLAIMER.md](MEDICAL-DISCLAIMER.md) first. Nothing you add
may tell anyone what to do about their health.

---

## Contents

1. [Set up in five minutes](#set-up-in-five-minutes)
2. [The one rule: one claim, one citation](#the-one-rule-one-claim-one-citation)
3. [Add a fact](#add-a-fact)
4. [Turn a stub into a page](#turn-a-stub-into-a-page)
5. [Add an open question](#add-an-open-question)
6. [Add an analysis](#add-an-analysis)
7. [Add a dataset](#add-a-dataset)
8. [Add a translation](#add-a-translation)
9. [Fix or improve the site](#fix-or-improve-the-site)
10. [Writing rules](#writing-rules)
11. [Sources we do not accept](#sources-we-do-not-accept)
12. [Using AI tools](#using-ai-tools)
13. [How review works](#how-review-works)
14. [Licences and credit](#licences-and-credit)

---

## Set up in five minutes

You need [Node.js](https://nodejs.org/) 20 or newer. Analyses also need Python 3.10 or newer, with
the standard library only.

Get the code first: clone this repository, or download the zip from the site's Files page and unpack it.

```bash
cd tackle-lymphoma
npm ci
npm run validate        # schema and cross-reference checks, about a second
npm run build           # builds the site into dist/
npm run dev             # serves it at http://localhost:4321
```

Pick a task from [issues/GOOD-FIRST-ISSUES.md](issues/GOOD-FIRST-ISSUES.md). Open a GitHub issue
with its id in the title so two people do not do the same work.

---

## The one rule: one claim, one citation

Every fact in `data/` has a `sources` list. Each entry is a key from
[research/sources.json](research/sources.json), for example `who-haem5` or `chapuy-2018`.

```yaml
- text: Present in at least 95% of cases.
  sources:
    - who-haem5
```

**To cite a paper that is not in the list yet:**

1. Add one line to [research/sources.papers.txt](research/sources.papers.txt): a short key, the
   PubMed id, and a note. Lines look like this one, which is already in the file:

   ```
   fl-gep-risk-2019          30606786   # FL expression cohort with outcome, behind GEO GSE119214
   ```

2. Rebuild the ledger. The script asks PubMed for each id and writes the real title, journal, year
   and DOI. An id that does not resolve is reported and left out.

   ```bash
   python3 -I research/scripts/build_sources.py
   ```

3. Use the key in your fact.

**Databases and web pages** (registries, guidelines without a PubMed record, patient charities) go in
[research/sources.others.json](research/sources.others.json) with a URL and an access date.

The source must say what your fact says. A reviewer will open it and check.

---

## Add a fact

Subtype pages live in [data/subtypes/](data/subtypes/), one YAML file per entry. The
schema is [schema/subtype.schema.json](schema/subtype.schema.json).

Where each kind of fact goes:

| You found | Put it in |
|---|---|
| A rate, a count, an age | `epidemiology.facts` or `epidemiology.typical_age` |
| A gene, fusion, copy-number change or virus | `genetics` (with `kind`, `genes` and `frequency` if known) |
| How it is diagnosed, a marker | `diagnosis.facts` or `diagnosis.markers` |
| A guideline | `treatment.guidelines`: body, title, year, source key |
| A treatment finding from a paper | `treatment.facts` |
| Something nobody has found yet | `needs_contributor` |

Then run `npm run validate`. It checks the schema, every source key, every id and the writing rules.

**Corrections are as valuable as additions.** If a fact is wrong or out of date, fix it, cite the
newer source, and say what changed in the pull request.

---

## Turn a stub into a page

85 entities are stubs today: correct names and lineage, and a "needs a contributor" marker. To make
one a full page:

1. Open the WHO-HAEM5 paper (`who-haem5`, open access) at the section on your entity. For the ICC
   name, use the comparison papers `cmp-bcell-who-icc` and `cmp-tcell-who-icc`.
2. Write a `summary` of one or two plain sentences, with sources.
3. Add what is known, one cited fact per line: cell of origin, genetics, diagnosis markers.
4. Name at least one guideline (ESMO, EHA, NCCN or BSH) with its year. Check that it really covers
   the entity. If none exists, say so in the pull request.
5. Add public datasets and CIViC disease ids if any exist (see [Add a dataset](#add-a-dataset)).
6. Change `depth: stub` to `depth: full` and `review.status` to `draft`, and update
   `review.last_checked` to today.
7. Run `npm run validate`. A full page needs a summary, at least two cited facts, a named guideline
   and a patient resource.

Look at [data/subtypes/mantle-cell-lymphoma.yaml](data/subtypes/mantle-cell-lymphoma.yaml) for a
finished example.

---

## Add an open question

Questions live in [data/questions/](data/questions/), one file each, named `OQ-<number>.yaml`. The
schema is [schema/question.schema.json](schema/question.schema.json).

A good question:

- is really open, and you can show it with cited evidence;
- is written twice: once in plain words, once in the field's own terms;
- says why the answer matters to patients or to research;
- names exact public data that could move it (cBioPortal study ids, GDC projects, GEO series);
- has an honest difficulty: `student`, `researcher` or `lab`.

Write it as a question, never as a claim. "Do these two groups differ?" is fine. "These two groups
differ" is a claim and needs its own citation.

---

## Add an analysis

Analyses live in [analyses/](analyses/), one folder each, numbered: `analyses/03-short-name/`. Read
[analyses/README.md](analyses/README.md) first. Every analysis must:

- start from a question, ideally one in `data/questions/`;
- pin its data: exact study ids, API calls and the date they ran;
- save the raw API responses in `raw/` so it can rerun offline;
- produce its figures from code in the folder, never by hand;
- say the result in plain words, then its limits;
- call itself exploratory unless it has been peer reviewed.

Use the Python standard library where you can. If you need a package, pin it in a
`requirements.txt` inside your folder.

---

## Add a dataset

Every dataset id goes in [data/datasets.yaml](data/datasets.yaml) first, with its size on the day
you checked it. Then use the id on subtype pages and questions. `npm run validate:links` checks
every id against its own API and warns when a size has changed.

Only open or registered-access public data. Never patient records, never anything that could
identify a person.

---

## Add a translation

See [data/translations/README.md](data/translations/README.md). Translate meaning in plain words,
keep the facts unchanged, and ask a second speaker to review.

---

## Fix or improve the site

The site is a small static generator in [site/](site/) that reads the YAML files. No framework.
Run `npm run dev` and open the page you are working on. Design rules are in
[DESIGN.md](DESIGN.md): one blue accent, flat colours, light and dark themes, readable at every
screen width. Charts must read repo data and show a source line.

---

## Writing rules

- **Plain words, short sentences.** Explain a technical term the first time you use it.
- **Hedge what is uncertain.** "Was linked to", "may", "in one cohort". Never "proves".
- **Never advise.** Report what a source says. Never tell a reader what to take, try or avoid.
- **Never copy guideline text.** Name the guideline and paraphrase what its public abstract says.
- **Quote at most one sentence** from any source, in quotation marks, with its source.
- **Never copy figures** from papers. Make your own from public data, with code.
- **Label estimates.** If a number is an estimate or a projection, say so next to it.
- **Leave gaps empty.** An honest blank beats a plausible guess.
- **No em dashes or en dashes.** The validator rejects them. Use a comma, a hyphen or "to".

---

## Sources we do not accept

- Shadow libraries such as Sci-Hub or Anna's Archive, or any pirated copy of a paper.
- An AI tool's answer, summary or "citation". Cite the paper itself, after reading it.
- A press release when the paper or registry record exists.
- Wikipedia as the source of a fact. It can point you to the real source.

If you cannot reach a paper legally, use its PubMed abstract, an open copy on PubMed Central or
Europe PMC, or ask in your issue.

---

## Using AI tools

You may use AI tools to help you draft, translate or write code. You are responsible for every
line. Before you open a pull request:

- open every source you cite and check it says what your text says;
- check every number against the source, not against the tool's output;
- say in the pull request which tool you used and for what.

Pull requests with unchecked AI text, invented citations or citations that do not support the claim
are closed. See [MAINTAINERS.md](MAINTAINERS.md).

---

## How review works

Every pull request gets two checks:

1. **The validator.** `npm run validate` must pass. A reviewer runs it too.
2. **A person.** A reviewer opens each new source and checks it supports the claim, then reads the
   wording for plain language, hedging and advice.

Pages stay `draft` until someone other than the author has reviewed them. The full review rules,
including what gets closed without merging, are in [MAINTAINERS.md](MAINTAINERS.md).

Be kind in reviews. Some people here have lymphoma, or have lost someone to cancer. See the
[Code of Conduct](CODE_OF_CONDUCT.md).

---

## Licences and credit

- **Code** (scripts, site, analyses code) is under the [MIT licence](LICENSE).
- **Content and data** (everything in `data/`, `research/`, `issues/` and the analysis results and
  figures) is under [Creative Commons Attribution 4.0](LICENSE-CONTENT.txt).

By opening a pull request you agree that your contribution is released under these licences.

**Your name is your choice.** The contributors wall on the site is opt-in. To be on it, add yourself to
[data/contributors.json](data/contributors.json) in the same pull request, with any name you like and, if you
want, one link:

```json
{ "name": "The name you want shown", "url": "https://example.org/you", "since": "2027-01-15" }
```

Nobody is added without asking, nothing is read from the git history, and email addresses are not allowed.
Some people here have lymphoma, or care for someone who does, so staying unnamed is always fine.

To cite the project, use [CITATION.cff](CITATION.cff), and cite the original papers too.
