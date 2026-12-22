#!/usr/bin/env node
// Site QA. Builds nothing: run `npm run build` first. Serves dist/ locally and checks it headless.
//   npm run qa                 browser checks at 402, 1376 and 1440 (light and dark), overflow from 320 to 1920, static checks
//   npm run qa -- --every      every built page instead of the sample, at 402 dark and 1440 light, plus overflow at 320
//   npm run qa -- --static     only the checks on the built files, no browser (about a second)
//   npm run qa -- --links      also checks every external link, many hosts at once but gently per host.
//                              With --static too it skips the browser, so both halves can run side by side
//   npm run qa -- --pages=/files,/data    only these pages, for a quick look while you work
//   npm run qa -- --shots      also saves full-page screenshots to .qa/shots/
//   npm run qa -- --base=https://example.org
//                              runs the same browser checks against a deployed copy instead of dist/, plus every
//                              page over HTTP. If that copy needs a cookie, set QA_COOKIE in the environment;
//                              it is sent as a header and never written anywhere.
// It takes a lock (~/.local/state/qa-suite.lock) first, so two browser suites never run at once on one machine.
// At most 2 browser pages at a time, audio muted.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, rmdirSync, statSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_URL } from "../site/config.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const OUT = path.join(ROOT, ".qa");
const LOCK = path.join(os.homedir(), ".local/state/qa-suite.lock");
const PORT = Number(process.env.QA_PORT || 4398);
const ARGS = new Set(process.argv.slice(2));
const LIVE = (process.argv.find((a) => a.startsWith("--base=")) || "").slice(7).replace(/\/+$/, "");
const BASE = LIVE || `http://127.0.0.1:${PORT}`;
const COOKIE = process.env.QA_COOKIE || "";
const AUTH = COOKIE ? { cookie: COOKIE } : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PAGES = [
  "/", "/atlas", "/atlas/mantle-cell-lymphoma", "/atlas/dlbcl-nos", "/atlas/kikuchi-fujimoto-disease", "/atlas/hairy-cell-leukaemia",
  "/questions", "/questions/oq-002", "/analyses", "/analyses/01-mutation-frequencies", "/analyses/02-trial-landscape",
  "/contribute", "/contribute/tasks", "/contribute/guide", "/contribute/review", "/conduct", "/disclaimer",
  "/data", "/files", "/sources", "/this-page-does-not-exist",
];
const ONLY = (process.argv.find((a) => a.startsWith("--pages=")) || "").slice(8).split(",").filter(Boolean);
const FULL_WIDTHS = [402, 1376, 1440];
const OVERFLOW_WIDTHS = [320, 1512, 1728, 1920]; // 320 px is what a 1280 px window becomes at 400% zoom (WCAG 1.4.10)
const THEMES = ["light", "dark"];

const failures = [];
const warnings = [];
const fail = (where, what) => failures.push(`${where}: ${what}`);
const warn = (where, what) => warnings.push(`${where}: ${what}`);

