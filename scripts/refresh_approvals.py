#!/usr/bin/env python3
"""Which lymphoma subtypes do current drug labels name? US (openFDA) and EU (EMA).

Run:  python3 -I scripts/refresh_approvals.py
Out:  data/approvals/us-labels-<date>.json and data/approvals/eu-ema-<date>.json

What it does, in plain words:
1. Takes the list of lymphoma medicines from research/raw/fda-approvals-*.json (the newest file).
2. US: asks the openFDA drug label API for every current label of each one, reads the "Indications and Usage"
   section, and records which lymphoma subtypes that section names.
3. US: searches the text of every other label for lymphoma wording, so a new medicine cannot be missed. Anything
   that is not on the list and has no reason to be left out (LEFT_OUT below) is printed for a person to look at.
4. US: checks each medicine against data/approvals/us-withdrawn.json. A label file can stay online after the FDA
   has withdrawn the approval, so a withdrawn approval is never listed as current. It also searches the Federal
   Register for withdrawal notices that are not in that file yet.
5. EU: downloads the EMA's public medicines report (one Excel file) and records every medicine whose indication
   text names a lymphoma subtype, with its marketing authorisation date and status.

Read the caveats written into each output file. A label naming a subtype is a fact about the label,
on the day it was read. It is not advice, and it says nothing about who should get the medicine.

Answers are kept for the day in research/cache/, so a second run on the same day does not ask again.
Standard library only. Code: MIT. Output: CC BY 4.0, with the sources' own terms noted inside.
"""
import datetime as dt
import glob
import hashlib
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODAY = dt.date.today().isoformat()
UA = {"User-Agent": "tackle-lymphoma-data-refresh/1.0 (research; open-source project)"}

