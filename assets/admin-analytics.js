/* Panel Łąka: Analityka i liczby na ekranie Dziś. Dane: analytics, analytics/live (zbiorcze) oraz starsze starts, usage, crashes, site.
   null = brak danych (mówimy to wprost, nigdy nie pokazujemy zera). */
import { $, el, api, icon, button, num, when, ago, day, plural, pct, offline, problem, empty, skeleton, loadInto, keep, saveCsv, toast, sheet, copy, DEMO } from "./admin-core.js";
import { timeChart, ranking, funnel, heatmap, cohorts, split, spark, meadow, table } from "./admin-charts.js";

const VIEW = { przeglad: overview, uzytkownicy: audience, powroty: retention, ruch: community, awarie: stability, strona: website, wzrost: growth };
const SECTION_TAB = { overview: "przeglad", series: "przeglad", heatmap: "przeglad", live: "przeglad", audience: "uzytkownicy", retention: "powroty", community: "ruch", moderation: "ruch", contentReports: "ruch", stability: "awarie", website: "strona", growth: "wzrost", features: "wzrost" };
const RELY = { exact: ["dokładne", "Liczba dokładna."], approx: ["w przybliżeniu", "Liczba przybliżona."], over: ["raczej za dużo", "Liczba bywa zawyżona."], under: ["raczej za mało", "Liczba bywa zaniżona."], partial: ["część danych", "Liczy tylko część osób albo część okresu."] };
const LESS_IS_BETTER = /crash|per100|report|^open|Hours$|^waiting$|^pending$|groups$/i;
const SERIES_OF = { active: "activePeople" }; // kafelek i seria o różnych kluczach
const PLATFORM = { ios: "var(--s2)", android: "var(--s3)" };
const DAYS = { 7: "7 dni", 28: "28 dni", 90: "90 dni", 365: "rok", 0: "cały czas" };

const filter = { days: 28, platform: "all" };
let data = null, at = "", stale = false, chosen = "starts", tab = "przeglad", failed = null;

// ---------- wczytywanie ----------

const partName = () => "a-" + filter.days + "-" + filter.platform;
let turn = 0;
export function loadAnalytics() {
  const mine = ++turn, main = $("an-main");
  main.setAttribute("aria-busy", "true");
  if (!data && !main.children.length) main.replaceChildren(skeleton(6));
  return api("analytics", { days: filter.days, platform: filter.platform }).then((d) => {
    if (mine !== turn) return data;
    data = d; at = d.generatedAt; stale = false; failed = null;
    keep.set(partName(), d);
    draw();
    return d;
  }).catch((e) => {
    if (mine !== turn) return null;
    const last = offline(e) || e.status >= 500 ? keep.part(partName()) : null;
    if (last) { data = last.data; at = last.at; stale = true; failed = null; } else {
      failed = e;
      if (data && (data.days !== filter.days || data.platform !== filter.platform)) data = null; // nie pokazujemy liczb z innego okresu
      if (data) stale = true;
    }
    if (!e.status && !offline(e) && !/SESSION/.test(e.message)) console.error(e);
    draw();
    return data;
  }).finally(() => { if (mine === turn) main.removeAttribute("aria-busy"); });
}

/** Pasek na górze ekranów z liczbami: świeże albo „ostatnie wczytane”. */
function freshness() {
  return stale
    ? el("p", { class: "notice warn" }, [icon("cloud"), el("span", { text: "Bez połączenia z serwerem. Pokazuję liczby z " + when(at) + "." }), button("Spróbuj ponownie", "link", loadAnalytics)])
    : el("p", { class: "fresh", text: day(data.from) + (data.from.slice(0, 4) !== data.to.slice(0, 4) ? " " + data.from.slice(0, 4) : "") + " – " + day(data.to) + ", stan z " + when(at) + (data.previousFrom ? ". Porównanie z " + day(data.previousFrom) + " – " + day(data.previousTo) : "") + "." });
}

export function showTab(name) { tab = VIEW[name] ? name : "przeglad"; draw(); }

function draw() {
  if (!$("view-analityka").hidden) {
    const main = $("an-main");
    if (data) main.replaceChildren(freshness(), ...VIEW[tab]().filter(Boolean));
    else if (failed) {
      main.replaceChildren(failed.status === 404
        ? el("p", { class: "notice" }, [icon("info"), el("span", { text: "Pełna analityka ruszy po wdrożeniu nowej wersji serwera. " + (OLD[tab] ? "Poniżej to, co serwer liczy już teraz." : "Na razie zajrzyj do zakładek Użytkownicy, Powroty, Awarie i Strona WWW.") })])
        : problem(failed, loadAnalytics));
    }
    old();
  }
  drawToday();
}

// ---------- klocki ----------

function panel(title, o, children) {
  const opt = o || {};
  return el("section", { class: "panel" + (opt.wide ? " wide" : "") + (opt.cls ? " " + opt.cls : "") }, [
    el("div", { class: "panel-head" }, [el("h2", { text: title }), opt.note ? what(title, opt.note, opt.reliability, opt) : null, opt.tools]),
    ...[].concat(children).filter(Boolean),
  ]);
}

