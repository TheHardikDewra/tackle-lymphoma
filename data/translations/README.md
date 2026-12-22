# Translations

One file per page and language: `data/translations/<lang>/<slug>.yaml`, for example
`data/translations/hi/dlbcl-nos.yaml`. The schema is `schema/translation.schema.json`.

```yaml
slug: dlbcl-nos
lang: hi
translated_from: "2026-12-21"   # review.last_checked of the English page
fields:
  summary: ...
  cell_of_origin: ...
translators: ["your GitHub name"]
reviewers: ["a second speaker's GitHub name"]
```

Rules:

- Translate the meaning, in plain words. Do not add or drop facts.
- Citations are not repeated: each translated field inherits the sources of the English field.
- `translated_from` records which version of the English page you worked from. When that page changes later, the
  translation needs a new check.
- Run `npm run validate` before you open a pull request.

Open tasks: GFI-043 (Hindi) and GFI-044 (Spanish) in `issues/GOOD-FIRST-ISSUES.md`.
