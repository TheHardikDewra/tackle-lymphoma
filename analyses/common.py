"""Small helpers shared by the analyses: HTTP with retries, statistics, and plain SVG charts.

Standard library only, so every analysis runs with a stock Python 3.9+ and nothing to install.
Code: MIT. Figures and results: CC BY 4.0 ("Tackle Lymphoma contributors").
"""
import html
import json
import math
import time
import urllib.request

UA = {"User-Agent": "tackle-lymphoma-analysis/1.0 (open-source research project)"}

# ---------------------------------------------------------------- HTTP


def http_json(url, body=None, tries=5, timeout=120):
    """GET (or POST JSON when body is given) and parse the reply. Retries with backoff."""
    data = json.dumps(body).encode() if body is not None else None
    headers = dict(UA)
    if data is not None:
        headers["Content-Type"] = "application/json"
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=headers, method="POST" if data else "GET")
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.load(r)
        except Exception as e:  # network blips are common on public APIs
            last = e
            time.sleep(2 * (i + 1))
    raise RuntimeError("request failed after %d tries: %s (%r)" % (tries, url, last))


# ---------------------------------------------------------------- statistics


def wilson(k, n, z=1.959964):
    """95% Wilson score interval for a proportion k/n. Returns (p, low, high)."""
    if n == 0:
        return (float("nan"), float("nan"), float("nan"))
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (p, max(0.0, c - h), min(1.0, c + h))


def _gammainc_q(a, x):
    """Regularized upper incomplete gamma Q(a, x) (Numerical Recipes style)."""
    if x <= 0:
        return 1.0
    if x < a + 1:
        # series for P, then Q = 1 - P
        ap, s, d = a, 1.0 / a, 1.0 / a
        for _ in range(500):
            ap += 1
            d *= x / ap
            s += d
            if abs(d) < abs(s) * 1e-14:
                break
        return 1.0 - s * math.exp(-x + a * math.log(x) - math.lgamma(a))
    # continued fraction for Q
    b = x + 1 - a
    c = 1e300
    d = 1 / b
    h = d
    for i in range(1, 500):
        an = -i * (i - a)
        b += 2
        d = an * d + b
        d = 1e-300 if abs(d) < 1e-300 else d
        c = b + an / c
        c = 1e-300 if abs(c) < 1e-300 else c
        d = 1 / d
        dl = d * c
        h *= dl
        if abs(dl - 1) < 1e-14:
            break
    return math.exp(-x + a * math.log(x) - math.lgamma(a)) * h


def chi2_homogeneity(counts):
    """Chi-square test that k groups share one proportion. counts = [(altered, total), ...].
    Returns (statistic, degrees of freedom, p-value)."""
    k = sum(a for a, _ in counts)
    n = sum(t for _, t in counts)
    if n == 0 or k == 0 or k == n:
        return (0.0, len(counts) - 1, 1.0)
    p = k / n
    stat = 0.0
    for a, t in counts:
        e1, e0 = t * p, t * (1 - p)
        stat += (a - e1) ** 2 / e1 + ((t - a) - e0) ** 2 / e0
    df = len(counts) - 1
    return (stat, df, _gammainc_q(df / 2.0, stat / 2.0))


def spearman(xs, ys):
    """Spearman rank correlation with average ranks for ties."""
    def ranks(v):
        order = sorted(range(len(v)), key=lambda i: v[i])
        r = [0.0] * len(v)
        i = 0
        while i < len(order):
            j = i
            while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]:
                j += 1
            for t in range(i, j + 1):
                r[order[t]] = (i + j) / 2.0 + 1
            i = j + 1
        return r
    rx, ry = ranks(xs), ranks(ys)
    mx, my = sum(rx) / len(rx), sum(ry) / len(ry)
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = math.sqrt(sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry))
    return num / den if den else float("nan")


# ---------------------------------------------------------------- SVG

# One accent (blue) plus neutrals, flat fills only. Classes let the website restyle the chart for
# light and dark; the <style> block makes the file look right on its own (GitHub, a browser).
SVG_STYLE = """
.bg{fill:#FFFFFF}.ink{fill:#0B1220}.muted{fill:#4B5565}.grid{stroke:#E3E8EF}.axis{stroke:#C4CDD9}
.accent{fill:#1652C4}.accent-stroke{stroke:#1652C4}.soft{fill:#B9CCEE}.neutral{fill:#8A94A6}.neutral-stroke{stroke:#8A94A6}
.s0{fill:#EEF3FB}.s1{fill:#D3E1F7}.s2{fill:#A9C3EE}.s3{fill:#6F98DE}.s4{fill:#2F65C8}.s5{fill:#173F8A}
.on-dark{fill:#FFFFFF}.on-light{fill:#0B1220}
text{font-family:Geist,-apple-system,"Helvetica Neue",Arial,sans-serif;font-weight:400}
@media (prefers-color-scheme:dark){.bg{fill:#0B111C}.ink{fill:#E8EDF5}.muted{fill:#A3AEC0}.grid{stroke:#1F2A3B}.axis{stroke:#33435C}
.accent{fill:#7DB0FF}.accent-stroke{stroke:#7DB0FF}.soft{fill:#2A3F63}.neutral{fill:#7F8BA0}.neutral-stroke{stroke:#7F8BA0}
.s0{fill:#121B2B}.s1{fill:#1B2C4A}.s2{fill:#25406E}.s3{fill:#3460A4}.s4{fill:#5C8FE0}.s5{fill:#A9C8FF}.on-dark{fill:#0B111C}.on-light{fill:#E8EDF5}}
"""


def esc(s):
    return html.escape(str(s), quote=True)


class Svg:
    def __init__(self, width, height, title, desc):
        self.w, self.h = width, height
        self.parts = []
        self.title, self.desc = title, desc

    def add(self, s):
        self.parts.append(s)

    def text(self, x, y, s, cls="ink", size=13, anchor="start", weight=400, extra=""):
        self.add('<text x="%.1f" y="%.1f" class="%s" font-size="%s" text-anchor="%s"%s%s>%s</text>' % (
            x, y, cls, size, anchor, ' font-weight="%d"' % weight if weight != 400 else "", (" " + extra) if extra else "", esc(s)))

    def rect(self, x, y, w, h, cls, extra=""):
        self.add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" class="%s"%s/>' % (x, y, max(0, w), max(0, h), cls, (" " + extra) if extra else ""))

    def line(self, x1, y1, x2, y2, cls, width=1, extra=""):
        self.add('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" class="%s" stroke-width="%s"%s/>' % (x1, y1, x2, y2, cls, width, (" " + extra) if extra else ""))

    def circle(self, x, y, r, cls, extra=""):
        self.add('<circle cx="%.1f" cy="%.1f" r="%.1f" class="%s"%s/>' % (x, y, r, cls, (" " + extra) if extra else ""))

    def render(self):
        head = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" role="img" '
                'aria-labelledby="t d"><title id="t">%s</title><desc id="d">%s</desc><style>%s</style>'
                '<rect class="bg" x="0" y="0" width="%d" height="%d"/>' % (
                    self.w, self.h, self.w, self.h, esc(self.title), esc(self.desc), SVG_STYLE, self.w, self.h))
        return head + "".join(self.parts) + "</svg>\n"


def shade_class(v, steps=(0.02, 0.05, 0.10, 0.20, 0.35)):
    """Map a proportion onto 6 sequential classes s0..s5 (one hue)."""
    for i, t in enumerate(steps):
        if v < t:
            return "s%d" % i
    return "s5"
