// Home, the atlas index and one page per entry.
import { html, raw, icon, num, day, pct, plural, slashBreak } from "./util.mjs";
import { cites, sourceOf, pageHead, arrowLink, homeNote } from "./layout.mjs";
import { REPO_URL, HOME_NOTE } from "../config.mjs";
import { LINEAGES } from "./data.mjs";
import {
  trialChart, headlineCounts, usChart, geneHeatmap, approvalsTimeline, approvalRows, civicChart,
  mapFilters, lineageColumns, familyMap, TRIAL_LABEL,
} from "./components.mjs";

export const DIFFICULTY = [
  { key: "student", label: "Student", hint: "Python and curiosity are enough" },
  { key: "researcher", label: "Researcher", hint: "Needs research methods" },
  { key: "lab", label: "Lab", hint: "Needs a lab or clinical data" },
];
const lowerFirst = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const survivalCaution = "This is a group number and cannot predict what will happen to one person.";
// Free helplines, read 22 Dec 2026. Each cites its entry in research/sources.json.
const HELPLINES = [
  { name: "Lymphoma Action (UK)", tel: "0808 808 5555", hours: "Monday to Friday, 10am to 3pm", src: "lymphoma-action" },
  { name: "Blood Cancer United (US), formerly the Leukemia & Lymphoma Society", tel: "1-800-955-4572", hours: "Monday to Friday, 9am to 9pm ET", src: "blood-cancer-united" },
  { name: "Lymphoma Research Foundation (US)", tel: "1-800-500-9976", hours: "Monday to Friday, 9:30am to 7:30pm ET", src: "lrf" },
  { name: "NCI Cancer Information Service (US)", tel: "1-800-422-6237", hours: "Monday to Friday, 9am to 9pm ET, English and Spanish", src: "nci-cis" },
  { name: "Elsewhere", tel: "", hours: "", extra: html`Find a patient group in your country through the <a href="https://lymphomacoalition.org/member-organisation/" rel="noopener">Lymphoma Coalition</a>.`, src: "lymphoma-coalition" },
];
const yyyymmdd = (s) => String(s ?? "").replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
const lineageLabel = (key) => LINEAGES.find((l) => l.key === key)?.label ?? key;

