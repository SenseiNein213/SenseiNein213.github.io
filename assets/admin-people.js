/* Panel Łąka: Społeczność. Zgłoszenia, odwołania, konta, blokady, weterynarze, dziennik.
   Decyzje wychodzą po 6 sekundach (later), więc zawsze da się je cofnąć, zanim ktoś dostanie powiadomienie. */
import { $, el, api, icon, button, when, ago, plural, media, apiError, toast, sheet, ask, later, hidden, reconcile, empty, loadInto, problem, skeleton, translateAll } from "./admin-core.js";

const REASONS = {
  spam: "Spam / reklama", nudity: "Nagość", violence: "Przemoc", animal_harm: "Krzywdzenie zwierząt", harassment: "Nękanie", hate: "Nienawiść",
  illegal: "Nielegalne", other: "Inne", auto_nsfw: "Automat: możliwa nagość (sprawdź zdjęcie)",
};
const PRESETS = [
  ["Reklama", "Reklama, spam lub link — zasady społeczności pkt 5."], ["Sprzedaż zwierząt", "Sprzedaż lub oddawanie zwierząt — zasady pkt 5."],
  ["Nagość", "Nagość lub treści seksualne — zasady pkt 5."], ["Przemoc", "Przemoc lub krzywdzenie zwierząt — zasady pkt 5."],
  ["Nękanie", "Nękanie lub obrażanie innych — zasady pkt 5."], ["Nienawiść", "Mowa nienawiści — zasady pkt 5."],
  ["Cudze dane", "Cudze dane osobowe — zasady pkt 5."], ["Nielegalne", "Treść niezgodna z prawem — zasady pkt 5."],
  ["Cudze zdjęcie", "Zdjęcie nie jest Twoje albo nie masz prawa go udostępniać — zasady pkt 4."],
];
const KIND = { post: "Post", comment: "Komentarz", user: "Użytkownik" };
const STATUS = { visible: "widoczne", hidden: "ukryte", removed: "usunięte", banned: "zbanowany", deleted: "już nie istnieje" };
const ACTION = { hide: "ukrycie", remove: "usunięcie", ban: "ban" };
const RANKS = { founder: "Założyciel aplikacji", moderator: "Moderacja", helper: "Pomocna łapka", tester: "Ekipa testowa", veteran: "Weteran" };
const LOGO = "../assets/tinypaws-192.png";

let hooks = { wait() {}, stats() {} };
export function setup(h) {
  hooks = h;
  let timer = 0;
  $("accounts-form").addEventListener("submit", (ev) => { ev.preventDefault(); clearTimeout(timer); loadAccounts(false); });
  $("accounts-query").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => loadAccounts(false), 300); });
  $("accounts-filter").addEventListener("change", () => loadAccounts(false));
  $("accounts-more").addEventListener("click", () => loadAccounts(true));
}

// ---------- wspólne ----------

function person(user, extra) {
  return el("div", { class: "item-head" }, [
    el("img", { class: "avatar", alt: "", width: 40, height: 40, src: user && user.avatar ? media(user.avatar) : LOGO }),
    el("div", { class: "item-who" }, [el("span", { class: "nick", text: user ? user.nick : "(konto usunięte)" }), ...(user ? rankTags(user) : [])]),
    ...(extra || []),
  ]);
}
const rankTags = (u) => (u.ranks || []).map((k) => el("span", { class: "tag rank", text: RANKS[k] || k }));
const since = (iso) => el("time", { class: "when", datetime: iso, title: when(iso), text: ago(iso) });

