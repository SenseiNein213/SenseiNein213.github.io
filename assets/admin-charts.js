/* Wykresy panelu: własne SVG, bez bibliotek. Każdy ma dymek (mysz, dotyk, klawiatura) i tabelę z tymi samymi liczbami.
   Kolory serii: zmienne --s1…--s6 z admin.css (sprawdzone pod kątem daltonizmu, osobno dla jasnego i ciemnego tła). */
import { el, svg, num, big, button, pct } from "./admin-core.js";

// ---------- wspólny dymek ----------

let tip = null;
function showTip(x, y, title, rows) {
  if (!tip) { tip = el("div", { class: "tip", role: "status", hidden: true }); document.body.append(tip); }
  tip.replaceChildren(el("b", { text: title }), ...rows.map((r) => el("span", {}, [r.color ? el("i", { vars: { "--c": r.color } }) : null, el("strong", { text: r.value }), el("em", { text: r.name })])));
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const left = Math.min(Math.max(8, x - w / 2), document.documentElement.clientWidth - w - 8);
  const top = y - h - 14 < 8 ? y + 18 : y - h - 14;
  tip.style.setProperty("transform", "translate(" + Math.round(left) + "px," + Math.round(top) + "px)");
}
export function hideTip() { if (tip) tip.hidden = true; }
addEventListener("scroll", hideTip, { passive: true, capture: true });

/** Dymek na pojedynczym znaczniku: mysz, dotyk i klawiatura. */
export function tipOn(node, title, rows) {
  const open = () => { const r = node.getBoundingClientRect(); showTip(r.left + r.width / 2, r.top, title, rows); };
  node.addEventListener("pointerenter", open);
  node.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") hideTip(); });
  node.addEventListener("click", open);
  node.addEventListener("focus", open);
  node.addEventListener("blur", hideTip);
}
document.addEventListener("pointerdown", (ev) => { if (!ev.target.closest("[data-plot]")) hideTip(); });

// ---------- osie ----------

function niceMax(v) {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
  const step = m <= 1 ? 1 : m <= 1.2 ? 1.2 : m <= 1.6 ? 1.6 : m <= 2 ? 2 : m <= 2.4 ? 2.4 : m <= 3.2 ? 3.2 : m <= 4 ? 4 : m <= 6 ? 6 : m <= 8 ? 8 : 10;
  return step * p;
}
/** Rysuje od nowa przy zmianie szerokości; nic nie rozciągamy, więc tekst zawsze ma ten sam rozmiar. */
function onWidth(box, draw) {
  let last = 0;
  const go = () => { const w = Math.floor(box.clientWidth); if (w && w !== last) { last = w; draw(w); } };
  new ResizeObserver(go).observe(box);
  return () => { last = 0; go(); };
}
function ticksFor(labels, width) {
  const n = labels.length, room = Math.max(2, Math.floor(width / 64)), step = Math.max(1, Math.ceil(n / room)), out = [];
  for (let i = n - 1; i >= 0; i -= step) out.unshift(i);
  return out;
}

/**
 * Wykres w czasie. o: { title, labels, full (pełne nazwy do dymka), series: [{ name, color, values }], kind: "line" | "bars", height, unit, last (ostatni punkt niepełny) }
 * Brak danych (null) to przerwa w linii, nie zero.
 */
