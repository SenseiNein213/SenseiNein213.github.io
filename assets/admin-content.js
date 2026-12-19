/* Panel Łąka: Treści i ustawienia. Błędy od użytkowników, poprawki tekstów, normy, ustawienia aplikacji (od 1.3: karty kampanii,
   „Jest nowa wersja”, nagroda za polecenie), historia, temat tygodnia, linki kampanii. */
import { $, el, all, api, APP, LANGS, button, when, ago, apiError, toast, ask, say, dirty, clean, copy, reconcile, empty, loadInto, translateAll, day, icon, upload, media, plural } from "./admin-core.js";
import { table } from "./admin-charts.js";
import * as gallery from "./admin-gallery.js";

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
// 1.3 (GOLD): także warianty przypomnień, pierwszy tydzień, karty Dziś, zmiany wagi i zdania ekranu Plus (działa tylko w 1.3)
const TEXT_KEY = /^(emergency_|alert_|diet_tip_|stasis_|reminder_v_|firstweek_|fw_|slot_|delta_|plus_pitch_)[a-z0-9_]+$/;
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
/** GOLD 1.3: wyłączniki awaryjne (domyślnie włączone; odznaczone = false). Nazwy takie jak w aplikacji (RemoteConfig.flag). */
const GOLD_FLAGS = [["gold_firstweek", "Pierwszy tydzień i 30 dni (karty na Dziś)"], ["gold_delta", "„Co nowego od ostatniego razu” (zmiany wagi i nawyków)"],
  ["gold_welcomeback", "Karta „Dobrze, że wracasz”"], ["gold_moments_today", "Urodziny, „u nas od” i „Miesiąc temu” na Dziś"], ["gold_week", "Karta „Twój tydzień”"],
  ["gold_widget_hint", "Podpowiedź o widżecie"], ["gold_dose_all", "„Wszystkie dawki naraz” na liście Do zrobienia"], ["gold_litter", "Mioty: wspólne karty i notatki miotu"],
  ["gold_legacy_cards", "Karty zwierzaka po stracie (pamiątki)"], ["gold_onboarding", "Nowy start dla nowych osób (wybór gatunku, pierwszy zapis)"],
  ["gold_consent", "Pytanie o zgodę na statystyki przy starcie"], ["gold_teaser", "Podgląd z kłódką (nastrój, notatki głosowe)"],
  ["gold_moments", "Momenty Plusa: 3. zwierzak, 25. zdjęcie, „Wszystko zrobione”"], ["gold_plus_welcome", "Karta powitalna Plusa po minucie i po 12 miesiącach"],
  ["gold_referral_moments", "Linijki o poleceniu po udostępnieniu i po zrobionych zadaniach"],
  ["gold_morph", "Odmiany barwne (wzory i kolory zwierzaka)"], ["gold_reminders", "Nowe teksty i wygląd przypomnień"], ["gold_units", "Jednostki i formaty regionalne"],
  ["gold_weigh_day", "Dzień ważenia"], ["gold_water_day", "Dzień wody"], ["gold_slow_season", "Zimowe zwolnienie przypomnień"], ["gold_widget_ok", "Przycisk „Zrobione” na widżecie"],
  ["gold_med_group", "Leki stada w jednym powiadomieniu"], ["gold_care_actions", "Przyciski akcji w powiadomieniach"], ["gold_time_sensitive", "Powiadomienia „pilne czasowo” (iOS)"]];
/** GOLD 1.3 (P3 2.0.5): progi liczbowe; aplikacja ma twarde minimum, panel może tylko zwolnić. [klucz, etykieta, podpowiedź, domyślnie] */
const GOLD_NUMBERS = [["plus_start_day", "Pierwszy moment Plusa najwcześniej w dniu", "minimum 3", 3], ["plus_gap_days", "Odstęp między momentami (dni)", "minimum 3", 3],
  ["plus_allok_days", "Odstęp po „Wszystko zrobione” (dni)", "minimum 14", 14], ["plus_photo_warn", "Zdjęcie, od którego mówimy o limicie", "tylko 20–29", 25],
  ["referral_share_days", "Odstęp linijki o poleceniu (dni)", "minimum 14", 14], ["teaser_hide_days", "Po ukryciu podglądu wraca po (dni)", "minimum 30", 30]];
const FREE = [["more_photos", "Zdjęcia bez limitu"], ["export", "Eksport danych"], ["pdf_pro", "Raport PDF Pro"], ["year_report", "Raport roczny"], ["supplies", "Zapasy"],
  ["recurring", "Stałe wydatki"], ["insights", "Wnioski"], ["feeding_plan", "Plan karmienia"], ["syringe", "Karmienie strzykawką"], ["litters", "Mioty"],
  ["pedigree", "Rodowód"], ["family_tree", "Drzewo rodzinne"], ["food_chart", "Wykres jedzenia"], ["homes", "Domy"], ["voice", "Notatki głosowe"], ["film", "Film ze zdjęć"]];

