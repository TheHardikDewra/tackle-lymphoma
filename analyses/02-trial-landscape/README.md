# Analysis 02: open lymphoma trials, by subtype, phase, sponsor and country

**Status:** exploratory, first version, 21 December 2026. **Not medical advice:** a trial being open says nothing
about whether it suits anyone. Ask your own medical team. Code: MIT. Results and figures: CC BY 4.0.
**Open questions it serves:** [OQ-024](../../data/questions/OQ-024.yaml) and the trial-count task in
[GOOD-FIRST-ISSUES](../../issues/GOOD-FIRST-ISSUES.md).

## The question, in plain words

Where is the research effort going? For 24 kinds of lymphoma, how many interventional trials are open right now, at
which phase, who leads them, and where are they? And how much does the way you count change the answer?

## What we found

![Open trials per subtype, by phase](figures/fig1-open-trials-by-phase.svg)

- **1,030 different open interventional studies** match at least one of the 24 subtype searches. Counted per
  subtype they add up to 1,514, because one study can enrol several kinds of lymphoma.
- **The spread is more than 100-fold.** Diffuse large B-cell lymphoma has 247 open studies. Hepatosplenic T-cell
  lymphoma, adult T-cell leukaemia/lymphoma (by its MeSH term) and nodular lymphocyte predominant Hodgkin lymphoma
  have 2 each.
- **Most open studies are early or middle phase.** Of the 1,030: 443 phase 2, 179 phase 1, 138 phase 1/2,
  91 phase 3, 20 phase 2/3, 23 early phase 1, 17 phase 4, and 119 with no phase (mostly non-drug studies).
- **Late-phase work is concentrated.** CLL/SLL (22 phase 3 studies), diffuse large B-cell (18) and follicular
  lymphoma (16) lead. Nine subtypes have no open study listed as phase 3; one of them (high-grade B-cell)
  has two phase 2/3 studies.
- **Industry leads about 1 in 5.** 223 of the 1,030 studies (21.7%) have an industry lead sponsor; 744 are led by
  hospitals, universities and other groups. The share varies: 36% for CLL/SLL, 10% for Hodgkin, 1 of 16 for
  anaplastic large cell lymphoma.
- **Sites cluster in a few countries.** The United States has a site in 456 of the studies and China in 338, then
  France 86, Italy 81, Australia 72, Spain 72, Germany 59 and the United Kingdom 59. 88 studies list no site yet.

![Two counting methods side by side](figures/fig2-mesh-vs-phrase.svg)

- **The counting method can change the answer 21-fold.** For adult T-cell leukaemia/lymphoma, the exact MeSH term
  finds 2 open studies and a quoted phrase search finds 43. For peripheral T-cell lymphoma the two give 73 and 180.
  For most B-cell subtypes they agree within 30%.

## What it might mean (hedged on purpose)

Trial counts are often quoted without saying how they were counted. For rare T-cell lymphomas the method can matter
more than the disease, so any count **should** state its method. The concentration of phase 3 work in three subtypes
**may** reflect where most patients are, where industry sees a market, or both. Per-subtype incidence is still an
open task in this repo, so this analysis does not divide trials by patients.

## Data and method

1. The 24 subtype searches are the ones checked for the research write-up, read from
   [`research/raw/trials-2026-12-21.json`](../../research/raw/trials-2026-12-21.json): the exact MeSH term where one
   exists, otherwise a quoted phrase.
2. One paged query per subtype to `https://clinicaltrials.gov/api/v2/studies`, interventional only, status
   recruiting, not yet recruiting, enrolling by invitation or available, fields `NCTId, Phase, StartDate,
   LeadSponsorClass, LocationCountry`. Every URL is saved in
   [`raw/open-studies-2026-12-21.json`](raw/open-studies-2026-12-21.json), with the API version (2.0.5) and the
   registry's data date (18 December 2026).
3. Phases are counted as the registry records them: a study listed as "phase 2 and phase 3" counts as 2/3, not as 3.
   (That is why the research table's "phase 3" for diffuse large B-cell lymphoma is 24 and this one is 18 + 6.)
4. Figure 2 uses the two counts pulled for the research write-up on the same day with
   `research/scripts/refresh_trials.py`.

## Limits

- Registry coding lags. New subtypes have no MeSH term, so their counts rely on phrase search, which over-counts.
- "Hodgkin (MeSH: all)" and "Marginal zone (MeSH: all)" are wider than one WHO-HAEM5 entity, because MeSH has one
  term for each family.
- Countries are where a study lists a site, not where patients come from.
- A snapshot. Run it again to see the registry today.

## Run it again

```bash
python3 -I analyses/02-trial-landscape/analysis.py            # pulls fresh data (about 2 minutes)
python3 -I analyses/02-trial-landscape/analysis.py --offline  # re-analyses the saved data only
```

## Good next steps

- Sample 20 studies per subtype and classify them by hand, to measure how wrong each method is. This is the most
  useful student project in the repo.
- Put trial sites next to GLOBOCAN regional burden (OQ-024).