export function timeChart(o) {
  const plot = el("div", { class: "plot", "data-plot": "", tabindex: "0", role: "img", "aria-label": o.title + ". Strzałki w lewo i w prawo czytają kolejne dni." });
  const H = o.height || 220, pad = { t: 12, r: 10, b: 24, l: 38 };
  const fmt = (v) => (v == null ? "brak danych" : num(v) + (o.unit === "percent" ? "%" : o.unit === "hours" ? " godz." : ""));
  let at = -1, geo = null;

  const redraw = onWidth(plot, (W) => {
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, n = o.labels.length;
    const tops = o.labels.map((_, i) => (o.stacked ? o.series.reduce((a, s) => a + (s.values[i] || 0), 0) : Math.max(0, ...o.series.map((s) => s.values[i] || 0))));
    const max = niceMax(Math.max(0, ...tops)), band = iw / Math.max(1, n);
    const x = (i) => pad.l + band * (i + 0.5), y = (v) => pad.t + ih - ih * v / max;
    const root = svg("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, "aria-hidden": "true" });
    [0, 0.25, 0.5, 0.75, 1].forEach((f) => {
      const v = max * f;
      if (max < 8 && v % 1) return;
      root.append(svg("line", { class: f ? "gridline" : "axis", x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v) }), svg("text", { class: "tick", x: pad.l - 8, y: y(v) + 4, "text-anchor": "end", text: big(v) }));
    });
    ticksFor(o.labels, iw).forEach((i) => root.append(svg("text", { class: "tick", x: Math.min(x(i), W - pad.r - 16), y: H - 6, "text-anchor": "middle", text: o.labels[i] })));
    if (o.kind === "bars") {
      const g = o.stacked ? 1 : o.series.length, w = Math.max(1.5, Math.min(24, (band - Math.min(3, band * 0.25)) / g)), hits = svg("g");
      o.labels.forEach((_, i) => {
        let base = 0;
        o.series.forEach((s, k) => {
          const v = s.values[i];
          if (!v) return;
          const top = y(base + v), bottom = y(base) - (base ? 2 : 0), h = Math.max(1, bottom - top), r = Math.min(4, w / 2, h);
          const left = x(i) - w * g / 2 + (o.stacked ? 0 : k * w);
          const last = !o.stacked || !o.series.slice(k + 1).some((z) => z.values[i]);
          const ww = w - (g > 1 ? 1 : 0);
          hits.append(svg("path", { class: "col" + (o.last && i === n - 1 ? " part" : ""), "data-i": i, fill: s.color, d: last
            ? "M" + left + " " + bottom + "v" + -(h - r) + "q0 " + -r + " " + r + " " + -r + "h" + (ww - 2 * r) + "q" + r + " 0 " + r + " " + r + "v" + (h - r) + "z"
            : "M" + left + " " + bottom + "v" + -h + "h" + ww + "v" + h + "z" }));
          if (o.stacked) base += v;
        });
      });
      root.append(hits);
    } else {
      o.series.forEach((s) => {
        const runs = [];
        let run = null;
        s.values.forEach((v, i) => { if (v == null) { run = null; return; } if (!run) runs.push((run = [])); run.push([x(i), y(v)]); });
        runs.forEach((r) => {
          const d = r.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
          if (o.series.length === 1 && r.length > 1) root.append(svg("path", { class: "wash", fill: s.color, d: d + "L" + r[r.length - 1][0] + " " + y(0) + "L" + r[0][0] + " " + y(0) + "Z" }));
          root.append(svg("path", { class: "line", stroke: s.color, d }));
          const e = r[r.length - 1];
          root.append(svg("circle", { class: "dot", cx: e[0], cy: e[1], r: 4, fill: s.color }));
        });
      });
    }
    const cross = svg("line", { class: "cross", y1: pad.t, y2: pad.t + ih, visibility: "hidden" }), dots = svg("g");
    root.append(cross, dots);
    plot.replaceChildren(root);
    geo = { x, y, band, cross, dots, root };
    at = -1;
  });

  function point(i, byKey) {
    if (!geo || i < 0 || i >= o.labels.length) return;
    at = i;
    const px = geo.x(i);
    if (o.kind !== "bars") { geo.cross.setAttribute("x1", px); geo.cross.setAttribute("x2", px); geo.cross.setAttribute("visibility", "visible"); }
    geo.root.querySelectorAll(".col").forEach((b) => { b.classList.toggle("dim", Number(b.dataset.i) !== i); b.classList.toggle("on", Number(b.dataset.i) === i); });
    geo.dots.replaceChildren(...(o.kind === "bars" ? [] : o.series.filter((s) => s.values[i] != null).map((s) => svg("circle", { class: "dot", cx: px, cy: geo.y(s.values[i]), r: 5, fill: s.color }))));
    const r = plot.getBoundingClientRect(), rows = o.series.map((s) => ({ name: s.name, value: fmt(s.values[i]), color: s.color }));
    if (o.stacked && rows.length > 1) rows.push({ name: "razem", value: fmt(o.series.reduce((a, s) => a + (s.values[i] || 0), 0)) });
    const title = (o.full || o.labels)[i] + (o.last && i === o.labels.length - 1 ? " (trwa)" : "");
    showTip(r.left + px, r.top + pad.t + 14, title, rows);
    if (byKey) plot.setAttribute("aria-label", title + ": " + rows.map((z) => z.name + " " + z.value).join(", "));
  }
  function off() {
    hideTip();
    if (!geo) return;
    geo.cross.setAttribute("visibility", "hidden");
    geo.dots.replaceChildren();
    geo.root.querySelectorAll(".dim, .on").forEach((b) => b.classList.remove("dim", "on"));
  }
  const track = (ev) => { if (!geo) return; const r = plot.getBoundingClientRect(); point(Math.max(0, Math.min(o.labels.length - 1, Math.floor((ev.clientX - r.left - pad.l) / geo.band)))); };
  plot.addEventListener("pointermove", track);
  plot.addEventListener("pointerdown", track);
  plot.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") off(); });
  plot.addEventListener("blur", off);
  plot.addEventListener("keydown", (ev) => {
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    ev.preventDefault();
    point(at < 0 ? o.labels.length - 1 : Math.max(0, Math.min(o.labels.length - 1, at + (ev.key === "ArrowRight" ? 1 : -1))), true);
  });
  plot.redraw = redraw;
  return el("div", { class: "chart" }, [
    o.series.length > 1 ? legend(o.series, o.kind === "bars") : null,
    plot,
    tableView(["Dzień"].concat(o.series.map((s) => s.name)), o.labels.map((l, i) => [(o.full || o.labels)[i]].concat(o.series.map((s) => fmt(s.values[i])))).reverse()),
  ]);
}

