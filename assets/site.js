// MysticApp Creations Studio - dane strony.
// Nowa aplikacja = nowy wpis w APPS + katalog <slug>/ (PL) i en/<slug>/ (EN). Instrukcja: strona/README.md.

var STUDIO = {
  name: "MysticApp Creations Studio",
  email: "hello@mysticapp.pl" // publiczny - trafia tez do App Store / Google Play
};

var APPS = [
  {
    slug: "tinypaws",
    icon: "tinypaws-ikona.png",
    status: "live", // soon | live
    platforms: ["iPhone", "Android"],
    appStore: "https://apps.apple.com/app/id6842184305",
    googlePlay: "https://play.google.com/store/apps/details?id=com.mysticapp.tinypaws",
    site: { pl: "https://tinypawsapp.com/pl/", en: "https://tinypawsapp.com/" }, // wlasna domena aplikacji (bez niej: <slug>/)
    privacyPath: "privacy/",
    shot: { pl: "tinypaws/telefon-pl-3.webp", en: "tinypaws/telefon-en-3.webp" }, // telefon na karcie aplikacji
    pl: {
      name: "Małe Łapki",
      subtitle: "Dziennik zdrowia małych zwierząt",
      desc: "Waga, leki, szczepienia i codzienny przegląd królika, chomika, świnki morskiej i 39 innych gatunków. Aplikacja zna normy każdego gatunku i ostrzega, gdy coś się od nich odbiega."
    },
    en: {
      name: "Tiny Paws",
      subtitle: "Health log for small pets",
      desc: "Weight, medication, vaccinations and a daily check for rabbits, hamsters, guinea pigs and 39 other species. The app knows what is normal for each species and warns you when something is off."
    }
  }
];

var TEXT = {
  pl: {
    soon: "Wkrótce", live: "Dostępna",
    more: "Poznaj aplikację", store: "Pobierz z App Store", play: "Pobierz z Google Play", help: "Pomoc", privacy: "Prywatność",
    helpAnchor: "#pomoc", privacyPath: "polityka-prywatnosci/",
    future: "Miejsce na kolejną aplikację"
  },
  en: {
    soon: "Coming soon", live: "Available",
    more: "About the app", store: "Download on the App Store", play: "Get it on Google Play", help: "Help", privacy: "Privacy",
    helpAnchor: "#help", privacyPath: "privacy/",
    future: "Room for the next app"
  }
};

