# Lokale Testumgebung

Einrichten, Starten, Testen und Beenden auf dem eigenen Rechner. Das Warum steht in [`Plan.md`](Plan.md), die Arbeitsregeln
in [`AGENTS.md`](AGENTS.md).

## Wie die Umgebung aussieht

```
Browser ──► Vite-Dev-Server (localhost:5173) ──► Testinstanz <instanz>.church.tools
            │  /ccm/infoscreen-designer/   die App selbst, mit Hot Reload
            │  /api      ─ Proxy, meldet sich mit CT_LOGIN_TOKEN an
            │  /images   ─ Proxy, anonym (Bilddienst, G14)
            │  /logo     ─ Proxy, anonym (Gemeindelogo, G29)
```

- **Der Dev-Server spielt ChurchTools:** gleicher Pfad wie auf der Instanz (`/ccm/infoscreen-designer/`), alle Anfragen
  gehen an die Testinstanz.
- **Angemeldet wird im Proxy:** Der Login-Token steht nur in `.env` und Node-Prozess; der Browser sieht das Token
  nie. Das Sitzungs-Cookie passt der Proxy für localhost an, deshalb klappt es auch in Safari.
- **Demo-Modus ist die Vorgabe.** Die Screens liegen im **Speicher des Browsers**, obwohl die Extension auf der Testinstanz
  installiert ist; sonst schrieben Dev-Server und e2e-Tests unbemerkt in echte Daten. Mit echten Daten arbeitet man mit
  `VITE_USE_MODULE=true` in der `.env` (schreibende Zugriffe vorher besprechen, `AGENTS.md`). Beim ersten Öffnen entsteht
  der Screen „Demo – Foyer". Alles andere ist echt:

  | Echt, von der Testinstanz | Nur im Browser |
  | --- | --- |
  | Anmeldung, Kalender, Termine | Screens, Playlists, Slides |
  | Gemeindename und Logo | Einträge der Mediathek |
  | Bilder im Wiki-Bereich „Infoscreen" (Upload schreibt dorthin!) | |

  Designer und Player **in Tabs desselben Browsers** teilen sich die Demo-Screens (ein offener Player übernimmt Gespeichertes
  sofort), ein anderer Browser hat eigene. Zurücksetzen: „Demo zurücksetzen" auf der Startseite.
- **Rechte:** Über den Proxy gelten die Rechte des Token-Kontos, meist ein Administrator; „Dir fehlen Rechte" sieht man
  damit nicht.

## Einmalig einrichten

**Voraussetzungen:** Node.js (die Version aus [`.nvmrc`](.nvmrc), wie im CI), npm, Git, Zugang zur Testinstanz.

1. **Abhängigkeiten installieren**

   ```sh
   npm ci
   npx playwright install chromium webkit   # nur für die e2e-Tests
   ```

2. **`.env` anlegen** – aus der Vorlage; die Datei wird **nie** eingecheckt:

   ```sh
   cp .env-example .env
   ```

   Dann eintragen:

   | Schlüssel | Inhalt |
   | --- | --- |
   | `CT_BASE_URL` | Adresse der Testinstanz, z. B. `https://<instanz>.church.tools` |
   | `CT_LOGIN_TOKEN` | Login-Token eines Kontos der Testinstanz |

   **Kein `VITE_`-Präfix** vor diesen beiden: Alles mit `VITE_` schreibt Vite ins Bündel, und dann stünde die
   Instanz-URL im Release. Eine Zeile wie `VITE_BASE_URL=…` gehört gelöscht.

   Den Login-Token erzeugt `POST /api/login/token` aus Benutzername und Passwort des Kontos (G18, G21).
   **Nur ein Konto der Testinstanz verwenden, nie eines der Produktivinstanz.**

3. **Fixtures zurückspielen** (optional): aufgezeichnete Antworten der Testinstanz unter `fixtures/`, **nicht versioniert**,
   also nicht auf einem frisch geklonten Rechner. Ohne sie laufen die Unit-Tests; Tests, die Fixtures brauchen, erscheinen
   als **übersprungen**, nicht als grün. Zurückspielen aus der Sicherung außerhalb des Repos. Wie sie bereinigt wurden,
   steht in `fixtures/README.md`.

## Starten

```sh
npm run dev
```

Danach im Browser:

| Was | Adresse |
| --- | --- |
| **Designer** | <http://localhost:5173/ccm/infoscreen-designer/> |
| **Player** (Demo-Screen) | <http://localhost:5173/ccm/infoscreen-designer/player?screen=demo> |

Code-Änderungen erscheinen sofort; bei Änderungen an `vite.config.ts` oder `.env` startet der Server selbst neu.

**Einen anderen Port** nimmt man, wenn 5173 belegt ist:

```sh
npm run dev -- --port 5174
```