const langInputs = (id) => LANGS.forEach((l) => $(id).append(el("label", {}, [l[1], el("input", { type: "text", maxlength: "300", "data-lang": l[0] })])));
const setLangs = (id, map) => all("input", $(id)).forEach((i) => { i.value = (map || {})[i.dataset.lang] || ""; });
const getLangs = (id) => Object.fromEntries(all("input", $(id)).filter((i) => i.value.trim()).map((i) => [i.dataset.lang, i.value.trim()]));
const checks = (id, list) => list.forEach((f) => $(id).append(el("label", { class: "check" }, [el("input", { type: "checkbox", "data-name": f[0] }), el("span", { text: f[1] })])));
/** Pola liczbowe sekcji „Momenty Plusa”: puste = domyślnie (klucz nie jest wysyłany). */
const numberInputs = (id, list) => list.forEach((f) => $(id).append(el("label", {}, [f[1] + " (" + f[2] + ", domyślnie " + f[3] + ")",
  el("input", { type: "number", inputmode: "numeric", min: "0", max: "365", step: "1", placeholder: String(f[3]), "data-key": f[0] })])));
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
    setLangs("config-update-notes", c.updateNotes);
    drawCards(c.cards || []);
    $("config-latest-android").value = c.latestAndroid || "";
    $("config-latest-android-code").value = c.latestAndroidCode || 0;
    $("config-latest-android-since").value = c.latestAndroidSince || "";
    $("config-latest-ios-auto").checked = c.latestIosAuto !== false;
    $("config-latest-ios").value = c.latestIos || "";
    $("config-latest-ios-min").value = c.latestIosMinOs || "";
    $("config-latest-ios-since").value = c.latestIosSince || "";
    $("config-update-every").value = c.updateEvery || 7;
    iosAuto();
    $("config-ios-now").textContent = c.latestIos ? "App Store: " + c.latestIos + (c.latestIosSince ? " od " + day(c.latestIosSince) : "") + (c.latestIosMinOs ? ", wymaga iOS " + c.latestIosMinOs : "") + "." : "App Store: jeszcze nie sprawdzono (serwer sprawdza co 6 godzin).";
    $("config-referral-days").value = String(c.referralDays || 30);
    $("config-referral-friend").value = String(c.referralFriendDays || 3);
    $("config-regions").value = (c.messageRegions || []).join(", ");
    $("config-platform").value = c.messagePlatform || "";
    $("config-promo-target").value = c.promoTarget || "";
    $("config-promo-until").value = c.promoUntil || "";
    $("config-review").value = c.reviewStreak || 7;
    $("config-legal").value = legalText(c.legal);
    all("input", $("config-flags")).concat(all("input", $("config-gold-flags"))).forEach((i) => { i.checked = configFlags[i.dataset.name] !== false; });
    all("input", $("config-numbers")).forEach((i) => { const v = (c.numbers || {})[i.dataset.key]; i.value = v == null ? "" : String(v); });
    all("input", $("config-free")).forEach((i) => { i.checked = (c.freeFeatures || []).includes(i.dataset.name); });
    $("config-paused").checked = !!c.communityPaused;
    $("config-pl").value = c.messagePl || "";
    $("config-en").value = c.messageEn || "";
    $("config-min-android").value = c.minAndroid || 0;
    $("config-min-ios").value = c.minIos || 0;
    // limit darmowych zwierzakow jest staly (3, decyzja 17 gru 2026); 1.3+ ignoruje to pole, panel go nie zmienia (zapis zostawia wartosc z serwera dla 1.1 i 1.2)
    const fp = c.freePets || 3;
    $("config-free-pets").textContent = "Darmowe zwierzaki (limit bez Plus): 3, stałe. Od wersji 1.3 aplikacja nie bierze tej liczby z serwera, a panel jej nie zmienia."
      + (fp !== 3 ? " Uwaga: na serwerze zapisane jest " + fp + " i wersje 1.1–1.2 nadal tego używają." : "");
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
  all("input", $("config-flags")).concat(all("input", $("config-gold-flags"))).forEach((i) => { if (i.checked) delete flags[i.dataset.name]; else flags[i.dataset.name] = false; });
  // progi liczbowe: tylko pola z wartością; serwer przyjmuje 0–365 i znane klucze, aplikacja i tak stosuje swoje minimum
  const numbers = {};
  for (const i of all("input", $("config-numbers"))) {
    if (i.value.trim() === "") continue;
    const n = Number(i.value);
    if (!Number.isInteger(n) || n < 0 || n > 365) { say("config-msg", "Pole „" + i.parentElement.firstChild.textContent.trim() + "” przyjmuje liczbę od 0 do 365.", true); return; }
    numbers[i.dataset.key] = n;
  }
  flags.video_tab = $("config-video-tab").checked;
  if ($("config-guest").checked) flags.community_guest = true; else delete flags.community_guest;
  const int = (id) => parseInt($(id).value, 10) || 0;
  const body = Object.assign({}, configLoaded, {
    messages: getLangs("config-messages"), promo: getLangs("config-promo"), whatsNew: getLangs("config-whatsnew"),
    messageRegions: $("config-regions").value.toUpperCase().split(/[\s,;]+/).filter(Boolean), messagePlatform: $("config-platform").value,
    promoTarget: $("config-promo-target").value, promoUntil: $("config-promo-until").value, reviewStreak: int("config-review") || 7, freeFeatures: free, legal,
    communityPaused: $("config-paused").checked, messagePl: $("config-pl").value.trim(), messageEn: $("config-en").value.trim(),
    minAndroid: int("config-min-android"), minIos: int("config-min-ios"), videoTabThreshold: Math.max(0, int("config-video-threshold")), flags, numbers,
    // 1.3: karty kampanii, „Jest nowa wersja”, nagroda za polecenie (pola liczone przez serwer — targets, announcements — serwer i tak pomija)
    cards: readCards(), updateNotes: getLangs("config-update-notes"), updateEvery: int("config-update-every") || 7,
    latestAndroid: $("config-latest-android").value.trim(), latestAndroidCode: int("config-latest-android-code"), latestAndroidSince: $("config-latest-android-since").value,
    latestIosAuto: $("config-latest-ios-auto").checked, latestIos: $("config-latest-ios").value.trim(), latestIosMinOs: $("config-latest-ios-min").value.trim(), latestIosSince: $("config-latest-ios-since").value,
    referralDays: int("config-referral-days") || 30, referralFriendDays: int("config-referral-friend") || 3,
  });
  delete body.targets; delete body.announcements;
  if (body.promoTarget === "plus" || body.promoTarget === "referral") { say("config-msg", "Baner dla 1.2 nie może prowadzić do Plusa ani poleceń. Użyj karty kampanii.", true); return; }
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

// ---------- karty kampanii, „Jest nowa wersja” (od 1.3) ----------

const SITE = "https://tinypawsapp.com";
/** Cele linków i przycisków (P1 §2.4). Nowe działają od 1.3; starsze wersje otwierają przy nich Dziś. */
export const TARGETS = [["today", "Dziś"], ["pets", "Zwierzaki"], ["community", "Społeczność"], ["more", "Więcej"], ["referral", "Poleć znajomym"], ["plus", "Plus"], ["checklist", "Checklisty"],
  ["food", "Co może jeść"], ["weigh", "Ważenie wszystkich"], ["water", "Dziennik wody"], ["add_pet", "Dodaj zwierzaka"], ["firstdays", "Pierwsze 30 dni"], ["guide", "Czy to pilne?"]];
export const NEW_TARGETS = ["food", "weigh", "water", "add_pet", "firstdays", "guide"];
const OFFER_TARGETS = ["plus", "referral"];
export const targetName = (t) => (TARGETS.find((x) => x[0] === t) || [t, t])[1] + (NEW_TARGETS.includes(t) ? " (od 1.3; starsze wersje otworzą Dziś)" : "");
/** Data ISO za [n] dni (lokalnie). */
export const isoDay = (n) => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const list = (v) => v.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);