// ------------------------------------------------------------------ static checks on the built files
function htmlFiles(dir = DIST) {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) return f === "files" ? [] : htmlFiles(p);
    return p.endsWith(".html") ? [p] : [];
  });
}
function hexToRgb(h) {
  const n = h.length === 4 ? h.slice(1).split("").map((c) => c + c).join("") : h.slice(1, 7);
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
}
function hueSat([r, g, b]) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2, dd = max - min;
  if (!dd) return { h: 0, s: 0 };
  const s = dd / (1 - Math.abs(2 * l - 1));
  let h = max === R ? ((G - B) / dd) % 6 : max === G ? (B - R) / dd + 2 : (R - G) / dd + 4;
  return { h: (h * 60 + 360) % 360, s };
}
function staticChecks() {
  const cssFile = readdirSync(path.join(DIST, "css")).find((f) => f.endsWith(".css"));
  const css = readFileSync(path.join(DIST, "css", cssFile), "utf8");
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [re, what] of [
    [/gradient\s*\(/i, "a gradient"],
    [/text-shadow/i, "a text-shadow"],
    [/monospace|\bmono\b/i, "a monospace font"],
    [/font-style\s*:\s*(italic|oblique)/i, "italic type"],
    [/filter\s*:\s*[^;]*blur|drop-shadow/i, "a blur or drop-shadow filter"],
  ]) if (re.test(code)) fail("css", `contains ${what}`);
  for (const m of code.matchAll(/box-shadow\s*:\s*([^;}]+)/g)) {
    const v = m[1];
    if (/var\(--raise\)|^\s*none|^\s*inset\s+0\s+(-?\d+px\s+)?0\s+(0\s+)?(\d+px\s+)?var\(--(accent|field|line)\)/.test(v)) continue;
    fail("css", `unexpected box-shadow: ${v.trim()}`);
  }
  for (const m of code.matchAll(/--raise:\s*([^;]+);/g)) {
    if (!/^none$|^(0 \d+px \d+px (-\d+px )?rgba\(11, 18, 32, \.\d+\)(, )?)+$/.test(m[1].trim())) fail("css", `--raise must be a neutral ink shadow, got ${m[1]}`);
  }
  const radii = new Set([...code.matchAll(/border-radius\s*:\s*([^;}]+)/g)].map((m) => m[1].trim()));
  for (const r of radii) if (r !== "var(--r)") fail("css", `border-radius other than var(--r): ${r}`);
  if (!/--r:\s*4px/.test(code)) fail("css", "the one radius should be 4px");
  for (const m of code.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)) {
    const { h, s } = hueSat(hexToRgb(m[0]));
    if (s > 0.15 && (h < 200 || h > 232)) fail("css", `colour ${m[0]} is outside the one blue accent family (hue ${h.toFixed(0)})`);
  }
  if (!/font-synthesis:\s*none/.test(code)) fail("css", "font-synthesis: none is missing");
  for (const m of code.matchAll(/font-weight\s*:\s*(\d+)/g)) if (Number(m[1]) > 500) fail("css", `font-weight ${m[1]} is above 500`);

  // Figures are also opened by themselves, where a browser refuses an element that has the same attribute twice.
  const figures = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? figures(path.join(dir, e.name)) : e.name.endsWith(".svg") ? [path.join(dir, e.name)] : []);
  for (const f of figures(DIST)) {
    for (const [tag] of readFileSync(f, "utf8").matchAll(/<[a-z][^>]*>/gi)) {
      const names = [...tag.matchAll(/\s([\w:-]+)=/g)].map((m) => m[1]);
      if (new Set(names).size !== names.length) fail(path.relative(DIST, f), `will not open by itself, an attribute stands twice: ${tag.slice(0, 90)}`);
    }
  }

  // Extended_Pictographic also covers the text symbols (c), (R) and TM, which appear in paper titles.
  const emoji = /(?![\u00A9\u00AE\u2122])\p{Extended_Pictographic}/u;
  let pages = 0;
  for (const f of htmlFiles()) {
    pages++;
    const rel = path.relative(DIST, f);
    const h = readFileSync(f, "utf8");
    const text = h.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ");
    if (/[\u2013\u2014]/.test(text)) fail(rel, "has an en or em dash");
    if (emoji.test(text)) fail(rel, "has an emoji");
    if (/\sstyle="/.test(h)) fail(rel, "has an inline style attribute (blocked by the CSP)");
    if (/<style[\s>]/.test(h)) fail(rel, "has a <style> block (blocked by the CSP)");
    if (/<script(?![^>]*\bsrc=)[^>]*>/.test(h)) fail(rel, "has an inline script (blocked by the CSP)");
    if (/undefined|NaN|\[object Object\]/.test(text)) fail(rel, "prints undefined, NaN or [object Object]");
    if (!/name="robots" content="noindex, nofollow"/.test(h) && !process.env.OL_PUBLIC) fail(rel, "is missing noindex");
    for (const fig of h.matchAll(/<figure class="chart[\s\S]*?<\/figure>/g)) {
      if (!/class="srcblock"/.test(fig[0])) fail(rel, "a chart has no source block");
      else if (!/\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}/.test(fig[0].split('class="srcblock"')[1])) fail(rel, "a chart source block has no date");
    }
  }
  return pages;
}

