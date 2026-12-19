/* Panel Łąka: Społeczność → Galeria (P5b, od 1.3). Raz w tygodniu (np. w niedzielę) przeglądasz zdjęcia z tematu,
   które autorzy pozwolili pokazać poza aplikacją: na stronie tinypawsapp.com i na fanpage'u.
   Trasy (POST, jak reszta panelu, /{app}/v1/feed/admin/…):
   - gallery {tab: "review" | "fb" | "withdrawn"} → {tab, items: [...], withdrawn: [...], waiting} (AdminGalleryDto;
     pozycje AdminGalleryItemDto ze zgodami płasko: web, fb, nickOk; wycofania AdminWithdrawnDto: purpose, ref, at, deadline, overdue)
   - gallery/decide {postId, ok, reason} (reason: people | health | quality | other, przy ok = "")
   - feature/invite {dry?: true, uids?} → {count} (dry = tylko liczba osób do zaproszenia)
   Bez słowa o Plusie i cenach: to sprawa zgody autorów, nie sprzedaży. */
import { $, el, api, apiError, toast, ask, copy, ago, when, media, plural, empty, problem, skeleton, button, icon } from "./admin-core.js";

// ---------- czysta logika (testy: bez DOM) ----------

/** Nazwy gatunków jak w aplikacji (values / values-en). Nieznany klucz → sam klucz. */
const SPECIES = {
  rabbit: ["Królik", "Rabbit"], guinea_pig: ["Świnka morska", "Guinea pig"], hamster: ["Chomik", "Hamster"], rat: ["Szczur", "Rat"], mouse: ["Mysz", "Mouse"],
  gerbil: ["Myszoskoczek", "Gerbil"], chinchilla: ["Szynszyla", "Chinchilla"], degu: ["Koszatniczka", "Degu"], other: ["Inne", "Other"], ferret: ["Fretka", "Ferret"],
  hedgehog: ["Jeż pigmejski", "Pygmy hedgehog"], sugar_glider: ["Lotopałanka", "Sugar glider"], budgie: ["Papużka falista", "Budgie"], cockatiel: ["Nimfa", "Cockatiel"],
  canary: ["Kanarek", "Canary"], lovebird: ["Nierozłączka", "Lovebird"], bearded_dragon: ["Agama brodata", "Bearded dragon"], leopard_gecko: ["Gekon lamparci", "Leopard gecko"],
  tortoise: ["Żółw lądowy", "Tortoise"], zebra_finch: ["Zeberka", "Zebra finch"], java_sparrow: ["Ryżowiec", "Java sparrow"], other_bird: ["Inny ptak", "Other bird"],
  water_turtle: ["Żółw wodny", "Water turtle"], corn_snake: ["Wąż zbożowy", "Corn snake"], kingsnake: ["Lancetogłów", "King snake"], hognose_snake: ["Heterodon zachodni", "Western hognose snake"],
  ringneck_parakeet: ["Aleksandretta", "Ringneck parakeet"], sun_conure: ["Konura słoneczna", "Sun conure"], cockatoo: ["Kakadu", "Cockatoo"], macaw: ["Ara", "Macaw"],
  pigeon: ["Gołąb", "Pigeon"], duck: ["Kaczka", "Duck"], horned_frog: ["Żaba rogata", "Horned frog"], tarantula: ["Ptasznik", "Tarantula"], hermit_crab: ["Krab pustelnik", "Land hermit crab"],
  green_cheeked_conure: ["Rudosterka zielonolica", "Green-cheeked conure"], ball_python: ["Pyton królewski", "Ball python"], crested_gecko: ["Gekon orzęsiony", "Crested gecko"],
  blue_tongue_skink: ["Scynk niebieskojęzyczny", "Blue-tongued skink"], veiled_chameleon: ["Kameleon jemeński", "Veiled chameleon"], african_grey: ["Żako", "African grey parrot"],
  monk_parakeet: ["Mnicha nizinna", "Monk parakeet"], chicken: ["Kura", "Chicken"], axolotl: ["Aksolotl", "Axolotl"],
};
export function speciesName(key, lang) {
  const s = SPECIES[key];
  return s ? s[lang === "en" ? 1 : 0] : String(key || "");
}

