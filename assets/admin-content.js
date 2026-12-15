/* Panel Łąka: Treści i ustawienia. Błędy od użytkowników, poprawki tekstów, normy, ustawienia aplikacji, historia, temat tygodnia, linki kampanii. */
import { $, el, all, api, API, APP, LANGS, button, when, ago, apiError, toast, ask, say, dirty, clean, copy, reconcile, empty, loadInto, translateAll, day, icon } from "./admin-core.js";
import { table } from "./admin-charts.js";

let hooks = { wait() {}, stats() {} };

// ---------- błędy w treści zgłoszone przez użytkowników ----------

export function loadReports() { return loadInto("list-bledy", "reports", null, drawReports); }
function drawReports(d) {
  const box = $("list-bledy"), items = d.items || [], foreign = [];
  hooks.wait("bledy", d.open, items.filter((r) => !r.done).map((r) => r.at).sort()[0]);
  if (!items.length) { box._rows = null; box.replaceChildren(empty("Nikt jeszcze nie zgłosił błędu", "Przycisk „Zgłoś błąd w treści” jest w aplikacji od wersji 1.1.")); return; }
  reconcile(box, items, (r) => r.id, (r) => {
    const body = el("p", { class: "content", text: r.text });
    if (!r.done) foreign.push({ node: body, text: r.text });
    return el("article", { class: "item" + (r.done ? " done" : ""), tabindex: "-1" }, [
      el("div", { class: "row between" }, [el("code", { text: r.key }), el("time", { class: "when", title: when(r.at), text: ago(r.at) })]),
      body,
      el("div", { class: "row between" }, [el("span", { class: "when", text: r.lang + ", " + r.platform + " " + r.version }),
        el("div", { class: "row" }, [r.done ? null : fixButton(r), button(r.done ? "Otwórz ponownie" : [icon("check"), "Załatwione"], "btn", () => setDone(r.id, !r.done), { "data-do": "keep" })])]),
    ]);
  });
  translateAll(foreign);
}
/** Serwer pozwala otworzyć zgłoszenie ponownie, więc „Cofnij” po prostu odwraca zmianę. */
function setDone(id, done, silent) {
  api("reports/done", { id, done }).then((d) => { drawReports(d); if (!silent) toast(done ? "Załatwione." : "Otwarte ponownie.", { ms: 6000, action: { text: "Cofnij", run: () => setDone(id, !done, true) } }); }).catch((e) => toast(apiError(e), { error: true }));
}
const TEXT_KEY = /^(emergency_|alert_|diet_tip_|stasis_)[a-z0-9_]+$/;
function fixButton(r) {
  if (!TEXT_KEY.test(r.key)) return null;
  return button("Popraw tekst", "btn", () => { $("content-lang").value = r.lang in Object.fromEntries(LANGS) ? r.lang : "pl"; $("content-key").value = r.key; location.hash = "#tresci/teksty"; loadContent(); setTimeout(() => $("content-text").focus(), 250); });
}

// ---------- poprawki treści zdrowotnych ----------

export function loadContent() {
  const lang = $("content-lang").value;
  return api("content", { lang }).then((p) => {
    if (lang !== $("content-lang").value) return; // w międzyczasie zmieniono język
    drawData(p);
    const keys = Object.keys(p.texts || {}).sort();
    $("content-now").textContent = keys.length ? "Wersja " + p.version + ", poprawki w tym języku: " + keys.length + "." : "Brak poprawek w tym języku, telefony pokazują teksty z aplikacji.";
    $("content-list").replaceChildren(...keys.map((k) => el("li", {}, [el("code", { text: k }), el("p", { text: p.texts[k] }), el("div", { class: "row" }, [
      button("Edytuj", "btn", () => { $("content-key").value = k; $("content-text").value = p.texts[k]; $("content-text").focus(); }),
      button("Usuń", "btn danger", async () => {
        if (await ask({ title: "Usunąć poprawkę?", text: k + ": telefony wrócą do tekstu z aplikacji.", ok: "Usuń", danger: true })) saveContent(lang, k, "", p.texts[k]);
      }),
    ])])));
  }).catch((e) => { $("content-now").textContent = e.status === 404 ? "Serwer jeszcze nie ma tej funkcji (wdróż nową wersję)." : apiError(e); });
}
function saveContent(lang, key, text, before) {
  say("content-msg", "Zapisuję…");
  return api("content/save", { lang, key, text }).then(() => {
    say("content-msg", text ? "Zapisane. Telefony pobiorą poprawkę przy następnym otwarciu aplikacji." : "");
    if (!text) toast("Usunięto poprawkę.", { ms: 8000, action: { text: "Cofnij", run: () => saveContent(lang, key, before) } });
    else if ($("content-key").value.trim() === key) { $("content-key").value = ""; $("content-text").value = ""; clean("content-form"); }
    loadContent();
  }).catch((e) => say("content-msg", apiError(e), true));
}