# Subtype phrases. Keys are atlas slugs (data/subtypes/<slug>.yaml) or an umbrella key.
# Order matters only for readability. Each pattern is matched case-insensitively per sentence. Short forms that
# mean something else in other labels are left out on purpose: MCL is also mast cell leukaemia, MF myelofibrosis.
PATTERNS = {
    "lbcl-umbrella": r"(?<!diffuse )(?<!mediastinal )large B-cell lymphoma|\bLBCL\b",
    "dlbcl-nos": r"diffuse large B-cell|\bDLBCL\b",
    "pmbcl": r"primary mediastinal (large )?B-cell lymphoma|\bPMBCL\b",
    "hgbl-umbrella": r"high[- ]grade B-cell lymphoma|\bHGBC?L\b",
    "transformation-of-indolent-b-cell-lymphoma": r"arising from (follicular|indolent|marginal zone) lymphoma|transformed (follicular|indolent) lymphoma|Richter",
    "follicular-lymphoma": r"follicular\b[^.;]{0,45}?(lymphoma|\bNHL\b)",
    "mantle-cell-lymphoma": r"mantle[- ]cell lymphoma",
    "marginal-zone-umbrella": r"marginal zone lymphoma|\bMZL\b",
    "cll-sll": r"chronic lympho?(cytic|atic)( \(lymphocytic\))? leuk(a)?emia|small lymphocytic lymphoma|\bB?-?CLL\b|\bSLL\b",
    "lymphoplasmacytic-lymphoma": r"Waldenstr(ö|o|&#246;)m|lymphoplasmacytic",
    "hairy-cell-leukaemia": r"hairy cell leuk(a)?emia",
    "burkitt-lymphoma": r"Burkitt",
    "classic-hodgkin-lymphoma": r"\bHodgkin('?s)? (lymphoma|disease)|\bcHL\b",
    "primary-large-b-cell-lymphoma-immune-privileged-sites": r"primary central nervous system lymphoma|\bPCNSL\b",
    "ptcl-nos": r"peripheral T-cell lymphoma|\bPTCL\b",
    "alcl-umbrella": r"(?<!cutaneous )anaplastic large[- ]cell lymphoma|\bs?ALCL\b",
    "primary-cutaneous-alcl": r"primary cutaneous anaplastic large[- ]cell lymphoma|\bpcALCL\b",
    "ctcl-umbrella": r"cutaneous T-cell lymphoma|\bCTCL\b",
    "mycosis-fungoides": r"mycosis fungoides",
    "sezary-syndrome": r"S(é|e|&#233;)zary",
    "ntfhl-angioimmunoblastic": r"angioimmunoblastic",
    "atll": r"adult T-cell leuk(a)?emia",
    "enktl": r"NK/T-cell",
    "t-lbl-umbrella": r"T-cell lymphoblastic lymphoma|\bT-LBL\b",
    "lbl-umbrella": r"(?<!T-cell )lymphoblastic lymphoma|(?<!T-)\bLBL\b",
    "castleman-umbrella": r"multicentric Castleman",
    "ptld-umbrella": r"post-?\s?transplant lymphoproliferative|\bPTLD\b",
    "nhl-general": r"nonHodgkin|\bNHL\b|malignant lymphomas?|lymphosarcoma",
}
# Umbrella terms map onto the atlas pages they cover. The page shows the umbrella wording honestly. A general
# term ("non-Hodgkin lymphoma", with no type named) counts as naming a lymphoma, but belongs to no single page.
UMBRELLAS = {
    "lbcl-umbrella": ["dlbcl-nos"],
    "hgbl-umbrella": ["dlbcl-hgbl-myc-bcl2", "hgbl-nos"],
    "marginal-zone-umbrella": ["malt-lymphoma", "nodal-marginal-zone-lymphoma", "splenic-marginal-zone-lymphoma"],
    "alcl-umbrella": ["alcl-alk-positive", "alcl-alk-negative"],
    "ctcl-umbrella": ["mycosis-fungoides", "sezary-syndrome"],
    "t-lbl-umbrella": ["t-all-nos"],
    "lbl-umbrella": ["b-all-nos", "t-all-nos"],
    "castleman-umbrella": ["idiopathic-multicentric-castleman-disease"],
    "ptld-umbrella": ["lymphomas-in-immune-deficiency", "polymorphic-lpd-immune-deficiency"],
    "nhl-general": [],
}
# A label can narrow a broad word, so these pages are taken off again. Crizotinib: ALK-positive ALCL only.
# Mechlorethamine gel and methotrexate: mycosis fungoides only. Denileukin diftitox: stages I to III of cutaneous
# T-cell lymphoma, which leaves out Sezary syndrome (stage IV). Nelarabine: the T-cell form only.
NARROW = {
    "crizotinib": {"alcl-alk-negative"},
    "mechlorethamine": {"sezary-syndrome"},
    "methotrexate": {"sezary-syndrome"},
    "denileukin diftitox": {"sezary-syndrome"},
    "nelarabine": {"b-all-nos"},
}
# Labels that mention a lymphoma but do not treat it as one, with the reason each is left out.
LEFT_OUT = {
    "steroid, a broad label that covers many diseases": ["prednisone", "prednisolone", "methylprednisolone", "dexamethasone", "hydrocortisone", "betamethasone", "triamcinolone", "cortisone", "kenalog", "solu-cortef", "solu-medrol", "depo-medrol"],
    "supportive care, not a lymphoma treatment": ["allopurinol", "rasburicase", "plerixafor", "motixafortide", "sargramostim", "filgrastim", "palifermin", "immune globulin", "immunoglobulin", "pemivibart", "cation"],
    "names anaplastic lymphoma kinase, a protein in lung cancer": ["alectinib", "brigatinib", "ceritinib", "ensartinib", "lorlatinib", "durvalumab", "tremelimumab", "ramucirumab", "pemetrexed", "cemiplimab", "atezolizumab"],
    "names a lymphoma only to say it does not work or is not covered there": ["thioguanine", "nivolumab and hyaluronidase", "isoniazid"],
    "a scan tracer, not a medicine": ["gallium"],
}
# Phrases searched across every US label, to catch a medicine that is not on the list yet.
SEARCH_PHRASES = ["lymphoma", "lymphomas", "hodgkin", "hodgkin's", '"chronic lymphocytic leukemia"', '"small lymphocytic lymphoma"',
                  '"mycosis fungoides"', '"cutaneous T-cell"', "macroglobulinemia", '"hairy cell leukemia"', '"castleman\'s"', "lymphosarcoma"]
