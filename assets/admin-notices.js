/* Panel Łąka: ogłoszenia (od wersji aplikacji 1.3, PN N2). Ogłoszenie z obrazem, tytułem, tekstem i przyciskiem do ekranu
   aplikacji: każdy telefon widzi je raz. Liczby „zobaczyło / dotknęło / zamknęło” tylko od osób ze zgodą na statystyki,
   bez identyfikatorów; panel pokazuje też szacunek wszystkich i zasięg (telefony z 1.3 uruchomione w datach ogłoszenia). */
import { $, el, api, LANGS, button, day, apiError, toast, ask, say, empty, loadInto, sheet, num, media } from "./admin-core.js";
import { TARGETS, targetName, isoDay, langBlock, translateBlocks, imagePicker } from "./admin-content.js";

const STATUS = { draft: "Szkic", live: "Na żywo", stopped: "Zatrzymane" };
const list = (v) => v.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
const OFFER = ["plus", "referral"];

export function load() { return loadInto("list-ogloszenia", "announcements", null, draw); }

function line(a) {
  const pctTap = a.seen ? Math.round(100 * a.tap / a.seen) + "%" : "–";
  return "Zobaczyło: " + num(a.seen) + " osób ze zgodą na statystyki" + (a.estimate != null ? " · szacunek wszystkich ≈ " + num(a.estimate) : "") +
    " · Dotknęło: " + num(a.tap) + " (" + pctTap + ") · Zamknęło: " + num(a.closed) + " · Dotarło do ok. " + num(a.reach) + " telefonów z 1.3";
}

function draw(d) {
  const box = $("list-ogloszenia"), items = d.items || [];
  if (!items.length) { box.replaceChildren(empty("Nie ma ogłoszeń", "Napisz pierwsze: pokaże się każdemu telefonowi z 1.3 raz.")); return; }
  box.replaceChildren(...items.map((a) => {
    const it = a.item, status = a.ended ? "Zakończone" : STATUS[it.status] || it.status;
    return el("article", { class: "item notice" }, [
      el("div", { class: "row between" }, [el("b", { class: "break", text: (it.title && (it.title.pl || it.title.en)) || it.id }), el("span", { class: "pill " + (a.ended ? "" : it.status), text: status })]),
      el("p", { class: "when", text: day(it.from) + " – " + day(it.until) + (it.target ? " · przycisk: " + targetName(it.target) : " · bez przycisku") + (it.platform ? " · " + it.platform : "") }),
      el("p", { text: line(a) }),
      el("p", { class: "hint", text: "Liczby tylko od osób, które zgodziły się na statystyki; szacunek = te liczby podzielone przez udział zgód. „Dotarło do ok.” to górna granica." }),
      el("div", { class: "row" }, [
        button("Edytuj", "btn", () => editor(it)),
        it.status === "live" && !a.ended ? button("Zatrzymaj", "btn danger", () => setStatus(it, "stopped"))
          : !a.ended ? button("Włącz", "btn primary", () => setStatus(it, "live")) : null,
      ]),
    ]);
  }));
}

/** Pytanie przed włączeniem (lista i „Zapisz i włącz”); bez kraju, systemu i buildu ostrzega, że zobaczą wszyscy. */
function askLive(n) {
  const wide = !(n.regions && n.regions.length) && !n.platform && !n.minAndroid && !n.minIos;
  return ask({ title: "Włączyć ogłoszenie?", text: (wide ? "Nie ustawiono kraju, systemu ani buildu: zobaczą je WSZYSCY użytkownicy 1.3+. " : "") + "Telefony z 1.3 zobaczą je przy następnym pobraniu ustawień (do kilkunastu minut).", ok: wide ? "Włącz dla wszystkich" : "Włącz", danger: wide });
}

async function setStatus(it, status) {
  if (status === "live" && !(await askLive(it))) return;
  if (status === "stopped" && !(await ask({ title: "Zatrzymać ogłoszenie?", text: "Zniknie przy następnym pobraniu ustawień. Kto już je widział, nie zobaczy go drugi raz.", ok: "Zatrzymaj", danger: true }))) return;
  api("announcements/status", { id: it.id, status }).then(() => { toast(status === "live" ? "Włączone." : "Zatrzymane."); load(); }).catch((e) => toast(apiError(e), { error: true }));
}

