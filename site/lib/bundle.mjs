// What this project gives away: one allow list, used by the /files pages, the zip download and any published copy
// of the code. A file that matches no rule here is never served and never packed, so a stray local file (a note,
// a key, a cache) cannot slip out. To publish a new kind of file, add a rule for it.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const RULES = [
  // project documents
  /^(README|CHANGELOG|CODE_OF_CONDUCT|CONTRIBUTING|DESIGN|MAINTAINERS|MEDICAL-DISCLAIMER)\.md$/,
  /^(LICENSE|LICENSE-CONTENT\.txt|CITATION\.cff|\.gitignore)$/,
  /^(package|package-lock|vercel)\.json$/,
  /^\.github\/(ISSUE_TEMPLATE\/[a-z0-9-]+\.yml|PULL_REQUEST_TEMPLATE\.md|workflows\/validate\.yml)$/,
  /^issues\/GOOD-FIRST-ISSUES\.md$/,
  // data
  /^data\/(contributors\.json|datasets\.yaml|epidemiology\.yaml)$/,
  /^data\/approvals\/(us-labels|eu-ema)-\d{4}-\d{2}-\d{2}\.json$/,
  /^data\/approvals\/us-withdrawn\.json$/,
  /^data\/subtypes\/[a-z0-9-]+\.yaml$/,
  /^data\/questions\/OQ-\d{3}\.yaml$/,
  /^data\/translations\/(README\.md|[a-z]{2}(-[A-Z]{2})?\/[a-z0-9-]+\.yaml)$/,
  /^schema\/[a-z0-9-]+\.schema\.json$/,
  // research
  /^research\/(RESEARCH\.md|entities\.json|sources\.json|sources\.others\.json|sources\.papers\.txt)$/,
  /^research\/raw\/(README\.md|who-haem5-tables\.txt|icc-vs-who-tables\.txt|who-icc-esummary\.json)$/,
  /^research\/raw\/(trials|civic-lymphoma|fda-approvals|fda-cell-therapies)-\d{4}-\d{2}-\d{2}\.json$/,
  /^research\/scripts\/(build_sources|check_links|refresh_civic|refresh_fda|refresh_trials)\.py$/,
  // analyses
  /^analyses\/(README\.md|common\.py)$/,
  /^analyses\/\d{2}-[a-z0-9-]+\/(README\.md|analysis\.py|requirements\.txt)$/,
  /^analyses\/\d{2}-[a-z0-9-]+\/(raw|results)\/[a-z0-9_-]+\.(json|csv)$/,
  /^analyses\/\d{2}-[a-z0-9-]+\/figures\/[a-z0-9_-]+\.svg$/,
  // code
  /^scripts\/(validate|dev-server)\.mjs$/,
  /^scripts\/refresh_approvals\.py$/,
  /^site\/(config|build)\.mjs$/,
  /^site\/lib\/[a-z-]+\.mjs$/,
  /^site\/static\/(css\/site\.css|js\/(site|theme)\.js|fonts\/(Geist-Variable\.woff2|GEIST-LICENSE\.txt))$/,
  /^tests\/qa\.mjs$/,
];
export const inBundle = (file) => RULES.some((re) => re.test(file));

const SKIP = new Set([".git", ".vercel", ".qa", ".venv", "node_modules", "dist", "__pycache__", "test-results"]);
function walk(root, dir = "") {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) return SKIP.has(e.name) ? [] : walk(root, rel);
    return e.isFile() ? [rel] : []; // links are never followed
  });
}

// An npm script that calls a file outside the bundle would be broken in every copy, so it is dropped from the copy.
const CALLS = /\b(?:analyses|docs|research|scripts|site|tests)\/[\w./-]+\.(?:mjs|js|py)\b/g;
function portablePackage(text) {
  const pkg = JSON.parse(text);
  for (const [name, cmd] of Object.entries(pkg.scripts ?? {})) {
    if ((cmd.match(CALLS) ?? []).some((f) => !inBundle(f))) delete pkg.scripts[name];
  }
  return Buffer.from(JSON.stringify(pkg, null, 2) + "\n");
}

// Every published file as { path, data }, sorted by path.
export function bundle(root) {
  return walk(root)
    .filter(inBundle)
    .sort()
    .map((file) => {
      const data = readFileSync(path.join(root, file));
      return { path: file, data: file === "package.json" ? portablePackage(data.toString("utf8")) : data };
    });
}

// ---------------------------------------------------------------------------------------------
// A small zip writer, so the download needs no extra dependency. The same files on the same day give the same bytes.
const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = zlib.crc32 ?? ((buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
});

export function zip(entries, { folder = "", date = "2026-01-01" } = {}) {
  const [y, m, d] = date.split("-").map(Number);
  const dosDate = ((y - 1980) << 9) | (m << 5) | d;
  const parts = [];
  const central = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(folder ? `${folder}/${e.path}` : e.path, "utf8");
    const packed = zlib.deflateRawSync(e.data, { level: 9 });
    const small = packed.length < e.data.length;
    const body = small ? packed : e.data;
    const head = Buffer.alloc(26); // the fields both records share, from "version needed" to "extra length"
    head.writeUInt16LE(20, 0);
    head.writeUInt16LE(0x0800, 2); // names are UTF-8
    head.writeUInt16LE(small ? 8 : 0, 4);
    head.writeUInt16LE(0, 6);
    head.writeUInt16LE(dosDate, 8);
    head.writeUInt32LE(crc32(e.data), 10);
    head.writeUInt32LE(body.length, 14);
    head.writeUInt32LE(e.data.length, 18);
    head.writeUInt16LE(name.length, 22);
    head.writeUInt16LE(0, 24);
    parts.push(Buffer.from([0x50, 0x4b, 3, 4]), head, name, body);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE((0o100644 << 16) >>> 0, 6); // a plain file, readable by all
    tail.writeUInt32LE(offset, 10);
    central.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 3]), head, tail, name);
    offset += 4 + head.length + name.length + body.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}