/** „Co to znaczy”: opis liczby w arkuszu, działa tak samo na dotyk i z klawiatury. */
function what(title, note, reliability, m) {
  return button([icon("info")], "icon-btn quiet", (ev) => {
    ev.stopPropagation();
    sheet(title, (box) => {
      box.append(el("h3", { text: "Co to znaczy" }), el("p", { text: note }));
      if (RELY[reliability]) box.append(el("h3", { text: "Na ile można wierzyć" }), el("p", { text: RELY[reliability][1] }));
      if (m && m.dataSince) box.append(el("p", { class: "hint", text: "Zbieramy od: " + day(m.dataSince, true) + "." }));
      if (m && m.team) box.append(el("p", { class: "hint", text: "W tym konta moderatorów: " + num(m.team) + "." }));
      if (m && m.platformFiltered === false && filter.platform !== "all") box.append(el("p", { class: "hint", text: "Ta liczba nie zna podziału na systemy, więc pokazuje całość." }));
    }, { small: true });
  }, { "aria-label": "Co to znaczy: " + title });
}

/** Dwie kolumny bez dziur: gdy wąskich paneli jest nieparzyście, ostatni zajmuje całą szerokość. */
function grid(list) {
  const panels = list.filter(Boolean), slim = panels.filter((p) => !p.classList.contains("wide"));
  if (slim.length % 2) slim[slim.length - 1].classList.add("wide");
  return el("div", { class: "grid" }, panels);
}

/** Liczba z jednostką; długie czekanie w dniach, bo „1592 godz.” nic nie mówi. */
function amount(m, v) {
  if (m.unit === "hours") { const d = Math.round(v / 24); return v >= 72 ? num(d) + " " + plural(d, ["dzień", "dni", "dni"]) : num(v) + " godz."; }
  return num(v) + (m.unit === "percent" ? "%" : "");
}
function value(m) {
  if (m.value == null) return "brak danych";
  return amount(m, m.value);
}
function delta(m) {
  if (m.changePct == null) return m.previous != null ? el("span", { class: "delta" }, [el("small", { text: "poprzednio " + amount(m, m.previous) })]) : null;
  const up = m.changePct > 0, flat = Math.abs(m.changePct) < 1, good = up !== LESS_IS_BETTER.test(m.key);
  return el("span", { class: "delta " + (flat ? "" : good ? "good" : "bad") }, [flat ? null : icon(up ? "up" : "down"), flat ? "bez zmian" : (up ? "+" : "−") + num(Math.abs(Math.round(m.changePct))) + "%", el("small", { text: "było " + amount(m, m.previous) })]);
}
const seriesOf = (key) => data && data.series.items.find((x) => x.key === (SERIES_OF[key] || key));
function tile(m, o) {
  const opt = o || {}, s = opt.spark && seriesOf(m.key);
  return el("div", { class: "kpi" + (opt.on ? " on" : "") + (opt.pick ? " pick" : "") }, [
    el("div", { class: "kpi-head" }, [opt.pick ? button(m.label, "kpi-pick", opt.pick, { "aria-pressed": String(!!opt.on) }) : el("span", { text: m.label }), what(m.label, m.note, m.reliability, m)]),
    el("b", { class: m.value == null ? "none" : "", text: value(m) }),
    delta(m) || el("span", { class: "delta" }, [el("small", { text: m.reliability !== "exact" && RELY[m.reliability] ? RELY[m.reliability][0] : "" })]),
    s ? spark(s.values) : null,
  ]);
}
/** Pas liczb: rzędy po równo (8 to 4 i 4, a nie 6 i 2). */
const strip = (nodes) => el("div", { class: "kpis", vars: { "--n": nodes.length <= 6 ? nodes.length : Math.ceil(nodes.length / Math.ceil(nodes.length / 5)), "--m": nodes.length === 4 ? 2 : Math.min(nodes.length, 3) } }, nodes);
let allNumbers = false;
const tiles = (list) => (list && list.length ? strip(list.map((m) => tile(m))) : null);

function breakdown(b, o) {
  if (!b) return null;
  const two = b.items.length && b.items.length <= 3 && b.items.every((i) => PLATFORM[i.name] || i.name === "inne");
  return panel(b.label, Object.assign({ note: b.note, reliability: b.reliability, platformFiltered: b.platformFiltered }, o), b.items.length
    ? [el("p", { class: "sum", text: "Razem " + num(b.total) + (b.unit ? " (" + b.unit + ")" : "") }), two ? split(b.items, PLATFORM) : ranking(b.items, {})]
    : empty("Brak danych w tym okresie", "Wybierz dłuższy okres u góry."));
}
const fun = (f, o) => f && panel(f.label, Object.assign({ note: f.note, reliability: f.reliability }, o), f.steps.length ? funnel(f.steps) : empty("Brak danych", ""));