export function legend(series, box) {
  return el("div", { class: "legend" }, series.map((s) => el("span", {}, [el("i", { class: box ? "box" : "", vars: { "--c": s.color } }), s.name])));
}

/** Te same liczby w tabeli (dla czytników ekranu, druku i dociekliwych). Buduje się dopiero po otwarciu. */
export function tableView(head, rows, label) {
  const d = el("details", { class: "as-table" }, [el("summary", { text: label || "Pokaż jako tabelę" })]);
  d.addEventListener("toggle", () => { if (d.open && d.children.length === 1) d.append(table(head, rows)); });
  return d;
}
export function table(head, rows, cls) {
  const isNum = (j) => rows.length > 0 && rows.every((r) => r[j] == null || typeof r[j] === "number" || /^([–\d\s.,%+-]|brak danych)+$/.test(String(r[j])));
  const nums = head.map((_, j) => j > 0 && isNum(j));
  return el("div", { class: "table-wrap", tabindex: "0", role: "group", "aria-label": "Tabela: " + head.join(", ") }, [el("table", { class: cls || "" }, [
    el("thead", {}, [el("tr", {}, head.map((h, j) => el("th", { scope: "col", class: nums[j] ? "n" : "", text: h })))]),
    el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c, j) => el(j ? "td" : "th", { scope: j ? null : "row", class: nums[j] ? "n" : "", text: typeof c === "number" ? num(c) : String(c == null ? "–" : c) }))))),
  ])]);
}

