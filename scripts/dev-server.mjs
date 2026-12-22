#!/usr/bin/env node
// Local preview of dist/ with the same clean URLs and security headers as production
// (read from vercel.json, so a CSP problem shows up locally too).
//   npm run build && npm run dev        (PORT=4321 by default)
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const vercel = JSON.parse(await readFile(join(root, "vercel.json"), "utf8"));
const PORT = Number(process.env.PORT || 4321);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".zip": "application/zip",
  ".yaml": "text/yaml; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".py": "text/x-python; charset=utf-8",
};

// vercel.json "source" patterns are path-to-regexp; the ones used here are plain regex groups.
const rules = vercel.headers.map((h) => ({ re: new RegExp(`^${h.source}$`), headers: Object.fromEntries(h.headers.map((x) => [x.key, x.value])) }));
const headersFor = (p) => Object.assign({}, ...rules.filter((r) => r.re.test(p)).map((r) => r.headers));

async function find(p) {
  const tries = p === "/" ? ["/index.html"] : [p, `${p}.html`, `${p}/index.html`];
  for (const t of tries) {
    const file = join(dist, normalize(t));
    if (!file.startsWith(dist)) continue;
    try {
      if ((await stat(file)).isFile()) return file;
    } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = decodeURIComponent(url.pathname);
  try {
    if (p.length > 1 && p.endsWith("/")) {
      res.writeHead(308, { Location: p.slice(0, -1) + url.search });
      return res.end();
    }
    if (p.endsWith(".html") && p !== "/404.html") {
      res.writeHead(308, { Location: (p.replace(/(index)?\.html$/, "") || "/") + url.search });
      return res.end();
    }
    const file = await find(p);
    if (!file) {
      res.writeHead(404, { ...headersFor(p), "Content-Type": TYPES[".html"] });
      return res.end(await readFile(join(dist, "404.html")));
    }
    res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-cache", ...headersFor(p) });
    res.end(req.method === "HEAD" ? undefined : await readFile(file));
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Server error");
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Tackle Lymphoma on http://localhost:${PORT}`));