function iosAuto() {
  const auto = $("config-latest-ios-auto").checked;
  ["config-latest-ios", "config-latest-ios-min", "config-latest-ios-since"].forEach((id) => { $(id).disabled = auto; });
}

/**
 * Teksty w 12 językach: polski i angielski widoczne, reszta w rozwinięciu. Zwraca węzeł z metodą read()
 * (mapa język → tekst, bez pustych) i set(mapa).
 */
export function langBlock(label, max, map, multiline) {
  const field = (l) => el(multiline ? "textarea" : "input", Object.assign({ "data-lang": l[0], maxlength: String(max) }, multiline ? { rows: "3" } : { type: "text" }));
  const inputs = {};
  const main = LANGS.slice(0, 2).map((l) => el("label", {}, [label + " (" + l[1] + ")", (inputs[l[0]] = field(l))]));
  const rest = LANGS.slice(2).map((l) => el("label", {}, [l[1], (inputs[l[0]] = field(l))]));
  const node = el("div", { class: "lang-block" }, [...main, el("details", {}, [el("summary", { text: label + ": pozostałe 10 języków (brak = angielski)" }), el("div", { class: "langs" }, rest)])]);
  node.read = () => Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value.trim()]).filter((e) => e[1]));
  node.set = (m) => Object.entries(inputs).forEach(([k, i]) => { i.value = (m || {})[k] || ""; });
  node.fill = (m) => Object.entries(m || {}).forEach(([k, v]) => { if (inputs[k] && !inputs[k].value.trim() && v) inputs[k].value = v; });
  node.set(map);
  return node;
}

/**
 * „Przetłumacz na pozostałe 10 języków”: z angielskiego (a bez niego z polskiego) przez tłumacza serwera. Wynik trafia tylko
 * do pustych pól, do poprawki; nic nie zapisuje się samo.
 */
export async function translateBlocks(blocks, msg) {
  const src = blocks.map((b) => { const m = b.read(); return m.en || m.pl || ""; });
  if (!src.some(Boolean)) { say(msg, "Najpierw wpisz tekst po angielsku albo po polsku.", true); return; }
  say(msg, "Tłumaczę…");
  let done = 0;
  for (const l of LANGS.slice(2)) {
    try {
      const res = await api("translate", { texts: src, lang: l[0] });
      (res.items || []).forEach((t, i) => { if (t && t.text && src[i]) blocks[i].fill({ [l[0]]: t.text }); });
      done++;
    } catch (e) { say(msg, apiError(e), true); return; }
  }
  say(msg, done ? "Przetłumaczone na " + done + " języków. Sprawdź i popraw przed zapisem." : "");
}

/** Obraz z panelu: wgranie na serwer (zapis od nowa, bez metadanych) i podgląd w kadrze 16:9. */
export function imagePicker(path, w, h, onChange) {
  const preview = el("div", { class: "spot-img" + (path ? "" : " none") }, path ? [el("img", { src: media(path), alt: "" })] : [el("span", { text: "Bez obrazu: aplikacja pokaże ilustrację zwierzaków." })]);
  const note = el("p", { class: "hint" });
  const input = el("input", { type: "file", accept: "image/jpeg,image/png", hidden: true });
  const state = { path: path || "", w: w || 0, h: h || 0 };
  const show = () => {
    preview.classList.toggle("none", !state.path);
    preview.replaceChildren(state.path ? el("img", { src: media(state.path), alt: "" }) : el("span", { text: "Bez obrazu: aplikacja pokaże ilustrację zwierzaków." }));
    note.textContent = state.path && (state.w < 1200 || state.h < 675) ? "Obraz ma " + state.w + "×" + state.h + " px; zalecane co najmniej 1200×675. Ważna część obrazu na środku (brzegi mogą być przycięte)." : state.path ? "Ważna część obrazu na środku (brzegi mogą być przycięte)." : "";
    onChange(state);
  };
  input.addEventListener("change", () => {
    const f = input.files && input.files[0];
    if (!f) return;
    note.textContent = "Wgrywam…";
    upload("announcements/image", f).then((r) => { state.path = r.path; state.w = r.w; state.h = r.h; show(); })
      .catch((e) => { note.textContent = apiError(e); });
  });
  const node = el("div", { class: "image-pick" }, [preview, el("div", { class: "row" }, [
    button("Wybierz obraz", "btn", () => input.click()),
    button("Bez obrazu", "btn", () => { state.path = ""; state.w = 0; state.h = 0; show(); }),
  ]), note, input,
  el("p", { class: "hint", text: "Własne zdjęcie albo z licencją. Zdjęcie zwierzaka z aplikacji tylko za zgodą autora na pokazanie poza aplikacją." })]);
  show();
  return node;
}

