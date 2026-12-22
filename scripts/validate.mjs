#!/usr/bin/env node
// Tackle Lymphoma validator. Run before every pull request:
//   npm run validate          schema + cross-reference checks (offline, about a second)
//   npm run validate:links    also checks every URL and every dataset id against its live API
//
// What it proves:
//   1. Every subtype and question file matches its JSON Schema (schema/).
//   2. Every citation key exists in research/sources.json (one claim, one citation).
//   3. Every id points at something real: entities, questions, trial keys, dataset ids,
//      CIViC disease ids, good-first-issue ids.
//   4. Writing rules hold: no em or en dashes, no medical-advice phrasing, no email addresses.
//   5. The contributors wall holds only what people chose to show: a name, a link, a date.
// Exit code 1 means at least one error. Warnings never fail the run.

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import Ajv from "ajv";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LINKS = process.argv.includes("--links");
const QUIET = process.argv.includes("--quiet");
const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);
const rel = (p) => path.relative(ROOT, p);
const readJson = (p) => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));
const readYaml = (abs) => YAML.parse(readFileSync(abs, "utf8"));
const newest = (dir, prefix) => {
  const files = readdirSync(path.join(ROOT, dir)).filter((f) => f.startsWith(prefix) && f.endsWith(".json")).sort();
  if (!files.length) throw new Error(`no ${prefix}*.json in ${dir}`);
  return path.join(dir, files[files.length - 1]);
};

