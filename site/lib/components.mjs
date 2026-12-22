// Charts and the classification map. Every chart reads a repo data file and prints its date.
import { html, raw, icon, num, day, pct, wcls } from "./util.mjs";
import { sourceBlock, cites, sourceOf } from "./layout.mjs";
import { LINEAGES } from "./data.mjs";

// Short labels for the trial chart, keyed by the trial registry keys in research/raw/trials-*.json.
export const TRIAL_LABEL = {
  "dlbcl-nos": "Diffuse large B-cell lymphoma",
  "follicular-lymphoma": "Follicular lymphoma",
  "cll-sll": "CLL / SLL",
  "burkitt-lymphoma": "Burkitt lymphoma",
  "mantle-cell-lymphoma": "Mantle cell lymphoma",
  "classic-hodgkin-lymphoma": "Classic Hodgkin lymphoma",
  "malt-lymphoma": "Marginal zone lymphoma, all sites",
  "ptcl-nos": "Peripheral T-cell lymphoma",
  "lpl-waldenstrom": "Waldenstrom / LPL",
  "mycosis-fungoides": "Mycosis fungoides",
  enktl: "Extranodal NK/T-cell lymphoma",
  alcl: "Anaplastic large cell lymphoma",
  "sezary-syndrome": "Sezary syndrome",
  "plasmablastic-lymphoma": "Plasmablastic lymphoma",
  "nodal-tfh-aitl": "Nodal TFH, angioimmunoblastic-type",
  "primary-effusion-lymphoma": "Primary effusion lymphoma",
  atll: "Adult T-cell leukaemia/lymphoma",
  "nodal-marginal-zone-lymphoma": "Nodal marginal zone lymphoma",
  "splenic-marginal-zone-lymphoma": "Splenic marginal zone lymphoma",
  nlphl: "Nodular lymphocyte predominant HL",
  "primary-cns-lymphoma": "Primary CNS lymphoma",
  pmbcl: "Primary mediastinal large B-cell",
  hstcl: "Hepatosplenic T-cell lymphoma",
  "high-grade-bcl-myc-bcl2": "DLBCL/HGBL with MYC and BCL2",
};

// The atlas page for a trial registry key (a full page first, when several pages share a key).
export function pageForTrialKey(d, key) {
  const hits = [...d.subtypes.values()].filter((s) => s.trials?.registry_key === key);
  hits.sort((a, b) => (a.depth === b.depth ? 0 : a.depth === "full" ? -1 : 1));
  return hits[0]?.slug ?? null;
}

// The longest bar fills this share of its track, so the value label beside it always fits.
const BAR = 76;

export function trialRows(d) {
  return Object.entries(d.trials.subtypes)
    .filter(([, v]) => v.counts.mesh_open != null)
    .map(([key, v]) => ({ key, label: TRIAL_LABEL[key] ?? key, n: v.counts.mesh_open, slug: pageForTrialKey(d, key) }))
    .sort((a, b) => b.n - a.n);
}

// The two counts the home headline quotes. The low one is the smallest count that a quoted phrase search
// roughly agrees with (within 3 studies or 30%), so the headline does not hang on the counting method.
// Adult T-cell leukaemia/lymphoma shows why: 2 open studies by MeSH term, 43 by phrase (analysis 02).
export function headlineCounts(d) {
  const rows = trialRows(d).map((r) => ({ ...r, phrase: d.trials.subtypes[r.key].counts.phrase_open }));
  const agrees = (r) => r.phrase != null && Math.abs(r.n - r.phrase) <= Math.max(3, 0.3 * r.n);
  const robust = rows.filter(agrees);
  return { top: rows[0], low: robust[robust.length - 1], atll: rows.find((r) => r.key === "atll") };
}