NEGATIVE = re.compile(r"not indicated|limitation(s)? of use|is not recommended", re.I)
# Text that names a lymphoma only as the starting point of a transformation. Removed before the
# follicular and marginal zone patterns run, so "DLBCL arising from follicular lymphoma" does not
# count as a follicular lymphoma indication (it still counts for the transformation page).
ARISING = re.compile(r"(arising from|transformed from|transformation of|transformed) (an? )?(follicular|indolent|marginal zone) lymphoma", re.I)
ARISING_SENSITIVE = {"follicular-lymphoma", "marginal-zone-umbrella"}
HYPHENS = re.compile("[\u00ad\u2010\u2011\u2012\u2013\u2014\u2015\u2212]")
QUOTES = re.compile("[\u2018\u2019\u02bc]")
ALK = re.compile(r"anaplastic lymphoma kinase", re.I)
NON_HODGKIN = re.compile(r"\bnon(\s|-|\?|&nbsp;)*Hodgkin", re.I)  # the EMA file prints some hyphens as "?"


CACHE = os.path.join(ROOT, "research", "cache")


def fetch(url, tries=4, timeout=60):
    """GET a URL once a day. The answer is kept in research/cache/ (not part of the repository)."""
    path = os.path.join(CACHE, TODAY, hashlib.sha1(url.encode()).hexdigest())
    if os.path.exists(path):
        with open(path, "rb") as f:
            return f.read()
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                raw = r.read()
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raw = b'{"results": [], "meta": {}, "error": "not found"}'
                break
            if i == tries - 1:
                raise
        except Exception:
            if i == tries - 1:
                raise
        time.sleep(1.5 * (i + 1))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(raw)
    return raw


def get_json(url):
    return json.loads(fetch(url).decode("utf-8"))


def sentences(text):
    text = QUOTES.sub("'", HYPHENS.sub("-", text or ""))
    text = NON_HODGKIN.sub("nonHodgkin", ALK.sub(" ", re.sub(r"\s+", " ", text)))
    # split on sentence ends and on the "( 1.2 )" section markers labels use
    parts = re.split(r"(?<=[.;])\s+|\(\s*\d+(\.\d+)*\s*\)", text)
    return [p.strip() for p in parts if p and p.strip()]


def subtypes_in(text):
    found = set()
    for s in sentences(text):
        if NEGATIVE.search(s):
            continue
        for key, pat in PATTERNS.items():
            target = ARISING.sub(" ", s) if key in ARISING_SENSITIVE else s
            if re.search(pat, target, re.I):
                found.add(key)
    return sorted(found)


def expand(keys, ingredient=""):
    out = set()
    for k in keys:
        out.update(UMBRELLAS.get(k, [k]))
    return sorted(out - NARROW.get(ingredient, set()))


def newest(pattern):
    files = sorted(glob.glob(os.path.join(ROOT, pattern)))
    if not files:
        sys.exit("missing input: " + pattern)
    return files[-1]


def one_ingredient(name):
    """Every current label for one ingredient, and the API call that found them."""
    url = "https://api.fda.gov/drug/label.json?" + urllib.parse.urlencode({"search": 'openfda.generic_name:"%s"' % name, "limit": 100})
    d = get_json(url)
    results = d.get("results", [])
    if not results:
        # Some labels (CBER cell therapies) carry no openfda block. Fall back to the product
        # data elements, and keep only labels whose own product line names this ingredient.
        url = "https://api.fda.gov/drug/label.json?" + urllib.parse.urlencode({"search": 'spl_product_data_elements:"%s"' % name.split()[0], "limit": 10})
        d = get_json(url)
        results = [r for r in d.get("results", []) if name.split()[0].lower() in " ".join(r.get("spl_product_data_elements") or []).lower()]
        for r in results:
            pde = (r.get("spl_product_data_elements") or [""])[0].split()
            r.setdefault("openfda", {})
            if not r["openfda"].get("brand_name") and pde:
                r["openfda"]["brand_name"] = [pde[0]]
    return name, url, (d.get("meta") or {}).get("last_updated"), results


