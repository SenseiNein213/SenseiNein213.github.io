/* Panel Łąka (mysticapp.pl/admin): powłoka. Logowanie, nawigacja, ekran Dziś, skróty, paleta poleceń, aplikacja na telefonie.
   Części: admin-core.js (sesja, API, okna), admin-charts.js (wykresy), admin-analytics.js, admin-people.js, admin-content.js, admin-demo.js (tylko ?demo=1).
   Adresy: #sekcja albo #sekcja/zakładka, więc działa „wstecz” i linki z powiadomień. */
import { $, all, el, api, session, setSession, loadSession, sessionFrom, linkEmail, keep, firebase, whenSessionEnds, offline, apiError, toast, sheet, ask, say, flush, icon, button, num, ago, plural, calm, DEMO, copy } from "./admin-core.js";
import * as people from "./admin-people.js";
import * as content from "./admin-content.js";
import * as notices from "./admin-notices.js";
import * as numbers from "./admin-analytics.js";
import * as studio from "./admin-studio.js";
import * as shelters from "./admin-fundacje.js";
import { hideTip } from "./admin-charts.js";

const NAV = [
  { id: "dzis", name: "Dziś", icon: "sun", tabs: [] },
  { id: "analityka", name: "Liczby", icon: "chart", tabs: [["przeglad", "Przegląd"], ["uzytkownicy", "Użytkownicy"], ["powroty", "Powroty"], ["ruch", "Społeczność"], ["awarie", "Awarie"], ["strona", "Strona WWW"], ["wzrost", "Wzrost"]] },
  { id: "spolecznosc", name: "Społeczność", icon: "people", tabs: [["zgloszenia", "Zgłoszenia"], ["odwolania", "Odwołania"], ["konta", "Konta"], ["zablokowani", "Zablokowani"], ["odznaki", "Odznaki"], ["przychodnie", "Przychodnie"], ["temat", "Temat"], ["galeria", "Galeria"], ["dziennik", "Dziennik"]] },
  { id: "tresci", name: "Treści", icon: "doc", tabs: [["bledy", "Błędy od użytkowników"], ["teksty", "Poprawki tekstów"], ["normy", "Normy i pokarmy"], ["ustawienia", "Ustawienia aplikacji"], ["ogloszenia", "Ogłoszenia"], ["historia", "Historia zmian"]] },
  { id: "wiecej", name: "Więcej", icon: "more", tabs: [["panel", "Panel"], ["fundacje", "Fundacje"], ["kampanie", "Linki kampanii"]] },
];
/** Adresy sprzed przebudowy (zakładki w przeglądarce, stare linki). */
const OLD = { start: "dzis", moderacja: "spolecznosc/zgloszenia", "moderacja/queue": "spolecznosc/zgloszenia", "moderacja/appeals": "spolecznosc/odwolania", "moderacja/bans": "spolecznosc/zablokowani", "moderacja/log": "spolecznosc/dziennik",
  konta: "spolecznosc/konta", weterynarze: "spolecznosc/odznaki", "weterynarze/badges": "spolecznosc/odznaki", "weterynarze/vets": "spolecznosc/przychodnie", "tresci/reports": "tresci/bledy", "tresci/texts": "tresci/teksty", "tresci/data": "tresci/normy",
  aplikacja: "tresci/ustawienia", "aplikacja/config": "tresci/ustawienia", "aplikacja/weekly": "spolecznosc/temat", "aplikacja/campaign": "wiecej/kampanie", "aplikacja/history": "tresci/historia", statystyki: "analityka", "statystyki/analytics": "analityka/uzytkownicy", "statystyki/health": "analityka/awarie", "statystyki/site": "analityka/strona" };