// Internal links and anchors, read from the files.
function internalLinks() {
  const files = htmlFiles();
  const ids = new Map();
  const route = (f) => "/" + path.relative(DIST, f).replace(/(index)?\.html$/, "").replace(/\/$/, "");
  for (const f of files) ids.set(route(f).replace(/^\/$/, "/") || "/", new Set([...readFileSync(f, "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  const exists = (p) => p === "/" || [p, `${p}.html`, `${p}/index.html`].some((x) => existsSync(path.join(DIST, decodeURIComponent(x))) && statSync(path.join(DIST, decodeURIComponent(x))).isFile());
  let n = 0;
  const external = new Map();
  for (const f of files) {
    const h = readFileSync(f, "utf8");
    for (const m of h.matchAll(/href="([^"]+)"/g)) {
      const full = m[1].replace(/&amp;/g, "&");
      const href = SITE_URL && full.startsWith(SITE_URL) ? full.slice(SITE_URL.length) || "/" : full; // canonical links are our own pages
      if (/^https?:\/\//.test(href)) { if (!external.has(href)) external.set(href, path.relative(DIST, f)); continue; }
      if (!href.startsWith("/")) continue;
      n++;
      const [p, hash] = href.split("#");
      const clean = p.split("?")[0] || "/";
      if (!exists(clean)) { fail(path.relative(DIST, f), `broken link ${href}`); continue; }
      if (hash && ids.has(clean) && !ids.get(clean).has(hash)) fail(path.relative(DIST, f), `missing anchor ${href}`);
    }
  }
  return { n, external };
}

const BOT_WALLED = ["bloodcancerunited.org", "lymphoma.org", "ema.europa.eu", "europepmc.org", "nccn.org", "esmo.org", "b-s-h.org.uk", "oncokb.org", "doi.org", "jnccn.org", "lymphoma-action.org.uk"];
async function externalLinks(external) {
  const list = [...external.keys()];
  let ok = 0;
  const one = async (url) => {
    for (const method of ["HEAD", "GET"]) {
      try {
        const r = await fetch(url, { method, redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0 (Macintosh) TackleLymphomaLinkCheck/1.0" } });
        if (r.status < 400) { ok++; return; }
        if (method === "GET") {
          const host = new URL(url).hostname;
          if ([401, 403, 429].includes(r.status) && BOT_WALLED.some((b) => host === b || host.endsWith(`.${b}`))) warn("link", `${url} answered ${r.status} (bot wall, opens in a browser)`);
          else fail(`link from ${external.get(url)}`, `${url} answered ${r.status}`);
        }
      } catch (e) {
        if (method !== "GET") continue;
        // Some sites leave out a middle certificate. Browsers fetch it themselves, Node does not.
        if (e.cause?.code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE") warn("link", `${url} sends an incomplete certificate chain (opens in a browser)`);
        else fail(`link from ${external.get(url)}`, `${url} failed: ${e.cause?.code || e.name}`);
      }
    }
  };
  // Every host at once, but no more connections to one host than a browser opens (6). NCBI asks for 3.
  const byHost = Map.groupBy ? Map.groupBy(list, (u) => new URL(u).hostname) : list.reduce((m, u) => { const h = new URL(u).hostname; return m.set(h, [...(m.get(h) ?? []), u]); }, new Map());
  await Promise.all([...byHost].map(([host, urls]) => {
    let i = 0;
    return Promise.all(Array.from({ length: /ncbi\.nlm\.nih\.gov$/.test(host) ? 3 : 6 }, async () => { while (i < urls.length) await one(urls[i++]); }));
  }));
  return { total: list.length, ok };
}

// ------------------------------------------------------------------ browser checks
const CONTRAST_JS = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; } return parse(getComputedStyle(document.documentElement).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 }; };
  const bad = [];
  const seen = new Set();
  const all = document.querySelectorAll("body *:not(script):not(style):not(svg *), svg text");
  for (const el of all) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || Number(cs.opacity) === 0 || cs.clip === "rect(0px, 0px, 0px, 0px)") continue;
    if (el.closest("dialog:not([open]), [hidden], .sr")) continue;
    const isSvg = el instanceof SVGElement;
    const fg = parse(isSvg ? cs.fill : cs.color);
    if (!fg) continue;
    // SVG text sits on SVG shapes: use the topmost filled shape under the middle of the text.
    let bg = null;
    if (isSvg) {
      const c = el.getBoundingClientRect();
      const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
      for (const shape of el.closest("svg").querySelectorAll("rect")) {
        if (shape.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING) break;
        const b = shape.getBoundingClientRect();
        const fill = parse(getComputedStyle(shape).fill);
        if (fill && fill.a > 0.5 && cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom) bg = fill;
      }
    }
    bg = bg || bgOf(isSvg ? el.closest("svg").parentElement : el);
    const size = parseFloat(cs.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    const got = ratio(fg, bg);
    if (got < need) {
      const key = `${el.tagName}.${el.className && el.className.baseVal === undefined ? el.className : ""}:${got.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      bad.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 40)}" ${got.toFixed(2)}:1 (needs ${need})`);
    }
  }
  return bad.slice(0, 8);
};
const STYLE_JS = () => {
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.fontStyle === "italic" || cs.fontStyle.startsWith("oblique")) out.push(`italic: ${el.tagName.toLowerCase()}`);
    if (/mono/i.test(cs.fontFamily)) out.push(`mono: ${el.tagName.toLowerCase()}`);
    if (out.length > 5) break;
  }
  if (!/Geist/.test(getComputedStyle(document.body).fontFamily)) out.push("body is not set in Geist");
  return out;
};

