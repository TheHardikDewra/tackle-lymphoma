#!/usr/bin/env python3
"""Analysis 02: where are open lymphoma trials, by subtype and phase, and how much does the
counting method change the answer?

For 24 lymphoma subtypes, pull every open interventional study from ClinicalTrials.gov API v2
(NCT id, phases, start date, lead sponsor class, countries), count them by phase, and compare
two counting methods: the exact MeSH term (precise) and a quoted phrase search (broad).

Run:  python3 -I analyses/02-trial-landscape/analysis.py            (fetches, then analyses)
      python3 -I analyses/02-trial-landscape/analysis.py --offline  (re-analyses saved raw data)

Exploratory. Not medical advice: a trial being open says nothing about whether it suits anyone.
Code MIT; results and figures CC BY 4.0.
"""
import csv
import datetime as dt
import glob
import json
import os
import sys
import time
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.dirname(HERE))
from common import Svg, http_json  # noqa: E402

API = "https://clinicaltrials.gov/api/v2"
RAW, RES, FIG = (os.path.join(HERE, d) for d in ("raw", "results", "figures"))
TODAY = dt.date.today().isoformat()
OPEN = "RECRUITING|NOT_YET_RECRUITING|ENROLLING_BY_INVITATION|AVAILABLE"
FIELDS = "NCTId,Phase,StartDate,LeadSponsorClass,LocationCountry"
PHASES = [("EARLY_PHASE1", "Early 1"), ("PHASE1", "1"), ("PHASE1|PHASE2", "1/2"), ("PHASE2", "2"),
          ("PHASE2|PHASE3", "2/3"), ("PHASE3", "3"), ("PHASE4", "4"), ("NA", "Not given")]
# Display names for the registry keys used by research/scripts/refresh_trials.py
NAMES = {
    "dlbcl-nos": "Diffuse large B-cell", "follicular-lymphoma": "Follicular", "cll-sll": "CLL / SLL",
    "burkitt-lymphoma": "Burkitt", "mantle-cell-lymphoma": "Mantle cell", "classic-hodgkin-lymphoma": "Hodgkin (MeSH: all)",
    "malt-lymphoma": "Marginal zone (MeSH: all)", "ptcl-nos": "Peripheral T-cell", "lpl-waldenstrom": "Waldenstrom / LPL",
    "mycosis-fungoides": "Mycosis fungoides", "enktl": "Extranodal NK/T-cell", "alcl": "Anaplastic large cell",
    "sezary-syndrome": "Sezary syndrome", "plasmablastic-lymphoma": "Plasmablastic", "nodal-tfh-aitl": "Angioimmunoblastic (nTFHL-AI)",
    "primary-effusion-lymphoma": "Primary effusion", "atll": "Adult T-cell leukaemia/lymphoma",
    "nodal-marginal-zone-lymphoma": "Nodal marginal zone", "primary-cns-lymphoma": "Primary CNS",
    "high-grade-bcl-myc-bcl2": "High-grade B-cell", "pmbcl": "Primary mediastinal", "splenic-marginal-zone-lymphoma": "Splenic marginal zone",
    "hstcl": "Hepatosplenic T-cell", "nlphl": "Nodular lymphocyte predominant HL",
}


def queries():
    """Reuse the exact subtype queries the research stage verified (newest trials file)."""
    f = sorted(glob.glob(os.path.join(ROOT, "research", "raw", "trials-*.json")))[-1]
    t = json.load(open(f))
    out = []
    for key, v in t["subtypes"].items():
        method = "mesh" if v.get("mesh_term") else "phrase"
        if method == "mesh":
            adv = 'AREA[StudyType]INTERVENTIONAL AND AREA[ConditionMeshTerm]"%s"' % v["mesh_term"]
            params = {"filter.advanced": adv}
        else:
            params = {"filter.advanced": "AREA[StudyType]INTERVENTIONAL", "query.cond": '"%s"' % v["phrase"]}
        out.append({"key": key, "name": NAMES.get(key, key), "method": method, "mesh_term": v.get("mesh_term"),
                    "phrase": v["phrase"], "params": params, "research_counts": v["counts"]})
    return out, os.path.relpath(f, ROOT)


def pull(q):
    studies, token, calls = [], None, []
    while True:
        params = dict(q["params"])
        params.update({"filter.overallStatus": OPEN, "fields": FIELDS, "pageSize": 1000, "countTotal": "true"})
        if token:
            params["pageToken"] = token
        url = API + "/studies?" + urllib.parse.urlencode(params)
        calls.append(url)
        d = http_json(url)
        for s in d.get("studies", []):
            p = s.get("protocolSection", {})
            locs = (p.get("contactsLocationsModule") or {}).get("locations") or []
            studies.append({
                "nct": p["identificationModule"]["nctId"],
                "phases": (p.get("designModule") or {}).get("phases") or ["NA"],
                "start": ((p.get("statusModule") or {}).get("startDateStruct") or {}).get("date"),
                "sponsor_class": ((p.get("sponsorCollaboratorsModule") or {}).get("leadSponsor") or {}).get("class"),
                "countries": sorted({l.get("country") for l in locs if l.get("country")}),
            })
        token = d.get("nextPageToken")
        if not token:
            return studies, calls, d.get("totalCount")
        time.sleep(0.4)


