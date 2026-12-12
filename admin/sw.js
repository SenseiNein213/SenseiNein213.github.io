/* Panel jako aplikacja: w pamięci trzymamy tylko wygląd (HTML, CSS, JS, czcionka, ikony).
   Danych z serwera nigdy nie zapisujemy. Najpierw sieć, więc nowa wersja panelu działa od razu. */
"use strict";
var CACHE = "panel-2";
var SHELL = ["./", "../assets/admin.css", "../assets/admin.js", "../assets/nunito.ttf", "../assets/tinypaws-ikona.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("panel-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  // tylko własne pliki wyglądu; API, Firebase i zdjęcia idą zwykłą drogą. Adres z linkiem do logowania (oobCode) też nie trafia do pamięci.
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.search) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(function (r) {
    if (r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
    return r;
  }).catch(function () { return caches.match(e.request); }));
});