/** Wybór czasu blokady jako duże przyciski. */
function choice(name, list, value) {
  const box = el("div", { class: "seg wrap", role: "radiogroup", "aria-label": name });
  box.value = value;
  list.forEach(([v, t]) => box.append(button(t, "", () => { box.value = v; paint(); box.dispatchEvent(new Event("change")); }, { role: "radio", "data-v": v })));
  function paint() { box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.v === String(box.value)))); }
  box.set = (v) => { box.value = v; paint(); };
  paint();
  return box;
}
function reasonPicker(placeholder) {
  const text = el("textarea", { rows: "3", maxlength: "1000", placeholder, "aria-label": "Uzasadnienie" });
  const list = el("div", { class: "presets", role: "group", "aria-label": "Gotowe uzasadnienia" }, PRESETS.map((p, i) => button([el("kbd", { text: String(i + 1) }), p[0]], "chip", () => { text.value = p[1]; text.focus(); })));
  return { text, list };
}
/** Cyfry 1–9 wybierają gotowe uzasadnienie, Ctrl+Enter zatwierdza. */
function sheetKeys(d, text, send) {
  d.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") { ev.preventDefault(); send(); } else if (ev.target !== text && /^[1-9]$/.test(ev.key) && !ev.ctrlKey && !ev.metaKey && PRESETS[ev.key - 1]) { ev.preventDefault(); text.value = PRESETS[ev.key - 1][1]; text.focus(); }
  });
}

// ---------- zgłoszenia ----------

let groups = [], appeals = [], bans = [];
const gKey = (g) => g.kind + ":" + g.targetId;

/** Zgłoszenia, odwołania i blokady razem z liczbami: to samo, co ładuje się przy starcie. */
export function loadQueues() {
  ["list-zgloszenia", "list-odwolania", "list-zablokowani"].forEach((id) => { if (!$(id).dataset.ready) $(id).replaceChildren(skeleton(3)); });
  return Promise.all([api("stats"), api("queue"), api("appeals"), api("bans")]).then((r) => {
    ["list-zgloszenia", "list-odwolania", "list-zablokowani"].forEach((id) => { const b = $(id); if (!b.dataset.ready) { b.replaceChildren(); b.dataset.ready = "1"; } });
    groups = r[1].groups || []; appeals = r[2].appeals || []; bans = r[3].bans || [];
    hooks.stats(r[0]);
    redraw();
  }).catch((e) => {
    ["list-zgloszenia", "list-odwolania", "list-zablokowani"].forEach((id) => { if (!$(id).dataset.ready) $(id).replaceChildren(problem(e, loadQueues)); });
    throw e;
  });
}
const reload = () => loadQueues().then(() => { if (accounts.length) loadAccounts(false); });
const oldest = (list, f) => list.map(f).filter(Boolean).sort()[0] || "";

function redraw() {
  const q = groups.filter((g) => !hidden.has(gKey(g))), a = appeals.filter((x) => !hidden.has("appeal:" + x.id)), b = bans.filter((x) => !hidden.has("ban:" + x.user.uid));
  hooks.wait("zgloszenia", q.length, oldest(q, (g) => g.firstAt));
  hooks.wait("odwolania", a.length, oldest(a, (x) => x.createdAt));
  hooks.wait("zablokowani", b.length);
  list("list-zgloszenia", q, gKey, queueItem, "Nic do sprawdzenia", "Nowe zgłoszenia pojawią się tu same. Panel sprawdza co 2 minuty.");
  list("list-odwolania", a, (x) => "appeal:" + x.id, appealItem, "Brak odwołań", "Gdy ktoś odwoła się od decyzji, zobaczysz to tutaj.");
  list("list-zablokowani", b, (x) => "ban:" + x.user.uid, banItem, "Nikt nie jest zablokowany", "Blokadę nadasz przy zgłoszeniu albo w zakładce Konta.");
}
let foreign = [];
function list(id, items, key, render, title, text) {
  const box = $(id);
  if (!items.length) { box._rows = null; box.replaceChildren(empty(title, text)); return; }
  foreign = [];
  reconcile(box, items, key, render);
  translateAll(foreign); // tylko nowe pozycje; reszta już jest przetłumaczona
}
function content(text) {
  const p = el("p", { class: "content", text });
  foreign.push({ node: p, text });
  return p;
}