// ---------- reference data ----------
const sources = readJson("research/sources.json");
const SOURCE_KEYS = new Set([...Object.keys(sources.papers), ...Object.keys(sources.other_sources)]);
const entities = readJson("research/entities.json");
const ENTITY = new Map();
for (const fam of entities.families) for (const e of fam.entities) ENTITY.set(e.slug, { ...e, lineage: fam.lineage, family: fam.family });
const trialsFile = newest("research/raw", "trials-");
const TRIAL_KEYS = new Set(Object.keys(readJson(trialsFile).subtypes));
const civicFile = newest("research/raw", "civic-lymphoma-");
const CIVIC_IDS = new Set(readJson(civicFile).diseases.map((d) => d.civic_disease_id));
const registry = readYaml(path.join(ROOT, "data/datasets.yaml"));
const DATASETS = {
  cbioportal: new Set(registry.cbioportal.map((d) => d.id)),
  gdc: new Set(registry.gdc.map((d) => d.id)),
  geo: new Set(registry.geo.map((d) => d.id)),
};
const gfiText = readFileSync(path.join(ROOT, "issues/GOOD-FIRST-ISSUES.md"), "utf8");
const GFI_IDS = new Set([...gfiText.matchAll(/^#{2,4} (GFI-\d{3})\b/gm)].map((m) => m[1]));
const GFI_OPEN = [...gfiText.split(/^## Done$/m)[0].matchAll(/^#{2,4} (GFI-\d{3})\b/gm)].length;

// ---------- schemas ----------
const ajv = new Ajv({ allErrors: true, strict: false });
const validateSubtype = ajv.compile(readJson("schema/subtype.schema.json"));
const validateQuestion = ajv.compile(readJson("schema/question.schema.json"));
const validateTranslation = ajv.compile(readJson("schema/translation.schema.json"));
const schemaErrors = (file, v) => {
  for (const e of v.errors ?? []) err(file, `schema: ${e.instancePath || "(root)"} ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ""}`);
};

// ---------- writing rules ----------
const DASHES = /[\u2013\u2014]/;
const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const ADVICE = /\b(you should|you must|we recommend|ask your doctor|is the best treatment|should be treated with|will cure)\b/i;
function checkText(file, raw) {
  raw.split("\n").forEach((line, i) => {
    if (DASHES.test(line)) err(file, `line ${i + 1}: em or en dash found. Use a hyphen, a comma or "to".`);
    if (EMAIL.test(line)) err(file, `line ${i + 1}: email address found. Nobody's address belongs in this project.`);
    if (ADVICE.test(line)) warn(file, `line ${i + 1}: reads like medical advice. This repo reports, it never advises.`);
  });
}

// Walk any object and yield every { sources: [...] } array with its path.
function* sourceLists(node, at = "") {
  if (Array.isArray(node)) { for (let i = 0; i < node.length; i++) yield* sourceLists(node[i], `${at}[${i}]`); return; }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "sources" && Array.isArray(v)) yield [at, v];
      else yield* sourceLists(v, at ? `${at}.${k}` : k);
    }
  }
}
function checkSources(file, doc) {
  for (const [at, list] of sourceLists(doc)) for (const key of list) if (!SOURCE_KEYS.has(key)) err(file, `${at}: unknown source key "${key}". Add it to research/sources.papers.txt and rebuild.`);
}

// ---------- questions ----------
const QDIR = path.join(ROOT, "data/questions");
const QUESTIONS = new Map();
for (const f of readdirSync(QDIR).filter((f) => f.endsWith(".yaml")).sort()) {
  const abs = path.join(QDIR, f), file = rel(abs), raw = readFileSync(abs, "utf8");
  let q;
  try { q = YAML.parse(raw); } catch (e) { err(file, `YAML does not parse: ${e.message}`); continue; }
  if (!validateQuestion(q)) schemaErrors(file, validateQuestion);
  checkText(file, raw);
  if (!q?.id) continue;
  if (f !== `${q.id}.yaml`) err(file, `file name must be ${q.id}.yaml`);
  if (QUESTIONS.has(q.id)) err(file, `duplicate id ${q.id}`);
  QUESTIONS.set(q.id, q);
  for (const s of q.subtypes ?? []) if (!ENTITY.has(s)) err(file, `subtypes: "${s}" is not a slug in research/entities.json`);
  for (const k of q.evidence_so_far?.sources ?? []) if (!SOURCE_KEYS.has(k)) err(file, `evidence_so_far.sources: unknown source key "${k}"`);
  const t = q.testable_with ?? {};
  for (const id of t.cbioportal_studies ?? []) if (!DATASETS.cbioportal.has(id)) err(file, `cbioportal_studies: "${id}" is not in data/datasets.yaml`);
  for (const id of t.gdc_projects ?? []) if (!DATASETS.gdc.has(id)) err(file, `gdc_projects: "${id}" is not in data/datasets.yaml`);
  for (const id of t.geo_series ?? []) if (!DATASETS.geo.has(id)) err(file, `geo_series: "${id}" is not in data/datasets.yaml`);
  for (const a of q.analyses ?? []) if (!existsSync(path.join(ROOT, a))) err(file, `analyses: ${a} does not exist`);
}
const slugs = new Map();
for (const q of QUESTIONS.values()) { if (slugs.has(q.slug)) err(`data/questions/${q.id}.yaml`, `slug "${q.slug}" also used by ${slugs.get(q.slug)}`); slugs.set(q.slug, q.id); }

// ---------- subtypes ----------
const SDIR = path.join(ROOT, "data/subtypes");
const seen = new Set();
const counts = { full: 0, stub: 0 };
for (const f of readdirSync(SDIR).filter((f) => f.endsWith(".yaml")).sort()) {
  const abs = path.join(SDIR, f), file = rel(abs), raw = readFileSync(abs, "utf8");
  let d;
  try { d = YAML.parse(raw); } catch (e) { err(file, `YAML does not parse: ${e.message}`); continue; }
  if (!validateSubtype(d)) schemaErrors(file, validateSubtype);
  checkText(file, raw);
  checkSources(file, d);
  if (!d?.slug) continue;
  if (f !== `${d.slug}.yaml`) err(file, `file name must be ${d.slug}.yaml`);
  seen.add(d.slug);
  counts[d.depth] = (counts[d.depth] ?? 0) + 1;
  const e = ENTITY.get(d.slug);
  if (!e) { err(file, `"${d.slug}" is not in research/entities.json`); continue; }
  if (e.scope !== "in") err(file, `"${d.slug}" is listed as context, out of scope for the atlas`);
  if (d.names?.who_haem5 !== e.who_haem5) err(file, `names.who_haem5 must match research/entities.json: "${e.who_haem5}"`);
  if ((d.names?.icc_2022 ?? null) !== (e.icc_name ?? null)) err(file, `names.icc_2022 must match research/entities.json: ${JSON.stringify(e.icc_name ?? null)}`);
  if (d.classification?.lineage !== e.lineage) err(file, `classification.lineage must be ${e.lineage}`);
  if (d.classification?.family !== e.family) err(file, `classification.family must be "${e.family}"`);
  if (e.depth === "full" && d.depth !== "full") err(file, `this entity is planned at full depth; depth must be full`);
  for (const id of d.open_questions ?? []) if (!QUESTIONS.has(id)) err(file, `open_questions: ${id} does not exist in data/questions/`);
  if (d.trials && !TRIAL_KEYS.has(d.trials.registry_key)) err(file, `trials.registry_key "${d.trials.registry_key}" is not in ${trialsFile}`);
  for (const kind of ["cbioportal", "gdc", "geo"]) for (const id of d.datasets?.[kind] ?? []) if (!DATASETS[kind].has(id)) err(file, `datasets.${kind}: "${id}" is not in data/datasets.yaml`);
  for (const id of d.datasets?.civic ?? []) if (!CIVIC_IDS.has(id)) err(file, `datasets.civic: ${id} is not a lymphoma disease id in ${civicFile}`);
  for (const g of d.needs_contributor ?? []) if (g.issue && !GFI_IDS.has(g.issue)) err(file, `needs_contributor: ${g.issue} is not in issues/GOOD-FIRST-ISSUES.md`);
  if (d.depth === "full") {
    const factCount = (d.genetics?.length ?? 0) + (d.diagnosis?.facts?.length ?? 0) + (d.diagnosis?.markers?.length ?? 0) + (d.treatment?.facts?.length ?? 0) + (d.epidemiology?.facts?.length ?? 0) + (d.cell_of_origin ? 1 : 0);
    if (!d.summary) err(file, "a full page needs a summary");
    if (factCount < 2) err(file, `a full page needs at least 2 cited facts beyond the summary (has ${factCount})`);
    if (!d.treatment?.guidelines?.length) err(file, "a full page needs at least one named guideline");
    if (!d.patient_resources?.length) err(file, "a full page needs at least one patient resource");
    if (d.review?.status === "stub") err(file, "a full page cannot have review.status stub");
  } else if (d.review?.status !== "stub") warn(file, "a stub should keep review.status stub until it becomes a full page");
}
for (const [slug, e] of ENTITY) if (e.scope === "in" && !seen.has(slug)) err("data/subtypes", `missing file for in-scope entity ${slug}.yaml`);

// ---------- translations ----------
{
  const TDIR = path.join(ROOT, "data/translations");
  if (existsSync(TDIR)) {
    for (const lang of readdirSync(TDIR).filter((d) => statSync(path.join(TDIR, d)).isDirectory())) {
      for (const f of readdirSync(path.join(TDIR, lang)).filter((f) => f.endsWith(".yaml"))) {
        const abs = path.join(TDIR, lang, f), file = rel(abs), raw = readFileSync(abs, "utf8");
        let t;
        try { t = YAML.parse(raw); } catch (e) { err(file, `YAML does not parse: ${e.message}`); continue; }
        if (!validateTranslation(t)) schemaErrors(file, validateTranslation);
        checkText(file, raw);
        if (!t?.slug) continue;
        if (t.lang !== lang) err(file, `lang must match the folder name "${lang}"`);
        if (f !== `${t.slug}.yaml`) err(file, `file name must be ${t.slug}.yaml`);
        const pagePath = path.join(SDIR, `${t.slug}.yaml`);
        if (!existsSync(pagePath)) { err(file, `no subtype page ${t.slug}`); continue; }
        const page = readYaml(pagePath);
        for (const k of Object.keys(t.fields ?? {})) if (!page[k]) err(file, `fields.${k}: the English page has no ${k} to translate`);
        if (!t.reviewers?.length) warn(file, "no reviewer yet; ask a second speaker to review");
      }
    }
  }
}

// ---------- dataset registry ----------
{
  const file = "data/datasets.yaml";
  checkText(file, readFileSync(path.join(ROOT, file), "utf8"));
  for (const kind of ["cbioportal", "gdc", "geo"]) {
    const ids = new Set();
    for (const d of registry[kind]) {
      if (ids.has(d.id)) err(file, `${kind}: duplicate id ${d.id}`);
      ids.add(d.id);
      if (!d.url?.startsWith("https://")) err(file, `${kind} ${d.id}: url must be https`);
      if (!(Number.isInteger(d.size) && d.size > 0)) err(file, `${kind} ${d.id}: size must be a positive whole number`);
      if (d.paper && !SOURCE_KEYS.has(d.paper)) err(file, `${kind} ${d.id}: unknown paper key ${d.paper}`);
      for (const s of d.subtypes ?? []) if (!ENTITY.has(s)) err(file, `${kind} ${d.id}: unknown subtype ${s}`);
    }
  }
}

// ---------- shared numbers ----------
{
  const file = "data/epidemiology.yaml";
  const raw = readFileSync(path.join(ROOT, file), "utf8");
  checkText(file, raw);
  const epi = YAML.parse(raw);
  for (const [at, list] of sourceLists(epi)) for (const key of list) if (!SOURCE_KEYS.has(key)) err(file, `${at}: unknown source key "${key}"`);
}

// ---------- analyses ----------
{
  const ADIR = path.join(ROOT, "analyses");
  for (const d of readdirSync(ADIR).filter((d) => /^\d{2}-/.test(d) && statSync(path.join(ADIR, d)).isDirectory())) {
    for (const need of ["README.md", "analysis.py", "results/summary.json"]) if (!existsSync(path.join(ADIR, d, need))) err(`analyses/${d}`, `missing ${need}`);
    const readme = path.join(ADIR, d, "README.md");
    if (existsSync(readme)) checkText(`analyses/${d}/README.md`, readFileSync(readme, "utf8"));
  }
}

// ---------- contributors wall (opt-in) ----------
{
  const file = "data/contributors.json";
  const raw = readFileSync(path.join(ROOT, file), "utf8");
  checkText(file, raw);
  const wall = JSON.parse(raw);
  if (!Array.isArray(wall.people)) err(file, "people must be a list");
  for (const [i, p] of (wall.people ?? []).entries()) {
    const at = `people[${i}]`;
    if (typeof p.name !== "string" || !p.name.trim()) err(file, `${at}: name is missing`);
    if (p.url !== undefined && !/^https:\/\/\S+$/.test(p.url)) err(file, `${at}: url must start with https://`);
    if (p.since !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(p.since)) err(file, `${at}: since must be a date like 2027-01-15`);
    for (const k of Object.keys(p)) if (!["name", "url", "since"].includes(k)) err(file, `${at}: "${k}" is not allowed; only name, url and since`);
  }
}

// ---------- good first issues ----------
if (GFI_IDS.size < 40) warn("issues/GOOD-FIRST-ISSUES.md", `only ${GFI_IDS.size} issues; the target is 40 or more`);
checkText("issues/GOOD-FIRST-ISSUES.md", gfiText);

// ---------- numbers written in the documents ----------
// A number in a document goes stale when the data grows, so each one is compared with the data here.
{
  const papers = Object.keys(sources.papers).length;
  const other = Object.keys(sources.other_sources).length;
  const inScope = [...ENTITY.values()].filter((e) => e.scope === "in");
  const inWho = inScope.filter((e) => e.in_who !== false).length;
  const sets = Object.values(DATASETS).map((s) => s.size);
  const written = [
    ["README.md", /(\d+) in all \((\d+) in WHO-HAEM5, plus (\d+)/, [inScope.length, inWho, inScope.length - inWho]],
    ["README.md", /(\d+) are full, cited pages; (\d+) are stubs/, [counts.full, counts.stub]],
    ["README.md", /(\d+) open research questions, hedged/, [QUESTIONS.size]],
    ["README.md", /(\d+) public datasets with exact ids: (\d+) cBioPortal studies, (\d+) GDC projects, (\d+) GEO series/, [sets.reduce((a, b) => a + b, 0), ...sets]],
    ["README.md", /(\d+) small, real first tasks/, [GFI_OPEN]],
    ["README.md", /(\d+) verified sources \((\d+) papers, (\d+) other\)/, [papers + other, papers, other]],
    ["issues/GOOD-FIRST-ISSUES.md", /^(\d+) open tasks/m, [GFI_OPEN]],
    ["CONTRIBUTING.md", /(\d+) entities are stubs today/, [counts.stub]],
    ["CITATION.cff", /the (\d+) lymphoid entries[\s\S]*?: (\d+) in\s+WHO-HAEM5 and (\d+) that only the ICC lists/, [inScope.length, inWho, inScope.length - inWho]],
    ["research/RESEARCH.md", /\*\*(\d+) are in scope\*\* for this atlas \((\d+) in WHO-HAEM5 and (\d+) that only the ICC/, [inScope.length, inWho, inScope.length - inWho]],
  ];
  for (const [file, re, want] of written) {
    const got = re.exec(readFileSync(path.join(ROOT, file), "utf8"))?.slice(1).map(Number);
    if (!got) err(file, `the sentence that matches ${re} is gone. Update the list in scripts/validate.mjs.`);
    else if (got.join() !== want.join()) err(file, `says ${got.join(", ")} but the data says ${want.join(", ")}: "${re.exec(readFileSync(path.join(ROOT, file), "utf8"))[0].slice(0, 80)}"`);
  }
}

// ---------- live checks (--links) ----------
async function fetchStatus(url, { method = "HEAD", timeout = 20000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { method, redirect: "follow", signal: ctrl.signal, headers: { "user-agent": "tackle-lymphoma-validator/1.0 (open-source research project)", accept: "text/html,application/json;q=0.9,*/*;q=0.8" } });
    return { status: res.status, res };
  } catch (e) {
    return { status: 0, error: e.name === "AbortError" ? "timeout" : e.message };
  } finally { clearTimeout(timer); }
}
// Hosts that block automated requests from data centres. A 403 from them is reported, not failed.
const BOT_WALLED = ["bloodcancerunited.org", "lymphoma.org", "ema.europa.eu", "europepmc.org", "nccn.org", "esmo.org", "b-s-h.org.uk", "oncokb.org", "doi.org", "jnccn.org"];
async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}
async function liveChecks() {
  const urls = new Map();
  const add = (url, from) => { if (!urls.has(url)) urls.set(url, new Set()); urls.get(url).add(from); };
  for (const f of readdirSync(SDIR).filter((f) => f.endsWith(".yaml"))) for (const r of readYaml(path.join(SDIR, f)).patient_resources ?? []) add(r.url, `data/subtypes/${f}`);
  for (const kind of ["cbioportal", "gdc", "geo"]) for (const d of registry[kind]) add(d.url, "data/datasets.yaml");
  for (const [k, s] of Object.entries(sources.other_sources)) if (s.url) add(s.url, `research/sources.json (${k})`);
  for (const [k, p] of Object.entries(sources.papers)) if (p.url) add(p.url, `research/sources.json (${k})`);
  const list = [...urls.keys()];
  const results = await pool(list, 4, async (url) => {
    let r = await fetchStatus(url);
    if (r.status === 405 || r.status === 403 || r.status === 404 || r.status === 0) r = await fetchStatus(url, { method: "GET" });
    return { url, ...r };
  });
  for (const r of results) {
    const all = [...urls.get(r.url)].sort();
    const from = all.length > 3 ? `${all.slice(0, 2).join(", ")} and ${all.length - 2} more files` : all.join(", ");
    const host = new URL(r.url).hostname.replace(/^www\./, "");
    if (r.status >= 200 && r.status < 400) continue;
    if ((r.status === 403 || r.status === 429 || r.status === 0) && BOT_WALLED.some((h) => host.endsWith(h))) warn(from, `${r.url} answered ${r.status || r.error}; this host blocks bots, open it in a browser to confirm`);
    else err(from, `${r.url} answered ${r.status || r.error}`);
  }
  // Dataset ids against their own APIs, with size drift as a warning.
  await pool(registry.cbioportal, 4, async (d) => {
    const { status, res } = await fetchStatus(`https://www.cbioportal.org/api/studies/${d.id}`, { method: "GET" });
    if (status !== 200) return err("data/datasets.yaml", `cBioPortal study ${d.id} answered ${status}`);
    const j = await res.json();
    if (j.allSampleCount !== d.size) warn("data/datasets.yaml", `cBioPortal ${d.id}: size is now ${j.allSampleCount}, registry says ${d.size}`);
  });
  await pool(registry.gdc, 3, async (d) => {
    const { status, res } = await fetchStatus(`https://api.gdc.cancer.gov/projects/${d.id}?expand=summary`, { method: "GET" });
    if (status !== 200) return err("data/datasets.yaml", `GDC project ${d.id} answered ${status}`);
    const j = await res.json();
    const n = j?.data?.summary?.case_count;
    if (n !== d.size) warn("data/datasets.yaml", `GDC ${d.id}: cases are now ${n}, registry says ${d.size}`);
  });
  for (const d of registry.geo) {
    const { status, res } = await fetchStatus(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=gds&term=${d.id}%5BACCN%5D+AND+gse%5BETYP%5D&retmode=json`, { method: "GET" });
    if (status !== 200) { err("data/datasets.yaml", `GEO search for ${d.id} answered ${status}`); continue; }
    const j = await res.json();
    if (!(Number(j?.esearchresult?.count) > 0)) err("data/datasets.yaml", `GEO ${d.id} not found`);
    await new Promise((r) => setTimeout(r, 400)); // NCBI asks for at most 3 requests a second without a key
  }
  return list.length;
}

let checkedLinks = 0;
if (LINKS) checkedLinks = await liveChecks();

// ---------- report ----------
const line = (s) => console.log(s);
if (!QUIET || errors.length) {
  line(`Tackle Lymphoma validator`);
  line(`  subtypes: ${counts.full} full, ${counts.stub} stub (${seen.size} files, ${[...ENTITY.values()].filter((e) => e.scope === "in").length} in-scope entities)`);
  line(`  questions: ${QUESTIONS.size}   good first issues: ${GFI_OPEN} open, ${GFI_IDS.size - GFI_OPEN} done   source keys: ${SOURCE_KEYS.size}`);
  line(`  datasets: ${registry.cbioportal.length} cBioPortal, ${registry.gdc.length} GDC, ${registry.geo.length} GEO`);
  if (LINKS) line(`  live: ${checkedLinks} URLs and every dataset id checked`);
}
for (const w of warnings) line(`  warning  ${w}`);
for (const e of errors) line(`  ERROR    ${e}`);
line(errors.length ? `\n${errors.length} error(s), ${warnings.length} warning(s).` : `\nAll checks passed${warnings.length ? `, ${warnings.length} warning(s)` : ""}.`);
process.exit(errors.length ? 1 : 0);