/** Co może czekać na decyzję: zakładka, odmiana, ikona. */
const TODO = [
  ["zgloszenia", "spolecznosc", ["zgłoszenie do sprawdzenia", "zgłoszenia do sprawdzenia", "zgłoszeń do sprawdzenia"], "flag"],
  ["odwolania", "spolecznosc", ["odwołanie od decyzji", "odwołania od decyzji", "odwołań od decyzji"], "undo"],
  ["odznaki", "spolecznosc", ["wniosek o odznakę weterynarza", "wnioski o odznakę weterynarza", "wniosków o odznakę weterynarza"], "badge"],
  ["przychodnie", "spolecznosc", ["zgłoszona przychodnia lub opinia", "zgłoszone przychodnie lub opinie", "zgłoszonych przychodni lub opinii"], "badge"],
  ["bledy", "tresci", ["zgłoszony błąd w treści", "zgłoszone błędy w treści", "zgłoszonych błędów w treści"], "doc"],
  ["awarie", "analityka", ["awaria z ostatniej doby", "różne awarie z ostatniej doby", "różnych awarii z ostatniej doby"], "alert"],
];

// ---------- budowa menu ----------

const href = (s, t) => "#" + s + (t ? "/" + t : "");
const badge = (id) => el("b", { class: "count", "data-count": id });
function buildNav() {
  NAV.forEach((s) => {
    $("rail-links").append(el("a", { href: href(s.id), "data-nav": s.id }, [icon(s.icon), el("span", { text: s.name }), badge(s.id)]),
      ...(s.tabs.length ? [el("div", { class: "rail-sub", "data-sub-of": s.id }, s.tabs.map((t) => el("a", { href: href(s.id, t[0]), "data-tab": s.id + "/" + t[0] }, [el("span", { text: t[1] }), badge(t[0])])))] : []));
    $("bar").append(el("a", { href: href(s.id), "data-nav": s.id }, [icon(s.icon), el("span", { text: s.name }), badge(s.id)]));
    if (s.tabs.length) $("tabs-" + s.id).append(...s.tabs.map((t) => el("a", { href: href(s.id, t[0]), "data-tab": s.id + "/" + t[0] }, [t[1], badge(t[0])])));
  });
}

// ---------- nawigacja ----------

const LEAD = { zgloszenia: "Sprawdzaj w ciągu 24 godzin. Autor dostaje uzasadnienie, a zgłaszający wynik.", odwolania: "Uwzględnienie odwołania cofa decyzję.", konta: "Osoby z profilem w społeczności. Dotknij konta, żeby nadać rangę albo zablokować.",
  zablokowani: "Kto nie może teraz pisać i dlaczego.", odznaki: "Wnioski o odznakę zweryfikowanego weterynarza.", przychodnie: "Zgłoszone przychodnie i opinie o nich.", temat: "Karta na Dziś i na górze Społeczności. Jeden temat naraz, następny można zaplanować.", galeria: "Zdjęcia z tematu do pokazania na stronie i na fanpage'u. Przegląd raz w tygodniu.", dziennik: "Wszystkie decyzje moderatorów.",
  bledy: "Co użytkownicy uznali za błąd w poradach i normach.", teksty: "Poprawki docierają do telefonów bez nowej wersji aplikacji.", normy: "Poprawki docierają do telefonów bez nowej wersji aplikacji.", ustawienia: "Aplikacje pobierają zmiany przy otwarciu, w ciągu kilku minut.", ogloszenia: "Jednorazowe ogłoszenia z obrazem dla telefonów z 1.3 i nowszych.", historia: "Każdą zmianę ustawień i treści można cofnąć.", fundacje: "Panele dla fundacji i zaproszenia do nich.", kampanie: "Link do posta, plakatu czy wydarzenia w sklepie." };

const lastTab = {}; // sekcja → ostatnio otwarta zakładka
let here = ["", ""];
const places = new Map(); // przewinięcie każdej zakładki

