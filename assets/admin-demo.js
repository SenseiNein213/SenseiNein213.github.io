/* Panel Łąka, tryb ?demo=1: ZMYŚLONE dane w kształcie odpowiedzi serwera. Wczytuje się tylko w tym trybie i nigdy nie łączy z siecią.
   Osoby, wpisy i liczby są wymyślone. Zmiany żyją do odświeżenia strony. */

const NOW = Date.now(), H = 3600000, D = 24 * H;
const iso = (back) => new Date(NOW - back).toISOString();
const dayOf = (back) => { const d = new Date(NOW - back * D); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
/** Powtarzalna „losowość”: te same liczby przy każdym otwarciu. */
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const pic = (a, b, ears) => "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="' + a + '"/><g fill="' + b + '"><ellipse cx="72" cy="' + (ears ? 58 : 84) + '" rx="' + (ears ? 14 : 22) + '" ry="' + (ears ? 44 : 22) + '"/><ellipse cx="128" cy="' + (ears ? 58 : 84) + '" rx="' + (ears ? 14 : 22) + '" ry="' + (ears ? 44 : 22) + '"/><ellipse cx="100" cy="130" rx="62" ry="52"/></g><circle cx="80" cy="122" r="7"/><circle cx="120" cy="122" r="7"/><ellipse cx="100" cy="142" rx="6" ry="4" fill="#d9763a"/></svg>');

const P = {
  ola: { uid: "demo-ola-0001", nick: "Ola od królików", avatar: pic("#dcead9", "#fffdf7", true), ranks: ["tester"] }, max: { uid: "demo-max-0002", nick: "max_hamster", avatar: pic("#f8e5bd", "#cf8a4a"), ranks: [] },
  rex: { uid: "demo-rex-0003", nick: "BestCages24", avatar: "", ranks: [] }, yuki: { uid: "demo-yuki-0004", nick: "ゆきウサギ", avatar: pic("#cfe0f4", "#fffdf7", true), ranks: [] },
  tom: { uid: "demo-tom-0005", nick: "Tomek i szczury", avatar: pic("#e7dcf4", "#8f8a86"), ranks: ["helper", "veteran"] }, anna: { uid: "demo-anna-0006", nick: "dr Anna W.", avatar: pic("#f9ded3", "#b98a62"), ranks: [] },
};
const who = (p) => ({ uid: p.uid, nick: p.nick, avatar: p.avatar, ranks: p.ranks });

let queue = [
  { kind: "post", targetId: 101, target: who(P.rex), text: "Cheap cages and rabbits for sale, message me on WhatsApp! Free delivery this week only.", photos: [{ full: pic("#e7dcf4", "#cf8a4a"), thumb: pic("#e7dcf4", "#cf8a4a") }], reasons: { spam: 3, animal_harm: 1 }, details: ["Sprzedaje króliki bez żadnej informacji o opiece.", "Same spam in three groups."], count: 4, status: "visible", firstAt: iso(27 * H) },
  { kind: "comment", targetId: 102, target: who(P.max), text: "Ktoś, kto trzyma chomika w takiej klatce, nie powinien mieć zwierząt. Wstydź się.", photos: [], reasons: { harassment: 1 }, details: [], count: 1, status: "visible", firstAt: iso(3 * H) },
  { kind: "post", targetId: 103, target: who(P.yuki), text: "うちの子、今日はじめてブロッコリーを食べました！", photos: [{ full: pic("#cfe0f4", "#fffdf7", true), thumb: pic("#cfe0f4", "#fffdf7", true) }, { full: pic("#dcead9", "#fffdf7", true), thumb: pic("#dcead9", "#fffdf7", true) }], reasons: { auto_nsfw: 1 }, details: [], count: 1, status: "hidden", firstAt: iso(50 * 60000) },
  { kind: "user", targetId: "demo-rex-0003", target: who(P.rex), text: "", photos: [], reasons: { spam: 2 }, details: ["Konto tylko do reklam."], count: 2, status: "visible", firstAt: iso(20 * H) },
];
let appeals = [{ id: 1, user: who(P.tom), action: "hide", targetKind: "comment", actionReason: "Nękanie lub obrażanie innych — zasady pkt 5.", text: "To był żart między znajomymi, przepraszam, jeśli ktoś poczuł się źle. Proszę o przywrócenie komentarza.", createdAt: iso(5 * H) }];
let bans = [{ user: { uid: "demo-ban-0009", nick: "promo_pets", avatar: "", ranks: [] }, permanent: false, until: iso(-6 * D), at: iso(D), reason: "Reklama, spam lub link — zasady społeczności pkt 5." }];
let claims = [{ id: 1, author: who(P.anna), country: "PL", license: "12345 (przykład)", clinic: "Przychodnia Pod Lipą", note: "Specjalizacja: zwierzęta egzotyczne.", createdAt: iso(9 * H) }], vets = [{ uid: "demo-vet-0010", nick: "Vet Marta", avatar: pic("#dcead9", "#cf8a4a"), ranks: [] }];
let places = [{ kind: "place", id: 1, title: "Klinika Przykładowa", text: "ul. Zmyślona 1, Warszawa. Adres podobno nieaktualny.", reports: 2, reasons: ["nieaktualny adres"] }];
let reports = [{ id: 1, key: "food:rat.nuts", text: "Walnuts are fine in tiny amounts, aren't they? The app says avoid.", lang: "en", platform: "ios", version: "110", at: iso(7 * H), done: false }, { id: 2, key: "emergency_breathing_text", text: "Literówka w drugim zdaniu.", lang: "pl", platform: "android", version: "1.1.0 (8)", at: iso(30 * H), done: false }, { id: 3, key: "norm:budgie.weight_g", text: "Moja papużka waży 48 g i weterynarz mówi, że to dobrze.", lang: "pl", platform: "ios", version: "110", at: iso(60 * H), done: true }];
let log = [{ action: "keep", targetKind: "post", target: who(P.ola), at: iso(D), admin: "demo1234", reason: "", reverted: false }, { action: "ban", targetKind: "user", target: { nick: "promo_pets" }, at: iso(D), admin: "demo1234", reason: "Reklama, spam lub link — zasady społeczności pkt 5.", reverted: false }, { action: "ranks", targetKind: "user", target: who(P.tom), at: iso(3 * D), admin: "demo1234", reason: "+helper -tester", reverted: false }, { action: "hide", targetKind: "comment", target: who(P.max), at: iso(4 * D), admin: "demo1234", reason: "Nękanie lub obrażanie innych — zasady pkt 5.", reverted: true }];
const accounts = Object.values(P).map((p, i) => ({ uid: p.uid, nick: p.nick, avatar: p.avatar, ranks: p.ranks, admin: i === 0, vet: i === 5, plus: i === 4, ban: null, posts: [14, 3, 6, 9, 21, 1][i], comments: [32, 5, 0, 11, 64, 2][i], reported: [0, 1, 6, 1, 0, 0][i], since: iso((4 + i) * D), lastActive: i === 5 ? null : iso((i + 1) * 3 * H), household: i % 2 === 0 }))
  .concat(Array.from({ length: 30 }, (_, i) => ({ uid: "demo-konto-" + (100 + i), nick: i % 7 === 3 ? "" : "Demo " + (i + 1), avatar: "", ranks: [], admin: false, vet: false, plus: false, ban: null, posts: i % 5, comments: i % 9, reported: 0, since: iso(i * 9 * H), lastActive: null, household: true })));
let weekly = { id: "t-demo-1", kind: "week", pl: "Gdzie śpi Twój zwierzak?", en: "Where does your pet sleep?", startedAt: iso(3 * D), until: iso(-4 * D) };
// 1.3 (PN N3, P5b): bieżący i zaplanowany temat z pełnymi danymi, galeria zdjęć ze zgodami (wszystko zmyślone)
let topics = [
  { id: "t-demo-1", kind: "week", pl: weekly.pl, en: weekly.en, startedAt: iso(3 * D), until: weekly.until, sub: { pl: "Pokaż ulubione miejsce na drzemkę.", en: "Show us the favourite nap spot." }, image: "", imageAlt: {}, button: {}, target: "",
    photos: 14, thumbs: [pic("#dcead9", "#fffdf7", true), pic("#f8e5bd", "#cf8a4a"), pic("#e7dcf4", "#8f8a86")] },
  { id: "t-demo-2", kind: "event", pl: "Tydzień królika", en: "Rabbit week", startedAt: new Date(new Date(dayOf(-10) + "T00:00:00").getTime()).toISOString(), until: new Date(new Date(dayOf(-17) + "T00:00:00").getTime()).toISOString(),
    sub: { pl: "Co dziś chrupie Twój królik?", en: "What is your rabbit crunching today?" }, image: pic("#f9ded3", "#fffdf7", true), imageAlt: { pl: "Rysunek królika", en: "A rabbit drawing" }, button: { pl: "Sprawdź pokarmy", en: "Check foods" }, target: "food", photos: 0, thumbs: [] },
];
const shot = (id, a, b, ears, extra) => Object.assign({ postId: id, thumb: pic(a, b, ears), full: pic(a, b, ears), w: 1600, h: 1200, alt: "", topic: weekly.pl }, extra);
let gallery = {
  review: [
    shot("p-201", "#dcead9", "#fffdf7", true, { species: "rabbit", petName: "Kluska", nick: P.ola.nick, createdAt: iso(5 * H), web: true, fb: true, nickOk: true }),
    shot("p-202", "#f8e5bd", "#cf8a4a", false, { species: "hamster", petName: "Ziarenko", nick: P.max.nick, createdAt: iso(26 * H), web: true, fb: false, nickOk: false }),
    shot("p-203", "#e7dcf4", "#8f8a86", false, { species: "rat", petName: "Pan Wąsik", nick: P.tom.nick, createdAt: iso(2 * D), web: true, fb: true, nickOk: false }),
  ],
  fb: [
    shot("p-180", "#cfe0f4", "#fffdf7", true, { species: "guinea_pig", petName: "Mochi", nick: P.yuki.nick, createdAt: iso(4 * D), web: true, fb: true, nickOk: true }),
    shot("p-176", "#f9ded3", "#b98a62", false, { species: "budgie", petName: "Kiwi", nick: "Demo 3", createdAt: iso(6 * D), web: false, fb: true, nickOk: false }),
  ],
  withdrawn: [
    { uid: "demo-konto-106", nick: "Demo 7", purpose: "fb", ref: "", at: iso(2 * D), deadline: iso(-5 * D), overdue: false },
    { uid: "demo-konto-111", nick: "Demo 12", purpose: "post_off", ref: "p-120", at: iso(9 * D), deadline: iso(2 * D), overdue: true },
  ],
};
let invites = 5;
let config = { version: 12, updatedAt: iso(2 * D), communityPaused: false, messagePl: "", messageEn: "", minAndroid: 0, minIos: 0, freePets: 3, videoTabThreshold: 20, videoPosts: 7, flags: { video_tab: true }, messages: {}, promo: {}, whatsNew: {}, messageRegions: [], messagePlatform: "", promoTarget: "", promoUntil: "", reviewStreak: 7, freeFeatures: [], legal: { AU: { corn_snake: "banned" } },
  // 1.3: karty kampanii, „Jest nowa wersja”, nagroda za polecenie (przykład)
  cards: [{ id: "pokarmy-zima", enabled: true, title: { pl: "Przewodnik po pokarmach", en: "Pet Food Guide" }, text: { pl: "Czy Twój zwierzak może to zjeść? Ponad 80 pokarmów z rysunkiem, porcją i źródłem.", en: "Can your pet eat it? 80+ foods with a drawing, a portion and a source." },
    button: { pl: "Sprawdź pokarm", en: "Check a food" }, target: "food", meadow: false, from: dayOf(0), until: dayOf(-14), regions: [], excludeRegions: [], platform: "", minAndroid: 0, minIos: 0, species: [], lossSafe: false, priority: 50, image: "", imageAlt: {} }],
  targets: ["today", "pets", "community", "more", "referral", "plus", "checklist", "food", "weigh", "water", "add_pet", "firstdays", "guide"],
  latestAndroid: "", latestAndroidCode: 0, latestAndroidSince: "", latestIos: "1.3", latestIosMinOs: "17.0", latestIosSince: dayOf(3), latestIosAuto: true, updateEvery: 7, updateNotes: {},
  referralDays: 30, referralFriendDays: 3 };
let notices = [{ id: "a2", status: "live", title: { pl: "Przewodnik po pokarmach już jest", en: "The Pet Food Guide is here" }, text: { pl: "Sprawdź, co może jeść Twój zwierzak: rysunek, porcja i źródło.", en: "Check what your pet can eat: a drawing, a portion and a source." },
  button: { pl: "Sprawdź", en: "Check" }, imageAlt: {}, target: "food", image: "", imageW: 0, imageH: 0, from: dayOf(2), until: dayOf(-5), regions: [], excludeRegions: [], platform: "", minAndroid: 0, minIos: 0, maxAndroid: 0, maxIos: 0, species: [], lossSafe: false, priority: 50 },
  { id: "a1", status: "draft", title: { pl: "Święta z Łapkami", en: "Holidays with Tiny Paws" }, text: { pl: "Szkic.", en: "Draft." }, button: {}, imageAlt: {}, target: "", image: "", imageW: 0, imageH: 0, from: dayOf(-1), until: dayOf(-8), regions: ["PL"], excludeRegions: [], platform: "", minAndroid: 0, minIos: 0, maxAndroid: 0, maxIos: 0, species: [], lossSafe: false, priority: 50 }];
const texts = { pl: { emergency_breathing_text: "Oddycha z otwartym pyszczkiem albo bokami? Jedź do weterynarza od razu." } };
const data = { norms: { "budgie.weight_g": [25, 48] }, foods: { "rabbit.peas": "avoid" }, hidden: ["fact_canary_2"] };
let hist = [{ id: 2, kind: "config", key: "", lang: "", before: JSON.stringify({ freePets: 2, reviewStreak: 5 }), after: JSON.stringify({ freePets: 3, reviewStreak: 7 }), at: iso(2 * D), admin: "demo1234" }, { id: 1, kind: "text", key: "emergency_breathing_text", lang: "pl", before: "", after: texts.pl.emergency_breathing_text, at: iso(5 * D), admin: "demo1234" }];

// ---------- analityka ----------

const NOTE = {
  starts: "Ile razy ktoś otworzył aplikację. Jedno otwarcie liczymy najwyżej raz na 5–15 minut.", devices: "Różne telefony i tablety. Zmiana sieci potrafi policzyć ten sam telefon drugi raz.", newDevices: "Urządzenia, których wcześniej nie widzieliśmy.",
  accounts: "Osoby, które założyły profil w społeczności.", posts: "Posty dodane w społeczności, bez usuniętych.", comments: "Komentarze dodane w społeczności, bez usuniętych.", siteViews: "Otwarcia stron tinypawsapp.com, bez robotów.", storeClicks: "Kliknięcia w App Store i Google Play na stronie.",
};
const metric = (key, label, value, previous, o) => Object.assign({ key, label, value, previous: previous == null ? null : previous, changePct: previous ? Math.round(1000 * (value - previous) / previous) / 10 : null, unit: "count", reliability: "exact", note: NOTE[key] || "Liczone z bazy serwera dla wybranego okresu.", dataSince: null, team: null, platformFiltered: false }, o || {});
const breakdown = (key, label, unit, rows, o) => { const total = rows.reduce((a, r) => a + r[2], 0); return Object.assign({ key, label, unit, note: "Podział dla wybranego okresu. Grupy mniejsze niż 3 łączymy w „Inne”.", reliability: "approx", platformFiltered: true, total, items: rows.map((r) => ({ name: r[0], label: r[1], value: r[2], share: total ? Math.round(1000 * r[2] / total) / 10 : 0 })) }, o || {}); };
const rowsBy = (k, list) => list.map((r) => [r[0], r[1], Math.round(r[2] * k)]);
const steps = (list) => list.map((s, i) => ({ key: "k" + i, label: s[0], value: s[1], rate: i ? Math.round(1000 * s[1] / list[i - 1][1]) / 10 : null, note: s[2] || "" }));

function live() {
  const hours = Array.from({ length: 24 }, (_, i) => {
    const t = new Date(NOW - (23 - i) * H), h = t.getHours(), k = h < 6 ? 0.1 : h < 9 ? 0.5 : h < 17 ? 0.8 : h < 23 ? 1.7 : 0.6, r = (n, m) => Math.round(rnd(i * 5 + n) * m * k);
    const x = { posts: r(1, 3), comments: r(2, 6), reactions: r(3, 10), profiles: r(4, 2), crashes: i === 15 ? 1 : 0, contentReports: i === 17 ? 1 : 0 };
    t.setMinutes(0, 0, 0);
    return Object.assign({ at: t.toISOString(), label: String(h).padStart(2, "0") + ":00" }, x, { total: Object.values(x).reduce((a, b) => a + b, 0) });
  });
  return { note: "Zdarzenia zapisane na serwerze: posty, komentarze, reakcje, profile, awarie i zgłoszenia.", generatedAt: new Date().toISOString(), hours,
    last30: [metric("events", "Zdarzenia w społeczności", 5), metric("people", "Aktywne osoby", 3, null, { reliability: "under" }), metric("crashes", "Awarie", 0)],
    today: [metric("startsToday", "Starty dziś", 96, 83, { note: NOTE.starts }), metric("devicesToday", "Urządzenia dziś", 41, 38, { reliability: "over", note: NOTE.devices }), metric("newToday", "Nowe dziś", 12, 17, { note: NOTE.newDevices }), metric("postsToday", "Posty dziś", 4, 4, { note: NOTE.posts })] };
}

function analytics(days, platform) {
  const n = days || 60, k = platform === "ios" ? 0.7 : platform === "android" ? 0.3 : 1, list = Array.from({ length: n }, (_, i) => dayOf(n - 1 - i));
  const series = [["starts", "Starty", 62, 45], ["devices", "Urządzenia", 28, 45], ["newDevices", "Nowe urządzenia", 9, 45], ["accounts", "Nowe profile", 3, 60], ["posts", "Posty", 4, 60], ["comments", "Komentarze", 7, 60], ["siteViews", "Wejścia na stronę", 34, 20], ["storeClicks", "Kliknięcia w sklepy", 4, 20]].map(([key, label, base, since], s) => {
    const own = s < 3;
    return { key, label, unit: "count", note: NOTE[key], reliability: key === "devices" ? "over" : "exact", dataSince: dayOf(since), platformFiltered: own, values: list.map((_, i) => { const back = n - 1 - i; if (back > since) return null; const t = 1 - back / (since + 6), w = new Date(NOW - back * D).getDay(); return Math.round(base * (own ? k : 1) * (0.45 + t) * (w === 0 || w === 6 ? 1.3 : 1) * (0.75 + rnd(i + s * 50) * 0.5) * (back ? 1 : 0.6)); }) };
  });
  const sum = (key) => series.find((s) => s.key === key).values.reduce((a, v) => a + (v || 0), 0), prev = days === 7 || days === 28;
  const overview = series.map((s, i) => metric(s.key, s.label, sum(s.key), prev && i < 6 ? Math.round(sum(s.key) * [0.78, 0.82, 1.12, 0.7, 0.9, 0.64][i]) : null, { reliability: s.reliability, dataSince: s.dataSince, platformFiltered: s.platformFiltered, team: i === 4 ? 6 : null })).concat([metric("reactions", "Reakcje", 412, prev ? 260 : null), metric("crashes", "Awarie", 6, prev ? 11 : null, { reliability: "under" }), metric("campaignClicks", "Kliknięcia w kampanie", 128, prev ? 90 : null)]);
  const cells = Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, h) => Math.round(rnd(d * 24 + h + 9) * (h < 6 ? 0.8 : h < 9 ? 2.5 : h < 17 ? 4 : h < 22 ? 9 : 3) * (d > 4 ? 1.3 : 1))));
  let best = { weekday: 0, hour: 0, count: 0 };
  cells.forEach((r, weekday) => r.forEach((count, hour) => { if (count > best.count) best = { weekday, hour, count }; }));
  const weeks = [140, 52, 61, 74, 69, 38], dev = Math.round(212 * k);
  return {
    app: "tinypaws", days, platform, from: list[0], to: list[n - 1], previousFrom: prev ? dayOf(2 * n - 1) : null, previousTo: prev ? dayOf(n) : null, timezone: "Europe/Warsaw", generatedAt: new Date().toISOString(),
    overview: { note: "Najważniejsze liczby okresu.", metrics: overview },
    series: { note: "Wartości dzień po dniu.", days: list, items: series },
    heatmap: { note: "Posty, komentarze i reakcje według godziny w Polsce. Bez startów aplikacji, bo dla nich znamy tylko dzień.", reliability: "partial", timezone: "Europe/Warsaw", weekdays: ["poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota", "niedziela"], cells, total: cells.flat().reduce((a, b) => a + b, 0), best, startsByWeekday: [61, 58, 66, 63, 71, 92, 97].map((a, weekday) => ({ weekday, average: Math.round(a * k), days: 4 })) },
    audience: {
      note: "Kto używa aplikacji.", metrics: [metric("returning", "Powracające urządzenia", Math.round(88 * k), prev ? Math.round(60 * k) : null, { reliability: "under", platformFiltered: true, note: "Urządzenia widziane w co najmniej dwóch różnych dniach." }), metric("perDevice", "Starty na urządzenie", 4.1, prev ? 3.8 : null, { unit: "ratio", reliability: "approx", platformFiltered: true })],
      platforms: breakdown("platforms", "Platforma", "urządzenia", platform === "all" ? [["ios", "iPhone / iPad", 148], ["android", "Android", 64]] : [[platform, platform === "ios" ? "iPhone / iPad" : "Android", dev]]),
      versions: breakdown("versions", "Wersja", "urządzenia", rowsBy(k, [["ios 110", "iOS, build 110", 121], ["android 1.1.0 (8)", "Android 1.1.0 (8)", 49], ["ios 104", "iOS, build 104", 27], ["inne", "Inne (grupy poniżej 3)", 15]])),
      languages: breakdown("languages", "Język", "urządzenia", rowsBy(k, [["en", "angielski", 109], ["pl", "polski", 52], ["de", "niemiecki", 14], ["ja", "japoński", 11], ["fr", "francuski", 9], ["es", "hiszpański", 7], ["nl", "niderlandzki", 4], ["it", "włoski", 3], ["inne", "Inne (grupy poniżej 3)", 3]])),
      countries: breakdown("countries", "Kraj z ustawień telefonu", "urządzenia", rowsBy(k, [["US", "Stany Zjednoczone", 78], ["PL", "Polska", 51], ["GB", "Wielka Brytania", 19], ["DE", "Niemcy", 13], ["JP", "Japonia", 11], ["CA", "Kanada", 9], ["AU", "Australia", 8], ["FR", "Francja", 6], ["inne", "Inne (grupy poniżej 3)", 8]])),
      systems: breakdown("systems", "System", "urządzenia", rowsBy(k, [["Android 16", "Android 16", 22], ["Android 15", "Android 15", 18], ["Android 14", "Android 14", 13], ["inne", "Inne (grupy poniżej 3)", 11]])),
      adoption: { note: "Ile urządzeń danego dnia działało na której wersji.", reliability: "approx", bucket: "day", versions: ["iOS, build 110", "Android 1.1.0 (8)", "iOS, build 104", "Inne"], points: Array.from({ length: 10 }, (_, i) => ({ date: dayOf(9 - i), values: [2 + i * 3, 4 + i, 24 - i * 2, 3].map((v) => Math.round(v * k)) })) },
    },
    retention: {
      note: "Urządzenia, które wróciły w kolejnych tygodniach. Zmiana sieci wygląda jak nowe urządzenie, więc prawdziwe powroty są trochę wyższe.", reliability: "under",
      cohorts: weeks.map((size, c) => { const s = Math.round(size * k), rates = weeks.map((_, w) => (w > weeks.length - 1 - c ? null : w ? Math.round(10 * (46 - w * 7 + c * 2 + rnd(c * 9 + w) * 8)) / 10 : 100)); return { week: dayOf((weeks.length - 1 - c) * 7 + 1), size: s, small: false, initial: c === 0, returned: rates.map((r) => (r == null ? null : Math.round(s * r / 100))), rates }; }),
      stickiness: [metric("dau", "Średnio dziennie", Math.round(44 * k), null, { platformFiltered: true }), metric("wau", "Aktywne w 7 dni", Math.round(131 * k), null, { platformFiltered: true }), metric("mau", "Aktywne w 30 dni", dev, null, { platformFiltered: true }), metric("dauMau", "Dzień do miesiąca", 20.8, null, { unit: "percent", note: "Jaka część osób z miesiąca otwiera aplikację danego dnia. Dla aplikacji codziennej opieki 20% to dobry wynik.", platformFiltered: true })],
      consented: [metric("installs", "Instalacje ze zgodą", Math.round(34 * k), null, { reliability: "partial" }), metric("d1", "Wróciło po 1 dniu", 47.1, null, { unit: "percent", reliability: "partial" }), metric("d7", "Wróciło po 7 dniach", 26.5, null, { unit: "percent", reliability: "partial" }), metric("d30", "Wróciło po 30 dniach", null, null, { unit: "percent", reliability: "partial", note: "Pierwsze osoby nie mają jeszcze 30 dni." })],
      features: breakdown("features", "Używane funkcje", "instalacje ze zgodą", rowsBy(k, [["check", "Codzienny przegląd", 27], ["weight", "Waga", 21], ["photos", "Zdjęcia", 16], ["food", "Co może jeść", 14], ["community", "Społeczność", 12]]), { reliability: "partial" }),
    },
    community: {
      note: "Społeczność nie zna systemu telefonu.", funnel: { key: "community", label: "Od konta do kolejnego posta", note: "Każdy krok to osoby, które doszły co najmniej tutaj.", reliability: "approx", steps: steps([["Konto", 152], ["Profil", 88, "Procent z kont"], ["Pierwszy post", 41, "Procent z profili"], ["Drugi post", 23, "Procent z osób z pierwszym postem"]]) },
      metrics: [metric("active", "Aktywne osoby", 57, prev ? 38 : null), metric("postsPerPerson", "Posty na osobę", 1.9, prev ? 2 : null, { unit: "ratio" }), metric("reactions", "Reakcje", 412, prev ? 260 : null)],
      questions: [metric("asked", "Pytania", 26, prev ? 19 : null), metric("answered", "Z odpowiedzią", 24, prev ? 15 : null), metric("medianHours", "Zwykły czas odpowiedzi", 2.4, prev ? 3.9 : null, { unit: "hours", note: "Mediana: połowa pytań dostaje odpowiedź szybciej." })],
      species: breakdown("species", "Gatunki", "posty", [["rabbit", "Królik", 44], ["rat", "Szczur", 21], ["hamster", "Chomik", 18], ["guinea_pig", "Świnka morska", 15], ["budgie", "Papużka falista", 9], ["inne", "Inne (grupy poniżej 3)", 5]], { reliability: "exact" }),
      topics: breakdown("topics", "Tematy", "posty", [["photo", "Zdjęcie", 71], ["question", "Pytanie", 26], ["tip", "Porada", 15]], { reliability: "exact" }), languages: breakdown("languages", "Język postów", "posty", [["en", "angielski", 63], ["pl", "polski", 34], ["de", "niemiecki", 9], ["ja", "japoński", 6]], { reliability: "approx" }),
    },
    moderation: { note: "Zgłoszenia i decyzje.", metrics: [metric("reports", "Zgłoszenia", 11, prev ? 14 : null), metric("open", "Otwarte teraz", 4), metric("medianHours", "Zwykły czas decyzji", 3.2, prev ? 6.1 : null, { unit: "hours" }), metric("appeals", "Odwołania", 1)], reasons: breakdown("reasons", "Powody", "zgłoszenia", [["spam", "Spam", 6], ["harassment", "Nękanie", 3], ["inne", "Inne (grupy poniżej 3)", 2]], { reliability: "exact" }), decisions: breakdown("decisions", "Decyzje", "decyzje", [["keep", "Zostawione", 5], ["hide", "Ukryte", 3], ["remove", "Usunięte", 3]], { reliability: "exact" }) },
    contentReports: { note: "Błędy zgłoszone przyciskiem w aplikacji.", metrics: [metric("total", "Zgłoszenia błędów", 9, prev ? 6 : null, { platformFiltered: true }), metric("open", "Otwarte", 2)], types: breakdown("types", "Rodzaj", "zgłoszenia", [["food", "Pokarm", 5], ["norm", "Norma", 4]]), languages: breakdown("languages", "Język", "zgłoszenia", [["en", "angielski", 5], ["pl", "polski", 4]]), versions: breakdown("versions", "Wersja", "zgłoszenia", [["ios 110", "iOS, build 110", 6], ["android 1.1.0", "Android 1.1.0", 3]]), items: [{ key: "food:rat.nuts", count: 3, open: 1 }, { key: "norm:budgie.weight_g", count: 2, open: 0 }, { key: "food:rabbit.banana", count: 2, open: 1 }] },
    stability: { note: "Awarie wysłane przez aplikację.", metrics: [metric("crashes", "Awarie", 6, prev ? 11 : null, { platformFiltered: true }), metric("per100", "Awarie na 100 startów", 0.4, prev ? 1.1 : null, { unit: "ratio", platformFiltered: true }), metric("affected", "Przyczyny", 2)],
      groups: [{ id: "a1", title: "java.lang.IllegalStateException: demo", place: "com.mysticapp.tinypaws.ui.care.DailyCheckScreenKt.Field", platform: "android", count: 4, firstAt: iso(2 * D), lastAt: iso(8 * H), versions: ["Android 1.1.0"], isNew: true }, { id: "b2", title: "Fatal error: Index out of range (demo)", place: "PhotoGrid.swift:84", platform: "ios", count: 2, firstAt: iso(9 * D), lastAt: iso(4 * D), versions: ["iOS, build 104"], isNew: false }],
      versions: [{ label: "Android 1.1.0", platform: "android", crashes: 4, starts: 410, per100Starts: 1 }, { label: "iOS, build 104", platform: "ios", crashes: 2, starts: 290, per100Starts: 0.7 }, { label: "iOS, build 110", platform: "ios", crashes: 0, starts: 780, per100Starts: 0 }] },
    website: { note: "tinypawsapp.com", metrics: [metric("views", "Wejścia", sum("siteViews")), metric("visitors", "Odwiedzający", Math.round(sum("siteViews") * 0.6), null, { reliability: "over" }), metric("clicks", "Kliknięcia w sklepy", sum("storeClicks")), metric("clickRate", "Klika w sklep", 11.8, null, { unit: "percent" })],
      funnel: { key: "website", label: "Ze strony do sklepu", note: "Odwiedzających liczymy osobno każdego dnia.", reliability: "approx", steps: steps([["Wejścia", 712], ["Odwiedzający", 431, "Osoby, nie otwarcia"], ["Kliknęli w sklep", 51, "Procent z odwiedzających"]]) },
      pages: [["/", 340, 31, 9], ["/pl/", 160, 6, 11], ["/guides/rabbit-food/", 92, 4, 1], ["/guides/", 60, 1, 0]].map((r) => ({ name: r[0], label: r[0], views: r[1], appStore: r[2], play: r[3], clicks: r[2] + r[3], clickRate: Math.round(1000 * (r[2] + r[3]) / r[1]) / 10 })),
      languages: [["en", "angielski", 470, 36, 10], ["pl", "polski", 170, 6, 11], ["de", "niemiecki", 48, 1, 0]].map((r) => ({ name: r[0], label: r[1], views: r[2], appStore: r[3], play: r[4], clicks: r[3] + r[4], clickRate: Math.round(1000 * (r[3] + r[4]) / r[2]) / 10 })),
      referrers: breakdown("referrers", "Skąd przychodzą", "wejścia", [["facebook.com", "facebook.com", 210], ["google.com", "google.com", 84], ["pinterest.com", "pinterest.com", 31], ["inne", "Inne (grupy poniżej 3)", 9]], { platformFiltered: false }) },
    growth: { note: "Kliknięcia w linki kampanii, bez danych osób.", metrics: [metric("campaignClicks", "Kliknięcia w kampanie", 128, prev ? 90 : null), metric("campaigns", "Aktywne kampanie", 3)], campaigns: [{ name: "fb-przyklad", clicks: 74, previous: prev ? 52 : null, today: 6, lastDay: dayOf(0) }, { name: "pinterest-krolik", clicks: 38, previous: prev ? 38 : null, today: 1, lastDay: dayOf(0) }, { name: "plakat-sklep", clicks: 16, previous: null, today: 0, lastDay: dayOf(3) }],
      referral: { key: "referral", label: "Polecenia", note: "Program „Poleć znajomym”.", reliability: "approx", steps: steps([["Osoby z kodem", 42], ["Wpisane kody", 9, "Procent z osób z kodem"], ["Nagrody", 7, "Procent z wpisanych kodów"]]) } },
    features: { note: "Funkcje, które korzystają z serwera.", metrics: [metric("sharedHouseholds", "Domy ze wspólną opieką", 11), metric("sitterLinks", "Linki dla opiekuna", 6), metric("vets", "Przychodnie w bazie", 48), metric("translations", "Przetłumaczone posty", 133)] },
    live: live(),
    insights: [{ id: "crash", tone: "warn", title: "Nowa awaria na Androidzie", text: "4 razy w 2 dni, na ekranie codziennego przeglądu. Dotyczy tylko wersji 1.1.0.", section: "stability", numbers: {} }, { id: "comments", tone: "good", title: "Komentarzy jest o ponad połowę więcej", text: "Rosną szybciej niż posty, więc ludzie częściej rozmawiają pod tym samym wpisem.", section: "community", numbers: {} }, { id: "best_hour", tone: "info", title: "Najżywsza pora: " + best.hour + ":00–" + (best.hour + 1) + ":00", text: "Wtedy w społeczności dzieje się najwięcej. Dobry moment na nowy temat tygodnia.", section: "heatmap", numbers: {} }, { id: "guide", tone: "info", title: "Poradniki mało prowadzą do sklepu", text: "Na stronie poradników klika 5 osób na 100, na głównej 12.", section: "website", numbers: {} }],
    unavailable: [{ key: "pushes", label: "Wysłane powiadomienia", why: "Serwer nie zapisuje, ile powiadomień wysłał." }, { key: "installs", label: "Instalacje ze sklepów", why: "Te liczby mają tylko App Store Connect i Konsola Google Play." }],
  };
}

