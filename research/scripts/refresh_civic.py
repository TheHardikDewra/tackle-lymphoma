#!/usr/bin/env python3
"""How much curated variant evidence does CIViC hold for lymphoma?

Run:  python3 -I research/scripts/refresh_civic.py
Out:  research/raw/civic-lymphoma-<YYYY-MM-DD>.json

CIViC (civicdb.org) is a community-curated knowledgebase of clinical evidence for cancer
variants, released CC0. This script lists every CIViC disease whose name contains
"lymphoma" and counts the evidence items attached to it, so we can see where lymphoma
evidence is thin. No key needed.
"""

import json
import os
import time
import urllib.request
from datetime import date

API = "https://civicdb.org/api/graphql"
UA = "tackle-lymphoma-research/0.1 (open-source research project)"


def gql(query, variables=None):
    body = json.dumps({"query": query, "variables": variables or {}}).encode()
    req = urllib.request.Request(
        API, data=body, headers={"Content-Type": "application/json", "User-Agent": UA}
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        out = json.loads(r.read().decode())
    if "errors" in out:
        raise RuntimeError(out["errors"])
    return out["data"]


DISEASES = """
query($after: String) {
  diseases(name: "lymphoma", first: 50, after: $after) {
    totalCount
    pageInfo { hasNextPage endCursor }
    nodes { id name doid displayName }
  }
}
"""

COUNTS = """
query($d: Int!) {
  evidenceItems(diseaseId: $d, first: 1) { totalCount }
}
"""


def main():
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "raw")
    os.makedirs(out_dir, exist_ok=True)
    today = date.today().isoformat()

    diseases, after = [], None
    while True:
        d = gql(DISEASES, {"after": after})["diseases"]
        diseases.extend(d["nodes"])
        if not d["pageInfo"]["hasNextPage"]:
            break
        after = d["pageInfo"]["endCursor"]
        time.sleep(0.3)

    rows = []
    for dis in diseases:
        c = gql(COUNTS, {"d": dis["id"]})
        rows.append(
            {
                "civic_disease_id": dis["id"],
                "name": dis["name"],
                "doid": dis["doid"],
                "evidence_items": c["evidenceItems"]["totalCount"],
                "url": "https://civicdb.org/diseases/%d/summary" % dis["id"],
            }
        )
        time.sleep(0.25)

    rows.sort(key=lambda r: (-r["evidence_items"], r["name"]))
    result = {
        "generated": today,
        "source": "CIViC GraphQL API (civicdb.org/api/graphql)",
        "licence": "CC0 1.0",
        "query": 'diseases(name: "lymphoma")',
        "disease_count": len(rows),
        "evidence_items_total": sum(r["evidence_items"] for r in rows),
        "diseases_with_zero_evidence": sum(1 for r in rows if r["evidence_items"] == 0),
        "diseases": rows,
    }
    path = os.path.join(out_dir, "civic-lymphoma-%s.json" % today)
    with open(path, "w") as f:
        json.dump(result, f, indent=1)
    print(
        "%d lymphoma diseases, %d evidence items, %d with none"
        % (len(rows), result["evidence_items_total"], result["diseases_with_zero_evidence"])
    )
    for r in rows[:15]:
        print("  %-56s evidence_items=%s" % (r["name"][:56], r["evidence_items"]))
    print(os.path.normpath(path))


if __name__ == "__main__":
    main()