// ---------- normy, pokarmy, ukrywanie ----------

const DATA_HELP = {
  norm: ["budgie.weight_g", "25-45", "Klucz: gatunek.pole. Zakres „25-45” albo jedna liczba. Temperatury w °C. Aplikacja odrzuci wartość ponad 3 razy inną niż wbudowana, a temperaturę różną o więcej niż 5 °C."],
  food: ["rabbit.peas", "avoid", "Klucz: dieta.pokarm. Wartości: ok (można), sometimes (czasem), avoid (nie), toxic (trujące). Pokarmu trującego w aplikacji nie da się tu złagodzić."],
  hide: ["fact_canary_2", "1", "Klucz: fact_… albo food:dieta.pokarm. Wartość 1 = ukryj."],
};
function dataHelp() {
  const h = DATA_HELP[$("data-kind").value];
  $("data-key").placeholder = h[0]; $("data-value").placeholder = h[1]; $("data-help").textContent = h[2];
}
function drawData(p) {
  const rows = [];
  Object.keys(p.norms || {}).forEach((k) => rows.push(["norm:" + k, p.norms[k].join("-")]));
  Object.keys(p.foods || {}).forEach((k) => rows.push(["food:" + k, p.foods[k]]));
  (p.hidden || []).forEach((k) => rows.push(["hide:" + k, "1"]));
  $("data-list").replaceChildren(...(rows.length ? rows.map((r) => el("li", {}, [el("code", { text: r[0] }), el("p", { text: r[1] }), el("div", { class: "row" }, [button("Przywróć z aplikacji", "btn", async () => {
    if (await ask({ title: "Usunąć zmianę?", text: r[0] + ": telefony wrócą do wartości z aplikacji.", ok: "Usuń zmianę", danger: true })) saveData(r[0], "", r[1]);
  })])])) : [el("li", {}, [el("p", { text: "Brak zmian, telefony używają wartości z aplikacji." })])]));
}
function saveData(key, value, before) {
  say("data-msg", "Zapisuję…");
  return api("content/data", { key, value }).then(() => {
    say("data-msg", value ? "Zapisane. Telefony pobiorą zmianę przy następnym otwarciu aplikacji." : "");
    if (!value) toast("Przywrócono wartość z aplikacji.", { ms: 8000, action: { text: "Cofnij", run: () => saveData(key, before) } });
    clean("data-form");
    loadContent();
  }).catch((e) => say("data-msg", apiError(e), true));
}

// ---------- ustawienia aplikacji (zdalna konfiguracja) ----------

let configFlags = {};
/** Cała wczytana konfiguracja: zapis zmienia tylko pola z formularza, reszta zostaje. */
let configLoaded = null;
const FLAGS = [["review_prompt", "Prośba o ocenę w sklepie"], ["family_tree", "Drzewo rodzinne"], ["food_amount", "Ilość jedzenia i wykres"],
  ["emergency_guide", "Tryb alarmowy z pytaniami"], ["month_recap", "Podsumowanie miesiąca"], ["seasonal_tips", "Porady sezonowe"], ["content_report", "„Zgłoś błąd w treści”"]];
const FREE = [["more_photos", "Zdjęcia bez limitu"], ["export", "Eksport danych"], ["pdf_pro", "Raport PDF Pro"], ["year_report", "Raport roczny"], ["supplies", "Zapasy"],
  ["recurring", "Stałe wydatki"], ["insights", "Wnioski"], ["feeding_plan", "Plan karmienia"], ["syringe", "Karmienie strzykawką"], ["litters", "Mioty"],
  ["pedigree", "Rodowód"], ["family_tree", "Drzewo rodzinne"], ["food_chart", "Wykres jedzenia"], ["homes", "Domy"], ["voice", "Notatki głosowe"], ["film", "Film ze zdjęć"]];