function cardEditor(c) {
  const box = el("fieldset", { class: "card-edit panel" });
  const id = el("input", { type: "text", maxlength: "40", value: c.id || "", placeholder: "np. pokarmy-zima", autocapitalize: "none", spellcheck: "false" });
  const enabled = el("input", { type: "checkbox" }); enabled.checked = c.enabled !== false;
  const target = el("select", {}, [el("option", { value: "", text: "bez przycisku (sam tekst)" }), ...TARGETS.map((t) => el("option", { value: t[0], text: targetName(t[0]) }))]);
  target.value = c.target || "";
  const meadow = el("input", { type: "checkbox" }); meadow.checked = !!c.meadow;
  const from = el("input", { type: "date", value: c.from || "" }), until = el("input", { type: "date", value: c.until || "" });
  const regions = el("input", { type: "text", maxlength: "300", value: (c.regions || []).join(", "), placeholder: "puste = wszystkie" });
  const exclude = el("input", { type: "text", maxlength: "300", value: (c.excludeRegions || []).join(", ") });
  const platform = el("select", {}, [el("option", { value: "", text: "Android i iOS" }), el("option", { value: "android", text: "tylko Android" }), el("option", { value: "ios", text: "tylko iOS" })]);
  platform.value = c.platform || "";
  const minA = el("input", { type: "number", min: "0", step: "1", value: String(c.minAndroid || 0) }), minI = el("input", { type: "number", min: "0", step: "1", value: String(c.minIos || 0) });
  const species = el("input", { type: "text", maxlength: "300", value: (c.species || []).join(", "), placeholder: "np. rabbit, guinea_pig (puste = wszyscy)", autocapitalize: "none", spellcheck: "false" });
  const lossSafe = el("input", { type: "checkbox" }); lossSafe.checked = !!c.lossSafe;
  const priority = el("input", { type: "number", min: "0", max: "100", step: "1", value: String(c.priority == null ? 50 : c.priority) });
  const title = langBlock("Tytuł", 60, c.title), text = langBlock("Tekst", 160, c.text, true), btn = langBlock("Przycisk", 24, c.button), alt = langBlock("Opis obrazu", 120, c.imageAlt);
  const img = { path: c.image || "", w: 0, h: 0 };
  const msg = el("p", { class: "msg", role: "status" });
  msg.id = "card-msg-" + Math.random().toString(36).slice(2);
  const sync = () => { lossSafe.disabled = OFFER_TARGETS.includes(target.value); if (lossSafe.disabled) lossSafe.checked = false; };
  target.addEventListener("change", sync);
  box.append(
    el("legend", { text: c.id ? "Karta " + c.id : "Nowa karta" }),
    el("label", {}, ["Identyfikator (małe litery, cyfry, myślniki)", id]),
    el("label", { class: "check" }, [enabled, el("span", { text: "Włączona" })]),
    title, text, btn,
    el("div", { class: "row" }, [button("Przetłumacz na pozostałe 10 języków", "btn", () => translateBlocks([title, text, btn, alt], msg.id))]), msg,
    el("label", {}, ["Przycisk prowadzi do", target]),
    el("label", { class: "check" }, [meadow, el("span", {}, ["Drugi przycisk „Zobacz zdjęcia innych”", el("small", { text: "Dla tematu Łąki. Znika w trybie dziecka, bez Społeczności i po stracie." })])]),
    el("div", { class: "row" }, [el("label", {}, ["Od (włącznie)", from]), el("label", {}, ["Do (włącznie, najwyżej 62 dni)", until])]),
    el("details", {}, [el("summary", { text: "Kto zobaczy (kraje, system, wersje, gatunki)" }),
      el("label", {}, ["Tylko kraje (kody po przecinku)", regions]), el("label", {}, ["Bez krajów", exclude]), el("label", {}, ["System", platform]),
      el("div", { class: "row" }, [el("label", {}, ["Od buildu Android (0 = każda wersja z kartami)", minA]), el("label", {}, ["Od buildu iOS", minI])]),
      el("label", {}, ["Gatunki (co najmniej 1 aktywny zwierzak)", species])]),
    el("label", { class: "check" }, [lossSafe, el("span", {}, ["Bezpieczna po stracie", el("small", { text: "Może się pokazać w 30 dni po stracie zwierzaka. Nigdy przy Plusie i poleceniach." })])]),
    el("label", {}, ["Priorytet (0–100, wyższy wygrywa)", priority]),
    imagePicker(c.image, 0, 0, (s) => { img.path = s.path; img.w = s.w; img.h = s.h; }), alt,
    el("div", { class: "row end" }, [button("Usuń kartę", "btn danger", async () => {
      if (await ask({ title: "Usunąć kartę?", text: (id.value || "Nowa karta") + ": zniknie z aplikacji po zapisie ustawień.", ok: "Usuń", danger: true })) { box.remove(); $("config-form").dataset.dirty = "1"; }
    })]),
  );
  sync();
  box.read = () => ({
    id: id.value.trim().toLowerCase(), enabled: enabled.checked, title: title.read(), text: text.read(), button: btn.read(), target: target.value, meadow: meadow.checked,
    from: from.value, until: until.value, regions: list(regions.value.toUpperCase()), excludeRegions: list(exclude.value.toUpperCase()), platform: platform.value,
    minAndroid: parseInt(minA.value, 10) || 0, minIos: parseInt(minI.value, 10) || 0, species: list(species.value.toLowerCase()), lossSafe: lossSafe.checked,
    priority: Math.max(0, Math.min(100, parseInt(priority.value, 10) || 0)), image: img.path, imageAlt: alt.read(),
  });
  return box;
}
function drawCards(cards) {
  $("config-cards").replaceChildren(...cards.map(cardEditor));
  $("cards-empty").hidden = cards.length > 0;
}
function readCards() { return all(".card-edit", $("config-cards")).map((b) => b.read()); }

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

// ---------- temat (tydzień, miesiąc, wydarzenie; PN N3) ----------

/** Etykieta karty (spot_week / spot_month / spot_event) i jej odpowiedniki w panelu. */
const TOPIC_KIND = { week: ["Temat tygodnia", "Topic of the week"], month: ["Temat miesiąca", "Topic of the month"], event: ["Wydarzenie", "Event"] };
export const TOPIC_MAX_EVENT = 62;
/** Cele drugiego przycisku: lista P1 bez Plusa i poleceń (temat to nie miejsce na ofertę). */
export const TOPIC_TARGETS = () => TARGETS.filter((t) => !OFFER_TARGETS.includes(t[0]));
const ymd = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const at12 = (s) => new Date(String(s).slice(0, 10) + "T12:00:00");
/** Dzień (lokalnie) z chwili ISO: „2027-01-05T23:00:00Z” w Polsce to 6 stycznia. */
/** „2027-01-31” → „31 stycznia” (bez dnia tygodnia, żeby pasowało po „od”, „do”, „na”). */
export const longDay = (d) => at12(d).toLocaleDateString("pl-PL", { day: "numeric", month: "long" });
export const localDay = (iso) => ymd(new Date(iso));
/** Dni między datami ISO (b − a), bez kłopotu ze zmianą czasu. */
export const daysBetween = (a, b) => Math.round((at12(b) - at12(a)) / 864e5);

/**
 * Ile dni trwa temat. Tydzień: 3/7/14 z listy. Miesiąc: do tego samego dnia następnego miesiąca (28–31).
 * Wydarzenie: od–do włącznie, 1–62. Zwraca {days, end (ostatni dzień, ISO), error}.
 */
export function topicSpan(kind, start, days, to) {
  if (kind === "month") {
    const s = at12(start), e = new Date(s); e.setMonth(s.getMonth() + 1);
    if (e.getDate() !== s.getDate()) e.setDate(0); // 31 stycznia → 28/29 lutego
    const n = daysBetween(start, ymd(e));
    return { days: n, end: ymd(new Date(e.getTime() - 864e5)), error: "" };
  }
  if (kind === "event") {
    if (!to) return { days: 0, end: "", error: "Wybierz ostatni dzień wydarzenia." };
    const n = daysBetween(start, to) + 1;
    if (n < 1) return { days: 0, end: to, error: "Koniec wydarzenia nie może być przed początkiem." };
    if (n > TOPIC_MAX_EVENT) return { days: n, end: to, error: "Wydarzenie może trwać najwyżej 62 dni (teraz " + n + ")." };
    return { days: n, end: to, error: "" };
  }
  const n = [3, 7, 14].includes(days) ? days : 7;
  return { days: n, end: ymd(new Date(at12(start).getTime() + (n - 1) * 864e5)), error: "" };
}

