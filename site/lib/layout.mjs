// The page shell and the pieces every page shares: header, footer, source blocks and citations.
import { html, raw, esc, icon, day } from "./util.mjs";
import { SITE_URL, REPO_URL, HOME_NOTE, ZIP_PATH } from "../config.mjs";

export const ASSETS = { css: "%%CSS%%", js: "%%JS%%", theme: "%%THEME%%" };
// The site asks search engines to leave it out until the project decides otherwise. OL_PUBLIC=1 lifts that.
export const PUBLIC = process.env.OL_PUBLIC === "1";

const NAV = [
  ["Atlas", "/atlas"],
  ["Questions", "/questions"],
  ["Analyses", "/analyses"],
  ["Contribute", "/contribute"],
];

// Short labels for sources that are not papers.
const SHORT = {
  "seer-statfacts-nhl": "SEER Stat Facts, NHL",
  "seer-statfacts-hodgkin": "SEER Stat Facts, Hodgkin",
  "seer-statfacts-cll": "SEER Stat Facts, CLL",
  "seer-statfacts-dlbcl": "SEER Stat Facts, DLBCL",
  "seer-statfacts-follicular": "SEER Stat Facts, FL",
  "seer-explorer": "SEER*Explorer",
  "iarc-gco-cancer-today": "IARC Cancer Today",
  "iarc-factsheet-nhl-2024": "IARC fact sheet, NHL 2024",
  "iarc-factsheet-hodgkin-2024": "IARC fact sheet, Hodgkin 2024",
  "federal-register-fda": "FDA Federal Register",
  "blood-cancer-united": "Blood Cancer United",
  "lymphoma-coalition": "Lymphoma Coalition",
  "nci-cis": "NCI Information Service",
  "nci-dictionary": "NCI Dictionary",
  "clinicaltrials-api-v2": "ClinicalTrials.gov API v2",
  "openfda-drugsfda": "openFDA Drugs@FDA",
  "fda-cell-gene-therapy": "FDA cell and gene therapy list",
  "ema-medicines": "EMA medicines",
  cbioportal: "cBioPortal",
  gdc: "NCI GDC",
  geo: "NCBI GEO",
  civic: "CIViC",
  oncokb: "OncoKB",
  "lymphgen-tool": "LymphGen",
  "europe-pmc": "Europe PMC",
  "pubmed-eutils": "NCBI E-utilities",
  "esmo-guidelines": "ESMO guidelines",
  "nccn-guidelines": "NCCN guidelines",
  "bsh-guidelines": "BSH guidelines",
  "lymphoma-action": "Lymphoma Action",
  lrf: "Lymphoma Research Foundation",
  "openfda-labels": "openFDA labels",
  dailymed: "DailyMed",
  "ema-medicines-report": "EMA medicines report",
  "mdacc-mbn-preprint": "MD Anderson preprint, bioRxiv",
  "cbioportal-api": "cBioPortal API",
};

export function sourceOf(d, key) {
  const p = d.sources.papers[key];
  if (p) {
    const surname = String(p.first_author || "").split(" ")[0];
    return { key, label: `${surname} ${p.year}`, long: `${surname} ${p.year}, ${p.journal}`, url: p.url, paper: p };
  }
  const o = d.sources.other_sources[key];
  if (o) return { key, label: SHORT[key] ?? o.name, long: SHORT[key] ?? o.name, url: o.url, other: o };
  return { key, label: key, long: key, url: `/sources#${key}` };
}

// Citations for one fact: each source opens directly (PubMed, the registry, the dataset).
export function cites(d, keys, { long = false } = {}) {
  if (!keys?.length) return "";
  return html`<span class="cites">${keys.map((k, i) => {
    const s = sourceOf(d, k);
    return html`${i ? raw('<span class="csep">, </span>') : ""}<a class="cite" href="${s.url}" rel="noopener" title="${s.paper ? s.paper.title : s.long}">${long ? s.long : s.label}</a>`;
  })}</span>`;
}

// OWID-style source block under every chart: data source, note, licence line, with dates.
export function sourceBlock({ source, note, extra }) {
  return html`<p class="srcblock"><span><b>Data source:</b> ${source}</span>${note ? html` <span><b>Note:</b> ${note}</span>` : ""}${
    extra ? html` <span>${extra}</span>` : ""
  }<span class="srcline">Tackle Lymphoma | CC BY 4.0</span></p>`;
}

// Shown wherever a page would ask for a pull request or an issue while the repository has no public home:
// one honest line, and the files themselves. Once REPO_URL is set in site/config.mjs it disappears.
export const homeNote = ({ files = true } = {}) =>
  REPO_URL
    ? ""
    : html`<p class="hedge home-note" data-r>${icon("info")}<span>${HOME_NOTE}${files ? html` You can also <a href="/files">read every file here</a> or <a href="${ZIP_PATH}" download>take them all as one zip</a>.` : ""}</span></p>`;