// ---------- odpowiedzi ----------

const stats = () => ({ users: 88, posts: 112, postsToday: 4, commentsToday: 11, activeBans: bans.length, mediaMb: 84.6, mediaFiles: 231, openReports: queue.length, openAppeals: appeals.length, weekly });
const ban = (uid, b) => accounts.forEach((a) => { if (a.uid === uid) a.ban = b; });
const days14 = () => Array.from({ length: 14 }, (_, i) => { const ios = 14 + Math.round(rnd(i) * 16) - i, android = 5 + Math.round(rnd(i + 40) * 7); return { day: dayOf(i), starts: (ios + android) * 2 + 5, devices: ios + android, newDevices: 4 + Math.round(rnd(i + 80) * 9), ios, android }; });

const ROUTES = {
  stats, queue: () => ({ groups: queue }), appeals: () => ({ appeals }), bans: () => ({ bans }), actions: () => ({ actions: log }), vets: () => ({ items: places }), vetclaims: () => ({ claims, vets }), reports: () => ({ open: reports.filter((r) => !r.done).length, items: reports }),
  decide(b) { const g = queue.find((x) => x.kind === b.kind && x.targetId === b.targetId); queue = queue.filter((x) => x !== g); log.unshift({ action: b.action, targetKind: b.kind, target: g && g.target, at: iso(0), admin: "demo1234", reason: b.reason, reverted: false }); if (b.banDays && g) bans.push({ user: g.target, permanent: b.banDays < 0, until: iso(-b.banDays * D), at: iso(0), reason: b.reason }); },
  appeal(b) { appeals = appeals.filter((a) => a.id !== b.id); }, unban(b) { bans = bans.filter((x) => x.user.uid !== b.uid); ban(b.uid, null); },
  ban(b) { const a = accounts.find((x) => x.uid === b.uid), v = { permanent: b.days < 0, until: iso(-b.days * D), at: iso(0), reason: b.reason }; ban(b.uid, v); bans.push(Object.assign({ user: { uid: a.uid, nick: a.nick, avatar: a.avatar, ranks: a.ranks } }, v)); },
  ranks(b) { accounts.forEach((a) => { if (a.uid === b.uid) a.ranks = b.ranks; }); },
  accounts(b) { const q = (b.query || "").toLowerCase(), l = accounts.filter((a) => (!q || a.nick.toLowerCase().includes(q) || a.uid.includes(q)) && (b.filter === "all" || (b.filter === "ranked" ? a.ranks.length : b.filter === "banned" ? a.ban : !a.nick))); return { accounts: l.slice(b.offset, b.offset + 20), total: l.length, more: l.length > b.offset + 20, ranks: ["founder", "moderator", "helper", "tester", "veteran"] }; },
  "vets/decide": (b) => { places = places.filter((p) => p.id !== b.id); }, "vetclaims/decide": (b) => { const c = claims.find((x) => x.id === b.id); claims = claims.filter((x) => x !== c); if (b.approve && c) vets.push(c.author); }, "vetclaims/revoke": (b) => { vets = vets.filter((v) => v.uid !== b.uid); },
  "reports/done": (b) => { reports = reports.map((r) => (r.id === b.id ? Object.assign({}, r, { done: b.done }) : r)); return ROUTES.reports(); },
  translate: (b) => ({ items: b.texts.map((t) => (/Cheap cages/.test(t) ? { from: "en", text: "Tanie klatki i króliki na sprzedaż, pisz na WhatsAppie! Darmowa dostawa tylko w tym tygodniu." } : /ブロッコリー/.test(t) ? { from: "ja", text: "Mój maluch zjadł dziś pierwszy raz brokuł!" } : /Walnuts/.test(t) ? { from: "en", text: "Orzechy włoskie w małych ilościach są w porządku, prawda? Aplikacja pisze, żeby unikać." } : null)) }),
  config: () => config, "config/save": (b) => { const was = config; config = Object.assign({}, b, { version: config.version + 1, updatedAt: iso(0) }); hist.unshift({ id: Date.now(), kind: "config", key: "", lang: "", before: JSON.stringify(was), after: JSON.stringify(config), at: iso(0), admin: "demo1234" }); },
  content: (b) => Object.assign({ version: 4, texts: texts[b.lang] || {} }, data), "content/save": (b) => { const t = (texts[b.lang] = Object.assign({}, texts[b.lang])); if (b.text) t[b.key] = b.text; else delete t[b.key]; },
  "content/data": (b) => { const [kind, ...r] = b.key.split(":"), key = r.join(":"); if (kind === "hide") data.hidden = data.hidden.filter((x) => x !== key).concat(b.value ? [key] : []); else { const m = kind === "norm" ? data.norms : data.foods; if (b.value) m[key] = kind === "norm" ? b.value.split("-") : b.value; else delete m[key]; } },
  history: () => ({ items: hist }), "history/revert": (b) => { hist = hist.filter((h) => h.id !== b.id); return { items: hist }; },
  topic: (b) => {
    if (!b.days && b.id) { topics = topics.filter((t) => t.id !== b.id || new Date(t.startedAt).getTime() <= NOW); return; } // usunięcie zaplanowanego
    if (!b.days) { topics = topics.filter((t) => t.id !== (weekly && weekly.id) && new Date(t.startedAt).getTime() > NOW); weekly = null; return; }
    const start = b.from ? new Date(b.from + "T00:00:00").getTime() : Date.now(), old = topics.find((t) => t.id === b.id);
    const t = Object.assign({ photos: 0, thumbs: [] }, old, { id: b.id || "t-demo-" + Date.now(), kind: b.kind || "week", pl: b.pl, en: b.en, sub: b.sub || {}, image: b.image || "", imageAlt: b.imageAlt || {}, button: b.button || {}, target: b.target || "" });
    if (!old || b.from) { t.startedAt = new Date(start).toISOString(); t.until = new Date(start + b.days * D).toISOString(); }
    else t.until = new Date(new Date(old.startedAt).getTime() + b.days * D).toISOString();
    if (b.from && topics.some((x) => x.id !== t.id && new Date(x.startedAt).getTime() > NOW)) { const e = new Error("topic_overlap"); e.status = 400; throw e; }
    topics = topics.filter((x) => x.id !== t.id && (b.from || new Date(x.startedAt).getTime() > NOW)).concat([t]);
    if (!b.from) weekly = { id: t.id, kind: t.kind, pl: t.pl, en: t.en, startedAt: t.startedAt, until: t.until };
  },
  // kształt jak TopicListDto na serwerze: {topics} ze stanem
  topics: () => ({ topics: topics.map((t) => Object.assign({}, t, { state: new Date(t.startedAt).getTime() > NOW ? "scheduled" : weekly && t.id === weekly.id ? "active" : "ended" })) }),
  // kształt jak AdminGalleryDto na serwerze: wycofania w `withdrawn`, bez liczby zaproszeń (ta z feature/invite {dry})
  gallery: (b) => (b.tab === "withdrawn" ? { tab: b.tab, withdrawn: gallery.withdrawn, waiting: gallery.review.length } : { tab: b.tab, items: gallery[b.tab] || [], waiting: gallery.review.length }),
  "gallery/decide": (b) => { const it = gallery.review.find((x) => x.postId === b.postId); gallery.review = gallery.review.filter((x) => x !== it); if (b.ok && it && it.fb) gallery.fb.unshift(it); },
  "feature/invite": (b) => { if (b && b.dry) return { count: invites }; const sent = invites; invites = 0; return { count: sent }; },
  campaigns: () => ({ campaigns: [{ campaign: "fb-przyklad", today: 6, last7: 41, total: 74, lastDay: dayOf(0), ios7: 9, android7: 4 }, { campaign: "pinterest-krolik", today: 1, last7: 12, total: 38, lastDay: dayOf(0), ios7: 3, android7: 1 }],
    channels: [{ channel: "sitterweb", ios7: 2, android7: 1, total: 5 }, { channel: "ref", ios7: 4, android7: 0, total: 7 }] }),
  announcements: () => ({ maxLive: 5, items: notices.map((n, i) => ({ item: n, createdAt: iso((i + 2) * D), updatedAt: iso(i * H), seen: i ? 0 : 312, tap: i ? 0 : 41, closed: i ? 0 : 250, seen7: i ? 0 : 280, seenAndroid: i ? 0 : 90, seenIos: i ? 0 : 222, estimate: i ? null : 2100, reach: i ? 0 : 2400, ended: false })) }),
  "announcements/save": (b) => { const n = Object.assign({}, b, { id: b.id || "a" + (notices.length + 1) }); notices = [n].concat(notices.filter((x) => x.id !== n.id)); return n; },
  "announcements/status": (b) => { notices = notices.map((x) => (x.id === b.id ? Object.assign({}, x, { status: b.status }) : x)); return notices.find((x) => x.id === b.id); },
  "announcements/image": () => ({ id: "demo", path: pic("#dcead9", "#fffdf7", true), w: 1200, h: 675 }),
  usage: () => ({ dau: 9, wau: 21, mau: 34, platforms: { ios: 22, android: 12 }, retention: { cohort: 34, d1: 16, d7: 9, d30: 0 }, features: { check: 27, weight: 21, photos: 16, food: 14 } }),
  crashes: () => ({ groups: [{ hash: "a1", count: 4, lastAt: iso(8 * H), platform: "android", version: "1.1.0", title: "java.lang.IllegalStateException: demo", sample: "java.lang.IllegalStateException: demo\n  at com.mysticapp.tinypaws.ui.care.DailyCheckScreenKt.Field(DailyCheckScreen.kt:120)\n  at androidx.compose.runtime.internal.ComposableLambdaImpl.invoke(ComposableLambda.jvm.kt:118)" }] }),
  starts: () => ({ days: days14(), devices: Array.from({ length: 12 }, (_, i) => ({ id: "demo" + (1000 + i * 37), platform: i % 3 ? "ios" : "android", version: i % 3 ? "110" : "1.1.0 (8)", model: i % 3 ? "" : "Pixel 8", os: i % 3 ? "" : "Android 16", lang: ["en-US", "pl-PL", "de-DE"][i % 3], firstDay: dayOf(9 - (i % 8)), lastDay: dayOf(i % 2), days: 1 + i % 6, starts: 2 + i * 3 })), devices7: 131, devices30: 212, consents: { usage: { ios: 22, android: 12 }, push: { ios: 31, android: 14 }, profiles: 88 } }),
  notify: () => ({ total: 3, iosEu: 2, android: 1, people: [{ email: "ola@example.com", kind: "ios_eu", lang: "de", at: new Date().toISOString() }, { email: "jan@example.com", kind: "android", lang: "pl", at: new Date().toISOString() }, { email: "marie@example.com", kind: "ios_eu", lang: "fr", at: new Date().toISOString() }] }),
  site: () => { const d = Array.from({ length: 20 }, (_, i) => ({ day: dayOf(i), views: 20 + Math.round(rnd(i) * 30), visitors: 12 + Math.round(rnd(i) * 18), appStore: Math.round(rnd(i + 3) * 5), appStoreVisitors: Math.round(rnd(i + 3) * 4), play: Math.round(rnd(i + 9) * 3), playVisitors: Math.round(rnd(i + 9) * 2) })); return { days: d, views30: 712, visitors30: 431, appStore30: 42, play30: 21, pages: [{ name: "/", count: 340 }, { name: "/pl/", count: 160 }, { name: "/guides/rabbit-food/", count: 92 }], referrers: [{ name: "facebook.com", count: 210 }, { name: "google.com", count: 84 }], languages: [{ name: "en", count: 470 }, { name: "pl", count: 170 }] }; },
  analytics: (b) => analytics(b.days, b.platform), "analytics/live": live,
  "panel/orgs": () => [{ id: "f1", name: "Mały Ogon", lang: "pl", color: "#2E7D57", disabled: false, createdAt: iso(9 * D), animals: 64, people: 5, invited: 1, seenAt: iso(2 * H) }, { id: "f2", name: "Burrow Haven", lang: "en", color: "#8A4B2A", disabled: false, createdAt: iso(1 * D), animals: 0, people: 0, invited: 1 }],
  "panel/create": () => ({ id: "f3", token: "demo-token-demo-token-demo", days: 14 }), "panel/reinvite": () => ({ id: "f2", token: "demo-token-demo-token-demo", days: 14 }), "panel/disable": () => ({ ok: true }), "panel/reset": () => ({ token: "demo-token-demo-token-demo", days: 1 }),
  "studio/overview": () => ({ generatedAt: new Date().toISOString(), live: live(),
    revenuecat: { metrics: [{ id: "active_trials", name: "Active Trials", value: 0, unit: "#", period: "P0D" }, { id: "active_subscriptions", name: "Active Subscriptions", value: 10, unit: "#", period: "P0D" }, { id: "mrr", name: "MRR", value: 19.88, unit: "$", period: "P28D" },
      { id: "revenue", name: "Revenue", value: 122.36, unit: "$", period: "P28D" }, { id: "new_customers", name: "New Customers", value: 296, unit: "#", period: "P28D" }, { id: "active_users", name: "Active Users", value: 296, unit: "#", period: "P28D" }] },
    play: { crashRate7d: null, anrRate7d: null, daily: [] },
    appStore: { averageRating: 5, downloadsYesterday: 14, reviews: [{ rating: 5, title: "Cudowna aplikacja", body: "Wreszcie wszystko o moim psie w jednym miejscu. Polecam!", territory: "POL", createdDate: new Date(NOW - 2 * D).toISOString() }, { rating: 5, title: "Love it", body: "Simple and helpful reminders for the vet.", territory: "USA", createdDate: new Date(NOW - 5 * D).toISOString() }] },
    sources: [{ key: "live", label: "Serwer (na żywo)", ok: true }, { key: "revenuecat", label: "RevenueCat", ok: true }, { key: "appstore", label: "App Store", ok: true }, { key: "play", label: "Google Play", ok: false, error: "brak danych z Google" }] }),
};

/** ?demo=1&stan=404 (stary serwer) albo &stan=offline (bez internetu): podgląd tych stanów. */
const STATE = new URLSearchParams(location.search).get("stan");
export function answer(path, body) {
  (globalThis.demoCalls = globalThis.demoCalls || []).push({ path, body }); // tylko podgląd: które trasy wywołał panel
  return new Promise((ok, no) => setTimeout(() => {
    if (STATE === "offline") { no(new TypeError("demo offline")); return; }
    if (STATE === "404" && /^analytics/.test(path)) { const e = new Error("HTTP 404"); e.status = 404; no(e); return; }
    if (!ROUTES[path]) { const e = new Error("HTTP 404"); e.status = 404; no(e); return; }
    try { ok(JSON.parse(JSON.stringify(ROUTES[path](body) || {}))); } catch (e) { no(e); }
  }, 220 + rnd(path.length) * 300));
}