/**
 * Zgody autora. Serwer (AdminGalleryItemDto) wysyła je płasko: `web`, `fb`, `nickOk`; starszy kształt z polem `consent`
 * (FeatureConsentDto: web, fb, nick) też działa. Zgoda na nick tylko jako `nickOk === true` / `consent.nick === true`:
 * samo pole `nick` w pozycji to nick (napis), nie zgoda, więc nigdy go z nią nie mylimy.
 */
export function consents(it) {
  const c = (it && it.consent) || (it ? { web: it.web, fb: it.fb, nick: it.nickOk } : {});
  return { web: c.web === true, fb: c.fb === true, nick: c.nick === true };
}

/** Podpis pod zdjęciem na fanpage'u: „{imię} · {gatunek}” + nick tylko za zgodą. Fanpage jest po angielsku. */
export function fbCaption(it, lang) {
  const l = lang || "en";
  const parts = [String(it.petName || "").trim(), speciesName(it.species, l)].filter(Boolean);
  const nick = consents(it).nick && String(it.nick || "").trim();
  return parts.join(" · ") + (nick ? (l === "en" ? " (by " + nick + ")" : " (od " + nick + ")") : "");
}

const DAY = 864e5;
/** Termin usunięcia z FB: wycofanie zgody + 7 dni (serwer podaje go w `deadline`, starszy kształt w `until`). */
export function deadline(it) {
  const given = it && (it.deadline || it.until);
  if (given) return new Date(given);
  const at = new Date(it && it.at);
  return Number.isNaN(at.getTime()) ? null : new Date(at.getTime() + 7 * DAY);
}
export function late(it, now) {
  if (now == null && it && typeof it.overdue === "boolean") return it.overdue;
  const d = deadline(it);
  return !!d && (now == null ? Date.now() : now) > d.getTime();
}

/** Skąd wycofanie (AdminWithdrawnDto.purpose). */
export const PURPOSES = { fb: "Wycofał zgodę na fanpage", post_off: "„Nie pokazuj” przy poście", pet_off: "Zwierzak odszedł", post_deleted: "Usunął post", account_deleted: "Usunął konto" };
export function purposeText(p) { return PURPOSES[p] || "Wycofanie"; }

/** Powody odmowy (kody dla serwera, napisy w panelu). */
export const REASONS = [["people", "Ludzie w kadrze"], ["health", "Choroba lub krew"], ["quality", "Jakość"], ["other", "Inne"]];

// ---------- stan i liczba „czeka” ----------

let hooks = { wait() {} };
let invite = 0, waiting = 0, countAt = 0;

/** „czeka N”: na zakładce Galeria i w bloku Społeczność na Dziś (bez wliczania do pilnych spraw: przegląd raz w tygodniu). */
function setWaiting(n) {
  waiting = n || 0;
  hooks.wait("galeria", waiting);
  const pill = $("gallery-wait");
  if (pill) { pill.hidden = !waiting; pill.textContent = "czeka " + waiting; }
  const head = $("gallery-review-head");
  if (head) head.textContent = "Do przejrzenia (" + waiting + ")";
}
function setInvite(n) {
  invite = Math.max(0, n || 0);
  const b = $("invite-send");
  if (!b) return;
  b.disabled = !invite;
  b.textContent = "Wyślij zaproszenie do zgody" + (invite ? " (" + invite + " " + plural(invite, ["osoba", "osoby", "osób"]) + ")" : "");
  $("invite-note").textContent = invite ? "Autorzy co najmniej jednego zdjęcia z ostatnich 30 dni, bez zgody i bez wcześniejszego zaproszenia. Dostaną powiadomienie w aplikacji (bez pusha)."
    : "Nikt teraz nie czeka na zaproszenie. Każdy dostaje je najwyżej raz.";
}

/** Liczba osób do zaproszenia (feature/invite z dry: nic nie wysyła). Błąd = przycisk zostaje wyłączony. */
const inviteCount = () => api("feature/invite", { dry: true }).then((r) => setInvite(r && r.count)).catch(() => {});