## Beenden

- Im Terminal, in dem der Server läuft: **`Ctrl+C`**.
- Läuft er im Hintergrund oder das Terminal ist weg, den Prozess am Port beenden:

  ```sh
  lsof -ti :5173 | xargs kill
  ```

Die Demo-Screens bleiben im Browser erhalten und sind beim nächsten Start wieder da.

## Tests und Prüfungen

| Befehl | Was er prüft | Braucht die Testinstanz? |
| --- | --- | --- |
| `npm test` | Unit-Tests (Vitest) | nein |
| `npm run lint` | ESLint | nein |
| `npm run typecheck` | TypeScript, auch in `.vue`-Dateien | nein |
| `npm run build` | Release-Bündel plus `scripts/check-dist.js`: ein JS-Bündel, kein Inline-Skript, keine Instanz-URL, keine fremde Schriftquelle, Lizenztexte der Schriften, kein Demo-Code | nein |
| `npm run smoke` | e2e-Tests (Playwright) in **Chromium und WebKit**, in der erfundenen Gemeinde | nein |
| `npm run smoke:instanz` | Die wenigen e2e-Tests, die das echte ChurchTools brauchen (`@instanz`) | **ja** – über die `.env` |
| `npm run flows` | Feste Abläufe: die Wege, die nie brechen dürfen (rund 10 Sekunden) | nein |
| `npm run crawl` | Klicktest: klickt sich ohne festen Weg durch alle Bereiche | nein |

Das CI auf GitHub führt die ersten vier und die festen Abläufe bei jedem Pull Request aus, den Klicktest jede Nacht; die e2e-Tests
laufen nur lokal, vollständig in Chromium vor jedem Release („Release veröffentlichen“).

### Welche Prüfung wohin gehört

Jede Aussage wird an **einer** Stelle geprüft, an der schnellsten, die sie zeigen kann:

- **Unit-Test:** Regeln, Texte, Berechnungen und was eine einzelne Komponente zeigt oder meldet.
- **e2e-Test:** nur, was erst im Browser sichtbar wird: Maße und Lage, Ziehen und Tippen, Fokus, Neuladen, mehrere Seiten
  zusammen. Den Wortlaut eines Dialogs prüft er nicht noch einmal.
- **Fester Ablauf:** was einen Bildschirm oder eine Präsentation unbrauchbar machen würde.
- **Klicktest:** Fehler, die man ohne Wissen über die Seite erkennt. Dafür braucht es keinen eigenen Test.

Vor einem neuen e2e-Test per `grep` nach der testid suchen und lieber einen vorhandenen ergänzen, der den Weg schon geht. Wer einen
Test streicht, nennt die Stelle, die seine Aussage weiter prüft. Wann welcher
Browser läuft, steht in `AGENTS.md` unter „Sparsam arbeiten“.

### Feste Abläufe

`npm run flows` geht in der erfundenen Gemeinde des Klicktests fünf Wege: Präsentation anlegen und veröffentlichen, Entwurf
erst nach dem Veröffentlichen auf dem Bildschirm, abgelaufene Folie, Neustart ohne ChurchTools, fehlerhafter Baustein. Die
Liste bleibt kurz: Hierher gehört nur, was einen Bildschirm oder eine Präsentation unbrauchbar machen würde; alles Feinere
ist ein Unit-Test. Der Job `flows` ist seit 2027-01-02 Pflichtprüfung wie `check`: Ist er rot, lässt sich nicht mergen.

### Klicktest

```sh
npm run crawl                                   # alle Bereiche, Desktop und Handy (rund 8 Minuten)
CRAWL_MS=4000 npm run crawl                     # kurzer Durchgang (rund 3 Minuten)
CRAWL_SEED=7 npm run crawl                      # andere Reihenfolge der Klicks
npm run crawl -- --grep "handy.*zeitplaene"     # ein Bereich
```

Der Klicktest öffnet jede Seite des Designers, jeden Baustein, die Steuerung und den Player in einer erfundenen Gemeinde
und klickt an, was er findet, einige Bereiche auch ohne Rechte oder mit nicht antwortendem ChurchTools. Zur Testinstanz
geht keine Anfrage. Ein laufender Dev-Server dieses Ordners muss vorher beendet sein.

- **Der Test schlägt fehl** bei einer Ausnahme, einer Vue-Warnung, einer leeren Seite, `undefined` oder `NaN` im Text und wenn
  die Seite seitlich rollt.
- **Alles andere steht im Bericht** `crawl-results/report.md`, mit den Schritten davor, als Hinweise zum Ansehen: Knöpfe
  ohne Namen, Tippflächen unter 24 px, abgeschnittener Text, verdeckte oder aus dem Bild ragende Knöpfe, Konsolenmeldungen.