export function trialChart(d, { title = "Open interventional trials by subtype" } = {}) {
  const rows = trialRows(d);
  const lowKey = headlineCounts(d).low?.key;
  const max = rows[0].n;
  const noMesh = Object.values(d.trials.subtypes).filter((v) => v.counts.mesh_open == null).length;
  return html`<figure class="chart" data-r>
  <figcaption><span class="chart-title">${title}</span><span class="chart-sub">Counted by MeSH term on ${day(d.trials.generated)}. A trial can count for more than one subtype.</span></figcaption>
  <ol class="bars">${rows.map(
    (r) => html`<li class="bar-row${r.key === lowKey ? " is-low" : ""}">${
      r.slug ? html`<a class="bl" href="/atlas/${r.slug}">${r.label}</a>` : html`<span class="bl">${r.label}</span>`
    }<span class="bt"><span class="bf ${wcls((r.n / max) * BAR)}"></span><span class="bv">${num(r.n)}</span></span></li>`,
  )}</ol>
  ${sourceBlock({
    source: html`ClinicalTrials.gov API v${d.trials.api_version}, pulled ${day(d.trials.generated)}, registry data of ${day(d.trials.registry_data_timestamp)}.`,
    note: `Open means recruiting, not yet recruiting, enrolling by invitation or available. ${noMesh} more entities have no MeSH term and are counted by phrase on their own pages.`,
  })}
</figure>`;
}

// US numbers for 2026, all estimates, from SEER.
export function usChart(d) {
  const g = d.epi.us_2026.groups;
  const max = Math.max(...g.map((x) => x.new_cases_estimated));
  return html`<figure class="chart" data-r>
  <figcaption><span class="chart-title">New cases in the US in 2026, estimated</span><span class="chart-sub">Estimated deaths in the same year are shown under each name.</span></figcaption>
  <ol class="bars bars-wide">${g.map(
    (x) => html`<li class="bar-row"><span class="bl">${x.name}<span class="bx">${num(x.deaths_estimated)} deaths, estimated</span></span><span class="bt"><span class="bf ${wcls((x.new_cases_estimated / max) * 60)}"></span><span class="bv">${num(x.new_cases_estimated)} estimated</span></span></li>`,
  )}</ol>
  ${sourceBlock({
    source: html`SEER Cancer Stat Facts (${g.map((x, i) => html`${i ? ", " : ""}<a href="${sourceOf(d, x.sources[0]).url}" rel="noopener">${x.key.toUpperCase()}</a>`)}), National Cancer Institute, read ${day(d.epi.us_2026.accessed)}.`,
    note: d.epi.us_2026.note,
  })}
</figure>`;
}

