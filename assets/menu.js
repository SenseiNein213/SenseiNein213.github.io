// Menu tinypawsapp.com: wysuwany panel na telefonie i lista jezykow na komputerze.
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

// Przycisk pobierania na dole ekranu telefonu: tylko gdy zadnego innego przycisku sklepu nie widac. Na Androidzie prowadzi do zapisu na testy.
(function () {
  var bar = document.querySelector(".stick");
  if (!bar || !window.IntersectionObserver) return;
  var a = bar.querySelector("a");
  if (/Android/i.test(navigator.userAgent)) { a.href = bar.dataset.beta; a.textContent = bar.dataset.android; a.removeAttribute("rel"); }
  var all = Array.prototype.filter.call(document.querySelectorAll('main a[href*="apps.apple.com"], main a[href$="/beta/"], .contact, footer'), function (n) { return !bar.contains(n); });
  var seen = new Set();
  var io = new IntersectionObserver(function (list) {
    list.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
    show();
  });
  function show() { bar.hidden = seen.size > 0 || window.scrollY < 350; }
  window.addEventListener("scroll", show, { passive: true });
  all.forEach(function (n) { io.observe(n); });
})();