/** Podgląd w wyglądzie karty Spotlight (tak, jak zobaczy go telefon), jasny albo nocny. */
function preview() {
  const node = el("div", { class: "spot", "aria-label": "Podgląd ogłoszenia" });
  node.update = (s) => {
    const lang = s.lang;
    const pick = (m) => (m || {})[lang] || (m || {}).en || "";
    node.classList.toggle("night", !!s.night);
    node.replaceChildren(
      el("div", { class: "spot-top" + (s.image ? "" : " faces") }, [
        s.image ? el("img", { src: media(s.image), alt: "" }) : el("span", { class: "spot-faces", text: "🐰 🦜 🦎" }),
        el("span", { class: "spot-eyebrow", text: "Od twórcy aplikacji" }), el("span", { class: "spot-x", "aria-hidden": "true", text: "×" }),
      ]),
      el("div", { class: "spot-body" }, [
        el("b", { class: "spot-title", text: pick(s.title) || "Tytuł" }),
        el("p", { class: "spot-text", text: pick(s.text) || "Tekst ogłoszenia" }),
        s.target ? el("span", { class: "spot-btn", text: pick(s.button) || "Zobacz" }) : null,
        el("span", { class: "spot-close", text: "Zamknij" }),
      ]),
    );
  };
  return node;
}