(function () {
  // strony w innych jezykach (de, es, fr, it, pt) dostaja teksty angielskie, nie polskie
  var lang = /^pl/.test(document.documentElement.lang) ? "pl" : "en";
  var t = TEXT[lang];
  var assets = document.body.getAttribute("data-assets") || "assets/";
  var SVG = "http://www.w3.org/2000/svg";

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text) n.textContent = text;
    return n;
  }
  function sv(tag, attrs) {
    var n = document.createElementNS(SVG, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  // Adres e-mail w jednym miejscu (STUDIO.email).
  var mails = document.querySelectorAll("[data-email]");
  for (var i = 0; i < mails.length; i++) {
    var m = mails[i];
    if (STUDIO.email) {
      var a = el("a", { href: "mailto:" + STUDIO.email }, STUDIO.email);
      m.textContent = "";
      m.appendChild(a);
    }
  }

  // Lista aplikacji (strona glowna).
  var list = document.getElementById("app-list");
  if (list) {
    APPS.forEach(function (app) {
      var x = app[lang];
      var home = app.site ? app.site[lang] : app.slug + "/";
      var li = el("li", { "class": "app-card" });
      var about = el("div", { "class": "app-info" });
      var head = el("div", { "class": "head" });
      head.appendChild(el("img", { "class": "icon", src: assets + app.icon, alt: "", width: "84", height: "84" }));
      var names = el("div", {});
      var h3 = el("h3", {});
      h3.appendChild(el("a", { href: home }, x.name));
      names.appendChild(h3);
      names.appendChild(el("span", { "class": "subtitle" }, x.subtitle));
      head.appendChild(names);
      about.appendChild(head);
      about.appendChild(el("p", { "class": "desc" }, x.desc));

      var actions = el("div", { "class": "actions" });
      actions.appendChild(el("a", { href: home }, t.more));
      if (app.appStore) actions.appendChild(el("a", { href: app.appStore, rel: "noopener" }, t.store));
      if (app.googlePlay) actions.appendChild(el("a", { href: app.googlePlay, rel: "noopener" }, t.play));
      about.appendChild(actions);

      var links = el("div", { "class": "links" });
      links.appendChild(el("a", { href: home + t.helpAnchor }, t.help));
      links.appendChild(el("a", { href: home + (app.privacyPath || t.privacyPath) }, t.privacy));
      about.appendChild(links);
      li.appendChild(about);

      if (app.shot) {
        var shot = el("div", { "class": "shot" });
        shot.appendChild(el("img", { src: assets + app.shot[lang], alt: "", width: "560", height: "1150", loading: "lazy" }));
        li.appendChild(shot);
      }
      list.appendChild(li);
    });
  }

  // Mapa gwiazd: kazda aplikacja zajmuje kolejne miejsce w gwiazdozbiorze,
  // wolne miejsca to puste gwiazdy (kolejne aplikacje).
  var chart = document.getElementById("star-chart");
  if (chart) {
    var W = 600, H = 420;
    var slots = [[262, 196], [150, 118], [462, 96], [510, 292], [228, 330], [78, 250], [392, 372]];
    var edges = [[0, 1], [0, 2], [2, 3], [0, 4], [4, 6], [1, 5], [3, 6]];
    var svg = sv("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    var title = sv("title", {});
    title.textContent = APPS.map(function (a) { return a[lang].name; }).join(", ");
    svg.appendChild(title);
    var defs = sv("defs", {});
    var grad = sv("radialGradient", { id: "glow" });
    grad.appendChild(sv("stop", { offset: "0", "stop-color": "#f2c14e", "stop-opacity": "0.55" }));
    grad.appendChild(sv("stop", { offset: "1", "stop-color": "#f2c14e", "stop-opacity": "0" }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    // Tlo: powtarzalne "losowe" gwiazdy (ten sam uklad przy kazdym wejsciu).
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    for (var s = 0; s < 90; s++) {
      var o = (0.25 + rnd() * 0.6).toFixed(2);
      var c = sv("circle", {
        "class": "bg-star", cx: (rnd() * W).toFixed(1), cy: (rnd() * H).toFixed(1),
        r: (0.6 + rnd() * 1.1).toFixed(2), opacity: o,
        style: "animation-delay:" + Math.round(rnd() * 700) + "ms"
      });
      svg.appendChild(c);
    }

    edges.forEach(function (e) {
      var a = slots[e[0]], b = slots[e[1]];
      var both = e[0] < APPS.length && e[1] < APPS.length;
      svg.appendChild(sv("line", {
        "class": "link-line" + (both ? "" : " dashed"),
        x1: a[0], y1: a[1], x2: b[0], y2: b[1]
      }));
    });

    slots.forEach(function (p, idx) {
      if (idx < APPS.length) return;
      var f = sv("circle", { "class": "future", cx: p[0], cy: p[1], r: 5 });
      var ft = sv("title", {});
      ft.textContent = t.future;
      f.appendChild(ft);
      svg.appendChild(f);
    });

    APPS.forEach(function (app, idx) {
      if (idx >= slots.length) return;
      var p = slots[idx];
      var right = p[0] < 430;
      var g = sv("g", { "class": "app-star" });
      var a = sv("a", { href: app.site ? app.site[lang] : app.slug + "/" });
      a.appendChild(sv("circle", { "class": "halo", cx: p[0], cy: p[1], r: 44, fill: "url(#glow)" }));
      // Gwiazda czteroramienna.
      var x = p[0], y = p[1], R = 17, r = 3.4;
      a.appendChild(sv("path", {
        "class": "core",
        d: "M" + x + " " + (y - R) + " L" + (x + r) + " " + (y - r) + " L" + (x + R) + " " + y +
           " L" + (x + r) + " " + (y + r) + " L" + x + " " + (y + R) + " L" + (x - r) + " " + (y + r) +
           " L" + (x - R) + " " + y + " L" + (x - r) + " " + (y - r) + " Z"
      }));
      var tx = right ? x + 30 : x - 30, anchor = right ? "start" : "end";
      var name = sv("text", { x: tx, y: y - 1, "text-anchor": anchor });
      name.textContent = app[lang].name;
      var sub = sv("text", { "class": "sub", x: tx, y: y + 21, "text-anchor": anchor });
      sub.textContent = app[lang].subtitle;
      a.appendChild(name);
      a.appendChild(sub);
      g.appendChild(a);
      svg.appendChild(g);
    });

    chart.insertBefore(svg, chart.firstChild);
    chart.classList.add("animate");
  }
})();