/** Błędy tematu z serwera (S6) na zdania; reszta jak w całym panelu. */
const TOPIC_ERRORS = {
  topic_overlap: "Ten termin nachodzi na inny temat. Najwyżej jeden zaplanowany naraz: usuń poprzedni z listy „Zaplanowane” albo wybierz późniejszy dzień.",
  bad_topic_kind: "Nieznany rodzaj tematu.", bad_topic_days: "Temat tygodnia: 3, 7 albo 14 dni; miesiąc: 28–31; wydarzenie: 1–62 dni.",
  bad_topic_from: "Dzień startu nie może być w przeszłości.", bad_topic_target: "Drugi przycisk prowadzi do nieznanego miejsca.",
  bad_topic_image: "Obraz trzeba wgrać przyciskiem „Wybierz obraz”.", topic_text_too_long: "Za długi tekst: zdanie do 90, przycisk do 24, opis obrazu do 120 znaków.",
  topic_button_target: "Drugi przycisk potrzebuje etykiety i celu (albo żadnego z nich).",
  bad_topic_emoji: "Emoji tematu: jeden znak-obrazek (bez liter, cyfr i spacji) albo puste pole.",
};

/** Jeden grafem (flaga czy rodzina z łącznikami to też jeden); gdy przeglądarka nie ma Intl.Segmenter, liczymy znaki Unicode. */
export function graphemes(text) {
  const t = String(text);
  return typeof Intl !== "undefined" && Intl.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(t)].map((x) => x.segment) : [...t];
}
/** Jak na serwerze (FeedRules.topicEmoji): puste albo jeden znak-obrazek, nie litera ani cyfra. Zwraca zdanie błędu albo "". */
export function emojiProblem(text) {
  const t = String(text).trim();
  if (!t) return "";
  if (t.length > 32 || graphemes(t).length !== 1) return "Wpisz jeden znak (jedno emoji), nie kilka.";
  const first = t.codePointAt(0);
  if (first < 0x203c || /^[\p{L}\p{N}\s]/u.test(t)) return "To nie wygląda na emoji. Litery i cyfry nie są dozwolone.";
  return "";
}
const topicError = (e) => TOPIC_ERRORS[e.message] || apiError(e);

const EMOJI_HINT = "Zapisuje się przy temacie i trafia do aplikacji; wersje, które go jeszcze nie pokazują, pomijają je. Bez liter i cyfr.";
/** Liczba zdjęć w podglądzie „ze zdjęciami”, gdy temat jeszcze żadnego nie ma (przykład, nie dane). */
const SAMPLE_PHOTOS = 12;
let topicSub = null, topicBtn = null, topicAlt = null, topicImg = { path: "", w: 0, h: 0 };
let topicActive = null, topicPlanned = [], topicEditing = "", topicEditStart = "", topicsAt = 0;

/** Temat z serwera (pełne mapy języków, z trasy „topics”); bez niej to, co jest w statystykach. */
const topicOf = (w) => w && Object.assign({ id: "", kind: "week", sub: {}, image: "", imageAlt: {}, button: {}, target: "", photos: 0, thumbs: [] }, w);

function topicNow() {
  const w = topicActive;
  const kind = w ? (TOPIC_KIND[w.kind] || TOPIC_KIND.week)[0] : "";
  $("weekly-now").replaceChildren(...(w ? [el("b", { text: "„" + w.pl + "”" }), el("span", { text: kind + ", do " + when(w.until) + (w.photos ? ", " + w.photos + " " + plural(w.photos, ["zdjęcie", "zdjęcia", "zdjęć"]) : "") }),
    w.id ? el("div", { class: "row" }, [button("Zmień ten temat", "btn", () => editTopic(w))]) : null]
    : [el("b", { text: "Nie ma tematu" }), el("span", { text: "Aplikacja nic teraz nie pokazuje na Dziś ani nad postami." })]));
  $("weekly-clear").hidden = !w;
}

export function drawWeekly(w) {
  // statystyki niosą temat w starym kształcie (pl, en, until); pełne dane z „topics”, gdy serwer je ma
  if (!w) topicActive = null;
  else if (!(topicActive && w.id && topicActive.id === w.id)) topicActive = topicOf(w);
  topicNow();
  loadTopics();
  gallery.count();
}

/** Bieżący i zaplanowane tematy (S6: `topics`). Stary serwer (404) = bez listy, reszta działa jak w 1.2. */
export function loadTopics(force) {
  if (!force && Date.now() - topicsAt < 60000) return Promise.resolve();
  topicsAt = Date.now();
  return api("topics").then((r) => {
    // serwer: TopicListDto {topics: [...]} ze stanem scheduled | active | ended; bez stanu (stary kształt) liczymy z zegara
    const now = Date.now(), items = (r.topics || r.items || []).map(topicOf);
    const active = (t) => (t.state ? t.state === "active" : new Date(t.startedAt || 0).getTime() <= now && new Date(t.until).getTime() > now);
    const planned = (t) => (t.state ? t.state === "scheduled" : new Date(t.startedAt || 0).getTime() > now);
    topicActive = items.find(active) || null;
    topicPlanned = items.filter(planned);
    topicNow();
    drawPlanned();
  }).catch((e) => {
    topicsAt = 0;
    $("weekly-planned").replaceChildren(el("li", {}, [el("p", { class: "hint", text: e.status === 404 ? "Planowanie ruszy po wdrożeniu nowej wersji serwera." : apiError(e) })]));
  });
}
function drawPlanned() {
  $("weekly-planned").replaceChildren(...(topicPlanned.length ? topicPlanned.map((t) => el("li", {}, [
    el("code", { text: (TOPIC_KIND[t.kind] || TOPIC_KIND.week)[0] }),
    el("p", {}, [el("b", { text: "„" + t.pl + "”" }), el("br"), el("span", { class: "when", text: "od " + longDay(localDay(t.startedAt)) + " do " + longDay(localDay(new Date(t.until).getTime() - 1)) })]),
    el("div", { class: "row" }, [button("Zmień", "btn", () => editTopic(t)), button("Usuń", "btn danger", () => dropPlanned(t))]),
  ])) : [el("li", {}, [el("p", { class: "hint", text: "Nic nie jest zaplanowane. Wybierz „Od wybranego dnia”, żeby przygotować następny temat z wyprzedzeniem." })])]));
}
async function dropPlanned(t) {
  if (!(await ask({ title: "Usunąć zaplanowany temat?", text: "„" + t.pl + "” od " + longDay(localDay(t.startedAt)) + " nie wystartuje.", ok: "Usuń", danger: true }))) return;
  // serwer usuwa zaplanowany temat trasą „topic” z days: 0 i jego id (FeedService.setWeekly)
  api("topic", { pl: "", en: "", days: 0, id: t.id }).then(() => { toast("Usunięto zaplanowany temat."); if (topicEditing === t.id) freshTopic(); loadTopics(true); })
    .catch((e) => toast(topicError(e), { error: true }));
}

