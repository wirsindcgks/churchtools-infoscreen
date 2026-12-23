# Infoscreen Designer einrichten

Diese Anleitung führt dich als **ChurchTools-Administrator** von der Installation bis zum Fernseher im Foyer. Rechne mit
etwa einer halben Stunde, den Fernseher nicht mitgezählt. Die Kurzfassung je Rolle steht im [Onboarding](Onboarding.md),
alle Rechte in der [Rechte-Übersicht](Rechte.md).

> **Kein Produkt der ChurchTools Innovation GmbH.** Der Infoscreen Designer ist eine unabhängige Entwicklung von
> Anwendern. Fragen gehören in den [Issue-Tracker](https://github.com/wirsindcgks/churchtools-infoscreen/issues),
> nicht an den ChurchTools-Support.

## Auf einen Blick

| Schritt | Wo |
| --- | --- |
| [1. Extension installieren](#1-extension-installieren) | Extension-Verwaltung von ChurchTools |
| [2. Dir selbst die Modulrechte geben](#2-dir-selbst-die-modulrechte-geben) | Rechteverwaltung |
| [3. Den Designer einmal öffnen](#3-den-designer-einmal-öffnen) | Menü „Infoscreen Designer" |
| [4. Gruppen und Rechte anlegen lassen](#4-gruppen-und-rechte-anlegen-lassen) | Designer → Einstellungen |
| [5. Gestalter aufnehmen](#5-gestalter-aufnehmen) | Gruppe „Infoscreen-Designer" |
| [6. Geräte-Benutzer anlegen](#6-geräte-benutzer-anlegen) | Personen, Gruppe „Infoscreen-Devices" |
| [7. Den Fernseher einrichten](#7-den-fernseher-einrichten) | Designer → Einstellungen, dann am Gerät |

**Drei Rollen:** Der **Administrator** richtet ein und legt die Bildschirme an. **Gestalter** (Gruppe
„Infoscreen-Designer") gestalten, was die Bildschirme zeigen. Das **Gerät** (Gruppe „Infoscreen-Devices") zeigt
einen Bildschirm an und darf nur lesen.

```mermaid
flowchart LR
    A["Administrator"] -->|"richtet ein,<br>legt Bildschirme an"| D["Infoscreen Designer<br>in ChurchTools"]
    G["Gestalter<br>Gruppe „Infoscreen-Designer“"] -->|"gestaltet Folien,<br>veröffentlicht"| D
    K["Öffentliche Kalender,<br>Räume, Bilder"] --> F
    D -->|"Bildschirm"| F["Fernseher<br>Gruppe „Infoscreen-Devices“<br>nur lesen"]
```

### Voraussetzungen

- **Extensions müssen für eure Instanz freigeschaltet sein.** Fehlt die Extension-Verwaltung aus Schritt 1, bei
  ChurchTools anfragen.
- **Ein Administrator-Konto**, das Berechtigungen und Gruppen verwalten darf. Fehlende Rechte nennt die
  Einstellungsseite ([Einzelheiten](Rechte.md#churchtools-selbst--nur-für-administratoren)).
- **Pro Fernseher ein Gerät mit Browser**, das dauerhaft im Vollbild eine Webseite zeigt, etwa ein Raspberry Pi,
  ein Mini-PC oder ein Smart-TV mit Kiosk-Browser.

---

## 1. Extension installieren

1. Das neueste `churchtools-infoscreen-vX.Y.Z.zip` von der
   [Release-Seite](https://github.com/wirsindcgks/churchtools-infoscreen/releases) herunterladen. **Nicht entpacken.**
2. In ChurchTools die Extension-Verwaltung öffnen: `https://<eure-instanz>.church.tools/custom/modules/overview`.
3. **„Erweiterung hinzufügen"** und ausfüllen:

   | Feld | Eintrag |
   | --- | --- |
   | Name | `Infoscreen Designer` |
   | Kürzel | **exakt** `infoscreen-designer` – mit Bindestrich, alles klein |
   | Beschreibung | frei, etwa `Gestaltung und Ausspielung der Infoscreens` (Pflichtfeld) |
   | Im Menü anzeigen | Haken lassen |
   | ZIP-Datei | das heruntergeladene ZIP |

   **Das Kürzel muss stimmen** – sonst öffnet der Menüpunkt nur eine weiße Seite.

Danach ist die Extension installiert, aber **noch für niemanden sichtbar, auch nicht für dich**. Das ist richtig so:
Administratorrechte schließen die Rechte an einer Extension nicht ein.

## 2. Dir selbst die Modulrechte geben

Am besten über die Rolle einer Gruppe, in der die Administratoren schon sind
([Academy: globale Berechtigung vergeben](https://churchtools.academy/de/help/rechteverwaltung/berechtigungen-vergeben/wie-vergebe-ich-eine-globale-berechtigung/)):

1. **Rechteverwaltung** → Reiter **Gruppen** → eure Administratoren-Gruppe.
2. Bei deiner Rolle auf **Bearbeiten**.
3. **„Infoscreen Designer"** aufklappen und so einstellen:

   | Berechtigung | Einstellung |
   | --- | --- |
   | „Infoscreen Designer" sehen | ✓ |
   | Kategorien sehen | ✓, „alle" |
   | Kategorien erstellen | ✓ |
   | Kategorien bearbeiten, Kategorien löschen | kein Haken |
   | Daten in Kategorie sehen, erstellen, bearbeiten, löschen | ✓, „alle" |

4. **Speichern.** Die Gruppe muss den Status **„aktiv"** haben.

## 3. Den Designer einmal öffnen

Oben im Menü steht jetzt **„Infoscreen Designer"** (sonst Seite neu laden). Beim ersten Öffnen legt der Designer seine
Datenablage in ChurchTools an.

## 4. Gruppen und Rechte anlegen lassen

Ein Assistent im Designer legt die Gruppen für Gestalter und Geräte samt allen Rechten an:

1. **Einstellungen → Räume:** prüfen, welche Ressourcentypen als Raum gelten. Gibt es bei euch den Typ „Raum", ist
   er vorgewählt. Sonst die passenden Typen ankreuzen und **„Speichern"**.
2. **Einstellungen → Gruppen und Rechte**, Karte **„Automatisch einrichten"**.
3. Den **Gruppentyp** wählen – vorgewählt ist „Merkmal". Nimm einen Typ, der seinen Rollen selbst wenig Rechte gibt:
   Gestalter und Fernseher bekämen sie mit
   ([Academy: Gruppentypen](https://churchtools.academy/de/help/app/rund-ums-gruppenmodul/37-was-sind-gruppentypen-und-wofur-kann-ich-sie-benutzen/)).
4. **„Gruppen und Rechte anlegen"** klicken.

Es entstehen die Gruppen **„Infoscreen-Designer"** (Gestalter) und **„Infoscreen-Devices"** (Fernseher) sowie der
Wiki-Bereich **„Infoscreen"** für die Bilder der Mediathek. **„Infoscreen-People"** für den Baustein „Personen“ legst
du nur auf Wunsch an ([unten](#personen-auf-den-bildschirmen)). Was welche Gruppe darf, steht unter „Was genau
passiert" auf der Seite und in der [Rechte-Übersicht](Rechte.md).

**Bildschirme anlegen:** auf der Startseite des Designers **„+ Bildschirm erstellen"**, je Fernseher einer. Name und
Overscan änderst du später über **„…"** an der Kachel.

### Gut zu wissen

- **Fernseher zeigen nur öffentliche Kalender**, also solche, die man in ChurchTools ohne Anmeldung sieht
  (Berechtigungen → Benutzer → „Öffentlicher Benutzer" → Kalender). Einen neuen öffentlichen Kalender kann ein
  Gestalter sofort benutzen.
- **Interne Kalender freigeben:** Unter **Einstellungen → Interne Kalender für Bildschirme** schaltest du einzelne
  nicht öffentliche Kalender frei. **Wer die Adresse eines Fernsehers kennt, kann einen freigegebenen Kalender ganz
  lesen** – gib nur frei, was im Foyer stehen darf. Intern markierte Termine zeigt der Fernseher nie.
- **„Rechte aktualisieren"** (Einstellungen → Gruppen und Rechte) brauchst du, wenn ein Bildschirm neue Räume zeigt,
  wenn du interne Kalender oder Raumtypen änderst und nach einem Update. Eine Vorschau zeigt vorher, was dazukommt
  und was wegfällt, denn der Knopf nimmt auch Rechte zurück, die kein Bildschirm mehr braucht. Entzogene Rechte
  wirken in ChurchTools noch bis zu einer Dreiviertelstunde nach
  ([Einzelheiten](Rechte.md#was-rechte-aktualisieren-zurücknimmt)).
- **Liedblätter:** Zeigt eine Folie den Baustein „Liedblatt", gibt „Rechte aktualisieren" der Gerätegruppe das Recht,
  die Lieder **aller** Song-Kategorien zu sehen. Sonst bleiben die Liedblätter leer, und die Seite warnt. Liedtexte zu
  zeigen, fällt unter die CCLI-Lizenz der Gemeinde ([Einzelheiten](Rechte.md#lieder--für-den-baustein-liedblatt)).
- **Gruppen und Wiki-Bereich darfst du umbenennen**; der Designer erkennt sie weiter.
- **Eigene Gruppen statt der automatischen?** Weiter unten auf derselben Seite lassen sich vorhandene Gruppen wählen.
  Die Seite prüft, was ihnen fehlt, ändert aber nichts.
- **Zurücknehmen:** „Automatische Einrichtung rückgängig machen", siehe
  [Den Designer wieder entfernen](#den-designer-wieder-entfernen).

### Personen auf den Bildschirmen

Der Baustein **„Personen“** zeigt Karten mit Name, Bild und ausgewählten Angaben, etwa Ansprechpartner im Foyer oder
Zimmernummern auf einer Freizeit. Er zeigt die Mitglieder **vorhandener Gruppen, die ein Administrator freigegeben
hat** ([siehe unten](#eine-vorhandene-gruppe-zeigen)), oder einer **eigenen Gruppe „Infoscreen-People"**:

- **Eigene Gruppe auf Wunsch:** Unter **Einstellungen → Personen auf Bildschirmen** gibt es **„Eigene Gruppe
  „Infoscreen-People" anlegen lassen"**, sobald der Assistent die Gruppen des Infoscreens eingerichtet hat. Die Geräte
  werden dort **automatisch Mitglied**, ein Recht an der Standardrolle gilt so für alle Geräte, ohne Aufnehmen von Hand.
  Nach einer Vorschau legt der Assistent nur diese Gruppe an, gibt der Gerätegruppe das Recht auf sie, nimmt die Geräte
  auf und schaltet die Beiträge ab. Bestehende Rollen, Rechte und fremde Gruppen bleiben unberührt, ebenso eine schon
  vorhandene Gruppe „Infoscreen-People" (ältere Einrichtung).
- **Wer in der Gruppe ist, darf erscheinen.** Die Mitgliedschaft ist die Freigabe: Nimm nur Personen auf, die damit
  einverstanden sind. Der Baustein kann nach der **Rolle** in der Gruppe auswählen (etwa nur „Leiter").
- **Angaben** kommen aus **Mitgliedsfeldern der Gruppe** (in ChurchTools: Gruppe → Einstellungen → Mitgliedsfelder,
  etwa „Funktion“, „Büro“; Werte je Mitglied eintragen). Der Fernseher sieht Felder **bis Sicherheitsstufe 1**,
  höhere bleiben verborgen. Die Stufe ist dein Regler.
- **In der eigenen Gruppe müssen die Geräte Mitglied sein**, sonst bleiben die Mitgliedsfelder leer. Beim Anlegen
  werden die vorhandenen Konten der Gerätegruppe aufgenommen. Ein **neues Gerätekonto** gehört in
  „Infoscreen-Devices" **und** in „Infoscreen-People"; **„Rechte aktualisieren"** holt beides nach und aktualisiert
  die Liste. Als Karten erscheinen die Geräte nicht: Der Assistent merkt sich ihre Konten in den Einstellungen.
- **Name, Bild und Rolle** sieht das Gerät über „Gruppe inkl. ihrer Gruppenmitglieder sehen“ für genau diese Gruppe,
  die **Mitgliedsfelder** über „Gruppenmitgliedsfelder sehen“ an der Standardrolle der Gruppe. Das zweite Recht gibt
  der **Administrator** in ChurchTools auf der Sicherheitsstufe der gewünschten Felder, nicht der Assistent. Es gilt
  für **alle Mitglieder dieser Rolle**: Was dort an Mitgliedsfeldern bis zu dieser Stufe steht, ist für den Bildschirm
  bestimmt. Fehlt es, bleiben die Felder leer; die Prüfung der Gerätegruppe nennt das als Hinweis, nicht als Warnung.
- **E-Mail-Adressen und andere Kontaktdaten zeigt der Baustein nur, wenn du sie ausdrücklich freischaltest**
  ([Personenfelder freischalten](#personenfelder-freischalten)). Gib dem Gerät sonst weder „Personendaten sehen“ noch
  „Gruppenmitglieder sehen“: Beide geben schon in der ersten Sicherheitsstufe die E-Mail-Adresse frei, und wer die
  Adresse eines Fernsehers kennt, liest sie mit. Die Prüfung warnt davor.
- **Beiträge sind in „Infoscreen-Devices“ und „Infoscreen-People“ abgeschaltet**, weil die Konten dort sonst Beiträge
  schreiben dürften. Der Assistent schaltet sie bei der Einrichtung und beim Anlegen der eigenen Gruppe ab; bei einer
  älteren Einrichtung holt „Rechte aktualisieren“ das nach (die Vorschau nennt es). Er fasst nur Gruppen an, die er
  angelegt hat, eigene nie. Die Lebenszeichen und der Baustein „Beiträge“ brauchen diese Gruppen nicht.

#### Personenfelder freischalten

Außer Mitgliedsfeldern kann der Baustein Angaben aus dem **Personenprofil** zeigen: Telefon geschäftlich, Telefon
privat, Handy, E-Mail, PLZ, Ort, Spitzname, eigene Felder der Gemeinde und mehr. Möglich ist jedes aktive, sichtbare
Personenfeld vom Typ Text, Kommentar, Datum, Zahl oder Kontrollkästchen, das ChurchTools nennt (Auswahlfelder noch
nicht; vom Geburtstag nur Tag und Monat, nie das Jahr). Das schaltet ein Administrator frei:

1. In ChurchTools auf der **niedrigsten Sicherheitsstufe**, in der die gewünschten Felder liegen, entweder der
   **Gerätegruppe** „Personendaten sehen“ geben (gilt für alle Personen, die das Gerät sieht) oder, enger, der
   **Rolle des Gerätekontos in der gezeigten Gruppe** das gruppeninterne „Gruppenmitglieder sehen“ (gilt nur für deren
   Mitglieder; das Gerät ist dort Mitglied oder erbt das Recht über eine Obergruppe). Die Stufen sind je Gemeinde frei
   und bauen aufeinander auf: Wer eine Stufe sieht, sieht die darunter mit. Der Infoscreen vergibt diese Rechte nicht.
   Der Designer bietet ein Feld nur an, wenn jedes Gerät es in jeder gezeigten Gruppe sieht („Infoscreen-People“ und
   die freigegebenen Gruppen); das kleinste Gerät und die kleinste Gruppe bestimmen die Reichweite.
2. **Einstellungen → Personen auf Bildschirmen**, Abschnitt **„Personenfelder"**: Der Designer zeigt, bis zu welcher
   Sicherheitsstufe die Geräte sehen, und listet die Personenfelder, die ChurchTools nennt. Ankreuzen lässt sich nur
   ein Feld in dieser Reichweite. Von selbst freigegeben ist es damit nicht: Dein Haken ist die zweite Schranke, die der
   Administrator bewusst setzt. Ein Feld in höherer Stufe ist ausgegraut und nennt die nötige Stufe
   („Sicherheitsstufe … – sehen die Geräte nicht“). Die Stufen liest der Designer bei jedem Aufruf frisch aus
   ChurchTools.
3. **Speichern** fragt vorher zurück, denn das ist eine Entscheidung zum Datenschutz.
4. Im Designer wählt der Baustein unter **„Personenfelder"** aus den freigeschalteten; die Reihenfolge der Auswahl ist
   die Reihenfolge auf der Karte. Nimmst du ein Feld hier zurück, verschwindet es sofort vom Fernseher, auch wenn ein
   Baustein es noch gewählt hat.

**Datenschutz:** ChurchTools gibt Personendaten einem Gerät nur als **ganze Sicherheitsstufe** frei, nicht je Feld. Die
Auswahl je Feld macht allein der Infoscreen: Technisch kann das Gerät mit „Personendaten sehen“ oder
„Gruppenmitglieder sehen“ **alle Felder bis zu seiner Stufe** lesen, auch E-Mail, Telefon und Geburtsdatum der Personen
in den freigegebenen Gruppen und in „Infoscreen-People“, und das kann auch jeder, der die Adresse eines Fernsehers
kennt. Der Baustein zeigt nur die angekreuzten Felder. Stimme die Freigabe mit der Gemeindeleitung und den
betroffenen Personen ab. Eine Gemeinde kann die Stufe eines Feldes in ChurchTools ändern (Verwaltung der
Personenfelder); rutscht es dadurch in die Reichweite des Geräts, liest es nach der Freischaltung mit. Prüfe die Stufen
deshalb nach Änderungen dort. Die Prüfung der Gerätegruppe weist auf freigeschaltete Personenfelder hin und warnt bei
zu weit reichenden oder unpassenden Rechten ([Einzelheiten](Rechte.md#personen--für-den-baustein-personen)).

#### Eine vorhandene Gruppe zeigen

Ein Baustein kann auch eine **vorhandene Gruppe** zeigen, etwa die Mitarbeitergruppe:

1. **Einstellungen → Personen auf Bildschirmen**: Gruppe wählen (das Feld lässt sich durchsuchen), **Speichern**.
2. Beim Speichern gibt der Assistent der **Gerätegruppe** das Recht „Gruppe inkl. ihrer Gruppenmitglieder sehen" für
   diese Gruppe. Die Gruppe selbst bleibt unberührt: keine Mitgliedschaft, keine Rechte, keine Beitragseinstellung.
   Nimmst du die Freigabe zurück, fällt das Recht wieder weg. Klappt der Rechte-Teil einmal nicht, bleibt die
   Freigabe gespeichert, und „Rechte aktualisieren" (Einstellungen → Gruppen und Rechte) holt ihn nach.
3. Im Designer wählt der Baustein unter **„Gruppe"** die freigegebene Gruppe. Rollen und Angaben gehören zur
   gewählten Gruppe; beim Wechsel setzt der Designer sie zurück.

Der Fernseher zeigt dann **Name, Bild und Rolle** der Mitglieder. Eine nicht freigegebene Gruppe liest er nicht; der
Baustein sagt „Gruppe ist nicht für Bildschirme freigegeben".

**Mitgliedsfelder** brauchen auch hier das gruppeninterne Recht „Gruppenmitgliedsfelder sehen" auf der Stufe der Felder.
Dafür gibt es zwei Wege:

- **Über eine Obergruppe**, praktisch, wenn mehrere Gruppen unter einer gemeinsamen Gruppe hängen, und unberührt
  von automatischen Gruppen:
  - Das Gerätekonto in die Obergruppe aufnehmen. In den Untergruppen muss es nicht Mitglied sein.
  - Dort unter Berechtigungen → **„Berechtigung für die Untergruppen"** die Zahl der Ebenen wählen (mindestens „Eine
    Ebene von Untergruppen", bei „Keine Ebenen" wirkt das Recht nicht).
  - Für die Rolle des Gerätekontos „Gruppenmitgliedsfelder sehen" auf die Stufe der Felder setzen.
  - **Achtung:** In der Obergruppe selbst bekommt das Gerät alles, was der Gruppentyp seiner Rolle vorgibt, beim Typ
    „Dienst" etwa „Gruppenmitglieder sehen" und damit die E-Mail-Adressen der Mitglieder der Obergruppe. Wähle eine
    Obergruppe und Rolle ohne dieses Recht; die Prüfung der Gerätegruppe warnt davor.
- **Als Mitglied der Gruppe selbst:** Nimm das Gerät von Hand auf und vergib das Recht an der Rolle des Gerätekontos
  in dieser Gruppe; auch hier gilt es für die [ganze Rolle](#personen-auf-den-bildschirmen). Eine **automatische
  Gruppe** mit „Aus Gruppe entfernen" wirft von Hand aufgenommene Mitglieder, auch das Gerät, beim nächsten Lauf wieder
  hinaus. Nimm dann „Infoscreen-Devices" als Oder-Bedingung in den Filter auf, so wird das Gerät von selbst Mitglied.

### Musiker steuern das Liedblatt

Zeigt ein Bildschirm den Baustein „Liedblatt", können die Musiker auf dem Handy den gezeigten Liedteil wählen (Strophe,
Refrain …); der Tipp gilt für alle Bildschirme des Termins. Dafür gibt es die Gruppe **„Infoscreen-Musiker"**, die du
nur auf Wunsch anlegst.

Ohne Tipp zeigt das Liedblatt den ersten Teil des Liedes. Für Gemeinden ohne Handysteuerung gibt es im Baustein den
Schalter **„Nach Zeit blättern"**: Dann steht der ganze Text in Spalten, und das Liedblatt blättert nach der Dauer des
Liedes.

**Zwei Arten von Gruppen.** Die Rechte hat allein „Infoscreen-Musiker", die der Assistent anlegt. Deine
**Bandgruppen** (etwa „Lobpreisteam") bleiben, wie sie sind, und bekommen keine Rechte: Sie liefern nur die Mitglieder.
Wer in einer gewählten Bandgruppe ist, wird über die **automatische Mitgliedschaft** von ChurchTools Teilnehmer von
„Infoscreen-Musiker".

```mermaid
flowchart LR
    A["Lobpreisteam"] -->|Mitglieder| M["Infoscreen-Musiker"]
    B["Band"] -->|Mitglieder| M
    M -->|Rechte| S["Handyseite „Steuerung“"]
```

1. **Einstellungen → Musiker** (die Karte lässt sich erst öffnen, wenn eine Folie ein Liedblatt enthält).
2. Unter **„Mitglieder übernehmen aus"** die Bandgruppen wählen.
3. **„Musikergruppe anlegen"**: Nach einer Vorschau legt der Assistent „Infoscreen-Musiker" mit ihren Rechten an
   ([Rechte](Rechte.md#musiker--für-die-handysteuerung)), schreibt die Regel der automatischen Mitgliedschaft, schaltet
   sie auf „Automatische Ausführung aktiv" und gleicht einmal ab. Danach nennt die Seite, wer in der Gruppe ist.
4. **„Rechte aktualisieren"** (Einstellungen → Gruppen und Rechte), damit die Fernseher die Steuerung lesen und die
   Lieder sehen. Ein Punkt an „Einstellungen" heißt, dass das noch zu tun ist.
5. Die Seite zeigt die **Adresse der Handyseite** zum Kopieren (`…/ccm/infoscreen-designer/steuerung`). Die Musiker
   öffnen sie auf dem Handy, angemeldet in ChurchTools, oder tippen im Menü auf „Infoscreen Designer" und landen
   direkt dort. Wer auch in der Designer-Gruppe ist, landet im Designer und wechselt mit **„Steuerung"** unten in der
   Seitenleiste zur Handyseite und mit dem Pfeil oben links zurück. Die Handyseite zeigt oben ein **Band** (siehe
   [Funktionen](Funktionen.md#präsentationen)); ohne freigegebenen Bildschirm führt sie den Gottesdienst nach Ablauf.
   Zum Weitergeben gibt es eine kurze Anleitung: [Für Musiker](Musiker.md).

   <img src="bilder/steuerung.png" alt="Handyseite „Steuerung“: oben der Name „Bühne“ und das Band „Gottesdienst“, darunter das laufende Lied mit den Teil-Knöpfen, der Teil „Refrain“ ist angetippt, unten „Zurück“ und „Vor“" width="320">

In ChurchTools siehst du das Ergebnis an der Gruppe „Infoscreen-Musiker" unter **Einstellungen → Automatische
Mitgliedschaft**: Filter „Mitgliedschaft in einer Gruppe" mit deinen Bandgruppen, dazu „Person ist nicht archiviert" und
„Person ist nicht verstorben".

**Proben vom Handy freigeben.** Auf der Seite „Musiker" wählst du unter **„Bildschirme für Proben"**, welche Bildschirme
die Musiker für eine Probe überschreiben dürfen, und unter **„Präsentationen für Proben"**, welche Präsentationen sie
dafür wählen dürfen.

- Zur Wahl stehen nur Präsentationen mit einem Liedblatt der Quelle „Probe"; eine noch nicht freigegebene nennt die
  Seite in einem Hinweis.
- Der Bildschirm folgt einer Probe nur, wenn die Präsentation so ein Liedblatt hat. Verliert eine freigegebene
  Präsentation es (oder wird sie umgebaut), bleibt er bei seinem Zeitplan, und die Kachel in der Übersicht zeigt keine
  Probe.

**Klicksteuerung freigeben.** Unter **„Bildschirme für die Klicksteuerung"** wählst du die Bildschirme, auf denen die
Musiker Präsentationen mit „Per Klick" oder „Nach Zeit, Klicks greifen ein" vom Handy aus weiterschalten (Einstellung
im Editor unter „Präsentation → Weiterschalten").

**Für Proben und Klicksteuerung gilt:**

- Die Musiker sehen weder Bildschirme noch Präsentationen, deshalb schreibt die Seite beim „Speichern" eine Liste mit
  den Namen in die Kategorie „Steuerung". Danach auf „Rechte aktualisieren" tippen: Fernseher lesen dann „Steuerung"
  (bei Proben auch die Gestalter), und die Musikergruppe bekommt Leserecht auf die Kategorie „Status"
  ([Einzelheiten](Rechte.md#musiker--für-die-handysteuerung)). „Status" gibt es erst, wenn ein Administrator die
  Startseite geöffnet hat.
- Danach erscheinen die freigegebenen Bildschirme auf der Handyseite im Band.
- **Die Seite hält die Liste aktuell:** Öffnet ein Administrator „Musiker“ und stimmen ein Name oder die Menge der
  freigegebenen Bildschirme und Präsentationen nicht mehr mit der Liste überein (etwa nach einem Umbenennen), schreibt
  die Seite sie neu, nur dann. Eine freigegebene Präsentation ohne Probenblatt bekommt eine Warnung („„Ablauf“ ist
  freigegeben, hat aber kein Probenblatt.“) und fällt aus der Liste.

**Probe am Handy.** Wie die Musiker eine Probe starten, verlängern, beenden und Lieder wählen, steht in
[Für Musiker](Musiker.md#in-der-probe). Dazu:

- Beim Starten wählen sie auch eine der freigegebenen Präsentationen.
- Während der Probe zeigt das Band „Probe“ mit „bis …“ und dem Namen. Verlängern geht bis höchstens vier Stunden ab
  jetzt; läuft die Dauer ab, wechselt der Bildschirm wieder zum Zeitplan.
- Nach dem Beenden dauert der Wechsel wenige Sekunden, bis dahin sagt das Band, dass der Bildschirm wechselt.
- Beginnt vorher eine Terminregel des Zeitplans, endet die Probe von selbst: Der Gottesdienst gewinnt.
- Im Designer zeigt die Kachel des Bildschirms die laufende Probe mit Präsentation, Endzeit und Namen, nach demselben
  Maßstab wie der Fernseher. Anders als die Kachel sieht das Handy nicht, ob ein Gottesdienst die Probe schon beendet
  hat.

**Gut zu wissen:**

- **Was die Musiker sehen dürfen:** Ablauf und Live-Agenda der Kalender, die „Ablauf" und „Liedblatt" zeigen, und
  **alle Song-Kategorien** mit ihren Dateien, so viel wie die Fernseher. Schreiben dürfen sie nur den gewählten
  Liedteil.
- **Mitglieder kommen nur über die Bandgruppen.** Wer von Hand in „Infoscreen-Musiker" aufgenommen wird, fliegt beim
  nächsten Abgleich wieder heraus. Gastmusiker nimmst du deshalb in eine Bandgruppe auf.
- **Neue Bandmitglieder** übernimmt ChurchTools mit seinen geplanten Aufgaben, nicht sofort. Sofort geht es mit
  „Speichern" auf der Seite „Musiker" oder „Einmalig ausführen" an der Gruppe.
- **Bandgruppen ändern:** auf der Seite „Musiker" wählen oder entfernen und „Speichern"; das schreibt die Regel neu und
  gleicht ab.
- **Ohne „Personen verwalten"** in ChurchTools legt der Assistent nur die Gruppe und ihre Rechte an. Die automatische
  Mitgliedschaft richtest du dann selbst ein, wie oben beschrieben (Gruppe → Einstellungen → Automatische
  Mitgliedschaft).
- „Rechte aktualisieren" pflegt die Gruppe mit, „Automatische Einrichtung rückgängig machen" löscht sie mit.

#### Proben

Unter der Woche suchen die Musiker ihr Lied selbst aus, ohne Termin im Ablaufplan. Dafür legst du eine **zweite
Präsentation** an, etwa „Probe", mit einem Baustein **Liedblatt** und stellst dort die **Quelle** auf **„Probe"** (statt
„Ablauf"). Kalender und Liederliste entfallen.

Der **Zeitplan** schaltet um: Die Gottesdienst-Präsentation bleibt die Standardpräsentation, die Probe kommt per Regel
dazu, zum Beispiel eine **Terminregel** auf einen eigenen Kalender „Bandproben" (dann reicht es, die Proben dort
einzutragen) oder eine **Zeitregel** wie „donnerstags 19 bis 22 Uhr".

Solange in der Probe kein Lied gewählt ist, zeigt der Bildschirm **„Kein Lied gewählt"** mit einem **QR-Code**, der die
Handyseite öffnet. Von selbst endet die Wahl eines Liedes nach zwölf Stunden. Die Rechte sind dieselben wie im
Gottesdienst.

## 5. Gestalter aufnehmen

Wer gestalten soll, wird **Mitglied der Gruppe „Infoscreen-Designer"**, die Rolle ist egal. Vergib die Mitgliedschaft
bewusst: Gestalter können im Wiki-Bereich „Infoscreen" auch Bilder löschen. Willst du selbst gestalten, nimm dich
ebenfalls auf.

Fehlt einem Gestalter ein Recht, nennt es die Startseite des Designers.

## 6. Geräte-Benutzer anlegen

Der Fernseher meldet sich mit einem **eigenen ChurchTools-Konto** an. Empfehlung: **ein Konto je Standort**
(„Infoscreen Foyer", „Infoscreen Café") – dann lässt sich ein einzelnes Gerät sperren.

1. **Person anlegen**, etwa „Infoscreen Foyer" – kein echtes Personenkonto. Eine E-Mail-Adresse ist nicht nötig.
2. **Benutzername und Passwort setzen.** **Ein Passwort allein reicht nicht** – ohne Benutzernamen scheitert jede
   Anmeldung mit „Überprüfe Benutzername und Passwort".
3. **Einen Personenstatus mit möglichst wenig Rechten wählen.** Rechte addieren sich: Was der Status erlaubt, darf
   auch jeder, der die Adresse des Fernsehers kennt.
4. **In die Gruppe „Infoscreen-Devices" aufnehmen – in keine weitere**, aus demselben Grund.

**Prüfen:** Unter **Einstellungen → Gruppen und Rechte** die Gruppe „Infoscreen-Devices" wählen. Die Prüfung nennt
nicht öffentliche Kalender und jedes Recht des Kontos, das ein Gerät nicht braucht – samt der Gruppe, von der es kommt.

## 7. Den Fernseher einrichten

### Die Adresse erzeugen

Der Fernseher bekommt eine Adresse, mit der er sich bei jedem Start selbst anmeldet. Eine Anmeldung von Hand im
Browser genügt nicht – ChurchTools meldet nach 24 Stunden ab.

1. **Einstellungen → Adressen der Bildschirme.**
2. Bildschirm wählen, **Benutzername und Passwort des Geräte-Kontos** eingeben, **„Adresse erzeugen"**.
3. **Kopieren** und als **Startseite des Kiosk-Browsers** eintragen.

Daneben öffnet **„Einstellungen des Bildschirms“** für den gewählten Bildschirm dieselben Einstellungen wie „…“ →
„Einstellungen“ an der Kachel: Name, Randausgleich und Bedienung.

**Die Adresse ist ein Schlüssel.** Wer sie hat, sieht ChurchTools ohne Passwort mit den Rechten des Geräte-Kontos.
Trag sie direkt am Gerät ein, statt sie per E-Mail oder Chat zu schicken, und fotografiere sie nicht ab. Ungültig wird
sie, sobald das Passwort des Geräte-Kontos geändert wird.

**Ein Browser, ein Konto:** ChurchTools kennt je Browser nur eine Anmeldung. Zum Ausprobieren am Schreibtisch den
Player deshalb in einem **Inkognito-Fenster** oder eigenen Browserprofil öffnen, nicht neben ChurchTools.

### Einstellungen des Kiosk-Browsers

| Einstellung | Warum |
| --- | --- |
| **Dauerhaftes Browserprofil** – Cookies und Websitedaten nicht löschen | der Fernseher übersteht so Netzausfälle |
| **Beim Start die Adresse öffnen**, im Vollbild | läuft nach einem Stromausfall von selbst wieder an |
| **Bildschirmschoner und Energiesparen aus** | sonst wird das Foyer schwarz |
| **Neu laden, wenn die Seite nicht lädt** – falls möglich | hilft, wenn das Gerät ohne Netz startet |
| **Auflösung 1920 × 1080** (hochkant 1080 × 1920) | andere Seitenverhältnisse bekommen schwarze Ränder |

- **Raspberry Pi:** gut geeignet ist **FullPageOS**; die Startadresse steht in `fullpageos.txt` auf der
  Boot-Partition.
- **Presenter am Gerät:** Soll ein Presenter am Raspberry Pi weiterschalten (Einstellung „Presenter am Gerät“ an der
  Kachel, siehe [Funktionen](Funktionen.md)), muss der Browser im Vordergrund den Fokus haben; ein geöffneter Dialog
  oder ein anderes Fenster schluckt die Tasten.
- **Ton bei Videos:** Chromium braucht die Startoption `--autoplay-policy=no-user-gesture-required`, sonst laufen
  Videos stumm.
- **Schneidet der Fernseher den Rand ab**, an der Kachel unter „…" → „Einstellungen" die **Overscan-Korrektur**
  einstellen.

### Was der Fernseher von selbst tut

- Er übernimmt Änderungen der Gestalter **binnen etwa einer halben Minute**, Termine alle zehn Minuten.
- Er **behält den letzten Stand** und zeigt ihn weiter, wenn Netz oder ChurchTools ausfallen – auch nach einem
  Neustart ([mehr dazu](Ausfall.md)).
- Er **lädt jede Nacht zwischen 3 und 4 Uhr neu** und erneuert dabei seine Anmeldung.
- Er **meldet sich alle fünf Minuten**; die Kachel auf der Startseite zeigt dann „online" oder „nicht online seit …".

## Updates

1. Das neue ZIP von der [Release-Seite](https://github.com/wirsindcgks/churchtools-infoscreen/releases) herunterladen.
2. In der Extension-Verwaltung bei „Infoscreen Designer" auf **Bearbeiten** und das ZIP hochladen.
3. Im Designer **Einstellungen → Gruppen und Rechte → „Rechte aktualisieren"** – neue Fassungen können neue Rechte
   brauchen.

Die Fernseher fragen alle 15 Minuten nach einer neuen Fassung und laden sich dann selbst neu, zeigen sie also nach
spätestens einer Viertelstunde. **Während einer Veranstaltung warten sie damit:** Ein Bildschirm mit „Ablauf“ oder
„Liedblatt“ lädt erst eine Stunde nach dem Ende der Veranstaltung neu, ebenso nach dem Ende einer Probe, die Musiker
vom Handy gewählt haben. Bis dahin steht auf der Bildschirmkarte, dass der Player noch eine ältere Fassung zeigt.
Spätestens das nächtliche Neuladen bringt die neue Fassung. Die installierte Fassung steht unten auf der Übersicht
**Einstellungen**.

**Löschen und neu hochladen ist kein Update** – eine neu installierte Extension beginnt leer.

## Den Designer wieder entfernen

Die Reihenfolge ist wichtig: **erst die Einrichtung, dann die Extension.**

1. **Einstellungen → Gruppen und Rechte → „Automatische Einrichtung rückgängig machen".** Löscht die Gruppen des
   Assistenten. Dafür brauchst du die Modulrechte aus [Schritt 2](#2-dir-selbst-die-modulrechte-geben). Nach dem
   Löschen der Extension wüsste der Designer nicht mehr, welche Gruppen von ihm stammen.
2. **Extension-Verwaltung → „Infoscreen Designer" → Löschen.** Entfernt alle Bildschirme, Folien und Einstellungen.
3. **Wiki-Bereich und Geräte-Benutzer** löscht der Designer nie – sichern, löschen oder behalten entscheidest du.
4. **Die Passwörter der Gerätekonten ändern** (oder die Konten löschen). Sonst bleiben die Adressen der Fernseher
   gültige Schlüssel, auch ohne Designer. Welche Konten das sind, nennt der Dialog aus Punkt 1.

### Was beim Abbau passiert – auf einen Blick

| Was | „Rückgängig machen" | Extension löschen | Danach |
| --- | --- | --- | --- |
| Gruppen, die der Assistent angelegt hat | **gelöscht** | – | weg |
| Gruppen, die du selbst gewählt hast | unberührt | Rechte am Modul entfernt | bleiben |
| Bildschirme, Präsentationen, Folien, Design, Einstellungen | bleiben | **gelöscht** | weg |
| Rechte am Modul, auch an eurer Administratoren-Gruppe | bleiben | **entfernt** | weg |
| Wiki-Bereich „Infoscreen" mit den Bildern | bleibt | bleibt | **von Hand** sichern oder löschen |
| Geräte-Benutzer | bleibt, ohne Gruppe | bleibt | **von Hand** archivieren oder löschen |
| Adressen der Fernseher | bleiben gültig | bleiben gültig | **von Hand**: Passwörter ändern |

## Wenn ein Gerät verloren geht – die Notbremse

1. **Den Geräte-Benutzer aus „Infoscreen-Devices" nehmen** – damit verliert er die Rechte am Designer und an den
   Kalendern.
2. **Sein Passwort ändern** – die Adresse auf dem verlorenen Gerät meldet sich nicht mehr an.
3. Für das Ersatzgerät eine **neue Adresse erzeugen**. Andere Fernseher am selben Konto brauchen ebenfalls eine neue.

Mehr als lesen konnte das Gerät nie.

## Was öffentlich ist – Datenschutz

- **Was auf einem Bildschirm steht, sieht jeder, der vorbeigeht.** Geburtstage, Kontaktdaten und Ähnliches gehören
  nicht darauf.
- **Namen bei Diensten** erscheinen nur für Dienste, die ein Administrator unter **Einstellungen → Dienste auf
  Bildschirmen** freigibt. Stimmt das vorher mit der Gemeindeleitung ab.
- **Buchungstitel der Raumbelegung** lassen sich je Raum abschalten; dann steht dort „Belegt".
- **Bilder der Mediathek sind über ihre Adresse ohne Anmeldung abrufbar.** Lade nichts hoch, was nicht öffentlich
  sein darf.
- **Gruppen und Beiträge** zeigt der Designer nur, soweit ChurchTools sie ohnehin öffentlich zeigt. Namen von
  Leitung und Autoren erscheinen nur, wenn ein Gestalter sie einschaltet.
- **Personen** zeigt der Baustein „Personen“ nur aus freigegebenen Gruppen und aus „Infoscreen-People“: Name, Bild,
  Rolle und die gewählten Mitgliedsfelder ([Einzelheiten](#personen-auf-den-bildschirmen)). **Wer die Adresse eines
  Fernsehers kennt, kann dieselben Angaben der Gruppe auch selbst abrufen**, nicht nur ansehen: Das Konto des Fernsehers
  darf sie lesen. Trage in Mitgliedsfelder nichts ein, was nicht in den Flur gehört, und stelle sie auf
  Sicherheitsstufe 1 nur, wenn sie öffentlich sein dürfen. E-Mail, Telefon und Anschrift erhält das Gerät nie, es sei denn,
  du schaltest [Personenfelder](#personenfelder-freischalten) frei; dann kann jeder mit der Adresse alle Felder bis zur
  freigegebenen Stufe lesen.
- **Eine eingebettete Webseite ist ein Aufruf bei Dritten:** Ihr Betreiber erfährt die Internetadresse des Geräts.
  Bettet nur ein, was ihr auch auf eurer Website einbetten würdet.
- **Schriften kommen von eurer eigenen Instanz**, nicht von einem fremden Dienst.
- **Der Fernseher speichert den letzten Stand** im Browser. Wer ein Gerät weggibt, löscht vorher das Browserprofil.
- **Bilder nur in der Mediathek verwalten:** Wer ein Bild im Wiki löscht, löscht es auch auf den Bildschirmen. Die
  Mediathek warnt davor, das Wiki nicht.

## Wenn etwas nicht klappt

| Was du siehst | Was hilft |
| --- | --- |
| Kein Menüpunkt „Infoscreen Designer" | Modulrechte aus [Schritt 2](#2-dir-selbst-die-modulrechte-geben); die Gruppe muss „aktiv" sein |
| Menüpunkt öffnet eine weiße Seite | Das Kürzel ist nicht `infoscreen-designer`: Extension löschen und mit richtigem Kürzel neu anlegen ([Schritt 1](#1-extension-installieren)) |
| Startseite: „Dir fehlen Rechte …" | Person (aktiv) in „Infoscreen-Designer" aufnehmen; die Liste nennt das fehlende Recht |
| Kein „Einstellungen" im Designer | Einstellungen sind Administratoren vorbehalten |
| Kein „+ Bildschirm erstellen" | auch Administratoren brauchen die „Daten in Kategorie …"-Rechte aus Schritt 2 |
| „Gruppen und Rechte anlegen" bleibt grau | einen Gruppentyp wählen; steht darunter, dass das Recht auf die Kategorie „Einstellungen“ fehlt: „Daten in Kategorie bearbeiten“ aus [Schritt 2](#2-dir-selbst-die-modulrechte-geben) – dasselbe gilt für „Rechte aktualisieren“ und „Rückgängig machen“ |
| „Adresse erzeugen" meldet „Anmeldung fehlgeschlagen" | dem Geräte-Konto fehlt meist der **Benutzername** ([Schritt 6](#6-geräte-benutzer-anlegen)) |
| Fernseher: „… nicht bei ChurchTools angemeldet" | neue Adresse erzeugen – etwa nach einer Passwortänderung |
| Player fragt nach Anmeldung oder zeigt keine Termine | im Inkognito-Fenster oder eigenen Browserprofil öffnen |
| Fernseher: „Es gibt keinen Bildschirm „…"" | Adresse neu kopieren |
| Termine eines Kalenders fehlen | Kalender öffentlich machen oder [intern freigeben](#gut-zu-wissen) |
| Ein Raum fehlt in der Raumbelegung | „Rechte aktualisieren" |
| „Keine Ressource gilt als Raum" | Einstellungen → Räume: passende Typen wählen, dann „Rechte aktualisieren" |
| Platzhalter statt Bild | Das Bild wurde im Wiki gelöscht – ein neues wählen |
| Baustein „Gruppen": „Noch keine Gruppen-Homepage" | in ChurchTools an der Obergruppe: Einstellungen → Allgemein → Außendarstellung → „Gruppenhomepage erstellen" |
| Baustein „Gruppen": eine Gruppe fehlt | an der Gruppe die öffentliche Seite einschalten; sie muss Untergruppe der Obergruppe sein |
| Baustein „Gruppen": keine Leitung | an der Homepage „Leiter anzeigen" einschalten; sonst weniger Gruppen je Seite |
| Mediathek: „Wiki-Bereich … nicht zu finden" | Schritt 4 ausführen; sonst deine Rechte am Wiki-Bereich prüfen |
| Meldung „… Rechte gesperrt …" beim Einrichten oder Aktualisieren | siehe [Gesperrte Rechte](#gesperrte-rechte) |

### Gesperrte Rechte

Weisungsbefugte können einzelne Rechte in ChurchTools sperren. Ein gesperrtes Recht darf dann nur noch eine
weisungsbefugte Person mit „Berechtigungen verwalten“ vergeben oder zurücknehmen; auch der Assistent kann das nicht
umgehen. Muss er ein solches Recht vergeben oder zurücknehmen, sagt er es dir und nennt die Rechte. In dem Fall hat er
**nichts verändert**.

**Wer kann helfen?** Eine weisungsbefugte Person, die auch „Berechtigungen verwalten“ hat. Sie hat zwei Wege:

- das Recht selbst an die Rolle der Infoscreen-Gruppe vergeben, oder
- die Sperre in der Rechteverwaltung unter „Gesperrte Berechtigungen“ aufheben.

Danach den Assistenten noch einmal starten. Weisungsbefugte trägt ein Super-Admin unter System-Einstellungen →
Datenschutz/Sicherheit → Weisungsbefugnis ein.

Gut zu wissen:

- Eine Sperre auf einen einzelnen Kalender gilt nur für diesen. Die übrigen Kalender kann der Assistent weiter vergeben.
- „Rechte aktualisieren“ lässt gesperrte Rechte, die eine Rolle schon hat, unangetastet und läuft damit weiter. Es hält nur an,
  wenn es ein gesperrtes Recht neu vergeben oder zurücknehmen müsste.
- Weisungsbefugte selbst sind von der Sperre nicht betroffen.
