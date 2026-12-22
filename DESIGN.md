# Design notes for Tackle Lymphoma

What the site has to look like, and why. Sections 1 to 4 were written on 21 December 2026, before any page
was built. Section 5 records what was built on 22 December 2026 and how it is checked.

The job is unusual: one site has to serve a patient's sister reading at 2 a.m., a student looking
for a first contribution, and a bioinformatician checking whether our mutation frequencies are
right. A site that is beautiful but unciteable fails. A site that is rigorous but cold will not get
contributors. Both have to be true at once.

---

## 1. The rules this project works under

These are the house rules. To change one, open a separate pull request for the rule itself.

**Colour**

- Medical means **blue and light blue. Never green.** Green reads as wellness and supplements, not
  haematology, in the US market.
- **One accent per page.** No rainbow of category colours.
- **No purple**, which is the default AI-made palette.
- Flat, solid colours only: **no gradients, no glow, no radiance**, no `linear-gradient`,
  `radial-gradient`, or any `box-shadow` / `text-shadow` used as a glow.
- Everything passes **WCAG AA**: 4.5:1 for body text, 3:1 for large text and for the edge of a form
  field.

**Type**

- Open-licence fonts only, because this repo is public. **Geist** (OFL) is the default sans.
  No licensed font files are committed here.
- **Light weights.** Body 300-400, headings 400, 500 as the ceiling for a wordmark or a tiny label.
  Never Bold, Heavy or Black. Set `font-synthesis-weight: none` so nothing renders heavier than it
  should.
- **No monospace anywhere** except real code blocks. No mono eyebrows, no mono chips, no mono
  labels. A mono "EVIDENCE" label is the single clearest tell of an AI-made page.
- **No italics** as a styling device.

**Icons and marks**

- **Phosphor only**, inlined as SVG, fill weight for the active state.
- **Never a sparkle icon or emoji.** None anywhere in the UI, not in nav, badges or the favicon.
- Real brand SVGs (from svgl.app) for other organisations, never monograms or hand-drawn glyphs.

**Shape and surface**

- **Radius discipline:** sharp, 0 to 4px, one consistent value. No soft 24px pill on everything.
- **No circle icon chips.** No icon-in-a-rounded-square above a heading.
- **No 1px outlined cards** where the outline is lighter than the content. Use a soft fill and
  spacing instead.
- **No bento grid by default.** No row of six identical feature cards.

**Motion and state**

- Sections build in reading order when the section's top hits mid-screen, not all at once, and not
  on each element's own timer. Label, then heading, then text, then cards, roughly 150 ms apart,
  the whole section inside about 1.4 s.
- **Every hover gets lighter, never darker**, in both themes. On light backgrounds a hovered or
  active thing must read as raised, never pressed.
- Light and dark, both complete. Respect `prefers-reduced-motion`.

**Content tells to avoid**

Three-word headlines, "Get Started" buttons, fake testimonials, buzzwords, stock team photos, FAQs
that restate features, dead links. Headlines carry a real number. Links resolve. Emails and phone
numbers are clickable.

**Sizes checked every time:** 402 px (iPhone), 1376 px (iPad Pro 13 landscape), 1440 px, and above
1440 for max-width breakage. Light and dark at each.

---

## 2. Five references, and what each one gives us

Each was opened and looked at on 21 December 2026. No screenshots are kept in this repo: these are
other people's sites, and the notes are what matters.

### 2.1 Our World in Data, cancer topic and a grapher page

<https://ourworldindata.org/cancer> and <https://ourworldindata.org/grapher/cancer-death-rates-by-age>

The closest thing in the world to what this project wants to be: numbers, in public, with sources
on the face of the chart.

What to take:

- **Every chart carries its own source block**, in small text under the plot, in this shape:
  `Data source: IHME, Global Burden of Disease (2025) - Learn more about this data`, then a `Note:`
  line for exclusions, then `OurWorldinData.org/cancer | CC BY`. Our charts copy this structure
  exactly: source, note, our URL, our licence. Nothing ships without it.
- **Section headings are full-sentence findings**, not nouns. "Cancer is one of the leading causes
  of death" beats "Mortality". Our subtype pages should say what is true, not name a topic.
- **Values are printed at the end of the bars** (935, 269.2, 29.9) so no one has to read an axis.
- **View switchers are small plain tabs**: Table / Line / Bar. A data table is always one click
  away. For a project that wants contributors, the table view is not optional: it is how someone
  spots that a number is wrong.
- **Four small square buttons** under each chart: download, image, share, fullscreen. Download of
  the underlying data is a first-class action, not a footnote.
- **Key numbers live in running prose and link to the chart that proves them.** The text is the
  path into the data.