function queueItem(g) {
  const user = g.kind === "user";
  return el("article", { class: "item", tabindex: "-1", "data-key": gKey(g) }, [
    person(g.target, [el("span", { class: "tag", text: KIND[g.kind] || g.kind }), g.status !== "visible" ? el("span", { class: "tag warn", text: STATUS[g.status] || g.status }) : null]),
    g.text ? content(g.text) : null,
    (g.photos || []).length ? el("div", { class: "photos" }, g.photos.map((p) => el("a", { href: media(p.full), target: "_blank", rel: "noopener" }, [el("img", { src: media(p.thumb), alt: "Zdjęcie ze zgłoszonej treści", loading: "lazy" })]))) : null,
    el("div", { class: "why" }, [el("b", { text: g.count + " " + plural(g.count, ["zgłoszenie", "zgłoszenia", "zgłoszeń"]) }), ...Object.keys(g.reasons || {}).map((r) => el("span", { class: "tag alert", text: (REASONS[r] || r) + (g.reasons[r] > 1 ? " × " + g.reasons[r] : "") })), since(g.firstAt)]),
    (g.details || []).length ? el("ul", { class: "details" }, g.details.map((d) => el("li", { text: d }))) : null,
    el("div", { class: "decide" }, user
      ? [button([icon("check"), "Bez naruszenia"], "btn", () => decide(g, "keep", 0, ""), { "data-do": "keep" }), button([icon("ban"), "Zablokuj…"], "btn danger", () => openDecision(g, "keep", 7), { "data-do": "ban" })]
      : [button([icon("check"), "Zostaw"], "btn", () => decide(g, "keep", 0, ""), { "data-do": "keep" }), button([icon("eye"), "Ukryj…"], "btn warn", () => openDecision(g, "hide", 0), { "data-do": "hide" }), button([icon("trash"), "Usuń…"], "btn danger", () => openDecision(g, "remove", 0), { "data-do": "remove" })]),
  ]);
}

function decide(g, action, banDays, reason) {
  const what = { keep: g.kind === "user" ? "Profil zostaje" : "Treść zostaje", hide: "Ukrywam", remove: "Usuwam" }[action] + (banDays ? (g.kind === "user" ? "" : " i blokuję autora") : "");
  later({ key: gKey(g), text: (g.kind === "user" && banDays ? "Blokuję konto" : what) + ". Powiadomienia wyjdą za chwilę.", path: "decide", body: { kind: g.kind, targetId: g.targetId, action, reason, banDays }, redraw, reload });
}

const typed = {}; // zaczęte uzasadnienia: zamknięcie arkusza ich nie kasuje
function openDecision(g, action, days) {
  const user = g.kind === "user";
  sheet(user ? "Blokada konta " + (g.target ? g.target.nick : "") : "Decyzja: " + (KIND[g.kind] || "treść").toLowerCase() + (g.target ? " od " + g.target.nick : ""), (box, close, d) => {
    const what = user ? null : choice("Co zrobić z treścią", [["hide", "Ukryj"], ["remove", "Usuń"], ["keep", "Zostaw treść"]], action);
    const ban = choice("Blokada autora", (user ? [] : [["0", "Bez blokady"]]).concat([["1", "1 dzień"], ["7", "7 dni"], ["30", "30 dni"], ["-1", "Na stałe"]]), String(days));
    const r = reasonPicker("Autor zobaczy to uzasadnienie i może się odwołać."), note = el("p", { class: "msg error", role: "status" });
    r.text.value = typed[gKey(g)] || "";
    const keepText = () => { typed[gKey(g)] = r.text.value; };
    r.text.addEventListener("input", keepText);
    const go = button("", "btn danger big", send);
    function paint() {
      const a = what ? what.value : "keep", b = Number(ban.value);
      go.textContent = user ? "Zablokuj konto" : (a === "hide" ? "Ukryj" : a === "remove" ? "Usuń" : b ? "Zostaw treść" : "Zostaw") + (b ? " i zablokuj autora" : "");
      go.className = "btn big " + (a === "keep" && !b ? "primary" : "danger");
    }
    [what, ban].filter(Boolean).forEach((x) => x.addEventListener("change", paint));
    async function send() {
      const a = what ? what.value : "keep", b = Number(ban.value), reason = r.text.value.trim();
      if ((a !== "keep" || b) && !reason) { note.textContent = "Wpisz uzasadnienie albo wybierz gotowe, autor je zobaczy."; r.text.focus(); return; }
      if (b === -1 && !(await ask({ title: "Zablokować na stałe?", text: "Ta osoba nie wróci do społeczności, chyba że uwzględnisz odwołanie albo zdejmiesz blokadę.", ok: "Zablokuj na stałe", danger: true }))) return;
      delete typed[gKey(g)];
      close();
      decide(g, a, b, reason);
    }
    box.append(...[what ? el("h3", { text: "Co zrobić" }) : null, what, el("h3", { text: user ? "Na jak długo" : "Blokada autora" }), ban, el("h3", { text: "Uzasadnienie" }), r.list, r.text, note, go].filter(Boolean));
    sheetKeys(d, r.text, send);
    paint();
  }, {});
}

