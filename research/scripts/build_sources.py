#!/usr/bin/env python3
"""Build and check research/sources.json.

Every paper cited in this repo has to resolve to the paper it claims to be. This script
is how we prove it: it reads the key -> PMID list in sources.papers.txt, asks PubMed for
each record, and writes the real title, journal, year, DOI and PMCID into sources.json.
A citation that does not resolve is reported and left out.

Run (rebuild):  python3 -I research/scripts/build_sources.py
Run (check):    python3 -I research/scripts/build_sources.py --check
                exits 1 if any PMID in sources.json no longer matches PubMed

Input files, both next to sources.json:
  sources.papers.txt    one "key<TAB or spaces>PMID  # note" line per paper
  sources.others.json   databases, registries, guidelines and web pages, by hand
"""

import json
import os
import sys
import urllib.parse
import urllib.request
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
RESEARCH = os.path.normpath(os.path.join(HERE, ".."))
PAPERS_IN = os.path.join(RESEARCH, "sources.papers.txt")
OTHERS_IN = os.path.join(RESEARCH, "sources.others.json")
OUT = os.path.join(RESEARCH, "sources.json")
ESUMMARY = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"
UA = "tackle-lymphoma-research/0.1 (open-source research project)"


def read_papers():
    rows = []
    with open(PAPERS_IN) as f:
        for line in f:
            line = line.split("#")[0].strip()
            if not line:
                continue
            parts = line.split()
            if len(parts) < 2:
                raise SystemExit("bad line in sources.papers.txt: %r" % line)
            rows.append((parts[0], parts[1]))
    keys = [k for k, _ in rows]
    if len(set(keys)) != len(keys):
        dupes = sorted({k for k in keys if keys.count(k) > 1})
        raise SystemExit("duplicate keys: %s" % ", ".join(dupes))
    return rows


def esummary(pmids):
    """PubMed esummary for up to 200 ids at a time."""
    out = {}
    for i in range(0, len(pmids), 200):
        chunk = pmids[i : i + 200]
        url = ESUMMARY + "?" + urllib.parse.urlencode(
            {"db": "pubmed", "id": ",".join(chunk), "retmode": "json", "tool": "tackle-lymphoma"}
        )
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=90) as r:
            res = json.loads(r.read().decode()).get("result", {})
        for uid in res.get("uids", []):
            out[uid] = res[uid]
    return out


def shape(pmid, rec):
    ids = {x["idtype"]: x["value"] for x in rec.get("articleids", [])}
    authors = [a["name"] for a in rec.get("authors", []) if a.get("authtype") == "Author"]
    return {
        "type": "paper",
        "pmid": pmid,
        "doi": ids.get("doi"),
        "pmcid": ids.get("pmc"),
        "title": rec.get("title", "").rstrip("."),
        "journal": rec.get("source"),
        "year": (rec.get("pubdate") or "")[:4],
        "first_author": authors[0] if authors else None,
        "author_count": len(authors),
        "url": "https://pubmed.ncbi.nlm.nih.gov/%s/" % pmid,
        "open_access_full_text": (
            "https://pmc.ncbi.nlm.nih.gov/articles/%s/" % ids["pmc"] if ids.get("pmc") else None
        ),
    }


def build():
    rows = read_papers()
    recs = esummary([p for _, p in rows])
    papers, missing = {}, []
    for key, pmid in rows:
        rec = recs.get(pmid)
        if not rec or rec.get("error") or not rec.get("title"):
            missing.append((key, pmid))
            continue
        papers[key] = shape(pmid, rec)
    others = {}
    if os.path.exists(OTHERS_IN):
        others = json.load(open(OTHERS_IN))
    out = {
        "generated": date.today().isoformat(),
        "how_verified": (
            "Every PMID below was sent to the PubMed esummary API and the title, journal, year "
            "and DOI written here are the ones PubMed returned. Re-check with "
            "`python3 -I research/scripts/build_sources.py --check`."
        ),
        "rules": [
            "one claim, one citation",
            "no paywalled-only pirate copies: open-access full text is linked when PubMed Central has it",
            "a number without a date is not a fact: API-derived counts carry the date they were pulled",
        ],
        "counts": {"papers": len(papers), "other_sources": len(others)},
        "papers": papers,
        "other_sources": others,
    }
    with open(OUT, "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    print("wrote %s: %d papers, %d other sources" % (os.path.relpath(OUT), len(papers), len(others)))
    if missing:
        print("DID NOT RESOLVE (left out):", file=sys.stderr)
        for key, pmid in missing:
            print("  %s -> %s" % (key, pmid), file=sys.stderr)
        return 1
    return 0


def check():
    data = json.load(open(OUT))
    papers = data["papers"]
    recs = esummary([p["pmid"] for p in papers.values()])
    bad = []
    for key, p in papers.items():
        rec = recs.get(p["pmid"])
        if not rec or not rec.get("title"):
            bad.append((key, p["pmid"], "no PubMed record"))
            continue
        live = rec["title"].rstrip(".").lower()
        if live[:60] != p["title"].lower()[:60]:
            bad.append((key, p["pmid"], "title now: %s" % rec["title"][:70]))
    print("checked %d papers, %d problems" % (len(papers), len(bad)))
    for key, pmid, why in bad:
        print("  %-28s %-10s %s" % (key, pmid, why))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(check() if "--check" in sys.argv else build())