function route() {
  const raw = location.hash.slice(1), to = OLD[raw] || raw, parts = to.split("/");
  const s = NAV.find((x) => x.id === parts[0]) || NAV[0];
  const want = (s.tabs.find((t) => t[0] === parts[1]) || s.tabs.find((t) => t[0] === lastTab[s.id]) || s.tabs[0] || [""])[0];
  if (to !== raw || (s.tabs.length && !parts[1])) history.replaceState(null, "", location.pathname + location.search + href(s.id, want));
  if (here[0] === s.id && here[1] === want) return;
  hideTip();
  places.set(here.join("/"), scrollY);
  const paint = () => {
    here = [s.id, want];
    lastTab[s.id] = want;
    all("[data-view]").forEach((v) => { v.hidden = v.dataset.view !== s.id; });
    all("[data-pane]", $("view-" + s.id)).forEach((p) => { p.hidden = p.dataset.pane !== want; });
    all("[data-nav]").forEach((a) => (a.dataset.nav === s.id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    all("[data-tab]").forEach((a) => (a.dataset.tab === s.id + "/" + want ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    all("[data-sub-of]").forEach((d) => { d.hidden = d.dataset.subOf !== s.id; });
    const name = (s.tabs.find((t) => t[0] === want) || [])[1];
    $("title").textContent = s.id === "dzis" ? hello() : s.id === "analityka" ? "Liczby" + (want === "przeglad" ? "" : ": " + name.toLowerCase().replace("www", "WWW")) : want === "panel" ? "Więcej" : name;
    $("subtitle").textContent = s.id === "dzis" ? new Date().toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" }) : LEAD[want] || "";
    document.title = (DEMO ? "DEMO: " : "") + (name || s.name) + ", Łąka";
    if (session) open(s.id, want);
    const on = document.querySelector("#tabs-" + s.id + " [aria-current]");
    if (on) on.parentNode.scrollLeft = on.offsetLeft - (on.parentNode.clientWidth - on.offsetWidth) / 2;
    scrollTo(0, places.get(here.join("/")) || 0);
  };
  if (document.startViewTransition && !calm() && here[0] && document.visibilityState === "visible") {
    const was = NAV.findIndex((x) => x.id === here[0]), now = NAV.indexOf(s), tabsWere = s.tabs.findIndex((t) => t[0] === here[1]), tabsNow = s.tabs.findIndex((t) => t[0] === want);
    document.documentElement.dataset.way = (was === now ? tabsNow < tabsWere : now < was) ? "back" : "next";
    document.startViewTransition(paint);
  } else paint();
}

function hello() { const h = new Date().getHours(); return h >= 18 || h < 5 ? "Dobry wieczór" : "Dzień dobry"; }

/** Dane danej zakładki: wczytujemy, gdy ktoś ją otwiera, i przy odświeżeniu. */
const LOAD = {
  "spolecznosc/konta": () => (people.accountsLoaded() > 20 ? null : people.loadAccounts(false)), // dłuższej, doczytanej listy nie zwijamy
  "spolecznosc/dziennik": people.loadLog, "tresci/teksty": content.loadContent, "tresci/normy": content.loadContent, "tresci/ustawienia": content.loadConfig, "tresci/historia": content.loadHistory, "tresci/ogloszenia": notices.load, "wiecej/kampanie": content.loadCampaigns, "wiecej/fundacje": shelters.load,
};
function open(section, tab) {
  if (section === "analityka") numbers.showTab(tab);
  else if (section === "dzis") { numbers.drawToday(); studio.show(); }
  const f = LOAD[section + "/" + tab];
  if (f) f();
}

// ---------- Dziś: co czeka ----------

const waits = {}, first = {}; // waits bez wpisu = tej części jeszcze nie znamy
let settled = false, queueError = "";
/** Duży napis na Dziś. „Nic nie czeka” mówimy tylko wtedy, gdy naprawdę wszystko się wczytało. */
function headline() {
  const total = TODO.reduce((a, t) => a + (waits[t[0]] || 0), 0);
  const known = ["zgloszenia", "odwolania", "odznaki", "przychodnie", "bledy"].every((x) => x in waits);
  $("today-state").textContent = total ? plural(total, ["Czeka", "Czekają", "Czeka"]) + " na Ciebie " + total + " " + plural(total, ["sprawa", "sprawy", "spraw"])
    : queueError || (known ? "Nic na Ciebie nie czeka" : settled ? "Nic pilnego, ale nie wszystko się wczytało" : "Sprawdzam, co czeka…");
}
function wait(name, n, oldest) {
  waits[name] = n || 0;
  first[name] = oldest || "";
  const set = (id, v) => all('[data-count="' + id + '"]').forEach((c) => { c.textContent = v ? String(v) : ""; });
  set(name, name === "zablokowani" ? 0 : waits[name]);
  const items = TODO.filter((t) => waits[t[0]]);
  ["spolecznosc", "tresci", "analityka"].forEach((s) => set(s, TODO.reduce((a, t) => a + (t[1] === s ? waits[t[0]] || 0 : 0), 0)));
  const total = items.reduce((a, t) => a + waits[t[0]], 0);
  set("dzis", 0);
  headline();
  $("todo").replaceChildren(...items.map((t) => el("a", { href: href(t[1], t[0]), class: "todo-row" }, [icon(t[3]), el("span", {}, [el("b", { text: waits[t[0]] + " " + plural(waits[t[0]], t[2]) }), first[t[0]] ? el("small", { text: (overdue(t[0]) ? "Po terminie 24 godzin, najstarsze " : t[0] === "awarie" ? "Ostatnio " : "Najstarsze ") + ago(first[t[0]]), class: overdue(t[0]) ? "late" : "" }) : null]), icon("next", "go")])));
  if (!DEMO && navigator.setAppBadge) (total ? navigator.setAppBadge(total) : navigator.clearAppBadge()).catch(() => {});
}
/** Obietnica z regulaminu: zgłoszenia i odwołania sprawdzamy w 24 godziny. */
const overdue = (name) => /^(zgloszenia|odwolania)$/.test(name) && Date.now() - new Date(first[name]).getTime() > 86400000;

function drawStats(s) {
  content.drawWeekly(s.weekly);
  const rows = [["Posty dziś", s.postsToday], ["Komentarze dziś", s.commentsToday], ["Wszystkie posty", s.posts], ["Profile", s.users], ["Zablokowani", s.activeBans], ["Zdjęcia na dysku", num(s.mediaMb) + " MB" + (s.mediaFiles != null ? ", " + num(s.mediaFiles) + " " + plural(s.mediaFiles, ["plik", "pliki", "plików"]) : "")]];
  $("today-community").replaceChildren(...rows.map((r) => el("div", {}, [el("dt", { text: r[0] }), el("dd", { text: typeof r[1] === "number" ? num(r[1]) : r[1] })])));
}
/** Awarie, które zdarzyły się w ostatniej dobie. Pełna lista jest w Analityce. */
function loadCrashes() {
  return api("crashes").then((d) => {
    const g = (d.groups || []).filter((x) => Date.now() - new Date(x.lastAt).getTime() < 86400000);
    wait("awarie", g.length, g.map((x) => x.lastAt).sort().pop());
  }).catch(() => { /* lista awarii ma własny komunikat w Analityce */ });
}

// ---------- wczytywanie całości ----------

function show(view) {
  ["loading", "login", "denied", "panel"].forEach((v) => { $(v).hidden = v !== view; });
  $("gates").hidden = view === "panel";
  if (session) $("who-email").textContent = session.email || "";
}
let busy = false, lastRefresh = 0;
function refresh(byHand) {
  if (!session || busy) return Promise.resolve();
  busy = true;
  lastRefresh = Date.now();
  $("refresh").setAttribute("aria-busy", "true");
  const jobs = [people.loadQueues(), numbers.loadAnalytics(), loadCrashes(), people.loadClaims(), people.loadPlaces(), content.loadReports(), content.loadConfig()];
  if (here[0] === "dzis") jobs.push(studio.load(false));
  if (byHand && here[0] !== "analityka" && here[0] !== "dzis") open(here[0], here[1]);
  return jobs[0].then(() => { queueError = ""; show("panel"); setOnline(true); }).catch((e) => {
    if (e.status === 403) { ended("denied"); return; }
    if (e.message === "SESSION_EXPIRED" || e.message === "NO_SESSION" || e.status === 401) return; // obsłużone w ended()
    show("panel");
    queueError = offline(e) ? "Nie ma połączenia z serwerem" : "Nie udało się wczytać zgłoszeń";
    setOnline(!offline(e));
    if (byHand) toast(apiError(e), { error: true });
  }).then(() => Promise.allSettled(jobs)).then(() => { busy = false; settled = true; headline(); $("refresh").removeAttribute("aria-busy"); });
}
function setOnline(yes) {
  $("offline").hidden = yes;
  const p = keep.get(), last = p && Object.values(p.parts).map((x) => x.at).sort().pop();
  $("offline-text").textContent = "Brak połączenia." + (last ? " Ostatnie liczby wczytano " + ago(last) + "." : "") + " Decyzje zapiszesz, gdy wróci internet.";
}
function ended(why) {
  if (why === "denied") { show("denied"); $("denied-uid").textContent = (session && session.uid) || ""; return; }
  if (!session) return;
  setSession(null);
  show("login");
  say("login-msg", "Sesja wygasła. Zaloguj się ponownie.", true);
}
async function byHand() {
  const open = content.unsaved();
  if (open.length && !(await ask({ title: "Odświeżyć i porzucić zmiany?", text: "W formularzu są zmiany, których nie zapisano.", ok: "Porzuć zmiany", danger: true }))) return;
  content.dropDrafts();
  return refresh(true);
}

// ---------- logowanie ----------

function enter(j) { sessionFrom(j); $("password").value = ""; say("login-msg", ""); show("loading"); refresh(); open(here[0], here[1]); }
function loginError(code) {
  if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(code)) return "Zły e-mail albo hasło. Jeśli logujesz się w aplikacji przez Google, najpierw ustaw hasło linkiem poniżej.";
  if (/TOO_MANY_ATTEMPTS/.test(code)) return "Za dużo prób. Spróbuj za kilka minut.";
  if (/USER_DISABLED/.test(code)) return "To konto jest wyłączone.";
  if (/fetch|network|load failed/i.test(code)) return "Nie ma połączenia z internetem.";
  return "Nie udało się zalogować (" + code + ").";
}
const typedEmail = () => { const v = $("email").value.trim(); if (!v) { say("login-msg", "Najpierw wpisz adres e-mail.", true); $("email").focus(); } return v; };

function setupLogin() {
  $("login-form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    say("login-msg", "Loguję…");
    firebase("accounts:signInWithPassword", { email: $("email").value.trim(), password: $("password").value, returnSecureToken: true }).then(enter).catch((e) => say("login-msg", loginError(e.message), true));
  });
  // link z e-maila: bez hasła, jednorazowy, ważny krótko
  $("email-link").addEventListener("click", () => {
    const email = typedEmail();
    if (!email) return;
    linkEmail.set(email);
    firebase("accounts:sendOobCode", { requestType: "EMAIL_SIGNIN", email, continueUrl: location.origin + location.pathname, canHandleCodeInApp: true })
      .then(() => say("login-msg", "Wysłaliśmy link na " + email + ". Otwórz go na tym urządzeniu."))
      .catch((e) => say("login-msg", /OPERATION_NOT_ALLOWED/.test(e.message) ? "Logowanie linkiem nie jest włączone w Firebase (Authentication → E-mail/hasło → Link e-mail)." : loginError(e.message), true));
  });
  $("reset").addEventListener("click", () => {
    const email = typedEmail();
    if (!email) return;
    firebase("accounts:sendOobCode", { requestType: "PASSWORD_RESET", email })
      .then(() => say("login-msg", "Wysłaliśmy link na " + email + ". Ustaw hasło i wróć tutaj."))
      .catch(() => say("login-msg", "Wysłaliśmy link, jeśli to konto istnieje. Sprawdź skrzynkę (także spam)."));
  });
  ["logout", "denied-logout", "logout-2"].forEach((id) => $(id).addEventListener("click", async () => {
    if (DEMO) { location.href = location.pathname; return; }
    const open = content.unsaved();
    if (id !== "denied-logout" && !(await ask({ title: "Wylogować?", text: (open.length ? "Niezapisane zmiany w formularzach przepadną. " : "") + "Zapamiętane na tym urządzeniu liczby też znikną.", ok: "Wyloguj" }))) return;
    await flush(); // wstrzymane decyzje jeszcze wychodzą
    keep.clear();
    setSession(null);
    if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
    location.reload(); // po wylogowaniu na stronie nie zostają dane kont
  }));
}
function finishEmailLink() {
  const q = new URLSearchParams(location.search);
  if (DEMO || q.get("mode") !== "signIn" || !q.get("oobCode")) return false;
  const code = q.get("oobCode");
  let email = linkEmail.get();
  history.replaceState(null, "", location.pathname);
  if (!email) email = prompt("Podaj adres e-mail, na który wysłano link:");
  if (!email) return false;
  show("login");
  say("login-msg", "Loguję…");
  firebase("accounts:signInWithEmailLink", { email, oobCode: code }).then((j) => { linkEmail.set(null); enter(j); }).catch((e) => say("login-msg", "Link wygasł albo był już użyty, wyślij nowy. (" + e.message + ")", true));
  return true;
}

// ---------- paleta poleceń ----------

const plain = (t) => t.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "");
function commands() {
  const list = NAV.flatMap((s) => (s.tabs.length ? s.tabs.map((t) => ({ text: t[1], sub: s.name, icon: s.icon, run: () => { location.hash = href(s.id, t[0]); } })) : [{ text: s.name, sub: "Ekran", icon: s.icon, run: () => { location.hash = href(s.id); } }]));
  return list.concat([
    { text: "Odśwież wszystko", sub: "R", icon: "refresh", run: byHand }, { text: "Zapisz analitykę do CSV", sub: "Analityka", icon: "csv", run: numbers.actions.csv }, { text: "Podsumowanie do wysłania lub druku", sub: "Analityka", icon: "share", run: numbers.actions.share },
    { text: "Skróty klawiszowe", sub: "?", icon: "info", run: shortcuts }, { text: "Wyloguj", sub: "Panel", icon: "out", run: () => $("logout").click() },
    { text: "Kopiuj adres panelu", sub: "Panel", icon: "copy", run: () => copy(location.origin + location.pathname).then(() => toast("Skopiowano adres.")).catch(() => {}) },
  ]);
}
function palette() {
  if (document.querySelector("dialog[open]") || $("panel").hidden) return;
  const d = el("dialog", { class: "palette", "aria-label": "Szukaj i polecenia" }), list = commands();
  const input = el("input", { type: "text", role: "combobox", "aria-expanded": "true", "aria-controls": "pal-list", "aria-autocomplete": "list", "aria-label": "Szukaj ekranu, polecenia albo konta", placeholder: "Dokąd idziemy? Wpisz ekran, polecenie albo nick", autocomplete: "off", spellcheck: "false" });
  const box = el("div", { id: "pal-list", role: "listbox", class: "pal-list", "aria-label": "Wyniki" });
  let hits = [], on = 0;
  const run = (i) => { const c = hits[i]; if (!c) return; d.close(); c.run(); };
  const mark = () => { [...box.children].forEach((n, i) => n.setAttribute("aria-selected", String(i === on))); const n = box.children[on]; if (n) { input.setAttribute("aria-activedescendant", n.id); n.scrollIntoView({ block: "nearest" }); } };
  const paint = () => {
    const q = plain(input.value.trim());
    hits = list.filter((c) => q.split(/\s+/).every((w) => plain(c.text + " " + c.sub).includes(w)));
    if (q) hits.push({ text: "Szukaj konta „" + input.value.trim() + "”", sub: "Konta", icon: "search", run: () => { const t = input.value.trim(); location.hash = "#spolecznosc/konta"; people.findAccount(t); } });
    on = 0;
    box.replaceChildren(...hits.map((c, i) => el("div", { role: "option", id: "pal-" + i, class: "pal-row", onclick: () => run(i), onpointermove: () => { if (on !== i) { on = i; mark(); } } }, [icon(c.icon), el("span", { text: c.text }), el("small", { text: c.sub })])));
    mark();
  };
  input.addEventListener("input", paint);
  input.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); on = (on + (ev.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; mark(); } else if (ev.key === "Enter") { ev.preventDefault(); run(on); }
  });
  d.append(el("div", { class: "pal-input" }, [icon("search"), input, button("Zamknij", "link", () => d.close())]), box);
  d.addEventListener("click", (ev) => { if (ev.target === d) d.close(); });
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  paint();
  d.showModal();
  input.focus();
}

