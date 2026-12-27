# Analyse des Infoscreen Designers

Stand: 23. Dezember 2026, Version 0.79.0 (Commit `ad49b70`). Geprüft wurden Code, Bedienung, Toolset und der Vergleich
mit anderen Digital-Signage-Werkzeugen. Außer diesem Bericht wurde im Repository nichts geändert.

**So sind die Befunde zu lesen**

- **Belegt:** am Code gelesen, gemessen oder mit einem Test nachgestellt. **Vermutet:** aus dem Code abgeleitet, aber
  nicht ausgelöst.
- **Schwere:** kritisch, hoch, mittel, niedrig. Kritische Befunde gibt es keine.
- **Aufwand:** S = eine Stelle samt Test, M = mehrere Dateien oder eine neue Einstellung, L = eigenes Vorhaben.
- **Nachtrag vom selben Tag:** C1 ist behoben, für C2 steht der Lösungsweg, zu B1 empfiehlt die Anleitung jetzt Mini-PC
  oder Raspberry Pi. Der Stand steht im [Plan-Archiv](Plan-Archiv.md), Punkte 147 bis 149. Der Text unten zeigt die Lage davor.
- Kürzel: C = Code, B = Bedienung, T = Toolset, D = Digital Signage.

## 1. Gesamturteil

Der Designer ist in gutem Zustand: Typprüfung, Linter, Build und 2486 Unit-Tests laufen durch, und der Code enthält kaum
Doppeltes. Der Player ist der stärkste Teil, denn er übersteht Netzausfall, Neustart und fehlerhafte Daten geordnet.
Einen Fehler solltest du sofort beheben: Wer während des Veröffentlichens weiterarbeitet, kann Änderungen ohne Warnung
verlieren. Im Gottesdienst können mehrere Handys im selben WLAN das Anfragelimit von ChurchTools erreichen, und dann
stockt auch der Bühnenmonitor. Auf Smart-TVs bis etwa Baujahr 2021 startet der Player nach Aktenlage nicht, obwohl die
Anleitung Smart-TVs nennt. Die großen Oberflächen sind nur über lokale Tests abgesichert, die in der CI nicht laufen.
Gegenüber anderen Signage-Werkzeugen ist die Anbindung an ChurchTools der klare Vorteil; es fehlen vor allem ein
Ablaufdatum je Folie und ein Weg zurück zu einer früheren Fassung. Ein Neubau oder Technikwechsel lohnt sich nicht. Die
größte Dauerlast liegt nicht im Code, sondern in den internen Dokumenten, die auf über ein Megabyte gewachsen sind.

## 2. Die fünf wichtigsten Befunde