/** Przy długim okresie sumujemy w tygodnie, inaczej słupki byłyby cieńsze niż włos. */
function bucket(days, values, unit) {
  if (days.length <= 100) return { days, values, weekly: false };
  const d = [], v = [];
  for (let end = days.length % 7 || 7; end <= days.length; end += 7) {
    const from = Math.max(0, end - 7), known = values.slice(from, end).filter((x) => x != null);
    d.push(days[from]);
    v.push(known.length ? Math.round(10 * known.reduce((a, x) => a + x, 0) / (unit === "count" ? 1 : known.length)) / 10 : null);
  }
  return { days: d, values: v, weekly: true };
}
function seriesChart(s, height) {
  const b = bucket(data.series.days, s.values, s.unit);
  return { b, node: timeChart({ title: s.label, labels: b.days.map((x) => day(x)), full: b.days.map((x) => (b.weekly ? "Tydzień od " + day(x) : day(x, true))), series: [{ name: s.label.toLowerCase(), color: "var(--s1)", values: b.values }], kind: b.weekly || b.days.length <= 31 ? "bars" : "line", last: true, unit: s.unit, height }) };
}

// ---------- Przegląd ----------

function overview() {
  const d = data, list = d.series.items;
  if (!list.some((s) => s.key === chosen) && list.length) chosen = list[0].key;
  const s = list.find((x) => x.key === chosen);
  const pick = (key) => { chosen = key; const y = scrollY; draw(); scrollTo(0, y); };
  const CAP = 8, every = d.overview.metrics, shown = allNumbers ? every : every.filter((m, i) => i < CAP);
  const kpis = el("div", {}, [strip(shown.map((m) => { const own = seriesOf(m.key); return tile(m, { spark: true, on: own === s, pick: own ? () => pick(own.key) : null }); })),
    every.length > CAP ? button(allNumbers ? "Pokaż tylko najważniejsze" : "Pokaż wszystkie liczby (" + every.length + ")", "link more", () => { allNumbers = !allNumbers; draw(); }) : null]);
  let chart = null;
  if (s) {
    const c = seriesChart(s, 240), known = c.b.values.some((v) => v != null);
    const select = el("select", { "aria-label": "Co pokazać na wykresie", onchange: (ev) => pick(ev.target.value) }, list.map((x) => el("option", { value: x.key, text: x.label, selected: x.key === chosen })));
    chart = panel(s.label + (c.b.weekly ? " tydzień po tygodniu" : " dzień po dniu"), { wide: true, note: s.note, reliability: s.reliability, dataSince: s.dataSince, platformFiltered: s.platformFiltered, tools: select },
      known ? [el("p", { class: "sum", text: summary(c.b, s) }), c.node] : empty("Jeszcze nie ma tych danych", s.dataSince ? "Zbieranie od: " + day(s.dataSince, true) + "." : "Wybierz inną liczbę z listy."));
  }
  return [kpis, chart, insights(d.insights),
    grid([
      panel("Kiedy dzieje się najwięcej", { wide: true, note: d.heatmap.note, reliability: d.heatmap.reliability }, d.heatmap.total
        ? [d.heatmap.best ? el("p", { class: "sum", text: "Najżywiej: " + d.heatmap.weekdays[d.heatmap.best.weekday] + ", godzina " + d.heatmap.best.hour + ":00. To dobra pora na post albo temat tygodnia." }) : null, heatmap(d.heatmap)]
        : empty("Za mało zdarzeń", "Wybierz dłuższy okres u góry.")),
      weekdays(d.heatmap.startsByWeekday), live(d.live)]),
    d.unavailable.length ? panel("Czego nie da się policzyć", { cls: "soft" }, el("dl", { class: "facts long" }, d.unavailable.flatMap((u) => [el("dt", { text: u.label }), el("dd", { text: u.why })]))) : null];
}
function summary(b, s) {
  const known = b.values.map((v, i) => [v, i]).filter((x) => x[0] != null), top = known.reduce((a, x) => (x[0] > a[0] ? x : a)), avg = known.reduce((a, x) => a + x[0], 0) / known.length;
  return "Średnio " + num(Math.round(avg * 10) / 10) + (s.unit === "percent" ? "%" : "") + (b.weekly ? " na tydzień" : " dziennie") + ", najwięcej " + num(top[0]) + " (" + day(b.days[top[1]]) + ")." + (s.dataSince && s.dataSince > data.from ? " Zbieramy od " + day(s.dataSince) + "." : "");
}
function weekdays(list) {
  if (!(list || []).some((x) => x.average != null)) return null;
  return panel("Starty według dnia tygodnia", {}, [el("p", { class: "sum", text: "Średnio w jeden dzień" }), ranking(list.map((x) => ({ label: data.heatmap.weekdays[x.weekday], value: x.average, sub: x.average == null ? "jeszcze nie było takiego dnia" : "" })), {})]);
}