// Text squeezed into a sliver: five lines or more with fewer than ten characters on each.
const SQUEEZED_JS = () => {
  const bad = [];
  const walk = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.textContent.trim();
    if (text.length < 30 || n.parentElement.closest("svg, [hidden], .sr, details:not([open])")) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const lines = new Set([...range.getClientRects()].filter((r) => r.width).map((r) => Math.round(r.top))).size;
    if (lines >= 5 && text.length / lines < 10) bad.push(`${lines} lines for "${text.slice(0, 40)}"`);
  }
  return bad.slice(0, 5);
};

// The WCAG 2.2 A and AA rules that axe-core can test by itself: names, roles, contrast, links in text, target size.
const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
async function accessibility(page, where) {
  await page.evaluate(AXE);
  const found = await page.evaluate(() => window.axe
    .run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] })
    .then((r) => r.violations.map((v) => `${v.id}, ${v.nodes.length} times: ${v.nodes.slice(0, 3).map((n) => n.html.replace(/\s+/g, " ").slice(0, 110)).join(" | ")}`)));
  for (const f of found) fail(where, `accessibility: ${f}`);
}

// What sticks out when a page scrolls sideways.
const WIDER_JS = () => {
  const W = document.documentElement.clientWidth;
  const over = document.documentElement.scrollWidth - W;
  if (over <= 0) return null;
  const out = [...document.querySelectorAll("header *, main *, footer *")].filter((e) => e.getBoundingClientRect().right > W + 1 && !e.closest(".table-scroll, .fig-scroll, .sr, svg"));
  return `${over}px: ${out.slice(-3).map((e) => `${e.tagName.toLowerCase()}.${e.className} "${e.textContent.trim().slice(0, 40)}"`).join(" | ")}`;
};

async function checkPage(browser, route, width, theme, full, reflow = false) {
  const where = `${route} @${width} ${theme}`;
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "no-preference", extraHTTPHeaders: AUTH });
  await context.addInitScript(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error" && !/status of 404/.test(m.text())) errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => { if (r.url().startsWith(BASE) && r.status() >= 400 && !r.url().endsWith(route)) errors.push(`${r.status()} ${r.url()}`); });
  const res = await page.goto(BASE + route, { waitUntil: "load" }); // static pages: nothing loads after this but the search index
  const expect = route === "/this-page-does-not-exist" ? 404 : 200;
  if (res.status() !== expect) fail(where, `status ${res.status()}, expected ${expect}`);
  await page.evaluate(() => window.__osRevealAll && window.__osRevealAll());
  await page.evaluate(() => document.fonts.ready);
  const wider = await page.evaluate(WIDER_JS);
  if (wider) fail(where, `scrolls sideways by ${wider}`);
  if (full) {
    const themeSet = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    if (themeSet !== theme) fail(where, `theme is ${themeSet}`);
    if (!(await page.evaluate(() => document.fonts.check("16px Geist")))) fail(where, "Geist did not load");
    for (const b of await page.evaluate(CONTRAST_JS)) fail(where, `contrast ${b}`);
    for (const s of await page.evaluate(STYLE_JS)) fail(where, s);
    for (const s of await page.evaluate(SQUEEZED_JS)) fail(where, `text squeezed into a narrow column: ${s}`);
    await accessibility(page, where);
    if (width === 1440) await hoverChecks(page, where, theme);
    if (ARGS.has("--shots")) {
      mkdirSync(path.join(OUT, "shots"), { recursive: true });
      await page.screenshot({ path: path.join(OUT, "shots", `${route.replace(/\//g, "_") || "_home"}-${width}-${theme}.png`), fullPage: true });
    }
  }
  if (reflow) {
    await page.setViewportSize({ width: OVERFLOW_WIDTHS[0], height: 900 });
    await page.waitForTimeout(40);
    const small = await page.evaluate(WIDER_JS);
    if (small) fail(`${route} @${OVERFLOW_WIDTHS[0]} ${theme}`, `scrolls sideways by ${small}`);
  }
  const csp = await page.evaluate(() => window.__csp);
  for (const v of csp) fail(where, `CSP violation: ${v}`);
  for (const e of errors) fail(where, `console: ${e}`);
  await context.close();
}