- **Befund wiederholen:** denselben Bereich mit demselben `CRAWL_SEED`.
- **Jede Nacht** läuft der Workflow „Klicktest“ auf `main` mit neuem Startwert, Bericht auf der Seite des Laufs. Von Hand:
  „Run workflow“, auch mit früherem Startwert.
- **Neue Seite oder neuer Baustein:** in `e2e/crawl/crawl.ts` eintragen. „Nicht nachgestellt“ im Bericht heißt: Die Antwort
  zu diesem Pfad fehlt in `e2e/crawl/church.ts`.

### e2e-Tests

```sh
npm run smoke                                   # alle ohne Instanz, Chromium und WebKit
npm run smoke:instanz -- --project=chromium     # die mit Instanz; eine davon: … -- e2e/setup.spec.ts:7
npx playwright test e2e/player.spec.ts          # eine Datei
npx playwright test --project=chromium          # nur ein Browser
npm run smoke:instanz -- --grep-invert "upload an image"   # ohne den schreibenden Test
```

- **Zwei Läufe** *(seit 2027-01-02)*: Fast alle Tests laufen nebeneinander in der erfundenen Gemeinde des Klicktests (Port 5199, keine
  `.env`). Früher fragten sie alle die Testinstanz und stießen an deren Anfragegrenze (G16). Mit der Instanz laufen nur die Tests mit
  `{ tag: '@instanz' }`, einer nach dem anderen.
- **Neuer Test:** `test` und `expect` aus `e2e/church-test.ts`, nicht aus `@playwright/test`. Eigene Antworten mit `page.route`; was sie
  nicht betreffen, gibt `route.fallback()` an die erfundene Gemeinde weiter (`route.continue()` ginge an ihr vorbei). Den Editor öffnet
  `openEditor` aus `e2e/helpers.ts`. `@instanz` nur, wenn die Aussage das echte ChurchTools braucht.
- Ein laufender Dev-Server dieses Ordners muss beendet sein (Vite lässt nur einen zu); `smoke:instanz` nutzt einen auf Port 5173 mit.
- Jeder Test beginnt mit frischem Browser, also neuem Demo-Screen. Bildschirmfotos: `test-results/` (nicht versioniert).
- **`e2e/media.spec.ts` schreibt auf die Testinstanz:** lädt ein Testbild in den Wiki-Bereich „Infoscreen" und löscht es am
  Ende. Scheitert er vorher, bleibt die Datei liegen. Schreibende Zugriffe vorher besprechen, im Zweifel mit
  `--grep-invert "upload an image"` ausschließen.
- Zwei Tests in `e2e/editor.spec.ts` (Beiträge- und Gruppen-Baustein) brauchen Daten der eigenen Testinstanz und werden
  sonst übersprungen; wer sie hat, startet `E2E_INSTANCE_DATA=1 npm run smoke:instanz`.
- Alle anderen e2e-Tests lesen nur; Rechte und Anmeldungen spielen sie durch veränderte Antworten im Browser durch.

### Bilder für die Anleitungen

```sh
npm run docs:screenshots
```