function insights(list, cap) {
  if (!list || !list.length) return null;
  return el("ul", { class: "insights" }, list.slice(0, cap || 6).map((i) => el("li", { class: i.tone }, [
    icon(i.tone === "good" ? "up" : i.tone === "warn" ? "alert" : "bulb"),
    el("div", {}, [el("b", { text: i.title }), el("p", { text: i.text }), SECTION_TAB[i.section] ? el("a", { href: "#analityka/" + SECTION_TAB[i.section], text: "Zobacz szczegóły" }) : null]),
  ])));
}

const LIVE_ROWS = [["posts", "posty"], ["comments", "komentarze"], ["reactions", "reakcje"], ["profiles", "nowe profile"], ["crashes", "awarie"], ["contentReports", "błędy w treści"]];
function live(l) {
  return panel("Na żywo", { note: l.note, cls: "live" }, [el("p", { class: "sum" }, [el("i", { class: "pulse" }), "Stan z " + when(l.generatedAt)]), el("h3", { text: "Ostatnie 30 minut" }), tiles(l.last30), el("h3", { text: "Dziś" }), tiles(l.today)]);
}

// ---------- Użytkownicy ----------

function audience() {
  const a = data.audience, pts = a.adoption.points;
  return [tiles(a.metrics),
    grid([
      breakdown(a.platforms), breakdown(a.versions),
      pts.length ? panel("Przechodzenie na nowe wersje", { wide: true, note: a.adoption.note, reliability: a.adoption.reliability }, timeChart({
        title: "Urządzenia według wersji", labels: pts.map((p) => day(p.date)), full: pts.map((p) => (a.adoption.bucket === "week" ? "Tydzień od " + day(p.date) : day(p.date, true))), kind: "bars", stacked: true, last: true,
        series: a.adoption.versions.map((v, i) => ({ name: v, color: i > 5 || /^inne/i.test(v) ? "var(--other)" : "var(--s" + (i + 1) + ")", values: pts.map((p) => p.values[i]) })),
      })) : null,
      breakdown(a.countries), breakdown(a.languages), breakdown(a.systems),
    ])];
}

// ---------- Powroty ----------

function retention() {
  const r = data.retention;
  return [tiles(r.stickiness),
    panel("Kto wraca w kolejnych tygodniach", { wide: true, note: r.note, reliability: r.reliability }, r.cohorts.length
      ? [el("p", { class: "sum", text: "Wiersz to urządzenia, które pierwszy raz otworzyły aplikację w danym tygodniu. Kolumny mówią, jaka ich część wróciła po tylu tygodniach." }), cohorts(r.cohorts, (w) => "od " + day(w)),
        r.cohorts.some((c) => c.initial) ? el("p", { class: "hint", text: "* Pierwszy tydzień liczenia: są w nim też osoby, które miały aplikację wcześniej." }) : null]
      : empty("Za wcześnie na powroty", "Pierwsze liczby pojawią się tydzień po rozpoczęciu zbierania.")),
    grid([r.consented.length ? panel("Osoby, które zgodziły się na statystyki", {}, tiles(r.consented)) : null, breakdown(r.features)])];
}

// ---------- Społeczność, moderacja, błędy w treści ----------

function community() {
  const c = data.community, m = data.moderation, r = data.contentReports;
  return [tiles(c.metrics),
    grid([
      fun(c.funnel), c.questions.length ? panel("Pytania i odpowiedzi", {}, tiles(c.questions)) : null,
      breakdown(c.species), breakdown(c.topics), breakdown(c.languages)]),
    el("h2", { class: "part", text: "Moderacja" }), tiles(m.metrics), grid([breakdown(m.reasons), breakdown(m.decisions)]),
    el("h2", { class: "part", text: "Błędy w treści" }), tiles(r.metrics), grid([
      breakdown(r.types),
      r.items.length ? panel("Najczęściej zgłaszane", {}, table(["Treść", "Zgłoszenia", "Otwarte"], r.items.map((i) => [i.key, i.count, i.open]))) : null,
      breakdown(r.languages), breakdown(r.versions)])];
}

// ---------- Awarie ----------

const short = (t) => String(t).replace(/^(?:[a-z]\w*\.)+/, "");
function stability() {
  const s = data.stability;
  return [tiles(s.metrics),
    panel("Przyczyny", { wide: true, note: s.note }, s.groups.length ? el("ul", { class: "crashes" }, s.groups.map((g) => el("li", {}, [
      el("b", { text: g.count + "×" }),
      el("div", {}, [el("strong", {}, [short(g.title), g.isNew ? el("span", { class: "tag warn", text: "Nowa" }) : null]), el("p", { text: g.place }), el("small", { text: g.versions.join(", ") + ", ostatnio " + ago(g.lastAt) })]),
    ]))) : empty("Brak awarii w tym okresie", "Nic nie trzeba robić.")),
    s.versions.length ? panel("Która wersja się wywraca", { wide: true }, table(["Wersja", "Awarie", "Starty", "Na 100 startów"], s.versions.map((v) => [v.label, v.crashes, v.starts, v.per100Starts]))) : null];
}