// Every hover must be lighter than its rest state (or equal), in both themes.
const HOVERS = [".btn", ".pill[aria-pressed='false']", ".pill[aria-pressed='true']", ".entry.is-full a", ".entry.is-stub a", ".qcard", ".qrow a", ".acard", ".picks a", ".task", ".nav a:not([aria-current])", ".link", ".tool", ".cite", ".src a:not(.cite)", ".home-note a", ".files a", ".more-files summary"];
// A hover is a rule of one class, the same on every page, so each one is measured once per theme, on the first page that has it.
const hovered = new Set();
async function hoverChecks(page, where, theme) {
  for (const sel of HOVERS) {
    if (hovered.has(`${sel} ${theme}`)) continue;
    const handle = await page.$(`${sel}:visible`);
    if (!handle) continue;
    hovered.add(`${sel} ${theme}`);
    const read = () => handle.evaluate((el) => {
      const cs = getComputedStyle(el);
      const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const bg = parse(cs.backgroundColor);
      return { bg: bg.a > 0 ? lum(bg) : null, fg: lum(parse(cs.color)) };
    });
    await handle.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(220);
    const before = await read();
    await handle.hover();
    await page.waitForTimeout(260);
    const after = await read();
    if (before.bg !== null && after.bg !== null && after.bg + 0.002 < before.bg) fail(where, `hover on ${sel} makes the background darker`);
    if (before.bg === null && after.bg !== null) fail(where, `hover on ${sel} adds a background`);
    if (before.bg === null && after.fg + 0.002 < before.fg) fail(where, `hover on ${sel} makes the text darker`);
  }
  await page.mouse.move(0, 0);
}
// Every hover on the list has to be met somewhere, or a renamed class would quietly drop out of the test.
function hoverCoverage() {
  for (const t of THEMES) for (const sel of HOVERS) if (!hovered.has(`${sel} ${t}`)) fail("hover", `${sel} was on none of the pages (${t})`);
}

