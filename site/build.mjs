#!/usr/bin/env node
// Builds the static site into dist/ from the repo's data files. No framework.
//   npm run build            (OL_PUBLIC=1 lets search engines in; without it every page says noindex)
import { mkdirSync, writeFileSync, readFileSync, copyFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { ZIP_PATH } from "./config.mjs";
import { ROOT, widthCss, fold } from "./lib/util.mjs";
import { bundle, zip } from "./lib/bundle.mjs";
import { loadData } from "./lib/data.mjs";
import { shell, PUBLIC } from "./lib/layout.mjs";
import { home, atlasIndex, subtypePage } from "./lib/pages-main.mjs";
import {
  questionsBoard, questionPage, analysesIndex, analysisPage, contribute, guidePage, reviewPage, conductPage,
  disclaimerPage, tasksPage, dataPage, filesPage, sourcesPage, notFound,
} from "./lib/pages-more.mjs";

const DIST = path.join(ROOT, "dist");
const started = Date.now();
const buildDate = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10);
const version = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")).version;

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });

const d = loadData();

// ---------------------------------------------------------------------------------------------
// The project's own files: each one is served under /files/, and all of them together in one zip. The list comes
// from site/lib/bundle.mjs. Names that start with a dot go in the zip only, because hosts treat them in their own way.
const project = bundle(ROOT);
const files = new Map(); // path -> size in bytes, for every file served under /files/
for (const f of project) {
  if (f.path.split("/").some((part) => part.startsWith("."))) continue;
  const out = path.join(DIST, "files", f.path);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, f.data);
  files.set(f.path, f.data.length);
}
const packed = zip(project, { folder: "tackle-lymphoma", date: buildDate });
writeFileSync(path.join(DIST, ZIP_PATH), packed);

// Fonts
mkdirSync(path.join(DIST, "fonts"), { recursive: true });
for (const f of ["Geist-Variable.woff2", "GEIST-LICENSE.txt"]) copyFileSync(path.join(ROOT, "site/static/fonts", f), path.join(DIST, "fonts", f));

const ctx = { buildDate, files, version, zipBytes: packed.length };

// ---------------------------------------------------------------------------------------------
// Pages
const pages = [
  ["/", home(d, ctx), { description: `An open, cited atlas of the ${d.entities.length} lymphoid entries in the 2022 WHO and ICC classifications, ${d.questions.length} open research questions and public data.` }],
  ["/atlas", atlasIndex(d, ctx), { title: "The atlas", description: `All ${d.entities.length} lymphoid entries in the 2022 WHO and ICC classifications, ${d.full.length} of them with a full, cited page.` }],
  ...d.entities.map((e) => [`/atlas/${e.slug}`, subtypePage(d, e.slug, ctx), {
    title: e.who_haem5,
    description: d.isFull(e.slug) ? `${e.who_haem5}: names, genetics, diagnosis markers, guidelines named, trials and public data, each with a source.` : `${e.who_haem5}: a stub page in the open lymphoma atlas, waiting for a contributor.`,
  }]),
  ["/questions", questionsBoard(d, ctx), { title: "Open questions", description: `${d.questions.length} open research questions about lymphoma, each tied to public data.` }],
  ...d.questions.map((q) => [`/questions/${q.id.toLowerCase()}`, questionPage(d, q, ctx), { title: `${q.id}: ${q.question}`, description: q.why_it_matters }]),
  ["/analyses", analysesIndex(d, ctx), { title: "Analyses", description: "Reproducible analyses on public lymphoma data, with the code for every figure." }],
  ["/analyses/01-mutation-frequencies", analysisPage(d, d.a1, ctx), { title: "Analysis 01: mutation frequencies across cohorts", description: "Do public lymphoma cohorts agree on which genes are mutated?" }],
  ["/analyses/02-trial-landscape", analysisPage(d, d.a2, ctx), { title: "Analysis 02: the trial landscape", description: "Open lymphoma trials by subtype, phase, sponsor and country." }],
  ["/contribute", contribute(d, ctx), { title: "Contribute", description: `${d.gfi.length} good first issues and ${d.stubs.length} stub pages waiting for contributors.` }],
  ["/contribute/guide", guidePage(d, ctx), { title: "Contributor guide", description: "How to add a fact, a page, a question or an analysis." }],
  ["/contribute/tasks", tasksPage(d, ctx), { title: "Good first issues", description: `${d.gfi.length} real tasks, each small enough for one pull request.` }],
  ["/contribute/review", reviewPage(d, ctx), { title: "Review rules", description: "How pull requests are reviewed and what gets closed." }],
  ["/conduct", conductPage(d, ctx), { title: "Code of conduct", description: "How everyone here treats each other." }],
  ["/disclaimer", disclaimerPage(d, ctx), { title: "Medical disclaimer", description: "Tackle Lymphoma is for learning and research. It is not medical advice." }],
  ["/data", dataPage(d, ctx), { title: "Data and licences", description: "Every data file behind the site, how fresh it is and how to reuse it." }],
  ["/sources", sourcesPage(d, ctx), { title: "Sources", description: "Every paper and database the atlas cites." }],
  ["/files", filesPage(d, ctx), { title: "Every file", description: `All ${files.size} data and code files behind the site, one by one or as one zip.` }],
  ["/404", notFound(d), { title: "Page not found", description: "This page does not exist.", noindex: true }],
];