// ---------------------------------------------------------------------------------------------
export function home(d, ctx) {
  const { top, low, atll } = headlineCounts(d);
  const topName = top.key === "dlbcl-nos" ? "the most common lymphoma" : TRIAL_LABEL[top.key];
  const dlbclUK = d.epiForPage("dlbcl-nos").uk;

  // Chart band facts, computed from the data the charts draw.
  const peak = [...d.a1.bySubtype].sort((a, b) => Number(b.percent) - Number(a.percent))[0];
  const approvals = approvalRows(d);
  const firstYear = approvals[0]?.us.slice(0, 4);
  const civicEmpty = d.civic.diseases.filter((x) => x.evidence_items === 0).length;
  const nhl = d.epi.us_2026.groups.find((g) => g.key === "nhl");
  const world = d.epi.world_2024.nhl;
  const firstTask = d.gfiById.get("GFI-034") ?? d.gfi[0];
  const altTask = d.gfiById.get("GFI-050") ?? d.gfi[1];
  const withData = new Set((d.epi.us_by_type?.types ?? []).concat(d.epi.uk_by_type?.types ?? []).map((t) => t.atlas_page).filter(Boolean)).size;

  const bandRow = (h, text, chart) => html`<div class="band-row" data-rs>
    <div class="band-text"><h3 data-r>${h}</h3>${text}</div>
    <div class="band-chart">${chart}</div>
  </div>`;

  return html`
<section class="hero wrap" data-rs aria-labelledby="hero-h">
  <div class="hero-text">
    <p class="label" data-r>Open lymphoma atlas, updated ${day(d.trials.generated)}</p>
    <h1 id="hero-h" data-r>${num(top.n)} open trials for ${topName}. ${num(low.n)} for ${lowerFirst(low.label)}.</h1>
    <p class="lede" data-r>An open, cited atlas of the ${d.entities.length} lymphoid entries in the 2022 WHO and ICC classifications, ${d.questions.length} open research questions, and the public data to test them. Every fact links to its source.</p>
    <p class="hero-what" data-r><strong>What this is:</strong> published research facts about lymphoma, each with a source. <strong>What it is not:</strong> medical advice. It cannot diagnose anyone or tell anyone what treatment to have. <a href="/disclaimer">Read the note</a>.</p>
    <div class="ctas" data-r>
      <a class="btn" href="/atlas">Explore all ${d.entities.length} entries ${icon("arrow-right")}</a>
      ${arrowLink("/contribute/tasks", `Pick one of ${d.gfi.length} open tasks`)}
    </div>
    <p class="src" data-r>Trial counts: ClinicalTrials.gov API v2, interventional studies open on ${day(d.trials.generated)}, counted by MeSH term. Registry data from ${day(d.trials.registry_data_timestamp)}. Counted by quoted phrase instead, the two numbers are ${num(top.phrase)} and ${num(low.phrase)}. For some rare lymphomas the method matters more: adult T-cell leukaemia/lymphoma gets ${num(atll.n)} by MeSH term and ${num(atll.phrase)} by phrase (<a href="/analyses/02-trial-landscape">analysis 02</a>). "Most common": ${pct(dlbclUK.share_percent)} of the ${num(d.epi.uk_by_type.people)} lymphomas in one UK registry, which leaves out chronic lymphocytic leukaemia (${cites(d, dlbclUK.sources)}).</p>
  </div>
  ${trialChart(d)}
</section>

<section class="fork wrap" data-rs aria-labelledby="fork-h">
  <h2 id="fork-h" class="sr">Where to start</h2>
  <ul class="doors" data-r>
    <li><a href="/atlas"><span class="door-h">${icon("users-three")}A patient or a family member</span><span class="door-p">Find a subtype by any name, in plain words, with where to get help. This is information, not advice.</span><span class="link">Open the atlas ${icon("arrow-right")}</span></a></li>
    <li><a href="/questions"><span class="door-h">${icon("flask")}A researcher</span><span class="door-p">${d.questions.length} open questions, two reproducible analyses, and the public datasets to test them.</span><span class="link">See the questions ${icon("arrow-right")}</span></a></li>
    <li><a href="/contribute"><span class="door-h">${icon("git-pull-request")}A contributor</span><span class="door-p">${d.gfi.length} small tasks and ${d.stubs.length} pages waiting. Fix one fact, with one citation.</span><span class="link">Start contributing ${icon("arrow-right")}</span></a></li>
  </ul>
</section>

<section class="map wrap" id="map" data-rs aria-labelledby="map-h">
  <h2 id="map-h" data-r>${d.full.length} entries have a full, cited page. ${d.stubs.length} still need a contributor.</h2>
  <p class="lede" data-r>Every entry in the 2022 WHO and ICC classifications is listed, so every gap is visible. Search by any name a subtype is known by. Counted from the repository on ${day(ctx.buildDate)}.</p>
  ${mapFilters(d, { id: "map-q" })}
  ${lineageColumns(d)}
</section>

<section class="band" aria-labelledby="band-h">
  <div class="wrap">
    <div class="band-head" data-rs>
      <p class="label" data-r>Built only from files you can download</p>
      <h2 id="band-h" data-r>Four charts from four public sources, each with the day it was pulled.</h2>
    </div>
    ${bandRow(
      `${num(nhl.new_cases_estimated)} new cases of non-Hodgkin lymphoma are estimated for the US in 2026.`,
      html`<p data-r>Worldwide, GLOBOCAN estimated ${num(world.new_cases)} new cases and ${num(world.deaths)} deaths in 2024 ${cites(d, world.sources)}.</p>
      <p data-r>Rates for ${withData} of the ${d.entities.length} entries come from SEER and a UK registry; the rest still need a source.</p>
      <p data-r>${arrowLink("/data#numbers", "See every number and its source")}</p>`,
      usChart(d),
    )}
    ${bandRow(
      `In ${lowerFirst(peak.subtype)} lymphoma on one panel, ${pct(peak.percent)} of cases carry a ${peak.gene} mutation.`,
      html`<p data-r>Each subtype has its own pattern. Mantle cell lymphoma stands out for ATM, Burkitt lymphoma for MYC and ID3. ${peak.altered} of ${peak.cases} cases, MD Anderson cohort.</p>
      <p data-r>${arrowLink("/analyses/01-mutation-frequencies", "Read analysis 01 and rerun it")}</p>`,
      geneHeatmap(d),
    )}
    ${bandRow(
      `${approvals.length} medicines have a current US label that names an entry in this atlas. The oldest was first approved in ${firstYear}.`,
      html`<p data-r>Each medicine sits at the year the FDA first approved it, for any use, from old chemotherapies to today's cell therapies. Each atlas page links the current labels that name it, and lists apart the approvals the FDA has withdrawn.</p>
      <p data-r>${arrowLink("/data#approvals", "How the approvals were matched")}</p>`,
      approvalsTimeline(d),
    )}
    ${bandRow(
      `${civicEmpty} of ${d.civic.disease_count} lymphoma diseases in CIViC hold no curated evidence yet.`,
      html`<p data-r>CIViC is an open knowledgebase of what genetic changes mean for cancer care. Curating one evidence item there helps everyone, and task GFI-039 shows how.</p>
      <p data-r>${arrowLink("/contribute/tasks#gfi-039", "Open task GFI-039")}</p>`,
      civicChart(d),
    )}
  </div>
</section>

<section class="board wrap" data-rs aria-labelledby="qs-h">
  <h2 id="qs-h" data-r>${d.questions.length} open questions, sorted by who can start them.</h2>
  <p class="lede" data-r>Each question names the public data that could move it. Start where your skills are.</p>
  <div class="qcols">${DIFFICULTY.map((lv) => {
    const list = d.questions.filter((q) => q.difficulty === lv.key);
    return html`<div class="qcol" data-r>
      <h3 class="qcol-head">${lv.label}<span>${plural(list.length, "question")}</span></h3>
      <p class="qcol-hint">${lv.hint}</p>
      <ul class="qlist">${list.slice(0, 3).map((q) => html`<li><a class="qcard" href="/questions/${q.id.toLowerCase()}"><span class="qid">${q.id}</span><span class="qtext">${q.question}</span></a></li>`)}</ul>
    </div>`;
  })}</div>
  <p class="board-more" data-r>${arrowLink("/questions", `See all ${d.questions.length} questions, easiest first`)}</p>
</section>

<section class="contrib" aria-labelledby="ct-h">
  <div class="wrap" data-rs>
    <p class="label" data-r>Contribute</p>
    <h2 id="ct-h" data-r>${d.gfi.length} open tasks, each small enough for one pull request.</h2>
    ${homeNote()}
    <dl class="counters" data-r>
      <div><dt>Open tasks</dt><dd>${d.gfi.length}</dd></div>
      <div><dt>Entries to write up</dt><dd>${d.stubs.length}</dd></div>
      <div><dt>Open questions</dt><dd>${d.questions.length}</dd></div>
      <div><dt>Outside contributors</dt><dd>${d.contributors.people.length}</dd></div>
    </dl>
    <p class="counters-date" data-r>Counted on ${day(ctx.buildDate)}.</p>
    <div class="contrib-grid">
      <div class="first-task" data-r>
        <h3>The smallest first task</h3>
        <a class="task" href="/contribute/tasks#${firstTask.id.toLowerCase()}"><span class="qid">${firstTask.id}</span><span class="qtext">${firstTask.title}</span><span class="task-meta">A browser and a spreadsheet are enough. No account needed.</span></a>
        <p class="task-alt">Or <a href="/contribute/tasks#${altTask.id.toLowerCase()}">${altTask.id}: ${lowerFirst(altTask.title)}</a>, which needs reading one recent paper.</p>
        <p>${arrowLink("/contribute", "See how a change gets made")}</p>
      </div>
      <div class="recent" data-r>
        <h3>Recent changes</h3>
        ${recentChanges(d, 6)}
      </div>
      <div class="people" data-r>
        <h3>Who has contributed</h3>
        ${contributorWall(d)}
      </div>
    </div>
  </div>
</section>`;
}

