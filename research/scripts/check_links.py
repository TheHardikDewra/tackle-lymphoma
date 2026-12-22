#!/usr/bin/env python3
"""Check that every link in the repo still resolves.

Run:  python3 -I research/scripts/check_links.py
      python3 -I research/scripts/check_links.py --quiet   (only problems)

Exits 1 if any link is broken.

Three things it knows about:
- Some sites answer 403 to any automated request (cbioportal.org, lls.org, fda.gov and others).
  Those are listed in BOT_BLOCKED and reported as "blocked", not as broken.
- Some URLs are API endpoints that only answer POST, or the first part of an API address that a script
  adds to. Those are listed in NOT_PAGES.
- Generated folders (dist and the like) are skipped: the site has its own link check in tests/qa.mjs.
"""

import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/140.0 Safari/537.36"
)

BOT_BLOCKED = (
    "cbioportal.org",
    "lls.org",
    "lymphoma.org",
    "fda.gov",
    "europepmc.org/RestfulWebService",
    "nccn.org",
    "acsjournals.onlinelibrary.wiley.com",
)
NOT_PAGES = ("mutated-genes/fetch", "api/graphql")
API_BASES = ("https://clinicaltrials.gov/api/v2",)
# Format strings, made-up example addresses, the local preview and XML namespaces: not real links.
PLACEHOLDER = ("%s", "%d", "{", "<", "example.org", "localhost", "www.w3.org/2000/svg", "schemas.openxmlformats.org")

TEXT_EXT = (".md", ".json", ".txt", ".py")
SKIP_DIRS = {".git", ".qa", ".vercel", "dist", "node_modules", "raw"}


def collect():
    urls = {}
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            if not fn.endswith(TEXT_EXT):
                continue
            path = os.path.join(dirpath, fn)
            rel = os.path.relpath(path, ROOT)
            try:
                text = open(path, encoding="utf-8").read()
            except (UnicodeDecodeError, OSError):
                continue
            for u in re.findall(r'https?://[^\s)\]<>"\'`]+', text):
                urls.setdefault(u.rstrip(".,;"), set()).add(rel)
    # raw/README.md is worth checking even though raw/ is skipped
    raw_readme = os.path.join(ROOT, "research", "raw", "README.md")
    if os.path.exists(raw_readme):
        for u in re.findall(r'https?://[^\s)\]<>"\'`]+', open(raw_readme).read()):
            urls.setdefault(u.rstrip(".,;"), set()).add("research/raw/README.md")
    return urls


def status(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA}, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception as e:  # noqa: BLE001 - network errors are a result, not a crash
        return str(e)[:60]


def all_statuses(urls):
    """Many hosts at once, but no more connections to one host than a browser opens (6). NCBI asks for 3."""
    by_host = {}
    for u in urls:
        by_host.setdefault(urllib.parse.urlsplit(u).netloc, []).append(u)
    queues = []
    for host, group in by_host.items():
        n = 3 if host.endswith("ncbi.nlm.nih.gov") else 6
        queues += [group[i::n] for i in range(min(n, len(group)))]
    with ThreadPoolExecutor(max_workers=max(1, len(queues))) as pool:
        parts = pool.map(lambda queue: [(u, status(u)) for u in queue], queues)
        return dict(pair for part in parts for pair in part)


def main():
    quiet = "--quiet" in sys.argv
    urls = collect()
    broken, blocked = [], []
    real = [u for u in sorted(urls) if not any(p in u for p in PLACEHOLDER)]
    def not_a_page(u):
        return u in API_BASES or any(p in u for p in NOT_PAGES)

    codes = all_statuses([u for u in real if not not_a_page(u)])
    for url in real:
        if not_a_page(url):
            if not quiet:
                print("api   %s" % url)
            continue
        code = codes[url]
        ok = isinstance(code, int) and 200 <= code < 400
        if ok:
            if not quiet:
                print("%-5s %s" % (code, url))
            continue
        if code == 401 or any(b in url for b in BOT_BLOCKED):  # 401: a page that wants a login
            blocked.append((code, url))
            if not quiet:
                print("block %s (%s)" % (url, code))
            continue
        broken.append((code, url, sorted(urls[url])))
    print("\n%d links, %d blocked by bot protection, %d broken" % (len(urls), len(blocked), len(broken)))
    for code, url, files in broken:
        print("  BROKEN %-5s %s   (in %s)" % (code, url, ", ".join(files)))
    return 1 if broken else 0


if __name__ == "__main__":
    sys.exit(main())