/** Mała linia w kafelku: sam kształt, bez osi. */
export function spark(values, color) {
  const v = values.map((x) => (x == null ? null : x)), known = v.filter((x) => x != null);
  if (known.length < 3) return null;
  const W = 120, H = 30, max = Math.max(...known, 1), min = Math.min(...known, 0), x = (i) => 3 + (W - 6) * i / (v.length - 1), y = (n) => H - 4 - (H - 8) * (n - min) / (max - min || 1);
  let d = "", pen = false, end = null;
  v.forEach((n, i) => { if (n == null) { pen = false; return; } d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(n).toFixed(1); pen = true; end = [x(i), y(n)]; });
  return svg("svg", { class: "spark", viewBox: "0 0 " + W + " " + H, preserveAspectRatio: "none", "aria-hidden": "true" }, [
    svg("path", { d, stroke: color || "var(--s1)" }), svg("circle", { cx: end[0], cy: end[1], r: 2.5, fill: color || "var(--s1)" }),
  ]);
}

/** Ranking: nazwa, pasek, liczba, udział. Długie listy zwijają się do ośmiu pozycji. */
export function ranking(items, o) {
  const opt = o || {}, max = Math.max(1, ...items.map((i) => i.value || 0)), cap = opt.cap || 8;
  const list = el("ol", { class: "ranking" }, items.map((it, i) => el("li", { class: i >= cap ? "extra" : "" }, [
    el("span", { class: "rank-name", text: it.label }),
    el("span", { class: "rank-val" }, [num(it.value) + (opt.suffix || ""), it.share != null ? el("small", { text: num(it.share) + "%" }) : null]),
    el("span", { class: "rank-bar", "aria-hidden": "true" }, [el("i", { vars: { "--w": 100 * (it.value || 0) / max + "%", "--c": it.color || opt.color || "var(--s1)" } })]),
    it.sub ? el("span", { class: "rank-sub", text: it.sub }) : null,
  ])));
  if (items.length <= cap) return list;
  const more = button("Pokaż wszystkie (" + items.length + ")", "link", () => { const open = list.classList.toggle("open"); more.textContent = open ? "Zwiń" : "Pokaż wszystkie (" + items.length + ")"; });
  return el("div", {}, [list, more]);
}

/** Lejek: kolejne kroki z odsetkiem i największym spadkiem opisanym słowami. */
export function funnel(steps) {
  const max = Math.max(1, ...steps.map((s) => s.value || 0));
  return el("ol", { class: "funnel" }, steps.map((s) => el("li", {}, [
    el("div", { class: "funnel-row" }, [el("span", { text: s.label }), el("b", { text: s.value == null ? "brak danych" : num(s.value) }), s.rate != null ? el("em", { text: num(s.rate) + "%" }) : null]),
    el("div", { class: "funnel-bar", "aria-hidden": "true" }, [el("i", { vars: { "--w": 100 * (s.value || 0) / max + "%" } })]),
    s.note ? el("small", { text: s.note }) : null,
  ])));
}

const step5 = (v, max) => (!v ? 0 : Math.min(5, Math.ceil(5 * v / max)));