// ---------- skróty klawiszowe ----------

const KEYS = [["Ctrl K", "szukaj i polecenia"], ["G, potem D A S T W", "Dziś, Analityka, Społeczność, Treści, Więcej"], ["R", "odśwież"], ["/", "szukaj konta"],
  ["J / K", "następna / poprzednia pozycja na liście"], ["Z", "zostaw, uwzględnij, załatwione"], ["U", "ukryj"], ["D", "usuń albo odrzuć"], ["B", "zablokuj autora"], ["O", "otwórz zdjęcie"], ["1–9", "w oknie decyzji: gotowe uzasadnienie"], ["Ctrl Enter", "w oknie decyzji: zatwierdź"]];
function shortcuts() { sheet("Skróty klawiszowe", (box) => box.append(el("dl", { class: "facts keys" }, KEYS.flatMap((k) => [el("dt", {}, k[0].split(" ").map((x) => (x.length > 6 || /^(potem|\/)$/.test(x) && k[0] !== "/" ? " " + x + " " : el("kbd", { text: x })))), el("dd", { text: k[1] })])))); }
let gAt = 0;
function items() { return all("article.item[tabindex]", $("tresc")).filter((n) => n.offsetParent); }
function current() { const a = document.activeElement && document.activeElement.closest("article.item[tabindex]"); return a || null; }
function step(by) { const l = items(); if (!l.length) return; const i = l.indexOf(current()), n = l[i < 0 ? 0 : Math.max(0, Math.min(l.length - 1, i + by))]; n.focus({ preventScroll: true }); n.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); }
function press(what) { const n = current() || items()[0]; if (!n) return false; const b = n.querySelector('[data-do="' + what + '"]'); if (!b) return false; const l = items(), i = l.indexOf(n); b.click(); if (!document.querySelector("dialog[open]")) { const next = items()[Math.min(i, items().length - 1)]; if (next) next.focus({ preventScroll: true }); } return true; }
function onKey(ev) {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); palette(); return; }
  if (ev.ctrlKey || ev.metaKey || ev.altKey || $("panel").hidden || document.querySelector("dialog[open]") || ev.target.closest("input, textarea, select")) return;
  const k = ev.key.toLowerCase();
  if (Date.now() - gAt < 1200) { gAt = 0; const s = { d: "dzis", a: "analityka", s: "spolecznosc", t: "tresci", w: "wiecej" }[k]; if (s) { ev.preventDefault(); location.hash = "#" + s; } return; }
  const act = { g: () => { gAt = Date.now(); }, r: byHand, "?": shortcuts, "/": () => { location.hash = "#spolecznosc/konta"; setTimeout(() => $("accounts-query").focus(), 60); }, j: () => step(1), k: () => step(-1),
    z: () => press("keep"), u: () => press("hide"), d: () => press("remove"), b: () => press("ban") || press("hide"), o: () => { const a = (current() || $("tresc")).querySelector(".photos a"); if (a) a.click(); } }[k];
  if (act) { ev.preventDefault(); act(); }
}

