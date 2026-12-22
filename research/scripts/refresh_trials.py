#!/usr/bin/env python3
"""Count open clinical trials per lymphoma subtype from ClinicalTrials.gov API v2.

Run:  python3 -I research/scripts/refresh_trials.py
Out:  research/raw/trials-<YYYY-MM-DD>.json  (counts, the exact API calls, the registry timestamp)

Two counts are recorded for every subtype, because neither one is the whole truth:

1. mesh      - studies NLM tagged with that exact MeSH term
               (AREA[ConditionMeshTerm]"<term>"). Precise, but the tagging lags, so it
               under-counts very new or very rare subtypes.
2. phrase    - the registry's own condition search for a quoted phrase
               (query.cond="<phrase>"). Matches what a person sees on the website, but
               the search expands synonyms, so it over-counts.

The unquoted condition search is NOT used. It is far too loose: query.cond=Hodgkin Lymphoma
returns B-ALL and atopic dermatitis studies (checked 21 Dec 2026).

Counts change every day, so the output file records the date and the registry's own
dataTimestamp. Never quote a count without its date.
"""

import json
import os
import sys
import time
import urllib.parse
import urllib.request
from datetime import date

API = "https://clinicaltrials.gov/api/v2/studies"
VERSION_API = "https://clinicaltrials.gov/api/v2/version"
UA = "tackle-lymphoma-research/0.1 (open-source research project)"
OPEN_STATUSES = ["RECRUITING", "NOT_YET_RECRUITING", "ENROLLING_BY_INVITATION", "AVAILABLE"]

# slug -> {mesh: exact MeSH term or None, phrase: quoted condition phrase or None}
SUBTYPES = {
    "dlbcl-nos": {"mesh": "Lymphoma, Large B-Cell, Diffuse", "phrase": "diffuse large B-cell lymphoma"},
    "follicular-lymphoma": {"mesh": "Lymphoma, Follicular", "phrase": "follicular lymphoma"},
    "mantle-cell-lymphoma": {"mesh": "Lymphoma, Mantle-Cell", "phrase": "mantle cell lymphoma"},
    "malt-lymphoma": {"mesh": "Lymphoma, B-Cell, Marginal Zone", "phrase": "MALT lymphoma"},
    "nodal-marginal-zone-lymphoma": {"mesh": None, "phrase": "nodal marginal zone lymphoma"},
    "splenic-marginal-zone-lymphoma": {"mesh": None, "phrase": "splenic marginal zone lymphoma"},
    "cll-sll": {"mesh": "Leukemia, Lymphocytic, Chronic, B-Cell", "phrase": "small lymphocytic lymphoma"},
    "burkitt-lymphoma": {"mesh": "Burkitt Lymphoma", "phrase": "Burkitt lymphoma"},
    "classic-hodgkin-lymphoma": {"mesh": "Hodgkin Disease", "phrase": "classical Hodgkin lymphoma"},
    "nlphl": {"mesh": None, "phrase": "nodular lymphocyte predominant Hodgkin lymphoma"},
    "primary-cns-lymphoma": {"mesh": None, "phrase": "primary central nervous system lymphoma"},
    "pmbcl": {"mesh": None, "phrase": "primary mediastinal large B-cell lymphoma"},
    "lpl-waldenstrom": {"mesh": "Waldenstrom Macroglobulinemia", "phrase": "lymphoplasmacytic lymphoma"},
    "ptcl-nos": {"mesh": "Lymphoma, T-Cell, Peripheral", "phrase": "peripheral T-cell lymphoma"},
    "alcl": {"mesh": "Lymphoma, Large-Cell, Anaplastic", "phrase": "anaplastic large cell lymphoma"},
    "nodal-tfh-aitl": {"mesh": "Immunoblastic Lymphadenopathy", "phrase": "angioimmunoblastic T-cell lymphoma"},
    "mycosis-fungoides": {"mesh": "Mycosis Fungoides", "phrase": "mycosis fungoides"},
    "sezary-syndrome": {"mesh": "Sezary Syndrome", "phrase": "Sezary syndrome"},
    "enktl": {"mesh": "Lymphoma, Extranodal NK-T-Cell", "phrase": "extranodal NK/T-cell lymphoma"},
    "atll": {"mesh": "Leukemia-Lymphoma, Adult T-Cell", "phrase": "adult T-cell leukemia/lymphoma"},
    "hstcl": {"mesh": None, "phrase": "hepatosplenic T-cell lymphoma"},
    "high-grade-bcl-myc-bcl2": {"mesh": None, "phrase": "high-grade B-cell lymphoma"},
    "primary-effusion-lymphoma": {"mesh": "Lymphoma, Primary Effusion", "phrase": "primary effusion lymphoma"},
    "plasmablastic-lymphoma": {"mesh": "Plasmablastic Lymphoma", "phrase": "plasmablastic lymphoma"},
}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())