// ---------- Strona WWW ----------

function website() {
  const w = data.website, rows = (l, h) => table([h, "Wejścia", "App Store", "Android", "Klika"], l.map((x) => [x.label, x.views, x.appStore, x.play, x.clickRate == null ? "–" : num(x.clickRate) + "%"]));
  const site = ["siteViews", "storeClicks"].map((k) => data.series.items.find((x) => x.key === k)).filter((s) => s && s.values.some((v) => v != null));
  return [tiles(w.metrics), grid([
    ...site.map((s) => panel(s.label, { note: s.note, reliability: s.reliability }, seriesChart(s, 170).node)),
    fun(w.funnel), breakdown(w.referrers),
    w.pages.length ? panel("Podstrony", {}, rows(w.pages, "Adres")) : null,
    w.languages.length ? panel("Języki strony", {}, rows(w.languages, "Język")) : null])];
}

// ---------- Wzrost ----------

function growth() {
  const g = data.growth;
  return [tiles(g.metrics), grid([
    panel("Kampanie", { note: g.note }, g.campaigns.length ? table(["Kampania", "Kliknięcia", "Poprzednio", "Dziś", "Ostatnio"], g.campaigns.map((c) => [c.name, c.clicks, c.previous, c.today, c.lastDay ? day(c.lastDay) : "–"]))
      : empty("Brak kliknięć w kampanie", "Zrób link w zakładce Więcej i wstaw go do posta.", el("a", { class: "btn", href: "#wiecej/kampanie", text: "Zrób link" }))),
    fun(g.referral)]),
  data.features.metrics.length ? el("h2", { class: "part", text: "Funkcje, które widzi serwer" }) : null, tiles(data.features.metrics)];
}

// ---------- starsze raporty serwera: pełne listy, których nie ma w analityce zbiorczej ----------

const OLD = { uzytkownicy: ["starts", drawStarts], powroty: ["usage", drawUsage], awarie: ["crashes", drawCrashes], strona: ["site", drawSite] };
let oldTab = "", oldAt = 0;
function old() {
  Object.keys(OLD).forEach((t) => { $("old-" + OLD[t][0]).hidden = t !== tab; });
  $("old-notify").hidden = tab !== "strona";
  if (!OLD[tab] || (oldTab === tab && Date.now() - oldAt < 15000)) return;
  oldTab = tab; oldAt = Date.now();
  loadInto("old-" + OLD[tab][0], OLD[tab][0], null, OLD[tab][1], 4);
  if (tab === "strona") loadInto("old-notify", "notify", null, drawNotify, 2);
}
const system = (x) => (x === "ios" ? "iPhone / iPad" : x === "android" ? "Android" : x);
const mapText = (m) => Object.keys(m || {}).map((x) => system(x) + " " + m[x]).join(", ") || "0";
const facts = (rows) => el("dl", { class: "facts" }, rows.flatMap((r) => [el("dt", { text: r[0] }), el("dd", { text: r[1] })]));

function drawStarts(d) {
  const newest = d.days || [], today = newest[0] || { starts: 0, devices: 0, newDevices: 0, ios: 0, android: 0 }, c = d.consents || {}, days = newest.slice().reverse();
  $("old-starts").replaceChildren(el("h2", { class: "part", text: "Urządzenia, ostatnie 14 dni" }), grid([
    panel("Urządzenia dzień po dniu", { wide: true, reliability: "approx", note: "Start = pobranie konfiguracji przy otwarciu aplikacji (najwyżej raz na 5–15 minut). Urządzenie rozpoznajemy po skrócie adresu IP i opisu telefonu; samego adresu nie zapisujemy. Liczby są przybliżone: zmiana sieci (Wi-Fi / komórkowa) daje nowy wiersz, a dwa takie same telefony w jednej sieci dają jeden. iPhone nie podaje modelu, a Android podaje wersję aplikacji dopiero od 1.1. Dokładne instalacje pokazują sklepy." },
      days.length ? timeChart({ title: "Urządzenia", labels: days.map((x) => day(x.day)), full: days.map((x) => day(x.day, true)), kind: "bars", stacked: true, last: true, series: [{ name: "iPhone / iPad", color: PLATFORM.ios, values: days.map((x) => x.ios) }, { name: "Android", color: PLATFORM.android, values: days.map((x) => x.android) }] })
        : empty("Brak danych", "Liczenie zaczyna się od wdrożenia tej funkcji.")),
    panel("Podsumowanie", {}, facts([["Ostatni dzień", today.starts + " startów, " + today.devices + " urządzeń, nowych " + today.newDevices], ["Unikalne w 7 dni", num(d.devices7)], ["Unikalne w 30 dni", num(d.devices30)], ["Starty w 14 dni", num(days.reduce((a, x) => a + x.starts, 0))]])),
    panel("Zgody i konta", {}, facts([["Statystyki za zgodą, 30 dni", mapText(c.usage)], ["Powiadomienia włączone", mapText(c.push)], ["Profile w społeczności", num(c.profiles || 0)]])),
    days.length ? panel("Starty i nowe urządzenia", { wide: true }, table(["Dzień", "Starty", "Urządzenia", "Nowe", "iPhone / iPad", "Android"], newest.map((x) => [day(x.day), x.starts, x.devices, x.newDevices, x.ios, x.android]))) : null,
    (d.devices || []).length ? panel("Lista urządzeń z 30 dni (" + d.devices.length + ")", { wide: true }, table(["Urządzenie", "System", "Wersja / model", "Język", "Pierwszy raz", "Ostatnio", "Dni", "Starty"], d.devices.map((x) => [x.id, system(x.platform),
      x.platform === "ios" ? (x.version ? "build " + x.version : "–") : [x.version, x.model || "–", x.os].filter(Boolean).join(", "), x.lang || "–", day(x.firstDay), day(x.lastDay), x.days, x.starts]), "tight")) : null,
  ]));
}