/** Formularz → treść żądania `feed/admin/topic` (PN §2.5: kind, from, days, sub, image, imageAlt, button, target). */
function readTopic() {
  const kind = $("weekly-kind").value, planned = $("weekly-start").value === "date";
  const start = planned ? $("weekly-from").value : topicEditStart || isoDay(0); // zmiana bieżącego tematu: liczymy od jego startu
  const span = topicSpan(kind, start || isoDay(0), parseInt($("weekly-days").value, 10), $("weekly-to").value);
  return {
    body: { pl: $("weekly-pl").value.trim(), en: $("weekly-en").value.trim(), kind, from: planned ? start : "", days: span.days,
      sub: topicSub.read(), image: topicImg.path, imageAlt: topicImg.path ? topicAlt.read() : {}, button: topicBtn.read(), target: $("weekly-target").value,
      emoji: $("weekly-emoji").value.trim(),
      ...(topicEditing ? { id: topicEditing } : {}) },
    span, start, planned,
  };
}

function syncTopicForm() {
  const kind = $("weekly-kind").value, planned = $("weekly-start").value === "date";
  $("weekly-from-wrap").hidden = !planned;
  $("weekly-days-wrap").hidden = kind !== "week";
  $("weekly-to-wrap").hidden = kind !== "event";
  if (planned && !$("weekly-from").value) $("weekly-from").value = isoDay(1);
  $("weekly-from").min = isoDay(1);
  const t = readTopic();
  if (kind === "event") $("weekly-to").min = t.start;
  $("weekly-span").textContent = !t.start ? "Wybierz dzień startu." : t.span.error || (planned ? "Wystartuje " + longDay(t.start) : topicEditStart ? "Trwa od " + longDay(t.start) : "Startuje teraz") + ", ostatni dzień: " + longDay(t.span.end) + " (" + t.span.days + " " + plural(t.span.days, ["dzień", "dni", "dni"]) + ").";
  $("weekly-span").classList.toggle("error", !!t.span.error);
  $("weekly-save").textContent = topicEditing ? "Zapisz zmiany" : planned ? "Zaplanuj temat" : "Ustaw temat";
  const emoji = emojiProblem(t.body.emoji);
  $("weekly-emoji-hint").classList.toggle("error", !!emoji);
  $("weekly-emoji-hint").textContent = emoji || EMOJI_HINT;
  drawTopicPreview(t.body, t.span);
}

/**
 * Podgląd karty Spotlight tematu: jasny i nocny obok siebie (paleta nocna jak w aplikacji, bez zmian), w dwóch stanach:
 * bez zdjęć (pyszczki zwierząt, przycisk „Dodaj swoje zdjęcie”, drugi przycisk z panelu) i ze zdjęciami (miniatury,
 * „Zobacz zdjęcia”). Data końca zamiast liczby dni, nigdy odliczanie.
 */
function drawTopicPreview(b, span) {
  const lang = $("weekly-preview-lang").value, en = lang === "en";
  const withPhotos = $("weekly-preview-state").value === "n";
  const pick = (m) => (m || {})[lang] || (m || {}).en || "";
  const real = !!(topicEditing && topicActive && topicEditing === topicActive.id);
  const realPhotos = real ? topicActive.photos || 0 : 0;
  const photos = withPhotos ? realPhotos || SAMPLE_PHOTOS : 0;
  const sample = withPhotos && !realPhotos;
  const thumbs = withPhotos && real ? (topicActive.thumbs || []).slice(0, 3) : [];
  const tiles = thumbs.length || Math.min(photos, 3);
  const noun = en ? (photos === 1 ? "photo" : "photos") : plural(photos, ["zdjęcie", "zdjęcia", "zdjęć"]);
  const endText = span.end ? (en ? "Until " : "Do ") + at12(span.end).toLocaleDateString(en ? "en-US" : "pl-PL", { day: "numeric", month: "long" }) : "";
  const photoText = photos ? photos + " " + noun : "";
  // zdanie zastępcze jak w aplikacji (meadow_card_text0 / meadow_card_text_n), gdy w panelu nie ma zdania
  const fallback = !photos ? (en ? "Add the first photo to this topic." : "Dodaj pierwsze zdjęcie do tematu.")
    : en ? photos + " " + noun + " so far. Add yours." : "Już " + photos + " " + noun + ". Dodaj swoje.";
  const second = withPhotos ? (en ? "See photos" : "Zobacz zdjęcia") : b.target ? pick(b.button) : "";
  const card = (night) => el("div", { class: "spot" + (night ? " night" : ""), "aria-label": "Podgląd karty tematu, " + (withPhotos ? "ze zdjęciami" : "bez zdjęć") + ", " + (night ? "noc" : "dzień") }, [
    el("div", { class: "spot-top" }, [
      b.image ? el("img", { src: media(b.image), alt: "" })
        : withPhotos ? el("div", { class: "spot-mosaic n" + tiles }, thumbs.length ? thumbs.map((t) => el("img", { src: media(t), alt: "" })) : Array.from({ length: tiles }, () => el("span", { class: "spot-tile", "aria-hidden": "true", text: "🐾" })))
        : el("span", { class: "spot-faces", text: "🐰 🦜 🦎" }),
      el("span", { class: "spot-eyebrow", text: (TOPIC_KIND[b.kind] || TOPIC_KIND.week)[en ? 1 : 0] }),
      el("span", { class: "spot-x", "aria-hidden": "true", text: "×" }),
    ]),
    el("div", { class: "spot-body" }, [
      el("b", { class: "spot-title" }, [b.emoji ? el("span", { class: "spot-emoji", text: b.emoji }) : null, (en ? b.en || b.pl : b.pl || b.en) || (en ? "Topic" : "Temat")]),
      el("p", { class: "spot-text", text: pick(b.sub) || fallback }),
      el("p", { class: "spot-meta", text: [endText, photoText].filter(Boolean).join(" · ") }),
      el("span", { class: "spot-btn", text: en ? "Add your photo" : "Dodaj swoje zdjęcie" }),
      second ? el("span", { class: "spot-close", text: second }) : null,
    ]),
  ]);
  $("weekly-preview").replaceChildren(card(false), card(true));
  $("weekly-preview-note").textContent = "Karta jest na Dziś (najwyżej 2 dni u każdej osoby) i na górze Społeczności, od pierwszego dnia, także bez obrazu i bez zdjęć. Nigdy w trybie dziecka, seniora ani po stracie zwierzaka. Pyszczki i miniatury w podglądzie to przykład"
    + (sample ? " (liczba zdjęć też: " + SAMPLE_PHOTOS + ")" : "") + ". Gość widzi „Zobacz zdjęcia” zamiast „Dodaj swoje zdjęcie”.";
}