/** Siatka dzień tygodnia × godzina. Na telefonie też mieści się cała (bez przewijania w bok). */
export function heatmap(h) {
  const max = Math.max(1, ...h.cells.flat()), names = ["pon", "wt", "śr", "czw", "pt", "sob", "nd"];
  const grid = el("div", { class: "heat", "data-plot": "", tabindex: "0", role: "img", "aria-label": "Aktywność według dnia tygodnia i godziny. Strzałki czytają kolejne pola." });
  h.cells.forEach((row, d) => {
    grid.append(el("span", { class: "heat-day", text: names[d] }));
    row.forEach((v, t) => grid.append(el("i", { "data-l": step5(v, max), "data-d": d, "data-t": t })));
  });
  grid.append(el("span"));
  for (let t = 0; t < 24; t += 3) grid.append(el("span", { class: "heat-hour", text: String(t) }));
  let at = [0, 0];
  const open = (d, t) => {
    at = [d, t];
    const c = grid.querySelector('[data-d="' + d + '"][data-t="' + t + '"]');
    all(c);
    const r = c.getBoundingClientRect();
    showTip(r.left + r.width / 2, r.top, h.weekdays[d] + ", " + t + ":00–" + (t + 1) + ":00", [{ name: h.unit || "zdarzeń", value: num(h.cells[d][t]) }]);
  };
  function all(c) { grid.querySelectorAll(".on").forEach((x) => x.classList.remove("on")); if (c) c.classList.add("on"); }
  const track = (ev) => { const c = document.elementFromPoint(ev.clientX, ev.clientY); if (c && c.dataset && c.dataset.t && grid.contains(c)) open(Number(c.dataset.d), Number(c.dataset.t)); };
  grid.addEventListener("pointermove", track);
  grid.addEventListener("pointerdown", track);
  grid.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") { hideTip(); all(null); } });
  grid.addEventListener("blur", () => { hideTip(); all(null); });
  grid.addEventListener("keydown", (ev) => {
    const m = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key];
    if (!m) return;
    ev.preventDefault();
    open((at[0] + m[0] + 7) % 7, (at[1] + m[1] + 24) % 24);
  });
  return el("div", { class: "chart" }, [grid, scale("mniej", "więcej"),
    tableView(["Godzina"].concat(names), Array.from({ length: 24 }, (_, t) => [t + ":00"].concat(h.cells.map((r) => r[t]))))]);
}
function scale(a, b) { return el("div", { class: "scale", "aria-hidden": "true" }, [a, ...[0, 1, 2, 3, 4, 5].map((l) => el("i", { "data-l": l })), b]); }

/** Kohorty: wiersz = tydzień pierwszego pojawienia się, kolumna = który to tydzień od startu. */
export function cohorts(list, name) {
  const cols = Math.max(0, ...list.map((c) => c.rates.length));
  return el("div", { class: "table-wrap cohorts", tabindex: "0", role: "group", "aria-label": "Powroty według tygodni" }, [el("table", {}, [
    el("thead", {}, [el("tr", {}, [el("th", { scope: "col", text: "Tydzień" }), el("th", { scope: "col", class: "n", text: "Nowi" })].concat(Array.from({ length: cols }, (_, i) => el("th", { scope: "col", class: "n", text: i ? "+" + i : "start" }))))]),
    el("tbody", {}, list.map((c) => el("tr", {}, [el("th", { scope: "row", text: name(c.week) + (c.initial ? "*" : "") }), el("td", { class: "n", text: num(c.size) })].concat(Array.from({ length: cols }, (_, i) => {
      const r = c.rates[i];
      return el("td", { class: "cell", "data-l": r == null ? "x" : Math.min(5, Math.ceil(r / 20)), title: r == null ? (c.small ? "Grupa mniejsza niż 3 osoby" : "Jeszcze nie nadszedł") : c.returned[i] + " z " + c.size, text: r == null ? "" : num(Math.round(r)) + "%" });
    }))))),
  ])]);
}

/** Jedna całość podzielona na części (najwyżej sześć): pasek i legenda z liczbami. */
export function split(items, colors) {
  const total = items.reduce((a, i) => a + i.value, 0);
  return el("div", { class: "split" }, [
    el("div", { class: "split-bar", role: "img", "aria-label": items.map((i) => i.label + " " + pct(i.value, total)).join(", ") }, items.filter((i) => i.value).map((i, n) => {
      const seg = el("i", { tabindex: "0", vars: { "--w": i.value, "--c": colors[i.name] || "var(--s" + (n % 6 + 1) + ")" } });
      tipOn(seg, i.label, [{ name: pct(i.value, total), value: num(i.value) }]);
      return seg;
    })),
    el("div", { class: "split-list" }, items.map((i, n) => el("span", {}, [el("i", { class: "box", vars: { "--c": colors[i.name] || "var(--s" + (n % 6 + 1) + ")" } }), el("b", { text: num(i.value) }), " " + i.label + " ", el("small", { text: pct(i.value, total) })]))),
  ]);
}

