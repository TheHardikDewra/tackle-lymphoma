// Tackle Lymphoma site behaviour: theme toggle, section reveals, map filters, question sorting, search.
// No framework, no tracking, nothing sent anywhere. The site works without this file; it only adds motion and filters.
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  // Fold a query the same way the build folded the stored words (see fold() in site/lib/util.mjs):
  // lower case, drop accents, turn anything that is not a letter or number into a space.
  function fold(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function tokens(s) { var f = fold(s); return f ? f.split(" ") : []; }
  // A token matches if the folded text has it, or (for a plural or possessive) its form without a trailing s.
  function hasTok(hay, t) { return hay.indexOf(t) !== -1 || (t.length > 3 && t.charAt(t.length - 1) === "s" && hay.indexOf(t.slice(0, -1)) !== -1); }
  function allIn(toks, hay) { for (var i = 0; i < toks.length; i++) if (!hasTok(hay, toks[i])) return false; return true; }

  // ------------------------------------------------------------------ theme
  var toggle = $("[data-theme-toggle]");
  function setThemeLabel() {
    if (!toggle) return;
    var dark = root.getAttribute("data-theme") === "dark";
    toggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }
  setThemeLabel();
  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("ol-theme", next); } catch (e) {}
      setThemeLabel();
    });
  }

  // ------------------------------------------------------------------ reveals
  // A section builds when its top reaches the middle of the screen: items in reading order,
  // 150 ms apart, the whole section inside about 1.4 s, once. Focus inside a section plays it at once.
  var STEP = 150;
  var MAX_STEPS = 9;
  var sections = $$("[data-rs]");
  function play(section, instant) {
    if (section.__played) return;
    section.__played = true;
    $$("[data-r]", section).forEach(function (el, i) {
      if (instant) { el.classList.add("rv-in"); return; }
      setTimeout(function () { el.classList.add("rv-in"); }, Math.min(i, MAX_STEPS) * STEP);
    });
  }
  // QA hook: show everything now, with no transition, even in sections already playing.
  window.__osRevealAll = function () {
    root.classList.add("rv-all");
    sections.forEach(function (s) { s.__played = true; });
    $$("[data-r]").forEach(function (el) { el.classList.add("rv-in"); });
  };
  if (!reduce.matches && "IntersectionObserver" in window && sections.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting || e.boundingClientRect.top < 0) { play(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -50% 0px" });
    root.classList.add("rv-on");
    sections.forEach(function (s) {
      io.observe(s);
      s.addEventListener("focusin", function () { play(s, true); });
    });
    // Anything already above the middle on load (a deep link, a restored scroll) plays at once.
    requestAnimationFrame(function () {
      var mid = window.innerHeight / 2;
      sections.forEach(function (s) { if (s.getBoundingClientRect().top < mid) play(s); });
    });
  }

  // ------------------------------------------------------------------ FLIP helper
  // Records where items are, lets the change happen, then animates each from its old place.
  function flip(items, change) {
    if (reduce.matches || !Element.prototype.animate) { change(); return; }
    var before = new Map();
    items.forEach(function (el) { if (!el.hidden) before.set(el, el.getBoundingClientRect()); });
    change();
    items.forEach(function (el) {
      if (el.hidden) return;
      var a = before.get(el);
      var b = el.getBoundingClientRect();
      if (!a) {
        el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.12,.23,.5,1)" });
        return;
      }
      var dx = a.left - b.left;
      var dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.3,1.25,.55,1)" });
    });
  }

  // ------------------------------------------------------------------ wide tables and figures
  // A box that scrolls sideways becomes a named stop for the keyboard. One that fits stays out of the way.
  var scrollers = $$(".table-scroll, .fig-scroll");
  function markScrollers() {
    scrollers.forEach(function (box) {
      if (box.scrollWidth > box.clientWidth + 1) {
        var cap = $("caption", box) || $("figcaption", box.parentElement);
        var name = cap ? cap.textContent.trim().split(". ")[0].slice(0, 90) : "";
        box.setAttribute("tabindex", "0");
        box.setAttribute("role", "region");
        box.setAttribute("aria-label", (name || (box.classList.contains("fig-scroll") ? "Figure" : "Table")) + ", scrolls sideways");
      } else {
        ["tabindex", "role", "aria-label"].forEach(function (a) { box.removeAttribute(a); });
      }
    });
  }
  if (scrollers.length) {
    markScrollers();
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(markScrollers, 150); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(markScrollers);
  }

  // ------------------------------------------------------------------ classification map
  $$("[data-map]").forEach(function (map) {
    var scope = map.closest("section") || document;
    var pills = $$("[data-filter]", scope);
    var input = $("[data-map-search]", scope);
    var count = $("[data-map-count]", scope);
    var empty = $("[data-map-empty]", scope);
    var entries = $$("[data-entry]", map);
    var cap = Number(map.getAttribute("data-cap")) || 0;
    var opened = new Set();
    var filter = "all";

    var params = new URLSearchParams(location.search);
    if (params.get("show")) filter = params.get("show") === "stub" ? "stub" : params.get("show");
    if (params.get("q") && input) input.value = params.get("q");

    function matches(el, toks) {
      if (filter === "stub" && el.getAttribute("data-state") !== "stub") return false;
      if (filter !== "all" && filter !== "stub" && el.getAttribute("data-lineage") !== filter) return false;
      return !toks.length || allIn(toks, el.getAttribute("data-words") || "");
    }
    function apply(animate) {
      var q = input ? tokens(input.value) : [];
      var shown = 0;
      var run = function () {
        var perCol = new Map();
        entries.forEach(function (el) {
          var ok = matches(el, q);
          if (ok && cap && !q.length) {
            var col = el.closest("[data-col]");
            var key = col ? col.getAttribute("data-col") : "";
            if (!opened.has(key)) {
              if (filter === "stub") {
                var n = (perCol.get(key) || 0) + 1;
                perCol.set(key, n);
                if (n > cap) ok = false;
              } else {
                ok = el.hasAttribute("data-preview");
              }
            }
          }
          el.hidden = !ok;
          if (ok) shown++;
        });
        $$("[data-col]", map).forEach(function (col) {
          var any = $$("[data-entry]", col).some(function (el) { return matches(el, q); });
          col.hidden = !any;
          var more = $("[data-more]", col);
          if (more) {
            var all = $$("[data-entry]", col).filter(function (el) { return matches(el, q); }).length;
            var visible = $$("[data-entry]", col).filter(function (el) { return !el.hidden; }).length;
            more.hidden = !!q.length || visible >= all || opened.has(col.getAttribute("data-col"));
          }
        });
        $$("[data-fam]", map).forEach(function (fam) { fam.hidden = !$$("[data-entry]", fam).some(function (el) { return !el.hidden; }); });
        $$("[data-lin]", map).forEach(function (lin) { lin.hidden = !$$("[data-entry]", lin).some(function (el) { return !el.hidden; }); });
      };
      if (animate) flip(entries, run); else run();
      var total = entries.filter(function (el) { return matches(el, q); }).length;
      if (count) count.textContent = total === entries.length ? "Showing all " + total + " entries." : "Showing " + total + " of " + entries.length + " entries.";
      if (empty) empty.hidden = total !== 0;
      pills.forEach(function (p) { p.setAttribute("aria-pressed", String(p.getAttribute("data-filter") === filter)); });
    }
    pills.forEach(function (p) {
      p.addEventListener("click", function () { filter = p.getAttribute("data-filter"); apply(true); });
    });
    if (input) {
      var t;
      input.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { apply(true); }, 90); });
    }
    $$("[data-more]", map).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var col = btn.closest("[data-col]");
        opened.add(col.getAttribute("data-col"));
        btn.setAttribute("aria-expanded", "true");
        apply(true);
      });
    });
    apply(false);
  });

  // ------------------------------------------------------------------ questions board
  var qlist = $("[data-qrows]");
  if (qlist) {
    var rows = $$("[data-q]", qlist);
    var sort = "easy";
    var lin = "all";
    var order = {
      easy: function (a, b) { return a.dataset.level - b.dataset.level || a.dataset.id.localeCompare(b.dataset.id); },
      hard: function (a, b) { return b.dataset.level - a.dataset.level || a.dataset.id.localeCompare(b.dataset.id); },
      id: function (a, b) { return a.dataset.id.localeCompare(b.dataset.id); },
    };
    var applyQ = function () {
      flip(rows, function () {
        rows.slice().sort(order[sort]).forEach(function (r) { qlist.appendChild(r); });
        rows.forEach(function (r) { r.hidden = lin !== "all" && r.dataset.lineage !== lin; });
      });
      $$("[data-sort]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.sort === sort)); });
      $$("[data-qfilter]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.qfilter === lin)); });
    };
    $$("[data-sort]").forEach(function (b) { b.addEventListener("click", function () { sort = b.dataset.sort; applyQ(); }); });
    $$("[data-qfilter]").forEach(function (b) { b.addEventListener("click", function () { lin = b.dataset.qfilter; applyQ(); }); });
  }

  // ------------------------------------------------------------------ search
  var finder = $("#finder");
  var fq = $("#finder-q");
  var flist = $("#finder-list");
  var fhint = $("#finder-hint");
  var index = null;
  function load() {
    if (index) return Promise.resolve(index);
    return fetch("/search.json", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) { index = j; return j; });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function render() {
    var raw = fq.value.trim();
    var toks = tokens(raw);
    var joined = toks.join(" ");
    if (!toks.length) { flist.innerHTML = ""; fhint.hidden = false; return; }
    load().then(function (items) {
      var scored = [];
      items.forEach(function (it) {
        var ft = fold(it.t);
        var s = ft.indexOf(joined) === 0 ? 0 : allIn(toks, ft) ? 1 : it.f && allIn(toks, it.f) ? 2 : -1;
        if (s >= 0) scored.push([s, it]);
      });
      scored.sort(function (a, b) { return a[0] - b[0] || a[1].t.localeCompare(b[1].t); });
      var top = scored.slice(0, 14);
      fhint.hidden = true;
      flist.innerHTML = top.length
        ? top.map(function (p) { var it = p[1]; return '<li><a href="' + esc(it.u) + '"><span>' + esc(it.t) + '</span><span class="fk">' + esc(it.k) + "</span>" + (it.s ? '<span class="fx">' + esc(it.s) + "</span>" : "") + "</a></li>"; }).join("") +
          (scored.length > top.length ? '<li><a href="/atlas?q=' + encodeURIComponent(raw) + '"><span>See all ' + scored.length + " matches on the atlas</span></a></li>" : "")
        : '<li class="finder-hint">No match. Try a shorter word, or the common name.</li>';
    });
  }
  function openFinder(e) {
    if (!finder || typeof finder.showModal !== "function") return;
    if (e) e.preventDefault();
    finder.showModal();
    fq.focus();
    load();
  }
  $$("[data-search-open]").forEach(function (a) { a.addEventListener("click", openFinder); });
  if (fq) {
    var ft;
    fq.addEventListener("input", function () { clearTimeout(ft); ft = setTimeout(render, 60); });
    finder.addEventListener("click", function (e) { if (e.target === finder) finder.close(); });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && finder && !finder.open) openFinder(e);
  });
})();