// ---------- odwołania ----------

function appealItem(a) {
  return el("article", { class: "item", tabindex: "-1" }, [
    person(a.user, [el("span", { class: "tag", text: (ACTION[a.action] || a.action) + ", " + (KIND[a.targetKind] || a.targetKind).toLowerCase() }), since(a.createdAt)]),
    el("p", { class: "quote", text: "Uzasadnienie decyzji: " + (a.actionReason || "brak") }),
    content(a.text),
    el("div", { class: "decide" }, [button([icon("check"), "Uwzględnij…"], "btn", () => openAppeal(a, true), { "data-do": "keep" }), button([icon("x"), "Odrzuć…"], "btn danger", () => openAppeal(a, false), { "data-do": "remove" })]),
  ]);
}
function openAppeal(a, accept) {
  sheet(accept ? "Uwzględnij odwołanie" : "Odrzuć odwołanie", (box, close, d) => {
    const answer = el("textarea", { rows: "4", maxlength: "1000", "aria-label": "Odpowiedź dla użytkownika", placeholder: "Odpowiedź dla użytkownika (niewymagana)" });
    answer.value = typed["a" + a.id] || "";
    answer.addEventListener("input", () => { typed["a" + a.id] = answer.value; });
    const send = () => {
      delete typed["a" + a.id];
      close();
      later({ key: "appeal:" + a.id, text: accept ? "Uwzględniam odwołanie i cofam decyzję." : "Odrzucam odwołanie.", path: "appeal", body: { id: a.id, accept, answer: answer.value.trim() }, redraw, reload });
    };
    box.append(el("p", { class: "quote", text: a.text }), el("p", { text: accept ? "Decyzja zostanie cofnięta, a treść albo konto wróci." : "Decyzja zostaje w mocy." }), answer, button(accept ? "Uwzględnij i cofnij decyzję" : "Odrzuć odwołanie", "btn big " + (accept ? "primary" : "danger"), send));
    sheetKeys(d, answer, send);
  });
}

// ---------- zablokowani ----------

function banItem(b) {
  return el("article", { class: "item", tabindex: "-1" }, [
    person(b.user, [el("span", { class: "tag alert", text: b.permanent ? "na stałe" : "do " + when(b.until) })]),
    el("p", { class: "content", text: "Powód: " + b.reason }),
    el("div", { class: "row between" }, [el("span", { class: "when", text: "od " + when(b.at) }), button("Zdejmij blokadę", "btn", () => later({ key: "ban:" + b.user.uid, text: "Zdejmuję blokadę: " + b.user.nick + ".", path: "unban", body: { uid: b.user.uid }, redraw, reload }))]),
  ]);
}

// ---------- konta ----------

let rankKeys = Object.keys(RANKS), accounts = [], turn = 0;
export const accountsLoaded = () => accounts.length;
/** Szukanie z palety poleceń. */
export function findAccount(text) { $("accounts-query").value = text; $("accounts-filter").value = "all"; loadAccounts(false); }