function editor(it) {
  const a = it || { status: "draft", from: isoDay(1), until: isoDay(7), priority: 50, target: "" };
  sheet(a.id ? "Ogłoszenie " + a.id : "Nowe ogłoszenie", (box, close) => {
    const title = langBlock("Tytuł", 60, a.title), text = langBlock("Tekst", 400, a.text, true), btn = langBlock("Przycisk", 24, a.button), alt = langBlock("Opis obrazu", 120, a.imageAlt);
    const target = el("select", {}, [el("option", { value: "", text: "bez przycisku (tylko „Zamknij”)" }), ...TARGETS.map((t) => el("option", { value: t[0], text: targetName(t[0]) }))]);
    target.value = a.target || "";
    const from = el("input", { type: "date", value: a.from || "" }), until = el("input", { type: "date", value: a.until || "" });
    const regions = el("input", { type: "text", maxlength: "300", value: (a.regions || []).join(", "), placeholder: "puste = wszystkie" });
    const exclude = el("input", { type: "text", maxlength: "300", value: (a.excludeRegions || []).join(", ") });
    const platform = el("select", {}, [el("option", { value: "", text: "Android i iOS" }), el("option", { value: "android", text: "tylko Android" }), el("option", { value: "ios", text: "tylko iOS" })]);
    platform.value = a.platform || "";
    const nums = ["minAndroid", "maxAndroid", "minIos", "maxIos"].map((k) => el("input", { type: "number", min: "0", step: "1", value: String(a[k] || 0), "data-k": k }));
    const species = el("input", { type: "text", maxlength: "300", value: (a.species || []).join(", "), placeholder: "np. rabbit, guinea_pig (puste = wszyscy)", autocapitalize: "none", spellcheck: "false" });
    const lossSafe = el("input", { type: "checkbox" }); lossSafe.checked = !!a.lossSafe;
    const priority = el("input", { type: "number", min: "0", max: "100", step: "1", value: String(a.priority == null ? 50 : a.priority) });
    const img = { path: a.image || "", w: a.imageW || 0, h: a.imageH || 0 };
    const view = preview(), lang = el("select", {}, LANGS.map((l) => el("option", { value: l[0], text: l[1] }))), night = el("input", { type: "checkbox" });
    const msg = el("p", { class: "msg", role: "status", id: "notice-msg" });
    const read = (status) => ({
      id: a.id || "", status, title: title.read(), text: text.read(), button: btn.read(), imageAlt: alt.read(), target: target.value,
      image: img.path, imageW: img.w, imageH: img.h, from: from.value, until: until.value,
      regions: list(regions.value.toUpperCase()), excludeRegions: list(exclude.value.toUpperCase()), platform: platform.value,
      minAndroid: parseInt(nums[0].value, 10) || 0, maxAndroid: parseInt(nums[1].value, 10) || 0, minIos: parseInt(nums[2].value, 10) || 0, maxIos: parseInt(nums[3].value, 10) || 0,
      species: list(species.value.toLowerCase()), lossSafe: lossSafe.checked, priority: Math.max(0, Math.min(100, parseInt(priority.value, 10) || 0)),
    });
    const refresh = () => {
      lossSafe.disabled = OFFER.includes(target.value);
      if (lossSafe.disabled) lossSafe.checked = false;
      const s = read(a.status);
      view.update(Object.assign(s, { lang: lang.value, night: night.checked }));
    };
    box.addEventListener("input", refresh);
    box.addEventListener("change", refresh);
    const save = (status) => {
      const body = read(status);
      if (!body.title.pl || !body.title.en || !body.text.pl || !body.text.en) { say("notice-msg", "Wpisz tytuł i tekst po polsku i po angielsku.", true); return; }
      const go = () => {
        say("notice-msg", "Zapisuję…");
        api("announcements/save", body).then(() => { close(); toast(status === "live" ? "Zapisane i włączone." : "Zapisane jako szkic."); load(); })
          .catch((e) => say("notice-msg", apiError(e), true));
      };
      if (status !== "live") { go(); return; }
      askLive(body).then((yes) => { if (yes) go(); });
    };
    box.append(
      el("form", { class: "form notice-form", onsubmit: (ev) => ev.preventDefault() }, [
        title, text, btn,
        el("div", { class: "row" }, [button("Przetłumacz na pozostałe 10 języków", "btn", () => translateBlocks([title, text, btn, alt], "notice-msg"))]),
        imagePicker(a.image, a.imageW, a.imageH, (s) => { img.path = s.path; img.w = s.w; img.h = s.h; refresh(); }), alt,
        el("label", {}, ["Przycisk prowadzi do", target]),
        el("div", { class: "row" }, [el("label", {}, ["Od (włącznie)", from]), el("label", {}, ["Do (włącznie, najwyżej 62 dni)", until])]),
        el("p", { class: "hint", text: "Test: ustaw system, kraj PL, „od buildu” = numer buildu testowego i datę końca = dziś. Po teście zatrzymaj." }),
        el("details", {}, [el("summary", { text: "Kto zobaczy (kraje, system, wersje, gatunki)" }),
          el("label", {}, ["Tylko kraje (kody po przecinku)", regions]), el("label", {}, ["Bez krajów", exclude]), el("label", {}, ["System", platform]),
          el("div", { class: "row" }, [el("label", {}, ["Android od buildu", nums[0]]), el("label", {}, ["Android do buildu (0 = bez)", nums[1]])]),
          el("div", { class: "row" }, [el("label", {}, ["iOS od buildu", nums[2]]), el("label", {}, ["iOS do buildu (0 = bez)", nums[3]])]),
          el("label", {}, ["Gatunki (co najmniej 1 aktywny zwierzak)", species])]),
        el("label", { class: "check" }, [lossSafe, el("span", {}, ["Bezpieczne po stracie", el("small", { text: "Może się pokazać w 30 dni po stracie zwierzaka. Nigdy przy Plusie i poleceniach." })])]),
        el("label", {}, ["Priorytet (0–100, wyższy wygrywa)", priority]),
        el("h3", { text: "Podgląd" }),
        el("div", { class: "row" }, [el("label", {}, ["Język", lang]), el("label", { class: "check" }, [night, el("span", { text: "Nocny wygląd" })])]),
        view, msg,
        el("div", { class: "row end" }, [button("Zapisz szkic", "btn", () => save("draft")), button("Zapisz i włącz", "btn primary", () => save("live"))]),
      ]),
    );
    refresh();
  });
}

export function setup() {
  $("notice-new").addEventListener("click", () => editor(null));
}
