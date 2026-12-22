// Menu tinypawsapp.com: wysuwany panel na telefonie i lista jezykow na komputerze.
// Klasa platformy na <html> (jak w nowa.js), zeby poradniki spoza .nowa tez chowaly to, co nie dotyczy danego telefonu.
(function () {
  var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  document.documentElement.classList.add(ios ? "ios" : /Android/i.test(ua) ? "android" : "desk");
})();
(function () {
  var root = document.documentElement, burger = document.querySelector(".burger"), nav = document.getElementById("nav");
  if (!burger || !nav) return;
  var close = nav.querySelector(".nav-close"), shade = document.querySelector(".shade");
  var langs = nav.querySelector(".langs"), lang = langs.querySelector("button");
  var phone = matchMedia("(max-width: 900px)");
  function panel(open, focus) {
    root.classList.toggle("menu-open", open);
    burger.setAttribute("aria-expanded", open);
    nav.inert = phone.matches && !open; // schowany panel nie lapie klawiatury ani czytnika ekranu
    if (focus) (open ? close : burger).focus();
  }
  function list(open) { langs.classList.toggle("open", open); lang.setAttribute("aria-expanded", open); }
  burger.addEventListener("click", function () { panel(true, true); });
  close.addEventListener("click", function () { panel(false, true); });
  shade.addEventListener("click", function () { panel(false); });
  nav.addEventListener("click", function (e) { if (e.target.closest(".links a")) panel(false); });
  lang.addEventListener("click", function () { list(!langs.classList.contains("open")); });
  document.addEventListener("click", function (e) { if (!langs.contains(e.target)) list(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (langs.classList.contains("open")) { list(false); lang.focus(); }
    if (root.classList.contains("menu-open")) panel(false, true);
  });
  phone.addEventListener("change", function () { panel(false); list(false); });
  panel(false);
})();

// Licznik wejść i kliknięć w sklepy (tinypawsapp.com, bez ciasteczek): działa tylko ze znacznikiem <meta name="tp-stats">.
(function () {
  if (!document.querySelector('meta[name="tp-stats"]') || location.hostname !== "tinypawsapp.com") return;
  function send(kind) {
    var body = JSON.stringify({ p: location.pathname, k: kind, r: kind === "view" ? document.referrer : "" });
    if (navigator.sendBeacon) navigator.sendBeacon("/hit", body);
    else { try { fetch("/hit", { method: "POST", body: body, keepalive: true }); } catch (e) {} }
  }
  send("view");
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href");
    if (/apps\.apple\.com/.test(h)) send("appstore");
    else if (/play\.google\.com/.test(h) || /\/beta\/?$/.test(h)) send("play");
  }, true);
})();

// Pasek z aplikacja w poradniku i przycisk w menu: na Androidzie prowadza do Google Play.
(function () {
  var a = document.querySelector(".app-strip"), nav = document.querySelector(".nav-cta"), bar = document.querySelector(".stick");
  if (nav && bar && /Android/i.test(navigator.userAgent)) { nav.href = bar.dataset.beta; nav.textContent = bar.dataset.android; }
  if (a && /Android/i.test(navigator.userAgent)) { a.href = a.dataset.beta; a.querySelector("b").textContent = a.dataset.android; a.removeAttribute("rel"); }
})();

// Zaczeta kartka dziennika (poradniki): na Androidzie przycisk prowadzi do Google Play. Napis przyklejonego przycisku pasuje do strony.
(function () {
  var android = /Android/i.test(navigator.userAgent), page = document.querySelector(".page[data-stick]"), bar = document.querySelector(".stick a");
  document.querySelectorAll(".page-go a").forEach(function (a) { if (android) { a.href = a.dataset.beta; a.textContent = a.dataset.android; a.removeAttribute("rel"); } });
  if (page && bar && !android) bar.textContent = page.dataset.stick;
})();

// "Daj znac, gdy ruszy": zapis adresu e-mail (serwer: SiteNotify.kt).
(function () {
  document.querySelectorAll(".notify").forEach(function (box) {
    var f = box.querySelector("form"), said = box.querySelector(".said"), b = f.querySelector("button");
    if (/Android/i.test(navigator.userAgent)) f.querySelector('[value="android"]').checked = true;
    box.hidden = !/Android/i.test(navigator.userAgent);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      b.disabled = true; said.textContent = "";
      var d = new FormData(f);
      fetch("/notify", { method: "POST", body: JSON.stringify({ e: d.get("e"), k: d.get("k"), w: d.get("w"), l: f.dataset.lang }) }).then(function (r) {
        if (!r.ok) throw 0;
        f.hidden = true; said.textContent = f.dataset.ok;
      }).catch(function () { said.textContent = f.dataset.bad; }).then(function () { b.disabled = false; });
    });
  });
})();

