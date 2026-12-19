/* Panel Łąka, część wspólna: sesja Firebase (REST), API serwera studia, małe klocki interfejsu.
   Uprawnienia sprawdza serwer (ADMIN_UIDS). Treści użytkowników wstawiamy wyłącznie jako tekst (textContent), nigdy jako HTML. */

export const API = "https://api.mysticapp.pl";
export const APP = "tinypaws";
// Klucz Firebase to publiczny identyfikator projektu (jest też w aplikacji), nie sekret.
const FIREBASE_KEY = "AIzaSyDSsGs86DWMDdDGQnCJBxeZ-bcgEtJsFXM";
const STORE = "mysticapp-admin";
const KEEP = "panel-analityka"; // ostatnie zbiorcze liczby (bez danych osób), do ekranu bez internetu

/** ?demo=1: dane przykładowe, zero połączeń z serwerem i zero zapisów w przeglądarce. */
export const DEMO = new URLSearchParams(location.search).get("demo") === "1";

export const $ = (id) => document.getElementById(id);
export const all = (q, root) => Array.from((root || document).querySelectorAll(q));
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- budowanie elementów ----------

export function el(tag, attrs, children) {
  const node = document.createElement(tag);
  fill(node, attrs, children);
  return node;
}
export function svg(tag, attrs, children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  fill(node, attrs, children);
  return node;
}
function fill(node, attrs, children) {
  Object.keys(attrs || {}).forEach((k) => {
    const v = attrs[k];
    if (v == null || v === false) return;
    if (k === "text") node.textContent = v;
    else if (k === "class") node.setAttribute("class", v);
    else if (k === "vars") Object.keys(v).forEach((n) => node.style.setProperty(n, v[n])); // bez atrybutu style: zabrania go CSP
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  });
  [].concat(children || []).forEach((c) => { if (c || c === 0) node.append(c); });
}
export function icon(name, cls) {
  return svg("svg", { class: "ic" + (cls ? " " + cls : ""), "aria-hidden": "true" }, [svg("use", { href: "#i-" + name })]);
}
export function button(text, cls, onclick, extra) {
  return el("button", Object.assign({ type: "button", class: cls, onclick }, extra || {}), [].concat(text));
}

// ---------- liczby, daty, odmiana ----------

const nf = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });
export const num = (n) => (n == null || Number.isNaN(Number(n)) ? "–" : nf.format(n));
export const big = (n) => (n == null ? "–" : Math.abs(n) >= 10000 ? new Intl.NumberFormat("pl-PL", { notation: "compact", maximumFractionDigits: 1 }).format(n) : num(n));
export const pct = (n, total) => (total ? Math.round(100 * n / total) + "%" : "–");

/** Polska odmiana po liczbie: 1 / 2–4 / reszta. */
export function plural(n, forms) {
  if (n === 1) return forms[0];
  const d = n % 10, h = n % 100;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? forms[1] : forms[2];
}
export function when(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso || "") : d.toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" });
}
const rel = new Intl.RelativeTimeFormat("pl-PL", { numeric: "auto" });
export function ago(iso) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000, a = Math.abs(s);
  if (Number.isNaN(s)) return "";
  if (a < 60) return "przed chwilą";
  return a < 3600 ? rel.format(Math.round(s / 60), "minute") : a < 86400 ? rel.format(Math.round(s / 3600), "hour") : a < 2592000 ? rel.format(Math.round(s / 86400), "day") : when(iso);
}
/** „2026-12-15” → „15 gru” (bez przesunięcia strefy). */
export function day(d, long) {
  const t = new Date(String(d).slice(0, 10) + "T12:00:00");
  return Number.isNaN(t.getTime()) ? String(d) : t.toLocaleDateString("pl-PL", long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });
}

// ---------- sesja ----------

export let session = null; // { idToken, refreshToken, expires, email, uid }

const store = {
  get(k) { if (DEMO) return null; try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { if (DEMO) return; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* tryb prywatny */ } },
};
export function setSession(s) { session = s; store.set(STORE, s ? JSON.stringify(s) : null); }
export function loadSession() {
  if (DEMO) { session = { email: "demo@przyklad.pl", uid: "demo" }; return; }
  try { session = JSON.parse(store.get(STORE) || "null"); } catch (e) { session = null; }
}
export const linkEmail = { get: () => store.get(STORE + "-link-email"), set: (v) => store.set(STORE + "-link-email", v) };

