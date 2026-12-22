#!/usr/bin/env python3
"""Analysis 01: how often are the main lymphoma genes mutated, and do public cohorts agree?

Part A. Five public diffuse large B-cell lymphoma (DLBCL) cohorts on cBioPortal. For the most
        mutated genes, compare the share of cases with a mutation in each cohort.
Part B. One cohort that sequenced six B-cell lymphoma types with the same 380-gene panel
        (MD Anderson, mbn_mdacc_2013). Compare genes across subtypes on one assay.

Run:  python3 -I analyses/01-mutation-frequencies/analysis.py            (fetches, then analyses)
      python3 -I analyses/01-mutation-frequencies/analysis.py --offline  (re-analyses saved raw data)

Exploratory. Not medical advice. Code MIT; results and figures CC BY 4.0.
"""
import csv
import datetime as dt
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from common import Svg, chi2_homogeneity, http_json, shade_class, spearman, wilson  # noqa: E402

API = "https://www.cbioportal.org/api"
RAW, RES, FIG = (os.path.join(HERE, d) for d in ("raw", "results", "figures"))
TODAY = dt.date.today().isoformat()

# Part A cohorts. Order = the order they appear in tables. "filter" narrows a mixed study to DLBCL.
COHORTS = [
    {"key": "duke", "study": "dlbcl_duke_2017", "label": "Duke 2017", "paper": "reddy-2017", "assay": "exome, 150 driver genes reported"},
    {"key": "msk", "study": "mbn_msk_2024", "label": "MSK 2024", "paper": "lymphgen-validation-2024", "assay": "400-gene clinical panel"},
    {"key": "mdacc", "study": "mbn_mdacc_2013", "label": "MD Anderson", "paper": None, "assay": "380-gene panel", "filter": "DLBCLNOS"},
    {"key": "dfci", "study": "dlbcl_dfci_2018", "label": "DFCI 2018", "paper": "chapuy-2018", "assay": "exome"},
    {"key": "tcga", "study": "dlbc_tcga_pan_can_atlas_2018", "label": "TCGA", "paper": None, "assay": "exome"},
]
# Part B: subtypes in the MD Anderson cohort with at least 24 cases (OncoTree codes).
SUBTYPES = [
    {"code": "DLBCLNOS", "label": "DLBCL", "slug": "dlbcl-nos"},
    {"code": "FL", "label": "Follicular", "slug": "follicular-lymphoma"},
    {"code": "MCL", "label": "Mantle cell", "slug": "mantle-cell-lymphoma"},
    {"code": "BL", "label": "Burkitt", "slug": "burkitt-lymphoma"},
    {"code": "CLLSLL", "label": "CLL/SLL", "slug": "cll-sll"},
    # The cohort does not record the site (MALT, nodal or splenic), so no single atlas page fits.
    {"code": "MZL", "label": "Marginal zone", "slug": ""},
]
# Genes WHO-HAEM5 names for DLBCL (Alaggio 2022): always shown in Part A when the data allows.
WHO_NAMED = ["EZH2", "GNA13", "MEF2B", "KMT2D", "TNFRSF14", "B2M", "CREBBP", "MYD88", "CD79B", "PIM1"]
TOP_N = 20
# Part B gene list: every gene that WHO-HAEM5 names as mutated in its sections on these six subtypes
# (Alaggio 2022, sections on CLL/SLL, marginal zone, follicular, mantle cell, large B-cell and Burkitt
# lymphoma; open access, PMID 35732829). A cited list keeps long "passenger" genes out of the view.
WHO_NAMED_B = ["TP53", "BTK", "PLCG2", "BCL2", "TNFAIP3", "TET2", "PTPRD", "NOTCH2", "KMT2D", "KLF2", "GPR34", "FAS",
               "CD274", "TNFRSF14", "STAT6", "MYD88", "CD79B", "B2M", "TBL1XR1", "PRDM1", "PIM1", "MEF2B", "GNA13",
               "EZH2", "CREBBP", "TCF3", "ID3", "MYC"]


def fetch(study, oncotree=None, keep=3):
    """One cohort's mutated genes. Genes with fewer than `keep` altered cases are left out of the saved file."""
    body = {"studyIds": [study]}
    if oncotree:
        body["clinicalDataFilters"] = [{"attributeId": "ONCOTREE_CODE", "values": [{"value": oncotree}]}]
    rows = http_json(API + "/mutated-genes/fetch", body)
    meta = http_json(API + "/studies/" + study)
    return {
        "pulled": TODAY,
        "call": {"method": "POST", "url": API + "/mutated-genes/fetch", "body": body},
        "study": {k: meta.get(k) for k in ("studyId", "name", "citation", "pmid", "importDate", "allSampleCount")},
        "note": ("Trimmed to genes with %d or more altered cases, to keep the repo small. Re-run without --offline to pull everything." % keep
                 if keep > 1 else "Every gene with at least one altered case."),
        "genes": sorted(
            [{"gene": r["hugoGeneSymbol"], "altered": r["numberOfAlteredCases"], "profiled": r["numberOfProfiledCases"],
              "panels": r.get("matchingGenePanelIds")} for r in rows if r["numberOfAlteredCases"] >= keep],
            key=lambda x: (-x["altered"], x["gene"])),
        "genes_with_any_mutation": sorted(r["hugoGeneSymbol"] for r in rows),
    }


