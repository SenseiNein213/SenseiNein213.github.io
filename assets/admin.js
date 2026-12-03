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
    harassment: "Nękanie", hate: "Nienawiść", illegal: "Nielegalne", other: "Inne"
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
    var map = { reason_required: "Wpisz uzasadnienie — autor je zobaczy.", not_found: "Ta treść już nie istnieje.", not_admin: "To konto nie jest moderatorem." };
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
      [s.activeBans, "aktywnych banów"], [s.mediaMb + " MB", "zdjęcia"]
    ];
    var ul = $("stats");
    ul.textContent = "";
    items.forEach(function (it) {
      ul.appendChild(el("li", { class: it[2] ? "alert" : "" }, [el("b", { text: String(it[0]) }), el("span", { text: it[1] })]));
    });
    $("count-queue").textContent = s.openReports ? String(s.openReports) : "";
    $("count-appeals").textContent = s.openAppeals ? String(s.openAppeals) : "";
    $("count-bans").textContent = s.activeBans ? String(s.activeBans) : "";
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

  document.querySelectorAll(".tabs [role=tab]").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tabs [role=tab]").forEach(function (t) { t.setAttribute("aria-selected", String(t === tab)); });
      ["queue", "appeals", "bans"].forEach(function (name) { $("tab-" + name).hidden = name !== tab.dataset.tab; });
    });
  });

  // co 2 minuty odśwież (nowe zgłoszenia), gdy karta jest widoczna
  // (nie w trakcie pisania uzasadnienia — odświeżenie skasowałoby wpisany tekst)
  setInterval(function () {
    var typing = Array.prototype.some.call(document.querySelectorAll("#panel textarea"), function (t) { return t.value.trim() || t === document.activeElement; });
    if (session && !$("panel").hidden && document.visibilityState === "visible" && !typing) refresh();
  }, 120000);

  load();
  start();
})();
