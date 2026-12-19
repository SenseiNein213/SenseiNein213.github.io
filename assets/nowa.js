// Nowa strona glowna tinypawsapp.com: waga ze zdjeciem, suwak, wykres, pokarmy. Sklada ja scripts/strona_nowa.py.
// Progi ostrzezen sa takie jak w aplikacji (care/HealthAlerts.kt): liczy je level() z liczb w #tp-dane.
(function () {
  var root = document.documentElement, ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  root.classList.add(ios ? "ios" : /Android/i.test(ua) ? "android" : "desk");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var ALIAS = { rats: "rat", rabbits: "rabbit", bunny: "rabbit", ferrets: "ferret", guineapig: "guinea", "guinea-pig": "guinea", "guinea_pig": "guinea", hamsters: "hamster", budgies: "budgie", reptile: "dragon", reptiles: "dragon", "bearded-dragon": "dragon" };
  var D, hero, stage, range, pet, grams, level0 = "", chartReady = false, playing = 0, food = "carrot";

  function $(q, r) { return (r || document).querySelector(q); }
  function all(q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); }
  function num(v) {
    v = Math.round(v * 10) / 10;
    return v.toLocaleString(D.lang, { useGrouping: D.group, maximumFractionDigits: 1 });
  }
  function weight(v) { return num(v) + " " + D.unit; }
  function photo(p) { return "/assets/tinypaws/nowa/" + p + ".webp"; }

  // "" = bez alertu, tip = wskazowka, warn = uwaga, bad = pilne
  function level(p, g) {
    var lost = p.w - g, pc = lost * 100 / p.w + 1e-9;
    if (lost < 2) return "";
    if (pc >= p.lim[2]) return "bad";
    if (pc >= p.lim[1]) return "warn";
    return p.lim[0] && pc >= p.lim[0] ? "tip" : "";
  }

  function show(g, quiet) {
    var p = D.pets[pet], lv = level(p, g), pc = Math.round((p.w - g) * 100 / p.w), part = (g - p.min) / (p.w - p.min);
    var title = lv ? D.drop.replace("{p}", pc) : D.calm;
    grams = g;
    $(".num b", stage).textContent = num(g);
    var same = $(".same", stage);
    same.textContent = D.same.replace("{g}", weight(p.w - g));
    same.style.visibility = p.w - g >= p.step ? "" : "hidden";
    $(".needle", stage).style.transform = "rotate(" + (-70 + 140 * part).toFixed(1) + "deg)";
    $(".rise", stage).style.transform = "translateY(" + (8 * part - 8).toFixed(1) + "px)";
    if (+range.value !== g) range.value = g;
    range.setAttribute("aria-valuetext", weight(g) + ". " + (lv ? D.levels[lv] + ". " : "") + title);
    stage.setAttribute("data-level", lv);
    $(".alert .lvl", stage).textContent = lv ? D.levels[lv] : "";
    $(".alert strong", stage).textContent = title;
    if (lv !== level0 && !quiet) {
      $(".vh", stage).textContent = (lv ? D.levels[lv] + ". " : "") + title;
      if (lv && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(10);
    }
    level0 = lv;
    if (chartReady) chart();
  }

  // ---------- wykres: 5 wazen w 14 dni, ostatnie = suwak ----------
  function chart() {
    var box = $(".plot"), p = D.pets[pet], W = box.clientWidth, H = box.clientHeight, lost = p.w - grams;
    if (!W) return;
    var left = 10, right = W - 26, top = 34, bottom = H - 30, low = p.min * 0.995, high = p.w * 1.012;
    var y = function (g) { return top + (high - g) / (high - low) * (bottom - top); };
    var days = [14, 11, 7, 3, 0], gs = [p.w * 0.994, p.w, p.w * 0.996, p.w - lost * 0.3, grams];
    var x = function (d) { return left + (14 - d) / 14 * (right - left); };
    var pts = days.map(function (d, i) { return [x(d), y(gs[i])]; }), limit = p.w * (1 - p.lim[1] / 100), lv = level(p, grams);
    var date = new Intl.DateTimeFormat(D.lang, { day: "numeric", month: "short" }), now = Date.now();
    var label = days.map(function (d, i) {
      if (W < 420 && i % 2) return "";
      return '<text x="' + x(d) + '" y="' + (H - 8) + '" text-anchor="' + (i ? i === 4 ? "end" : "middle" : "start") + '">' + date.format(now - d * 864e5) + "</text>";
    }).join("");
    var last = pts[4], above = last[1] > bottom - 34;
    box.innerHTML = '<svg width="' + W + '" height="' + H + '" aria-hidden="true">' +
      '<rect x="0" y="' + y(limit) + '" width="' + W + '" height="' + (bottom - y(limit) + 6) + '" class="zone"/>' +
      '<path class="limit" d="M0 ' + y(limit) + "H" + W + '"/><text class="limit-t" x="' + left + '" y="' + (y(limit) + 20) + '">' + D.line.replace("{p}", p.lim[1]) + "</text>" +
      '<path class="line" pathLength="1" d="M' + pts.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("L") + '"/>' +
      pts.slice(0, 4).map(function (q) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="5"/>'; }).join("") +
      '<g class="end ' + (lv || "fine") + '"><circle cx="' + last[0] + '" cy="' + last[1] + '" r="10"/><text x="' + (W - 4) + '" y="' + (above ? last[1] - 19 : last[1] + 30) + '" text-anchor="end">' + weight(grams) + "</text></g>" + label + "</svg>";
    var note = $(".note"), pc = Math.round(lost * 100 / p.w);
    note.setAttribute("data-level", lv);
    $("strong", note).textContent = lv ? D.levels[lv] + ". " + D.drop.replace("{p}", pc) : D.calm;
    $("p", note).textContent = lv ? p.body : pc ? D.ok.replace("{p}", pc) : "";
  }

  function eat() {
    var p = D.pets[pet];
    all("[data-food]").forEach(function (b) {
      var f = p.food[b.getAttribute("data-food")], img = $("img", b), name = b.getAttribute("data-food");
      b.setAttribute("aria-pressed", name === food ? "true" : "false");
      $("span", b).textContent = f[2];
      if (img && img.getAttribute("src") !== D.img + f[0] + ".webp") img.src = D.img + f[0] + ".webp";
    });
    var f = p.food[food], out = $(".answer4"), pill = $(".pill", out);
    out.setAttribute("data-verdict", f[1]);
    pill.textContent = D.verdict[f[1]];
    $("strong", out).textContent = p.n + ": " + f[2];
    $(".fact", out).textContent = f[4] || "";
    $("p:not(.fact)", out).textContent = f[3] || D.why[f[1]];
    if (!still.matches && pill.animate && !eat.first) pill.animate([{ transform: "scale(.88)" }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.34,1.4,.64,1)" });
    eat.first = false;
    var a = $(".eat .guide");
    a.href = p.url; a.textContent = p.q;
  }
  eat.first = true;


  function names() {
    all(".pet-name").forEach(function (n) { n.textContent = D.pets[pet].n; });
    all("[data-hero]").forEach(function (i) { i.src = photo(pet); });
    all(".mini .body").forEach(function (b) { b.textContent = weight(D.pets[pet].w); });
  }

  function goal(p) { return p.w * (100 - p.lim[1]) / 100; }

  function setup(p) {  // suwak i kolory stref dla zwierzaka
    var q = D.pets[p], at = function (pc) { return ((q.w * (100 - pc) / 100 - q.min) / (q.w - q.min) * 100).toFixed(1) + "%"; };
    pet = p;
    range.min = q.min; range.max = q.w; range.step = q.step;
    range.style.setProperty("--bad", at(q.lim[2]));
    range.style.setProperty("--warn", at(q.lim[1]));
    range.style.setProperty("--tip", at(q.lim[0] || q.lim[1]));
    all("[data-pet]", hero).forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-pet") === p ? "true" : "false"); });
  }

  function stop() {
    if (!playing) return;
    clearTimeout(playing); playing = 0;
    stage.classList.remove("intro", "wait");
  }

  function choose(p, remember) {
    if (p === pet) return;
    stop();
    var imgs = all(".photo img", stage), back = imgs[0].classList.contains("off") ? imgs[0] : imgs[1], front = back === imgs[0] ? imgs[1] : imgs[0];
    back.src = photo(p);
    back.alt = D.pets[p].n;
    var swap = function () {
      if (pet !== p) return;
      back.hidden = false;
      back.classList.add("off");
      void back.offsetWidth;
      back.classList.remove("off");
      front.classList.add("off");
      front.alt = "";
    };
    setup(p);
    hero.style.backgroundColor = D.pets[p].tint;
    stage.classList.add("soft");
    setTimeout(function () { stage.classList.remove("soft"); }, 600);
    show(goal(D.pets[p]));
    (back.decode ? back.decode() : Promise.resolve()).then(swap, swap);
    names();
    eat();
    if (remember) try { sessionStorage.setItem("tp-pet", p); } catch (x) {}
  }

  // Jedna scena po wejsciu: 2000 g -> 1900 g, potem alert. Pierwszy ruch palca ja przerywa.
  function play() {
    var p = D.pets[pet], a = p.w, b = goal(p), t0 = 0;
    stage.classList.add("intro", "wait");
    show(a, true);
    function frame(t) {
      if (!playing) return;
      t0 = t0 || t;
      var k = Math.min(1, (t - t0) / 1600), s = k < .5 ? 2 * k * k : 1 - Math.pow(2 - 2 * k, 2) / 2;
      show(k < 1 ? Math.round((a + (b - a) * s) / p.step) * p.step : b, true);
      if (k < 1) requestAnimationFrame(frame);
      else playing = setTimeout(function () { stage.classList.remove("wait"); playing = setTimeout(function () { stage.classList.remove("intro"); playing = 0; }, 1800); }, 60);
    }
    playing = setTimeout(function () { requestAnimationFrame(frame); }, 900);
    // karta w tle albo bardzo wolny telefon: i tak konczymy na ostrzezeniu
    setTimeout(function () { if (playing && stage.classList.contains("wait")) { stop(); show(b, true); } }, 4500);
  }

  // wolana zaraz za sekcja hero, zanim przegladarka ja narysuje
  window.tpWaga = function () {
    D = JSON.parse(document.getElementById("tp-dane").textContent);
    hero = $(".hero"); stage = $(".stage"); range = $("input", stage);
    var start = hero.getAttribute("data-pet"), q = (/[?&]pet=([^&#]+)/.exec(location.search) || [])[1], linked = false;
    if (q) { q = decodeURIComponent(q).toLowerCase(); q = ALIAS[q] || q; }
    if (q && D.pets[q]) { linked = true; } else {
      q = "";
      if (!hero.hasAttribute("data-fixed")) try { q = sessionStorage.getItem("tp-pet"); } catch (x) {}
      if (!D.pets[q]) q = start;
    }
    if (q !== start) {
      var i = $(".photo img", stage);
      i.src = photo(q); i.alt = D.pets[q].n;
      hero.style.backgroundColor = D.pets[q].tint;
    }
    if (linked) $("h1", hero).textContent = D.pets[q].h;
    setup(q);
    if (still.matches || document.hidden) show(goal(D.pets[q]), true); else play();
    range.addEventListener("pointerdown", stop);
    range.addEventListener("input", function () { var v = +range.value; stop(); show(v); });
    var chips = $(".chips");
    chips.addEventListener("click", function (ev) { var b = ev.target.closest("[data-pet]"); if (b) choose(b.getAttribute("data-pet"), true); });
    chips.addEventListener("pointerdown", function (ev) { var b = ev.target.closest("[data-pet]"); if (b) new Image().src = photo(b.getAttribute("data-pet")); });
  };

  function centre() {  // wybrany zwierzak w srodku paska (szerokosc podpisow zna dopiero po wczytaniu czcionki)
    var chips = $(".chips"), on = $('[aria-pressed="true"]', chips);
    if (on) chips.scrollLeft = on.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2;
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!D) return;
    $(".foods4").addEventListener("click", function (ev) { var b = ev.target.closest("[data-food]"); if (b) { food = b.getAttribute("data-food"); eat(); } });
    eat(); names();
    chartReady = true;
    chart();
    var w = 0;
    window.addEventListener("resize", function () { var n = $(".plot").clientWidth; if (n !== w) { w = n; chart(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { chart(); centre(); }); else centre();
    var row = $(".row");
    row.addEventListener("click", function () { row.setAttribute("aria-pressed", row.getAttribute("aria-pressed") === "true" ? "false" : "true"); });
    if (!window.IntersectionObserver) return;
    // wykres rysuje sie raz, raport wysuwa sie z koperty raz, trawa rusza sie tylko, gdy ja widac
    var once = new IntersectionObserver(function (l) { l.forEach(function (n) { if (n.isIntersecting) { n.target.classList.add("seen"); once.unobserve(n.target); } }); }, { threshold: .35 });
    [$(".paper"), $(".envelope")].forEach(function (n) { if (n && !still.matches && n.getBoundingClientRect().top > innerHeight) { n.classList.add("later"); once.observe(n); } });
    new IntersectionObserver(function (l) { hero.classList.toggle("away", !l[0].isIntersecting); }).observe(hero);
  });
})();