// Keep a meta/share description inside one line: cut on a word near 160 characters.
function trimDesc(s) {
  s = String(s ?? "").replace(/\s+/g, " ").trim();
  if (s.length <= 160) return s;
  const cut = s.slice(0, 160);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.]$/, "") + "...";
}

export function shell(d, { title, description, path = "/", body, noindex = false, buildDate }) {
  const full = title ? `${title} | Tackle Lymphoma` : "Tackle Lymphoma: an open, cited atlas of lymphoma";
  const desc = trimDesc(description);
  const current = (href) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return html`<!doctype html>
<html lang="en-GB" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${full}</title>
<meta name="description" content="${desc}">
<meta name="robots" content="${noindex || !PUBLIC ? "noindex, nofollow" : "index, follow"}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#07111F" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Tackle Lymphoma">
<meta property="og:title" content="${full}">
<meta property="og:description" content="${desc}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${full}">
<meta name="twitter:description" content="${desc}">
${SITE_URL && path !== "/404" ? html`<meta property="og:url" content="${SITE_URL}${path}">\n<link rel="canonical" href="${SITE_URL}${path}">\n` : ""}<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/Geist-Variable.woff2" as="font" type="font/woff2" crossorigin>
<script src="${raw(ASSETS.theme)}"></script>
<link rel="stylesheet" href="${raw(ASSETS.css)}">
<script src="${raw(ASSETS.js)}" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap top-in">
    <a class="wordmark" href="/">Tackle Lymphoma</a>
    <nav class="nav" aria-label="Main">${NAV.map(([label, href]) => html`<a href="${href}"${current(href) ? raw(' aria-current="page"') : ""}>${label}</a>`)}</nav>
    <div class="tools">
      <a class="tool" href="/atlas#find" data-search-open aria-label="Search the atlas">${icon("magnifying-glass")}</a>
      <button class="tool" type="button" data-theme-toggle aria-label="Switch to dark theme">${icon("moon", "regular", "ic ic-moon")}${icon("sun", "regular", "ic ic-sun")}</button>
      ${
        REPO_URL
          ? html`<a class="tool tool-code" href="${REPO_URL}" rel="noopener">${icon("github-logo")}<span>GitHub</span></a>`
          : html`<a class="tool tool-code" href="/files"${current("/files") ? raw(' aria-current="page"') : ""}>${icon("code")}<span>Data and code</span></a>`
      }
    </div>
  </div>
</header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="foot">
  <div class="wrap foot-in">
    <p class="foot-note"><strong>Not medical advice.</strong> Tackle Lymphoma collects published research facts with their sources. It does not diagnose and it does not recommend any treatment. <a href="/disclaimer">Read the medical disclaimer</a>.</p>
    <nav class="foot-links" aria-label="Footer">
      <a href="/data">Data and licences</a>
      <a href="/sources">All ${Object.keys(d.sources.papers).length + Object.keys(d.sources.other_sources).length} sources</a>
      <a href="/files">Every file, and the zip</a>
      <a href="/contribute">Contribute</a>
      <a href="/conduct">Code of conduct</a>
    </nav>
    <p class="foot-legal">Code under the MIT licence. Content and data under CC BY 4.0, by Tackle Lymphoma contributors. Built on ${day(buildDate)}.</p>
  </div>
</footer>
<dialog class="finder" id="finder" aria-label="Search the atlas">
  <form class="finder-bar" method="dialog">
    ${icon("magnifying-glass")}
    <label class="sr" for="finder-q">Search entries, genes and questions</label>
    <input id="finder-q" type="search" autocomplete="off" spellcheck="false" placeholder="Search an entry, a gene or a question">
    <button class="finder-close" type="submit" aria-label="Close search">${icon("x")}</button>
  </form>
  <p class="finder-hint" id="finder-hint">Try DLBCL, TP53, MYD88 or "needs a contributor".</p>
  <ul class="finder-list" id="finder-list" aria-live="polite"></ul>
</dialog>
</body>
</html>
`;
}

// A page heading block: label, h1, lede. Builds in reading order.
export function pageHead({ label, title, lede, after }) {
  return html`<section class="page-head wrap" data-rs>
  ${label ? html`<p class="label" data-r>${label}</p>` : ""}
  <h1 data-r>${title}</h1>
  ${lede ? html`<p class="lede" data-r>${lede}</p>` : ""}
  ${after ?? ""}
</section>`;
}

export const ext = (href, label, cls = "") => html`<a class="${cls}" href="${href}" rel="noopener">${label}</a>`;
export const arrowLink = (href, label, cls = "link") => html`<a class="${cls}" href="${href}">${label} ${icon("arrow-right")}</a>`;
export const escAttr = esc;