function drawUsage(u) {
  const r = u.retention || { cohort: 0, d1: 0, d7: 0, d30: 0 }, f = Object.keys(u.features || {}).map((k) => ({ label: k, value: u.features[k] })).sort((a, b) => b.value - a.value);
  $("old-usage").replaceChildren(el("h2", { class: "part", text: "Za zgodą użytkowników, ostatnie 30 dni" }), grid([
    panel("Aktywni i powroty", { note: "Liczymy tylko osoby, które w aplikacji zgodziły się na statystyki. Prawdziwe liczby są większe.", reliability: "partial" }, facts([["Aktywni dziś", num(u.dau)], ["W 7 dni", num(u.wau)], ["W 30 dni", num(u.mau)], ["Systemy", mapText(u.platforms)],
      ["Nowi z 60 dni", num(r.cohort)], ["Wrócili po 1 dniu", pct(r.d1, r.cohort)], ["Wrócili po 7 dniach", pct(r.d7, r.cohort)], ["Wrócili po 30 dniach", pct(r.d30, r.cohort)]])),
    panel("Funkcje, liczba osób", {}, f.length ? ranking(f, {}) : empty("Brak danych", "Pojawią się, gdy ktoś zgodzi się na statystyki.")),
  ]));
}

function drawCrashes(d) {
  const g = d.groups || [];
  $("old-crashes").replaceChildren(el("h2", { class: "part", text: "Stosy wywołań z 30 dni (" + g.length + " " + plural(g.length, ["przyczyna", "przyczyny", "przyczyn"]) + ")" }), ...(g.length ? g.map((x) => el("article", { class: "item" }, [
    el("div", { class: "row between" }, [el("b", { text: x.count + "×, " + system(x.platform) + " " + x.version }), el("span", { class: "when", text: "ostatnio " + when(x.lastAt) })]),
    el("p", { class: "content", text: x.title }),
    el("details", {}, [el("summary", { text: "Pokaż stos wywołań" }), el("pre", { class: "stack", text: x.sample }),
      button([icon("copy"), "Kopiuj stos"], "btn", () => copy(x.title + "\n" + x.sample).then(() => toast("Skopiowano stos.")).catch(() => toast("Zaznacz tekst i skopiuj go ręcznie.", { error: true })))]),
  ])) : [empty("Brak awarii", "Nic nie trzeba robić.")]));
}

function drawSite(d) {
  const days = d.days || [], week = days.slice(0, 7), today = days[0] || {}, sum = (l, k) => l.reduce((a, x) => a + (x[k] || 0), 0);
  const rate = (c, p) => (p ? " (" + Math.round(100 * c / p) + "% odwiedzających)" : ""), active = days.filter((x) => x.views || x.appStore || x.play);
  const list = (t, l) => ((l || []).length ? panel(t, {}, ranking(l.map((x) => ({ label: x.name, value: x.count })), {})) : null);
  $("old-site").replaceChildren(el("h2", { class: "part", text: "tinypawsapp.com, ostatnie 30 dni" }), grid([
    panel("W skrócie", { wide: true, reliability: "approx", note: "Bez ciasteczek i bez zapisu adresu IP. Unikalny odwiedzający = skrót adresu i przeglądarki z solą zmienianą co dzień, więc „unikalne” liczymy na dzień (suma z kilku dni może liczyć tę samą osobę kilka razy). Roboty wyszukiwarek pomijamy. Kliknięcie „Android” = przycisk zapisu do testów albo link do Google Play. Instalacje z App Store pokazuje App Store Connect." }, facts([
      ["Dziś", (today.views || 0) + " wejść, " + (today.visitors || 0) + " unikalnych, App Store " + (today.appStore || 0) + ", Android " + (today.play || 0)],
      ["7 dni", sum(week, "views") + " wejść, " + sum(week, "visitors") + " unikalnych, App Store " + sum(week, "appStore") + rate(sum(week, "appStoreVisitors"), sum(week, "visitors")) + ", Android " + sum(week, "play") + rate(sum(week, "playVisitors"), sum(week, "visitors"))],
      ["30 dni", d.views30 + " wejść, " + d.visitors30 + " unikalnych, App Store " + d.appStore30 + ", Android " + d.play30]])),
    active.length ? panel("Dzień po dniu", { wide: true }, table(["Dzień", "Wejścia", "Unikalne", "App Store, kliknięcia / osoby", "Android, kliknięcia / osoby"], active.map((x) => [day(x.day), x.views, x.visitors, x.appStore + " / " + x.appStoreVisitors, x.play + " / " + x.playVisitors])))
      : empty("Brak danych", "Liczenie zaczyna się od włączenia licznika na stronie."),
    list("Najczęściej oglądane podstrony", d.pages), list("Skąd przychodzą", d.referrers), list("Języki strony", d.languages)]));
}