// ---------------------------------------------------------------------------------------------
// Assets, hashed so they can be cached for a year.
const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 10);
const css = readFileSync(path.join(ROOT, "site/static/css/site.css"), "utf8") + "\n/* bar widths, generated */\n" + widthCss() + "\n";
const js = readFileSync(path.join(ROOT, "site/static/js/site.js"), "utf8");
const theme = readFileSync(path.join(ROOT, "site/static/js/theme.js"), "utf8");
const assets = { css: `/css/site.${hash(css)}.css`, js: `/js/site.${hash(js)}.js`, theme: `/js/theme.${hash(theme)}.js` };
mkdirSync(path.join(DIST, "css"), { recursive: true });
mkdirSync(path.join(DIST, "js"), { recursive: true });
writeFileSync(path.join(DIST, assets.css), css);
writeFileSync(path.join(DIST, assets.js), js);
writeFileSync(path.join(DIST, assets.theme), theme);

let bytes = 0;
for (const [route, body, meta] of pages) {
  const page = shell(d, { ...meta, path: route, body, buildDate })
    .toString()
    .replace("%%CSS%%", assets.css)
    .replace("%%JS%%", assets.js)
    .replace("%%THEME%%", assets.theme);
  const file = route === "/" ? "index.html" : `${route.slice(1)}.html`;
  mkdirSync(path.dirname(path.join(DIST, file)), { recursive: true });
  writeFileSync(path.join(DIST, file), page);
  bytes += page.length;
}