def base_name(term):
    """RITUXIMAB-ABBS -> rituximab, CYCLOPHOSPHAMIDE FOR INJECTION -> cyclophosphamide"""
    t = re.sub(r"-[a-z]{4}\b", "", term.lower())
    return re.sub(r"\b(hydrochloride|hcl|sodium|sulfate|phosphate|citrate|for injection|injection, solution|injection)\b", "", t).strip(" ,")


def mentioned_elsewhere(drugs):
    """Every other US label whose indication text uses lymphoma wording: why it is left out, or a flag to look."""
    def count(phrase):
        url = "https://api.fda.gov/drug/label.json?" + urllib.parse.urlencode({"search": "indications_and_usage:" + phrase, "count": "openfda.generic_name.exact", "limit": 500})
        return [r["term"] for r in get_json(url).get("results", [])]
    with ThreadPoolExecutor(3) as pool:
        terms = sorted({base_name(t) for found in pool.map(count, SEARCH_PHRASES) for t in found})
    firsts = [d.split()[0] for d in drugs]
    left_out, unknown = {}, []
    for t in terms:
        why = next((why for why, names in LEFT_OUT.items() if any(n in t for n in names)), None)
        if why:
            left_out.setdefault(why, []).append(t)
        elif not any(f in t for f in firsts):
            unknown.append(t)
    return {k: sorted(set(v)) for k, v in left_out.items()}, unknown


def new_withdrawal_notices(names, known):
    """FDA notices in the Federal Register titled "Withdrawal of Approval" that name a medicine on the list, or a lymphoma.

    One call returns every such notice since 1995. The titles are matched here, on ingredient names and on brand names,
    because some notices give the brand alone (Copiktra, 2022)."""
    url = "https://www.federalregister.gov/api/v1/documents.json?" + urllib.parse.urlencode([
        ("conditions[term]", '"withdrawal of approval"'), ("conditions[agencies][]", "food-and-drug-administration"),
        ("conditions[type][]", "NOTICE"), ("per_page", "1000"), ("order", "newest"),
        ("fields[]", "title"), ("fields[]", "document_number"), ("fields[]", "publication_date"), ("fields[]", "html_url")])
    d = get_json(url)
    if (d.get("total_pages") or 1) > 1:
        print("LOOK: more than 1,000 withdrawal notices, so the oldest were not read")
    stems = {n.split()[0].lower() for n in names if len(n.split()[0]) > 3}
    look = re.compile(r"\b(%s)\b|lymphoma" % "|".join(sorted(map(re.escape, stems))), re.I)
    found = [r for r in d.get("results") or [] if "withdrawal of approval" in r["title"].lower() and look.search(r["title"])]
    return [r for r in sorted(found, key=lambda r: r["document_number"]) if r["document_number"] not in known and "liposome" not in r["title"].lower()]


def pick_labels(labels, keep=3):
    """Old medicines have dozens of generic labels. Keep the original makers' first, one per brand name."""
    ranked = sorted(labels, key=lambda x: ((x["application"] or "ZZZ").startswith("ANDA"), x["brand"].lower() == x["ingredient"], x["brand"].lower()))
    out, seen = [], set()
    for x in ranked:
        if x["brand"].lower() in seen:
            continue
        seen.add(x["brand"].lower())
        out.append({k: x[k] for k in ("brand", "set_id", "effective", "terms")})
        if len(out) == keep:
            break
    return out