// ---------- pociągnij, żeby odświeżyć ----------

function setupPull() {
  const box = $("pull");
  let from = null, side = 0, by = 0;
  addEventListener("touchstart", (ev) => { from = scrollY <= 0 && !$("panel").hidden && ev.touches.length === 1 && !document.querySelector("dialog[open]") && !ev.target.closest("[data-plot], .table-wrap, .tabs") ? ev.touches[0].clientY : null; side = ev.touches[0].clientX; by = 0; }, { passive: true });
  addEventListener("touchmove", (ev) => {
    if (from == null) return;
    const dy = ev.touches[0].clientY - from;
    if (dy < 0 || Math.abs(ev.touches[0].clientX - side) > 40 && by < 20) { from = null; by = 0; } else by = Math.min(96, dy * 0.45);
    box.style.setProperty("--pull", by + "px");
    box.classList.toggle("ready", by > 62);
  }, { passive: true });
  const end = () => {
    if (from == null && !by) return;
    from = null;
    const go = by > 62;
    by = 0;
    box.classList.remove("ready");
    box.classList.toggle("run", go);
    box.style.setProperty("--pull", go ? "56px" : "0px");
    if (go) Promise.resolve(byHand()).finally(() => { box.classList.remove("run"); box.style.setProperty("--pull", "0px"); });
  };
  addEventListener("touchend", end);
  addEventListener("touchcancel", end);
}

