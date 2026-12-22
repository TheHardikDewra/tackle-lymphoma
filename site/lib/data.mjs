// Loads every data file the site shows. The site never invents a number: each value printed
// comes from one of these files, and each file records the day its data was pulled.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { ROOT } from "./util.mjs";
import { aliasWords } from "./aliases.mjs";

const p = (...parts) => path.join(ROOT, ...parts);
const json = (...parts) => JSON.parse(readFileSync(p(...parts), "utf8"));
const yaml = (...parts) => YAML.parse(readFileSync(p(...parts), "utf8"));
const text = (...parts) => readFileSync(p(...parts), "utf8");
const newest = (dir, prefix) => {
  const f = readdirSync(p(dir)).filter((x) => x.startsWith(prefix) && x.endsWith(".json")).sort().pop();
  if (!f) throw new Error(`no ${prefix}*.json in ${dir}`);
  return { file: `${dir}/${f}`, data: json(dir, f) };
};
function csv(...parts) {
  const [head, ...rows] = text(...parts).trim().split("\n");
  const keys = head.split(",");
  return rows.map((r) => {
    const v = r.split(",");
    return Object.fromEntries(keys.map((k, i) => [k, v[i]]));
  });
}

export const LINEAGES = [
  { key: "B", label: "B-cell", slug: "b-cell" },
  { key: "T-NK", label: "T and NK-cell", slug: "t-nk-cell" },
  { key: "Hodgkin", label: "Hodgkin", slug: "hodgkin" },
];

export function loadData() {
  const sources = json("research/sources.json");
  const ent = json("research/entities.json");

  const entities = [];
  const contextOnly = [];
  for (const fam of ent.families) {
    for (const e of fam.entities) {
      const row = { ...e, family: fam.family, lineage: fam.lineage };
      (e.scope === "in" ? entities : contextOnly).push(row);
    }
  }

  const subtypes = new Map();
  for (const f of readdirSync(p("data/subtypes")).filter((x) => x.endsWith(".yaml")).sort()) {
    const s = yaml("data/subtypes", f);
    subtypes.set(s.slug, { ...s, file: `data/subtypes/${f}` });
  }

  const questions = readdirSync(p("data/questions"))
    .filter((x) => /^OQ-\d{3}\.yaml$/.test(x))
    .sort()
    .map((f) => ({ ...yaml("data/questions", f), file: `data/questions/${f}` }));

  const trials = newest("research/raw", "trials-");
  const civic = newest("research/raw", "civic-lymphoma-");
  const fda = newest("research/raw", "fda-approvals-");
  const cell = newest("research/raw", "fda-cell-therapies-");
  const us = newest("data/approvals", "us-labels-");
  const eu = newest("data/approvals", "eu-ema-");

  const a1 = {
    id: "01-mutation-frequencies",
    summary: json("analyses/01-mutation-frequencies/results/summary.json"),
    bySubtype: csv("analyses/01-mutation-frequencies/results/gene_by_subtype_mdacc.csv"),
  };
  const a2 = {
    id: "02-trial-landscape",
    summary: json("analyses/02-trial-landscape/results/summary.json"),
    byPhase: csv("analyses/02-trial-landscape/results/open_trials_by_subtype_phase.csv"),
  };

  // Good first issues, read from the markdown headings: "### GFI-001 Title". The ones under "## Done" are finished:
  // their page anchors stay, but no count on the site includes them.
  const gfiText = text("issues/GOOD-FIRST-ISSUES.md");
  const written = [];
  let group = "";
  let groupHeading = "";
  for (const line of gfiText.split("\n")) {
    const g = /^## ((.+?)(?: \(GFI-.*\))?)$/.exec(line);
    if (g) { group = g[2]; groupHeading = g[1]; }
    const m = /^#{3,4} (GFI-\d{3}) (.+)$/.exec(line);
    if (m) written.push({ id: m[1], title: m[2], group, groupHeading });
  }
  const gfi = written.filter((g) => g.group !== "Done");

  // Recent changes, read from the changelog lines: "- 2026-12-22: What changed."
  const changes = [...text("CHANGELOG.md").matchAll(/^- (\d{4}-\d{2}-\d{2}): (.+)$/gm)].map(([, date, what]) => ({ date, what }));

  const docs = {
    contributing: text("CONTRIBUTING.md"),
    maintainers: text("MAINTAINERS.md"),
    conduct: text("CODE_OF_CONDUCT.md"),
    disclaimer: text("MEDICAL-DISCLAIMER.md"),
    tasks: gfiText,
    analysis01: text("analyses/01-mutation-frequencies/README.md"),
    analysis02: text("analyses/02-trial-landscape/README.md"),
    analysesIndex: text("analyses/README.md"),
  };

  const d = {
    sources,
    entities,
    contextOnly,
    entityCounts: ent.counts,
    entitiesGenerated: ent.generated,
    subtypes,
    questions,
    datasets: yaml("data/datasets.yaml"),
    epi: yaml("data/epidemiology.yaml"),
    withdrawn: json("data/approvals/us-withdrawn.json"),
    trials: trials.data,
    trialsFile: trials.file,
    civic: civic.data,
    civicFile: civic.file,
    fda: fda.data,
    fdaFile: fda.file,
    cell: cell.data,
    us: us.data,
    usFile: us.file,
    eu: eu.data,
    euFile: eu.file,
    a1,
    a2,
    contributors: json("data/contributors.json"),
    changes,
    gfi,
    docs,
  };

  // Derived lookups used across pages.
  d.entityBySlug = new Map(entities.map((e) => [e.slug, e]));
  d.isFull = (slug) => d.subtypes.get(slug)?.depth === "full";
  d.full = entities.filter((e) => d.isFull(e.slug));
  d.stubs = entities.filter((e) => !d.isFull(e.slug));
  d.byLineage = (key) => entities.filter((e) => e.lineage === key);
  d.lastChecked = [...d.subtypes.values()].map((s) => s.review?.last_checked).filter(Boolean).sort().pop();
  d.questionById = new Map(questions.map((q) => [q.id, q]));
  d.gfiById = new Map(gfi.map((g) => [g.id, g]));
  d.trialFor = (slug) => {
    const key = d.subtypes.get(slug)?.trials?.registry_key;
    return key ? d.trials.subtypes[key] ?? null : null;
  };
  d.datasetById = new Map();
  for (const kind of ["cbioportal", "gdc", "geo"]) for (const x of d.datasets[kind] ?? []) d.datasetById.set(`${kind}:${x.id}`, { ...x, kind });
  d.civicById = new Map(d.civic.diseases.map((x) => [x.civic_disease_id, x]));
  // US approvals the FDA has withdrawn, by the atlas page they named. Shown apart, never as current.
  d.withdrawnFor = (slug) => (d.withdrawn.withdrawn ?? []).filter((w) => (w.atlas_pages ?? []).includes(slug));
  // The US and UK case numbers that belong to one atlas page (central tables, matched by slug). A row without its own
  // sources takes the ones of its table, so a number never loses its citation on the way to a page.
  const epiRow = (table, slug) => {
    const t = (table?.types ?? []).find((x) => x.atlas_page === slug);
    return t ? { ...t, sources: t.sources ?? table.sources } : null;
  };
  d.epiForPage = (slug) => ({ us: epiRow(d.epi.us_by_type, slug), uk: epiRow(d.epi.uk_by_type, slug) });
  // Extra words that should find an entry (common names, spellings, sites, medicines). Folded once here.
  d.aliasFor = (slug) => aliasWords(d.entityBySlug.get(slug), d.subtypes.get(slug), d);
  return d;
}