const langInputs = (id) => LANGS.forEach((l) => $(id).append(el("label", {}, [l[1], el("input", { type: "text", maxlength: "300", "data-lang": l[0] })])));
const setLangs = (id, map) => all("input", $(id)).forEach((i) => { i.value = (map || {})[i.dataset.lang] || ""; });
const getLangs = (id) => Object.fromEntries(all("input", $(id)).filter((i) => i.value.trim()).map((i) => [i.dataset.lang, i.value.trim()]));
const checks = (id, list) => list.forEach((f) => $(id).append(el("label", { class: "check" }, [el("input", { type: "checkbox", "data-name": f[0] }), el("span", { text: f[1] })])));
const legalText = (map) => Object.keys(map || {}).sort().map((c) => Object.keys(map[c]).sort().map((s) => c + " " + s + " " + map[c][s]).join("\n")).join("\n");
/** Wiersze „AU corn_snake banned” → obiekt; zły wiersz = wyjątek z jego treścią. */
function parseLegal(text) {
  const out = {};
  text.split("\n").map((l) => l.trim()).filter(Boolean).forEach((l) => {
    const m = /^([A-Z]{2})\s+([a-z_]+)\s+(banned|restricted|ok)$/.exec(l);
    if (!m) throw new Error(l);
    (out[m[1]] = out[m[1]] || {})[m[2]] = m[3];
  });
  return out;
}

export function loadConfig() {
  return api("config").then((c) => {
    if (dirty("config-form") && configLoaded) return; // niezapisane zmiany mają pierwszeństwo
    configFlags = c.flags || {};
    configLoaded = c;
    setLangs("config-messages", c.messages);
    setLangs("config-promo", c.promo);
    setLangs("config-whatsnew", c.whatsNew);
    $("config-regions").value = (c.messageRegions || []).join(", ");
    $("config-platform").value = c.messagePlatform || "";
    $("config-promo-target").value = c.promoTarget || "";
    $("config-promo-until").value = c.promoUntil || "";
    $("config-review").value = c.reviewStreak || 7;
    $("config-legal").value = legalText(c.legal);
    all("input", $("config-flags")).forEach((i) => { i.checked = configFlags[i.dataset.name] !== false; });
    all("input", $("config-free")).forEach((i) => { i.checked = (c.freeFeatures || []).includes(i.dataset.name); });
    $("config-paused").checked = !!c.communityPaused;
    $("config-pl").value = c.messagePl || "";
    $("config-en").value = c.messageEn || "";
    $("config-min-android").value = c.minAndroid || 0;
    $("config-min-ios").value = c.minIos || 0;
    $("config-free-pets").value = c.freePets || 3;
    $("config-video-tab").checked = configFlags.video_tab !== false;
    $("config-guest").checked = configFlags.community_guest === true;
    const vt = c.videoTabThreshold == null ? 20 : c.videoTabThreshold;
    $("config-video-threshold").value = vt;
    $("config-video-now").textContent = "Posty z filmem: " + (c.videoPosts || 0) + " (próg " + vt + "). " + (configFlags.video_tab === false ? "Zakładka wyłączona." : (c.videoPosts || 0) >= vt ? "Zakładka widoczna w aplikacji." : "Zakładka jeszcze ukryta, filmy są w zwykłym feedzie.");
    $("config-now").textContent = c.updatedAt ? "Wersja " + c.version + ", zmienione " + when(c.updatedAt) + "." : "Domyślne ustawienia.";
    $("paused-note").hidden = !c.communityPaused;
  }).catch((e) => { $("config-now").textContent = e.status === 404 ? "Serwer jeszcze nie ma tej funkcji (wdróż nową wersję)." : apiError(e); });
}

