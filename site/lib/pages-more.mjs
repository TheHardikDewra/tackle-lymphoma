// Questions, analyses, contribution pages, rendered docs, data, files, sources and 404.
import { readFileSync } from "node:fs";
import path from "node:path";
import { html, raw, icon, num, day, plural, fileSize, markdown, ghSlug, ROOT } from "./util.mjs";
import { cites, pageHead, arrowLink, homeNote } from "./layout.mjs";
import { SITE_URL, REPO_URL, HOME_NOTE, ZIP_PATH } from "../config.mjs";
import { LINEAGES } from "./data.mjs";
import { DIFFICULTY, sourceItem, recentChanges, contributorWall } from "./pages-main.mjs";
import { approvalRows } from "./components.mjs";

const lineageLabel = (key) => LINEAGES.find((l) => l.key === key)?.label ?? "Across lymphomas";
const diffLabel = (key) => DIFFICULTY.find((x) => x.key === key)?.label ?? key;

// Files that have a page on the site, so links written for a code host land on that page instead.
const SITE_PAGES = {
  "CONTRIBUTING.md": "/contribute/guide",
  "MAINTAINERS.md": "/contribute/review",
  "CODE_OF_CONDUCT.md": "/conduct",
  "MEDICAL-DISCLAIMER.md": "/disclaimer",
  "issues/GOOD-FIRST-ISSUES.md": "/contribute/tasks",
  "analyses/README.md": "/analyses",
  "LICENSE": "/data#licences",
  "LICENSE-CONTENT.txt": "/data#licences",
  "README.md": "/",
};

export function repoLink(href, from, files) {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [p, hash] = href.split("#");
  const h = hash ? `#${hash}` : "";
  const abs = path.posix.normalize(path.posix.join(path.posix.dirname(from), p)).replace(/\/$/, "");
  if (SITE_PAGES[abs]) return SITE_PAGES[abs].includes("#") ? SITE_PAGES[abs] : SITE_PAGES[abs] + h;
  let m;
  if ((m = /^data\/questions\/(OQ-\d{3})\.yaml$/.exec(abs))) return `/questions/${m[1].toLowerCase()}`;
  if ((m = /^data\/subtypes\/([a-z0-9-]+)\.yaml$/.exec(abs))) return `/atlas/${m[1]}`;
  if ((m = /^analyses\/(\d{2}-[a-z0-9-]+)(\/README\.md)?$/.exec(abs))) return `/analyses/${m[1]}${h}`;
  if ((m = /^analyses\/(\d{2}-[a-z0-9-]+)\/(raw|results|figures)$/.exec(abs))) return `/analyses/${m[1]}#files-${m[2]}`;
  if (files.has(abs)) return `/files/${abs}`;
  // A folder: its group on the files page.
  if ([...files.keys()].some((f) => f.startsWith(`${abs}/`))) return `/files#${groupId(fileGroup(`${abs}/`))}`;
  // Anything else would be a dead link for a visitor, so the build stops here instead of publishing it.
  throw new Error(`${from} links to ${href}, which the site does not serve. Fix the link, or add the file to site/lib/bundle.mjs.`);
}

