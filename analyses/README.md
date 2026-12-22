# Analyses

Small, reproducible analyses on public data. Each folder holds the question, the code that made every number and
figure, the raw API responses it used, and a plain-language result with its limits.

| | Analysis | Data | Question |
|---|---|---|---|
| 01 | [Do public cohorts agree on which genes are mutated?](01-mutation-frequencies/) | cBioPortal | OQ-002 |
| 02 | [Open lymphoma trials by subtype, phase, sponsor and country](02-trial-landscape/) | ClinicalTrials.gov | OQ-024 |

**Rules for a new analysis** (see [CONTRIBUTING.md](../CONTRIBUTING.md#add-an-analysis)):

1. Public data only, pulled by the script itself, with every call and its date saved under `raw/`.
2. Standard library Python, or say exactly what to install and pin the version.
3. Every figure is drawn by the code from the data, with the source written on the figure.
4. A README with the question, the result in plain words, what it might mean (hedged), and its limits.
5. Exploratory. Never advice. Never a claim stronger than the data.

`common.py` holds the shared helpers: HTTP with retries, Wilson intervals, a chi-square test, Spearman correlation
and the SVG chart writer.
