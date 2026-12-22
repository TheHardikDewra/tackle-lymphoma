# research/raw

Raw material, kept so every number in this repo can be traced back to where it came from.

## Files made by our scripts (MIT code, CC BY 4.0 output)

| File | Made by | What it holds |
|---|---|---|
| `trials-<date>.json` | `../scripts/refresh_trials.py` | Open and total trial counts per subtype, two counting methods, every API call recorded |
| `civic-lymphoma-<date>.json` | `../scripts/refresh_civic.py` | CIViC evidence counts for 57 lymphoma diseases |
| `fda-approvals-<date>.json` | `../scripts/refresh_fda.py` | First US approval per active ingredient, from Drugs@FDA |
| `fda-cell-therapies-<date>.json` | read by hand from FDA product pages | Earliest approval letter date for the four CAR T products |
| `who-icc-esummary.json` | PubMed esummary | Proof that the two classification PMIDs resolve |

## Name tables taken from open-access papers

These two files hold only the tables of disease names. They keep the licence of the papers they come from
(CC BY 4.0), not this repo's.

| File | Taken from |
|---|---|
| `who-haem5-tables.txt` | Tables 1, 2 and 3 of Alaggio R, et al. The 5th edition of the WHO Classification of Haematolymphoid Tumours: Lymphoid Neoplasms. Leukemia 2022;36:1720-1748. [PMID 35732829](https://pubmed.ncbi.nlm.nih.gov/35732829/). CC BY 4.0, © The Author(s) 2022 |
| `icc-vs-who-tables.txt` | Falini B, et al. A comparison of the International Consensus and 5th WHO classifications of mature B-cell lymphomas. Leukemia 2023. [PMID 36460764](https://pubmed.ncbi.nlm.nih.gov/36460764/). CC BY 4.0, © The Author(s) 2022. And: A Comparison of the Fifth WHO and the ICC Classifications of Mature T-Cell Lymphomas. Int J Mol Sci 2023. [PMID 37762472](https://pubmed.ncbi.nlm.nih.gov/37762472/). CC BY 4.0, © the authors, MDPI |

The ICC paper itself (Campo 2022, Blood, [PMID 35653592](https://pubmed.ncbi.nlm.nih.gov/35653592/)) does not allow
full-text download, so the ICC entity names in this repo come from the two CC BY comparison papers above.

## What is not here, on purpose

- **No pirated copies.** Nothing from Sci-Hub or Anna's Archive, ever. A public project
  cannot be built on files it has no right to hold.
- **No copies of papers.** The three open-access papers above are one click away on PubMed Central,
  so this repo links them and holds no full text.
- **No screenshots of other people's websites.** The design study in `../../DESIGN.md` names
  each reference with its URL and the date it was looked at.