def load(name):
    with open(os.path.join(RAW, name + ".json")) as f:
        return json.load(f)


def pulled():
    """The day the saved responses were pulled. An --offline run redraws them, so it keeps their date."""
    names = ["dlbcl-" + c["key"] for c in COHORTS] + ["mdacc-" + s["code"].lower() for s in SUBTYPES]
    return max(load(n)["pulled"] for n in names)


def save(name, obj):
    os.makedirs(RAW, exist_ok=True)
    with open(os.path.join(RAW, name + ".json"), "w") as f:
        json.dump(obj, f, indent=1)


def pull_all():
    for c in COHORTS:
        name = "dlbcl-" + c["key"]
        print("fetching", name)
        save(name, fetch(c["study"], c.get("filter")))
    for s in SUBTYPES:
        name = "mdacc-" + s["code"].lower()
        print("fetching", name)
        # One 380-gene panel, so the whole list is small: keep every gene, and no small count reads as zero.
        save(name, fetch("mbn_mdacc_2013", s["code"], keep=1))


def table(raw):
    t = {g["gene"]: (g["altered"], g["profiled"]) for g in raw["genes"]}
    return t, set(raw["genes_with_any_mutation"]), max((g["profiled"] for g in raw["genes"]), default=0)


def part_a():
    data = {c["key"]: table(load("dlbcl-" + c["key"])) for c in COHORTS}
    # A gene is comparable only if every cohort reports it (some files list only selected genes, so a
    # missing gene can mean "not reported" instead of "not mutated").
    shared = set.intersection(*(any_mut for _, any_mut, _ in data.values()))
    def pooled(g):
        k = sum(data[c["key"]][0].get(g, (0, 0))[0] for c in COHORTS)
        n = sum(data[c["key"]][0].get(g, (0, data[c["key"]][2]))[1] for c in COHORTS)
        return k / n if n else 0
    ranked = sorted((g for g in shared if all(g in data[c["key"]][0] for c in COHORTS)), key=lambda g: -pooled(g))
    genes = ranked[:TOP_N]
    for g in WHO_NAMED:
        if g not in genes and g in ranked:
            genes.append(g)
    genes = sorted(genes, key=lambda g: -pooled(g))
    rows = []
    for g in genes:
        counts = []
        for c in COHORTS:
            k, n = data[c["key"]][0][g]
            p, lo, hi = wilson(k, n)
            counts.append((k, n))
            rows.append({"gene": g, "cohort": c["label"], "study_id": c["study"], "altered": k, "profiled": n,
                         "percent": round(100 * p, 1), "ci95_low": round(100 * lo, 1), "ci95_high": round(100 * hi, 1)})
        stat, df, pval = chi2_homogeneity(counts)
        k = sum(a for a, _ in counts)
        n = sum(t for _, t in counts)
        rows.append({"gene": g, "cohort": "Pooled", "study_id": "all five", "altered": k, "profiled": n,
                     "percent": round(100 * k / n, 1), "ci95_low": "", "ci95_high": "",
                     "chi2": round(stat, 2), "df": df, "p_value": "%.2g" % pval,
                     "who_haem5_named": g in WHO_NAMED})
    # rank agreement between every pair of cohorts, over the shared genes
    pairs = []
    for i, a in enumerate(COHORTS):
        for b in COHORTS[i + 1:]:
            xa = [data[a["key"]][0][g][0] / data[a["key"]][0][g][1] for g in genes]
            xb = [data[b["key"]][0][g][0] / data[b["key"]][0][g][1] for g in genes]
            pairs.append({"cohort_a": a["label"], "cohort_b": b["label"], "genes": len(genes), "spearman_rho": round(spearman(xa, xb), 2)})
    return genes, rows, pairs, {c["key"]: data[c["key"]][2] for c in COHORTS}


