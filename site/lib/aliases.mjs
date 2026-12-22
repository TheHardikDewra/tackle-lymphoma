// Extra words that should find an entry, so a person can search the name they were told in the clinic.
// This is search behaviour, not a medical claim, so it carries no citation. It covers common names, US and
// UK spellings, umbrella terms, the part of the body a lymphoma starts in, and the medicines whose label
// names it. The words are folded (see fold() in util.mjs) before they are matched.
import { fold } from "./util.mjs";

// Per-entry extras: common names, and the organ or site a person might type.
const EXTRA = {
  "dlbcl-nos": "dlbcl",
  "dlbcl-hgbl-myc-bcl2": "double hit double-hit high grade",
  "hgbl-nos": "triple hit double hit high grade",
  "hgbl-myc-bcl6": "double hit high grade",
  "hgbl-11q": "high grade",
  "pmbcl": "mediastinum chest",
  "primary-large-b-cell-lymphoma-immune-privileged-sites": "brain cns central nervous system pcnsl eye vitreoretinal retina testis testicular",
  "primary-cutaneous-dlbcl-leg-type": "skin leg",
  "intravascular-large-b-cell-lymphoma": "blood vessels",
  "follicular-lymphoma": "fl",
  "malt-lymphoma": "stomach gastric lung eye orbit ocular adnexa salivary gland thyroid mucosa",
  "nodal-marginal-zone-lymphoma": "lymph node",
  "splenic-marginal-zone-lymphoma": "spleen",
  "primary-cutaneous-marginal-zone-lymphoma": "skin",
  "primary-cutaneous-follicle-centre-lymphoma": "skin",
  "lymphoplasmacytic-lymphoma": "waldenstrom waldenstroms macroglobulinemia bing neel igm",
  "cll-sll": "blood bone marrow",
  "mantle-cell-lymphoma": "mcl",
  "burkitt-lymphoma": "burkitts",
  "transformation-of-indolent-b-cell-lymphoma": "richter transformed transformation",
  "classic-hodgkin-lymphoma": "reed sternberg",
  "nlphl": "reed sternberg",
  "mycosis-fungoides": "skin",
  "sezary-syndrome": "skin blood",
  "primary-cutaneous-alcl": "skin",
  "lymphomatoid-papulosis": "skin",
  "pc-cd4-small-medium-lpd": "skin",
  "pc-acral-cd8-lpd": "skin",
  "pc-gamma-delta-tcl": "skin",
  "pc-cd8-aggressive-epidermotropic-tcl": "skin",
  "pc-ptcl-nos": "skin",
  "subcutaneous-panniculitis-like-tcl": "skin fat",
  "enktl": "nose nasal natural killer",
  "aggressive-nk-cell-leukaemia": "natural killer blood",
  "nk-lgl-leukaemia": "natural killer blood",
  "hstcl": "liver spleen",
  "atll": "htlv virus blood",
  "eatl": "gut bowel intestine coeliac celiac",
  "meitl": "gut bowel intestine",
  "intestinal-t-cell-lymphoma-nos": "gut bowel intestine",
  "indolent-t-cell-lymphoma-gi-tract": "gut bowel stomach intestine",
  "indolent-nk-cell-lpd-gi-tract": "gut bowel stomach intestine",
  "lymphomas-in-immune-deficiency": "ptld post transplant transplant lymphoproliferative",
  "hyperplasias-in-immune-deficiency": "ptld post transplant lymphoproliferative",
  "polymorphic-lpd-immune-deficiency": "ptld post transplant lymphoproliferative",
  "hairy-cell-leukaemia": "spleen blood",
  "t-prolymphocytic-leukaemia": "blood",
  "t-lgl-leukaemia": "blood",
  "nk-lymphoblastic-leukaemia-deleted": "blood",
  "b-pll-deleted": "blood",
};
// UK spelling -> the US spelling a person might type (both are kept).
const SPELL = [
  [/leukaemia/g, "leukemia"], [/tumour/g, "tumor"], [/oesophag/g, "esophag"], [/paediatric/g, "pediatric"],
  [/haemato/g, "hemato"], [/coeliac/g, "celiac"], [/centre/g, "center"], [/\bgrey\b/g, "gray"], [/anaemia/g, "anemia"],
];

export function aliasWords(e, s, d) {
  const out = [e.who_haem5, e.icc_name, s?.names?.short, ...(s?.names?.also_called ?? []), e.family, "lymphoma"];
  if (e.lineage === "Hodgkin") out.push("hodgkin");
  else out.push("non-hodgkin", "nhl");
  out.push(e.lineage === "T-NK" ? "t-cell t cell" : "b-cell b cell");
  for (const g of (s?.genetics ?? []).flatMap((x) => x.genes ?? [])) out.push(g);
  if (EXTRA[e.slug]) out.push(EXTRA[e.slug]);
  // Medicines whose US or EU label names this entry, so a drug name finds the pages it treats.
  for (const src of [d.us?.by_atlas_page?.[e.slug], d.eu?.by_atlas_page?.[e.slug]]) {
    for (const x of src ?? []) {
      out.push(x.ingredient);
      for (const l of x.labels ?? []) out.push(l.brand);
      for (const m of x.medicines ?? []) out.push(m.medicine);
    }
  }
  // Medicines whose US approval for this entry was withdrawn, so the brand still finds the page that records it.
  for (const w of (d.withdrawn?.withdrawn ?? []).filter((w) => (w.atlas_pages ?? []).includes(e.slug))) out.push(w.brand, w.ingredient);
  let folded = fold(out.filter(Boolean).join(" "));
  for (const [uk, us] of SPELL) if (uk.test(folded)) folded += " " + folded.replace(uk, us);
  return [...new Set(folded.split(" "))].join(" ");
}