/** Ostatnie zbiorcze liczby. Tylko analityka bez danych osób; wylogowanie je kasuje. */
export const keep = {
  get() { try { const k = JSON.parse(store.get(KEEP) || "null"); return k && session && k.uid === session.uid ? k : null; } catch (e) { return null; } },
  set(name, data) {
    if (!session) return;
    const now = keep.get() || { uid: session.uid, parts: {} };
    now.parts[name] = { at: new Date().toISOString(), data };
    store.set(KEEP, JSON.stringify(now));
  },
  part(name) { const k = keep.get(); return (k && k.parts[name]) || null; },
  clear() { store.set(KEEP, null); },
};

export function firebase(path, body) {
  if (DEMO) return Promise.reject(new Error("DEMO"));
  return fetch("https://identitytoolkit.googleapis.com/v1/" + path + "?key=" + FIREBASE_KEY, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).then((r) => r.json().then((j) => { if (!r.ok) throw new Error((j.error && j.error.message) || "AUTH"); return j; }));
}
export function sessionFrom(j) {
  setSession({ idToken: j.idToken, refreshToken: j.refreshToken, expires: Date.now() + Number(j.expiresIn) * 1000, email: j.email, uid: j.localId });
}

let renewing = null; // kilka zapytań naraz = jedno odnowienie
function token() {
  if (!session) return Promise.reject(new Error("NO_SESSION"));
  if (Date.now() < session.expires - 60000) return Promise.resolve(session.idToken);
  if (!renewing) {
    renewing = fetch("https://securetoken.googleapis.com/v1/token?key=" + FIREBASE_KEY, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(session.refreshToken),
    }).then((r) => {
      if (r.status >= 500) throw new Error("HTTP " + r.status); // chwilowa awaria Google to nie koniec sesji
      return r.json().then((j) => {
        if (!r.ok) throw new Error("SESSION_EXPIRED");
        if (!session) throw new Error("NO_SESSION");
        setSession(Object.assign({}, session, { idToken: j.id_token, refreshToken: j.refresh_token, expires: Date.now() + Number(j.expires_in) * 1000 }));
        return session.idToken;
      });
    }).finally(() => { renewing = null; });
  }
  return renewing;
}

// ---------- API serwera ----------

let onGone = () => {};
export function whenSessionEnds(f) { onGone = f; }

export function api(path, body, opts) {
  if (DEMO) return import("./admin-demo.js").then((m) => m.answer(path, body || {}));
  return token().then((t) => fetch(API + "/" + APP + "/v1/feed/admin/" + path, {
    method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + t },
    body: JSON.stringify(body || {}), keepalive: !!(opts && opts.keepalive), cache: "no-store",
  })).then((r) => r.text().then((text) => {
    let j = {};
    try { j = text ? JSON.parse(text) : {}; } catch (e) { j = {}; }
    if (!r.ok) { const err = new Error(j.error || ("HTTP " + r.status)); err.status = r.status; throw err; }
    return j;
  })).catch((e) => {
    if (e.message === "SESSION_EXPIRED" || e.status === 401) onGone("expired");
    else if (e.status === 403 && e.message === "not_admin") onGone("denied");
    throw e;
  });
}

/** Plik (obraz z panelu: ogłoszenia, karty kampanii): ciało = bajty pliku, odpowiedź JSON jak w [api]. */
export function upload(path, file) {
  if (DEMO) return import("./admin-demo.js").then((m) => m.answer(path, { size: file.size, type: file.type }));
  return token().then((t) => fetch(API + "/" + APP + "/v1/feed/admin/" + path, {
    method: "POST", headers: { "Content-Type": file.type || "application/octet-stream", "Authorization": "Bearer " + t }, body: file, cache: "no-store",
  })).then((r) => r.text().then((text) => {
    let j = {};
    try { j = text ? JSON.parse(text) : {}; } catch (e) { j = {}; }
    if (!r.ok) { const err = new Error(j.error || ("HTTP " + r.status)); err.status = r.status; throw err; }
    return j;
  }));
}