- One flat hue for the bars. No gradient anywhere. This is what serious data looks like.

What to leave: their serif-heavy editorial voice and their dense endnote apparatus. We need a
lighter front door.

### 2.2 CIViC

<https://civicdb.org/welcome>

The model for a contributor-run scientific database, and the direct proof that this model works.

What to take:

- **A statistics panel is the hero.** Total Evidence 11,862, Total Variants 4,248, Total Sources
  4,547, Total Revisions 45,339, Total Contributors 434, with Total / Weekly / Monthly / Yearly
  tabs. The site leads with how much work the community has done, not with a slogan.
- **A live activity feed with real names**: "MortezaSeifi suggested SID:5990, 19 hours ago",
  "50 of 82,310 loaded". Seeing other people working is what makes a stranger believe they can
  join. Our contributors wall and recent-changes feed come straight from this.
- **Navigation is grouped by job**, not by marketing: KNOWLEDGEBASE / CURATION / COMMUNITY /
  RESOURCES. Ours will be ATLAS / QUESTIONS / ANALYSES / CONTRIBUTE.
- **Every record has a citable id** (EID11508, SID:5990, AID13). Our subtype files, questions and
  analyses all get stable ids for the same reason.
- They publish **Data Releases** and **Data Licensing** as top-level pages. So will we.

What to leave: the interface is a dense Angular admin app. It serves curators and ignores the
patient's sister entirely. Our front door has to work for someone who has never heard of a variant.

### 2.3 Dana-Farber Cancer Institute

<https://www.dana-farber.org/>

The US cancer-centre convention, which is what an American reader expects a serious cancer site to
look like. Worth knowing precisely so we can meet the expectation and then do better.

What to take:

- **Blue, and more blue.** A navy utility bar, a white logo band, then a solid medium-blue nav band.
  A small warm accent appears only in the logo. This confirms the blue rule from the inside: no
  green anywhere on a leading US cancer site.
- **The page is a set of tasks.** Under the hero sits a row of six white cards: Appointments and
  Second Opinions, Dana-Farber Locations, International Patients, Find Your Cancer Type, Search
  Clinical Trials, Plan Your Visit. Every one is a verb or a destination.
- **Quick actions live in the header** with a small line icon and a two-line label.
- Flat white cards on a blue band. No glow, small radius, line icons. The convention is already
  close to the rules this project works under.

What to leave: the donation hero, the stock-smiling photography, and the fact that the information
architecture serves the institution. We have no institution to promote.

### 2.4 Godly

<https://godly.website/>

A gallery, read for current craft conventions rather than for subject matter.

What to take:

- **One row of pill filters** as the whole taxonomy control: All / Web / Interface / Branding /
  Motion / Illustration / Posters / Print, with a Recent sort on the right. No mega-menu. Our
  atlas filter row is the same idea: All / B-cell / T and NK-cell / Hodgkin, plus a sort.
- **Cards have no chrome.** The content is the card: no border, no shadow, no title bar. The only
  furniture is a tiny avatar bottom-left and a small arrow button bottom-right.
- **Attribution sits on the artefact**, as an avatar on the card. Ours will do the same: the person
  who wrote a subtype page is shown on that page's card.
- **Live social proof with a specific number**: "Join 43,014 members, including 247 who signed up
  yesterday". Specific and current beats "trusted by thousands".
- A count badge on multi-item cards (12, 16, 20). We will use the same for "14 citations" or
  "9 open questions".

What to leave: the dark showreel aesthetic and the density. We are not a mood board.

### 2.5 Refero Styles

<https://styles.refero.design/>

Read for how a reference library presents itself to people who are about to build something.

What to take:

- **The hero is one honest sentence about what you get**: "Browse 2,000+ AI-readable design systems
  from leading product websites", followed by what you can do with it. A number, then a verb.
- **Search is the hero control**, with example queries printed underneath as plain links
  ("Food & restaurant", "Cream paper & serif", "Clean developer docs"). People do not know what to
  type; show them. Our search will show "DLBCL", "TP53", "trials open in India", "needs a
  contributor".
- **Trending / Popular / Newest** as a three-tab sort, one line, no icons.
- **Each card is a screenshot plus a logo plus a one-line description** in sentence case. The
  description is written for a person, not a crawler.
- Generous white space, a soft neutral card fill instead of a border, consistent small radius.

What to leave: the display serif hero, and the pastel card wash. Our hero carries a number from our
own data, set in Geist.

---

## 3. What this means for the Tackle Lymphoma site

The synthesis. Three looks were drawn from it, and one was built (section 5).

**Structure**

1. A hero whose headline is a fact from our own data, with its source line directly beneath. Not a
   slogan. For example, a sentence built from the entity count, the open-question count and the
   trial counts in `research/`.