def us_labels(drugs):
    withdrawn = json.load(open(os.path.join(ROOT, "data", "approvals", "us-withdrawn.json")))["withdrawn"]
    ended = {w["ingredient"]: w for w in withdrawn if w["scope"] == "whole approval"}
    narrowed = {}
    for w in withdrawn:
        if w["scope"] != "whole approval":
            narrowed.setdefault(w["ingredient"], set()).update(set(w["atlas_pages"]) - set(w.get("still_covers", [])))
    rows, meta_updated, stale = [], None, []
    with ThreadPoolExecutor(3) as pool:
        answers = list(pool.map(one_ingredient, drugs))
    for name, url, updated, results in answers:
        meta_updated = updated or meta_updated
        for r in results:
            o = r.get("openfda", {})
            generic = (o.get("generic_name") or [name])[0].lower()
            # A combination product under the same ingredient is its own medicine unless it is on the list.
            if any(n in generic for n in LEFT_OUT["names a lymphoma only to say it does not work or is not covered there"]):
                continue
            keys = subtypes_in(" ".join(r.get("indications_and_usage") or []))
            row = {
                "ingredient": name,
                "class": drugs[name].get("class"),
                "brand": (o.get("brand_name") or ["?"])[0],
                "generic_name": generic,
                "manufacturer": (o.get("manufacturer_name") or [None])[0],
                "application": (o.get("application_number") or [None])[0],
                "set_id": r.get("set_id"),
                "label_effective": r.get("effective_time"),
                "dailymed_url": "https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=%s" % r.get("set_id"),
                "subtype_terms_found": keys,
                "atlas_pages": expand(keys, name),
                "api_call": url,
            }
            if name in ended:
                row["approval_withdrawn"] = ended[name]["date"]
            back = sorted(set(row["atlas_pages"]) & narrowed.get(name, set())) if name not in ended else []
            if back:
                stale.append("%s label %s still names %s, a use the FDA has withdrawn" % (row["brand"], row["set_id"], ", ".join(back)))
            rows.append(row)
    by_page = {}
    for row in rows:
        if row.get("approval_withdrawn"):
            continue
        for page in row["atlas_pages"]:
            e = by_page.setdefault(page, {}).setdefault(row["ingredient"], {"ingredient": row["ingredient"], "class": row["class"], "labels": []})
            e["labels"].append({"ingredient": row["ingredient"], "brand": row["brand"], "application": row["application"], "set_id": row["set_id"], "effective": row["label_effective"], "terms": row["subtype_terms_found"]})
    for page in by_page.values():
        for e in page.values():
            e["label_count"] = len(e["labels"])
            e["labels"] = pick_labels(e["labels"])
    by_page = {k: sorted(v.values(), key=lambda x: x["ingredient"]) for k, v in sorted(by_page.items())}
    left_out, unknown = mentioned_elsewhere(drugs)
    names = set(drugs) | {w[k] for w in withdrawn for k in ("ingredient", "brand")} | {row["brand"] for row in rows}
    notices = new_withdrawal_notices(names, {w["document_number"] for w in withdrawn})
    for t in unknown:
        print("LOOK: the label text of %r uses lymphoma wording, and it is not on the list" % t)
    for r in notices:
        print("LOOK: withdrawal notice not in us-withdrawn.json:", r["publication_date"], r["document_number"], r["title"][:140])
    for line in stale:
        print("LOOK:", line)
    return {
        "generated": TODAY,
        "source": "openFDA drug label API (api.fda.gov/drug/label.json), Structured Product Labeling via DailyMed",
        "source_url": "https://open.fda.gov/apis/drug/label/",
        "openfda_last_updated": meta_updated,
        "method": "For each medicine, every current label whose openfda.generic_name matches. The Indications and Usage text is split into sentences; sentences with 'not indicated' or 'Limitations of Use' are dropped; the rest are matched against fixed subtype phrases (see PATTERNS in the script). Then every other US label is searched for lymphoma wording, so nothing is missed. Approvals the FDA has withdrawn are taken out, using its notices in the Federal Register.",
        "caveats": [
            "A label naming a subtype is a fact about the label on the day it was read. It says nothing about line of therapy, eligibility or whether the medicine is right for anyone. Read the label itself.",
            "Umbrella wording is kept honest: a label that says 'marginal zone lymphoma' is listed on all three marginal zone pages, and 'large B-cell lymphoma' on the DLBCL page, with the exact terms recorded.",
            "A label file can stay online after an approval ends. Withdrawn approvals are listed apart, with the date and the FDA notice.",
            "Phrase matching can miss unusual wording. Every page links the label so a person can check it.",
            "Left out: steroids, supportive medicines and scan tracers whose labels mention lymphoma, and medicines for acute lymphoblastic leukaemia only.",
        ],
        "terms": "openFDA data is public domain (US Government work). See https://open.fda.gov/terms/",
        "left_out": left_out,
        "to_check": unknown,
        "withdrawal_notices_to_check": [{k: r[k] for k in ("publication_date", "document_number", "title", "html_url")} for r in notices],
        "labels": rows,
        "by_atlas_page": by_page,
    }