// „Daj znać, gdy ruszy”: kto czeka na e-mail o premierze. Adresy są tylko tutaj, po zalogowaniu na konto moderatora.
const WAITS = { ios_eu: "iPhone w Unii", android: "Android" };
function drawNotify(d) {
  const people = d.people || [], langs = {};
  people.forEach((p) => { langs[p.lang] = (langs[p.lang] || 0) + 1; });
  const mails = (kind) => [...new Set(people.filter((p) => p.kind === kind).map((p) => p.email))];
  const copyBtn = (kind) => { const l = mails(kind); return l.length ? button([icon("copy"), "Kopiuj adresy: " + WAITS[kind] + " (" + l.length + ")"], "btn", () => copy(l.join("\n")).then(() => toast("Skopiowano adresy.")).catch(() => toast("Zaznacz adresy i skopiuj je ręcznie.", { error: true }))) : null; };
  $("old-notify").replaceChildren(el("h2", { class: "part", text: "Czekają na e-mail o premierze" }), grid([
    panel("Zapisani na stronie (" + people.length + ")", { wide: true, note: "Zapis z okienka „Daj znać, gdy ruszy” na tinypawsapp.com. Obiecaliśmy jedną wiadomość po premierze, potem kasujemy adres (najpóźniej po 12 miesiącach). Wysyłaj pojedynczo albo w UDW, żeby nikt nie zobaczył cudzych adresów." },
      people.length ? [facts([["iPhone w Unii", num(d.iosEu)], ["Android", num(d.android)], ["Języki", Object.keys(langs).sort((a, b) => langs[b] - langs[a]).map((l) => l + " " + langs[l]).join(", ")]]),
        table(["Adres", "Czeka na", "Język", "Zapis"], people.map((p) => [p.email, WAITS[p.kind] || p.kind, p.lang, day(p.at.slice(0, 10), true)])),
        el("div", { class: "row" }, [copyBtn("ios_eu"), copyBtn("android")])]
        : empty("Nikt się jeszcze nie zapisał", "Okienko jest na stronie głównej i w poradnikach."))]));
}

// ---------- Dziś ----------

export function drawToday() {
  if ($("view-dzis").hidden) return;
  const d = data, field = $("today-field"), nums = $("today-numbers"), tips = $("today-insights");
  if (!d) {
    field.hidden = true;
    if (failed) {
      tips.hidden = true;
      nums.replaceChildren(failed.status === 404 ? el("p", { class: "hint", text: "Więcej liczb i automatyczne wnioski pojawią się po wdrożeniu nowej wersji serwera." }) : problem(failed, loadAnalytics));
    }
    return;
  }
  field.hidden = false;
  if (field.dataset.at !== d.live.generatedAt) {
    field.dataset.at = d.live.generatedAt;
    const all = d.live.hours.reduce((a, h) => a + h.total, 0);
    field.replaceChildren(meadow(d.live.hours, LIVE_ROWS), el("p", { class: "field-note", text: all ? "Każda kępka to godzina. W ostatniej dobie " + num(all) + " " + plural(all, ["zdarzenie", "zdarzenia", "zdarzeń"]) + " w społeczności." : "Każda kępka to godzina. Ostatnia doba była spokojna." }));
  }
  nums.replaceChildren(...[stale ? freshness() : null, tiles(d.live.today), el("p", { class: "hint", text: "Ostatnie 30 minut: " + d.live.last30.map((m) => m.label.toLowerCase() + " " + value(m)).join(", ") + "." })].filter(Boolean));
  const i = insights(d.insights, 4);
  tips.hidden = !i;
  if (i) tips.replaceChildren(el("h2", { text: "Co widać w liczbach" }), el("p", { class: "hint", text: "Wnioski liczone automatycznie, okres: " + DAYS[d.days] + "." }), i);
}
let liveAt = Date.now();
export function refreshLive() {
  if (!data || stale || Date.now() - liveAt < 55000) return;
  liveAt = Date.now();
  api("analytics/live").then((l) => {
    data.live = l;
    drawToday();
    const box = document.querySelector("#an-main .live");
    if (box) box.replaceWith(live(l));
  }).catch(() => { /* następna próba za minutę */ });
}