async function saveConfig() {
  // bez wczytanych ustawień zapis skasowałby pola, których formularz nie zna
  if (!configLoaded) { say("config-msg", "Ustawienia jeszcze się nie wczytały. Odśwież panel i spróbuj ponownie.", true); return; }
  let legal;
  try { legal = parseLegal($("config-legal").value); } catch (e) { say("config-msg", "Nie rozumiem zasady prawa: „" + e.message + "”.", true); return; }
  const free = (configLoaded.freeFeatures || []).filter((f) => !FREE.some((x) => x[0] === f));
  all("input", $("config-free")).forEach((i) => { if (i.checked) free.push(i.dataset.name); });
  const flags = Object.assign({}, configFlags);
  all("input", $("config-flags")).forEach((i) => { if (i.checked) delete flags[i.dataset.name]; else flags[i.dataset.name] = false; });
  flags.video_tab = $("config-video-tab").checked;
  if ($("config-guest").checked) flags.community_guest = true; else delete flags.community_guest;
  const int = (id) => parseInt($(id).value, 10) || 0;
  const body = Object.assign({}, configLoaded, {
    messages: getLangs("config-messages"), promo: getLangs("config-promo"), whatsNew: getLangs("config-whatsnew"),
    messageRegions: $("config-regions").value.toUpperCase().split(/[\s,;]+/).filter(Boolean), messagePlatform: $("config-platform").value,
    promoTarget: $("config-promo-target").value, promoUntil: $("config-promo-until").value, reviewStreak: int("config-review") || 7, freeFeatures: free, legal,
    communityPaused: $("config-paused").checked, messagePl: $("config-pl").value.trim(), messageEn: $("config-en").value.trim(),
    minAndroid: int("config-min-android"), minIos: int("config-min-ios"), videoTabThreshold: Math.max(0, int("config-video-threshold")), freePets: int("config-free-pets") || 3, flags,
  });
  if (body.communityPaused && !(await ask({ title: "Wstrzymać społeczność?", text: "Nikt (poza moderatorami) nie doda posta, komentarza ani reakcji.", ok: "Wstrzymaj i zapisz", danger: true }))) return;
  const raised = [["Android", "minAndroid"], ["iOS", "minIos"]].filter((m) => body[m[1]] > (configLoaded[m[1]] || 0));
  if (raised.length && !(await ask({ title: "Podnieść minimalną wersję?", danger: true, ok: "Wymuś aktualizację i zapisz",
    text: raised.map((m) => m[0] + ": " + (configLoaded[m[1]] || 0) + " na " + body[m[1]]).join(", ") + ". To numer buildu, nie „1.1”. Każdy z niższym numerem zobaczy tylko „Zaktualizuj aplikację”." }))) return;
  say("config-msg", "Zapisuję…");
  return api("config/save", body).then(() => {
    say("config-msg", "Zapisane. Aplikacje pobiorą zmianę w ciągu kilku minut (przy otwarciu).");
    clean("config-form");
    loadConfig();
  }).catch((e) => say("config-msg", apiError(e), true));
}

// ---------- historia zmian ----------

/** Przy ustawieniach pokazujemy tylko pola, które się zmieniły. */
function changes(h) {
  if (h.kind !== "config") return [["", h.before || "(z aplikacji)", h.after || "(z aplikacji)"]];
  let a = {}, b = {};
  try { a = JSON.parse(h.before) || {}; b = JSON.parse(h.after) || {}; } catch (e) { return [["", h.before || "", h.after || ""]]; }
  return Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => [k, JSON.stringify(a[k]), JSON.stringify(b[k])]);
}
export function loadHistory() { return loadInto("list-historia", "history", null, drawHistory); }
function drawHistory(d) {
  const box = $("list-historia"), items = d.items || [];
  if (!items.length) { box.replaceChildren(empty("Brak zmian", "Każda zmiana ustawień i treści zostawi tu ślad, który da się cofnąć.")); return; }
  box.replaceChildren(...items.map((h) => {
    const name = h.kind === "config" ? "Ustawienia aplikacji" : h.kind === "text" ? "Tekst " + h.key + " (" + h.lang + ")" : h.key, diff = changes(h);
    return el("article", { class: "item" }, [
      el("div", { class: "row between" }, [el("b", { class: "break", text: name }), el("span", { class: "when", text: when(h.at) + ", " + h.admin.slice(0, 8) })]),
      ...(diff.length ? diff.map((c) => el("div", { class: "diff" }, [c[0] ? el("code", { text: c[0] }) : null, el("del", { text: c[1] == null ? "brak" : c[1] }), el("ins", { text: c[2] == null ? "brak" : c[2] })])) : [el("p", { class: "hint", text: "Bez różnic." })]),
      button([icon("undo"), "Przywróć stan sprzed tej zmiany"], "btn", async () => {
        if (!(await ask({ title: "Przywrócić poprzednią wartość?", text: name, ok: "Przywróć" }))) return;
        api("history/revert", { id: h.id }).then((res) => { drawHistory(res); loadConfig(); loadContent(); toast("Przywrócono."); }).catch((e) => toast(apiError(e), { error: true }));
      }),
    ]);
  }));
}

// ---------- temat tygodnia ----------

