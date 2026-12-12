/* Panel moderatora społeczności (pakiet 8). Bez bibliotek: logowanie Firebase przez REST (e-mail + hasło),
   moderacja przez API serwera studia (/{app}/v1/feed/admin/...). Uprawnienia sprawdza serwer (ADMIN_UIDS).
   Treści użytkowników wstawiamy wyłącznie jako tekst (textContent) — nigdy jako HTML. */
(function () {
  "use strict";

  var API = "https://api.mysticapp.pl";
  var APP = "tinypaws";
  // Klucz Firebase to publiczny identyfikator projektu (jest też w aplikacji), nie sekret.
  var FIREBASE_KEY = "AIzaSyDSsGs86DWMDdDGQnCJBxeZ-bcgEtJsFXM";
  var STORE = "mysticapp-admin";

  var REASONS = {
    spam: "Spam / reklama", nudity: "Nagość", violence: "Przemoc", animal_harm: "Krzywdzenie zwierząt",
    harassment: "Nękanie", hate: "Nienawiść", illegal: "Nielegalne", other: "Inne",
    auto_nsfw: "Automat: możliwa nagość (sprawdź zdjęcie)"
  };
  var PRESETS = [
    "", "Reklama, spam lub link — zasady społeczności pkt 5.", "Sprzedaż lub oddawanie zwierząt — zasady pkt 5.",
    "Nagość lub treści seksualne — zasady pkt 5.", "Przemoc lub krzywdzenie zwierząt — zasady pkt 5.",
    "Nękanie lub obrażanie innych — zasady pkt 5.", "Mowa nienawiści — zasady pkt 5.",
    "Cudze dane osobowe — zasady pkt 5.", "Treść niezgodna z prawem — zasady pkt 5.",
    "Zdjęcie nie jest Twoje albo nie masz prawa go udostępniać — zasady pkt 4."
  ];
  var KIND = { post: "Post", comment: "Komentarz", user: "Użytkownik" };
  var STATUS = { visible: "widoczne", hidden: "ukryte", removed: "usunięte", banned: "zbanowany", deleted: "już nie istnieje" };
  var ACTION = { hide: "ukrycie", remove: "usunięcie", ban: "ban" };

  var session = null; // { idToken, refreshToken, expires, email, uid }
  var $ = function (id) { return document.getElementById(id); };

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") node.textContent = attrs[k];
      else if (k === "class") node.className = attrs[k];
      else if (k.indexOf("on") === 0) node.addEventListener(k.slice(2), attrs[k]);
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return node;
  }

  function when(iso) {
    try { return new Date(iso).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" }); } catch (e) { return iso; }
  }

  function media(path) { return path ? (path.indexOf("http") === 0 ? path : API + path) : ""; }

  function say(id, text, error) {
    var m = $(id);
    m.textContent = text || "";
    m.classList.toggle("error", !!error);
  }

  // ---------- sesja (Firebase Auth REST) ----------

  function save() {
    try { if (session) localStorage.setItem(STORE, JSON.stringify(session)); else localStorage.removeItem(STORE); } catch (e) { /* tryb prywatny */ }
  }

  function load() {
    try { session = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { session = null; }
  }

  function firebase(path, body) {
    return fetch("https://identitytoolkit.googleapis.com/v1/" + path + "?key=" + FIREBASE_KEY, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || "AUTH"); return j; }); });
  }

  function token() {
    if (!session) return Promise.reject(new Error("NO_SESSION"));
    if (Date.now() < session.expires - 60000) return Promise.resolve(session.idToken);
    return fetch("https://securetoken.googleapis.com/v1/token?key=" + FIREBASE_KEY, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(session.refreshToken)
    }).then(function (r) { return r.json().then(function (j) {
      if (!r.ok) throw new Error("SESSION_EXPIRED");
      session.idToken = j.id_token;
      session.refreshToken = j.refresh_token;
      session.expires = Date.now() + Number(j.expires_in) * 1000;
      save();
      return session.idToken;
    }); });
  }

  function loginError(code) {
    if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(code)) return "Zły e-mail albo hasło. Jeśli logujesz się w aplikacji przez Google, najpierw ustaw hasło linkiem poniżej.";
    if (/TOO_MANY_ATTEMPTS/.test(code)) return "Za dużo prób — spróbuj za kilka minut.";
    if (/USER_DISABLED/.test(code)) return "To konto jest wyłączone.";
    return "Nie udało się zalogować (" + code + ").";
  }

  // ---------- API serwera ----------

  function api(path, body) {
    return token().then(function (t) {
      return fetch(API + "/" + APP + "/v1/feed/admin/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + t },
        body: JSON.stringify(body || {})
      });
    }).then(function (r) {
      return r.text().then(function (text) {
        var j = {};
        try { j = text ? JSON.parse(text) : {}; } catch (e) { j = {}; }
        if (!r.ok) { var err = new Error(j.error || ("HTTP " + r.status)); err.status = r.status; throw err; }
        return j;
      });
    });
  }

  function apiError(e) {
    var map = { reason_required: "Wpisz uzasadnienie — autor je zobaczy.", not_found: "Ta treść już nie istnieje.", not_admin: "To konto nie jest moderatorem.", bad_key: "Ten klucz nie jest treścią zdrowotną.", bad_lang: "Nieznany język.", text_too_long: "Tekst jest za długi (najwyżej 600 znaków)." };
    return map[e.message] || ("Błąd: " + e.message);
  }

  // ---------- widoki ----------

  function show(view) {
    ["login", "denied", "panel"].forEach(function (v) { $(v).hidden = v !== view; });
    $("who").hidden = view === "login";
    if (session) $("who-email").textContent = session.email || "";
  }

  function start() {
    if (!session) { show("login"); return; }
    refresh();
  }

  function refresh() {
    say("panel-msg", "Wczytuję…");
    Promise.all([api("stats"), api("queue"), api("appeals"), api("bans")]).then(function (res) {
      show("panel");
      say("panel-msg", "");
      renderStats(res[0]);
      renderQueue(res[1].groups || []);
      renderAppeals(res[2].appeals || []);
      renderBans(res[3].bans || []);
      loadCampaigns();
      loadConfig();
      loadContent();
      loadActions();
      loadHealth();
      loadAnalytics();
      loadVets();
      loadBadges();
    }).catch(function (e) {
      if (e.status === 403) { show("denied"); $("denied-uid").textContent = session.uid || ""; return; }
      if (e.message === "SESSION_EXPIRED" || e.status === 401) { session = null; save(); show("login"); say("login-msg", "Sesja wygasła — zaloguj się ponownie.", true); return; }
      show("panel");
      say("panel-msg", "Nie udało się wczytać danych: " + e.message, true);
    });
  }

  function renderStats(s) {
    var items = [
      [s.openReports, "zgłoszeń czeka", s.openReports > 0], [s.openAppeals, "odwołań czeka", s.openAppeals > 0],
      [s.users, "profili"], [s.posts, "postów"], [s.postsToday, "postów dziś"], [s.commentsToday, "komentarzy dziś"],
      [s.activeBans, "aktywnych banów"], [String(s.mediaMb).replace(".", ",") + " MB", "zdjęcia na dysku" + (s.mediaFiles != null ? " (" + s.mediaFiles + " plików)" : "")]
    ];
    var ul = $("stats");
    ul.textContent = "";
    items.forEach(function (it) {
      ul.appendChild(el("li", { class: it[2] ? "alert" : "" }, [el("b", { text: String(it[0]) }), el("span", { text: it[1] })]));
    });
    renderWeekly(s.weekly);
    $("count-queue").textContent = s.openReports ? String(s.openReports) : "";
    $("count-appeals").textContent = s.openAppeals ? String(s.openAppeals) : "";
    $("count-bans").textContent = s.activeBans ? String(s.activeBans) : "";
  }

  function renderWeekly(w) {
    $("weekly-now").textContent = w ? ("Teraz: „" + w.pl + "” — do " + when(w.until) + ".") : "Brak tematu.";
    if (w) { $("weekly-pl").value = w.pl; $("weekly-en").value = w.en; }
  }

  // ---------- ustawienia aplikacji (zdalna konfiguracja, etap 5) ----------

  var configFlags = {};

  function loadConfig() {
    api("config").then(function (c) {
      configFlags = c.flags || {};
      $("config-paused").checked = !!c.communityPaused;
      $("config-pl").value = c.messagePl || "";
      $("config-en").value = c.messageEn || "";
      $("config-min-android").value = c.minAndroid || 0;
      $("config-min-ios").value = c.minIos || 0;
      $("config-video-tab").checked = configFlags.video_tab !== false;
      $("config-video-threshold").value = c.videoTabThreshold == null ? 20 : c.videoTabThreshold;
      var vt = c.videoTabThreshold == null ? 20 : c.videoTabThreshold;
      $("config-video-now").textContent = "Posty z filmem: " + (c.videoPosts || 0) + " (próg " + vt + "). " +
        (configFlags.video_tab === false ? "Zakładka wyłączona." : ((c.videoPosts || 0) >= vt ? "Zakładka widoczna w aplikacji." : "Zakładka jeszcze ukryta — filmy są w zwykłym feedzie."));
      $("config-now").textContent = c.updatedAt ? ("Wersja " + c.version + ", zmienione " + when(c.updatedAt) + "." + (c.communityPaused ? " Społeczność WSTRZYMANA." : "")) : "Domyślne ustawienia.";
    }).catch(function () { $("config-now").textContent = "Serwer jeszcze nie ma tej funkcji (wdróż nową wersję)."; });
  }

  function saveConfig() {
    var body = {
      communityPaused: $("config-paused").checked,
      messagePl: $("config-pl").value.trim(),
      messageEn: $("config-en").value.trim(),
      minAndroid: parseInt($("config-min-android").value, 10) || 0,
      minIos: parseInt($("config-min-ios").value, 10) || 0,
      videoTabThreshold: Math.max(0, parseInt($("config-video-threshold").value, 10) || 0),
      flags: configFlags
    };
    configFlags.video_tab = $("config-video-tab").checked;
    if (body.communityPaused && !confirm("Wstrzymać społeczność? Nikt (poza moderatorami) nie doda posta, komentarza ani reakcji.")) return;
    say("config-msg", "Zapisuję…");
    api("config/save", body).then(function () {
      say("config-msg", "Zapisane. Aplikacje pobiorą zmianę w ciągu kilku minut (przy otwarciu).");
      loadConfig();
    }).catch(function (e) { say("config-msg", apiError(e), true); });
  }

  // ---------- poprawki treści zdrowotnych (etap 7) ----------

  function loadContent() {
    var lang = $("content-lang").value;
    api("content", { lang: lang }).then(function (p) {
      var keys = Object.keys(p.texts || {}).sort();
      $("content-now").textContent = keys.length ? ("Wersja " + p.version + ", poprawki w tym języku: " + keys.length + ".") : "Brak poprawek w tym języku — telefony pokazują teksty z aplikacji.";
      var list = $("content-list");
      list.textContent = "";
      keys.forEach(function (k) {
        var li = document.createElement("li");
        var code = document.createElement("code");
        code.textContent = k;
        var text = document.createElement("span");
        text.textContent = " — " + p.texts[k] + " ";
        var edit = document.createElement("button");
        edit.type = "button"; edit.className = "link"; edit.textContent = "Edytuj";
        edit.addEventListener("click", function () { $("content-key").value = k; $("content-text").value = p.texts[k]; $("content-text").focus(); });
        var del = document.createElement("button");
        del.type = "button"; del.className = "link"; del.textContent = "Usuń";
        del.addEventListener("click", function () {
          if (confirm("Usunąć poprawkę " + k + "? Telefony wrócą do tekstu z aplikacji.")) saveContent(k, "");
        });
        li.appendChild(code); li.appendChild(text); li.appendChild(edit); li.appendChild(del);
        list.appendChild(li);
      });
    }).catch(function () { $("content-now").textContent = "Serwer jeszcze nie ma tej funkcji (wdróż nową wersję)."; });
  }

  function saveContent(key, text) {
    say("content-msg", "Zapisuję…");
    api("content/save", { lang: $("content-lang").value, key: key, text: text }).then(function () {
      say("content-msg", text ? "Zapisane. Telefony pobiorą poprawkę przy następnym otwarciu aplikacji." : "Usunięte.");
      if (text) { $("content-key").value = ""; $("content-text").value = ""; }
      loadContent();
    }).catch(function (e) { say("content-msg", apiError(e), true); });
  }

  // ---------- linki kampanii ----------

  function campaignLink() {
    var name = $("campaign-name").value.trim().toLowerCase();
    var ok = /^[a-z0-9][a-z0-9-]{0,39}$/.test(name);
    var link = ok ? API + "/p/" + APP + "/go/" + name + "?to=" + $("campaign-target").value : "";
    $("campaign-link").textContent = link || (name ? "Nazwa: małe litery, cyfry i myślniki (np. wiosna-2027)." : "");
    $("campaign-copy").disabled = !link;
    return link;
  }

  function loadCampaigns() {
    api("campaigns").then(function (res) {
      var list = res.campaigns || [];
      var table = $("campaign-stats");
      var body = table.querySelector("tbody");
      body.textContent = "";
      list.forEach(function (c) {
        body.appendChild(el("tr", {}, [el("td", { text: c.campaign }), el("td", { text: String(c.today) }), el("td", { text: String(c.last7) }),
          el("td", { text: String(c.total) }), el("td", { text: c.lastDay })]));
      });
      table.hidden = list.length === 0;
    }).catch(function () { $("campaign-stats").hidden = true; });
  }

  function saveWeekly(days) {
    var body = { pl: $("weekly-pl").value.trim(), en: $("weekly-en").value.trim(), days: days };
    if (days > 0 && !body.pl) { say("weekly-msg", "Wpisz temat po polsku.", true); return; }
    say("weekly-msg", "Zapisuję…");
    api("topic", body).then(function () {
      say("weekly-msg", days > 0 ? "Temat ustawiony — aplikacja pokaże go nad postami." : "Temat usunięty.");
      if (days <= 0) { $("weekly-pl").value = ""; $("weekly-en").value = ""; }
      return api("stats").then(renderStats);
    }).catch(function (e) { say("weekly-msg", apiError(e), true); });
  }

  function head(user, extra) {
    var kids = [el("img", { class: "avatar", alt: "", src: user && user.avatar ? media(user.avatar) : "../assets/logo.svg" })];
    kids.push(el("span", { class: "nick", text: user ? user.nick : "(konto usunięte)" }));
    (extra || []).forEach(function (x) { kids.push(x); });
    return el("div", { class: "item-head" }, kids);
  }

  function renderQueue(groups) {
    var box = $("tab-queue");
    box.textContent = "";
    if (!groups.length) { box.appendChild(el("p", { class: "empty", text: "Brak zgłoszeń do sprawdzenia." })); return; }
    groups.forEach(function (g) {
      var reasons = el("div", { class: "reasons" }, Object.keys(g.reasons || {}).map(function (r) {
        return el("span", { class: "reason", text: (REASONS[r] || r) + " × " + g.reasons[r] });
      }));
      var photos = el("div", { class: "photos" }, (g.photos || []).map(function (p) {
        return el("a", { href: media(p.full), target: "_blank", rel: "noopener" }, [el("img", { src: media(p.thumb), alt: "Zdjęcie ze zgłoszonej treści", loading: "lazy" })]);
      }));
      var details = (g.details || []).length ? el("ul", { class: "details" }, g.details.map(function (d) { return el("li", { text: d }); })) : null;

      var reason = el("textarea", { placeholder: "Uzasadnienie dla autora (wymagane przy ukryciu, usunięciu i banie)", maxlength: "1000" });
      var preset = el("select", { "aria-label": "Gotowe uzasadnienie", onchange: function () { if (preset.value) reason.value = preset.value; } },
        PRESETS.map(function (p) { return el("option", { value: p, text: p || "Gotowe uzasadnienie…" }); }));
      var ban = el("select", { "aria-label": "Ban autora" }, [
        el("option", { value: "0", text: "Bez bana" }), el("option", { value: "1", text: "Ban 1 dzień" }),
        el("option", { value: "7", text: "Ban 7 dni" }), el("option", { value: "30", text: "Ban 30 dni" }),
        el("option", { value: "-1", text: "Ban na stałe" })
      ]);
      var buttons = [];
      var note = el("p", { class: "msg", role: "status" });
      function decide(action) {
        var banDays = Number(ban.value);
        if ((action !== "keep" || banDays !== 0) && !reason.value.trim()) { note.textContent = "Wpisz uzasadnienie — autor je zobaczy."; note.classList.add("error"); reason.focus(); return; }
        if (banDays === -1 && !confirm("Zbanować autora na stałe?")) return;
        buttons.forEach(function (b) { b.disabled = true; });
        api("decide", { kind: g.kind, targetId: g.targetId, action: action, reason: reason.value.trim(), banDays: banDays }).then(function () {
          say("panel-msg", "Zapisano decyzję. Autor i zgłaszający dostali powiadomienie.");
          refresh();
        }).catch(function (e) {
          buttons.forEach(function (b) { b.disabled = false; });
          note.textContent = apiError(e);
          note.classList.add("error");
        });
      }
      if (g.kind === "user") {
        buttons.push(el("button", { type: "button", class: "act keep", text: "Zostaw (bez naruszenia)", onclick: function () { ban.value = "0"; decide("keep"); } }));
        buttons.push(el("button", { type: "button", class: "act danger", text: "Zbanuj (wybierz czas)", onclick: function () { if (ban.value === "0") ban.value = "7"; decide("keep"); } }));
      } else {
        buttons.push(el("button", { type: "button", class: "act keep", text: "Zostaw", onclick: function () { decide("keep"); } }));
        buttons.push(el("button", { type: "button", class: "act warn", text: "Ukryj", onclick: function () { decide("hide"); } }));
        buttons.push(el("button", { type: "button", class: "act danger", text: "Usuń", onclick: function () { decide("remove"); } }));
      }

      box.appendChild(el("article", { class: "item" }, [
        head(g.target, [
          el("span", { class: "kind", text: KIND[g.kind] || g.kind }),
          el("span", { class: "status " + g.status, text: STATUS[g.status] || g.status }),
          el("span", { class: "when", text: g.count + " zgł. · od " + when(g.firstAt) })
        ]),
        g.text ? el("p", { class: "content", text: g.text }) : null,
        (g.photos || []).length ? photos : null,
        reasons,
        details,
        el("div", { class: "decide" }, [
          el("div", { class: "row" }, [preset, ban]),
          reason,
          el("div", { class: "row" }, buttons),
          note
        ])
      ]));
    });
  }

  function renderAppeals(list) {
    var box = $("tab-appeals");
    box.textContent = "";
    if (!list.length) { box.appendChild(el("p", { class: "empty", text: "Brak odwołań." })); return; }
    list.forEach(function (a) {
      var answer = el("textarea", { placeholder: "Odpowiedź dla użytkownika", maxlength: "1000" });
      var buttons = [];
      function decide(accept) {
        buttons.forEach(function (b) { b.disabled = true; });
        api("appeal", { id: a.id, accept: accept, answer: answer.value.trim() }).then(function () {
          say("panel-msg", accept ? "Odwołanie uwzględnione — decyzja cofnięta." : "Odwołanie odrzucone.");
          refresh();
        }).catch(function (e) {
          buttons.forEach(function (b) { b.disabled = false; });
          say("panel-msg", apiError(e), true);
        });
      }
      buttons.push(el("button", { type: "button", class: "act keep", text: "Uwzględnij (cofnij decyzję)", onclick: function () { decide(true); } }));
      buttons.push(el("button", { type: "button", class: "act ghost", text: "Odrzuć", onclick: function () { decide(false); } }));
      box.appendChild(el("article", { class: "item" }, [
        head(a.user, [
          el("span", { class: "kind", text: "Odwołanie od: " + (ACTION[a.action] || a.action) + " (" + (KIND[a.targetKind] || a.targetKind) + ")" }),
          el("span", { class: "when", text: when(a.createdAt) })
        ]),
        el("p", { class: "hint", text: "Uzasadnienie decyzji: " + (a.actionReason || "—") }),
        el("p", { class: "content", text: a.text }),
        el("div", { class: "decide" }, [answer, el("div", { class: "row" }, buttons)])
      ]));
    });
  }

  function renderBans(list) {
    var box = $("tab-bans");
    box.textContent = "";
    if (!list.length) { box.appendChild(el("p", { class: "empty", text: "Nikt nie jest zbanowany." })); return; }
    list.forEach(function (b) {
      var btn = el("button", { type: "button", class: "act ghost", text: "Odbanuj", onclick: function () {
        if (!confirm("Zdjąć ban z " + b.user.nick + "?")) return;
        btn.disabled = true;
        api("unban", { uid: b.user.uid }).then(function () { say("panel-msg", "Ban zdjęty."); refresh(); })
          .catch(function (e) { btn.disabled = false; say("panel-msg", apiError(e), true); });
      } });
      box.appendChild(el("article", { class: "item" }, [
        head(b.user, [
          el("span", { class: "status banned", text: b.permanent ? "na stałe" : "do " + when(b.until) }),
          el("span", { class: "when", text: "od " + when(b.at) })
        ]),
        el("p", { class: "content", text: "Powód: " + b.reason }),
        el("div", { class: "row" }, [btn])
      ]));
    });
  }

  // ---------- dziennik działań moderatorów (etap 5) ----------

  var ACTION_LOG = { keep: "zostawione", hide: "ukryte", remove: "usunięte", ban: "ban", unban: "zdjęty ban", vet_on: "odznaka weterynarza nadana", vet_reject: "wniosek o odznakę odrzucony", vet_off: "odznaka weterynarza cofnięta" };
  var KIND = { post: "post", comment: "komentarz", user: "profil" };

  function loadActions() {
    api("actions").then(function (res) { renderActions(res.actions || []); })
      .catch(function () { var box = $("tab-log"); box.textContent = ""; box.appendChild(el("p", { class: "empty", text: "Serwer jeszcze nie ma dziennika (wdróż nową wersję)." })); });
  }

  function renderActions(list) {
    var box = $("tab-log");
    box.textContent = "";
    if (!list.length) { box.appendChild(el("p", { class: "empty", text: "Brak decyzji." })); return; }
    list.forEach(function (a) {
      box.appendChild(el("article", { class: "item" }, [
        el("div", { class: "row" }, [
          el("b", { text: (ACTION_LOG[a.action] || a.action) + " · " + (KIND[a.targetKind] || a.targetKind) + (a.target ? " · " + a.target.nick : "") }),
          el("span", { class: "when", text: when(a.at) + " · moderator " + a.admin + (a.reverted ? " · cofnięte po odwołaniu" : "") })
        ]),
        a.reason ? el("p", { class: "content", text: "Powód: " + a.reason }) : null
      ]));
    });
  }

  // ---------- baza weterynarzy: zgłoszenia przychodni i opinii (etap 10) ----------

  function loadVets() {
    api("vets").then(function (res) { renderVets(res.items || []); })
      .catch(function () { var box = $("tab-vets"); box.textContent = ""; box.appendChild(el("p", { class: "empty", text: "Serwer jeszcze nie ma tej funkcji (wdróż nową wersję)." })); });
  }

  function renderVets(items) {
    var box = $("tab-vets");
    box.textContent = "";
    $("count-vets").textContent = items.length ? String(items.length) : "";
    if (!items.length) { box.appendChild(el("p", { class: "empty", text: "Brak zgłoszeń." })); return; }
    items.forEach(function (it) {
      function decide(action) {
        api("vets/decide", { kind: it.kind, id: it.id, action: action }).then(loadVets).catch(function (e) { alert(apiError(e)); });
      }
      box.appendChild(el("article", { class: "item" }, [
        el("div", { class: "row" }, [
          el("b", { text: (it.kind === "place" ? "Przychodnia" : "Opinia") + " · " + it.title }),
          el("span", { class: "when", text: it.reports + " zgł." })
        ]),
        el("p", { class: "content", text: it.text }),
        it.reasons.length ? el("p", { class: "content", text: "Powody: " + it.reasons.join(", ") }) : null,
        el("div", { class: "actions" }, [
          el("button", { type: "button", class: "primary", text: "Ukryj", onclick: function () { decide("hide"); } }),
          el("button", { type: "button", class: "link", text: "Zostaw", onclick: function () { decide("keep"); } })
        ])
      ]));
    });
  }

  // ---------- odznaka zweryfikowanego weterynarza (etap 10) ----------

  function loadBadges() {
    api("vetclaims").then(renderBadges)
      .catch(function () { var box = $("tab-badges"); box.textContent = ""; box.appendChild(el("p", { class: "empty", text: "Serwer jeszcze nie ma tej funkcji (wdróż nową wersję)." })); });
  }

  function renderBadges(res) {
    var box = $("tab-badges");
    var claims = res.claims || [], vets = res.vets || [];
    box.textContent = "";
    $("count-badges").textContent = claims.length ? String(claims.length) : "";
    box.appendChild(el("p", { class: "hint", text: "Sprawdź numer w publicznym rejestrze izby lekarsko-weterynaryjnej kraju z wniosku (imię i nazwisko, numer prawa wykonywania zawodu). Gdy się nie zgadza albo nie da się sprawdzić — odrzuć z uzasadnieniem." }));
    if (!claims.length) box.appendChild(el("p", { class: "empty", text: "Brak wniosków." }));
    claims.forEach(function (c) {
      var answer = el("input", { type: "text", placeholder: "Uzasadnienie (wymagane przy odrzuceniu)", "aria-label": "Uzasadnienie" });
      function decide(approve) {
        if (!approve && !answer.value.trim()) { alert("Wpisz uzasadnienie odrzucenia."); return; }
        api("vetclaims/decide", { id: c.id, approve: approve, answer: answer.value.trim() }).then(loadBadges).catch(function (e) { alert(apiError(e)); });
      }
      box.appendChild(el("article", { class: "item" }, [
        head(c.author, [el("span", { class: "when", text: when(c.createdAt) })]),
        el("p", { class: "content", text: "Kraj: " + c.country + " · numer: " + c.license + (c.clinic ? " · przychodnia: " + c.clinic : "") }),
        c.note ? el("p", { class: "content", text: "Uwagi: " + c.note }) : null,
        answer,
        el("div", { class: "actions" }, [
          el("button", { type: "button", class: "primary", text: "Nadaj odznakę", onclick: function () { decide(true); } }),
          el("button", { type: "button", class: "link", text: "Odrzuć", onclick: function () { decide(false); } })
        ])
      ]));
    });
    box.appendChild(el("h3", { text: "Osoby z odznaką (" + vets.length + ")" }));
    vets.forEach(function (v) {
      box.appendChild(el("article", { class: "item" }, [
        head(v, [el("button", { type: "button", class: "link", text: "Cofnij odznakę", onclick: function () {
          var reason = prompt("Powód cofnięcia odznaki (trafi do użytkownika):");
          if (!reason || !reason.trim()) return;
          api("vetclaims/revoke", { uid: v.uid, reason: reason.trim() }).then(loadBadges).catch(function (e) { alert(apiError(e)); });
        } })])
      ]));
    });
  }

  // ---------- awarie i statystyki (etap 8, własny serwer) ----------

  function pct(n, total) { return total ? Math.round(100 * n / total) + "%" : "—"; }

  function loadHealth() {
    Promise.all([api("usage"), api("crashes")]).then(function (res) { renderHealth(res[0], res[1].groups || []); })
      .catch(function () { var box = $("tab-health"); box.textContent = ""; box.appendChild(el("p", { class: "empty", text: "Serwer jeszcze nie ma tej funkcji (wdróż nową wersję)." })); });
  }

  function renderHealth(u, groups) {
    var box = $("tab-health");
    box.textContent = "";
    var r = u.retention || { cohort: 0, d1: 0, d7: 0, d30: 0 };
    box.appendChild(el("article", { class: "item" }, [
      el("b", { text: "Statystyki (tylko osoby, które się zgodziły)" }),
      el("p", { class: "content", text: "Aktywni: dziś " + u.dau + " · 7 dni " + u.wau + " · 30 dni " + u.mau +
        Object.keys(u.platforms || {}).map(function (k) { return " · " + k + " " + u.platforms[k]; }).join("") }),
      el("p", { class: "content", text: "Powroty (nowi z 60 dni: " + r.cohort + "): po 1 dniu " + pct(r.d1, r.cohort) + " · po 7 dniach " + pct(r.d7, r.cohort) + " · po 30 dniach " + pct(r.d30, r.cohort) }),
      el("p", { class: "content", text: "Funkcje (30 dni, liczba osób): " + (Object.keys(u.features || {}).map(function (k) { return k + " " + u.features[k]; }).join(" · ") || "brak danych") })
    ]));
    box.appendChild(el("h3", { text: "Awarie — 30 dni (" + groups.length + " przyczyn)" }));
    if (!groups.length) { box.appendChild(el("p", { class: "empty", text: "Brak awarii." })); return; }
    groups.forEach(function (g) {
      var details = el("details", {}, [el("summary", { text: "Pokaż stos wywołań" }), el("pre", { class: "stack", text: g.sample })]);
      box.appendChild(el("article", { class: "item" }, [
        el("div", { class: "row" }, [
          el("b", { text: g.count + "× · " + g.platform + " " + g.version }),
          el("span", { class: "when", text: "ostatnio " + when(g.lastAt) })
        ]),
        el("p", { class: "content", text: g.title }),
        details
      ]));
    });
  }

  // ---------- analityka: starty aplikacji i urządzenia (2026-12-12) ----------

  function loadAnalytics() {
    api("starts").then(renderAnalytics)
      .catch(function () { var box = $("tab-analytics"); box.textContent = ""; box.appendChild(el("p", { class: "empty", text: "Serwer jeszcze nie ma tej funkcji (wdróż nową wersję)." })); });
  }

  function statTable(headers, rows) {
    return el("div", { class: "stat-wrap" }, [el("table", { class: "stat" }, [
      el("thead", {}, [el("tr", {}, headers.map(function (h) { return el("th", { text: h }); }))]),
      el("tbody", {}, rows.map(function (r) { return el("tr", {}, r.map(function (c) { return el("td", { text: String(c) }); })); }))
    ])]);
  }

  function mapText(m) { var k = Object.keys(m || {}); return k.length ? k.map(function (x) { return x + " " + m[x]; }).join(" · ") : "0"; }

  function renderAnalytics(d) {
    var box = $("tab-analytics");
    box.textContent = "";
    var today = (d.days || [])[0] || { starts: 0, devices: 0, newDevices: 0, ios: 0, android: 0 };
    var c = d.consents || {};
    box.appendChild(el("article", { class: "item" }, [
      el("b", { text: "Urządzenia" }),
      el("p", { class: "content", text: "Ostatni dzień: " + today.starts + " startów · " + today.devices + " urządzeń (" + today.ios + " iPhone / iPad, " + today.android + " Android) · nowych " + today.newDevices }),
      el("p", { class: "content", text: "Unikalne urządzenia: 7 dni " + d.devices7 + " · 30 dni " + d.devices30 }),
      el("p", { class: "content", text: "Zgody i konta: statystyki za zgodą (30 dni) — " + mapText(c.usage) + " · powiadomienia (zalogowani) — " + mapText(c.push) + " · profile w społeczności — " + (c.profiles || 0) })
    ]));
    box.appendChild(el("h3", { text: "Dzień po dniu (14 dni)" }));
    if (!(d.days || []).length) { box.appendChild(el("p", { class: "empty", text: "Brak danych — liczenie zaczyna się od wdrożenia tej funkcji." })); }
    else box.appendChild(statTable(["Dzień", "Starty", "Urządzenia", "Nowe", "iPhone / iPad", "Android"],
      d.days.map(function (x) { return [x.day, x.starts, x.devices, x.newDevices, x.ios, x.android]; })));
    box.appendChild(el("h3", { text: "Urządzenia z 30 dni (" + (d.devices || []).length + ")" }));
    if ((d.devices || []).length) box.appendChild(statTable(["Urządzenie", "System", "Wersja / model", "Język", "Pierwszy raz", "Ostatnio", "Dni", "Starty"],
      d.devices.map(function (x) {
        return [x.id, x.platform === "ios" ? "iPhone / iPad" : "Android", x.platform === "ios" ? (x.version ? "build " + x.version : "—") : ((x.model || "—") + (x.os ? " · " + x.os : "")),
          x.lang || "—", x.firstDay, x.lastDay, x.days, x.starts];
      })));
    box.appendChild(el("p", { class: "empty", text: "Start = pobranie konfiguracji przy otwarciu aplikacji (najwyżej raz na 5–15 minut). Urządzenie rozpoznajemy po skrócie adresu IP i opisu telefonu; samego adresu nie zapisujemy. " +
      "Liczby są przybliżone: zmiana sieci (Wi-Fi / komórkowa) daje nowy wiersz, a dwa takie same telefony w jednej sieci — jeden. iPhone nie podaje modelu, Android nie podaje wersji aplikacji. Dokładne instalacje pokazują sklepy." }));
  }

  // ---------- zdarzenia ----------

  $("login-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    say("login-msg", "Loguję…");
    firebase("accounts:signInWithPassword", { email: $("email").value.trim(), password: $("password").value, returnSecureToken: true })
      .then(function (j) {
        session = { idToken: j.idToken, refreshToken: j.refreshToken, expires: Date.now() + Number(j.expiresIn) * 1000, email: j.email, uid: j.localId };
        save();
        $("password").value = "";
        say("login-msg", "");
        refresh();
      })
      .catch(function (e) { say("login-msg", loginError(e.message), true); });
  });

  // logowanie linkiem z e-maila (etap 5): bez hasła; link jednorazowy, ważny krótko
  $("email-link").addEventListener("click", function () {
    var email = $("email").value.trim();
    if (!email) { say("login-msg", "Najpierw wpisz adres e-mail.", true); $("email").focus(); return; }
    try { localStorage.setItem(STORE + "-link-email", email); } catch (e) { /* tryb prywatny */ }
    firebase("accounts:sendOobCode", { requestType: "EMAIL_SIGNIN", email: email, continueUrl: location.origin + location.pathname, canHandleCodeInApp: true })
      .then(function () { say("login-msg", "Wysłaliśmy link na " + email + ". Otwórz go na tym urządzeniu."); })
      .catch(function (e) { say("login-msg", /OPERATION_NOT_ALLOWED/.test(e.message) ? "Logowanie linkiem nie jest włączone w Firebase (Authentication → E-mail/hasło → Link e-mail)." : loginError(e.message), true); });
  });

  function finishEmailLink() {
    var q = new URLSearchParams(location.search);
    if (q.get("mode") !== "signIn" || !q.get("oobCode")) return false;
    var email = null;
    try { email = localStorage.getItem(STORE + "-link-email"); } catch (e) { /* tryb prywatny */ }
    if (!email) email = prompt("Podaj adres e-mail, na który wysłano link:");
    history.replaceState(null, "", location.pathname);
    if (!email) return false;
    show("login");
    say("login-msg", "Loguję…");
    firebase("accounts:signInWithEmailLink", { email: email, oobCode: q.get("oobCode") })
      .then(function (j) {
        session = { idToken: j.idToken, refreshToken: j.refreshToken, expires: Date.now() + Number(j.expiresIn) * 1000, email: j.email, uid: j.localId };
        save();
        try { localStorage.removeItem(STORE + "-link-email"); } catch (e) { /* tryb prywatny */ }
        say("login-msg", "");
        refresh();
      })
      .catch(function (e) { say("login-msg", "Link wygasł albo był już użyty — wyślij nowy. (" + e.message + ")", true); });
    return true;
  }

  $("reset").addEventListener("click", function () {
    var email = $("email").value.trim();
    if (!email) { say("login-msg", "Najpierw wpisz adres e-mail.", true); $("email").focus(); return; }
    firebase("accounts:sendOobCode", { requestType: "PASSWORD_RESET", email: email })
      .then(function () { say("login-msg", "Wysłaliśmy link na " + email + ". Ustaw hasło i wróć tutaj."); })
      .catch(function () { say("login-msg", "Wysłaliśmy link, jeśli to konto istnieje. Sprawdź skrzynkę (także spam)."); });
  });

  $("logout").addEventListener("click", function () {
    session = null;
    save();
    show("login");
  });

  $("refresh").addEventListener("click", refresh);
  $("weekly-form").addEventListener("submit", function (ev) { ev.preventDefault(); saveWeekly(parseInt($("weekly-days").value, 10)); });
  $("weekly-clear").addEventListener("click", function () { saveWeekly(0); });
  $("config-form").addEventListener("submit", function (ev) { ev.preventDefault(); saveConfig(); });
  $("content-lang").addEventListener("change", loadContent);
  $("content-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var key = $("content-key").value.trim();
    var text = $("content-text").value.trim();
    if (!/^(emergency_|alert_|diet_tip_)[a-z0-9_]+$/.test(key)) { say("content-msg", "Klucz musi zaczynać się od emergency_, alert_ albo diet_tip_.", true); return; }
    if (!text) { say("content-msg", "Wpisz tekst (żeby usunąć poprawkę, użyj „Usuń” na liście).", true); return; }
    saveContent(key, text);
  });
  $("campaign-name").addEventListener("input", campaignLink);
  $("campaign-target").addEventListener("change", campaignLink);
  $("campaign-form").addEventListener("submit", function (ev) { ev.preventDefault(); });
  $("campaign-copy").addEventListener("click", function () {
    var link = campaignLink();
    if (!link) return;
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () {
      say("campaign-msg", "Skopiowane. Kliknięcia pojawią się w tabeli poniżej.");
    }).catch(function () { say("campaign-msg", "Zaznacz link i skopiuj go ręcznie.", true); });
  });

  document.querySelectorAll(".tabs [role=tab]").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tabs [role=tab]").forEach(function (t) { t.setAttribute("aria-selected", String(t === tab)); });
      ["queue", "appeals", "bans", "log", "vets", "badges", "health", "analytics"].forEach(function (name) { $("tab-" + name).hidden = name !== tab.dataset.tab; });
    });
  });

  // co 2 minuty odśwież (nowe zgłoszenia), gdy karta jest widoczna
  // (nie w trakcie pisania uzasadnienia — odświeżenie skasowałoby wpisany tekst)
  setInterval(function () {
    var typing = Array.prototype.some.call(document.querySelectorAll("#panel textarea"), function (t) { return t.value.trim() || t === document.activeElement; });
    if (session && !$("panel").hidden && document.visibilityState === "visible" && !typing) refresh();
  }, 120000);

  load();
  if (!finishEmailLink()) start();
})();