// Gene-by-subtype view from analysis 01, part B: one panel, six subtypes.
const BUCKETS = [5, 10, 20, 35, 50];
const bucket = (p) => `s${BUCKETS.filter((b) => p >= b).length}`;
export function geneHeatmap(d, { genes: limit = 12 } = {}) {
  const rows = d.a1.bySubtype;
  const subtypes = [...new Set(rows.map((r) => r.subtype))];
  const cases = Object.fromEntries(subtypes.map((s) => [s, rows.find((r) => r.subtype === s).cases]));
  const pages = Object.fromEntries(subtypes.map((s) => [s, rows.find((r) => r.subtype === s).atlas_page]));
  const allGenes = [...new Set(rows.map((r) => r.gene))];
  const peak = (g) => Math.max(...rows.filter((r) => r.gene === g).map((r) => Number(r.percent)));
  const genes = allGenes.sort((a, b) => peak(b) - peak(a)).slice(0, limit);
  const cell = (g, s) => rows.find((r) => r.gene === g && r.subtype === s);
  return html`<figure class="chart chart-plain" data-r>
  <figcaption><span class="chart-title">Share of cases with a mutation, by gene and subtype</span><span class="chart-sub">The ${genes.length} genes with the highest share in any subtype. All cases sequenced on the same 380-gene panel.</span></figcaption>
  <div class="table-scroll">
  <table class="hm">
    <caption class="sr">Percent of cases with a mutation in each gene, per subtype, MD Anderson cohort</caption>
    <thead><tr><th scope="col">Gene</th>${subtypes.map(
      (s) => html`<th scope="col">${pages[s] ? html`<a href="/atlas/${pages[s]}">${s}</a>` : s}<span class="hm-n">${num(cases[s])} cases</span></th>`,
    )}</tr></thead>
    <tbody>${genes.map(
      (g) => html`<tr><th scope="row">${g}</th>${subtypes.map((s) => {
        const c = cell(g, s);
        if (!c) return html`<td class="s0">-</td>`;
        const p = Number(c.percent);
        return html`<td class="${bucket(p)}" title="${g} in ${s}: ${c.altered} of ${c.cases} cases, 95% interval ${c.ci95_low} to ${c.ci95_high}%">${pct(p)}</td>`;
      })}</tr>`,
    )}</tbody>
  </table>
  </div>
  <p class="hm-key" aria-hidden="true"><span>Under 5%</span><span class="hm-sw s0"></span><span class="hm-sw s1"></span><span class="hm-sw s2"></span><span class="hm-sw s3"></span><span class="hm-sw s4"></span><span class="hm-sw s5"></span><span>50% and over</span></p>
  ${sourceBlock({
    source: html`cBioPortal study <a href="https://www.cbioportal.org/study/summary?id=mbn_mdacc_2013" rel="noopener">mbn_mdacc_2013</a> (MD Anderson, ${cites(d, ["mdacc-mbn-preprint"])}), pulled ${day(d.a1.summary.generated)} by this repo's <a href="/analyses/01-mutation-frequencies">analysis 01</a>.`,
    note: "One cohort, one panel. Small groups (24 marginal zone cases) give wide intervals. Exploratory, not a clinical reference.",
  })}
</figure>`;
}

// Drug approvals: first US approval of each drug and first EU authorisation, as dated in the repo.
// Only medicines with a current US label that names at least one atlas page are shown. A label file can stay online
// after the FDA has withdrawn the approval, so a label marked approval_withdrawn never counts as current.
export function approvalRows(d) {
  const current = (name) => d.us.labels.some((l) => l.ingredient === name && !l.approval_withdrawn && l.atlas_pages?.length);
  const rows = [];
  for (const [name, v] of Object.entries(d.fda.drugs)) {
    const us = v.first_us_approval?.date ?? null;
    const eu = d.eu.first_eu_authorisation?.[name]?.date ?? null;
    rows.push({ name, cls: v.class, us, eu, kind: "drug", current: current(name) });
  }
  for (const p of d.cell.products) {
    const eu = d.eu.first_eu_authorisation?.[p.generic]?.date ?? null;
    rows.push({ name: p.generic, brand: p.brand, cls: "CAR T-cell therapy", us: p.earliest_approval_letter, eu, kind: "cell", current: current(p.generic) });
  }
  return rows.filter((r) => r.us && r.current).sort((a, b) => a.us.localeCompare(b.us) || a.name.localeCompare(b.name));
}
// The medicines on the list that the timeline does not show, split by the reason: the FDA withdrew the whole approval,
// or the current label names no atlas entry.
export function approvalLeftOut(d) {
  const shown = new Set(approvalRows(d).map((r) => r.name));
  const cellNames = new Set(d.cell.products.map((p) => p.generic));
  const ended = new Set(d.withdrawn.withdrawn.filter((w) => w.scope === "whole approval").map((w) => w.ingredient));
  const out = Object.entries(d.fda.drugs).filter(([n, v]) => !shown.has(n) && !cellNames.has(n) && v.first_us_approval?.date).map(([n]) => n);
  return { withdrawn: out.filter((n) => ended.has(n)), unnamed: out.filter((n) => !ended.has(n)) };
}
const listed = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

export function approvalsTimeline(d) {
  const rows = approvalRows(d);
  const years = [...new Set(rows.map((r) => r.us.slice(0, 4)))];
  const left = approvalLeftOut(d);
  return html`<figure class="chart chart-plain" data-r>
  <figcaption><span class="chart-title">First US approval of each medicine, by year</span><span class="chart-sub">${rows.length} medicines whose current US label names an entry in this atlas. The EU year is the first EU authorisation of the same medicine.</span></figcaption>
  <ol class="timeline">${years.map(
    (y) => html`<li class="tl-year"><span class="tl-y">${y}</span><ul>${rows
      .filter((r) => r.us.startsWith(y))
      .map((r) => html`<li><span class="tl-name">${r.name}</span><span class="tl-meta">${r.cls}${r.eu ? `, EU ${r.eu.slice(0, 4)}` : ", no EU date in the repo"}</span></li>`)}</ul></li>`,
  )}</ol>
  ${sourceBlock({
    source: html`<a href="${sourceOf(d, "openfda-drugsfda").url}" rel="noopener">openFDA Drugs@FDA</a>, pulled ${day(d.fda.generated)}; FDA cell and gene therapy pages, read ${day(d.cell.generated)}; EMA medicines report, pulled ${day(d.eu.generated)}.`,
    note: `Each date is the first approval of the medicine for any use, not the date its lymphoma indication was added. Indication dates are open tasks GFI-011 to GFI-013. Not shown: ${listed(left.withdrawn)}, because the FDA has withdrawn their approval, and ${listed(left.unnamed)}, because their current US labels name no atlas entry by our phrase matching.`,
  })}