def count(mesh=None, phrase=None, open_only=True, phase3=False):
    """Return (total, url). Interventional studies only."""
    params = [("countTotal", "true"), ("pageSize", "1"), ("fields", "NCTId")]
    adv = ["AREA[StudyType]INTERVENTIONAL"]
    if mesh:
        adv.append('AREA[ConditionMeshTerm]"%s"' % mesh)
    if phase3:
        adv.append("AREA[Phase]PHASE3")
    params.append(("filter.advanced", " AND ".join(adv)))
    if phrase:
        params.append(("query.cond", '"%s"' % phrase))
    if open_only:
        params.append(("filter.overallStatus", "|".join(OPEN_STATUSES)))
    url = API + "?" + urllib.parse.urlencode(params)
    return get(url).get("totalCount", 0), url


def main():
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "raw")
    os.makedirs(out_dir, exist_ok=True)
    today = date.today().isoformat()
    version = get(VERSION_API)
    result = {
        "generated": today,
        "source": "ClinicalTrials.gov API v2",
        "source_url": "https://clinicaltrials.gov/data-api/api",
        "api_version": version.get("apiVersion"),
        "registry_data_timestamp": version.get("dataTimestamp"),
        "method": {
            "mesh": 'interventional studies tagged with AREA[ConditionMeshTerm]"<term>" (precise, under-counts new subtypes)',
            "phrase": 'interventional studies from the registry condition search query.cond="<phrase>" (over-counts, the search expands synonyms)',
            "open": "status recruiting, not yet recruiting, enrolling by invitation or available",
            "warning": "a trial can match several subtypes, so the counts do not add up to a total",
        },
        "subtypes": {},
    }
    for slug, q in SUBTYPES.items():
        row = {"mesh_term": q["mesh"], "phrase": q["phrase"], "counts": {}, "api_calls": {}}
        jobs = [
            ("mesh_open", dict(mesh=q["mesh"], open_only=True)),
            ("mesh_open_phase3", dict(mesh=q["mesh"], open_only=True, phase3=True)),
            ("mesh_all", dict(mesh=q["mesh"], open_only=False)),
            ("phrase_open", dict(phrase=q["phrase"], open_only=True)),
            ("phrase_all", dict(phrase=q["phrase"], open_only=False)),
        ]
        for key, kw in jobs:
            if kw.get("mesh") is None and key.startswith("mesh"):
                row["counts"][key] = None
                continue
            n, url = count(**kw)
            row["counts"][key] = n
            row["api_calls"][key] = url
            time.sleep(0.35)
        result["subtypes"][slug] = row
        print(
            "%-32s mesh_open=%-5s ph3=%-4s mesh_all=%-5s phrase_open=%-5s phrase_all=%s"
            % (
                slug,
                row["counts"]["mesh_open"],
                row["counts"]["mesh_open_phase3"],
                row["counts"]["mesh_all"],
                row["counts"]["phrase_open"],
                row["counts"]["phrase_all"],
            ),
            file=sys.stderr,
        )
    path = os.path.join(out_dir, "trials-%s.json" % today)
    with open(path, "w") as f:
        json.dump(result, f, indent=1)
    print(os.path.normpath(path))


if __name__ == "__main__":
    main()