// The latest lines of the changelog, and the opt-in wall. Both are written by people, never read from git.
export const recentChanges = (d, n) =>
  html`<ol class="changes">${d.changes.slice(0, n).map((c) => html`<li><span class="change-date">${day(c.date)}</span><span class="change-text">${c.what}</span></li>`)}</ol>`;
export function contributorWall(d) {
  const people = d.contributors.people;
  if (!people.length) {
    return html`<p class="wall-empty">Nobody from outside yet.</p>
    <p class="wall-note">When the repository opens, everyone who gets a change merged can ask to be named here. Nobody is named without asking.</p>`;
  }
  return html`<ul class="wall">${people.map((p) => html`<li>${p.url ? html`<a href="${p.url}" rel="noopener">${p.name}</a>` : p.name}${p.since ? html`<span>Since ${day(p.since)}</span>` : ""}</li>`)}</ul>
    <p class="wall-note">Opt-in: everyone here asked to be named.</p>`;
}

// ---------------------------------------------------------------------------------------------
export function atlasIndex(d, ctx) {
  const ctxNote = d.contextOnly.length;
  return html`${pageHead({
    label: `The atlas, counted on ${day(ctx.buildDate)}`,
    title: `${d.entities.length} lymphoid entries across the 2022 WHO and ICC classifications. ${d.full.length} have a full, cited page.`,
    lede: `Grouped by lineage and family, in the order WHO-HAEM5 lists them, with the ICC 2022 name where it differs. Search by any name, including common names and US spellings. ${d.stubs.length} entries are stubs: the names are right and the page is waiting for a contributor.`,
  })}
<section class="wrap atlas" id="find" data-rs>
  ${mapFilters(d, { id: "atlas-q" })}
  ${familyMap(d)}
  <p class="atlas-note" data-r>${ctxNote} more WHO-HAEM5 entries are listed for context only and have no page here, because they sit outside lymphoma (for example plasma cell neoplasms). The full list is in <a href="/files/research/entities.json">research/entities.json</a>.</p>
</section>`;
}