| | Befund | Schwere | Aufwand |
| --- | --- | --- | --- |
| [C1](#c1) | Änderungen während des Veröffentlichens gehen ohne Warnung verloren | hoch | S |
| [C2](#c2) | Handys im Gottesdienst können das Anfragelimit erreichen und den Bühnenmonitor ausbremsen | hoch | M |
| [B1](#b1) | Ältere Smart-TVs können den Player nicht starten, die Anleitung sagt es nicht | hoch | S bis M |
| [T1](#t1) | Die großen Oberflächen prüft kein Test, der bei einem Pull Request läuft | mittel | M |
| [D1](#d1) | Folien haben kein Ablaufdatum, Veraltetes bleibt stehen | mittel | M |

## 3. Alle Befunde

### 3.1 Code

<a id="c1"></a>
#### C1 – Änderungen während des Veröffentlichens gehen verloren (hoch, S, belegt)

- **Beleg:** `publish()` in [editor-store.ts:1585](../src/designer/editor-store.ts#L1585) schreibt die Präsentation und
  wartet darauf ([Zeile 1611](../src/designer/editor-store.ts#L1611)). Danach merkt sich `markSaved()`
  ([Zeile 330](../src/designer/editor-store.ts#L330)) den *aktuellen* Stand im Editor als gespeichert, nicht den
  geschriebenen. Anschließend wird der Entwurf gelöscht ([Zeile 1647](../src/designer/editor-store.ts#L1647)).
- **Nachgestellt:** Ein Test in einer Kopie änderte einen Text während des Schreibens. Danach stand im Editor der neue
  Text, im Speicher der alte, es gab keinen Entwurf, und der Status lautete „veröffentlicht“.
- **Auswirkung:** Der Editor zeigt etwas anderes als der Fernseher und meldet keine offenen Änderungen. Beim nächsten
  Öffnen ist die Änderung weg. Jede geänderte Folie ist ein eigener Schreibvorgang, das Zeitfenster wächst also mit der
  Zahl der Folien. Gesperrt ist währenddessen nur der Knopf
  ([PlaylistEditor.vue:1031](../src/views/PlaylistEditor.vue#L1031)), nicht die Bühne.
- **Vorschlag:** Vor dem Schreiben eine Kopie des Stands nehmen, genau diese speichern und nur sie als Vergleichsstand
  setzen. Was danach geändert wurde, gilt dann weiter als offen und landet im Entwurf. Den Test aus dem Ablauf oben
  dazunehmen.

<a id="c2"></a>
#### C2 – Handys im Gottesdienst können das Anfragelimit erreichen (hoch, M, Rechnung belegt, Überschreitung nicht gemessen)

- **Beleg:** ChurchTools erlaubt 600 Anfragen je Minute und IP-Adresse ([Befunde.md](../Befunde.md), G16
  „Anfragelimit“). Alle Geräte im selben WLAN teilen sich in der Regel eine Adresse.

  | Gerät | Takt | Anfragen je Minute, höchstens |
  | --- | --- | --- |
  | Handyseite, Ablauf und Wahl | je 2 alle 2,5 s ([ControlService.vue:40](../src/views/ControlService.vue#L40)) | 48 |
  | Handyseite, Stand des Bildschirms | alle 3 s ([click-steering.ts:8](../src/views/click-steering.ts#L8)) | 20 |
  | Bühnenmonitor mit Liedblatt | Ablauf 2,5 s, Wahl 1 s ([timing.ts:25](../src/player/timing.ts#L25)) | rund 90 |

  Ein Bühnenmonitor und acht Handys ergeben zusammen rund 630 Anfragen.
- **Zweiter Teil:** Die Handyseiten beachten die Antwort „zu viele Anfragen“ (`429`) nicht und fragen im gleichen Takt
  weiter. `ControlService` und `ControlRehearsal` fragen auch, wenn die Seite im Hintergrund liegt.
- **Auswirkung:** Der Player wartet nach einem `429` mindestens 60 Sekunden
  ([client.ts:115](../src/ct/client.ts#L115)). Der Bühnenmonitor bliebe so lange auf dem alten Liedteil stehen, während
  die Handys das Limit weiter ausschöpfen. Der Lesemodus lädt gerade dazu ein, dass viele mitlesen.
- **Vorschlag:** Erstens nach `429` warten und im Hintergrund pausieren (S). Zweitens im Lesemodus langsamer fragen, denn
  wer nur mitliest, braucht keinen Takt von 2,5 Sekunden. Drittens Ablauf, Wahl und Stand in einem gemeinsamen Takt
  lesen.

#### C3 – Eine falsche Geräteuhr bleibt unbemerkt (mittel, S, belegt)

- **Beleg:** Weicht die Uhr um mehr als zwei Minuten ab, gilt sie als unbestätigt
  ([clock.ts:7](../src/player/clock.ts#L7)). Dann greift kein Zeitplan
  ([schedule.ts:73](../src/player/schedule.ts#L73)), und der Baustein Uhr bleibt leer
  ([ClockView.vue:12](../src/player/blocks/ClockView.vue#L12)). Das Lebenszeichen meldet diesen Zustand
  ([controller.ts:506](../src/player/controller.ts#L506)), aber keine Stelle im Designer wertet ihn aus.
- **Auswirkung:** Der Bildschirm zeigt nur die Standard-Präsentation, die Kachel sagt „online“. Die Ursache ist kaum zu
  finden.
- **Vorschlag:** Auf der Kachel „Uhr des Geräts geht falsch“ anzeigen. Später mit der Serverzeit rechnen, denn die
  Abweichung ist bereits bekannt und wird für die Steuerung schon verrechnet.

#### C4 – Zwei Datenabrufe des Players können sich überholen (mittel, S, vermutet)

- **Beleg:** `refreshData()` ([controller.ts:343](../src/player/controller.ts#L343)) wird aus zwei unabhängigen Takten
  gerufen ([Zeile 470](../src/player/controller.ts#L470), [Zeile 539](../src/player/controller.ts#L539)). Das Ergebnis
  wird ohne Prüfung übernommen, ob inzwischen ein neuerer Abruf fertig war.
- **Auswirkung:** Direkt nach einer Änderung kann der ältere Abruf gewinnen. Der Bildschirm zeigt dann bis zu zehn Minuten
  die falschen Kalender, auch im Offline-Stand. Am Ende setzt die Funktion immer „läuft“ und kann damit eine inzwischen
  eingetretene Sperre überdecken.
- **Vorschlag:** Abrufe zählen und nur den jüngsten übernehmen, wie es der Designer an anderer Stelle schon tut.

#### C5 – Beschädigte Bausteine verschwinden ohne Hinweis (mittel, S, belegt)

- **Beleg:** Beim Lesen wird ein unlesbarer Baustein übersprungen und als Meldung vermerkt
  ([read.ts:165](../src/model/read.ts#L165)). `loadPlaylist` gibt diese Meldungen zurück
  ([screen-repository.ts:1238](../src/store/screen-repository.ts#L1238)), der Editor zeigt sie nicht an.
- **Auswirkung:** Wird die Folie danach geändert und veröffentlicht, ist der Baustein endgültig weg. Selten, denn Daten
  aus neueren Versionen sind eigens geschützt.
- **Vorschlag:** Im Editor sagen, dass etwas nicht gelesen werden konnte, bevor jemand speichert.

#### C6 – Fehler in der Darstellung fängt niemand auf (mittel, S, Fehlen belegt, Wirkung vermutet)

- **Beleg:** In `src` gibt es weder `errorHandler` noch `onErrorCaptured` noch `unhandledrejection`; siehe
  [main.ts](../src/main.ts).
- **Auswirkung:** Ein Fehler in einem Baustein kann die Folie leer lassen, während das Lebenszeichen weiter „online“
  meldet.
- **Vorschlag:** Fehler je Baustein abfangen, den Baustein auslassen, die Folie weiterzeigen und den Fehler mit dem
  Lebenszeichen melden.

#### C7 – Einige Dateien sind zu groß geworden (mittel, L, belegt)

- **Beleg:** [SetupView.vue](../src/views/SetupView.vue) 2911 Zeilen,
  [screen-repository.ts](../src/store/screen-repository.ts) 2056,
  [PlaylistEditor.vue](../src/views/PlaylistEditor.vue) 2019, [editor-store.ts](../src/designer/editor-store.ts) 1856.
  Die ersten drei wurden in drei Monaten je 60- bis 63-mal geändert; `SetupView.vue` hat dabei keinen einzigen
  Unit-Test.
- **Auswirkung:** Änderungen sind schwer zu überblicken und kaum einzeln zu testen.
- **Vorschlag:** Kein großer Umbau. `SetupView.vue` bei der nächsten Änderung je Einstellungsseite aufteilen. Aus dem
  Repository zuerst Steuerung und Lebenszeichen herauslösen, weil sie für sich stehen.

#### Weitere Code-Befunde (niedrig)

| | Befund und Beleg | Auswirkung | Vorschlag | Aufwand |
| --- | --- | --- | --- | --- |
| C8 | Adressen eigener Schriften werden nicht auf die eigene Instanz geprüft ([schema.ts:998](../src/model/schema.ts#L998)), Medien schon ([read.ts:114](../src/model/read.ts#L114)). Belegt. | Wer das Design ändern darf, könnte Bildschirme eine fremde Adresse abrufen lassen. | Dieselbe Prüfung auch für Schriften. | S |
| C9 | Gleichzeitiges Speichern: Der KV-Speicher kennt kein bedingtes Schreiben; zwischen Prüfen und Schreiben bleibt eine Lücke. Belegt (G3 „kein Schlüssel, keine Version“). | Selten gewinnt der letzte Schreiber. | Hinnehmen, bis ChurchTools etwas anbietet. | – |
| C10 | Ein Zeitlimit bricht die Anfrage nicht ab ([timing.ts:70](../src/player/timing.ts#L70)). Belegt. | Hängende Anfragen laufen im Hintergrund weiter. | `AbortController`, falls der Client es zulässt. | S |
| C11 | 69 ungenutzte Exporte und 23 Typen laut `knip`. Belegt; meist nur für Tests exportiert. | Etwas Unübersichtlichkeit. | Nebenbei aufräumen. | S |
| C12 | Acht doppelte Stellen (0,28 %), vor allem die Blätterlogik in `GroupsView`, `PeopleView`, `RoomsView` und `AppointmentListView`. Belegt. | Änderungen müssen viermal erfolgen. | Gemeinsame Funktion für das Blättern. | S |

### 3.2 Bedienung

<a id="b1"></a>
#### B1 – Ältere Smart-TVs können den Player nicht starten (hoch, S bis M, aus Herstellerangaben abgeleitet, nicht am Gerät getestet)

- **Beleg:** [Einrichtung.md:42](Einrichtung.md) nennt einen „Smart-TV mit Kiosk-Browser“ ohne Mindestversion. Der Build
  zielt auf Chrome 111 (Standard von Vite). Das fertige Bündel lässt sich mit Sprachstand ES2020 nicht einlesen, und
  `color-mix()` in den Bausteinen braucht Chrome 111.

  | Baujahr | Samsung | LG | Erwartung |
  | --- | --- | --- | --- |
  | 2020 | 69 | 68 | startet nicht |
  | 2021 | 76 | 79 | startet nicht |
  | 2022 | 85 | 87 | lädt, einzelne Funktionen brechen vermutlich ab |
  | 2023 | 94 | 94 | läuft vermutlich, Kartenflächen fehlen |
  | 2024 | 108 | 108 | läuft vermutlich, Kartenflächen fehlen |
  | ab 2025 | 120 | nicht nachgesehen | in Ordnung |

  Die Zahlen sind Chromium-Versionen laut [Samsung](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html)
  und [LG](https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine). Samsung hebt sie nach dem Kauf
  nicht an. Eine Kiosk-App mit eigenem Browser kann davon abweichen.
- **Auswirkung:** Eine Gemeinde richtet alles ein und sieht am Ende eine leere Seite ohne Erklärung. Raspberry Pi und
  Mini-PC mit aktuellem Chromium betrifft das nicht.
- **Vorschlag:** Sofort „mindestens Chrome 111, empfohlen Raspberry Pi oder Mini-PC“ in die Anleitung schreiben und auf
  der Startseite einen Hinweis zeigen, der ohne modernes JavaScript auskommt (S). Danach entscheiden, ob das Bauziel auf
  Chrome 94 sinkt und `color-mix()` einen Ersatzwert bekommt (M).

#### B2 – Kein Weg zurück zu einer früheren Fassung (mittel, M, belegt)

- **Beleg:** Der Verlauf hält fest, wer wann etwas geändert hat, nicht aber den Inhalt. Nicht mehr verwendete Folien werden
  nach einer Stunde endgültig gelöscht ([screen-repository.ts:111](../src/store/screen-repository.ts#L111)).
- **Auswirkung:** Ein versehentliches Veröffentlichen oder Löschen lässt sich nur von Hand beheben.
- **Vorschlag:** Beim Veröffentlichen die vorige Fassung aufheben und „Letzte Fassung wiederherstellen“ anbieten. Eine
  Fassung genügt für den Anfang.

#### B3 – Die Einrichtung hat viele Stellen zum Scheitern (mittel, M, belegt durch die Anleitung)

- **Ablauf:** Sieben Schritte in [Einrichtung.md](Einrichtung.md): ZIP hochladen und Kürzel genau eintippen, sich selbst
  Rechte geben, den Designer öffnen, Gruppen anlegen lassen, Gestalter aufnehmen, Geräte-Benutzer anlegen, Adresse am
  Fernseher eintragen. Nach jedem Update folgt „Rechte aktualisieren“.
- **Auswirkung:** Eine Person ohne Admin-Erfahrung braucht Hilfe. Vieles davon gibt ChurchTools vor.
- **Vorschlag:** Den Assistenten um eine Liste mit Haken ergänzen, die jeden Schritt selbst prüft, bis hin zu „Der
  Fernseher hat sich gemeldet“. Das nötige Lebenszeichen gibt es schon.

#### Weitere Befunde zur Bedienung (niedrig)

| | Befund und Beleg | Auswirkung | Vorschlag | Aufwand |
| --- | --- | --- | --- | --- |
| B4 | Ist eine Folie zu groß, nennt die Meldung eine technische Kennung und eine Zeichenzahl ([read.ts:65](../src/model/read.ts#L65)). Nachgestellt. Mit Standardwerten passen je nach Baustein 23 bis 74 auf eine Folie. | Ehrenamtliche wissen nicht, was zu tun ist. | „Die Folie ‚Name‘ ist zu voll. Teile sie auf zwei Folien auf.“ | S |
| B5 | Der Designer meldet neue Versionen nicht. Belegt. Das folgt aus dem Verzicht auf Aufrufe an Dritte. | Admins müssen GitHub selbst beobachten. | In der Anleitung auf „Watch → Releases“ hinweisen. | S |
| B6 | Der Token steht in der Adresse des Fernsehers. Belegt, dokumentiert und bewusst zurückgestellt (Issue #140 „Token aus der Adresszeile“). Der eingebaute Info-Screen arbeitet ebenso. | Wer die Adresse sieht, hat die Rechte des Geräts. | Belassen; das Gerätekonto weiter knapp berechtigen. | – |

### 3.3 Toolset

<a id="t1"></a>
#### T1 – Kein Oberflächentest bei Pull Requests (mittel, M, belegt)

- **Beleg:** [ci.yml](../.github/workflows/ci.yml) führt Linter, Typprüfung, Unit-Tests und Build aus. Rund 330
  Browsertests in 42 Dateien laufen nur lokal gegen die Testinstanz, der Klicktest nur nachts.

  | Bereich | Zeilen durch Unit-Tests abgedeckt |
  | --- | --- |
  | Datenmodell | 100 % |
  | Einrichtung (Logik) | 92 % |
  | Player | 90 % |
  | Speicher | 89 % |
  | Designer | 62 % |
  | Service Worker | 28 % |
  | Seiten (`views`) | 23 % |
  | Gesamt | 65,5 % |

  Ohne jeden Unit-Test sind unter anderem `SetupView.vue`, `PlaylistEditor.vue`, `PlayerView.vue` und `sw.ts`.
- **Auswirkung:** Ein Fehler in Editor oder Player-Seite kann grün in ein Release gelangen, wenn der lokale Lauf vergessen
  wird.
- **Vorschlag:** Den Klicktest in Kurzform als Prüfung je Pull Request starten. Er braucht keine Instanz; mit vier Sekunden
  je Bereich lief er hier lokal in 2,4 Minuten durch (108 Bereiche, 1077 Schritte, 0 Befunde). Dazu fünf feste Abläufe
  gegen dieselbe erfundene Gemeinde: anlegen, ändern, veröffentlichen, im Player sehen, offline neu laden.

#### T2 – Interne Dokumente sind zu groß und teils überholt (mittel, M, belegt)

- **Beleg:** `Plan-Archiv.md` 636 KB, `Befunde.md` 271 KB, `Plan.md` 228 KB. 128 von 602 Commits ändern laut Betreff nur
  den Plan. [AGENTS.md](../AGENTS.md) beschreibt noch den Stand vom 24. September „bis zum MVP“, verweist auf G1 bis G21
  (es gibt inzwischen G86) und nennt Opus 5.5 und Sonnet 5. [Plan.md:120](../Plan.md#L120) nennt Custom Modules auf der
  Testinstanz „nein“, obwohl sie dort laufen; als ChurchTools-Version steht dort 3.138.0, im README 3.140.2.
- **Auswirkung:** Menschen finden Entscheidungen schwer. KI-Agenten lesen viel Überholtes und arbeiten mit falschen
  Angaben.
- **Vorschlag:** `AGENTS.md` auf heute geltende Regeln kürzen. `Plan.md` auf offene Punkte und gültige Entscheidungen
  begrenzen. Das Archiv nicht weiter pflegen, denn die Git-Historie und der Changelog leisten dasselbe.

#### Weitere Befunde zum Toolset (niedrig)

| | Befund und Beleg | Auswirkung | Vorschlag | Aufwand |
| --- | --- | --- | --- | --- |
| T3 | Keine automatischen Hinweise auf Updates: unter `.github` fehlt eine Konfiguration für Dependabot oder Renovate. `npm audit` meldet 5 mittlere Lücken, alle nur in Entwicklungspaketen; in den ausgelieferten 0. | Updates hängen an Handarbeit. | Dependabot monatlich, gebündelt. | S |
| T4 | Veraltet sind vor allem TypeScript (6, aktuell 7) und jsdom (30, aktuell 31), sonst kleinere Stände. | Zurzeit keine. | Kleine Updates bündeln, TypeScript 7 einzeln. | S |
| T5 | Die CI läuft bei `push` und `pull_request` und damit je Stand doppelt. | Doppelte Laufzeit. | `push` auf `main` begrenzen. | S |
| T6 | Die Node-Version ist nicht festgelegt (`lts/*`, kein `engines`). | Ein Wechsel der LTS-Version kann den Build unerwartet ändern. | Version in `.nvmrc` und CI festhalten. | S |
| T7 | `@eslint/js` und `typescript-eslint` stehen ungenutzt in `package.json`, `mdast` wird genutzt, ist aber nicht eingetragen ([markdown.ts:9](../src/ct/markdown.ts#L9)). Laut `knip`. | Unklare Abhängigkeiten. | Bereinigen. | S |
| T8 | 13 lokale Zweige neben `main`, alle vom 22. Dezember, den Namen nach zu erledigten Änderungen. | Unordnung. | Nach Durchsicht löschen, auf GitHub automatisch nach dem Merge. | S |
| T9 | Der Agent `umsetzer` liegt im Repository, `pruefer`, `kommunikation` und der Skill `release` nur im persönlichen Ordner. | Andere Mitwirkende haben den halben Ablauf. | `pruefer` und `release` ins Repository aufnehmen. | S |

### 3.4 Digital Signage

**Vergleich.** Die Angaben stammen aus einer Websuche am 23. Dezember 2026. Preise ändern sich und widersprechen sich je nach
Quelle; vor einer Entscheidung beim Anbieter nachsehen. „Nicht gefunden“ heißt nicht, dass es die Funktion nicht gibt.

| Werkzeug | Preis je Bildschirm | Stärken | Für Gemeinden mit ChurchTools |
| --- | --- | --- | --- |
| **Infoscreen Designer** | kostenlos | Termine, Räume, Gruppen, Ablauf und Liedblatt direkt aus ChurchTools, offline-fest | gebaut dafür |
| [Info-Screen von ChurchTools](https://churchtools.academy/en/help/churchtools-modules/info-screen-en/how-to-configure-the-info-screen-display/) | enthalten | sofort nutzbar | nur Terminliste bis 14 Tage; jede Änderung ergibt eine neue Adresse |
| [Yodeck](https://www.yodeck.com/docs/user-manual/how-is-yodeck-priced/) | ein Bildschirm kostenlos, sonst etwa 8 bis 16 $ im Monat | [Gültigkeit je Medium](https://www.yodeck.com/release-notes/new-media-expiration-new-pricing-plans/), [Notfallmeldungen](https://www.yodeck.com/docs/user-manual/emergency-alerts-introduction/), [Wiedergabeberichte](https://www.yodeck.com/docs/user-manual/playback-reports) | keine Anbindung gefunden |
| [ScreenCloud](https://screencloud.com/pricing) | ab 20 $ im Monat | viele Apps, Geräteverwaltung | keine Anbindung gefunden |
| [OptiSigns](https://capterra.com/p/173450/OptiSigns/pricing/) | bis 3 Bildschirme kostenlos mit Logo, sonst ab etwa 10 $ im Monat | über 100 Apps, [Notfallmeldungen](https://support.optisigns.com/hc/en-us/articles/6604468198291-How-to-use-CAP-Alert-App) | keine Anbindung gefunden |
| [Xibo](https://www.xibo.org.uk/shop) | quelloffen, gehostet kostenpflichtig | [Ablaufdatum je Element](https://xibosignage.com/blog/set-expiry-dates-for-widgets), Player für viele Systeme | keine Anbindung gefunden, eigener Server nötig |
| [Anthias](https://anthias.screenly.io/) | kostenlos | schlank, für Raspberry Pi | zeigt Bilder, Videos und Webseiten, kein Editor gefunden |

**Folgerung:** Den Wettlauf um die Zahl der Apps nicht aufnehmen. Der Vorteil liegt bei Inhalten, die in ChurchTools schon
gepflegt sind. Zu übernehmen lohnt sich, was Pflegearbeit spart.

<a id="d1"></a>
#### D1 – Folien haben kein Ablaufdatum (mittel, M, belegt)

- **Beleg:** Eine Folie kennt nur Name, Dauer und an/aus ([schema.ts:765](../src/model/schema.ts#L765)). Ein Enddatum
  gibt es nur bei Hinweisen ([schema.ts:724](../src/model/schema.ts#L724)). Yodeck und Xibo bieten es je Inhalt.
- **Auswirkung:** Die Einladung zum Sommerfest läuft weiter, bis jemand daran denkt. Das ist der häufigste Grund, warum
  Infoscreens ungepflegt wirken (Einschätzung, nicht gemessen).
- **Vorschlag:** „Zeigen von … bis …“ je Folie, abgelaufene in der Folienleiste blass anzeigen. Ältere Player kennen das
  Feld nicht und zeigen die Folie weiter; das ist unkritisch.

#### D2 – Keine Sofortmeldung über den ganzen Bildschirm (mittel, M, belegt)

- **Beleg:** Hinweise erscheinen als Band über den Folien. Eine Übersteuerung gibt es nur für Proben.
- **Auswirkung:** „Gottesdienst fällt aus“ oder „Bitte Parkplatz räumen“ geht im Band leicht unter.
- **Vorschlag:** „Jetzt auf allen Bildschirmen zeigen“ mit Text und Endzeit. Bildschirme übernehmen Änderungen heute in
  etwa 20 Sekunden. Für echte Alarme ist das Werkzeug nicht geeignet, und das sollte dabeistehen.

#### D3 – Ein ausgefallener Bildschirm meldet sich nicht (niedrig, S bis M, belegt)

- **Beleg:** Der Ausfall steht nur auf der Kachel im Designer. Ohne eigenen Server kann niemand eine Nachricht auslösen.
- **Vorschlag:** Ausgefallene Bildschirme im Designer auf jeder Seite anzeigen, zum Beispiel als Punkt am Menü.

#### Die 20 vorhandenen Bausteine

| Gruppe | Bausteine | Urteil |
| --- | --- | --- |
| Kern | Terminliste, Nächster Termin, Gemeindekopf, Text, Bild, Uhr | behalten; hier liegt der Hauptnutzen |
| Alleinstellung | Ablauf, Liedblatt, Raumbelegung, Gruppen, Personen, Beiträge | behalten; in den geprüften Werkzeugen nicht gefunden |
| Gestaltung | Fläche, Linie, QR-Code, Galerie, Video | behalten; geringer Pflegeaufwand |
| Ausbaufähig | Countdown | zählt nur bis zum nächsten Termin aus Kalendern; ein festes Datum fehlt |
| Beobachten | Webseite, Social Media | viele Seiten verweigern das Einbetten; „Social Media“ zeigt nur Verweise auf Profile |

Zum Entfernen drängt sich kein Baustein auf. Wie oft jeder benutzt wird, ist nicht bekannt.

#### Mögliche neue Bausteine

| Idee | Empfehlung | Aufwand |
| --- | --- | --- |
| Countdown auf ein festes Datum | ja, als Einstellung am vorhandenen Baustein | S |
| Dienstplan der Woche („Wer hat Dienst?“) | prüfen; nur mit ausdrücklicher Freigabe wegen der Namen | M |
| Wiki-Seite | warten, bis die erbetenen Beispiele vorliegen | M |
| Fortschritt eines Spendenziels, von Hand gepflegt | bei Nachfrage | S |
| YouTube und Vimeo | zurückgestellt lassen (Issue #131); Aufruf an Dritte | M |
| Wetter, Losung, Geburtstage, Nachrichten | weiter nicht; die Gründe im Plan gelten noch (fremder Dienst, Lizenz, Datenschutz) | – |

### 3.5 Grundsatzentscheidungen

| Entscheidung | Heute anders? | Lohnt der Umstieg? |
| --- | --- | --- |
| Erweiterung in ChurchTools ohne eigenen Server | Nein. Keine Kosten, kein Datenabfluss, Rechte aus ChurchTools. | Nein. Der Preis sind Abfragen im Takt und keine Benachrichtigungen. |
| Speicher im KV-Store von ChurchTools | Nein, es gibt keinen anderen. Die Zwischenschicht erlaubt einen späteren Wechsel. | Nein. |
| Designer und Player in einem Bündel (1.567 KB, gepackt 476 KB) | Ja, zwei Einstiege. Ein Fernseher lädt heute den ganzen Editor mit. | Später, zusammen mit B1: Der Player ließe sich dann für ältere Browser bauen, der Editor nicht. |
| Abfragen je Gerät im Sekundentakt | Ja, von Anfang an ein gemeinsamer Takt mit Rücksicht auf das Limit. | Ja, in kleinen Schritten (C2). |
| Vue, TypeScript, Vite | Nein. | Nein. |
| Plan und Archiv als große Dateien | Ja, offene Punkte als Issues und kurze Entscheidungsnotizen. | Ja, schrittweise (T2). |
| Sehr häufige Releases (139 Tags in drei Monaten) | Ja, gebündelt. Jede Gemeinde muss von Hand hochladen und Rechte aktualisieren. | Ja, etwa alle zwei Wochen, dazu Fehlerbehebungen. |

## 4. Was gut ist und bleiben soll

- **Der Player:** wartet nach Fehlern länger, beachtet `429`, zeigt bei Ausfall den letzten Stand, lädt nachts nur neu,
  wenn die Seite erreichbar ist.
- **Schutz der Daten:** tolerant lesen, streng schreiben; ältere Versionen überschreiben keine neueren Daten; Entwürfe
  sind für Geräte unsichtbar; Konflikte werden erklärt.
- **Sicherheit:** kein `v-html`, eingebettete Seiten nur über https und abgeschottet, kein Token im Bündel (der Build
  prüft das), Release mit getrennten Rechten und fest verankerten Actions.
- **Datenschutz:** von sich aus keine Aufrufe an Dritte, Namen und Bilder erst nach Freigabe.
- **Die erfundene Gemeinde und der nächtliche Klicktest:** eine gute Grundlage für T1.
- **Anwenderdoku:** verständlich, mit Bildern, nach Rollen getrennt, einschließlich Ausfall und verlorenem Gerät.
- **Kaum Duplikate, kaum toter Code** trotz hohem Tempo.

## 5. Maßnahmenplan

**Sofort**

1. C1: Stand vor dem Veröffentlichen festhalten, mit Test (S).
2. C2, erster Teil: Handyseiten warten nach `429` und pausieren im Hintergrund (S).
3. B1, erster Teil: Mindest-Browser in die Anleitung, Hinweis statt leerer Seite (S).

**Als Nächstes**

4. T1: Klicktest in Kurzform bei jedem Pull Request, danach fünf feste Abläufe (M).
5. C3 und C6: falsche Uhr und Darstellungsfehler auf der Kachel zeigen (S).
6. C4 und C5: Abrufe ordnen, übersprungene Bausteine melden (S).
7. D1: Zeitraum je Folie (M).
8. C2, zweiter Teil: langsamerer Lesemodus, gemeinsamer Takt (M).
9. T2: `AGENTS.md` und `Plan.md` kürzen und berichtigen (M).
10. T3 bis T7, B4 und C8 in einem Aufräum-Schritt (S).

**Später**

11. B2: letzte Fassung wiederherstellen (M).
12. D2 und der Countdown auf ein festes Datum (M und S).
13. B3: Einrichtung mit selbst prüfender Liste (M).
14. Eigener Einstieg für den Player, falls ältere Fernseher unterstützt werden sollen (L).
15. C7: große Dateien bei Gelegenheit aufteilen (L).

**Bewusst nicht**

- Eigener Server, anderer Speicher oder anderes Framework.
- Wetter, Nachrichten und Social Feeds; ein App-Katalog wie bei den großen Anbietern.
- Wiedergabeberichte: für Werbekunden gedacht, für Gemeinden ohne Nutzen.
- Token aus der Adresszeile (B6) und bedingtes Schreiben (C9), solange ChurchTools nichts Besseres anbietet.

## 6. Was nicht geprüft oder getestet wurde

- **Kein Zugriff auf Test- oder Produktivinstanz.** Die rund 330 Browsertests gegen die Testinstanz liefen nicht, ebenso
  wenig `ct:check` und die Aufnahme der Doku-Bilder. Acht Unit-Tests wurden übersprungen, weil Aufzeichnungen fehlen.
- **Kein echtes Gerät:** weder Smart-TV noch Raspberry Pi, Presenter oder Touch-Bildschirm. B1 beruht auf Angaben der
  Hersteller und dem gebauten Bündel.
- **Keine Lastprobe:** C2 ist gerechnet, das Limit wurde nicht ausgelöst.
- **C4 und die Wirkung von C6** sind nicht nachgestellt.
- **Keine Beobachtung echter Nutzer.** Die Abläufe wurden anhand von Anleitung und Code durchgegangen, die Einrichtung nicht
  praktisch ausgeführt.
- **Barrierefreiheit** wurde nicht eigens geprüft.
- **Zugangsdaten:** Eine Mustersuche in den versionierten Dateien und nach Login-Tokens in der Historie blieb ohne Treffer.
  Sie ersetzt keinen vollständigen Scan. Die lokale `.env` ist nicht versioniert und wurde nicht gelesen.
- **Mitbewerber:** nur über Suchergebnisse verglichen, kein Produkt ausprobiert.
- **Nicht vollständig gelesen:** Plan-Archiv, `Befunde.md`, Teile der großen Vue-Dateien und einzelne Bausteine.