/** Odświeża liczby „czeka” i „zaproszenie” (najwyżej co 10 minut, chyba że [force]). Błąd 404 = stary serwer: cicho. */
export function count(force) {
  if (!force && Date.now() - countAt < 600000) return Promise.resolve();
  countAt = Date.now();
  return api("gallery", { tab: "review" }).then((d) => { setWaiting(d.waiting != null ? d.waiting : (d.items || []).length); return inviteCount(); })
    .catch(() => { countAt = 0; });
}

// ---------- widok ----------

const thumb = (it, big) => el("a", { class: "gal-img" + (big ? " big" : ""), href: media(it.full || it.thumb), target: "_blank", rel: "noopener noreferrer", title: "Otwórz w pełnej rozdzielczości" },
  [el("img", { src: media(it.thumb || it.full), alt: it.alt || "", loading: "lazy", width: String(it.w || 320), height: String(it.h || 320) })]);
const consentPills = (it) => {
  const c = consents(it);
  return el("div", { class: "row gal-consents" }, [["WWW", c.web], ["FB", c.fb], ["nick", c.nick]].map((x) => el("span", { class: "pill" + (x[1] ? " live" : ""), text: x[0] + (x[1] ? ": tak" : ": nie") })));
};
const who = (it) => el("div", { class: "gal-who" }, [
  el("b", { text: (it.petName || "Bez imienia") + " · " + speciesName(it.species, "pl") }),
  el("span", { class: "when", text: (it.nick ? it.nick + ", " : "") + (it.createdAt ? ago(it.createdAt) : "") }),
  it.topic ? el("span", { class: "when", text: "Temat: " + it.topic }) : null,
]);

function drawReview(d) {
  const box = $("gallery-review"), items = d.items || [];
  setWaiting(d.waiting != null ? d.waiting : items.length);
  inviteCount();
  if (!items.length) { box.replaceChildren(empty("Nic nie czeka", "Nowe zdjęcia z tematu ze zgodą autora na stronę pojawią się tutaj.")); return; }
  box.replaceChildren(...items.map((it) => {
    const card = el("article", { class: "item gal-item", tabindex: "-1" }, [
      el("div", { class: "gal-row" }, [thumb(it, true), el("div", { class: "gal-side" }, [who(it), consentPills(it)])]),
      el("div", { class: "row" }, [button([icon("check"), "Pokaż na stronie"], "btn primary", () => decide(it, true, "", card))]),
      el("div", { class: "row gal-no" }, [el("span", { class: "when", text: "Nie pokazuj:" }), ...REASONS.map((r) => button(r[1], "btn", () => decide(it, false, r[0], card)))]),
    ]);
    return card;
  }));
}
async function decide(it, ok, reason, card) {
  if (ok && !(await ask({ title: "Pokazać na stronie?", text: (it.petName || "Zdjęcie") + ": trafi do galerii tematu na tinypawsapp.com" + (consents(it).nick ? " z nickiem autora." : " bez nicku.") + " Autor dostanie wiadomość w aplikacji (najwyżej raz na 7 dni).", ok: "Pokaż na stronie" }))) return;
  card.querySelectorAll("button").forEach((b) => { b.disabled = true; });
  api("gallery/decide", { postId: it.postId, ok, reason }).then(() => {
    card.remove();
    setWaiting(Math.max(0, waiting - 1));
    if (!$("gallery-review").children.length) $("gallery-review").replaceChildren(empty("Wszystko przejrzane", "Następny przegląd za tydzień."));
    toast(ok ? "Pokazane na stronie." : "Nie pokazujemy: " + (REASONS.find((r) => r[0] === reason) || ["", reason])[1].toLowerCase() + ".");
    if (ok) loadFb();
  }).catch((e) => { card.querySelectorAll("button").forEach((b) => { b.disabled = false; }); toast(apiError(e), { error: true }); });
}