export const offline = (e) => !e.status && (e instanceof TypeError || navigator.onLine === false);

const ERRORS = {
  reason_required: "Wpisz uzasadnienie, autor je zobaczy.", not_found: "Ta treść już nie istnieje.", not_admin: "To konto nie jest moderatorem.",
  bad_rank: "Serwer nie zna tej rangi.", bad_days: "Wybierz czas blokady.", bad_key: "Ten klucz nie jest treścią zdrowotną.", bad_lang: "Nieznany język.",
  stale_config: "Ktoś zmienił ustawienia w międzyczasie. Kliknij „Odśwież” i wprowadź zmianę jeszcze raz.",
  bad_percent: "Znak % obok miejsca na wartość (np. %1$s) psuje tekst. Napisz „procent”.", text_too_long: "Tekst jest za długi (najwyżej 600 znaków).",
  message_too_long: "Komunikat może mieć najwyżej 300 znaków.", bad_data: "Niepoprawny klucz albo wartość.", bad_region: "Kod kraju to dwie wielkie litery, np. PL.",
  bad_free_pets: "Limit zwierzaków: od 1 do 50.", bad_review_streak: "Prośba o ocenę: od 1 do 60 dni.", bad_legal: "Niepoprawna zasada prawa.",
  cannot_ban_admin: "Konta z dostępem do panelu nie można zbanować.", cannot_revert: "Tej zmiany nie da się cofnąć.",
  // 1.3: karty kampanii, wersje, polecenia, ogłoszenia
  bad_card_id: "Identyfikator karty: małe litery, cyfry i myślniki (np. pokarmy-zima).", dup_card_id: "Dwie karty mają ten sam identyfikator.",
  card_text_too_long: "Za długi tekst karty: tytuł do 60, tekst do 160, przycisk do 24, opis obrazu do 120 znaków.",
  card_no_en: "Karta musi mieć tytuł i tekst po angielsku (pokazujemy go w językach bez tłumaczenia).", bad_card_target: "Nieznany cel przycisku.",
  bad_card_dates: "Sprawdź daty karty: od i do, koniec nie wcześniej niż początek.", card_too_long_period: "Karta może trwać najwyżej 62 dni.",
  too_many_cards: "Najwyżej 10 kart kampanii.", card_loss_safe_offer: "Karta prowadząca do Plusa albo poleceń nie może być „bezpieczna po stracie”.",
  bad_card_image: "Obraz trzeba wgrać przyciskiem „Wybierz obraz”.", bad_card_priority: "Priorytet: od 0 do 100.",
  promo_target_retired: "Baner dla 1.2 nie może prowadzić do Plusa ani poleceń (1.2 pokazuje go bez bramki ofert, także dziecku i przy chorobie). Użyj karty kampanii.",
  bad_latest_version: "Wersja to liczby z kropkami, np. 1.4, a numer buildu to liczba.", bad_update_every: "Okno aktualizacji: co 5 do 10 uruchomień.",
  update_note_too_long: "Zdanie pod oknem aktualizacji: najwyżej 140 znaków.", bad_date: "Niepoprawna data.",
  bad_referral_days: "Dni nagrody: 1, 3, 7, 30, 60, 90, 180 albo 365.", bad_species: "Gatunek małymi literami, np. guinea_pig.",
  bad_version: "Numer buildu od 0, a „do” nie mniejsze niż „od”.", bad_platform: "Nieznany system.", bad_status: "Nieznany stan ogłoszenia.",
  ann_no_pl_en: "Ogłoszenie potrzebuje tytułu i tekstu po polsku i po angielsku.",
  ann_text_too_long: "Za długi tekst: tytuł do 60, tekst do 400, przycisk do 24, opis obrazu do 120 znaków.",
  bad_ann_target: "Nieznany cel przycisku.", bad_ann_dates: "Sprawdź daty: od i do, koniec nie wcześniej niż początek.", ann_too_long_period: "Ogłoszenie może trwać najwyżej 62 dni.",
  ann_loss_safe_offer: "Ogłoszenie prowadzące do Plusa albo poleceń nie może być „bezpieczne po stracie”.", bad_ann_image: "Obraz trzeba wgrać przyciskiem „Wybierz obraz”.",
  bad_ann_priority: "Priorytet: od 0 do 100.", too_many_announcements: "Na żywo może być najwyżej 5 ogłoszeń naraz. Zatrzymaj któreś.",
  media_off: "Serwer nie ma teraz miejsca na obrazy.", too_big: "Plik jest za duży (najwyżej 8 MB).", bad_image: "To nie jest obraz JPEG ani PNG.", bad_size: "Obraz jest za duży.",
};
/** Skaner tekstów (karty, ogłoszenia, teksty GOLD): kod „…_forbidden:<słowo>”. */
const FORBIDDEN = "Bez cen, procentów, terminów typu „tylko do”, nagród, próśb o ocenę i „zatwierdzone przez weterynarza”; „za darmo” tylko z „do 3”.";
export function apiError(e) {
  if (ERRORS[e.message]) return ERRORS[e.message];
  const banned = /^[a-z_]+_forbidden:(.+)$/.exec(e.message || "");
  if (banned) return "Tekst zawiera zakazane słowo: „" + banned[1] + "”. " + FORBIDDEN;
  if (offline(e)) return "Nie ma połączenia z serwerem. Sprawdź internet i spróbuj ponownie.";
  if (e.message === "SESSION_EXPIRED" || e.message === "NO_SESSION") return "Sesja wygasła. Zaloguj się ponownie.";
  if (e.status >= 500) return "Serwer ma kłopot (" + e.status + "). Spróbuj za chwilę.";
  return "Błąd: " + e.message;
}