</figure>`;
}

// CIViC coverage: how much curated evidence each lymphoma disease holds.
export function civicChart(d, { top = 10 } = {}) {
  const list = [...d.civic.diseases].sort((a, b) => b.evidence_items - a.evidence_items || a.name.localeCompare(b.name));
  const withEv = list.filter((x) => x.evidence_items > 0);
  const empty = list.filter((x) => x.evidence_items === 0);
  const max = withEv[0]?.evidence_items ?? 1;
  return html`<figure class="chart chart-plain" data-r>
  <figcaption><span class="chart-title">Curated evidence items per lymphoma disease in CIViC</span><span class="chart-sub">The ${top} diseases with the most evidence, then every disease with none.</span></figcaption>
  <ol class="bars bars-wrap">${withEv.slice(0, top).map(
    (x) => html`<li class="bar-row"><a class="bl" href="${x.url}" rel="noopener">${x.name}</a><span class="bt"><span class="bf ${wcls((x.evidence_items / max) * BAR)}"></span><span class="bv">${num(x.evidence_items)}</span></span></li>`,
  )}</ol>
  <p class="chart-gap"><b>${empty.length} diseases with no evidence yet:</b> ${empty.map((x, i) => html`${i ? ", " : ""}<a href="${x.url}" rel="noopener">${x.name}</a>`)}.</p>
  ${sourceBlock({
    source: html`CIViC GraphQL API, query diseases named "lymphoma", pulled ${day(d.civic.generated)}. CIViC data is CC0.`,
    note: `${d.civic.disease_count} diseases, ${num(d.civic.evidence_items_total)} evidence items in total. CIViC disease names can differ from WHO-HAEM5 names.`,
  })}