/** Łąka dnia: 24 źdźbła = ostatnie 24 godziny, wysokość = ile się działo. Znak rozpoznawczy ekranu Dziś. */
export function meadow(hours, rows) {
  const box = el("div", { class: "meadow", "data-plot": "", tabindex: "0", role: "img", "aria-label": "Aktywność w ostatnich 24 godzinach, godzina po godzinie" });
  const max = Math.max(4, ...hours.map((h) => h.total || 0)), H = 108, base = 92;
  let at = 23;
  onWidth(box, (W) => {
    const band = W / hours.length, root = svg("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, "aria-hidden": "true" });
    hours.forEach((h, i) => {
      const x = band * (i + 0.5), v = h.total || 0, t = v ? 14 + 64 * v / max : 5, n = band > 26 ? 5 : 3, mid = (n - 1) / 2, w = Math.min(8, band * 0.8 / n + 1.5);
      // kępka: środkowe źdźbło ma dokładną wysokość godziny, boczne są niższe i się rozchylają
      let d = "";
      for (let b = 0; b < n; b++) {
        const off = b - mid, bx = x + off * band * 0.8 / n, bt = t * (1 - 0.2 * Math.abs(off) - ((i + b) % 3) * 0.05 * Math.abs(off)), lean = off * Math.min(5, band / 7) + ((i * 7) % 5 - 2) * 0.7;
        d += "M" + (bx - w / 2) + " " + base + "Q" + (bx - w / 2 + lean * 0.3) + " " + (base - bt * 0.6) + " " + (bx + lean) + " " + (base - bt) + "Q" + (bx + w / 2 + lean * 0.5) + " " + (base - bt * 0.5) + " " + (bx + w / 2) + " " + base + "Z";
      }
      root.append(svg("path", { class: "blade" + (v ? "" : " bare") + (i === hours.length - 1 ? " now" : ""), "data-i": i, d }));
      if ((hours.length - 1 - i) % (W < 520 ? 6 : 3) === 0) root.append(svg("text", { class: "tick", x: Math.max(16, Math.min(W - 18, x)), y: H - 1, "text-anchor": "middle", text: i === hours.length - 1 ? "teraz" : h.label }));
    });
    root.append(svg("line", { class: "soil", x1: 0, x2: W, y1: base, y2: base }));
    box.replaceChildren(root);
  });
  const open = (i) => {
    at = i;
    const r = box.getBoundingClientRect(), b = r.width / hours.length, h = hours[i];
    box.querySelectorAll(".blade").forEach((p) => p.classList.toggle("on", Number(p.dataset.i) === i));
    const parts = rows.filter((z) => h[z[0]]).map((z) => ({ name: z[1], value: num(h[z[0]]) }));
    showTip(r.left + b * (i + 0.5), r.top + 16, "Godzina " + h.label, parts.length ? parts : [{ name: "nic się nie działo", value: "0" }]);
  };
  const off = () => { hideTip(); box.querySelectorAll(".on").forEach((p) => p.classList.remove("on")); };
  const track = (ev) => { const r = box.getBoundingClientRect(); open(Math.max(0, Math.min(hours.length - 1, Math.floor((ev.clientX - r.left) / r.width * hours.length)))); };
  box.addEventListener("pointermove", track);
  box.addEventListener("pointerdown", track);
  box.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") off(); });
  box.addEventListener("blur", off);
  box.addEventListener("keydown", (ev) => { if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); open(Math.max(0, Math.min(hours.length - 1, at + (ev.key === "ArrowRight" ? 1 : -1)))); } });
  return box;
}