// A rendered repo document: its first heading becomes the page title.
function docPage(md, from, ctx, { label, headingId, note = "", after = "" } = {}) {
  const [, title] = /^#\s+(.+)$/m.exec(md) ?? [null, ""];
  const body = md.replace(/^#\s+.+\n/m, "");
  return html`${pageHead({ label, title, after: note })}
<section class="wrap doc" data-rs><div class="prose" data-r>${markdown(body, { link: (h) => repoLink(h, from, ctx.files), headingId })}</div>${after}</section>`;
}

// ---------------------------------------------------------------------------------------------
export function questionsBoard(d, ctx) {
  const order = Object.fromEntries(DIFFICULTY.map((x, i) => [x.key, i]));
  const counts = DIFFICULTY.map((x) => `${d.questions.filter((q) => q.difficulty === x.key).length} for a ${x.label.toLowerCase()}`);
  return html`${pageHead({
    label: `Open questions, counted on ${day(ctx.buildDate)}`,
    title: `${d.questions.length} open questions about lymphoma. ${d.questions.filter((q) => q.difficulty === "student").length} of them a student can start.`,
    lede: `Each question is real, written in plain words, and tied to public data you can open today. They are questions, not claims: each one is hedged on purpose. ${counts.join(", ")}.`,
  })}
<section class="wrap qboard" data-rs>
  <div class="qtools" data-r>
    <div class="pills" role="group" aria-label="Sort the questions">
      <button class="pill" type="button" data-sort="easy" aria-pressed="true">Easiest first</button>
      <button class="pill" type="button" data-sort="hard" aria-pressed="false">Hardest first</button>
      <button class="pill" type="button" data-sort="id" aria-pressed="false">By number</button>
    </div>
    <div class="pills" role="group" aria-label="Filter by lineage">
      <button class="pill" type="button" data-qfilter="all" aria-pressed="true">All</button>
      ${LINEAGES.map((l) => html`<button class="pill" type="button" data-qfilter="${l.key}" aria-pressed="false">${l.label}</button>`)}
      <button class="pill" type="button" data-qfilter="other" aria-pressed="false">Across lymphomas</button>
    </div>
  </div>
  <ol class="qrows" data-qrows>${[...d.questions]
    .sort((a, b) => order[a.difficulty] - order[b.difficulty] || a.id.localeCompare(b.id))
    .map((q) => {
      const ds = (q.testable_with?.cbioportal_studies?.length ?? 0) + (q.testable_with?.gdc_projects?.length ?? 0) + (q.testable_with?.geo_series?.length ?? 0);
      const lin = LINEAGES.some((l) => l.key === q.lineage) ? q.lineage : "other";
      return html`<li class="qrow" data-q data-id="${q.id}" data-level="${order[q.difficulty]}" data-lineage="${lin}">
        <a href="/questions/${q.id.toLowerCase()}">
          <span class="qrow-meta"><span class="qid">${q.id}</span><span class="tag tag-${q.difficulty}">${diffLabel(q.difficulty)}</span><span>${lineageLabel(q.lineage)}</span></span>
          <span class="qrow-q">${q.question}</span>
          <span class="qrow-why">${q.why_it_matters}</span>
          <span class="qrow-data">${ds ? `${plural(ds, "named dataset")}` : "Public registries and papers"}${q.analyses?.length ? ", worked analysis in the repo" : ""}</span>
        </a></li>`;
    })}</ol>
  <p class="atlas-note" data-r>Have a better question? <a href="/contribute/tasks#gfi-049">Task GFI-049</a> explains how to propose one.</p>
</section>`;
}

export function questionPage(d, q, ctx) {
  const tw = q.testable_with ?? {};
  const dsList = (kind, ids) => (ids ?? []).map((id) => {
    const x = d.datasetById.get(`${kind}:${id}`);
    return x ? html`<li><a href="${x.url}" rel="noopener">${id}</a> <span class="muted">${x.what}, ${num(x.size)} ${x.unit}</span></li>` : html`<li>${id}</li>`;
  });
  const other = Object.entries(tw).filter(([k]) => !["cbioportal_studies", "gdc_projects", "geo_series", "how"].includes(k));
  const OTHER_LABEL = { api: "API call", tools: "Tools", clinicaltrials: "ClinicalTrials.gov", note: "Note", repo_data: "Already in this repo", caveat: "Caveat", openfda: "openFDA", seer: "SEER", civic: "CIViC", globocan: "GLOBOCAN" };
  const subs = (q.subtypes ?? []).map((s) => d.entityBySlug.get(s)).filter(Boolean);
  return html`<article>
${pageHead({
  label: html`${q.id}, ${diffLabel(q.difficulty)} level, ${q.status}`,
  title: q.question,
  after: html`<p class="hedge" data-r>${icon("info")}A question, not a claim. Nothing here is established, and none of it is medical advice.</p>`,
})}
<div class="wrap qpage">
  <dl class="ledger">
    <div class="lr"><dt>Why it matters</dt><dd><div class="lr-text">${q.why_it_matters}</div></dd></div>
    <div class="lr"><dt>In field terms</dt><dd><div class="lr-text">${q.field_terms}</div></dd></div>
    <div class="lr"><dt>Known so far</dt><dd><div class="lr-text">${q.evidence_so_far.summary}${q.evidence_so_far.repo_data ? html` <span class="muted">In this repo: ${q.evidence_so_far.repo_data}.</span>` : ""}</div>${q.evidence_so_far.sources?.length ? html`<div class="lr-src">${cites(d, q.evidence_so_far.sources, { long: true })}</div>` : ""}</dd></div>
    ${tw.cbioportal_studies?.length ? html`<div class="lr"><dt>cBioPortal studies</dt><dd><ul class="dslist">${dsList("cbioportal", tw.cbioportal_studies)}</ul></dd></div>` : ""}
    ${tw.gdc_projects?.length ? html`<div class="lr"><dt>NCI GDC projects</dt><dd><ul class="dslist">${dsList("gdc", tw.gdc_projects)}</ul></dd></div>` : ""}
    ${tw.geo_series?.length ? html`<div class="lr"><dt>GEO series</dt><dd><ul class="dslist">${dsList("geo", tw.geo_series)}</ul></dd></div>` : ""}
    ${other.map(([k, v]) => html`<div class="lr"><dt>${OTHER_LABEL[k] ?? k}</dt><dd><div class="lr-text">${Array.isArray(v) ? v.join("; ") : v}</div></dd></div>`)}
    ${tw.how ? html`<div class="lr"><dt>How to start</dt><dd><div class="lr-text">${tw.how}</div></dd></div>` : ""}
    <div class="lr"><dt>Skills</dt><dd><div class="lr-text">${(q.needs ?? []).join(", ")}</div></dd></div>
    ${subs.length ? html`<div class="lr"><dt>Atlas pages</dt><dd><div class="lr-text">${subs.map((e, i) => html`${i ? ", " : ""}<a href="/atlas/${e.slug}">${e.who_haem5}</a>`)}</div></dd></div>` : ""}
    ${q.note ? html`<div class="lr"><dt>Note</dt><dd><div class="lr-text">${q.note}</div></dd></div>` : ""}
    ${q.analyses?.length ? html`<div class="lr"><dt>Worked analysis</dt><dd><div class="lr-text">${q.analyses.map((a) => html`<a href="/${a}">${a}</a>`)}</div></dd></div>` : ""}
  </dl>
  <div class="ctas qpage-ctas">
    ${
      REPO_URL
        ? html`<a class="btn" href="${REPO_URL}/issues/new?template=3-open-question.yml&amp;title=${encodeURIComponent(q.id + " ")}" rel="noopener">Say you are working on ${q.id} ${icon("arrow-up-right")}</a>`
        : html`<a class="btn" href="${ZIP_PATH}" download>Download all data and code, ${fileSize(ctx.zipBytes)} zip ${icon("download-simple")}</a>`
    }
    ${arrowLink("/questions", "Back to all questions")}
  </div>
  <p class="sec-note">Data file: <a href="/files/${q.file}">${q.file}</a>. Hedged on purpose. Wrong or out of date? ${
    REPO_URL ? html`<a href="${REPO_URL}/edit/main/${q.file}" rel="noopener">Edit it on GitHub</a>.` : HOME_NOTE
  }</p>
</div>
</article>`;
}

// ---------------------------------------------------------------------------------------------
// Analysis figures are inlined so they follow the site theme: their own style block is dropped
// and the site stylesheet colours the same class names (see .fig rules in site.css).
export function inlineFigure(repoPath, figId) {
  let svg = readFileSync(path.join(ROOT, repoPath), "utf8");
  svg = svg.replace(/<style>[\s\S]*?<\/style>/, "");
  svg = svg.replace(/<svg([^>]*?)\swidth="\d+"\sheight="\d+"/, "<svg$1");
  svg = svg.replace(/id="t"/, `id="${figId}-t"`).replace(/id="d"/, `id="${figId}-d"`).replace(/aria-labelledby="t d"/, `aria-labelledby="${figId}-t ${figId}-d"`);
  svg = svg.replace(/<svg /, '<svg class="figsvg" focusable="false" ');
  return raw(svg);
}

export function analysesIndex(d, ctx) {
  const a1 = d.a1.summary;
  const a2 = d.a2.summary;
  const diffGenes = a1.part_a.genes_differing_beyond_chance.length;
  return html`${pageHead({
    label: "Analyses, exploratory",
    title: `2 reproducible analyses on public data, each with the code for every figure.`,
    lede: "Each analysis pulls its own data from a public API, saves the raw responses with their dates, and writes its figures from that data. Rerun it and you get the same numbers, or a dated update.",
  })}
<section class="wrap alist" data-rs>
  <a class="acard" href="/analyses/01-mutation-frequencies" data-r>
    <span class="label">Analysis 01, cBioPortal, ${day(a1.generated)}</span>
    <span class="acard-h">Do public cohorts agree on which genes are mutated?</span>
    <span class="acard-p">For ${diffGenes} of ${a1.part_a.genes.length} genes, five DLBCL cohorts (${num(a1.part_a.cohorts.reduce((s, c) => s + c.cases, 0))} cases) disagree more than chance explains. TP53 runs from 9.3% to 28.3%.</span>
    <span class="link">Read the analysis ${icon("arrow-right")}</span>
  </a>
  <a class="acard" href="/analyses/02-trial-landscape" data-r>
    <span class="label">Analysis 02, ClinicalTrials.gov, ${day(a2.generated)}</span>
    <span class="acard-h">Where are the open lymphoma trials, by subtype, phase and country?</span>
    <span class="acard-p">${num(a2.unique_open_studies_across_all_queries)} unique open studies across ${a2.subtypes} subtype queries. ${a2.largest_to_smallest[0]} has ${a2.largest_to_smallest[1]}, ${a2.largest_to_smallest[2]} has ${a2.largest_to_smallest[3]}.</span>
    <span class="link">Read the analysis ${icon("arrow-right")}</span>
  </a>
  <div class="prose alist-rules" data-r>${markdown(d.docs.analysesIndex.replace(/^#\s+.+\n/m, "").replace(/\|[\s\S]*?\n\n/, ""), { link: (h) => repoLink(h, "analyses/README.md", ctx.files) })}</div>
</section>`;
}

export function analysisPage(d, which, ctx) {
  const id = which.id;
  const from = `analyses/${id}/README.md`;
  const md = id.startsWith("01") ? d.docs.analysis01 : d.docs.analysis02;
  const [, title] = /^#\s+(.+)$/m.exec(md);
  let n = 0;
  const body = markdown(md.replace(/^#\s+.+\n/m, ""), {
    link: (h) => repoLink(h, from, ctx.files),
    image: (src, alt) => {
      const rp = path.posix.normalize(path.posix.join(`analyses/${id}`, src));
      if (!rp.endsWith(".svg")) return html`<img src="/files/${rp}" alt="${alt}">`;
      n += 1;
      return html`<figure class="fig"><div class="fig-scroll">${inlineFigure(rp, `f${n}`)}</div><figcaption class="fig-cap">${alt}. <a href="/files/${rp}">Open the SVG file</a>.</figcaption></figure>`;
    },
  });
  const files = [...ctx.files.keys()].filter((f) => f.startsWith(`analyses/${id}/`)).sort();
  const group = (re) => files.filter((f) => re.test(f));
  const fileList = (list) => html`<ul class="files">${list.map((f) => html`<li><a href="/files/${f}">${f.replace(`analyses/${id}/`, "")}</a></li>`)}</ul>`;
  return html`${pageHead({ label: `Analysis ${id.slice(0, 2)}, exploratory, not medical advice`, title })}
<section class="wrap doc" data-rs>
  <div class="prose" data-r>${body}</div>
  <aside class="files-box" data-r>
    <h2>Every file behind this page</h2>
    <h3>Code</h3>${fileList([...group(/analysis\.py$/), "analyses/common.py"].filter((f) => ctx.files.has(f)))}
    <h3 id="files-results">Results</h3>${fileList(group(/\/results\//))}
    <h3 id="files-figures">Figures</h3>${fileList(group(/\/figures\//))}
    <h3 id="files-raw">Raw API responses</h3>${fileList(group(/\/raw\//))}
    <p class="sec-note">Rerun with <code>python3 analyses/${id}/analysis.py</code>, or <code>--offline</code> to redraw from the saved responses.</p>
  </aside>
</section>`;
}

// ---------------------------------------------------------------------------------------------
export function contribute(d, ctx) {
  const groups = [...new Set(d.gfi.map((g) => g.group))].map((g) => ({ g, list: d.gfi.filter((x) => x.group === g) }));
  const taskGroupId = (x) => ghSlug(x.list[0].groupHeading);
  return html`${pageHead({
    label: "Contribute",
    title: `${d.stubs.length} entries and ${d.gfi.length} tasks are waiting for their first contributor.`,
    lede: "You do not need to be a doctor. Reading a paper closely, checking one number or writing a short script is enough, and every task is sized for one pull request. Every merged change can carry your name here, if you want it to.",
    after: html`${homeNote()}<div class="ctas" data-r><a class="btn" href="/contribute/tasks">See all ${d.gfi.length} tasks ${icon("arrow-right")}</a>${arrowLink("/contribute/guide", "Read the contributor guide")}</div>`,
  })}
<section class="wrap sec-wide" data-rs aria-labelledby="steps-h">
  <h2 id="steps-h" data-r>How a change gets made, in 5 steps</h2>
  ${REPO_URL
    ? html`<ol class="steps" data-r>
    <li><b>Pick a task.</b> Open an issue with its id in the title, so nobody doubles up.</li>
    <li><b>Edit one data file.</b> One claim per line, one citation per claim, from a paper or a public database.</li>
    <li><b>Run the checks.</b> <code>npm run validate</code> must pass. It checks the schema, every source key and every dataset id.</li>
    <li><b>Open a pull request.</b> The template asks where each fact came from.</li>
    <li><b>A maintainer checks every source.</b> The aim is a first review within 7 days. <a href="/contribute/review">Read the review rules</a>.</li>
  </ol>`
    : html`<p data-r>${HOME_NOTE} You can do every step on your own machine, then send the change as a pull request.</p>
  <ol class="steps" data-r>
    <li><b>Pick a task,</b> for example the ones below, and <a href="${ZIP_PATH}" download>download the whole project as a zip</a> (or <a href="/files">read any one file</a>).</li>
    <li><b>Edit one data file.</b> One claim per line, one citation per claim, from a paper or a public database. Each atlas and question page links its own file to start from.</li>
    <li><b>Run the checks.</b> <code>npm ci</code> then <code>npm run validate</code> must pass. It checks the schema, every source key and every dataset id, in about a second.</li>
    <li><b>Name your sources.</b> For each fact, write down its source and where in the source it stands: the table, the page or the section.</li>
    <li><b>Send it as a pull request.</b> A reviewer then opens every source and checks it. <a href="/contribute/review">Read the review rules</a>.</li>
  </ol>`}
</section>
<section class="wrap sec-wide" data-rs aria-labelledby="pick-h">
  <h2 id="pick-h" data-r>Pick by what you are good at</h2>
  <ul class="picks" data-r>${groups.map((x) => html`<li><a href="/contribute/tasks#${taskGroupId(x)}"><span class="pick-h">${x.g}</span><span class="pick-n">${plural(x.list.length, "task")}</span><span class="pick-p">${x.list[0].id}: ${x.list[0].title}</span></a></li>`)}</ul>
</section>
<section class="wrap sec-wide contrib-grid contrib-page" data-rs aria-label="Contributors and recent changes">
  <div class="people" data-r>
    <h2>Who has contributed</h2>
    ${contributorWall(d)}
  </div>
  <div class="recent" data-r>
    <h2>Recent changes</h2>
    ${recentChanges(d, 10)}
  </div>
</section>
<section class="wrap sec-wide" data-rs aria-labelledby="rules-h">
  <h2 id="rules-h" data-r>The house rules, short version</h2>
  <ul class="rules" data-r>
    <li>One claim, one citation. No source, no merge.</li>
    <li>Paraphrase. Never copy a guideline or a paper, at most one quoted sentence.</li>
    <li>Mark estimates as estimated, and leave a gap empty rather than guess.</li>
    <li>No medical advice, ever. Name and date a guideline, never tell anyone what to do.</li>
    <li>Pull requests that change only whitespace, or that are made by a bot without a human checking each source, are closed.</li>
  </ul>
  <p data-r>Everyone here follows the <a href="/conduct">code of conduct</a>.</p>
</section>`;
}

export const guidePage = (d, ctx) => docPage(d.docs.contributing, "CONTRIBUTING.md", ctx, { label: "Contributor guide", note: homeNote() });
export const reviewPage = (d, ctx) => docPage(d.docs.maintainers, "MAINTAINERS.md", ctx, { label: "How pull requests are reviewed", note: homeNote() });
export const conductPage = (d, ctx) => docPage(d.docs.conduct, "CODE_OF_CONDUCT.md", ctx, { label: "Code of conduct", note: homeNote() });
export const disclaimerPage = (d, ctx) =>
  docPage(d.docs.disclaimer, "MEDICAL-DISCLAIMER.md", ctx, { label: "Please read", after: REPO_URL ? "" : html`<p class="sec-note" data-r>${HOME_NOTE}</p>` });
export const tasksPage = (d, ctx) =>
  docPage(d.docs.tasks, "issues/GOOD-FIRST-ISSUES.md", ctx, {
    label: `Good first issues, ${d.gfi.length} open on ${day(ctx.buildDate)}`,
    note: homeNote(),
    headingId: (t) => (/^GFI-\d{3}\b/.test(t) ? t.slice(0, 7).toLowerCase() : ghSlug(t)),
  });

// ---------------------------------------------------------------------------------------------
export function dataPage(d, ctx) {
  const us = d.epi.us_2026;
  const w = d.epi.world_2024;
  const byType = d.epi.us_by_type;
  const uk = d.epi.uk_by_type;
  const regs = ["cbioportal", "gdc", "geo"];
  const regName = { cbioportal: "cBioPortal", gdc: "NCI GDC", geo: "NCBI GEO" };
  const total = regs.reduce((s, k) => s + (d.datasets[k]?.length ?? 0), 0);
  const fresh = [
    ["Trial counts", d.trialsFile, `pulled ${day(d.trials.generated)}, registry data of ${day(d.trials.registry_data_timestamp)}`],
    ["CIViC evidence", d.civicFile, `pulled ${day(d.civic.generated)}`],
    ["US drug labels", d.usFile, `pulled ${day(d.us.generated)}, openFDA updated ${day(d.us.openfda_last_updated)}`],
    ["EU authorisations", d.euFile, `pulled ${day(d.eu.generated)}`],
    ["First US approvals", d.fdaFile, `pulled ${day(d.fda.generated)}`],
    ["Dataset registry", "data/datasets.yaml", `sizes checked ${day(d.datasets.verified)}`],
    ["Case numbers", "data/epidemiology.yaml", `US read ${day(us.accessed)}, world GLOBOCAN 2024`],
    ["Sources", "research/sources.json", `verified ${day(d.sources.generated)}`],
    ["Entity list", "research/entities.json", `built ${day(d.entitiesGenerated)}`],
  ];
  const downloads = [
    ["data/datasets.yaml", "Every public dataset the atlas points to, with its size"],
    ["data/epidemiology.yaml", "US 2026 estimates, US and UK rates by type, and world 2024 numbers"],
    [d.usFile, "US drug labels matched to atlas pages"],
    [d.euFile, "EU authorisations matched to atlas pages"],
    [d.trialsFile, "Trial counts per subtype, with every API call"],
    [d.civicFile, "CIViC lymphoma diseases and evidence counts"],
    ["research/sources.json", "All sources, verified against PubMed"],
    ["research/entities.json", "The WHO-HAEM5 and ICC 2022 entity list"],
    ["schema/subtype.schema.json", "The schema every atlas file follows"],
  ];
  return html`${pageHead({
    label: "Data and licences",
    title: `Every number on this site comes from a file you can download. ${total} public datasets are listed.`,
    lede: "The atlas is a set of YAML and JSON files. The site is built from them, and so is every chart. Here is where each file comes from, how fresh it is, and how you may reuse it.",
  })}
<section class="wrap sec-wide" id="licences" data-rs aria-labelledby="lic-h">
  <h2 id="lic-h" data-r>Licences</h2>
  <dl class="ledger" data-r>
    <div class="lr"><dt>Code</dt><dd><div class="lr-text">MIT licence. Use it for anything, keep the notice. <a href="/files/LICENSE">Read LICENSE</a>.</div></dd></div>
    <div class="lr"><dt>Content and data</dt><dd><div class="lr-text">Creative Commons Attribution 4.0 (CC BY 4.0). Reuse it, credit "Tackle Lymphoma contributors". <a href="/files/LICENSE-CONTENT.txt">Read LICENSE-CONTENT.txt</a>.</div></dd></div>
    <div class="lr"><dt>Third-party data</dt><dd><div class="lr-text">Each source keeps its own terms. openFDA is public domain, CIViC is CC0, EMA content may be reused with acknowledgement, and papers belong to their publishers. We link, cite and paraphrase. We never copy figures or full text.</div></dd></div>
  </dl>
</section>
<section class="wrap sec-wide" id="cite" data-rs aria-labelledby="cite-h">
  <h2 id="cite-h" data-r>How to cite</h2>
  <p class="cite-box" data-r>Tackle Lymphoma contributors (2026). Tackle Lymphoma: an open, cited atlas of lymphoma. Version ${ctx.version}.${SITE_URL || REPO_URL ? ` ${SITE_URL || REPO_URL}` : ""}</p>
  <p class="sec-note" data-r>Machine-readable: <a href="/files/CITATION.cff">CITATION.cff</a>. Cite the original paper for any single fact as well; every fact names it.</p>
</section>
<section class="wrap sec-wide" id="numbers" data-rs aria-labelledby="num-h">
  <h2 id="num-h" data-r>The big numbers</h2>
  <div class="table-scroll" data-r><table>
    <caption>${us.title}, estimates. ${us.note}</caption>
    <thead><tr><th scope="col">Group</th><th scope="col">New cases, estimated</th><th scope="col">Deaths, estimated</th><th scope="col">5-year relative survival</th><th scope="col">Median age at diagnosis</th><th scope="col">Source</th></tr></thead>
    <tbody>${us.groups.map((g) => html`<tr><th scope="row">${g.name}</th><td>${num(g.new_cases_estimated)}</td><td>${num(g.deaths_estimated)}</td><td>${g.five_year_relative_survival_percent}% (${g.survival_period})</td><td>${g.median_age_at_diagnosis}</td><td>${cites(d, g.sources)}</td></tr>`)}</tbody>
  </table></div>
  <dl class="ledger" data-r>
    <div class="lr"><dt>World, non-Hodgkin, 2024</dt><dd><div class="lr-text">${num(w.nhl.new_cases)} new cases (age-standardised ${w.nhl.incidence_asr_per_100k} per 100,000) and ${num(w.nhl.deaths)} deaths (${w.nhl.mortality_asr_per_100k} per 100,000). GLOBOCAN estimates.</div><div class="lr-src">${cites(d, w.nhl.sources, { long: true })}</div></dd></div>
    <div class="lr"><dt>World, Hodgkin, 2024</dt><dd><div class="lr-text">${num(w.hodgkin.new_cases)} new cases (${w.hodgkin.incidence_asr_per_100k} per 100,000) and ${num(w.hodgkin.deaths)} deaths (${w.hodgkin.mortality_asr_per_100k} per 100,000). GLOBOCAN estimates.</div><div class="lr-src">${cites(d, w.hodgkin.sources, { long: true })}</div></dd></div>
    <div class="lr"><dt>World, non-Hodgkin, 2045</dt><dd><div class="lr-text">Projected ${num(d.epi.world_2045.new_cases)} new cases and ${num(d.epi.world_2045.deaths)} deaths, from the 2022 estimates.</div><div class="lr-src">${cites(d, d.epi.world_2045.sources, { long: true })}</div></dd></div>
  </dl>
  <h3 class="sub-h" data-r>By type</h3>
  <div class="table-scroll" data-r><table>
    <caption>${byType.title}. ${byType.note}</caption>
    <thead><tr><th scope="col">Type</th><th scope="col">New cases per 100,000</th><th scope="col">Deaths per 100,000</th><th scope="col">5-year relative survival</th><th scope="col">Median age</th><th scope="col">Source</th></tr></thead>
    <tbody>${byType.types.map((t) => html`<tr><th scope="row">${d.entityBySlug.get(t.atlas_page) ? html`<a href="/atlas/${t.atlas_page}">${t.name}</a>` : t.name}</th><td>${t.new_cases_per_100k}</td><td>${Number(t.deaths_per_100k).toFixed(1)}${t.deaths_period ? ` (${t.deaths_period})` : ""}</td><td>${t.five_year_relative_survival_percent}% (${t.survival_period})</td><td>${t.median_age_at_diagnosis}</td><td>${cites(d, t.sources)}</td></tr>`)}</tbody>
  </table></div>
  <div class="table-scroll" data-r><table>
    <caption>${uk.title}. ${uk.note}</caption>
    <thead><tr><th scope="col">Type</th><th scope="col">New cases per 100,000 a year</th><th scope="col">Share of lymphomas</th><th scope="col">Median age</th></tr></thead>
    <tbody>${uk.types.map((t) => html`<tr><th scope="row">${d.entityBySlug.get(t.atlas_page) ? html`<a href="/atlas/${t.atlas_page}">${t.source_name}</a>` : t.source_name}</th><td>${t.rate_per_100k}</td><td>${t.share_percent}%</td><td>${t.median_age}</td></tr>`)}</tbody>
  </table></div>
  <p class="sec-note" data-r>${cites(d, uk.sources, { long: true })}. Rates describe groups and cannot predict one person. ${d.entities.length - new Set(byType.types.concat(uk.types).map((t) => t.atlas_page).filter(Boolean)).size} of the ${d.entities.length} entries still have no cited rate: tasks <a href="/contribute/tasks#incidence-gfi-001-to-gfi-010">GFI-001 to GFI-010</a>.</p>
</section>
<section class="wrap sec-wide" id="approvals" data-rs aria-labelledby="ap-h">
  <h2 id="ap-h" data-r>How approvals were matched</h2>
  <dl class="ledger" data-r>
    <div class="lr"><dt>US labels</dt><dd><div class="lr-text">${d.us.method}</div><div class="lr-src">${cites(d, ["openfda-labels"], { long: true })}</div></dd></div>
    <div class="lr"><dt>EU medicines</dt><dd><div class="lr-text">${d.eu.method}</div><div class="lr-src">${cites(d, ["ema-medicines-report"], { long: true })}</div></dd></div>
    <div class="lr"><dt>First US approval</dt><dd><div class="lr-text">${d.fda.means}. ${approvalRows(d).length} medicines are on the timeline.</div><div class="lr-src">${cites(d, ["openfda-drugsfda", "fda-cell-gene-therapy"], { long: true })}</div></dd></div>
  </dl>
  <ul class="caveats" data-r>${[...d.us.caveats, ...d.eu.caveats].map((c) => html`<li>${c}</li>`)}</ul>
</section>
<section class="wrap sec-wide" id="datasets" data-rs aria-labelledby="ds-h">
  <h2 id="ds-h" data-r>${total} public datasets, checked ${day(d.datasets.verified)}</h2>
  ${regs.map((k) => html`<div class="table-scroll" data-r><table>
    <caption>${regName[k]}, ${plural(d.datasets[k].length, "dataset")}</caption>
    <thead><tr><th scope="col">Id</th><th scope="col">Size</th><th scope="col">What it holds</th><th scope="col">Atlas pages</th></tr></thead>
    <tbody>${d.datasets[k].map((x) => html`<tr><th scope="row"><a href="${x.url}" rel="noopener">${x.id}</a></th><td>${num(x.size)} ${x.unit}</td><td class="wide">${x.what}${x.paper ? html` ${cites(d, [x.paper])}` : ""}</td><td class="wide">${(x.subtypes ?? []).map((s, i) => html`${i ? ", " : ""}${d.entityBySlug.get(s) ? html`<a href="/atlas/${s}">${d.entityBySlug.get(s).who_haem5}</a>` : s}`)}</td></tr>`)}</tbody>
  </table></div>`)}
</section>
<section class="wrap sec-wide" id="downloads" data-rs aria-labelledby="dl-h">
  <h2 id="dl-h" data-r>Download the files</h2>
  <div class="ctas dl-all" data-r><a class="btn" href="${ZIP_PATH}" download>Download everything, ${fileSize(ctx.zipBytes)} zip ${icon("download-simple")}</a>${arrowLink("/files", `Browse all ${ctx.files.size} files`)}</div>
  <ul class="files files-wide" data-r>${downloads.map(([f, what]) => html`<li><a href="/files/${f}">${f}</a><span>${what}</span></li>`)}</ul>
  <p class="sec-note" data-r>Every atlas page and question page links its own data file too.</p>
</section>
<section class="wrap sec-wide" id="freshness" data-rs aria-labelledby="fr-h">
  <h2 id="fr-h" data-r>How fresh each file is</h2>
  <div class="table-scroll" data-r><table>
    <thead><tr><th scope="col">What</th><th scope="col">File</th><th scope="col">Date</th></tr></thead>
    <tbody>${fresh.map(([what, f, when]) => html`<tr><th scope="row">${what}</th><td><a href="/files/${f}">${f}</a></td><td class="wide">${when}</td></tr>`)}</tbody>
  </table></div>
</section>`;
}

// ---------------------------------------------------------------------------------------------
// Every published file, grouped by folder. The longest matching prefix wins.
const FILE_GROUPS = [
  { prefix: "data/subtypes/", title: "Atlas entries", what: "One file per entry in the 2022 WHO and ICC classifications. Each fact carries its source keys." },
  { prefix: "data/questions/", title: "Open questions", what: "One file per question, with the evidence so far and the public data that could test it." },
  { prefix: "data/", title: "Shared data", what: "The dataset registry, the case numbers, the drug label data and the contributors wall." },
  { prefix: "analyses/01-mutation-frequencies/", title: "Analysis 01, mutation frequencies", what: "The code, the saved API responses, the results and the figures." },
  { prefix: "analyses/02-trial-landscape/", title: "Analysis 02, the trial landscape", what: "The code, the saved API responses, the results and the figures." },
  { prefix: "analyses/", title: "Analyses, shared", what: "The rules for an analysis and the helpers they share." },
  { prefix: "research/raw/", title: "Raw research data", what: "Saved responses from the public APIs, each with the day it was pulled." },
  { prefix: "research/scripts/", title: "Research scripts", what: "Python, standard library only. Each one refreshes one data file." },
  { prefix: "research/", title: "Research", what: "The write-up behind the atlas, the source list and the entity list." },
  { prefix: "schema/", title: "Schemas", what: "The rules every data file is checked against." },
  { prefix: "scripts/", title: "Project scripts", what: "The validator, the local preview server and the drug label refresh." },
  { prefix: "site/", title: "Site code", what: "The generator that turns the data files into these pages. Plain Node, no framework." },
  { prefix: "tests/", title: "Site checks", what: "The browser checks for layout, accessibility, contrast, motion and links." },
  { prefix: "issues/", title: "Tasks", what: "The good first tasks, as one file." },
  { prefix: "", title: "Project documents", what: "The guide, the review rules, the licences, the citation file and the settings." },
];
const fileGroup = (file) => FILE_GROUPS.filter((g) => file.startsWith(g.prefix)).sort((a, b) => b.prefix.length - a.prefix.length)[0];
const groupId = (g) => (g.prefix ? g.prefix.replace(/\/$/, "").replace(/\//g, "-") : "project");

export function filesPage(d, ctx) {
  const all = [...ctx.files.entries()];
  const total = all.reduce((s, [, bytes]) => s + bytes, 0);
  const groups = FILE_GROUPS.map((g) => ({ ...g, id: groupId(g), list: all.filter(([f]) => fileGroup(f) === g).sort(([a], [b]) => a.localeCompare(b)) })).filter((g) => g.list.length);
  const list = (g) => html`<ul class="files files-cols">${g.list.map(([f, bytes]) => html`<li><a href="/files/${f}">${f.slice(g.prefix.length)}</a> <span>${fileSize(bytes)}</span></li>`)}</ul>`;
  return html`${pageHead({
    label: `Every file, built on ${day(ctx.buildDate)}`,
    title: `The whole project is ${num(all.length)} files, ${fileSize(total)}. Read any of them, or take them all.`,
    lede: "The data, the analyses with their saved API responses, the research notes and the code that builds this site. Code is MIT, content and data are CC BY 4.0.",
    after: html`${homeNote({ files: false })}<div class="ctas" data-r><a class="btn" href="${ZIP_PATH}" download>Download everything, ${fileSize(ctx.zipBytes)} zip ${icon("download-simple")}</a>${arrowLink("/data#licences", "Read the licences")}</div>`,
  })}
${groups.map((g) => html`<section class="wrap sec-wide file-group" id="${g.id}" aria-labelledby="${g.id}-h" data-rs>
  <h2 id="${g.id}-h" data-r>${g.title}</h2>
  <p data-r>${g.what} ${plural(g.list.length, "file")}${g.prefix ? html` in <code>${g.prefix}</code>` : ""}.</p>
  <div data-r>${g.list.length > 20 ? html`<details class="more-files"><summary>Show all ${g.list.length} files</summary>${list(g)}</details>` : list(g)}</div>
</section>`)}
<section class="wrap sec-wide" data-rs><p class="atlas-note" data-r>The zip also holds a few settings files whose names start with a dot: the issue and pull request templates, the workflow that runs the validator, and <code>.gitignore</code>.</p></section>`;
}

export function sourcesPage(d, ctx) {
  const papers = Object.keys(d.sources.papers).sort((a, b) => {
    const x = d.sources.papers[a];
    const y = d.sources.papers[b];
    return String(y.year).localeCompare(String(x.year)) || x.first_author.localeCompare(y.first_author);
  });
  const others = Object.keys(d.sources.other_sources).sort();
  return html`${pageHead({
    label: `Sources, verified ${day(d.sources.generated)}`,
    title: `${papers.length + others.length} sources: ${papers.length} papers checked against PubMed and ${others.length} public databases and registries.`,
    lede: "Every fact on the site names one or more of these. Each paper was checked for its PMID, DOI, title and year before it was added.",
  })}
<section class="wrap sec-wide" data-rs aria-labelledby="pp-h"><h2 id="pp-h" data-r>Papers, newest first</h2><ol class="srclist" data-r>${papers.map((k) => sourceItem(d, k))}</ol></section>
<section class="wrap sec-wide" data-rs aria-labelledby="ot-h"><h2 id="ot-h" data-r>Databases, registries and other sources</h2><ol class="srclist" data-r>${others.map((k) => sourceItem(d, k))}</ol></section>`;
}

// ---------------------------------------------------------------------------------------------
export function notFound(d) {
  return html`${pageHead({
    label: "Page not found",
    title: `This page does not exist. ${d.entities.length} atlas entries do.`,
    lede: "The address may be old, or mistyped. These three places cover most of the site.",
    after: html`<div class="ctas" data-r><a class="btn" href="/atlas">Open the atlas ${icon("arrow-right")}</a>${arrowLink("/questions", "Browse the open questions")}${arrowLink("/", "Go to the home page")}</div>`,
  })}`;
}