export function media(path) {
  if (!path) return "";
  if (DEMO) return path;
  return /^https?:\/\//.test(path) ? path : API + path;
}

// ---------- stany: szkielet, pusto, błąd ----------

export function skeleton(rows) {
  return el("div", { class: "skel", "aria-hidden": "true" }, Array.from({ length: rows || 3 }, () => el("i")));
}
export function empty(title, text, action) {
  return el("div", { class: "empty" }, [el("b", { text: title }), text ? el("p", { text }) : null, action]);
}
export function problem(e, retry) {
  const old = e.status === 404;
  return el("div", { class: "empty problem", role: "alert" }, [
    el("b", { text: old ? "Serwer jeszcze tego nie ma" : offline(e) ? "Brak połączenia" : "Nie udało się wczytać" }),
    el("p", { text: old ? "Ta część ruszy po wdrożeniu nowej wersji serwera. Reszta panelu działa." : apiError(e) }),
    retry ? button("Spróbuj ponownie", "btn", retry) : null,
  ]);
}
/** Wczytuje dane do pojemnika: szkielet przy pierwszym razie, potem stare dane zostają do czasu nowych. Błąd mówi, co zrobić. */
const asks = {};
export function loadInto(id, path, body, render, rows) {
  const box = $(id), mine = (asks[id] = (asks[id] || 0) + 1);
  if (!box.dataset.ready) box.replaceChildren(skeleton(rows));
  box.setAttribute("aria-busy", "true");
  return (typeof path === "function" ? path() : api(path, body)).then((d) => {
    if (mine !== asks[id]) return;
    box.removeAttribute("aria-busy");
    if (!box.dataset.ready) box.replaceChildren();
    box.dataset.ready = "1";
    render(d);
  }).catch((e) => {
    if (mine !== asks[id]) return;
    box.removeAttribute("aria-busy");
    if (!box.dataset.ready || e.status === 404) { delete box.dataset.ready; box.replaceChildren(problem(e, () => loadInto(id, path, body, render, rows))); }
    else toast(apiError(e), { error: true });
    if (!e.status && !offline(e) && !/SESSION/.test(e.message)) console.error(e);
  });
}
/** Lista z kluczami: niezmienione pozycje zostają w miejscu (nie skacze przewijanie, nie ginie zaznaczenie). */
export function reconcile(box, items, key, render) {
  const old = box._rows || new Map(), now = new Map();
  items.forEach((it) => {
    const k = key(it), json = JSON.stringify(it), was = old.get(k);
    now.set(k, was && was.json === json ? was : { json, node: render(it) });
  });
  const nodes = Array.from(now.values(), (r) => r.node);
  if (nodes.length !== box.children.length || nodes.some((n, i) => box.children[i] !== n)) box.replaceChildren(...nodes);
  box._rows = now;
}

