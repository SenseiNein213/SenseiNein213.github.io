/* Panel Łąka: Więcej > Fundacje. Zakładanie panelu dla fundacji i jednorazowy link z zaproszeniem (docs/panel-fundacji.md).
   Nie widać stąd danych fundacji, tylko liczby. Link pokazujemy raz: serwer trzyma jego skrót. */
import { $, API, DEMO, el, api, icon, button, ago, plural, apiError, toast, sheet, ask, copy, empty, loadInto } from "./admin-core.js";

const SITE = API + "/fundacje/";
const GROUPS = [
  ["Ssaki", [["rabbit", "królik"], ["guinea_pig", "świnka morska"], ["hamster", "chomik"], ["rat", "szczur"], ["mouse", "mysz"], ["gerbil", "myszoskoczek"], ["chinchilla", "szynszyla"], ["degu", "koszatniczka"], ["ferret", "fretka"], ["hedgehog", "jeż pigmejski"], ["sugar_glider", "lotopałanka"]]],
  ["Ptaki", [["budgie", "papużka falista"], ["cockatiel", "nimfa"], ["lovebird", "nierozłączka"], ["canary", "kanarek"], ["zebra_finch", "zeberka"], ["monk_parakeet", "mnicha nizinna"], ["ringneck_parakeet", "aleksandretta"], ["sun_conure", "konura słoneczna"], ["green_cheeked_conure", "rudosterka"], ["african_grey", "żako"], ["cockatoo", "kakadu"], ["macaw", "ara"], ["chicken", "kura"], ["duck", "kaczka"], ["pigeon", "gołąb"]]],
  ["Gady i płazy", [["bearded_dragon", "agama"], ["leopard_gecko", "gekon lamparci"], ["crested_gecko", "gekon orzęsiony"], ["veiled_chameleon", "kameleon"], ["blue_tongue_skink", "scynk"], ["corn_snake", "wąż zbożowy"], ["ball_python", "pyton królewski"], ["kingsnake", "lancetogłów"], ["hognose_snake", "heterodon"], ["tortoise", "żółw lądowy"], ["water_turtle", "żółw wodny"], ["axolotl", "aksolotl"], ["horned_frog", "żaba rogata"]]],
  ["Pozostałe", [["tarantula", "ptasznik"], ["hermit_crab", "krab pustelnik"], ["other", "inne"]]],
];
const ERR = { email: "Sprawdź adres e-mail.", bad_org: "Uzupełnij nazwę fundacji i imię osoby.", already_member: "Ktoś z tej fundacji ma już konto. Nowe osoby zaprasza jej administrator.", bad_image: "Tego pliku nie da się odczytać. Wybierz JPG albo PNG.", no_org: "Nie ma już tej fundacji.", no_member: "Nikt z tym adresem nie ma konta w żadnej fundacji." };
const say = (e) => ERR[e.message] || apiError(e);
const letter = { // sucha treść do wklejenia; właściciel dopisuje resztę po swojemu
  pl: (n, l) => `Dzień dobry,\n\npanel dla ${n} jest gotowy. Ten link otworzy go i pozwoli ustawić hasło:\n${l}\n\nLink działa raz, przez 14 dni.`,
  en: (n, l) => `Hello,\n\nthe panel for ${n} is ready. This link opens it and lets you set a password:\n${l}\n\nThe link works once and is valid for 14 days.`,
};

export function load() {
  return loadInto("shelters", "panel/orgs", null, (list) => {
    $("shelters").replaceChildren(list.length ? el("ul", { class: "shelters" }, list.map(row)) : empty("Jeszcze żadnej fundacji", "Załóż pierwszą, a dostaniesz link z zaproszeniem do wysłania."));
  });
}

function row(o) {
  const mark = el("i", { class: "shelter-mark", "aria-hidden": "true", text: o.name.slice(0, 1).toUpperCase() });
  mark.style.setProperty("--mark", o.color);
  const facts = o.people ? [o.animals + " " + plural(o.animals, ["zwierzak", "zwierzaki", "zwierzaków"]), o.people + " " + plural(o.people, ["osoba", "osoby", "osób"]), o.seenAt ? "ostatnio " + ago(o.seenAt) : ""]
    : [o.invited ? "zaproszenie czeka" : "zaproszenie wygasło", "utworzono " + ago(o.createdAt)];
  return el("li", {}, [mark, el("span", { class: "shelter-name" }, [el("b", { text: o.name }), el("small", { text: [o.lang === "pl" ? "polski" : "angielski", ...facts].filter(Boolean).join(", ") })]),
    o.disabled ? el("span", { class: "tag", text: "wyłączona" }) : null,
    o.people ? null : button("Nowy link", "btn", () => renew(o)),
    button(o.disabled ? "Włącz" : "Wyłącz", "btn", () => toggle(o))]);
}

function renew(o) {
  ask({ title: "Nowy link dla: " + o.name, text: "Poprzedni link przestanie działać.", ok: "Zrób nowy link" }).then((yes) => yes && api("panel/reinvite", { id: o.id }).then((r) => { showLink(o.name, o.lang, r.token); load(); }).catch((e) => toast(say(e), { error: true })));
}
function toggle(o) {
  const go = () => api("panel/disable", { id: o.id, disabled: !o.disabled }).then(load).catch((e) => toast(say(e), { error: true }));
  if (o.disabled) return go();
  return ask({ title: "Wyłączyć panel: " + o.name + "?", text: "Nikt z tej fundacji się nie zaloguje. Dane zostają i wrócą po włączeniu.", ok: "Wyłącz", danger: true }).then((yes) => yes && go());
}