// ---------------------------------------------------------------------------------------------
// One entry page. Full pages read as a ledger: label, fact, sources. Stubs are invitations.
function row(d, label, body, keys) {
  return html`<div class="lr"><dt>${label}</dt><dd><div class="lr-text">${body}</div>${keys?.length ? html`<div class="lr-src">${cites(d, keys, { long: true })}</div>` : ""}</dd></div>`;
}
// A row that states a medical fact. "Every fact links to its source" is a promise, so a fact without one stops the build.
function fact(d, label, body, keys) {
  if (!keys?.length) throw new Error(`"${label}" states a fact without a source. Add its source key to the data file.`);
  return row(d, label, body, keys);
}
const section = (id, title, inner, extra = "") => html`<section class="sec" id="${id}" aria-labelledby="${id}-h" data-rs><h2 id="${id}-h" data-r>${title}</h2>${extra}<div data-r>${inner}</div></section>`;

export function subtypePage(d, slug, ctx) {
  const s = d.subtypes.get(slug);
  const e = d.entityBySlug.get(slug);
  const full = s.depth === "full";
  const used = new Set();
  const use = (keys) => (keys ?? []).forEach((k) => used.add(k));
  const L = lineageLabel(e.lineage);
  const parts = [];

  // Names
  const n = s.names;
  use(s.classification?.who_vs_icc?.sources);
  use(n.note?.sources);
  const inWho = e.in_who !== false;
  const names = html`<dl class="names">
    <div><dt>${inWho ? "WHO-HAEM5 name" : "Name"}</dt><dd>${n.who_haem5}</dd></div>
    ${inWho ? html`<div><dt>ICC 2022 name</dt><dd>${n.icc_2022 ?? "The same"}</dd></div>` : n.icc_2022 ? html`<div><dt>ICC 2022 name</dt><dd>${n.icc_2022}</dd></div>` : ""}
    ${!inWho ? html`<div><dt>In the classifications</dt><dd>${e.status}</dd></div>` : ""}
    ${n.short ? html`<div><dt>Short name</dt><dd>${n.short}</dd></div>` : ""}
    ${n.also_called?.length ? html`<div><dt>Also called</dt><dd>${n.also_called.join(", ")}</dd></div>` : ""}
    <div><dt>Lineage</dt><dd>${L}</dd></div>
    <div><dt>Family</dt><dd>${s.classification.family}</dd></div>
    ${inWho ? html`<div><dt>New in WHO-HAEM5</dt><dd>${s.classification.new_in_haem5 ? "Yes" : "No"}</dd></div>` : ""}
    <div><dt>Page status</dt><dd>${full ? (s.review?.status === "reviewed" ? "Reviewed" : "Draft, waiting for a second reviewer") : "Stub, needs a contributor"}</dd></div>
    <div><dt>Last checked</dt><dd>${day(s.review?.last_checked)}</dd></div>
  </dl>
  ${s.classification?.who_vs_icc ? html`<p class="names-note">${s.classification.who_vs_icc.text} ${cites(d, s.classification.who_vs_icc.sources)}</p>` : ""}
  ${n.note ? html`<p class="names-note">${n.note.text} ${cites(d, n.note.sources)}</p>` : ""}`;

  // In brief
  const brief = [];
  if (s.summary) { use(s.summary.sources); brief.push(fact(d, "Summary", s.summary.text, s.summary.sources)); }
  if (s.cell_of_origin) { use(s.cell_of_origin.sources); brief.push(fact(d, "Cell of origin", s.cell_of_origin.text, s.cell_of_origin.sources)); }
  if (brief.length) parts.push(section("brief", "In brief", html`<dl class="ledger">${brief}</dl>`));

  // Who gets it. Central tables (SEER by type, one UK registry) are matched to this page by slug.
  const epi = [];
  const { us: epiUS, uk: epiUK } = d.epiForPage(slug);
  let haveCommon = false;
  for (const f of s.epidemiology?.facts ?? []) { use(f.sources); haveCommon = true; epi.push(fact(d, "How common", f.text, f.sources)); }
  if (epiUS) {
    use(epiUS.sources); haveCommon = true;
    const cases = d.epi.us_by_type.title.match(/\d{4} to \d{4}/)?.[0] ?? "recent years";
    const years = epiUS.deaths_period ? `cases ${cases}, deaths ${epiUS.deaths_period}` : cases;
    epi.push(fact(d, "How common, US", html`About ${epiUS.new_cases_per_100k} new cases and ${Number(epiUS.deaths_per_100k).toFixed(1)} deaths per 100,000 people a year (age-adjusted, ${years}).`, epiUS.sources));
  }
  if (epiUK) {
    use(epiUK.sources); haveCommon = true;
    epi.push(fact(d, "How common, UK", html`About ${epiUK.rate_per_100k} new cases per 100,000 people a year, ${pct((epiUK.share_percent), 1)} of all lymphomas in one UK region${epiUK.partial_period ? ` (${epiUK.partial_period})` : ""}. Counted as "${epiUK.source_name}".`, epiUK.sources));
  }
  if (epiUS?.five_year_relative_survival_percent) {
    epi.push(fact(d, "Survival, US", html`5-year relative survival was ${epiUS.five_year_relative_survival_percent}% (${epiUS.survival_period.replace("-", " to ")}). It estimates how many people survive the cancer itself, leaving out other causes of death, so it is not the share still alive. ${survivalCaution}`, epiUS.sources));
  }
  // The page's own cited line comes first. The two tables then add the countries it does not cover.
  const ownAge = s.epidemiology?.typical_age;
  if (ownAge) { use(ownAge.sources); epi.push(fact(d, "Typical age", ownAge.text, ownAge.sources)); }
  const usAge = ownAge ? null : epiUS?.median_age_at_diagnosis;
  const ukAge = epiUK?.median_age;
  if (usAge || ukAge) {
    const text = usAge && ukAge ? `Half of people are older than about ${usAge} at diagnosis in the US, and ${ukAge} in the UK.` : `Half of people are older than about ${usAge ?? ukAge} at diagnosis in the ${usAge ? "US" : "UK"}.`;
    epi.push(fact(d, ownAge ? "Typical age, UK" : "Typical age", text, [...new Set([...(usAge ? epiUS.sources : []), ...(ukAge ? epiUK.sources : [])])]));
  }
  if (full || epi.length) {
    const gap = (s.needs_contributor ?? []).find((g) => /incidence|how common|rate/i.test(g.what));
    if (!haveCommon && gap) {
      epi.push(row(d, "How common", html`<span class="gap">${icon("circle-dashed")}Not in the repo yet. ${gap.issue ? html`Task <a href="/contribute/tasks#${gap.issue.toLowerCase()}">${gap.issue}</a> asks for it.` : gap.how}</span>`));
    }
    if (epi.length) parts.push(section("who", "Who gets it", html`<dl class="ledger">${epi}</dl>`,
      epiUS || epiUK ? html`<p class="sec-note" data-r>Numbers describe groups of people and cannot predict what will happen to one person.</p>` : ""));
  }

  // Genetics
  if (s.genetics?.length) {
    parts.push(section("genetics", "Genetic changes", html`<dl class="ledger">${s.genetics.map((g) => {
      use(g.sources);
      return fact(d, g.alteration, html`${g.text}${g.frequency ? html` <span class="freq">Frequency: ${g.frequency}.</span>` : ""}${
        g.genes?.length ? html`<span class="genes">${g.genes.map((x) => html`<span class="gene">${x}</span>`)}</span>` : ""
      }`, g.sources);
    })}</dl>`));
  }

  // Diagnosis
  if (s.diagnosis?.facts?.length || s.diagnosis?.markers?.length) {
    const dx = (s.diagnosis.facts ?? []).map((f) => { use(f.sources); return fact(d, "Diagnosis", f.text, f.sources); });
    const mk = (s.diagnosis.markers ?? []).map((m) => { use(m.sources); return fact(d, m.name, m.role, m.sources); });
    parts.push(section("diagnosis", "How it is diagnosed", html`<dl class="ledger">${dx}${mk}</dl>`,
      html`<p class="sec-note" data-r>Diagnosis is made by specialists on tissue. These facts describe what papers report, for learning only.</p>`));
  }

  // Treatment named in guidelines
  if (s.treatment?.guidelines?.length || s.treatment?.facts?.length) {
    const gl = (s.treatment.guidelines ?? []).map((g) => {
      use(g.sources);
      return fact(d, `${g.body} ${g.year}`, html`<span class="gl-title">${g.title}</span>${g.names_first_line ? html`<span class="gl-names">${g.names_first_line}</span>` : ""}`, g.sources);
    });
    const tf = (s.treatment.facts ?? []).map((f) => { use(f.sources); return fact(d, "Reported", f.text, f.sources); });
    parts.push(section("treatment", "Treatment named in guidelines", html`<dl class="ledger">${gl}${tf}</dl>`,
      html`<p class="sec-note" data-r>${icon("info")}Guidelines are named and dated here, never quoted, and only paraphrased where the abstract is public. This is not advice about anyone's care. <a href="/disclaimer">Read the disclaimer</a>.</p>`));
  }

  // Approvals
  const usList = d.us.by_atlas_page?.[slug] ?? [];
  const euList = d.eu.by_atlas_page?.[slug] ?? [];
  const withdrawn = d.withdrawnFor(slug);
  if (usList.length || euList.length || withdrawn.length) {
    const usRows = usList.map((x) => row(d, x.ingredient, html`<span class="appr-class">${x.class}.</span> ${x.labels.map((l, i) => html`${i ? ", " : ""}<a href="https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${l.set_id}" rel="noopener">${l.brand} label</a> <span class="muted">(effective ${day(yyyymmdd(l.effective))})</span>`)}${x.label_count > x.labels.length ? html` <span class="muted">and ${x.label_count - x.labels.length} more generic labels.</span>` : ""}`));
    const euRows = euList.map((x) => row(d, x.ingredient, html`${x.medicines.map((m, i) => html`${i ? ", " : ""}<a href="${m.url}" rel="noopener">${m.medicine}</a> <span class="muted">(first EU authorisation ${day(m.authorised)})</span>`)}`));
    if (withdrawn.length) use(["federal-register-fda"]);
    if (usList.length || euList.length) use(["openfda-labels", "ema-medicines-report"]);
    const wRows = withdrawn.map((w) => row(d, w.brand, html`${w.ingredient}. <span class="muted">Approval ${w.scope === "whole approval" ? "withdrawn" : `for ${lowerFirst(w.named)} withdrawn`} on ${day(w.date)}.</span> ${w.why} <a href="${w.url}" rel="noopener">FDA notice ${icon("arrow-up-right")}</a>`, ["federal-register-fda"]));
    parts.push(section("approvals", "Medicines whose label names it", html`
      ${usRows.length ? html`<h3 class="sub-h">United States, current labels read ${day(d.us.generated)} ${cites(d, ["openfda-labels"])}</h3><dl class="ledger">${usRows}</dl>` : ""}
      ${euRows.length ? html`<h3 class="sub-h">European Union, authorised medicines read ${day(d.eu.generated)} ${cites(d, ["ema-medicines-report"])}</h3><dl class="ledger">${euRows}</dl>` : ""}
      ${wRows.length ? html`<h3 class="sub-h">Approvals the FDA has withdrawn for this entity</h3><dl class="ledger">${wRows}</dl><p class="sec-note">A label file can stay online after its approval ends, so these are shown apart. They are no longer current in the US.</p>` : ""}
      <ul class="caveats">${[d.us.caveats[0], d.us.caveats[2], d.us.caveats[1]].map((c) => html`<li>${c}</li>`)}</ul>`));
  }

  // Trials
  const t = d.trialFor(slug);
  if (t) {
    use(["clinicaltrials-api-v2"]);
    const c = t.counts;
    const a = t.api_calls ?? {};
    const cell = (k, label) => (c[k] == null ? "" : html`<div><dt>${label}</dt><dd>${a[k] ? html`<a href="${a[k]}" rel="noopener">${num(c[k])}</a>` : num(c[k])}</dd></div>`);
    parts.push(section("trials", "Clinical trials", html`
      <dl class="trial-counts">
        ${cell("mesh_open", "Open now, by MeSH term")}
        ${cell("mesh_open_phase3", "Open now, phase 3, by MeSH term")}
        ${cell("mesh_all", "All time, by MeSH term")}
        ${cell("phrase_open", "Open now, by phrase search")}
        ${cell("phrase_all", "All time, by phrase search")}
      </dl>
      <p class="sec-note">Interventional studies on ClinicalTrials.gov, pulled ${day(d.trials.generated)} (registry data of ${day(d.trials.registry_data_timestamp)}). ${t.mesh_term ? html`MeSH term "${t.mesh_term}" is precise but can under-count. ` : "This entity has no MeSH term, so only the phrase count exists. "}The phrase search "${t.phrase}" expands synonyms and over-counts. Each number opens its API call. ${s.trials?.note ?? ""}</p>
      <p><a class="link" href="https://clinicaltrials.gov/search?cond=${encodeURIComponent(t.phrase)}" rel="noopener">Search the registry for "${t.phrase}" ${icon("arrow-up-right")}</a></p>`));
  }

  // Public data
  const ds = s.datasets ?? {};
  const dsRows = [];
  for (const kind of ["cbioportal", "gdc", "geo"]) {
    for (const id of ds[kind] ?? []) {
      const x = d.datasetById.get(`${kind}:${id}`);
      if (!x) continue;
      if (x.paper) use([x.paper]);
      dsRows.push(row(d, { cbioportal: "cBioPortal", gdc: "NCI GDC", geo: "NCBI GEO" }[kind], html`<a href="${x.url}" rel="noopener">${id}</a>: ${x.what} <span class="muted">${num(x.size)} ${x.unit}, checked ${day(d.datasets.verified)}.</span>`, x.paper ? [x.paper] : null));
    }
  }
  for (const id of ds.civic ?? []) {
    const x = d.civicById.get(id);
    if (!x) continue;
    dsRows.push(row(d, "CIViC", html`<a href="${x.url}" rel="noopener">${x.name}</a> <span class="muted">${plural(x.evidence_items, "evidence item")}, read ${day(d.civic.generated)}.</span>`));
  }
  if (dsRows.length) parts.push(section("data", "Public data to work with", html`<dl class="ledger">${dsRows}</dl>`));

  // Open questions
  const oqs = (s.open_questions ?? []).map((id) => d.questionById.get(id)).filter(Boolean);
  if (oqs.length) {
    parts.push(section("questions", "Open questions", html`<ul class="qlist">${oqs.map((q) => html`<li><a class="qcard" href="/questions/${q.id.toLowerCase()}"><span class="qid">${q.id}, ${q.difficulty}</span><span class="qtext">${q.question}</span></a></li>`)}</ul>`));
  }

  // Patient resources, with free helplines anyone can call. The charities are not part of this project.
  {
    use(HELPLINES.map((h) => h.src));
    parts.push(section("patients", "For patients and families", html`
      ${s.patient_resources?.length ? html`<ul class="res">${s.patient_resources.map((r) => html`<li><a href="${r.url}" rel="noopener">${r.name} ${icon("arrow-up-right")}</a></li>`)}</ul>` : ""}
      <h3 class="sub-h">Free helplines</h3>
      <dl class="ledger">${HELPLINES.map((h) => html`<div class="lr"><dt>${h.name}</dt><dd><div class="lr-text">${h.tel ? html`<a href="tel:${h.tel.replace(/[^+\d]/g, "")}">${h.tel}</a>, ${h.hours}.` : ""}${h.extra ? html` ${h.extra}` : ""}</div></dd></div>`)}</dl>
      <p class="sec-note">These charities and services explain lymphoma in plain words and listen. They are not part of this project, and they do not know your case. For anything about your own care, talk to your haematology team. <a href="/disclaimer">Read the note</a>.</p>`));
  }

  // Gaps, as the data file lists them.
  const gaps = s.needs_contributor ?? [];
  if (gaps.length) {
    parts.push(section("gaps", full ? "What this page still needs" : "This entry needs a contributor", html`<ul class="gaps">${gaps.map((g) => html`<li>
      <span class="gap-what">${icon("circle-dashed")}${g.what}</span>
      <span class="gap-how">${g.how}</span>
      ${g.issue ? html`<a class="gap-issue" href="/contribute/tasks#${g.issue.toLowerCase()}">Task ${g.issue}</a>` : ""}
    </li>`)}</ul>`));
  }

  // Sources on this page
  const keys = [...used].filter((k) => d.sources.papers[k] || d.sources.other_sources[k]);
  if (keys.length) {
    parts.push(section("sources", `Sources on this page (${keys.length})`, html`<ol class="srclist">${keys.map((k) => sourceItem(d, k))}</ol>`));
  }

  const stubBanner = full ? "" : html`<div class="invite" data-r>
    <p class="invite-h">${icon("circle-dashed")}This page is a stub</p>
    <p>The names, lineage and family are correct and checked against the 2022 WHO and ICC classifications. Everything else is waiting for someone to add it, one cited fact at a time.</p>
    <div class="ctas">
      <a class="btn" href="/contribute/guide#turn-a-stub-into-a-page">See how to turn it into a page ${icon("arrow-right")}</a>
      ${
        REPO_URL
          ? html`<a class="link" href="${REPO_URL}/edit/main/${s.file}" rel="noopener">Edit this stub on GitHub ${icon("arrow-up-right")}</a>`
          : html`<a class="link" href="/files/${s.file}" download>Download its data file ${icon("download-simple")}</a>`
      }
    </div>
    ${REPO_URL ? "" : html`<p class="invite-note">${HOME_NOTE}</p>`}
  </div>`;

  return html`<article class="entry-page">
<header class="wrap entry-head" data-rs>
  <nav class="crumbs" aria-label="Breadcrumb" data-r><a href="/atlas">Atlas</a> <span aria-hidden="true">/</span> <a href="/atlas?show=${e.lineage}">${L}</a> <span aria-hidden="true">/</span> <span>${s.classification.family}</span></nav>
  <h1 data-r>${slashBreak(n.who_haem5)}</h1>
  <p class="entry-status ${full ? "is-full" : "is-stub"}" data-r><span class="es-main">${full ? html`${icon("check-circle")}Full page, ${s.review?.status === "reviewed" ? "reviewed" : "draft until a second person reviews it"}` : html`${icon("circle-dashed")}Stub, needs a contributor`}</span><span>Last checked ${day(s.review?.last_checked)}</span></p>
  ${stubBanner}
  ${full ? patientFirst(d, s, { epiUS, epiUK }) : ""}
</header>
<div class="wrap entry-body">
  <aside class="entry-aside" data-rs><div data-r>${names}
    <p class="aside-links">${REPO_URL ? html`<a href="${REPO_URL}/edit/main/${s.file}" rel="noopener">${icon("pencil-simple")}Edit this page on GitHub</a>` : ""}<a href="/files/${s.file}" download>${icon("download-simple")}Download the data file</a><a href="/files">${icon("code")}All data and code</a></p>
    ${full && !REPO_URL ? html`<p class="names-note">Found a mistake? ${HOME_NOTE}</p>` : ""}
  </div></aside>
  <div class="entry-main">${parts}</div>
</div>
</article>`;
}