// ---------- komunikaty i okna ----------

let toastTimer = 0;
/** Dymek na dole. opts: error, action: { text, run }, ms. Ma własny czas życia, nie blokuje pracy. */
export function toast(text, opts) {
  const o = opts || {}, box = $("toast");
  clearTimeout(toastTimer);
  box.replaceChildren();
  if (!text) { box.hidden = true; return; }
  box.className = "toast" + (o.error ? " error" : "");
  box.append(el("span", { text }));
  if (o.action) box.append(button(o.action.text, "toast-act", () => { toast(""); o.action.run(); }));
  box.append(button([icon("x")], "toast-x", () => toast(""), { "aria-label": "Zamknij komunikat" }));
  box.hidden = false;
  if (box.showPopover) { try { if (box.matches(":popover-open")) box.hidePopover(); box.showPopover(); } catch (e) { /* zostaje zwykły dymek */ } }
  if (o.ms !== 0) toastTimer = setTimeout(() => { box.hidden = true; }, o.ms || (o.error ? 9000 : 4500));
}

/** Arkusz ze szczegółami: od dołu na telefonie, z prawej na komputerze. Zamyka go Esc, tło, przycisk i przeciągnięcie w dół. */
export function sheet(title, build, opts) {
  const d = el("dialog", { class: "sheet" + (opts && opts.small ? " small" : ""), "aria-label": title });
  let closing = false;
  const close = () => {
    if (closing) return;
    closing = true;
    d.classList.add("out");
    setTimeout(() => { d.close(); }, calm() ? 0 : 200);
  };
  const grip = el("div", { class: "sheet-head" }, [el("h2", { text: title, tabindex: "-1", autofocus: true }), button([icon("x")], "icon-btn", close, { "aria-label": "Zamknij" })]);
  const body = el("div", { class: "sheet-body" });
  d.append(grip, body);
  d.addEventListener("cancel", (ev) => { ev.preventDefault(); close(); });
  d.addEventListener("click", (ev) => { if (ev.target === d) close(); });
  d.addEventListener("close", () => { d.remove(); if (opts && opts.closed) opts.closed(); });
  let from = null;
  grip.addEventListener("pointerdown", (ev) => { if (ev.target.closest("button") || innerWidth > 760) return; from = ev.clientY; grip.setPointerCapture(ev.pointerId); d.classList.add("drag"); });
  grip.addEventListener("pointermove", (ev) => { if (from != null) d.style.setProperty("--pull", Math.max(0, ev.clientY - from) + "px"); });
  const drop = (ev) => {
    if (from == null) return;
    const by = ev.clientY - from;
    from = null;
    d.classList.remove("drag");
    if (by > 90) close(); else d.style.setProperty("--pull", "0px");
  };
  grip.addEventListener("pointerup", drop);
  grip.addEventListener("pointercancel", drop);
  build(body, close, d);
  document.body.append(d);
  d.showModal();
  return close;
}

/** Pytanie z przyciskami zamiast systemowego confirm()/prompt(). Zwraca true/false, a z polem tekstowym: tekst albo null. */
export function ask(o) {
  return new Promise((done) => {
    let result = o.input ? null : false;
    sheet(o.title, (box, close) => {
      if (o.text) box.append(el("p", { class: "ask-text", text: o.text }));
      const field = o.input ? el("textarea", { rows: "3", maxlength: "1000", "aria-label": o.input, placeholder: o.input }) : null;
      const note = el("p", { class: "msg error", role: "status" });
      if (field) box.append(field);
      box.append(note, el("div", { class: "row end" }, [
        button("Anuluj", "btn", close),
        button(o.ok || "OK", "btn " + (o.danger ? "danger" : "primary"), () => {
          if (field && !field.value.trim()) { note.textContent = "Wpisz tekst, trafi do tej osoby."; field.focus(); return; }
          result = field ? field.value.trim() : true;
          close();
        }),
      ]));
    }, { small: true, closed: () => done(result) });
  });
}