def read_xlsx(raw):
    z = zipfile.ZipFile(io.BytesIO(raw))
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        root = ET.fromstring(z.read("xl/sharedStrings.xml"))
        for si in root.findall("m:si", ns):
            shared.append("".join(t.text or "" for t in si.iter("{%s}t" % ns["m"])))
    sheet = sorted(n for n in z.namelist() if n.startswith("xl/worksheets/sheet"))[0]
    root = ET.fromstring(z.read(sheet))
    rows = []
    for row in root.iter("{%s}row" % ns["m"]):
        cells = {}
        for c in row.findall("m:c", ns):
            ref = c.get("r")
            col = re.match(r"[A-Z]+", ref).group(0)
            v = c.find("m:v", ns)
            isv = c.find("m:is", ns)
            if c.get("t") == "s" and v is not None:
                val = shared[int(v.text)]
            elif isv is not None:
                val = "".join(t.text or "" for t in isv.iter("{%s}t" % ns["m"]))
            else:
                val = v.text if v is not None else ""
            cells[col] = val
        rows.append(cells)
    return rows


def col_index(col):
    n = 0
    for ch in col:
        n = n * 26 + (ord(ch) - 64)
    return n


def excel_date(v):
    try:
        f = float(v)
        return (dt.date(1899, 12, 30) + dt.timedelta(days=int(f))).isoformat()
    except Exception:
        m = re.match(r"(\d{2})/(\d{2})/(\d{4})", v or "")
        if m:
            return "%s-%s-%s" % (m.group(3), m.group(2), m.group(1))
        return v or None


# The EU sometimes uses another name for the same ingredient.
EU_NAMES = {"chlormethine": "mechlorethamine", "crisantaspase": "asparaginase erwinia chrysanthemi"}


def same_substance(name, inn):
    """Every word of the ingredient has to stand in the EU name. The first word alone is not enough: Spectrila and
    Graspa hold asparaginase from E. coli, and the medicine on the list is the one from Erwinia."""
    return all(re.search(r"\b" + re.escape(w), inn) for w in name.split())