// ---------- aplikacja na telefonie i komputerze ----------

const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function setupApp() {
  let installer = null;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  $("install-state").textContent = standalone() ? "Działa jako aplikacja na tym urządzeniu." : apple ? "Na iPhonie: Safari, Udostępnij, Do ekranu początkowego." : "Zainstaluj panel, żeby mieć własną ikonę i okno bez paska przeglądarki.";
  addEventListener("beforeinstallprompt", (ev) => { ev.preventDefault(); installer = ev; $("install").hidden = false; });
  addEventListener("appinstalled", () => { $("install").hidden = true; $("install-state").textContent = "Zainstalowane."; });
  $("install").addEventListener("click", () => { if (installer) { installer.prompt(); installer = null; $("install").hidden = true; } });
  $("clear-kept").addEventListener("click", () => { keep.clear(); toast("Usunięto zapamiętane liczby z tego urządzenia."); });

  const q = new URLSearchParams(location.search);
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!("serviceWorker" in navigator) || (location.protocol !== "https:" && !(local && q.has("sw")))) return;
  const update = () => { $("update").hidden = false; };
  // Nowy service worker przejął stronę: dopiero wtedy proponujemy odświeżenie (bez wymuszania, żeby nie zgubić formularza).
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController) update(); });
  navigator.serviceWorker.addEventListener("message", (ev) => {
    if (ev.data && ev.data.type === "update") update();
    if (ev.data && ev.data.type === "switched") location.reload();
  });
  $("update-now").addEventListener("click", async () => {
    if (content.unsaved().length && !(await ask({ title: "Odświeżyć i porzucić zmiany?", text: "W formularzu są zmiany, których nie zapisano.", ok: "Porzuć zmiany", danger: true }))) return;
    await flush();
    const r = await navigator.serviceWorker.ready;
    r.active.postMessage({ type: "switch" });
  });
  $("update-later").addEventListener("click", () => { $("update").hidden = true; });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(() => navigator.serviceWorker.ready).then((r) => r.active && r.active.postMessage({ type: "check" })).catch(() => { /* panel działa też bez tego */ });
  let checked = Date.now();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - checked > 1800000) { checked = Date.now(); navigator.serviceWorker.ready.then((r) => r.active && r.active.postMessage({ type: "check" })); } });
}