export function loadAccounts(more) {
  const mine = ++turn, box = $("list-konta");
  if (!accounts.length) box.replaceChildren(skeleton(5));
  return api("accounts", { query: $("accounts-query").value.trim(), filter: $("accounts-filter").value, offset: more ? accounts.length : 0 }).then((d) => {
    if (mine !== turn) return; // w międzyczasie wpisano coś innego
    rankKeys = d.ranks || rankKeys;
    accounts = more ? accounts.concat(d.accounts || []) : d.accounts || [];
    $("accounts-now").textContent = d.total ? "Znaleziono: " + d.total : "";
    $("accounts-more").hidden = !d.more;
    if (accounts.length) reconcile(box, accounts, (a) => a.uid, accountRow);
    else { box._rows = null; box.replaceChildren(empty("Nie ma takich kont", "Sprawdź pisownię nicku albo wybierz „Wszystkie”.")); }
  }).catch((e) => { if (mine === turn) { accounts = []; $("accounts-more").hidden = true; box._rows = null; box.replaceChildren(problem(e, () => loadAccounts(false))); } });
}

function accountRow(a) {
  const tags = rankTags(a);
  if (a.admin) tags.push(el("span", { class: "tag", text: "Dostęp do panelu" }));
  if (a.vet) tags.push(el("span", { class: "tag good", text: "Weterynarz" }));
  if (a.plus) tags.push(el("span", { class: "tag", text: "Plus" }));
  if (a.ban) tags.push(el("span", { class: "tag alert", text: a.ban.permanent ? "Blokada na stałe" : "Blokada do " + when(a.ban.until) }));
  return button([
    el("img", { class: "avatar", alt: "", width: 40, height: 40, loading: "lazy", src: a.avatar ? media(a.avatar) : LOGO }),
    el("span", { class: "main" }, [
      el("span", { class: "top" }, [el("span", { class: "nick", text: a.nick || "Konto bez profilu" }), ...tags]),
      el("span", { class: "sub", text: a.nick
        ? (a.posts ?? 0) + " " + plural(a.posts ?? 0, ["post", "posty", "postów"]) + ", " + (a.comments ?? 0) + " " + plural(a.comments ?? 0,["komentarz", "komentarze", "komentarzy"]) + (a.reported ? ", zgłoszeń: " + a.reported : "")
        : "Używa tylko kopii i wspólnej opieki, " + a.uid.slice(0, 8) }),
    ]), icon("next", "go"),
  ], "account", () => openAccount(a));
}

function openAccount(a) {
  sheet(a.nick || "Konto bez profilu", (box, close, d) => {
    const note = el("p", { class: "msg error", role: "status" });
    const lock = (v) => d.querySelectorAll(".sheet-body button").forEach((b) => { b.disabled = v; });
    const send = (path, body, text) => { lock(true); api(path, body).then(() => { close(); toast(text); reload().catch(() => {}); }).catch((e) => { note.textContent = apiError(e); lock(false); }); };
    const rows = [["Identyfikator", a.uid], ["Od", a.since ? when(a.since) : ""]];
    if (a.nick) rows.push(["Ostatni wpis", a.lastActive ? when(a.lastActive) : "jeszcze nic nie napisano"], ["Posty i komentarze", (a.posts ?? 0) + " i " + (a.comments ?? 0)], ["Zgłoszenia innych osób", String(a.reported ?? 0)]);
    rows.push(["Kopia i wspólna opieka", a.household ? "włączona" : "wyłączona"]);
    box.append(el("div", { class: "who-big" }, [el("img", { class: "avatar", alt: "", width: 64, height: 64, src: a.avatar ? media(a.avatar) : LOGO }), el("div", {}, rankTags(a))]),
      el("dl", { class: "facts" }, rows.filter((r) => r[1]).flatMap((r) => [el("dt", { text: r[0] }), el("dd", { text: r[1] })])));
    if (!a.nick) { box.append(el("p", { class: "hint", text: "Ta osoba nie założyła profilu w społeczności, więc nie ma komu nadać rangi ani czego blokować." })); return; }

    const boxes = rankKeys.map((k) => { const i = el("input", { type: "checkbox", value: k }); i.checked = (a.ranks || []).includes(k); return el("label", { class: "check" }, [i, el("span", { text: RANKS[k] || k })]); });
    box.append(el("h3", { text: "Rangi" }), el("p", { class: "hint", text: "Widać je przy nicku w społeczności. O nowej randze wysyłamy powiadomienie. Ranga „Moderacja” to tylko oznaczenie, nie daje dostępu do panelu." }), el("div", { class: "ranks" }, boxes),
      button("Zapisz rangi", "btn primary", () => send("ranks", { uid: a.uid, ranks: boxes.map((b) => b.firstChild).filter((i) => i.checked).map((i) => i.value) }, "Zapisano rangi.")));

    box.append(el("h3", { text: "Blokada" }));
    if (a.ban) box.append(el("p", { text: (a.ban.permanent ? "Na stałe. " : "Do " + when(a.ban.until) + ". ") + "Powód: " + a.ban.reason }), button("Zdejmij blokadę", "btn", () => send("unban", { uid: a.uid }, "Zdjęto blokadę.")));
    else if (a.admin) box.append(el("p", { class: "hint", text: "To konto ma dostęp do panelu, więc nie można go tu zablokować." }));
    else {
      const days = choice("Na jak długo", [["1", "1 dzień"], ["7", "7 dni"], ["30", "30 dni"], ["-1", "Na stałe"]], "7"), r = reasonPicker("Powód. Ta osoba go zobaczy i może się odwołać.");
      box.append(days, r.list, r.text, button("Zablokuj", "btn danger", async () => {
        if (!r.text.value.trim()) { note.textContent = "Wpisz powód."; r.text.focus(); return; }
        const how = { 1: "na 1 dzień", 7: "na 7 dni", 30: "na 30 dni", "-1": "na stałe" }[days.value];
        if (await ask({ title: "Zablokować " + a.nick + " " + how + "?", text: "Ta osoba od razu dostanie powiadomienie z powodem.", ok: "Zablokuj", danger: true })) send("ban", { uid: a.uid, days: Number(days.value), reason: r.text.value.trim() }, "Zablokowano. Ta osoba dostała powiadomienie z powodem.");
      }));
    }
    box.append(note);
  });
}