// ---------- decyzje z możliwością cofnięcia ----------
// Serwer od razu wysyła powiadomienie, więc decyzję wstrzymujemy na kilka sekund: „Cofnij” = nic nie poszło.

const waiting = new Map(); // klucz → { send, timer }
export const hidden = new Set(); // pozycje zdjęte z list (czekają na wysłanie albo na odświeżenie)
const UNDO_MS = 6000;

export function later(o) {
  flush(); // poprzednia decyzja idzie od razu, nie mieszamy dymków
  hidden.add(o.key);
  o.redraw();
  let sent = false;
  const send = (leaving) => {
    if (sent) return Promise.resolve();
    sent = true;
    clearTimeout(entry.timer);
    waiting.delete(o.key);
    return api(o.path, o.body, { keepalive: leaving }).then(() => Promise.resolve(o.reload && o.reload()).then(() => { hidden.delete(o.key); o.redraw(); }))
      .catch((e) => { hidden.delete(o.key); o.redraw(); toast("Nie zapisano: " + apiError(e), { error: true }); });
  };
  const entry = { send, timer: setTimeout(send, UNDO_MS) };
  waiting.set(o.key, entry);
  toast(o.text, { ms: UNDO_MS, action: { text: "Cofnij", run() {
    if (sent) return;
    sent = true;
    clearTimeout(entry.timer);
    waiting.delete(o.key);
    hidden.delete(o.key);
    o.redraw();
    toast("Cofnięte, nic nie wysłaliśmy.");
  } } });
}
export function flush(leaving) { return Promise.all(Array.from(waiting.values(), (w) => w.send(leaving))); }
addEventListener("pagehide", () => flush(true));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(true); });

// ---------- wspólne dla wielu części ----------

export const LANGS = [["pl", "polski"], ["en", "angielski"], ["de", "niemiecki"], ["es", "hiszpański"], ["fr", "francuski"], ["it", "włoski"],
  ["pt", "portugalski"], ["nl", "niderlandzki"], ["cs", "czeski"], ["tr", "turecki"], ["uk", "ukraiński"], ["ja", "japoński"]];

/** Pod elementem wstawia polski tekst, a oryginał chowa do rozwinięcia. Robi to nasz serwer; bez silnika zostaje oryginał. */
export function translateAll(list) {
  const todo = list.filter((x) => x.text && x.text.trim()).slice(0, 60);
  if (!todo.length) return;
  api("translate", { texts: todo.map((x) => x.text), lang: "pl" }).then((res) => {
    (res.items || []).forEach((t, i) => {
      const node = todo[i] && todo[i].node;
      if (!t || !node || !node.parentNode) return;
      const name = (LANGS.find((l) => l[0] === t.from) || [])[1], old = node.textContent;
      node.textContent = t.text;
      node.after(el("details", { class: "original" }, [el("summary", { text: "Przetłumaczono automatycznie" + (name ? " (" + name + ")" : "") + ". Pokaż oryginał" }), el("p", { text: old })]));
    });
  }).catch(() => { /* zostaje oryginał */ });
}

export function say(id, text, error) {
  const m = $(id);
  m.textContent = text || "";
  m.classList.toggle("error", !!error);
}
export const dirty = (id) => !!$(id).dataset.dirty;
export const clean = (id) => { delete $(id).dataset.dirty; };

/** Plik do pobrania; na telefonie przez systemowe „Udostępnij”. CSV ze średnikiem i BOM, żeby polski Excel otworzył go od razu. */
export function saveCsv(name, rows) {
  const cell = (v) => {
    let t = String(v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : v);
    if (typeof v !== "number" && /^[=+\-@\t]/.test(t)) t = "'" + t; // arkusz nie uruchomi tekstu jako formuły
    return /[";\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  const file = new File(["﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], name, { type: "text/csv" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
  const a = el("a", { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  toast("Zapisano plik " + name + ".");
}
export function copy(text) {
  return navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error("CLIPBOARD"));
}
