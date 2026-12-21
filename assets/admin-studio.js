/* Panel Łąka: „Centrum” na ekranie Dziś. Dane z jednego zapytania studio/overview:
   RevenueCat (użytkownicy i pieniądze), App Store (opinie), Google Play (awarie), stan źródeł i liczby z serwera na żywo.
   Każde źródło może być null albo mieć ok=false. Wtedy mówimy to wprost, reszta działa dalej. */
import { $, el, api, icon, button, num, ago, plural, offline } from "./admin-core.js";

const EVERY = 60000;
let data = null, failed = null, busy = false, at = 0, timer = 0;

// ---------- liczby ----------

/** „P28D” → „28 dni”. Pusty albo nieznany okres → pusty napis (nie zgadujemy). */
function periodName(p) {
  const m = /^P(\d+)([DWMY])$/.exec(p || "");
  if (!m) return "";
  const n = Number(m[1]);
  return n + " " + plural(n, { D: ["dzień", "dni", "dni"], W: ["tydzień", "tygodnie", "tygodni"], M: ["miesiąc", "miesiące", "miesięcy"], Y: ["rok", "lata", "lat"] }[m[2]]);
}
function money(m) {
  if (!m || m.value == null) return null;
  const v = m.value;
  const cur = { "$": "USD", "€": "EUR", "£": "GBP", "zł": "PLN" }[m.unit] || (/^[A-Z]{3}$/.test(m.unit || "") ? m.unit : "");
  if (cur) { const n = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: v >= 1000 ? 0 : 2, maximumFractionDigits: v >= 1000 ? 0 : 2 }).format(v); return cur === "USD" ? "$" + n : cur === "EUR" ? n + " €" : cur === "PLN" ? n + " zł" : n + " " + cur; }
  return num(Math.round(v * 100) / 100);
}
const count = (m) => (m && m.value != null ? num(Math.round(m.value)) : null);
const pick = (id) => ((data && data.revenuecat && data.revenuecat.metrics) || []).find((m) => m.id === id);
const rate = (v) => (v == null ? null : new Intl.NumberFormat("pl-PL", { maximumFractionDigits: v < 0.01 ? 2 : 1 }).format(v * 100) + "%");

// ---------- elementy ----------

function tile(label, value, note) {
  return el("div", { class: "stile" + (value == null ? " none" : "") }, [
    el("span", { class: "stile-label", text: label }),
    el("b", { text: value == null ? "brak danych" : value }),
    el("small", { text: note }),
  ]);
}
function section(title, lead, body, extra) {
  return el("section", { class: "panel cc-sec" }, [
    el("div", { class: "panel-head" }, [el("h2", { text: title })].concat(extra ? [extra] : [])),
    lead ? el("p", { class: "hint", text: lead }) : null,
    body,
  ].filter(Boolean));
}
const stars = (n) => el("span", { class: "stars", role: "img", "aria-label": n + " na 5 gwiazdek" }, [el("span", { "aria-hidden": "true", text: "★".repeat(n) + "☆".repeat(Math.max(0, 5 - n)) })]);
const fine = (text) => el("p", { class: "cc-empty", text });

/** Błąd źródła zwykłymi słowami. */
function plainError(s) {
  const e = String(s.error || "");
  if (!e) return "nie odpowiada";
  if (/brak klucza|no key|not configured|missing|nie skonfig/i.test(e)) return "jeszcze nie podłączone";
  if (/401|403|unauthor|forbidden|denied|permission/i.test(e)) return "klucz nie ma dostępu";
  if (/timeout|timed out|connect|unreachable/i.test(e)) return "nie odpowiada";
  if (/429|limit/i.test(e)) return "za dużo zapytań, spróbuj za chwilę";
  if (/5\d\d/.test(e)) return "po drugiej stronie jest awaria";
  return e.length > 70 ? e.slice(0, 67) + "…" : e;
}

// ---------- części ekranu ----------

function money4() {
  const nw = pick("new_customers"), sub = pick("active_subscriptions"), mrr = pick("mrr"), rev = pick("revenue");
  const nameWith = (name, m) => { const p = periodName(m && m.period); return p ? name + " (" + p + ")" : name; };
  return el("div", { class: "stiles" }, [
    tile(nameWith("Nowi użytkownicy", nw), count(nw), "Tyle osób pierwszy raz otworzyło aplikację " + (periodName(nw && nw.period) ? "(okres: " + periodName(nw.period) + ")" : "w tym okresie") + "."),
    tile("Płacący teraz", count(sub), "Osoby, które mają opłaconą subskrypcję Plus w tej chwili."),
    tile("Miesięczny przychód (MRR)", money(mrr), "Tyle wpływa co miesiąc, jeśli wszyscy płacący zostaną."),
    tile(nameWith("Przychód", rev), money(rev), periodName(rev && rev.period) ? "Suma wpłat w okresie: " + periodName(rev.period) + "." : "Suma wpłat w tym okresie."),
  ]);
}

function trialLine() {
  const t = pick("active_trials");
  return t && t.value != null ? el("p", { class: "hint", text: "Wersje próbne w tej chwili: " + count(t) + ". Aktywni użytkownicy: " + (count(pick("active_users")) || "brak danych") + "." }) : null;
}

function today() {
  const l = data.live;
  if (!l) return section("Dziś w aplikacji", "", fine("Liczby z serwera na żywo nie wczytały się. Spróbuj odświeżyć."));
  const t = (l.today || []).slice(0, 6);
  const h = l.hours || [];
  const sum = (k) => h.reduce((a, x) => a + (x[k] || 0), 0);
  const rows = t.map((m) => [m.label, m.value == null ? "brak danych" : num(m.value)])
    .concat([["Awarie (ostatnia doba)", num(sum("crashes"))], ["Zgłoszenia od użytkowników (ostatnia doba)", num(sum("contentReports"))]]);
  return section("Dziś w aplikacji", "Co się dzieje teraz, na żywo z naszego serwera.",
    el("dl", { class: "facts cc-facts" }, rows.flatMap((r) => [el("dt", { text: r[0] }), el("dd", { text: r[1] })])));
}

