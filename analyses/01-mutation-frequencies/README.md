# Analysis 01: do public lymphoma cohorts agree on which genes are mutated?

**Status:** exploratory, first version, 21 December 2026. **Not medical advice.**
**Open question it serves:** [OQ-002](../../data/questions/OQ-002.yaml). Code: MIT. Results and figures: CC BY 4.0.

## The question, in plain words

Papers often quote "gene X is mutated in Y% of diffuse large B-cell lymphoma" as if Y were a fact about the
disease. But each number comes from one group of patients, sequenced one way. If independent cohorts give
different answers, every number built on them (who qualifies for a trial, how common a biomarker is) carries
that uncertainty too. So we asked two things:

- **Part A.** In five public diffuse large B-cell lymphoma (DLBCL) cohorts, how often is each of the main genes
  mutated, and do the cohorts agree?
- **Part B.** In one cohort that sequenced six kinds of B-cell lymphoma with the same panel, which genes mark which
  kind?

## What we found

**Part A, five DLBCL cohorts, 1,721 cases in total**

![Five DLBCL cohorts, same genes](figures/fig1-dlbcl-cohorts.svg)

- **Half the genes disagree more than chance explains.** For 10 of the 20 genes, the five cohorts differ more
  than sampling alone would produce (chi-square test, Bonferroni threshold p < 0.0025): PIM1, CREBBP, TP53,
  SOCS1, B2M, BTG1, CD79B, TNFAIP3, CD58 and FAS.
- **TP53 shows the widest gap:** 9.3% of cases in Duke 2017 (93 of 1,001) against 28.3% in MSK 2024
  (112 of 396), a three-fold difference. B2M runs from 5.6% (Duke 2017) to 23.6% (MD Anderson).
- **Some genes agree well.** KMT2D, the most mutated gene pooled (26.4%), sits between 23.6% and 31.6% in all five
  cohorts (p = 0.10). MYD88 runs from 15.5% to 23.0% (p = 0.10).
- **Rank order agrees only moderately.** Across the 20 genes, the Spearman rank correlation between pairs of
  cohorts runs from 0.38 (Duke 2017 against DFCI 2018) to 0.87 (MD Anderson against TCGA).

**Part B, one panel, six subtypes, 720 cases**

![Genes by subtype on one panel](figures/fig2-gene-by-subtype.svg)

- Follicular lymphoma carries KMT2D (73.9%), CREBBP (58.8%) and BCL2 (55.8%) mutations far more often than any
  other subtype here.
- Mantle cell lymphoma stands out for ATM (45.9%) and UBR5 (15.8%).
- Burkitt lymphoma stands out for MYC (47.2%), ID3 (36.1%), TP53 (31.5%), CCND3 (29.6%) and TCF3 (17.6%).
- DLBCL is the most spread out: PIM1 (25.0%), B2M (23.6%), KMT2D (23.6%) and MYD88 (15.5%) lead.
- Marginal zone lymphoma (only 24 cases) shows TNFAIP3 in 20.8%.

## What it might mean (hedged on purpose)

The differences in Part A **may** come from the assay (whole exome against targeted panels), from how each group
called and filtered variants (the Duke file reports only its 150 chosen driver genes), or from who was sampled (MSK
2024 is a clinical sequencing cohort, which may hold more relapsed or high-risk cases). This analysis cannot tell
those apart. It only shows that the spread is real and large for half the genes, so a single cohort's percentage
should be quoted with its cohort and assay attached.

## Data

| Cohort | cBioPortal study | Cases | Assay | Paper |
|---|---|---|---|---|
| Duke 2017 | `dlbcl_duke_2017` | 1,001 | exome, 150 driver genes reported | Reddy 2017, `[reddy-2017]` |
| MSK 2024 | `mbn_msk_2024` | 396 | 400-gene clinical panel | `[lymphgen-validation-2024]` |
| MD Anderson | `mbn_mdacc_2013`, DLBCL NOS cases | 148 | 380-gene panel | bioRxiv preprint 10.1101/674259 |
| DFCI 2018 | `dlbcl_dfci_2018` | 135 | exome | Chapuy 2018, `[chapuy-2018]` |
| TCGA | `dlbc_tcga_pan_can_atlas_2018` | 41 | exome | TCGA PanCancer Atlas |

Part B uses `mbn_mdacc_2013` split by its OncoTree codes: DLBCL NOS 148, follicular 199, mantle cell 196, Burkitt
108, CLL/SLL 45, marginal zone 24.

**The NCI cohort (Schmitz 2018) is not here.** It is not in cBioPortal, and on 21 December 2026 the NCI Genomic
Data Commons held no open-access mutation calls for `NCICCR-DLBCL` (the API returned zero cases with simple
somatic mutation data). Its calls live in the paper's supplement and in controlled-access data.

## Method

1. One call per cohort, made on 21 December 2026:
   `POST https://www.cbioportal.org/api/mutated-genes/fetch` with body `{"studyIds":["<study>"]}`, plus
   `"clinicalDataFilters"` on `ONCOTREE_CODE` for the MD Anderson subsets. Every call and the study's import date
   are saved in [`raw/`](raw/).
2. **Which genes.** Part A: genes reported by all five cohorts, ranked by pooled share of mutated cases, top 20,
   plus any of the 10 genes WHO-HAEM5 names for DLBCL that pass the same rule. A gene that a cohort does not report
   is left out instead of counted as zero, because some files list only selected genes. Part B: every gene WHO-HAEM5
   names as mutated in its sections on these six subtypes, plus each subtype's three most mutated genes from the
   Reddy 2017 driver list. Long genes outside both lists stay out, because large genes collect passenger mutations.
3. **Statistics.** 95% Wilson intervals per share; a chi-square test of one shared proportion across cohorts per
   gene, with a Bonferroni threshold; Spearman rank correlation between each pair of cohorts.
4. Figures are plain SVG written by [`analysis.py`](analysis.py), one hue plus grey, with the source on the figure.

## Limits

- "Mutated" means any mutation the study's file lists for that gene. Studies differ in which variant types they
  keep. Nothing here says which mutations matter.
- TCGA has 41 sequenced cases and marginal zone has 24, so their intervals are wide.
- The MD Anderson cohort's paper is a preprint. Treat Part B as a pointer, not a reference value.
- [`raw/`](raw/) keeps genes with 3 or more mutated cases, to keep the repository small. Running the script again
  pulls the full lists.

## Run it again

```bash
python3 -I analyses/01-mutation-frequencies/analysis.py            # pulls fresh data, then analyses
python3 -I analyses/01-mutation-frequencies/analysis.py --offline  # re-analyses the saved data only
```

Standard library only. Outputs: [`results/`](results/) (CSV + `summary.json`) and [`figures/`](figures/).

## Good next steps

- Add the cohorts' published variant filters as a column, then test whether the assay explains the TP53 gap.
- Repeat Part A for follicular lymphoma, where fewer public cohorts exist.
- Bring in the NCI cohort's published supplementary calls, with the licence checked first.
