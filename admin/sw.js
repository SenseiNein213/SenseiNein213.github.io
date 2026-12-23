/* Panel Łąka jako aplikacja. W pamięci trzymamy tylko wygląd (HTML, CSS, JS, czcionka, ikony): komplet plików jednej wersji,
   więc nigdy nie mieszają się stare z nowymi. Wersja = skrót treści plus REV; zwykle niczego nie trzeba podbijać, REV podbijamy przy zmianie samego
   pliku sw.js albo gdy chcemy wymusić pobranie kompletu od nowa.
   Odpowiedzi serwera, logowania Firebase i zdjęć użytkowników NIE przechodzą przez tę pamięć. */
"use strict";
/** Podbita 21 gru 2026: Centrum na ekranie Dziś (admin-studio.js), nowy manifest i ikony. */
const REV = "2026-12-21-c1";
const A = "../assets/";
const SHELL = ["./", "manifest.webmanifest", A + "admin.css", A + "admin.js", A + "admin-core.js", A + "admin-charts.js", A + "admin-people.js", A + "admin-content.js", A + "admin-analytics.js", A + "admin-studio.js", A + "admin-fundacje.js", A + "admin-demo.js", A + "admin-notices.js", A + "admin-gallery.js",
  A + "nunito.ttf", A + "panel-192.png", A + "panel-180.png", A + "tinypaws-192.png"];
const URLS = new Set(SHELL.map((p) => new URL(p, self.location).pathname));
const HOME = new URL("./", self.location).pathname;
const META = "lapki-meta";

async function read(name) { const r = await (await caches.open(META)).match("/" + name); return r ? r.text() : ""; }
async function write(name, value) { await (await caches.open(META)).put("/" + name, new Response(value)); }

/** Pobiera komplet plików i zapisuje jako nową wersję, jeśli coś się zmieniło. Zwraca jej nazwę. */
async function build() {
  const files = await Promise.all(SHELL.map(async (p) => {
    const r = await fetch(p, { cache: "no-cache" });
    if (!r.ok || r.redirected) throw new Error(p);
    return [p, r.headers.get("Content-Type") || "", await r.arrayBuffer()];
  }));
  const bytes = new Uint8Array(await new Blob([REV, ...files.map((f) => f[2])]).arrayBuffer());
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)).slice(0, 5), (b) => b.toString(16).padStart(2, "0")).join("");
  const name = "lapki-" + hash;
  if (!(await caches.has(name))) {
    const c = await caches.open(name);
    await Promise.all(files.map((f) => c.put(f[0], new Response(f[2], { headers: { "Content-Type": f[1] } }))));
  }
  await write("next", name);
  if (!(await read("active"))) await write("active", name);
  return name;
}
async function tell(type) { (await self.clients.matchAll({ type: "window" })).forEach((c) => c.postMessage({ type })); }
async function check() {
  try { if ((await build()) !== (await read("active"))) await tell("update"); } catch (e) { /* bez internetu zostaje to, co jest */ }
}
async function tidy() {
  const on = [META, await read("active"), await read("next")];
  await Promise.all((await caches.keys()).filter((k) => /^(panel|lapki)-/.test(k) && !on.includes(k)).map((k) => caches.delete(k)));
}

self.addEventListener("install", (e) => e.waitUntil(build().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(tidy().then(() => self.clients.claim())));
self.addEventListener("message", (e) => {
  const type = e.data && e.data.type;
  if (type === "check") e.waitUntil(check());
  if (type === "switch") e.waitUntil(read("next").then((n) => write("active", n)).then(tidy).then(() => tell("switched")));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const path = url.pathname === HOME + "index.html" ? HOME : url.pathname;
  if (!URLS.has(path)) return;
  e.respondWith((async () => {
    const name = await read("active"), hit = name && (await caches.open(name).then((c) => c.match(path)));
    return hit || fetch(e.request); // adres z jednorazowym linkiem logowania (oobCode) nigdzie się nie zapisuje
  })());
});