// ---------------------------------------------------------------------------------------------
// Search index: entries, genes, questions, tasks and pages.
const search = [];
for (const e of d.entities) {
  const s = d.subtypes.get(e.slug);
  const genes = (s?.genetics ?? []).flatMap((g) => g.genes ?? []);
  search.push({
    t: e.who_haem5,
    u: `/atlas/${e.slug}`,
    k: d.isFull(e.slug) ? "Full page" : "Stub",
    s: `${{ B: "B-cell", "T-NK": "T and NK-cell", Hodgkin: "Hodgkin" }[e.lineage]}, ${e.family}${e.icc_name ? `. ICC: ${e.icc_name}` : ""}`,
    f: `${fold(e.who_haem5)} ${d.aliasFor(e.slug)} ${d.isFull(e.slug) ? "full page" : "needs a contributor stub"}`,
  });
}
for (const q of d.questions) {
  search.push({ t: `${q.id}: ${q.question}`, u: `/questions/${q.id.toLowerCase()}`, k: "Question", s: `${q.difficulty} level`, f: fold([q.id, q.question, q.field_terms, ...(q.subtypes ?? [])].join(" ")) });
}
for (const g of d.gfi) search.push({ t: `${g.id} ${g.title}`, u: `/contribute/tasks#${g.id.toLowerCase()}`, k: "Task", s: g.group, f: fold(`${g.id} ${g.title} good first issue task`) });
// A few plain-language entries, so the words a worried person types land somewhere useful.
const extra = [
  { t: "What is lymphoma? Start with the atlas", u: "/atlas", k: "Start here", x: "what is lymphoma symptoms types kinds explain overview non-hodgkin hodgkin b-cell t-cell" },
  { t: "For patients and families", u: "/disclaimer", k: "Start here", x: "patient family help support helpline charity where to get help treatment advice second opinion" },
  { t: "Analysis 01: do public cohorts agree on which genes are mutated?", u: "/analyses/01-mutation-frequencies", k: "Analysis", x: "TP53 KMT2D cBioPortal mutation frequency" },
  { t: "Analysis 02: open trials by subtype, phase and country", u: "/analyses/02-trial-landscape", k: "Analysis", x: "ClinicalTrials.gov trials phase country" },
  { t: "Contribute", u: "/contribute", k: "Page", x: "help pull request good first issue volunteer" },
  { t: "Data and licences", u: "/data", k: "Page", x: "download licence cite datasets numbers incidence survival" },
  { t: "Every file, and the zip", u: "/files", k: "Page", x: "source code download zip yaml json csv python repository github" },
  { t: "Sources", u: "/sources", k: "Page", x: "papers pubmed references" },
  { t: "Medical disclaimer", u: "/disclaimer", k: "Page", x: "not medical advice" },
];
for (const e of extra) search.push({ t: e.t, u: e.u, k: e.k, f: fold(`${e.t} ${e.x}`) });
writeFileSync(path.join(DIST, "search.json"), JSON.stringify(search));

// Favicon: nine squares, the map motif.
writeFileSync(
  path.join(DIST, "favicon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="4" fill="#1652C4"/>${[0, 1, 2]
    .flatMap((r) => [0, 1, 2].map((c) => `<rect x="${6 + c * 7.5}" y="${6 + r * 7.5}" width="5" height="5" fill="${r === 2 && c > 0 ? "#6F98DE" : "#FFFFFF"}"/>`))
    .join("")}</svg>\n`,
);
// robots.txt. A search engine has to read a page to see its noindex: a blocked page can still be listed by its address
// alone. So while the site stays out of search, the search engines may read it, and so may the apps that show a preview
// of a shared link. Every other robot is asked to stay away.
const SEARCH = ["Googlebot", "Bingbot", "DuckDuckBot", "Applebot", "Slurp", "YandexBot", "Baiduspider"];
const PREVIEW = ["Twitterbot", "facebookexternalhit", "LinkedInBot", "WhatsApp", "Slackbot", "Discordbot", "TelegramBot"];
writeFileSync(
  path.join(DIST, "robots.txt"),
  PUBLIC
    ? "User-agent: *\nAllow: /\n"
    : `# Every page carries noindex. These may read the pages to see that, or to show a link preview.\n${[...SEARCH, ...PREVIEW].map((b) => `User-agent: ${b}`).join("\n")}\nAllow: /\n\nUser-agent: *\nDisallow: /\n`,
);

console.log(
  `Built ${pages.length} pages (${(bytes / 1e6).toFixed(1)} MB of html), ${files.size} files, ${search.length} search entries, in ${Date.now() - started} ms. ` +
    `Zip: ${project.length} files, ${(packed.length / 1e6).toFixed(2)} MB. Search engines: ${PUBLIC ? "allowed" : "asked to leave the site out (noindex)"}.`,
);