async function behaviourChecks(browser) {
  // Reveal engine: sections build when they reach mid-screen, once; nothing hidden for reduced motion.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference", extraHTTPHeaders: AUTH });
    const page = await ctx.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForTimeout(1800);
    const heroShown = await page.evaluate(() => [...document.querySelectorAll(".hero [data-r]")].every((el) => getComputedStyle(el).opacity === "1"));
    if (!heroShown) fail("reveal", "the hero did not finish building within 1.8 s");
    const bandHidden = await page.evaluate(() => getComputedStyle(document.querySelector(".board [data-r]")).opacity);
    if (bandHidden !== "0") fail("reveal", "a section far below the fold was already visible before scrolling");
    await page.evaluate(() => document.querySelector(".board").scrollIntoView({ block: "start" }));
    await page.waitForTimeout(1800);
    const boardShown = await page.evaluate(() => [...document.querySelectorAll(".board [data-r]")].every((el) => getComputedStyle(el).opacity === "1"));
    if (!boardShown) fail("reveal", "the questions section did not build after scrolling to it");

    // Keyboard: skip link first, then a visible focus ring on everything reached.
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    if (!(await page.evaluate(() => document.activeElement.classList.contains("skip")))) fail("keyboard", "the first Tab does not reach the skip link");
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Tab");
      const f = await page.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); return { tag: el.tagName, text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30), ring: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 }; });
      if (!f.ring) fail("keyboard", `no visible focus ring on ${f.tag} "${f.text}"`);
    }

    // Theme toggle flips and survives a reload.
    await page.click("[data-theme-toggle]");
    const t1 = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.reload({ waitUntil: "networkidle" });
    const t2 = await page.evaluate(() => document.documentElement.dataset.theme);
    if (t1 !== t2 || t1 !== "dark") fail("theme", `toggle gave ${t1}, after reload ${t2}`);

    // Map filters and search.
    await page.evaluate(() => window.__osRevealAll());
    await page.click("[data-filter='stub']");
    await page.waitForTimeout(500);
    const states = await page.evaluate(() => [...document.querySelectorAll("#map [data-entry]")].filter((el) => !el.hidden).map((el) => el.dataset.state));
    if (!states.length || states.some((s) => s !== "stub")) fail("map", "the Needs a contributor filter shows full pages");
    await page.click("[data-filter='all']");
    await page.fill("#map-q", "mantle");
    await page.waitForTimeout(400);
    const names = await page.evaluate(() => [...document.querySelectorAll("#map [data-entry]")].filter((el) => !el.hidden).map((el) => el.textContent));
    if (!names.length || names.some((n) => !/mantle/i.test(n))) fail("map", `search for mantle shows ${names.length} rows, not all about mantle`);

    // Search dialog.
    await page.keyboard.press("Escape");
    await page.click("body", { position: { x: 5, y: 300 } });
    await page.keyboard.press("/");
    await page.fill("#finder-q", "TP53");
    await page.waitForTimeout(600);
    const hits = await page.evaluate(() => document.querySelectorAll("#finder-list a").length);
    if (hits < 3) fail("search", `TP53 gave ${hits} results`);
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", extraHTTPHeaders: AUTH });
    const page = await ctx.newPage();
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const st = await page.evaluate(() => ({ on: document.documentElement.classList.contains("rv-on"), hidden: [...document.querySelectorAll("[data-r]")].filter((el) => getComputedStyle(el).opacity !== "1").length }));
    if (st.on || st.hidden) fail("reduced motion", `reveal still active (${st.hidden} items hidden)`);
    await ctx.close();
  }
}

// ------------------------------------------------------------------ live runs: every page over HTTP
async function liveSweep() {
  // Right after a deploy the alias can point at the previous deployment for a few seconds: wait for this one.
  for (let i = 0; i < 30; i++) {
    if ((await fetch(BASE + "/", { headers: AUTH, redirect: "manual" })).status === 200) break;
    if (i === 0) console.log("Waiting for the deployment to answer...");
    await sleep(2000);
  }
  const routes = htmlFiles().map((f) => "/" + path.relative(DIST, f).replace(/(index)?\.html$/, "").replace(/\/$/, "")).map((r) => r === "/" ? "/" : r.replace(/\/$/, ""));
  const files = ["/files/data/subtypes/mantle-cell-lymphoma.yaml", "/files/analyses/01-mutation-frequencies/analysis.py", "/files/CITATION.cff", "/files/README.md", "/tackle-lymphoma.zip", "/search.json", "/robots.txt", "/favicon.svg"];
  let i = 0, ok = 0;
  const list = [...routes.filter((r) => r !== "/404"), "/this-page-does-not-exist", ...files];
  const one = async (route) => {
    const r = await fetch(BASE + route, { headers: AUTH, redirect: "manual", signal: AbortSignal.timeout(30000) });
    const want = route === "/this-page-does-not-exist" ? 404 : 200;
    if (r.status !== want) return fail(`live ${route}`, `status ${r.status}, expected ${want}`);
    const type = r.headers.get("content-type") || "";
    if (route.startsWith("/files/") && !/^text\/plain/.test(type)) fail(`live ${route}`, `served as ${type}, expected text/plain`);
    if (!route.includes(".") && !/^text\/html/.test(type)) fail(`live ${route}`, `served as ${type}`);
    if (!route.includes(".") && !/default-src 'self'/.test(r.headers.get("content-security-policy") || "")) fail(`live ${route}`, "no CSP header");
    if (!process.env.OL_PUBLIC && !/noindex/.test(r.headers.get("x-robots-tag") || "")) fail(`live ${route}`, "no X-Robots-Tag noindex");
    await r.arrayBuffer();
    ok++;
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (i < list.length) await one(list[i++]); }));
  console.log(`Live: ${ok} of ${list.length} pages and files answered as expected.`);
}

