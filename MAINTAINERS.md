# Maintainers and review rules

## Who maintains this

The maintainers look after the data, the review rules and the releases. No clinician has reviewed the pages
yet, so every full page is marked as a draft.

Domain reviewers are welcome. If you have training in haematology, pathology, oncology or cancer
genomics and want to review pages, open an issue titled "Reviewer: <your field>".

## What a reviewer checks, in order

1. `npm run validate` passes. For changes to links or datasets, `npm run validate:links` too.
2. Every new source opens, is the paper it claims to be, and supports the exact claim.
3. Numbers match the source, including the year and the population they describe.
4. Nothing is copied: guideline text is paraphrased, quotes are one sentence at most, no paper
   figures.
5. The wording is plain, hedged where the evidence is uncertain, and never advises.
6. The change is licence-compatible (MIT for code, CC BY 4.0 for content and data).

## Review states for a page

| `review.status` | Meaning |
|---|---|
| `stub` | Names and lineage only. Waiting for a contributor. |
| `draft` | Cited and validated, not yet checked by a second person. |
| `reviewed` | A second person checked every source. The name they chose to show is in `review.reviewers`. |

Only someone other than the author can move a page to `reviewed`.

## Closed without merging

We say no, politely and with a reason, to:

- **Changes that add no information:** reformatting, reordering, renaming or whitespace only.
  A single real typo fix is welcome; one pull request per typo across many files is not.
- **Unchecked AI output:** text or citations produced by a tool and not verified by the author.
  Invented citations, or citations that do not support the claim, close the pull request at once.
- **Facts without a source key,** or with a source that does not say what the fact says.
- **Split work:** one change broken into many tiny pull requests.
- **Medical advice,** personal case questions or anything that tells a reader what to do. We point
  people to [MEDICAL-DISCLAIMER.md](MEDICAL-DISCLAIMER.md) and patient charities instead.
- **Promotion** of products, clinics, services or fundraising.
- **Private data** of any kind, and any data that could identify a person.
- **Sources we do not accept,** listed in [CONTRIBUTING.md](CONTRIBUTING.md#sources-we-do-not-accept).

## How we merge

- Squash and merge, keeping the contributor as the commit author so credit is preserved.
- The commit message says what changed in plain words, with the issue id if there is one.
- Data changes and site changes go in separate pull requests where possible.

## Response time

We aim to reply to every issue and pull request within seven days. If we are slower, a polite nudge
in the thread is welcome.