def eu_ema(drugs):
    url = "https://www.ema.europa.eu/en/documents/report/medicines-output-medicines-report_en.xlsx"
    raw = fetch(url, timeout=120)
    rows = read_xlsx(raw)
    # find the header row (the one that names the INN column)
    header_i = next(i for i, r in enumerate(rows) if any("non-proprietary" in (v or "").lower() for v in r.values()))
    header = rows[header_i]
    cols = {v.strip(): k for k, v in header.items() if v}

    def pick(*names):
        for n in names:
            for h, k in cols.items():
                if h.lower().startswith(n.lower()):
                    return k
        return None

    c_cat = pick("Category")
    c_name = pick("Name of medicine", "Medicine name")
    c_inn = pick("International non-proprietary name")
    c_sub = pick("Active substance")
    c_status = pick("Medicine status", "Authorisation status")
    c_date = pick("Marketing authorisation date")
    c_ind = pick("Therapeutic indication", "Condition / indication")
    c_url = pick("Medicine URL", "URL")
    c_bio = pick("Biosimilar")
    c_gen = pick("Generic")
    out = []
    for r in rows[header_i + 1:]:
        if c_cat and (r.get(c_cat) or "").strip().lower() not in ("human", ""):
            continue
        inn = ((r.get(c_inn) or "") + " " + (r.get(c_sub) or "")).lower()
        for eu, us in EU_NAMES.items():
            if eu in inn:
                inn = us + " " + inn
        name = next((d for d in drugs if same_substance(d, inn)), None)
        keys = subtypes_in(r.get(c_ind) or "")
        if not name:
            # Not on the list: keep it only if its indication names a subtype and it treats the disease.
            if not expand(keys) or any(n in inn for names in LEFT_OUT.values() for n in names):
                continue
            name = re.split(r"[,;/]", (r.get(c_inn) or r.get(c_sub) or "").strip().lower())[0].strip()
        out.append({
            "ingredient": name,
            "class": (drugs.get(name) or {}).get("class"),
            "medicine": (r.get(c_name) or "").strip(),
            "inn": (r.get(c_inn) or "").strip(),
            "status": (r.get(c_status) or "").strip(),
            "marketing_authorisation_date": excel_date(r.get(c_date)),
            "biosimilar": (r.get(c_bio) or "").strip(),
            "generic": (r.get(c_gen) or "").strip(),
            "subtype_terms_found": keys,
            "atlas_pages": expand(keys, name),
            "url": (r.get(c_url) or "").strip(),
        })
    first = {}
    for row in out:
        if not row["marketing_authorisation_date"] or not re.match(r"\d{4}-", row["marketing_authorisation_date"]):
            continue
        f = first.get(row["ingredient"])
        if f is None or row["marketing_authorisation_date"] < f["date"]:
            first[row["ingredient"]] = {"date": row["marketing_authorisation_date"], "medicine": row["medicine"], "url": row["url"], "status": row["status"]}
    by_page = {}
    for row in out:
        if row["status"].lower() not in ("authorised", "authorized"):
            continue
        for page in row["atlas_pages"]:
            e = by_page.setdefault(page, {}).setdefault(row["ingredient"], {"ingredient": row["ingredient"], "class": row["class"], "medicines": []})
            e["medicines"].append({"medicine": row["medicine"], "authorised": row["marketing_authorisation_date"], "url": row["url"], "terms": row["subtype_terms_found"]})
    by_page = {k: sorted(v.values(), key=lambda x: x["ingredient"]) for k, v in sorted(by_page.items())}
    return {
        "generated": TODAY,
        "source": "European Medicines Agency, medicines report (Excel), all centrally authorised human medicines",
        "source_url": url,
        "columns_used": {"category": c_cat, "name": c_name, "inn": c_inn, "status": c_status, "date": c_date, "indication": c_ind, "url": c_url},
        "method": "Every human medicine in the report whose indication text names a lymphoma subtype, matched with the same phrases as the US file, plus every row for a medicine on the US list. Only medicines with status 'Authorised' are listed per page; first_eu_authorisation uses every row, including withdrawn ones.",
        "caveats": [
            "The marketing authorisation date is the first EU authorisation of that medicine for any indication, not the date a lymphoma indication was added.",
            "Biosimilars and generics are separate medicines with their own dates.",
            "Phrase matching can miss unusual wording. Every entry links the EMA page so a person can check it.",
        ],
        "terms": "EMA content may be reused with acknowledgement of the source: https://www.ema.europa.eu/en/about-us/legal-notice",
        "first_eu_authorisation": dict(sorted(first.items())),
        "medicines": out,
        "by_atlas_page": by_page,
    }


def main():
    fda_file = newest("research/raw/fda-approvals-*.json")
    drugs = json.load(open(fda_file))["drugs"]
    outdir = os.path.join(ROOT, "data", "approvals")
    os.makedirs(outdir, exist_ok=True)

    def write(name, data):
        data["input"] = os.path.relpath(fda_file, ROOT)
        with open(os.path.join(outdir, "%s-%s.json" % (name, TODAY)), "w") as f:
            json.dump(data, f, indent=1, ensure_ascii=False)

    with ThreadPoolExecutor(2) as pool:
        us, eu = pool.submit(us_labels, drugs), pool.submit(eu_ema, drugs)
        us = us.result()
        write("us-labels", us)
        print("US labels:", len(us["labels"]), "labels,", len(us["by_atlas_page"]), "atlas pages named")
        try:
            eu = eu.result()
            write("eu-ema", eu)
            print("EMA:", len(eu["medicines"]), "medicine rows,", len(eu["first_eu_authorisation"]), "medicines with an EU date,", len(eu["by_atlas_page"]), "atlas pages named")
        except Exception as e:
            print("EMA step failed, US file still written:", repr(e))


if __name__ == "__main__":
    main()