def phase_key(phases):
    return "|".join(sorted(phases)) if phases else "NA"


def main():
    qs, source_file = queries()
    if "--offline" not in sys.argv:
        version = http_json(API + "/version")
        bundle = {"pulled": TODAY, "api": version, "fields": FIELDS, "status_filter": OPEN, "queries": []}
        for q in qs:
            print("fetching", q["key"])
            studies, calls, total = pull(q)
            bundle["queries"].append({**{k: q[k] for k in ("key", "name", "method", "mesh_term", "phrase")},
                                      "api_calls": calls, "total_reported": total, "studies": studies})
        os.makedirs(RAW, exist_ok=True)
        with open(os.path.join(RAW, "open-studies-%s.json" % TODAY), "w") as f:
            json.dump(bundle, f, indent=0, separators=(",", ":"))
    raw_file = sorted(glob.glob(os.path.join(RAW, "open-studies-*.json")))[-1]
    bundle = json.load(open(raw_file))
    research = {q["key"]: q for q in qs}
    rows, unique, per_country = [], {}, {}
    for q in bundle["queries"]:
        counts = {label: 0 for _, label in PHASES}
        industry = 0
        for s in q["studies"]:
            label = dict(PHASES).get(phase_key(s["phases"]), "Not given")
            counts[label] += 1
            industry += s["sponsor_class"] == "INDUSTRY"
            unique[s["nct"]] = s
        rc = research[q["key"]]["research_counts"]
        rows.append({"key": q["key"], "subtype": q["name"], "method": q["method"], "open_studies": len(q["studies"]),
                     **{"phase_" + k.replace(" ", "_").replace("/", "_").lower(): v for k, v in counts.items()},
                     "industry_led": industry, "industry_share": round(industry / len(q["studies"]), 2) if q["studies"] else "",
                     "mesh_open_21dec": rc.get("mesh_open"), "phrase_open_21dec": rc.get("phrase_open")})
    for s in unique.values():
        for c in s["countries"]:
            per_country[c] = per_country.get(c, 0) + 1
    rows.sort(key=lambda r: -r["open_studies"])
    os.makedirs(RES, exist_ok=True)
    with open(os.path.join(RES, "open_trials_by_subtype_phase.csv"), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    countries = sorted(per_country.items(), key=lambda kv: -kv[1])
    with open(os.path.join(RES, "open_trials_by_country.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["country", "open_lymphoma_studies_with_a_site_there"])
        w.writerows(countries)
    no_country = sum(1 for s in unique.values() if not s["countries"])
    summary = {
        "generated": bundle["pulled"], "raw": os.path.relpath(raw_file, ROOT), "queries_from": source_file,
        "registry": bundle["api"], "subtypes": len(rows),
        "unique_open_studies_across_all_queries": len(unique),
        "sum_of_subtype_counts": sum(r["open_studies"] for r in rows),
        "studies_without_a_listed_country": no_country,
        "top_countries": countries[:15],
        "phase3_open": {r["subtype"]: r["phase_3"] for r in rows},
        "largest_to_smallest": [rows[0]["subtype"], rows[0]["open_studies"], rows[-1]["subtype"], rows[-1]["open_studies"]],
    }
    with open(os.path.join(RES, "summary.json"), "w") as f:
        json.dump(summary, f, indent=1)
    os.makedirs(FIG, exist_ok=True)
    with open(os.path.join(FIG, "fig1-open-trials-by-phase.svg"), "w") as f:
        f.write(fig_phases(rows, bundle))
    with open(os.path.join(FIG, "fig2-mesh-vs-phrase.svg"), "w") as f:
        f.write(fig_methods(rows))
    print(json.dumps(summary, indent=1)[:3000])


PHASE_GROUPS = [("Early 1 and 1", ["phase_early_1", "phase_1"], "s1"), ("1/2 and 2", ["phase_1_2", "phase_2"], "s3"),
                ("2/3, 3 and 4", ["phase_2_3", "phase_3", "phase_4"], "s5"), ("Not given", ["phase_not_given"], "neutral")]


def fig_phases(rows, bundle):
    left, right, top, rowh = 250, 70, 112, 24
    width = 860
    plot_w = width - left - right
    height = top + rowh * len(rows) + 90
    xmax = max(r["open_studies"] for r in rows)
    X = lambda v: plot_w * v / xmax
    s = Svg(width, height, "Open interventional lymphoma trials by subtype and phase",
            "Stacked bars: open studies per subtype on ClinicalTrials.gov, split into early, middle and late phase.")
    s.text(24, 34, "Open trials per lymphoma subtype, by phase", size=18)
    s.text(24, 58, "Interventional studies recruiting or about to, ClinicalTrials.gov, %s." % bundle["pulled"], cls="muted", size=13)
    x = 24
    for label, _, cls in PHASE_GROUPS:
        s.rect(x, 74, 12, 12, cls)
        s.text(x + 18, 84, label, cls="muted", size=12)
        x += 18 + 9 * len(label) + 26
    for i, r in enumerate(rows):
        y = top + i * rowh
        s.text(left - 12, y + 15, r["subtype"], size=12, anchor="end")
        x0 = left
        for label, keys, cls in PHASE_GROUPS:
            v = sum(r[k] for k in keys)
            if v:
                s.rect(x0, y + 4, X(v), rowh - 8, cls, extra='data-tip="%s, phase %s: %d"' % (r["subtype"], label, v))
                x0 += X(v)
        s.text(x0 + 8, y + 16, str(r["open_studies"]), size=12)
        if r["method"] == "phrase":
            s.text(x0 + 8 + 9 * len(str(r["open_studies"])) + 6, y + 16, "phrase", cls="muted", size=11)
    yb = top + rowh * len(rows) + 34
    s.text(24, yb, "Counted by exact MeSH term where one exists; 'phrase' marks subtypes with no MeSH term (registry phrase search). A trial can count for several subtypes.", cls="muted", size=11)
    s.text(24, yb + 18, "Data source: ClinicalTrials.gov API v%s, data of %s, pulled %s. Tackle Lymphoma, analysis 02. CC BY 4.0." % (
        bundle["api"].get("apiVersion"), (bundle["api"].get("dataTimestamp") or "")[:10], bundle["pulled"]), cls="muted", size=11)
    return s.render()


def fig_methods(rows):
    both = [r for r in rows if r["mesh_open_21dec"] is not None and r["phrase_open_21dec"] is not None]
    both.sort(key=lambda r: -max(r["mesh_open_21dec"], r["phrase_open_21dec"]))
    left, right, top, rowh = 250, 70, 104, 26
    width = 860
    plot_w = width - left - right
    height = top + rowh * len(both) + 84
    xmax = max(max(r["mesh_open_21dec"], r["phrase_open_21dec"]) for r in both)
    X = lambda v: left + plot_w * v / xmax
    s = Svg(width, height, "Two ways to count open trials, side by side",
            "For subtypes with a MeSH term, the precise MeSH count (blue) and the broad phrase count (grey).")
    s.text(24, 34, "Same subtype, same day, two counting methods", size=18)
    s.text(24, 58, "Blue: exact MeSH term. Grey: quoted phrase search. Open interventional studies, 21 Dec 2026.", cls="muted", size=13)
    for t in range(0, xmax + 1, 50):
        s.line(X(t), top - 8, X(t), top + rowh * len(both) - 4, "grid")
        s.text(X(t), top + rowh * len(both) + 12, str(t), cls="muted", size=11, anchor="middle")
    for i, r in enumerate(both):
        y = top + i * rowh + rowh / 2 - 4
        m, p = r["mesh_open_21dec"], r["phrase_open_21dec"]
        s.text(left - 12, y + 4, r["subtype"], size=12, anchor="end")
        s.line(X(min(m, p)), y, X(max(m, p)), y, "neutral-stroke", width=2)
        s.circle(X(p), y, 4.5, "neutral", extra='data-tip="%s: phrase search %d"' % (r["subtype"], p))
        s.circle(X(m), y, 4.5, "accent", extra='data-tip="%s: MeSH %d"' % (r["subtype"], m))
        ratio = (max(m, p) / min(m, p)) if min(m, p) else float("inf")
        if ratio >= 1.5:
            s.text(X(max(m, p)) + 10, y + 4, "x%.0f" % ratio if ratio != float("inf") else "", cls="muted", size=11)
    yb = top + rowh * len(both) + 34
    s.text(24, yb, "Counts from research/raw/trials-2026-12-21.json (research/scripts/refresh_trials.py). 'x' = how many times larger one count is.", cls="muted", size=11)
    s.text(24, yb + 18, "Data source: ClinicalTrials.gov API v2, pulled 21 Dec 2026. Tackle Lymphoma, analysis 02. CC BY 4.0.", cls="muted", size=11)
    return s.render()


if __name__ == "__main__":
    main()