function reviews() {
  const a = data.appStore;
  if (!a) return section("Opinie z App Store", "", fine("Nie udało się pobrać danych z App Store. Szczegóły w „Źródłach danych” niżej."));
  const list = (a.reviews || []).slice(0, 5);
  const head = [];
  if (a.averageRating != null) head.push(el("p", { class: "cc-avg" }, [el("b", { text: new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 }).format(a.averageRating) }), " na 5, ze " + num(a.reviews.length) + " " + plural(a.reviews.length, ["ostatniej opinii", "ostatnich opinii", "ostatnich opinii"])]));
  if (a.downloadsYesterday != null) head.push(el("p", { class: "hint", text: "Pobrania wczoraj: " + num(a.downloadsYesterday) + "." }));
  const body = list.length ? list.map((r) => el("article", { class: "cc-review" }, [
    el("div", { class: "cc-review-top" }, [stars(r.rating), el("small", { text: [r.territory, r.createdDate ? new Date(r.createdDate).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" }) : ""].filter(Boolean).join(" · ") })]),
    r.title ? el("b", { text: r.title }) : null,
    r.body ? el("p", { text: r.body }) : null,
  ].filter(Boolean))) : [fine("Nikt jeszcze nie wystawił opinii.")];
  return section("Opinie z App Store", "Co użytkownicy iPhone’a piszą o aplikacji.", el("div", { class: "cc-stack" }, head.concat(body)));
}

function android() {
  const p = data.play;
  const crash = p && rate(p.crashRate7d), anr = p && rate(p.anrRate7d);
  if (!p || (crash == null && anr == null)) {
    return section("Android (Google Play)", "", fine("Za mało danych. Android jest jeszcze w teście zamkniętym i Google nie ma z czego policzyć awarii. To normalne."));
  }
  return section("Android (Google Play)", "Jak często aplikacja psuje się na telefonach z Androidem. Średnia z ostatnich 7 dni, im mniej, tym lepiej.",
    el("dl", { class: "facts cc-facts" }, [
      el("dt", { text: "Awarie (wyłączenie aplikacji)" }), el("dd", { text: crash == null ? "brak danych" : crash + " użytkowników" }),
      el("dt", { text: "Zawieszenia (ANR)" }), el("dd", { text: anr == null ? "brak danych" : anr + " użytkowników" }),
    ]));
}

function sources() {
  const list = data.sources || [];
  return el("section", { class: "cc-sources", "aria-label": "Źródła danych" }, [
    el("h2", { text: "Źródła danych" }),
    el("ul", {}, list.map((s) => el("li", {}, [
      el("i", { class: "dot " + (s.ok ? "ok" : "bad"), role: "img", "aria-label": s.ok ? "działa" : "nie działa" }),
      el("span", {}, [el("b", { text: s.label }), s.ok ? "" : el("small", { text: " – " + plainError(s) })]),
    ]))),
  ]);
}

// ---------- rysowanie i wczytywanie ----------

function draw() {
  const box = $("studio");
  if (!box) return;
  if (!data) {
    box.replaceChildren(el("section", { class: "panel cc-sec" }, [
      el("div", { class: "panel-head" }, [el("h2", { text: "Centrum" })]),
      failed ? fine(failed.status === 404 ? "Serwer nie ma jeszcze ekranu Centrum. Pojawi się po wdrożeniu nowej wersji serwera." : offline(failed) ? "Brak połączenia z internetem. Spróbuj, gdy wróci zasięg." : "Nie udało się wczytać liczb. Spróbuj odświeżyć.") : el("div", { class: "skel" }, [el("i"), el("i")]),
      failed ? button([icon("refresh"), "Spróbuj ponownie"], "btn", () => load(true)) : null,
    ].filter(Boolean)));
    return;
  }
  const stamp = el("p", { class: "cc-stamp" }, [
    el("span", { text: "Stan z " + ago(data.generatedAt) + (failed ? ", odświeżenie się nie udało" : "") }),
    button([icon("refresh"), "Odśwież"], "btn", () => load(true), Object.assign({ id: "studio-refresh" }, busy ? { "aria-busy": "true" } : {})),
  ]);
  box.replaceChildren(
    el("div", { class: "cc-head" }, [el("h2", { text: "Pieniądze i użytkownicy" }), stamp]),
    money4(), trialLine(),
    el("div", { class: "cc-grid" }, [today(), reviews(), android()]),
    sources(),
  );
}

export function load(byHand) {
  if (busy) return Promise.resolve();
  busy = true;
  at = Date.now();
  if (byHand) draw();
  return api("studio/overview").then((d) => { data = d; failed = null; }).catch((e) => { failed = e; }).finally(() => { busy = false; draw(); });
}
/** Wołane przy wejściu na Dziś i przy odświeżeniu całego panelu. */
export function show() { if (!data || Date.now() - at > 20000) return load(false); draw(); return Promise.resolve(); }

/** Co minutę odświeża, ale tylko gdy Dziś jest na ekranie i karta nie jest w tle. */
export function start() {
  if (timer) return;
  timer = setInterval(() => {
    if (document.visibilityState !== "visible" || $("view-dzis").hidden || $("panel").hidden) return;
    load(false);
  }, EVERY);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && !$("view-dzis").hidden && Date.now() - at > EVERY) load(false); });
}