export function drawWeekly(w) {
  $("weekly-now").replaceChildren(...(w ? [el("b", { text: "„" + w.pl + "”" }), el("span", { text: "do " + when(w.until) })] : [el("b", { text: "Nie ma tematu" }), el("span", { text: "Aplikacja nic teraz nie pokazuje nad postami." })]));
  $("weekly-clear").hidden = !w;
  if (w && !dirty("weekly-form")) { $("weekly-pl").value = w.pl; $("weekly-en").value = w.en; }
}
async function saveWeekly(days) {
  const body = { pl: $("weekly-pl").value.trim(), en: $("weekly-en").value.trim(), days };
  if (days > 0 && !body.pl) { say("weekly-msg", "Wpisz temat po polsku.", true); $("weekly-pl").focus(); return; }
  if (!days && !(await ask({ title: "Usunąć temat tygodnia?", text: "Zniknie z aplikacji od razu.", ok: "Usuń temat", danger: true }))) return;
  say("weekly-msg", "Zapisuję…");
  api("topic", body).then(() => {
    say("weekly-msg", days > 0 ? "Temat ustawiony, aplikacja pokaże go nad postami." : "Temat usunięty.");
    clean("weekly-form");
    if (days <= 0) { $("weekly-pl").value = ""; $("weekly-en").value = ""; }
    return api("stats").then(hooks.stats);
  }).catch((e) => say("weekly-msg", apiError(e), true));
}

// ---------- linki kampanii ----------

function campaignLink() {
  const name = $("campaign-name").value.trim().toLowerCase(), ok = /^[a-z0-9][a-z0-9-]{0,39}$/.test(name);
  const link = ok ? API + "/p/" + APP + "/go/" + name + "?to=" + $("campaign-target").value : "";
  $("campaign-link").textContent = link || (name ? "Nazwa: małe litery, cyfry i myślniki (np. wiosna-2027)." : "Wpisz nazwę, a link pojawi się tutaj.");
  $("campaign-copy").disabled = !link;
  return link;
}
export function loadCampaigns() {
  return loadInto("campaign-stats", "campaigns", null, (r) => {
    const list = r.campaigns || [];
    $("campaign-stats").replaceChildren(list.length ? table(["Kampania", "Dziś", "7 dni", "90 dni", "Ostatnio"], list.map((c) => [c.campaign, c.today, c.last7, c.total, c.lastDay ? day(c.lastDay) : "–"])) : empty("Jeszcze nikt nie kliknął", "Wklej link do posta, a kliknięcia pojawią się tutaj."));
  });
}

// ---------- zdarzenia ----------

export function setup(h) {
  hooks = h;
  ["config-messages", "config-promo", "config-whatsnew"].forEach(langInputs);
  checks("config-flags", FLAGS);
  checks("config-free", FREE);
  LANGS.forEach((l) => $("content-lang").append(el("option", { value: l[0], text: l[1] })));
  dataHelp();
  campaignLink();
  const submit = (id, f) => $(id).addEventListener("submit", (ev) => { ev.preventDefault(); f(); });
  submit("weekly-form", () => saveWeekly(parseInt($("weekly-days").value, 10)));
  $("weekly-clear").addEventListener("click", () => saveWeekly(0));
  submit("config-form", saveConfig);
  $("content-lang").addEventListener("change", loadContent);
  submit("content-form", () => {
    const key = $("content-key").value.trim(), text = $("content-text").value.trim();
    if (!TEXT_KEY.test(key)) { say("content-msg", "Klucz musi zaczynać się od emergency_, alert_, diet_tip_ albo stasis_.", true); return; }
    if (!text) { say("content-msg", "Wpisz tekst (żeby usunąć poprawkę, użyj „Usuń” na liście).", true); return; }
    saveContent($("content-lang").value, key, text);
  });
  $("data-kind").addEventListener("change", dataHelp);
  submit("data-form", async () => {
    const key = $("data-key").value.trim(), value = $("data-value").value.trim();
    if (!key || !value) { say("data-msg", "Wpisz klucz i wartość.", true); return; }
    const full = $("data-kind").value + ":" + key;
    if (await ask({ title: "Zmienić we wszystkich telefonach?", text: full + " = " + value + ". Zmiana działa w każdym języku.", ok: "Zapisz zmianę" })) saveData(full, value);
  });
  $("campaign-name").addEventListener("input", campaignLink);
  $("campaign-target").addEventListener("change", campaignLink);
  submit("campaign-form", () => {
    const link = campaignLink();
    if (link) copy(link).then(() => say("campaign-msg", "Skopiowane. Kliknięcia pojawią się w tabeli poniżej.")).catch(() => say("campaign-msg", "Zaznacz link i skopiuj go ręcznie.", true));
  });
  // niezapisane zmiany: automatyczne odświeżenie nie może ich skasować
  ["config-form", "weekly-form", "content-form", "data-form"].forEach((id) => $(id).addEventListener("input", (ev) => { if (ev.target.id !== "content-lang" && ev.target.id !== "data-kind") $(id).dataset.dirty = "1"; }));
}
export const unsaved = () => ["config-form", "weekly-form", "content-form", "data-form"].filter(dirty);
export function dropDrafts() { unsaved().forEach(clean); }