/** Pola zdania, przycisku i obrazu od nowa (np. „Zmień” albo „Nowy temat”). */
function topicFields(t) {
  const v = t || {};
  topicSub = langBlock("Jedno zdanie pod tytułem", 90, v.sub);
  topicBtn = langBlock("Etykieta drugiego przycisku", 24, v.button);
  topicAlt = langBlock("Opis obrazu (dla czytnika ekranu)", 120, v.imageAlt);
  topicImg = { path: v.image || "", w: 0, h: 0 };
  $("weekly-sub").replaceChildren(topicSub);
  $("weekly-button").replaceChildren(topicBtn);
  $("weekly-alt").replaceChildren(topicAlt);
  $("weekly-image").replaceChildren(imagePicker(v.image, 0, 0, (s) => { topicImg = s; $("weekly-alt").hidden = !s.path; if (topicSub) syncTopicForm(); }));
  $("weekly-target").value = v.target || "";
  $("weekly-second").open = !!v.target;
  $("weekly-emoji").value = v.emoji || "";
  $("weekly-preview-state").value = v.photos > 0 ? "n" : "0";
}
function editTopic(t) {
  topicEditing = t.id || "";
  topicEditStart = t.startedAt ? localDay(t.startedAt) : "";
  $("weekly-kind").value = TOPIC_KIND[t.kind] ? t.kind : "week";
  $("weekly-pl").value = t.pl || ""; $("weekly-en").value = t.en || "";
  const planned = new Date(t.startedAt || 0).getTime() > Date.now();
  $("weekly-start").value = planned ? "date" : "now";
  $("weekly-start").disabled = !planned; // bieżący temat zostaje od swojego startu
  $("weekly-from").value = planned ? localDay(t.startedAt) : "";
  const len = t.startedAt ? daysBetween(localDay(t.startedAt), localDay(t.until)) : 7;
  $("weekly-days").value = String([3, 7, 14].includes(len) ? len : 7);
  $("weekly-to").value = t.kind === "event" && t.until ? localDay(new Date(t.until).getTime() - 1) : "";
  topicFields(t);
  $("weekly-editing").hidden = false;
  $("weekly-editing-text").textContent = "Zmieniasz " + (planned ? "zaplanowany" : "bieżący") + " temat „" + (t.pl || t.en) + "”. Osoby, które go już widziały, nie dostaną drugiego powiadomienia.";
  $("weekly-form").dataset.dirty = "1";
  syncTopicForm();
  $("weekly-pl").focus();
}
function freshTopic() {
  topicEditing = ""; topicEditStart = "";
  ["weekly-pl", "weekly-en", "weekly-from", "weekly-to"].forEach((id) => { $(id).value = ""; });
  $("weekly-kind").value = "week"; $("weekly-start").value = "now"; $("weekly-start").disabled = false; $("weekly-days").value = "7";
  topicFields(null);
  $("weekly-alt").hidden = true;
  $("weekly-editing").hidden = true;
  clean("weekly-form");
  syncTopicForm();
}

/**
 * Pytanie przed zapisem (usterka 9: temat „TEST” poszedł do wszystkich jednym kliknięciem). Temat, który rusza teraz, widzą
 * wszyscy do podanej daty; zaplanowany rusza w swoim dniu; zmiana trwającego widać przy następnym odświeżeniu. Bez „od razu”.
 */
function confirmTopic(t) {
  const until = longDay(t.span.end);
  if (t.planned) {
    return ask({ title: "Na pewno?", text: "Temat ruszy " + longDay(t.start) + " i potrwa do " + until + " włącznie. Do tego dnia nikt go nie zobaczy; do startu możesz go zmienić albo usunąć z listy „Zaplanowane”.", ok: "Zaplanuj temat" });
  }
  if (topicEditing) {
    return ask({ title: "Zapisać zmiany?", text: "Zmiany w bieżącym temacie zobaczą wszyscy przy następnym odświeżeniu aplikacji (zwykle po powrocie do niej albo pociągnięciu listy). Nikt nie dostanie drugiego powiadomienia.", ok: "Zapisz zmiany" });
  }
  return ask({
    title: "Na pewno?",
    text: (topicActive ? "Bieżący temat „" + topicActive.pl + "” zostanie zastąpiony. " : "") + "Temat zobaczą wszyscy do " + until + " włącznie: na Dziś i w Społeczności (poza trybem dziecka i po stracie zwierzaka). "
      + "Osoby z włączonym powiadomieniem o temacie dostaną jedno ciche powiadomienie, w ich czasie między 10:00 a 20:00. Usunięty temat znika z telefonów dopiero przy następnym odświeżeniu.",
    ok: "Włącz temat",
  });
}

