# ChurchTools Infoscreen Designer

[![Release](https://img.shields.io/github/v/release/wirsindcgks/churchtools-infoscreen)](https://github.com/wirsindcgks/churchtools-infoscreen/releases)
[![Veröffentlicht](https://img.shields.io/github/release-date/wirsindcgks/churchtools-infoscreen?label=ver%C3%B6ffentlicht)](CHANGELOG.md)
[![Getestet mit ChurchTools 3.140.2](https://img.shields.io/badge/ChurchTools-getestet_3.140.2-2b6cb0)](#stand)
[![Prüfung](https://img.shields.io/github/actions/workflow/status/wirsindcgks/churchtools-infoscreen/ci.yml?branch=main&label=Pr%C3%BCfung)](https://github.com/wirsindcgks/churchtools-infoscreen/actions/workflows/ci.yml)
[![Lizenz: GPL v3](https://img.shields.io/github/license/wirsindcgks/churchtools-infoscreen)](LICENSE)
[![Mit KI entwickelt](https://img.shields.io/badge/mit_KI_entwickelt-Claude_Code-8A2BE2)](AGENTS.md)

Mit dem Infoscreen Designer gestaltet eure Gemeinde die Bildschirme im Foyer selbst – im Browser, direkt in
[ChurchTools](https://church.tools) und ohne Programmierkenntnisse. Termine, Gruppen und Räume kommen live aus
ChurchTools. Ein Fernseher mit Kiosk-Browser zeigt das Ergebnis.

![Der Editor: Folien, Bausteine, Bildfläche und Inspektor](docs/bilder/editor.png)

## Was ihr damit macht

- **Folien gestalten wie in einem Folien-Editor:** Text, Bilder, Uhr, Countdown, QR-Code, Galerie, Video und mehr
  per Drag and drop, Text direkt auf der Folie, mit Finger oder Maus. Die Vorschau zeigt genau das, was der Fernseher
  zeigt – auch am Handy und auf dem Tablet.
- **Ausprobieren ohne Risiko:** Der Editor sichert jede Änderung als Entwurf; die Fernseher zeigen sie erst nach
  „Veröffentlichen".
- **Inhalte aus ChurchTools zeigen, immer aktuell:** Termine als Liste oder als Karten (auf Wunsch mit Ort, Raum und Diensten),
  den nächsten Termin, Gruppen mit Treffzeit und QR-Code zur Anmeldung, Personen, aktuelle Beiträge und die Raumbelegung.
- **Gottesdienst begleiten:** Ablauf mit Restzeit für die Bühne und Liedtexte mit Akkorden, von den Musikern am Handy gesteuert.
- **Wechseln nach Plan:** Mehrere Folien laufen als Präsentation. Zeitpläne schalten um, etwa „30 Minuten vor dem
  Gottesdienst die Begrüßung". Hinweise und Laufschrift liegen über allen Folien und verschwinden zur eingestellten
  Zeit von selbst.
- **Mehrere Bildschirme:** quer oder hochkant, jeder unter einer festen Adresse. Die Startseite zeigt, was jeder
  Bildschirm gerade zeigt und ob er online ist.
- **Einheitliches Aussehen:** Farben, Schriften und Darstellung der Termine legt ihr einmal für alle Bildschirme fest,
  Bilder lädt ihr einmal in die Mediathek. Einen Seitenkopf baut ihr einmal als Vorlage – ändert ihr ihn, ändern sich
  alle Folien mit.

Mehr Bilder zeigt [**Der Designer in Bildern**](docs/Funktionen.md).

## Was ihr braucht

- eine ChurchTools-Instanz, auf der **Extensions (Custom Modules)** freigeschaltet sind,
- einen Administrator, der das Modul einmal einrichtet,
- für jeden Bildschirm einen Raspberry Pi oder Mini-PC mit aktuellem Browser im Kiosk-Modus (der eingebaute Browser
  eines Smart-TVs ist oft zu alt).

## Loslegen

1. **Paket laden:** das ZIP unter [Releases](https://github.com/wirsindcgks/churchtools-infoscreen/releases)
   herunterladen.
2. **Hochladen:** in der Extension-Verwaltung von ChurchTools.
3. **Einrichten:** Ein Assistent legt die Gruppen für Gestalter und Geräte samt Rechten an – mit einem Knopf.
4. **Gestalten:** Folien bauen, Präsentation und Bildschirm zusammenstellen, die Adresse des Bildschirms im Kiosk-Browser
   des Fernsehers eintragen.

Probiert es bitte **zuerst in einer Test- oder Demo-Instanz** aus und nicht direkt in eurer produktiven Umgebung:
Der Assistent legt Gruppen und Rechte an.

Die Anleitungen:

- **[Onboarding](docs/Onboarding.md)** – der Einstieg je Rolle: Administrator, Gestalter, Gerät.
- **[Für Musiker](docs/Musiker.md)** – das Liedblatt vom Handy oder Tablet steuern und mitlesen, in einfachen Worten; zum Weitergeben an die Band.
- **[Einrichtung für Administratoren](docs/Einrichtung.md)** – Installation, Rechte, Geräte-Benutzer, Kiosk-Browser,
  Updates und Datenschutz.
- **[Hintergründe für Administratoren](docs/Administration.md)** – zum Nachschlagen: Personen, Sicherheitslevel, Musiker,
  Liedblatt-Dateien, gesperrte Rechte.
- **[Rechte-Übersicht](docs/Rechte.md)** – wer welche Rechte braucht, als Tabelle.
- **[Wenn ChurchTools ausfällt](docs/Ausfall.md)** – was der Fernseher dann zeigt, als Ablauf.

## Datenschutz

- **Kein Aufruf an Dritte:** Schriften, auch eigene, liegen auf eurer Instanz. Ausnahme sind Webseiten, die ihr selbst einbettet.
- **Der Fernseher darf nur lesen**, mit einem eigenen Konto. Er schreibt nur sein Lebenszeichen, das die Startseite als „online"
  zeigt.
- **Seine Adresse enthält einen Login-Token.** Behandelt sie wie ein Passwort; ein Passwortwechsel macht sie ungültig.
- **Namen erscheinen nur nach Freigabe:** Dienste und Personen gibt ein Administrator frei, Gruppen und Beiträge zeigt der
  Designer nur, wenn sie in ChurchTools öffentlich sind.

Ausführlich: [Was öffentlich ist](docs/Einrichtung.md#was-öffentlich-ist--datenschutz).

## Stand

Die aktuelle Version steht unter [Releases](https://github.com/wirsindcgks/churchtools-infoscreen/releases). Bei uns
laufen damit seit dem 6. Oktober 2026 zwei Fernseher im Foyer; getestet ist es auf ChurchTools 3.140.2. Änderungen je
Version stehen im [Changelog](CHANGELOG.md), was als Nächstes kommt, in [`Plan.md`](Plan.md). Fehler und Wünsche gerne im
[Issue-Tracker](https://github.com/wirsindcgks/churchtools-infoscreen/issues).

## Mitentwickeln

Vue 3, TypeScript, Vite, Vitest, Playwright. Wie die lokale Umgebung eingerichtet, gestartet und getestet wird,
steht in [`LocalTests.md`](LocalTests.md); die Arbeitsregeln für Mitwirkende und KI-Agenten in
[`AGENTS.md`](AGENTS.md). Die Messungen an ChurchTools, auf die sich der Bau stützt, stehen in
[`Befunde.md`](Befunde.md).

## Kein Bezug zum Hersteller

Dieses Projekt ist eine unabhängige Entwicklung von Anwendern und steht in keiner Verbindung zur ChurchTools
Innovation GmbH. Es wird von ihr weder herausgegeben noch betrieben, unterstützt, geprüft oder freigegeben.
„ChurchTools" und zugehörige Namen und Zeichen gehören ihren jeweiligen Inhabern und werden hier allein zur
Beschreibung der Schnittstelle verwendet, mit der diese Extension arbeitet. Für Fragen ist der Hersteller-Support
nicht zuständig; sie gehören in den [Issue-Tracker](https://github.com/wirsindcgks/churchtools-infoscreen/issues)
dieses Repositorys.

## Lizenz

© 2026 Tobias N. für CG Kraichgau-Stromberg e. V.

[GPL-3.0-or-later](LICENSE). Die mitgelieferten Schriften stehen unter der SIL Open Font License; ihre Lizenztexte
liegen dem Paket bei, ebenso die der gebündelten Bibliotheken (`licenses/THIRD-PARTY-NOTICES.txt`).