2. The classification map: all in-scope WHO-HAEM5 entities, grouped B / T and NK / Hodgkin,
   filterable by one pill row, searchable, with a "needs a contributor" state that is visible rather
   than hidden. The map is the product.
3. One chart band, built only from the repo's own data files, each chart with the OWID-style source
   block.
4. The open questions board, sortable by difficulty, because that is how a newcomer self-selects.
5. A contribution section that shows the work: counters, recent changes, named contributors, and the
   smallest possible first task.

**Surface**

- One blue accent, flat, on a near-white or near-black ground. Light and dark both complete.
- Geist, 300 to 500, generous line height, no mono, no italics.
- Radius 4px everywhere, one value.
- Cards are fills with space around them, never 1px outlines.
- Phosphor icons at the size of the text they sit with, fill weight only when active.

**Honesty rules that are also design rules**

- A number without a date is not allowed on this site. Every count prints the day it was pulled.
- An estimate is labelled "estimated" in the same line, not in a footnote.
- A gap is shown, not hidden. An empty subtype page is a visible invitation, not a 404.
- No claim about treatment. Guidelines are named and dated, never quoted.

---

## 4. Checks before any page is called done

All of these are automated in `tests/qa.mjs` (`npm run qa`). Ticked on 22 December 2026, when the
suite passed with 0 failures on the built site and on the deployed copy.

- [x] 402, 1376, 1440 and above 1440, in light and dark
- [x] Contrast measured, not guessed, at AA
- [x] No gradient, glow, mono, italic, emoji, sparkle or circle icon chip in the built CSS
- [x] One accent colour in the whole stylesheet
- [x] Every hover lighter than its rest state, in both themes
- [x] Reduced motion honoured
- [x] Every link resolves
- [x] Every chart has a source line with a date
- [x] Keyboard path through the whole page, visible focus

---

## 5. What was built

**The look.** Three looks were drawn from the real data before the build: A "Atlas" (white ground, map
first), B "Ledger" (a pale reference book, each fact a row with its source) and C "Night lab" (navy, light
blue). The site is look A. It takes the ledger rows from B for subtype facts and its dark theme from C.

**Colour.** One accent, blue: `#1652C4` on white in light, `#8CC2FF` on `#07111F` in dark. The
light-blue tint (`#E7EEFB` light, `#12284A` dark) marks the active state and the "you are here"
rows. Every text pair is measured at AA by the QA suite in both themes, including SVG text over
chart fills. The six-step heat scale for the mutation chart runs from the surface colour to the
accent, never to green or red.

**Type.** Geist variable, self-hosted from `/fonts` (OFL, licence file next to it). Weights 300 to
500, `font-synthesis: none`, upright only. Code blocks inherit the body face too, so the site has
no mono anywhere.

**Layout.** Fills with space, no 1px outlined cards. Radius is one value, `4px`, from one
variable. The home page follows section 3 above: the headline is a fact with its source line under
it, then the map, then one chart band of four charts, then the questions board, then the
contribution section with counters, recent changes and the smallest first task.

**Motion** (`site/static/js/site.js`):

- Sections build when their top reaches the middle of the screen, items in reading order, 150 ms
  apart, about 1.4 s in all, once per visit. Focus inside a section shows it at once.
- Map filters and question sorting animate rows to their new places (FLIP with the Web Animations
  API), 420 ms.
- Hovers go lighter in dark and lift slightly in light, never darker.
- With reduced motion on, nothing waits or moves: every item is visible from the start.

**Honesty rules in code.**

- Every chart carries a source block: data source with the day it was pulled, a note, and the
  licence line. The QA suite fails any chart without a date.
- The home headline quotes two trial counts. The low one is chosen in code as the smallest count
  that a phrase search roughly agrees with, so the headline does not depend on the counting
  method. Adult T-cell leukaemia/lymphoma shows why: 2 open studies by MeSH term, 43 by phrase
  (analysis 02).
- Estimates print "estimated" next to the number. Missing numbers print as gaps with the task that
  would fill them.

**Security and privacy.** Static pages with a strict Content Security Policy: no inline scripts,
no inline styles, no third-party requests, no analytics, no cookies, and no form that sends anything. The only thing kept in the
browser is the light or dark choice. Every page asks search engines to leave it out (`noindex`) until the
project decides otherwise: `OL_PUBLIC=1` at build time lifts it.

**Open files.** `site/lib/bundle.mjs` is the one allow list of what the project publishes. The build serves
each of those files under `/files`, and packs all of them into one zip, so nothing on the site depends on
a code host. `site/config.mjs` holds the site's address and the repository's address. When the repository
has one, the "Edit on GitHub" links come back.