// ---------- weterynarze ----------

let claims = [], vets = [], places = [];
function drawClaims() {
  const open = claims.filter((c) => !hidden.has("claim:" + c.id));
  hooks.wait("odznaki", open.length, oldest(open, (c) => c.createdAt));
  if (!$("list-odznaki").dataset.ready) return;
  $("list-odznaki").replaceChildren(
    el("p", { class: "hint", text: "Sprawdź numer w publicznym rejestrze izby lekarsko-weterynaryjnej kraju z wniosku (imię i nazwisko, numer prawa wykonywania zawodu). Gdy się nie zgadza albo nie da się sprawdzić, odrzuć z uzasadnieniem." }),
    ...(open.length ? open.map((c) => el("article", { class: "item", tabindex: "-1" }, [
      person(c.author, [since(c.createdAt)]),
      el("dl", { class: "facts" }, [["Kraj", c.country], ["Numer", c.license], ["Przychodnia", c.clinic], ["Uwagi", c.note]].filter((r) => r[1]).flatMap((r) => [el("dt", { text: r[0] }), el("dd", { text: r[1] })])),
      el("div", { class: "decide" }, [button([icon("check"), "Nadaj odznakę"], "btn primary", () => decideClaim(c, true, ""), { "data-do": "keep" }),
        button([icon("x"), "Odrzuć…"], "btn danger", async () => { const t = await ask({ title: "Odrzucić wniosek?", input: "Uzasadnienie, trafi do tej osoby", ok: "Odrzuć", danger: true }); if (t) decideClaim(c, false, t); }, { "data-do": "remove" })]),
    ])) : [empty("Brak wniosków", "Nowe wnioski o odznakę pojawią się tutaj.")]),
    el("h3", { text: "Osoby z odznaką (" + vets.length + ")" }),
    ...vets.map((v) => el("article", { class: "item" }, [person(v, [button("Cofnij odznakę…", "btn", async () => {
      const reason = await ask({ title: "Cofnąć odznakę: " + v.nick + "?", input: "Powód, trafi do tej osoby", ok: "Cofnij odznakę", danger: true });
      if (reason) api("vetclaims/revoke", { uid: v.uid, reason }).then(() => { toast("Cofnięto odznakę."); return loadClaims(); }).catch((e) => toast(apiError(e), { error: true }));
    })])])));
}
const decideClaim = (c, approve, answer) => later({ key: "claim:" + c.id, text: approve ? "Nadaję odznakę." : "Odrzucam wniosek.", path: "vetclaims/decide", body: { id: c.id, approve, answer }, redraw: drawClaims, reload: loadClaims });
export function loadClaims() { return loadInto("list-odznaki", "vetclaims", null, (r) => { claims = r.claims || []; vets = r.vets || []; drawClaims(); }); }