def part_b():
    data = {s["code"]: table(load("mdacc-" + s["code"].lower())) for s in SUBTYPES}
    on_panel = set.union(*(any_mut for _, any_mut, _ in data.values()))
    # keep the cited genes this cohort reports (at least one mutation in any subtype), then add each
    # subtype's 3 most mutated genes from a second published list: the 150 driver genes Reddy 2017
    # defined for DLBCL (the genes the Duke file reports). Long genes outside both lists stay out.
    drivers = set(load("dlbcl-duke")["genes_with_any_mutation"])
    picks = [g for g in WHO_NAMED_B if g in on_panel]
    for sub in SUBTYPES:
        t, _, n = data[sub["code"]]
        extra = [g for g, _ in sorted(t.items(), key=lambda kv: -kv[1][0] / kv[1][1]) if g in drivers][:3]
        for g in extra:
            if g not in picks:
                picks.append(g)
    # order genes by the subtype where each is most frequent, so the matrix reads in blocks
    def freq(g, code):
        t, _, n = data[code]
        k, m = t.get(g, (0, n))
        return k / m if m else 0
    order = {s["code"]: i for i, s in enumerate(SUBTYPES)}
    picks.sort(key=lambda g: (order[max(SUBTYPES, key=lambda s: freq(g, s["code"]))["code"]], -max(freq(g, s["code"]) for s in SUBTYPES)))
    rows = []
    for g in picks:
        for s in SUBTYPES:
            t, _, n = data[s["code"]]
            # the raw files for this cohort keep every gene, so a gene that is missing has no altered case
            k, m = t.get(g, (0, n))
            p, lo, hi = wilson(k, m)
            rows.append({"gene": g, "subtype": s["label"], "oncotree": s["code"], "atlas_page": s["slug"], "altered": k,
                         "cases": m, "percent": round(100 * p, 1), "ci95_low": round(100 * lo, 1), "ci95_high": round(100 * hi, 1)})
    sizes = {s["code"]: data[s["code"]][2] for s in SUBTYPES}
    return picks, rows, sizes, len(on_panel)