// ---------- filtry, eksport, podsumowanie ----------

function metricsOf(d) {
  return [["Przegląd", d.overview.metrics], ["Użytkownicy", d.audience.metrics], ["Powroty", d.retention.stickiness.concat(d.retention.consented)], ["Społeczność", d.community.metrics.concat(d.community.questions)], ["Moderacja", d.moderation.metrics],
    ["Błędy w treści", d.contentReports.metrics], ["Awarie", d.stability.metrics], ["Strona WWW", d.website.metrics], ["Wzrost", d.growth.metrics], ["Funkcje", d.features.metrics]];
}
const noData = () => toast("Liczby jeszcze się nie wczytały. Odśwież panel i spróbuj ponownie.", { error: true });
function csv() {
  if (!data) { noData(); return; }
  const d = data, rows = [[DEMO ? "DEMO, dane zmyślone" : "Małe Łapki", d.from + " do " + d.to, "system: " + d.platform], [], ["Część", "Liczba", "Wartość", "Poprzednio", "Zmiana %", "Jednostka", "Wiarygodność", "Co to znaczy"]];
  metricsOf(d).forEach(([name, list]) => list.forEach((m) => rows.push([name, m.label, m.value, m.previous, m.changePct, m.unit, (RELY[m.reliability] || [m.reliability])[0], m.note])));
  rows.push([], ["Dzień"].concat(d.series.items.map((s) => s.label)));
  d.series.days.forEach((x, i) => rows.push([x].concat(d.series.items.map((s) => s.values[i]))));
  rows.push([], ["Dzień tygodnia"].concat(Array.from({ length: 24 }, (_, h) => h + ":00")));
  d.heatmap.cells.forEach((r, i) => rows.push([d.heatmap.weekdays[i]].concat(r)));
  [d.audience.platforms, d.audience.versions, d.audience.languages, d.audience.countries, d.audience.systems, d.retention.features, d.community.species, d.community.topics, d.community.languages, d.moderation.reasons, d.moderation.decisions, d.contentReports.types, d.contentReports.languages, d.contentReports.versions, d.website.referrers]
    .forEach((b) => { rows.push([], [b.label, b.unit, "udział %"]); b.items.forEach((i) => rows.push([i.label, i.value, i.share])); });
  rows.push([], ["Kampania", "Kliknięcia", "Poprzednio", "Dziś", "Ostatnio"]);
  d.growth.campaigns.forEach((c) => rows.push([c.name, c.clicks, c.previous, c.today, c.lastDay]));
  saveCsv((DEMO ? "DEMO-" : "") + "male-lapki-" + d.from + "-" + d.to + (d.platform === "all" ? "" : "-" + d.platform) + ".csv", rows);
}
function summaryText() {
  const d = data, line = (m) => m.label + ": " + value(m) + (m.changePct != null ? " (" + (m.changePct > 0 ? "+" : "") + num(Math.round(m.changePct)) + "%)" : "");
  return (DEMO ? "DEMO, dane zmyślone\n" : "") + "Małe Łapki, " + day(d.from) + " – " + day(d.to) + "\n\n" + d.overview.metrics.slice(0, 12).map(line).join("\n") + (d.insights.length ? "\n\n" + d.insights.slice(0, 3).map((i) => i.title + ". " + i.text).join("\n") : "");
}
function share() {
  if (!data) { noData(); return; }
  sheet("Podsumowanie", (box, close) => {
    const text = summaryText();
    box.append(el("pre", { class: "summary", text }), el("div", { class: "row end" }, [
      button([icon("print"), "Drukuj albo PDF"], "btn", () => { close(); location.hash = "#analityka/" + tab; setTimeout(() => print(), 400); }),
      button([icon("copy"), "Kopiuj"], "btn", () => copy(text).then(() => { close(); toast("Skopiowano podsumowanie."); }).catch(() => toast("Zaznacz tekst i skopiuj go ręcznie.", { error: true }))),
      navigator.share ? button([icon("share"), "Udostępnij"], "btn primary", () => navigator.share({ text }).then(close).catch(() => {})) : null,
    ]));
  });
}

export function setup() {
  const seg = (name, list, key) => el("div", { class: "seg", role: "group", "aria-label": name }, list.map(([v, t]) => button(t, "", (ev) => {
    if (filter[key] === v) return;
    filter[key] = v;
    ev.currentTarget.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === ev.currentTarget)));
    loadAnalytics();
  }, { "aria-pressed": String(filter[key] === v) })));
  $("an-filters").append(
    seg("Okres", [[7, "7 dni"], [28, "28 dni"], [90, "90 dni"], [365, "Rok"], [0, "Całość"]], "days"),
    seg("System", [["all", "Wszystkie"], ["ios", "iOS"], ["android", "Android"]], "platform"),
    el("div", { class: "tools" }, [button([icon("csv"), "CSV"], "btn", csv), button([icon("share"), "Podsumowanie"], "btn", share)]));
}
export const actions = { csv, share };