// iPhone w UE: aplikacji nie ma tam jeszcze w App Store, wiec zamiast martwego przycisku na pierwszym miejscu jest zapis e-mail.
// Region z samej strefy czasowej telefonu (nic nie wysylamy). Link do App Store zostaje mniejszy: ktos moze miec konto z innego kraju.
// PO STARCIE W UE ustawic EU_READY = true i wdrozyc strone.
var EU_READY = true; // App Store w UE od 17 gru 2026
var EU_IPHONE = (function () {
  var ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), z = "";
  try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
  return !EU_READY && ios && /^(Europe\/(Amsterdam|Athens|Berlin|Bratislava|Brussels|Bucharest|Budapest|Busingen|Copenhagen|Dublin|Helsinki|Lisbon|Ljubljana|Luxembourg|Madrid|Malta|Mariehamn|Nicosia|Paris|Prague|Riga|Rome|Sofia|Stockholm|Tallinn|Vienna|Vilnius|Warsaw|Zagreb)|Atlantic\/(Azores|Canary|Madeira)|Africa\/Ceuta|Asia\/(Nicosia|Famagusta)|America\/(Cayenne|Guadeloupe|Marigot|Martinique)|Indian\/(Mayotte|Reunion))$/.test(z);
})();
(function () {
  if (!EU_IPHONE) return;
  document.documentElement.classList.add("eu-ios");
  var boxes = document.querySelectorAll(".notify"), label = boxes[0] && boxes[0].querySelector("button").textContent;
  boxes.forEach(function (box) {
    var stores = box.parentNode.querySelector(".stores");
    box.open = true;
    if (stores) stores.parentNode.insertBefore(box, stores);
  });
  function retarget(a, text) {
    if (!a) return;
    a.removeAttribute("rel");
    if (!boxes.length) { (a.closest(".stick") || a).remove(); return; } // strona bez okienka: lepiej bez przycisku niz z martwym
    a.href = "#"; text.textContent = label;
    a.addEventListener("click", function (e) {
      e.preventDefault();
      var f = boxes[0].querySelector("input[type=email]");
      boxes[0].open = true; f.focus({ preventScroll: true }); boxes[0].scrollIntoView({ block: "center" });
    });
  }
  document.querySelectorAll(".page-go").forEach(function (g) { var t = g.querySelector("p"); t.textContent = t.dataset.eu; retarget(g.querySelector("a"), g.querySelector("a")); });
  var strip = document.querySelector(".app-strip"), bar = document.querySelector(".stick a"), nav = document.querySelector(".nav-cta");
  retarget(strip, strip && strip.querySelector("b")); retarget(bar, bar);
  retarget(nav, nav);
  if (nav) nav.addEventListener("click", function () { document.querySelector(".nav-close").click(); boxes[0] && boxes[0].querySelector("input[type=email]").focus({ preventScroll: true }); });
})();

// Przycisk pobierania na dole ekranu telefonu: tylko gdy zadnego innego przycisku sklepu nie widac. Na Androidzie prowadzi do Google Play.
(function () {
  var bar = document.querySelector(".stick");
  if (!bar || !window.IntersectionObserver) return;
  var a = bar.querySelector("a");
  if (/Android/i.test(navigator.userAgent)) { a.href = bar.dataset.beta; a.textContent = bar.dataset.android; a.removeAttribute("rel"); }
  var all = Array.prototype.filter.call(document.querySelectorAll('main a[href*="apps.apple.com"], main a[href*="play.google.com"], .app-strip, .eu-ios .notify, .contact, footer'), function (n) { return !bar.contains(n); });
  var seen = new Set();
  var io = new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
    show();
  });
  function show() { bar.hidden = seen.size > 0 || window.scrollY < 350 || document.documentElement.classList.contains("urgent"); }
  window.addEventListener("scroll", show, { passive: true });
  all.forEach(function (n) { io.observe(n); });
})();
