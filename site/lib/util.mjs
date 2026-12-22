// Small helpers shared by every page: escaping, dates, numbers, icons, bar widths, markdown.
// Everything printed goes through esc(), which also turns long dashes into hyphens (house style).
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const DASHES = /[\u2012\u2013\u2014\u2015]/g;
export const clean = (s) => String(s ?? "").replace(DASHES, "-");
export const esc = (s) =>
  clean(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// html`...` escapes every value unless it is already safe html (from html`` or raw()).
class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Safe(String(s ?? ""));
const out = (v) => (v == null || v === false ? "" : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(out).join("") : esc(v));
export function html(strings, ...vals) {
  let s = strings[0];
  for (let i = 0; i < vals.length; i++) s += out(vals[i]) + strings[i + 1];
  return new Safe(s);
}
// A long name may break after its slash ("leukaemia/lymphoma"), so a small screen does not cut inside a word.
export const slashBreak = (s) => new Safe(esc(s).replace(/\//g, "/<wbr>"));
export const join = (list, sep = "") => raw(list.map(out).join(out(sep)));

// Numbers and dates
export const num = (n) => Number(n).toLocaleString("en-US");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function day(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : String(iso ?? "");
}
export const pct = (x, d = 1) => `${Number(x).toFixed(d)}%`;

// Fold text for searching: lower case, drop accents (Sezary = Sézary), turn every run of
// anything that is not a letter or a number into one space (so "non-Hodgkin" = "non hodgkin").
// The same function runs in the browser (site/static/js/site.js), so the two must stay in step.
export const fold = (s) =>
  String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many ?? one + "s"}`;
export const fileSize = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

// GitHub-style heading ids, so links written for GitHub keep working on the site.
export const ghSlug = (text) =>
  clean(text).toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");

// Bar widths without inline styles (the CSP forbids them): each width becomes a class,
// and the build writes the matching rules into the stylesheet.
const widths = new Set();
export function wcls(percent) {
  let p = Math.round(Math.max(0, Math.min(100, percent)) * 10);
  if (percent > 0 && p < 4) p = 4;
  widths.add(p);
  return `w${p}`;
}
export const widthCss = () => [...widths].sort((a, b) => a - b).map((p) => `.w${p}{width:${p / 10}%}`).join("\n");

// Phosphor icons, inlined. Regular weight by default, fill weight for active states.
const ICONS = path.join(ROOT, "node_modules/@phosphor-icons/core/assets");
const iconCache = new Map();
export function icon(name, weight = "regular", cls = "ic") {
  const key = `${name}/${weight}`;
  if (!iconCache.has(key)) {
    const file = weight === "regular" ? `${ICONS}/regular/${name}.svg` : `${ICONS}/${weight}/${name}-${weight}.svg`;
    const svg = readFileSync(file, "utf8");
    iconCache.set(key, svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, ""));
  }
  return raw(`<svg class="${cls}" viewBox="0 0 256 256" aria-hidden="true" focusable="false">${iconCache.get(key)}</svg>`);
}

// ---------------------------------------------------------------------------------------------
// Markdown, the small subset our own docs use: headings, paragraphs, lists, tables, code blocks,
// block quotes, rules, links, images, bold and inline code. Single-asterisk emphasis is printed
// plain, because the site never uses italics.
// opts.link(href) maps a link target; opts.image(src, alt) returns html for an image;
// opts.headingShift moves heading levels down (an h1 in a doc becomes an h2 on a page).
export function markdown(src, opts = {}) {
  const link = opts.link ?? ((h) => h);
  const image = opts.image ?? ((s, a) => html`<img src="${s}" alt="${a}">`);
  const shift = opts.headingShift ?? 0;
  const ids = opts.ids ?? new Map();
  const lines = String(src).replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  // Inline markup. Pieces that must not be escaped again (code, links, images) are parked in
  // numbered slots and put back at the end; a link label is parsed with the same slots.
  const inline = (text) => {
    const slots = [];
    const hold = (h) => `\u0000${slots.push(String(h)) - 1}\u0000`;
    const pass = (src) => {
      let t = src.replace(/\\([\\`*_[\]()#+\-.!|])/g, (_, c) => hold(esc(c)));
      t = t.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`));
      t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, alt, s) => hold(image(s, alt)));
      t = t.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, label, href) => {
        const target = link(href);
        const ext = /^https?:\/\//.test(target);
        return hold(`<a href="${esc(target)}"${ext ? ' rel="noopener"' : ""}>${pass(label)}</a>`);
      });
      t = t.replace(/<(https?:\/\/[^>\s]+)>/g, (_, u) => hold(`<a href="${esc(u)}" rel="noopener">${esc(u)}</a>`));
      t = esc(t);
      t = t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:'"])/g, (_, pre, u) => `${pre}<a href="${u}" rel="noopener">${u}</a>`);
      t = t.replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>");
      return t.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, "$1$2");
    };
    let t = pass(text);
    for (let i = 0; i < 6 && t.includes("\u0000"); i++) t = t.replace(/\u0000(\d+)\u0000/g, (_, n) => slots[Number(n)]);
    return t;
  };

  const isTableSep = (l) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l);
  const cells = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => c.trim());
  const listItem = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const fence = /^```(\w*)\s*$/.exec(l);
    if (fence) {
      const body = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]);
      i++;
      blocks.push(`<pre class="code"><code>${esc(body.join("\n"))}</code></pre>`);
      continue;
    }
    const h = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
    if (h) {
      const level = Math.min(6, h[1].length + shift);
      const text = h[2];
      let id = opts.headingId?.(text) ?? ghSlug(text);
      if (ids.has(id)) { const n = ids.get(id) + 1; ids.set(id, n); id = `${id}-${n}`; } else ids.set(id, 0);
      blocks.push(`<h${level} id="${esc(id)}">${inline(text)}</h${level}>`);
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { blocks.push("<hr>"); i++; continue; }
    if (/^\s*\|/.test(l) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(l);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
      blocks.push(
        `<div class="table-scroll"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td${c.length > 28 ? ' class="wide"' : ""}>${inline(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table></div>`,
      );
      continue;
    }
    if (/^>\s?/.test(l)) {
      const body = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) body.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(`<blockquote>${markdown(body.join("\n"), { ...opts, ids }).s}</blockquote>`);
      continue;
    }
    if (listItem.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const items = [];
      while (i < lines.length) {
        const m = listItem.exec(lines[i]);
        if (m && m[1].length < 2) { items.push([m[3]]); i++; continue; }
        if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) { items[items.length - 1].push(lines[i].trim()); i++; continue; }
        break;
      }
      const tag = ordered ? "ol" : "ul";
      blocks.push(`<${tag}>${items.map((it) => `<li>${inline(it.join(" "))}</li>`).join("")}</${tag}>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*\|)/.test(lines[i]) && !listItem.test(lines[i]) && !/^\s*(-{3,}|\*{3,})\s*$/.test(lines[i])) para.push(lines[i++].trim());
    if (para.length) blocks.push(`<p>${inline(para.join(" "))}</p>`);
    else i++;
  }
  return raw(blocks.join("\n"));
}