</figure>`;
}

// ---------------------------------------------------------------------------------------------
// The classification map. Rows carry data attributes the browser filters on (see site.js).
function entryRow(d, e, preview = false) {
  const full = d.isFull(e.slug);
  const s = d.subtypes.get(e.slug);
  return html`<li class="entry ${full ? "is-full" : "is-stub"}" data-entry${preview ? raw(" data-preview") : ""} data-lineage="${e.lineage}" data-state="${full ? "full" : "stub"}" data-words="${d.aliasFor(e.slug)}">
  <a href="/atlas/${e.slug}"><span class="entry-name">${e.who_haem5}${e.icc_name ? html`<span class="entry-icc">ICC: ${e.icc_name}</span>` : ""}</span>${
    full
      ? html`<span class="entry-state">Full page</span>`
      : html`<span class="entry-state">${icon("circle-dashed")}Needs a contributor</span>`
  }</a></li>`;
}

export function mapFilters(d, { id }) {
  const count = (k) => d.byLineage(k).length;
  return html`<div class="map-tools" data-r>
  <div class="pills" role="group" aria-label="Filter the map">
    <button class="pill" type="button" data-filter="all" aria-pressed="true">All <span>${d.entities.length}</span></button>
    ${LINEAGES.map((l) => html`<button class="pill" type="button" data-filter="${l.key}" aria-pressed="false">${l.label} <span>${count(l.key)}</span></button>`)}
    <button class="pill" type="button" data-filter="stub" aria-pressed="false">Needs a contributor <span>${d.stubs.length}</span></button>
  </div>
  <div class="find">
    ${icon("magnifying-glass")}
    <label class="sr" for="${id}">Find an entry by name</label>
    <input id="${id}" type="search" data-map-search autocomplete="off" spellcheck="false" placeholder="Find an entry, for example MALT or ALK">
  </div>
  <p class="map-count" data-map-count aria-live="polite">Showing all ${d.entities.length} entries.</p>
</div>`;
}

// Home: three lineage columns, full pages first, capped until "show all" is pressed.
export function lineageColumns(d, { cap = 9 } = {}) {
  return html`<div class="cols" data-map data-cap="${cap}">${LINEAGES.map((l) => {
    const list = d.byLineage(l.key);
    const fullList = list.filter((e) => d.isFull(e.slug));
    const stubList = list.filter((e) => !d.isFull(e.slug));
    const ordered = [...fullList, ...stubList];
    // The preview shows both states: up to 5 full pages, then stubs, 9 rows in all.
    const nFull = Math.min(fullList.length, Math.max(cap - Math.min(4, stubList.length), 0));
    const preview = new Set([...fullList.slice(0, nFull), ...stubList.slice(0, cap - nFull)]);
    return html`<div class="col" data-col="${l.key}" data-r>
      <h3 class="col-head">${l.label}, ${list.length}</h3>
      <ul class="entries">${ordered.map((e) => entryRow(d, e, preview.has(e)))}</ul>
      ${list.length > cap ? html`<button class="more" type="button" data-more aria-expanded="false">Show all ${list.length} ${l.label} entries</button>` : ""}
    </div>`;
  })}</div>
  <p class="map-empty" data-map-empty hidden>No entry matches. Try a shorter word, or <a href="/contribute/tasks">add a missing one</a>.</p>`;
}

// Atlas index: every entry, grouped by lineage and family.
export function familyMap(d) {
  const fams = [];
  for (const e of d.entities) {
    let f = fams.find((x) => x.family === e.family);
    if (!f) fams.push((f = { family: e.family, lineage: e.lineage, list: [] }));
    f.list.push(e);
  }
  return html`<div class="fam-map" data-map>${LINEAGES.map(
    (l) => html`<section class="lin" data-lin="${l.key}" aria-labelledby="lin-${l.slug}">
      <h2 class="lin-head" id="lin-${l.slug}">${l.label} <span>${d.byLineage(l.key).length} entries, ${d.byLineage(l.key).filter((e) => d.isFull(e.slug)).length} full pages</span></h2>
      ${fams
        .filter((f) => f.lineage === l.key)
        .map((f) => html`<div class="fam" data-fam><h3 class="fam-head">${f.family}</h3><ul class="entries">${f.list.map((e) => entryRow(d, e))}</ul></div>`)}
    </section>`,
  )}</div>
  <p class="map-empty" data-map-empty hidden>No entry matches. Try a shorter word, or <a href="/contribute/tasks">add a missing one</a>.</p>`;
}
