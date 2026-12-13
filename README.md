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
tinypaws/usun-konto/, en/tinypaws/delete-account/   usuwanie konta (Google Play: "Delete account URL")
assets/site.js                      DANE: e-mail studia (STUDIO.email) i lista aplikacji (APPS)
assets/style.css                    wyglad
assets/<slug>.svg                   ikona aplikacji
assets/logo.svg, logo-kwadrat.svg   znak studia (gwiazdozbior "M"); PNG: logo-1024/512, apple-touch-icon, og-image
favicon.ico                         ikona karty przegladarki (16-64 px)
marka/ , en/brand/                  logo i materialy dla prasy (pliki, kolory, opis studia)
prywatnosc/ , en/privacy/           prywatnosc samej strony
404.html                            strona bledu (sciezki od / - dziala tylko na domenie glownej)
```

Logo: zmiany tylko w `assets/logo.svg` (i `logo-kwadrat.svg` = to samo bez zaokraglenia). PNG eksportowane
z przegladarki (canvas) i zmniejszone przez Pillow - po zmianie znaku trzeba je wygenerowac ponownie.

## Podglad lokalny
`python -m http.server 8137 --directory strona` i http://localhost:8137 (albo konfiguracja `strona`
w `.claude/launch.json`).

Strona Tiny Paws (hero z laka, telefony, gatunki) sklada `python scripts/strona-tinypaws.py` (`--grafiki` = nowe zrzuty i ikony);
teksty funkcji trzyma komentarz `dane:` w HTML, naglowki sa w skrypcie.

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
**Od 2026-12-13:** strona studia = `python scripts/strona-studio.py <klon>` + push w klonie; strona Tiny Paws (tinypawsapp.com, VPS) = `.\scripts\strona-wdroz.ps1`.
Strona dziala pod **https://mysticapp.pl/** (domena w pliku `CNAME`; stary adres senseinein213.github.io przekierowuje; publiczne repozytorium `SenseiNein213/SenseiNein213.github.io`,
GitHub Pages z galezi `main`). Zrodlem prawdy jest katalog `strona/` w repozytorium studia; po zmianach uruchom `python scripts/strona-wersja.py strona <klon>` (wersje CSS i JS) i skopiuj
jego zawartosc do klona repozytorium strony, zrob commit i push — Pages przebuduje strone w ok. minute.
Repozytorium studia jest prywatne, a Pages z prywatnego repo wymaga platnego planu, stad osobne repo.
Plik `.nojekyll` wylacza Jekyll.

Kontakt (`STUDIO.email` w `assets/site.js`) jest publiczny.