function drawPlaces() {
  const open = places.filter((p) => !hidden.has("vet:" + p.kind + p.id));
  hooks.wait("przychodnie", open.length);
  if (!$("list-przychodnie").dataset.ready) return;
  if (!open.length) { $("list-przychodnie").replaceChildren(empty("Brak zgłoszeń", "Tu trafiają zgłoszone przychodnie i opinie o nich.")); return; }
  $("list-przychodnie").replaceChildren(...open.map((it) => {
    const decide = (action) => later({ key: "vet:" + it.kind + it.id, text: action === "hide" ? "Ukrywam: " + it.title + "." : "Zostaje: " + it.title + ".", path: "vets/decide", body: { kind: it.kind, id: it.id, action }, redraw: drawPlaces, reload: loadPlaces });
    return el("article", { class: "item", tabindex: "-1" }, [
      el("div", { class: "row between" }, [el("b", { text: it.title }), el("span", { class: "tag", text: it.kind === "place" ? "Przychodnia" : "Opinia" })]),
      el("p", { class: "content", text: it.text }),
      el("div", { class: "why" }, [el("b", { text: it.reports + " " + plural(it.reports, ["zgłoszenie", "zgłoszenia", "zgłoszeń"]) }), ...(it.reasons || []).map((r) => el("span", { class: "tag alert", text: REASONS[r] || r }))]),
      el("div", { class: "decide" }, [button([icon("check"), "Zostaw"], "btn", () => decide("keep"), { "data-do": "keep" }), button([icon("eye"), "Ukryj"], "btn danger", () => decide("hide"), { "data-do": "hide" })]),
    ]);
  }));
}
export function loadPlaces() { return loadInto("list-przychodnie", "vets", null, (r) => { places = r.items || []; drawPlaces(); }); }

// ---------- dziennik ----------

const LOG = { keep: "Zostawione", hide: "Ukryte", remove: "Usunięte", ban: "Blokada", unban: "Zdjęta blokada", vet_on: "Nadana odznaka weterynarza", vet_reject: "Odrzucony wniosek o odznakę", vet_off: "Cofnięta odznaka weterynarza", ranks: "Zmiana rang" };
const LOG_KIND = { post: "post", comment: "komentarz", user: "profil" };
/** „+tester -veteran” → „nadano: Tester, odebrano: Weteran”. */
function rankLog(text) {
  const by = { "+": [], "-": [] };
  text.trim().split(/\s+/).forEach((t) => { if (by[t[0]]) by[t[0]].push(RANKS[t.slice(1)] || t.slice(1)); });
  return [by["+"].length ? "nadano: " + by["+"].join(", ") : "", by["-"].length ? "odebrano: " + by["-"].join(", ") : ""].filter(Boolean).join(", ");
}
export function loadLog() {
  return loadInto("list-dziennik", "actions", null, (r) => {
    const items = r.actions || [], box = $("list-dziennik");
    if (!items.length) { box._rows = null; box.replaceChildren(empty("Brak decyzji", "Każda decyzja moderatora zostawia tu ślad.")); return; }
    box.classList.add("log");
    box.replaceChildren(...items.map((a) => el("article", { class: "log-row" }, [
      el("div", { class: "row between" }, [el("b", { text: (LOG[a.action] || a.action) + ", " + (LOG_KIND[a.targetKind] || a.targetKind) + (a.target ? " " + a.target.nick : "") }), el("span", { class: "when", text: when(a.at) })]),
      a.reason ? el("p", { text: a.action === "ranks" ? rankLog(a.reason) : a.reason }) : null,
      el("small", { text: "Moderator " + a.admin + (a.reverted ? ", cofnięte po odwołaniu" : "") }),
    ])));
  });
}