// ---------- start ----------

buildNav();
loadSession();
whenSessionEnds(ended);
setupLogin();
people.setup({ wait, stats: drawStats });
content.setup({ wait, stats: drawStats });
notices.setup();
shelters.setup();
numbers.setup();
setupPull();
studio.start();
setupApp();

$("demo-mark").hidden = !DEMO;
if (DEMO) document.documentElement.classList.add("demo");
$("skip").addEventListener("click", (ev) => { ev.preventDefault(); $("tresc").focus(); });
["refresh", "refresh-2"].forEach((id) => $(id).addEventListener("click", byHand));
["search", "search-2"].forEach((id) => $(id).addEventListener("click", palette));
$("show-keys").addEventListener("click", shortcuts);
$("offline-retry").addEventListener("click", byHand);
document.addEventListener("keydown", onKey);
addEventListener("hashchange", route);
addEventListener("online", () => refresh());
addEventListener("offline", () => setOnline(false));
addEventListener("beforeunload", (ev) => { if (session && content.unsaved().length) ev.preventDefault(); });

// co 2 minuty nowe zgłoszenia, co minutę blok na żywo; tylko gdy karta jest widoczna i nikt nie jest w trakcie decyzji
const idle = () => session && !$("panel").hidden && document.visibilityState === "visible" && !document.querySelector("dialog[open]");
setInterval(() => { if (!idle()) return; if (Date.now() - lastRefresh > 115000) refresh(); else numbers.refreshLive(); }, 30000);
document.addEventListener("visibilitychange", () => { if (idle() && Date.now() - lastRefresh > 115000) refresh(); });

if (!finishEmailLink()) {
  if (session) { show("loading"); route(); refresh(); } else { show("login"); route(); }
} else route();