async function saveWeekly(days) {
  if (days === 0) {
    if (!(await ask({ title: "Usunąć bieżący temat?", text: "Zniknie z aplikacji przy następnym odświeżeniu (zwykle po powrocie do aplikacji albo pociągnięciu listy): karta na Dziś, karta w Społeczności i pytanie nad postami. Zaplanowany temat zostaje.", ok: "Usuń temat", danger: true }))) return;
    say("weekly-msg", "Zapisuję…");
    return api("topic", { pl: "", en: "", days: 0 }).then(() => {
      say("weekly-msg", "Temat usunięty. Telefony go schowają przy następnym odświeżeniu.");
      topicActive = null; topicNow();
      if (topicEditing && !topicPlanned.some((t) => t.id === topicEditing)) freshTopic();
      return Promise.all([api("stats").then(hooks.stats), loadTopics(true)]);
    }).catch((e) => say("weekly-msg", topicError(e), true));
  }
  const t = readTopic(), b = t.body;
  if (!b.pl) { say("weekly-msg", "Wpisz temat po polsku.", true); $("weekly-pl").focus(); return; }
  if (t.planned && (!t.start || t.start <= isoDay(0))) { say("weekly-msg", "Zaplanowany temat startuje najwcześniej jutro. Na dziś wybierz „Dziś (teraz)”.", true); return; }
  if (t.span.error) { say("weekly-msg", t.span.error, true); return; }
  const label = Object.keys(b.button).length > 0;
  if (label !== !!b.target) { say("weekly-msg", TOPIC_ERRORS.topic_button_target, true); $("weekly-second").open = true; return; }
  if (label && (!b.button.en || !b.button.pl)) { say("weekly-msg", "Etykieta drugiego przycisku: wpisz ją co najmniej po polsku i po angielsku.", true); return; }
  const emoji = emojiProblem(b.emoji);
  if (emoji) { say("weekly-msg", emoji, true); $("weekly-emoji").focus(); return; }
  if (!(await confirmTopic(t))) return;
  say("weekly-msg", "Zapisuję…");
  api("topic", b).then(() => {
    say("weekly-msg", topicEditing ? "Zmiany zapisane." : t.planned ? "Zaplanowane na " + longDay(t.start) + "." : "Temat ustawiony. Telefony pokażą go na Dziś i w Społeczności przy następnym odświeżeniu (zwykle po powrocie do aplikacji albo pociągnięciu listy).");
    freshTopic();
    return Promise.all([api("stats").then(hooks.stats), loadTopics(true)]);
  }).catch((e) => say("weekly-msg", topicError(e), true));
}

// ---------- linki kampanii ----------

function campaignLink() {
  const name = $("campaign-name").value.trim().toLowerCase(), ok = /^[a-z0-9][a-z0-9-]{0,39}$/.test(name);
  // 1.3 (P8): adres na domenie aplikacji (stare linki api.mysticapp.pl/p/… działają dalej)
  const link = ok ? SITE + "/go/" + name + "?to=" + $("campaign-target").value : "";
  $("campaign-since").hidden = !NEW_TARGETS.includes($("campaign-target").value);
  $("campaign-link").textContent = link || (name ? "Nazwa: małe litery, cyfry i myślniki (np. wiosna-2027)." : "Wpisz nazwę, a link pojawi się tutaj.");
  $("campaign-copy").disabled = !link;
  return link;
}
export function loadCampaigns() {
  return loadInto("campaign-stats", "campaigns", null, (r) => {
    const list = r.campaigns || [];
    const channels = r.channels || [];
    $("campaign-stats").replaceChildren(
      list.length ? table(["Kampania", "Dziś", "7 dni", "90 dni", "Do App Store (7 dni)", "Do Google Play (7 dni)", "Ostatnio"], list.map((c) => [c.campaign, c.today, c.last7, c.total, c.ios7 || 0, c.android7 || 0, c.lastDay ? day(c.lastDay) : "–"])) : empty("Jeszcze nikt nie kliknął", "Wklej link do posta, a kliknięcia pojawią się tutaj."),
      ...(channels.length ? [el("h2", { text: "Kliknięcia w sklepy z innych miejsc" }), el("p", { class: "hint", text: "Strona opiekuna (sitterweb), strona dla weterynarza (vetpage), polecenia (ref), zaproszenia (invite), paszport (passport), karty i raporty z aplikacji (card…). Bez podglądów linków i robotów." }),
        table(["Kanał", "Do App Store (7 dni)", "Do Google Play (7 dni)", "90 dni"], channels.map((c) => [c.channel, c.ios7, c.android7, c.total]))] : []),
    );
  });
}

// ---------- zdarzenia ----------

export function setup(h) {
  hooks = h;
  ["config-messages", "config-promo", "config-whatsnew", "config-update-notes"].forEach(langInputs);
  all("input", $("config-update-notes")).forEach((i) => { i.maxLength = 140; });
  $("config-latest-ios-auto").addEventListener("change", iosAuto);
  $("card-add").addEventListener("click", () => {
    if (all(".card-edit", $("config-cards")).length >= 10) { say("config-msg", "Najwyżej 10 kart kampanii.", true); return; }
    $("config-cards").append(cardEditor({ id: "", enabled: true, from: isoDay(0), until: isoDay(14), priority: 50 }));
    $("config-form").dataset.dirty = "1";
  });
  checks("config-flags", FLAGS);
  checks("config-gold-flags", GOLD_FLAGS);
  numberInputs("config-numbers", GOLD_NUMBERS);
  checks("config-free", FREE);
  LANGS.forEach((l) => $("content-lang").append(el("option", { value: l[0], text: l[1] })));
  dataHelp();
  campaignLink();
  const submit = (id, f) => $(id).addEventListener("submit", (ev) => { ev.preventDefault(); f(); });
  submit("weekly-form", () => saveWeekly());
  $("weekly-clear").addEventListener("click", () => saveWeekly(0));
  $("weekly-target").append(el("option", { value: "", text: "bez drugiego przycisku" }), ...TOPIC_TARGETS().map((t) => el("option", { value: t[0], text: targetName(t[0]) })));
  topicFields(null);
  $("weekly-alt").hidden = true;
  ["weekly-kind", "weekly-start", "weekly-from", "weekly-to", "weekly-days", "weekly-target", "weekly-preview-lang", "weekly-preview-state"].forEach((id) => $(id).addEventListener("change", syncTopicForm));
  $("weekly-form").addEventListener("input", syncTopicForm);
  $("weekly-fresh").addEventListener("click", freshTopic);
  $("weekly-translate").addEventListener("click", () => translateBlocks([topicSub, topicBtn, topicAlt], "weekly-msg"));
  syncTopicForm();
  gallery.setup(h);
  submit("config-form", saveConfig);
  $("content-lang").addEventListener("change", loadContent);
  submit("content-form", () => {
    const key = $("content-key").value.trim(), text = $("content-text").value.trim();
    if (!TEXT_KEY.test(key)) { say("content-msg", "Klucz musi zaczynać się od emergency_, alert_, diet_tip_, stasis_ albo (od 1.3) reminder_v_, firstweek_, fw_, slot_, delta_, plus_pitch_.", true); return; }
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