Schreibt die Bilder für [Onboarding](docs/Onboarding.md), [Der Designer in Bildern](docs/Funktionen.md) und README nach
`docs/bilder/`; nach sichtbaren Änderungen neu erzeugen und mit einchecken. ChurchTools ist dabei erfunden („Gemeinde am
Markt" mit Kalendern, Terminen, Gruppen, Beiträgen, Logo, Bildern als Farbverläufe ohne Text, Personen als Silhouetten),
schreibende Anfragen beantwortet der Browser: **Kein Name, Termin oder Bild der Testinstanz landet im Repository, und
nichts wird dorthin geschrieben.** Im normalen Testlauf wird der Test übersprungen.

## Release-Paket bauen

```sh
npm run release
```

Baut `dist/` und packt es als ZIP nach `releases/` (nicht versioniert), benannt nach Version und Commit, etwa
`infoscreen-designer-v0.1.0-8c241d9.zip`. Zum Ausprobieren in ChurchTools hochladen: **Extension-Verwaltung → Infoscreen
Designer → Bearbeiten → ZIP wählen**. Die installierte Fassung steht unten auf der Seite „Einstellungen" des Designers, bei
lokalem ZIP mit Commit (etwa „0.32.0+798980c“). **Nach dem Hochladen etwas warten:** ChurchTools liefert noch einige Zeit
die alte Fassung aus, auch nach neu geladener Seite (beobachtet am 2026-10-17); erst danach zeigt „Einstellungen“ den
Commit.

### Eine Wegwerf-Installation per API

Zur Fehlersuche lässt sich ein Build unter eigenem Key per API neben die echte Installation legen und wieder entfernen
(der Weg der Extension-Verwaltung, G38). **Nur auf der Testinstanz, als schreibenden Zugriff vorher besprechen**
(`AGENTS.md`).

1. Bauen unter dem Wegwerf-Key: `VITE_KEY=infoscreen-designer-test npm run release`.
2. `POST /api/custommodules` mit `{"name", "shorty": "infoscreen-designer-test", "description", "inMenu": false, "sortKey"}`
   → `201` mit der Modul-id.
3. `POST /api/files/custom_module/<id>` mit dem ZIP als Formularfeld `files[]` → `200`. Danach antwortet
   `/ccm/infoscreen-designer-test/`.
4. Entfernen: `DELETE /api/custommodules/<id>?dry_run=true` zeigt, was mitgelöscht würde (`409` „Dry Run Output"),
   `?dry_run=false` löscht (`204`) – samt Daten, Modulrechten und ZIP.

Nötig ist das Recht **„Erweiterungen verwalten"** (`churchcore` „administer custom modules"); Administrator- und
Rechteverwaltungs-Rechte genügen nicht (`401`). Die Rechte des Wegwerf-Moduls haben eigene Nummern: sehen kann es erst, wer
sie hat.

## Release veröffentlichen

Agenten nutzen den persönlichen Skill `/release` (`/release nachtrag` für die Produktivversion im Plan); Besonderheiten in
[`AGENTS.md`](AGENTS.md), „Release“. Ein Tag `vX.Y.Z` baut das Release selbst (`.github/workflows/release.yml`). ChurchTools
holt keine Updates; ein Administrator lädt das ZIP unter „Releases" herunter und in der Extension-Verwaltung hoch.

1. **Browser-Tests** in Chromium (rund 5 Minuten, kein Dev-Server dieses Ordners darf laufen). Rotes einmal wiederholen; was rot bleibt, vor
   dem Release klären:

   ```sh
   npm run smoke -- --project=chromium
   npm run smoke:instanz -- --project=chromium
   npm run smoke -- --project=chromium --last-failed   # nur, wenn etwas rot war
   ```

2. **`CHANGELOG.md`**: über der letzten Version einen neuen Abschnitt `## [X.Y.Z] – JJJJ-MM-TT` mit den Änderungen als
   Anwendertext einfügen (kein Abschnitt „Unreleased", Einträge entstehen erst beim Versionssprung). Ans Dateiende die
   Link-Definition
   `[X.Y.Z]: https://github.com/wirsindcgks/churchtools-infoscreen/releases/tag/vX.Y.Z` setzen.
3. **Version setzen** – schreibt `package.json` und `package-lock.json`, ohne Commit und Tag:

   ```sh
   npm version X.Y.Z --no-git-tag-version
   ```

4. **Prüfen**, dass alles zusammenpasst – dieselbe Prüfung macht der Workflow als Erstes:

   ```sh
   npm run release:check -- vX.Y.Z
   ```

5. **Zweig, PR, taggen** – mit dem Konto `cgksmedia` (Admin der Organisation `wirsindcgks`, der das Repo gehört). Direkt nach
   `main` geht nichts: Commit „Version X.Y.Z“ auf einem Zweig, PR, Prüfungen `check` und `flows` grün, Squash-Merge. Danach den
   Merge-Commit auf `main` taggen:

   ```sh
   git checkout main && git pull
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```

6. Der Workflow prüft, testet, baut und veröffentlicht `infoscreen-designer-vX.Y.Z.zip` mit dem CHANGELOG-Abschnitt als
   Beschreibung. Passt eine Version nicht, bricht er vor dem Bauen ab: Tag löschen (`git push origin :vX.Y.Z`,
   `git tag -d vX.Y.Z`), korrigieren, neu taggen.

## Stolpersteine

- **Die Testinstanz bleibt für die Zeit der Extensionentwicklung** (Zusage von ChurchTools, 2026-09-28; das Ablaufdatum
  2026-10-22 gilt nicht mehr) und **darf nicht produktiv genutzt werden**, sonst wird sie kostenpflichtig. Fällt sie weg,
  laufen Unit-Tests, Lint, Typecheck und Build weiter, Dev-Server und e2e-Tests nicht.
- **„ChurchTools ist gerade nicht erreichbar"** auf der Startseite: meist `CT_LOGIN_TOKEN` fehlt oder ist abgelaufen, oder
  die Instanz ist nicht erreichbar.
- **Port 5173 belegt:** Ein anderer Dev-Server läuft noch; beenden (siehe oben) oder anderen Port nehmen.
- **e2e-Test scheitert mit „Network Error":** Gelegentlich antwortet die Testinstanz über den Proxy nicht; einmal
  wiederholen, bevor man im Code sucht.
- **Gegen die Produktivinstanz wird nichts geschrieben und nichts aufgezeichnet**, auch nicht „nur kurz zum Testen"
  (`AGENTS.md`).