// A short block at the top of a full page, so a first-time visitor gets the plain answers in 10 seconds.
// Every line reuses a fact already cited below; it adds no new claim.
function patientFirst(d, s, { epiUS, epiUK }) {
  const firstSentence = (s.summary?.text ?? "").split(/(?<=\.)\s/)[0];
  const common = epiUS ? `About ${epiUS.new_cases_per_100k} in 100,000 people a year in the US.` : epiUK ? `About ${epiUK.rate_per_100k} in 100,000 people a year (UK).` : null;
  return html`<dl class="patient-first" data-r>
    ${firstSentence ? html`<div><dt>What it is</dt><dd>${firstSentence} <a href="#brief">More</a></dd></div>` : ""}
    ${common ? html`<div><dt>How common</dt><dd>${common} <a href="#who">The numbers</a></dd></div>` : ""}
    <div><dt>Where to get help</dt><dd>A haematology team, and free helplines such as Lymphoma Action on <a href="tel:08088085555">0808 808 5555</a> (UK) or Blood Cancer United on <a href="tel:18009554572">1-800-955-4572</a> (US). <a href="#patients">More</a></dd></div>
    <div><dt>Remember</dt><dd>This page is general information with a source for every fact. It is not medical advice and cannot tell anyone what to do. <a href="/disclaimer">The note</a>.</dd></div>
  </dl>`;
}

export function sourceItem(d, k) {
  const p = d.sources.papers[k];
  if (p) {
    return html`<li id="src-${k}"><span class="src-main">${p.first_author}${p.author_count > 1 ? " and others" : ""} (${p.year}). ${p.title} <span class="src-journal">${p.journal}.</span></span>
      <span class="src-links"><a href="${p.url}" rel="noopener">PubMed ${p.pmid}</a>${p.doi ? html`<a href="https://doi.org/${p.doi}" rel="noopener">DOI</a>` : ""}${p.open_access_full_text ? html`<a href="${p.open_access_full_text}" rel="noopener">Free full text</a>` : ""}</span></li>`;
  }
  const o = d.sources.other_sources[k];
  return html`<li id="src-${k}"><span class="src-main">${o.name}${o.publisher ? html` <span class="src-journal">${o.publisher}.</span>` : ""}${o.accessed ? html` Read ${day(o.accessed)}.` : ""}</span>
    <span class="src-links"><a href="${o.url}" rel="noopener">${new URL(o.url).hostname.replace(/^www\./, "")}</a></span></li>`;
}