function drawFb(d) {
  const box = $("gallery-fb"), items = d.items || [];
  if (!items.length) { box.replaceChildren(empty("Na razie nic", "Tu będą zdjęcia z ostatnich 30 dni, których autorzy pozwolili pokazać je na fanpage'u.")); return; }
  box.replaceChildren(...items.map((it) => {
    const cap = fbCaption(it, "en");
    return el("article", { class: "item gal-item" }, [
      el("div", { class: "gal-row" }, [thumb(it), el("div", { class: "gal-side" }, [who(it), el("p", { class: "gal-caption" }, [el("span", { class: "when", text: "Podpis: " }), el("q", { text: cap })])])]),
      el("div", { class: "row" }, [
        button([icon("copy"), "Kopiuj link do zdjęcia"], "btn", () => copyOut(media(it.full || it.thumb), "Skopiowano link do pełnego zdjęcia.")),
        button([icon("copy"), "Kopiuj podpis"], "btn", () => copyOut(cap, "Skopiowano podpis.")),
      ]),
    ]);
  }));
}
const copyOut = (text, ok) => copy(text).then(() => toast(ok)).catch(() => toast("Nie udało się skopiować. Zaznacz i skopiuj ręcznie: " + text, { error: true, ms: 12000 }));

function drawWithdrawn(d) {
  const box = $("gallery-withdrawn"), items = d.withdrawn || d.items || [];
  if (!items.length) { box.replaceChildren(empty("Nikt nie wycofał zgody", "Gdy ktoś wycofa zgodę na fanpage, zobaczysz tu termin usunięcia zdjęcia (7 dni).")); return; }
  const now = Date.now();
  box.replaceChildren(...items.map((it) => {
    const end = deadline(it), over = late(it, now);
    return el("article", { class: "item gal-item" + (over ? " gal-late" : "") }, [
      el("div", { class: "gal-row" }, [it.thumb ? thumb(it) : null, el("div", { class: "gal-side" }, [
        el("b", { text: (it.nick || "Bez nicku") + (it.petName ? " · " + it.petName : "") }),
        el("span", { class: "when", text: purposeText(it.purpose) + (it.ref && it.purpose !== "fb" ? " (" + it.ref + ")" : "") + ", " + (it.at ? when(it.at) : "–") }),
        el("span", { class: over ? "late-mark" : "when", text: (over ? "Po terminie! " : "") + "Usuń z fanpage'a do " + (end ? end.toLocaleDateString("pl-PL", { day: "numeric", month: "long" }) : "–") }),
      ])]),
    ]);
  }));
}

function loadPart(id, tab, draw) {
  const box = $(id);
  if (!box.dataset.ready) box.replaceChildren(skeleton(2));
  return api("gallery", { tab }).then((d) => { box.dataset.ready = "1"; draw(d); })
    .catch((e) => { delete box.dataset.ready; box.replaceChildren(problem(e, () => loadPart(id, tab, draw))); });
}
const loadFb = () => loadPart("gallery-fb", "fb", drawFb);
/** Otwarcie zakładki: trzy listy naraz. */
export function load() {
  countAt = Date.now();
  return Promise.all([loadPart("gallery-review", "review", drawReview), loadFb(), loadPart("gallery-withdrawn", "withdrawn", drawWithdrawn)]);
}

async function sendInvite() {
  if (!invite) return;
  if (!(await ask({ title: "Wysłać zaproszenie do zgody?", text: invite + " " + plural(invite, ["osoba dostanie", "osoby dostaną", "osób dostanie"]) + " wiadomość w aplikacji: „Możesz pozwolić pokazywać swoje zdjęcia z tematu tygodnia na naszej stronie”. Każdy najwyżej raz.", ok: "Wyślij" }))) return;
  $("invite-send").disabled = true;
  api("feature/invite", {}).then((r) => {
    const n = r && r.count != null ? r.count : invite;
    toast("Wysłano zaproszenie do " + n + " " + plural(n, ["osoby", "osób", "osób"]) + ".");
    setInvite(0);
  }).catch((e) => { setInvite(invite); toast(apiError(e), { error: true }); });
}

export function setup(h) {
  hooks = h || hooks;
  const pane = document.querySelector('[data-pane="galeria"]');
  // Zakładka wczytuje się sama, gdy staje się widoczna (nie trzeba wpisu w tabeli LOAD powłoki).
  if (pane && typeof MutationObserver === "function") new MutationObserver(() => { if (!pane.hidden) load(); }).observe(pane, { attributes: true, attributeFilter: ["hidden"] });
  if ($("invite-send")) $("invite-send").addEventListener("click", sendInvite);
  setInvite(0);
}
