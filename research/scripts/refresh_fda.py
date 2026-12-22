#!/usr/bin/env python3
"""First US approval date per lymphoma drug, from openFDA (Drugs@FDA).

Run:  python3 -I research/scripts/refresh_fda.py
Out:  research/raw/fda-approvals-<YYYY-MM-DD>.json

What this gives and what it does not:
- It gives the FIRST US approval of the ACTIVE INGREDIENT (the earliest submission with
  an approval date in Drugs@FDA), its application number and its sponsor.
- It does NOT give the lymphoma indication or the date that indication was added. Drugs@FDA
  does not carry indications in a structured field, so a drug first approved for another
  cancer shows its earlier date. Indication dates must be read from the label or the FDA
  announcement, one by one, by a human.

No API key needed (openFDA allows 1,000 requests a day per IP without one).
"""

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date

API = "https://api.fda.gov/drug/drugsfda.json"
UA = "tackle-lymphoma-research/0.1 (open-source research project)"

# Medicines whose US label or EU indication names a lymphoma this atlas covers, grouped by what they do. Keep it in step
# with the labels: scripts/refresh_approvals.py searches every US label for lymphoma wording and prints any
# ingredient that is missing here. Medicines for acute lymphoblastic leukaemia only are not on the list yet.
DRUGS = {
    "anti-CD20 antibody": ["rituximab", "obinutuzumab", "ofatumumab", "ibritumomab tiuxetan"],
    "anti-CD19 antibody or conjugate": ["tafasitamab", "loncastuximab tesirine"],
    "anti-CD52 antibody": ["alemtuzumab"],
    "anti-IL-6 antibody": ["siltuximab"],
    "antibody-drug conjugate": ["brentuximab vedotin", "polatuzumab vedotin"],
    "bispecific antibody": ["glofitamab", "epcoritamab", "mosunetuzumab", "odronextamab"],
    "CAR T-cell therapy": [
        "axicabtagene ciloleucel",
        "tisagenlecleucel",
        "lisocabtagene maraleucel",
        "brexucabtagene autoleucel",
    ],
    "EBV-directed T-cell therapy": ["tabelecleucel"],
    "BTK inhibitor": ["ibrutinib", "acalabrutinib", "zanubrutinib", "pirtobrutinib", "tirabrutinib"],
    "BCL2 inhibitor": ["venetoclax", "sonrotoclax"],
    "PI3K inhibitor": ["idelalisib", "duvelisib", "copanlisib", "umbralisib"],
    "ALK inhibitor": ["crizotinib"],
    "mTOR inhibitor": ["temsirolimus"],
    "EZH2 inhibitor": ["tazemetostat"],
    "EZH1/2 inhibitor": ["valemetostat"],
    "checkpoint inhibitor": ["pembrolizumab", "nivolumab"],
    "anti-CCR4 antibody": ["mogamulizumab"],
    "HDAC inhibitor": ["romidepsin", "belinostat", "vorinostat"],
    "retinoid": ["bexarotene"],
    "immunomodulator": ["lenalidomide"],
    "nuclear export inhibitor": ["selinexor"],
    "IL-2 fusion toxin": ["denileukin diftitox"],
    "proteasome inhibitor": ["bortezomib"],
    "antifolate": ["pralatrexate", "methotrexate"],
    "enzyme": ["asparaginase erwinia chrysanthemi"],
    "chemotherapy": [
        "bendamustine",
        "bleomycin",
        "carmustine",
        "chlorambucil",
        "cladribine",
        "cyclophosphamide",
        "dacarbazine",
        "doxorubicin",
        "fludarabine",
        "lomustine",
        "mechlorethamine",
        "nelarabine",
        "pentostatin",
        "procarbazine",
        "thiotepa",
        "vinblastine",
        "vincristine",
    ],
}

# Cell and gene therapies are licensed by CBER and are NOT in Drugs@FDA, so the script
# cannot date them. They are listed here so the gap is explicit, and their approval dates
# have to be read from the FDA's "Approved Cellular and Gene Therapy Products" page.
NOT_IN_DRUGSFDA = [
    "axicabtagene ciloleucel",
    "tisagenlecleucel",
    "lisocabtagene maraleucel",
    "brexucabtagene autoleucel",
]


def fetch(ingredient):
    """Search the active-ingredient field, which covers more products than generic_name."""
    q = 'products.active_ingredients.name:"%s"' % ingredient
    url = API + "?" + urllib.parse.urlencode({"search": q, "limit": "100"})
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode()), url
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return {"results": []}, url
        raise


def first_approval(payload, originals_only=True):
    """Earliest approved submission. ANDA rows (generic copies) are skipped by default:
    a generic's approval date is not the drug's first approval."""
    best = None
    for res in payload.get("results", []):
        app = res.get("application_number") or ""
        if originals_only and app.startswith("ANDA"):
            continue
        sponsor = res.get("sponsor_name")
        for sub in res.get("submissions", []) or []:
            if sub.get("submission_status") != "AP":
                continue
            d = sub.get("submission_status_date")
            if not d:
                continue
            row = {
                "date": "%s-%s-%s" % (d[0:4], d[4:6], d[6:8]),
                "application_number": app,
                "sponsor": sponsor,
                "submission": "%s%s" % (sub.get("submission_type"), sub.get("submission_number")),
            }
            if best is None or row["date"] < best["date"]:
                best = row
    return best


def main():
    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "raw")
    os.makedirs(out_dir, exist_ok=True)
    today = date.today().isoformat()
    out = {
        "generated": today,
        "source": "openFDA Drugs@FDA API (api.fda.gov/drug/drugsfda.json)",
        "source_url": "https://open.fda.gov/apis/drug/drugsfda/",
        "means": "first_us_approval is the earliest approved original (NDA/BLA) submission for the active ingredient in Drugs@FDA, NOT the date the lymphoma indication was added",
        "not_in_drugsfda": {
            "products": NOT_IN_DRUGSFDA,
            "why": "CAR T-cell products are licensed by CBER and are listed on the FDA's Approved Cellular and Gene Therapy Products page, not in Drugs@FDA",
            "page": "https://www.fda.gov/vaccines-blood-biologics/cellular-gene-therapy-products/approved-cellular-and-gene-therapy-products",
        },
        "drugs": {},
    }
    todo = [(name, cls) for cls, names in DRUGS.items() for name in names]
    # Three calls at a time stays well under the openFDA limit of 240 a minute.
    with ThreadPoolExecutor(3) as pool:
        answers = list(pool.map(lambda t: fetch(t[0]), todo))
    for (name, cls), (payload, url) in zip(todo, answers):
        row = first_approval(payload)
        if row is None:
            row = first_approval(payload, originals_only=False)
        out["drugs"][name] = {
            "class": cls,
            "first_us_approval": row,
            "records_found": len(payload.get("results", [])),
            "api_call": url,
        }
        print("%-36s %-12s %-10s %s" % (name, (row or {}).get("date", "not found"), (row or {}).get("application_number", ""), cls))
    path = os.path.join(out_dir, "fda-approvals-%s.json" % today)
    with open(path, "w") as f:
        json.dump(out, f, indent=1)
    print(os.path.normpath(path))


if __name__ == "__main__":
    main()