function showLink(name, lang, token) {
  const link = SITE + "#zaproszenie-" + token, text = el("textarea", { rows: "8", readonly: true, "aria-label": "Treść z linkiem" });
  text.value = letter[lang === "pl" ? "pl" : "en"](name, link);
  const put = (what, ok) => () => copy(what()).then(() => toast(ok)).catch(() => { text.focus(); text.select(); toast("Zaznacz i skopiuj ręcznie.", { error: true }); });
  sheet("Link dla: " + name, (box, close) => {
    box.append(el("p", { class: "ask-text", text: "Skopiuj teraz, drugi raz go nie pokażemy. Kto ma ten link, ten zostanie administratorem, więc wyślij go tylko tej osobie." }), text,
      el("div", { class: "row end" }, [button("Kopiuj sam link", "btn", put(() => link, "Link skopiowany")), button([icon("copy"), "Kopiuj treść"], "btn primary", put(() => text.value, "Treść skopiowana")), button("Gotowe", "btn", close)]));
  });
}

/** Nowe hasło na prośbę osoby, która napisała do studia (np. należy do dwóch fundacji, więc jej administrator nie może go zmienić). */
function reset() {
  sheet("Nowe hasło do panelu fundacji", (box, close) => {
    const mail = el("input", { type: "email", autocomplete: "off", "aria-label": "Adres e-mail tej osoby", placeholder: "Adres e-mail tej osoby" }), note = el("p", { class: "msg error", role: "status" });
    const go = button("Zrób link", "btn primary", () => {
      go.disabled = true; note.textContent = "";
      api("panel/reset", { email: mail.value.trim() }).then((r) => {
        const link = SITE + "#zaproszenie-" + r.token, out = el("textarea", { rows: "3", readonly: true, "aria-label": "Link do nowego hasła" }); out.value = link;
        box.replaceChildren(el("p", { class: "ask-text", text: "Link działa raz, przez dobę. Wyślij go wyłącznie na adres " + mail.value.trim() + ", bo pozwala przejąć to konto." }), out,
          el("div", { class: "row end" }, [button("Kopiuj link", "btn primary", () => copy(link).then(() => toast("Link skopiowany")).catch(() => { out.focus(); out.select(); toast("Zaznacz i skopiuj ręcznie.", { error: true }); })), button("Gotowe", "btn", close)]));
      }).catch((e) => { note.textContent = say(e); go.disabled = false; });
    });
    box.append(el("p", { class: "ask-text", text: "Tylko gdy ta osoba sama o to napisała ze swojego adresu. Zwykle nowe hasło robi administrator fundacji." }), mail, note, el("div", { class: "row end" }, [button("Anuluj", "btn", close), go]));
  });
}

/** Logo zmniejszamy przed wysłaniem, serwer i tak zapisze je od nowa. */
function readLogo(file) {
  return createImageBitmap(file).catch(() => { throw new Error("bad_image"); }).then((b) => {
    const k = Math.min(1, 512 / Math.max(b.width, b.height)), c = el("canvas", { width: Math.max(1, Math.round(b.width * k)), height: Math.max(1, Math.round(b.height * k)) });
    c.getContext("2d").drawImage(b, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  });
}

function create() {
  const field = (label, attrs) => { const i = el("input", Object.assign({ type: "text", autocomplete: "off" }, attrs)); return [i, el("label", {}, [label, i])]; };
  const [name, nameL] = field("Nazwa fundacji", { maxlength: "80", required: true }), [who, whoL] = field("Imię osoby, która zakłada konto", { maxlength: "80", required: true }), [mail, mailL] = field("Jej e-mail", { type: "email", maxlength: "120", required: true });
  const [color, colorL] = field("Kolor fundacji", { type: "color", value: "#2E7D57" }), [logo, logoL] = field("Logo (nieobowiązkowe)", { type: "file", accept: "image/png,image/jpeg,image/webp" });
  const lang = el("select", {}, [el("option", { value: "pl", text: "polski" }), el("option", { value: "en", text: "angielski" })]);
  const boxes = [];
  const species = GROUPS.map(([g, list]) => el("fieldset", { class: "shelter-species" }, [el("legend", { text: g }), ...list.map(([id, t]) => { const c = el("input", { type: "checkbox", value: id }); boxes.push(c); return el("label", {}, [c, t]); })]));
  const note = el("p", { class: "msg error", role: "alert" }), send = button("Utwórz i pokaż link", "btn primary", null, { type: "submit" });
  sheet("Nowa fundacja", (box, close) => {
    const form = el("form", { class: "form", novalidate: true }, [nameL, whoL, mailL, el("label", {}, ["Język", lang]), colorL, logoL, el("p", { class: "hint", text: "Gatunki, którymi się zajmują. Nic nie zaznaczysz: zobaczą wszystkie. Zmienią to później sami." }), ...species, note, el("div", { class: "row end" }, [button("Anuluj", "btn", close), send])]);
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      note.textContent = "";
      if (!name.value.trim() || !who.value.trim() || !mail.value.trim()) { note.textContent = "Uzupełnij nazwę, imię i e-mail."; return; }
      send.disabled = true;
      Promise.resolve(logo.files[0] ? readLogo(logo.files[0]) : null)
        .then((pic) => api("panel/create", { name: name.value.trim(), contact: who.value.trim(), email: mail.value.trim(), lang: lang.value, color: color.value, logo: pic, species: boxes.filter((c) => c.checked).map((c) => c.value) }))
        .then((r) => { close(); showLink(name.value.trim(), lang.value, r.token); load(); })
        .catch((e) => { note.textContent = say(e); send.disabled = false; });
    });
    box.append(form);
  });
}

export function setup() { $("shelter-new").addEventListener("click", create); $("shelter-reset").addEventListener("click", reset); if (DEMO) $("shelter-new").title = "Demo: nic nie powstanie na serwerze"; }
