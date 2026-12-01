# Strona studia (statyczna)

Czysty HTML + CSS + mały JS, bez buildu i bez zewnętrznych zasobów (czcionki systemowe, zero ciasteczek
i statystyk). Strona podstawowa po polsku, wersja angielska w `en/`.

```
index.html                          strona glowna PL (mapa gwiazd + lista aplikacji)
en/index.html                       strona glowna EN
<slug>/index.html                   strona aplikacji PL: opis, pomoc (#pomoc), kontakt  -> Support URL
<slug>/polityka-prywatnosci/        polityka prywatnosci PL
en/<slug>/index.html                strona aplikacji EN (#help)
en/<slug>/privacy/                  polityka prywatnosci EN                             -> Privacy Policy URL
assets/site.js                      DANE: e-mail studia (STUDIO.email) i lista aplikacji (APPS)
assets/style.css                    wyglad
assets/<slug>.svg                   ikona aplikacji
```

## Podglad lokalny
`python -m http.server 8137 --directory strona` i http://localhost:8137 (albo konfiguracja `strona`
w `.claude/launch.json`).

## Nowa aplikacja na stronie
1. Dodaj wpis do `APPS` w `assets/site.js` (nazwy, podtytul, opis PL/EN, status `soon`/`live`).
   Lista i mapa gwiazd uzupelnia sie same — kazda aplikacja zajmuje kolejna gwiazde.
2. Ikona: `assets/<slug>.svg` (albo PNG 512 px).
3. Skopiuj katalogi `tinypaws/` i `en/tinypaws/` jako wzor stron aplikacji i polityki, przepisz tresc.
   Polityka musi zgadzac sie z Data safety (Google Play) i App Privacy (App Store).

## Adresy dla sklepow (po publikacji strony)
- Support URL: `https://<adres>/en/<slug>/` (lub PL: `https://<adres>/<slug>/`)
- Privacy Policy URL: `https://<adres>/en/<slug>/privacy/` (PL: `https://<adres>/<slug>/polityka-prywatnosci/`)

## Publikacja
Repozytorium studia jest prywatne, a GitHub Pages z prywatnego repo wymaga platnego planu — dlatego
strona idzie do **osobnego publicznego repozytorium** (zawartosc katalogu `strona/`), np.
`SenseiNein213.github.io` (adres `https://senseinein213.github.io/`) albo `mysticapp-www`
(adres `https://senseinein213.github.io/mysticapp-www/`). Linki sa wzgledne, wiec dziala pod kazdym adresem.
Plik `.nojekyll` wylacza przetwarzanie Jekyll.

Przed publikacja: uzupelnij `STUDIO.email` w `assets/site.js` (adres jest publiczny).