def write_csv(name, rows):
    os.makedirs(RES, exist_ok=True)
    keys = []
    for r in rows:
        for k in r:
            if k not in keys:
                keys.append(k)
    with open(os.path.join(RES, name), "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys)
        w.writeheader()
        w.writerows(rows)


def fig_a(genes, rows, sizes):
    """Range plot: for each gene, the spread across five cohorts (grey) and the pooled share (blue)."""
    by = {}
    for r in rows:
        by.setdefault(r["gene"], {})[r["cohort"]] = r
    left, right, top, rowh = 112, 72, 92, 28
    width = 820
    plot_w = width - left - right
    height = top + rowh * len(genes) + 92
    xmax = 0.45
    for g in genes:
        for c in COHORTS:
            xmax = max(xmax, by[g][c["label"]]["percent"] / 100 + 0.02)
    xmax = min(1.0, round(xmax + 0.05, 1))
    X = lambda v: left + plot_w * v / xmax
    s = Svg(width, height, "How often each gene is mutated in five public DLBCL cohorts",
            "For %d genes, grey dots show each cohort's share of cases with a mutation, and the blue mark shows all five pooled." % len(genes))
    s.text(24, 34, "Five public DLBCL cohorts, same genes: how far apart are they?", size=18)
    s.text(24, 58, "Share of cases with a mutation. Grey dots: one per cohort. Blue: all cohorts pooled.", cls="muted", size=13)
    ticks = [i / 10 for i in range(0, int(xmax * 10) + 1)]
    for t in ticks:
        s.line(X(t), top - 10, X(t), top + rowh * len(genes) - 6, "grid")
        s.text(X(t), top + rowh * len(genes) + 12, "%d%%" % round(t * 100), cls="muted", size=11, anchor="middle")
    for i, g in enumerate(genes):
        y = top + i * rowh + rowh / 2 - 4
        vals = [by[g][c["label"]]["percent"] / 100 for c in COHORTS]
        pooled = by[g]["Pooled"]["percent"] / 100
        s.text(left - 14, y + 4, g, size=13, anchor="end", extra='data-gene="%s"' % g)
        s.line(X(min(vals)), y, X(max(vals)), y, "neutral-stroke", width=2)
        for c, v in zip(COHORTS, vals):
            r = by[g][c["label"]]
            s.circle(X(v), y, 3.6, "neutral", extra='data-tip="%s: %s of %s cases (%s%%)"' % (c["label"], r["altered"], r["profiled"], r["percent"]))
        s.rect(X(pooled) - 1.5, y - 8, 3, 16, "accent", extra='data-tip="Pooled: %s%%"' % by[g]["Pooled"]["percent"])
        s.text(width - right + 10, y + 4, "%s%%" % by[g]["Pooled"]["percent"], cls="accent", size=12)
    yb = top + rowh * len(genes) + 40
    cohort_line = "; ".join("%s n=%d" % (c["label"], sizes[c["key"]]) for c in COHORTS)
    s.text(24, yb, "Cohorts: " + cohort_line + ".", cls="muted fig-source", size=11)
    s.text(24, yb + 18, "Data source: cBioPortal, mutated-genes API, pulled %s. Tackle Lymphoma, analysis 01. CC BY 4.0." % pulled(), cls="muted", size=11)
    return s.render()


def fig_b(genes, rows, sizes):
    """Heatmap: genes by subtype, one 380-gene panel, one hue."""
    by = {(r["gene"], r["oncotree"]): r for r in rows}
    left, top, cw, ch = 116, 118, 104, 26
    width = left + cw * len(SUBTYPES) + 40
    height = top + ch * len(genes) + 96
    s = Svg(width, height, "Genes by lymphoma subtype on one 380-gene panel",
            "Share of cases with a mutation in each gene, for six B-cell lymphoma subtypes sequenced together by MD Anderson.")
    s.text(24, 34, "One panel, six subtypes: which genes mark which lymphoma?", size=18)
    s.text(24, 58, "Share of cases with a mutation. Darker means more often. Same assay for every column.", cls="muted", size=13)
    for j, sub in enumerate(SUBTYPES):
        x = left + j * cw + cw / 2
        s.text(x, top - 30, sub["label"], size=12, anchor="middle")
        s.text(x, top - 13, "n=%d" % sizes[sub["code"]], cls="muted", size=11, anchor="middle")
    for i, g in enumerate(genes):
        y = top + i * ch
        s.text(left - 12, y + ch / 2 + 4, g, size=12, anchor="end")
        for j, sub in enumerate(SUBTYPES):
            r = by[(g, sub["code"])]
            v = r["percent"] / 100
            cls = shade_class(v)
            x = left + j * cw
            tip = "%s in %s: %s of %s cases (%s%%)" % (g, sub["label"], r["altered"], r["cases"], r["percent"])
            s.rect(x + 1, y + 1, cw - 2, ch - 2, cls, extra='data-tip="%s"' % tip)
            label = "0" if not r["altered"] else "<1%" if r["percent"] < 1 else "%d%%" % round(r["percent"])
            s.text(x + cw / 2, y + ch / 2 + 4, label, cls="on-dark" if v >= 0.20 else "on-light", size=11, anchor="middle")
    yb = top + ch * len(genes) + 34
    s.text(24, yb, "Genes: those WHO-HAEM5 names for these subtypes, plus each subtype's top 3 from the Reddy 2017 driver list. 0: no case in this cohort.", cls="muted", size=11)
    s.text(24, yb + 18, "Data source: cBioPortal study mbn_mdacc_2013, pulled %s. Tackle Lymphoma, analysis 01. CC BY 4.0." % pulled(), cls="muted", size=11)
    return s.render()


def main():
    if "--offline" not in sys.argv:
        pull_all()
    genes, rows_a, pairs, sizes_a = part_a()
    write_csv("dlbcl_gene_frequency_by_cohort.csv", rows_a)
    write_csv("dlbcl_rank_agreement.csv", pairs)
    genes_b, rows_b, sizes_b, panel_genes = part_b()
    write_csv("gene_by_subtype_mdacc.csv", rows_b)
    os.makedirs(FIG, exist_ok=True)
    with open(os.path.join(FIG, "fig1-dlbcl-cohorts.svg"), "w") as f:
        f.write(fig_a(genes, rows_a, sizes_a))
    with open(os.path.join(FIG, "fig2-gene-by-subtype.svg"), "w") as f:
        f.write(fig_b(genes_b, rows_b, sizes_b))
    pooled = [r for r in rows_a if r["cohort"] == "Pooled"]
    summary = {
        "generated": pulled(),
        "part_a": {
            "cohorts": [{**c, "cases": sizes_a[c["key"]]} for c in COHORTS],
            "genes": genes,
            "genes_differing_beyond_chance": [r["gene"] for r in pooled if float(r["p_value"]) < 0.05 / len(pooled)],
            "bonferroni_threshold": round(0.05 / len(pooled), 5),
            "rank_agreement": pairs,
            "widest_spread": sorted(
                ({"gene": g, "min": min(r["percent"] for r in rows_a if r["gene"] == g and r["cohort"] != "Pooled"),
                  "max": max(r["percent"] for r in rows_a if r["gene"] == g and r["cohort"] != "Pooled")} for g in genes),
                key=lambda x: -(x["max"] - x["min"]))[:5],
        },
        "part_b": {"subtypes": [{**s, "cases": sizes_b[s["code"]]} for s in SUBTYPES], "genes": genes_b,
                   "who_named_not_reported": [g for g in WHO_NAMED_B if g not in genes_b], "genes_reported_by_cohort": panel_genes},
    }
    with open(os.path.join(RES, "summary.json"), "w") as f:
        json.dump(summary, f, indent=1)
    print(json.dumps(summary, indent=1)[:4000])


if __name__ == "__main__":
    main()