// ------------------------------------------------------------------ lock, server, run
async function takeLock() {
  mkdirSync(path.dirname(LOCK), { recursive: true });
  for (let i = 0; i <= 60; i++) {
    try { mkdirSync(LOCK); return; } catch {
      try { if (Date.now() - statSync(LOCK).mtimeMs > 40 * 60e3) { rmdirSync(LOCK); continue; } } catch {}
      if (i === 0) console.log("Waiting for the shared QA lock...");
      await sleep(30e3);
    }
  }
  throw new Error("the QA lock stayed busy for 30 minutes");
}

if (!existsSync(path.join(DIST, "index.html"))) { console.error("dist/ is empty: run npm run build first"); process.exit(2); }
const t0 = Date.now();
const nPages = staticChecks();
const { n: nLinks, external } = internalLinks();
console.log(`Static: ${nPages} pages, ${nLinks} internal links, ${external.size} unique external links.`);

if (ARGS.has("--static")) {
  if (ARGS.has("--links")) {
    const r = await externalLinks(external);
    console.log(`External links: ${r.ok} of ${r.total} answered OK.`);
    for (const w of warnings) console.log(`warn  ${w}`);
  }
  for (const f of failures) console.log(`FAIL  ${f}`);
  console.log(`${failures.length ? "Static checks failed" : "Static checks passed"}: ${failures.length} failures.`);
  process.exit(failures.length ? 1 : 0);
}
if (LIVE) await liveSweep();

await takeLock();
const server = LIVE ? null : spawn(process.execPath, [path.join(ROOT, "scripts/dev-server.mjs")], { env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
let browser;
try {
  if (!LIVE) for (let i = 0; i < 40; i++) { try { await fetch(BASE + "/"); break; } catch { await sleep(150); } }
  browser = await chromium.launch({ headless: true, args: ["--mute-audio"] });
  const jobs = [];
  const every = ARGS.has("--every") ? htmlFiles().map((f) => `/${path.relative(DIST, f).replace(/(index)?\.html$/, "")}`).filter((r) => r !== "/404") : null;
  const pages = ONLY.length ? ONLY : every ?? PAGES;
  if (every) for (const route of pages) jobs.push([route, 402, "dark", true], [route, 1440, "light", true, true]); // the second one is also measured at 320
  else {
    for (const route of pages) for (const w of FULL_WIDTHS) for (const t of THEMES) jobs.push([route, w, t, true]);
    for (const route of pages) for (const w of OVERFLOW_WIDTHS) jobs.push([route, w, "light", false]);
  }
  let next = 0;
  await Promise.all([0, 1].map(async () => { while (next < jobs.length) { const j = jobs[next++]; await checkPage(browser, ...j); } }));
  console.log(`Browser: ${jobs.length} page loads of ${pages.length} pages (${every ? "402 dark, 1440 light and 320 overflow" : `${FULL_WIDTHS.length} widths x 2 themes, plus ${OVERFLOW_WIDTHS.join("/")} overflow`}).`);
  if (!ONLY.length && !every) { hoverCoverage(); await behaviourChecks(browser); }
} finally {
  if (browser) await browser.close();
  if (server) server.kill();
  try { rmdirSync(LOCK); } catch {}
}

if (ARGS.has("--links")) {
  const r = await externalLinks(external);
  console.log(`External links: ${r.ok} of ${r.total} answered OK.`);
}

mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, LIVE ? "report-live.json" : "report.json"), JSON.stringify({ date: new Date().toISOString(), base: BASE, failures, warnings }, null, 2));
for (const w of warnings) console.log(`warn  ${w}`);
for (const f of failures) console.log(`FAIL  ${f}`);
console.log(`${failures.length ? "QA failed" : "QA passed"}: ${failures.length} failures, ${warnings.length} warnings, ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
process.exit(failures.length ? 1 : 0);
