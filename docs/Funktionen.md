# Der Infoscreen Designer in Bildern

Was der Designer kann – für Gemeinden, die überlegen, ob er zu ihnen passt, und für alle, die ihn neu kennenlernen.
Loslegen: [Onboarding](Onboarding.md). Im Designer erklärt das türkise „?“ jede Einstellung.

**Alle Bilder zeigen eine erfundene „Gemeinde am Markt"** – nichts davon stammt aus einer echten ChurchTools-Instanz.

## So hängt alles zusammen

```mermaid
flowchart LR
    Z["Zeitplan<br>wann was läuft"] --> B["Bildschirm<br>ein Fernseher"]
    P["Präsentation"] --> Z
    F["Folien"] --> P
    BS["Bausteine<br>Text, Bild, Termine …"] --> F
    V["Vorlagen"] -.-> F
    H["Hinweise<br>Band über allen Folien"] -.-> P
    D["Design<br>Farben, Schrift"] -.-> F
```

Ein **Bildschirm** (ein Fernseher) zeigt eine **Präsentation** aus **Folien**, jede Folie besteht aus **Bausteinen**, ein
**Zeitplan** bestimmt die Zeiten. **Design**, **Vorlagen** und **Hinweise** gelten für viele Folien zugleich.

## Die Bildschirme

Jeder Fernseher ist eine Kachel mit seinem aktuellen Bild und der Angabe **„online"**. Ein Klick öffnet die laufende
Präsentation im Editor; Adresse und Zeitplan stecken im Menü „…". Läuft gerade eine
Probe vom Handy, steht auch das auf der Kachel. Geht die Uhr des Geräts falsch oder hat
ein Baustein einen Fehler, sagt sie es ebenfalls. Auch wenn
ihm Rechte für die Events in „Ablauf“ oder „Liedblatt“ fehlen, steht es dort.

Hat ein Bildschirm Touch, eine Maus oder einen Presenter, kann ein Administrator das Blättern von Hand einschalten
([Bedienung am Gerät](Administration.md#bedienung-am-gerät)).

![Startseite: zwei Bildschirme als Kacheln, quer und hochkant, jeweils mit der laufenden Folie](bilder/startseite.png)

## Der Editor

Folien gestalten wie in einem Folienprogramm: links die Folien, oben „+ Baustein", in der Mitte die Bildfläche, rechts die
Einstellungen. Ziehen, skalieren, drehen, ausrichten, kopieren und rückgängig machen gehen; beim Ziehen zeigt die
Bildfläche Abstände und rastet ein. Über dem gewählten Baustein steht ein **Kurzmenü** mit dem Wichtigsten, ein
**Doppelklick** führt zum Inhalt (Text schreibt man direkt auf der Folie).

Hat sich in ChurchTools gerade etwas geändert, holt **„⋯“ → „Daten neu laden“** es in den Editor. Neu hier? Eine kurze
**Einführung** zeigt die wichtigsten Stellen.

![Editor mit einer Terminliste als Karten, darüber das Kurzmenü mit den Kalendern](bilder/editor.png)

**Gestalten:** Bilder lassen sich zuschneiden, abdunkeln und mit runden Ecken und Schatten versehen, Text bekommt
Schatten oder eine farbige Hinterlegung. Farben kommen aus der Palette der Gemeinde.

![Editor mit einer gestalteten Folie: ein Bild mit runden Ecken, Schatten und abgedunkeltem Ton, darauf ein Text mit Schatten und Hinterlegung, daneben eine gedrehte gelbe Fläche mit ihrem Drehgriff](bilder/gestalten.png)

**Mehrere Bausteine** wählt man mit Umschalt-Klick oder Auswahlrahmen, richtet sie gemeinsam aus, verteilt sie
gleichmäßig oder **gruppiert** sie. Ist kein Baustein gewählt, zeigt die rechte Seite die Einstellungen der Folie und der ganzen
Präsentation; die Liste „Bausteine“ erreicht auch Verdecktes.

![Editor mit allen fünf Bausteinen einer Folie gewählt: darüber das Kurzmenü „5 Bausteine" mit offenem „Ausrichten"](bilder/mehrere.png)

**Aufteilung:** Eine Folie lässt sich in Bereiche gliedern – halb und halb oder zwei Drittel zu einem Drittel, auf
Wunsch mit Kopf- und Fußzeile. Ein Baustein in einem Bereich füllt ihn genau aus und wandert mit, wenn sich die
Aufteilung ändert.

## Die Bausteine

Zwanzig Bausteine stehen unter „+ Baustein" zur Wahl, jeder mit einem Satz, was er zeigt:

| Gruppe | Bausteine |
| --- | --- |
| Gestalten | Text, Bild, Fläche, Linie, QR-Code, Uhr, Countdown |
| Termine aus ChurchTools | Terminliste, Nächster Termin, Ablauf, Liedblatt |
| Mehr aus ChurchTools | Gruppen, Personen, Beiträge, Raumbelegung, Gemeindekopf mit Logo |
| Medien und mehr | Galerie, Video, Webseite, Social Media |

In Listen lässt sich unter „Schrift“ neben der Größe auch die der **Nebenangaben** wählen: Uhrzeit, Ort und Untertitel
klein, normal oder groß. In der Besucherübersicht und bei „Nächster Termin“ hat der **Ort** eine eigene Größe.

Bausteine mit mehreren Seiten – etwa eine lange Terminliste – wechseln von selbst; ein dünner **Fortschritt** zeigt, wann
die nächste Seite kommt.

### Termine

Termine kommen live aus den **öffentlichen Kalendern** von ChurchTools; einzelne interne Kalender kann ein
Administrator freigeben. Die **Terminliste** zeigt sie als Zeilen, als Karten oder als **Besucherübersicht** fürs Foyer
– mit dem Raum, in den man gehen muss. Auf Wunsch stehen am Termin die gebuchten **Räume** und die **Dienste**
(„Predigt: Anna Beispiel"); Dienste erscheinen nur nach Freigabe durch einen Administrator. Termine mit bestimmten Tags,
etwa „Intern", lassen sich ausblenden.

Soll vor und nach dem Gottesdienst schon der nächste Termin zu sehen sein, lässt sich einstellen, dass laufende und bald
beginnende Termine ausgelassen werden.

![Terminliste mit Besucherübersicht, rechts Raum oder Ort](bilder/terminliste-besucher.png)

### Ablauf

Zeigt während des Gottesdienstes, **was gerade dran ist und was danach kommt**, live aus dem Ablaufplan von ChurchTools. Dazu
die Restzeit und auf Wunsch die Verspätung.

- **„Nativ“** sieht aus wie die Live-Ansicht von ChurchTools.
- **„Kacheln“** ist für die Bühne: große Restzeit und ein Rahmen, der von Grün über Gelb nach Rot wechselt.

Ist gerade kein Event, nennt der Baustein das **nächste Event** aus deinen gewählten Kalendern.

Notizen, Namen der Eingeteilten, Tonart und Tempo der Lieder lassen sich zuschalten. **Alles davon ist auf dem Bildschirm für
alle sichtbar.** Mehr dazu: [Ablauf](Administration.md#ablauf).

### Liedblatt

Zeigt der Band den **Text des laufenden Liedes**, mit **Akkorden über der Silbe**. Das Lied kommt aus dem Ablaufplan oder, in der
Probe, vom Handy der Musiker.

- **Weiterschalten:** Die Musiker wählen den Liedteil am Handy ([Für Musiker](Musiker.md)); bis dahin steht der erste
  Teil da. Ohne Handysteuerung im Baustein „Nach Zeit blättern“ einschalten.
- **Zeilen je Teil:** Unter „Darstellung“ legst du fest, wie viele Zeilen höchstens auf einmal stehen (1–8). Weniger
  Zeilen heißt größere Schrift, dafür schalten die Musiker öfter weiter.
- **Schriftgröße:** Unter „Schrift“ wählst du „Automatisch“ (so groß wie möglich, höchstens doppelt so groß wie die
  „Größe“, im ganzen Lied gleich) oder „Feste Größe“ (dein Wert gilt).
- **Es fehlt der Text oder es fehlen Akkorde?** Beides kommt aus einer Datei am Lied in ChurchTools. Welche es sein muss, steht in
  [Liedblatt: die Datei](Administration.md#liedblatt-die-datei).

![Editor mit dem Baustein „Ablauf“ als Kacheln über dem Baustein „Liedblatt“: der Liedtext „Segenslied“ mit den Akkorden über den Silben](bilder/liedblatt.png)

Liedtexte zu zeigen fällt unter die **CCLI-Lizenz** der Gemeinde. Copyright und Lizenznummer unten bitte nicht verdecken.

### Gruppen

Die Gruppen der Gemeinde direkt aus einer **Gruppen-Homepage** von ChurchTools – mit Bild, Termin, freien Plätzen,
auf Wunsch der Leitung und einem **QR-Code zum Anmelden**. Gezeigt wird nur, was die Homepage ohnehin öffentlich zeigt.

![Editor mit dem Baustein „Gruppen": zwei Karten nebeneinander, rechts die Schalter für jede Angabe](bilder/gruppen.png)

### Personen

Ansprechpartner als **Karten** oder als **Liste**, mit Name, Bild und Rolle. Die Personen kommen aus einer Gruppe, die ein
Administrator freigegeben hat, oder aus „Infoscreen-People“, falls angelegt.

- **„Angaben“** bestimmt, was unter dem Namen steht und in welcher Reihenfolge. Die **Stecknadel** heftet eine Angabe rechts oben
  an, etwa eine Zimmernummer.
- **Weitere Angaben** wie Funktion, Büro oder Telefon erscheinen zur Wahl, wenn ein Administrator sie
  [eingerichtet hat](Administration.md#personen-auf-den-bildschirmen).
- Wähle nur, was die Personen im Foyer sehen lassen wollen.

### Beiträge

Die neuesten Beiträge öffentlicher Gruppen, mit Bild und Text so formatiert wie in ChurchTools. Welche Angaben
erscheinen, wählt man je Baustein. Tabellen im Text erscheinen als Tabelle; ihre Spalten teilen sich die Breite.

![Editor mit dem Baustein „Beiträge": ein Beitrag mit Bild links und Text rechts](bilder/beitraege.png)

### Raumbelegung

„Was ist heute im Saal los?" – die Buchungen der Räume als Übersicht oder als **Türschild** mit „Jetzt" und „Danach".
Buchungstitel lassen sich je Raum ausblenden; dann steht dort „Belegt".

![Editor mit dem Baustein „Raumbelegung": die Übersicht dreier Räume mit ihren Buchungen](bilder/raumbelegung.png)

### Galerie und Video

Die **Galerie** zeigt Bilder nacheinander, mit Übergängen und auf Wunsch langsamem Zoom. Das **Video** läuft als
Schleife (MP4, bis 128 MB), auf Wunsch mit Ton. Beides liegt auf dem Gerät und läuft auch ohne Netz.

![Editor mit dem Baustein „Galerie": rechts die Liste der Bilder mit Reihenfolge, Dauer und Übergang](bilder/galerie.png)

### Social Media und Webseite

**Social Media** zeigt die Profile der Gemeinde mit dem Zeichen der Plattform – man fügt nur den Link ein. Die
**Webseite** bettet eine fremde Seite ein, etwa eine Karte oder Umfrage.

## Vorlagen

Was auf vielen Folien gleich aussehen soll – etwa ein Seitenkopf mit Gemeindename und Uhr –, baut ihr einmal als
**Vorlage** und setzt sie auf beliebig viele Folien. Ändert ihr die Vorlage, ändern sich alle Folien mit, sofort und
ohne „Veröffentlichen". Soll eine Folie abweichen, löst man die Vorlage dort.

**Anlegen:** Bausteine wählen, im Kurzmenü „⋯" → **„Als Vorlage speichern …"**. Danach steht sie unter „+ Baustein"
im Abschnitt „Vorlagen". **Bearbeiten:** Doppelklick auf die Vorlage oder auf der Seite „Design".

![Editor im Bearbeiten-Modus einer Vorlage: oben die Leiste „Vorlage Seitenkopf – auf 1 Folie" mit „Abbrechen" und „Fertig"](bilder/vorlage.png)

## Entwurf und Veröffentlichen

```mermaid
flowchart LR
    E["Bearbeiten"] -->|"sichert von selbst"| EN["Entwurf"]
    EN -->|"Vorschau"| VS["Vollbild,<br>wie am Fernseher"]
    EN -->|"Veröffentlichen"| FS["Fernseher<br>nach etwa 20 Sekunden"]
```

Ausprobieren ist gefahrlos: Alles ist zunächst **Entwurf**, die Fernseher zeigen weiter den veröffentlichten Stand. Die
**Vorschau** zeigt den Entwurf wie am Fernseher, erst **„Veröffentlichen"** bringt ihn dorthin. Der Entwurf gehört der
Präsentation, nicht der Person: Wer sie als Nächstes öffnet, arbeitet daran weiter.

**Etwas Falsches veröffentlicht?** Im Editor unter **„…“ → „Vorherige Fassung laden“** holt ihr den Stand vor dem letzten
Veröffentlichen zurück. Seht ihn euch an und klickt dann auf „Veröffentlichen“ – erst dann ändern sich die Fernseher.
„Rückgängig“ führt zurück. Was noch nicht veröffentlicht war, wird dabei ersetzt.

![Vollbild-Vorschau: zwei Gruppen-Karten mit QR-Code, unten ein Hinweisband](bilder/vorschau.png)

**Ist ein Baustein beschädigt,** sagt es der Editor beim Öffnen und nennt die Folie. Legt den Baustein dann neu an.

**Folien mit Anfang und Ende:** Unter **Folie → „Zeigen ab“ und „Zeigen bis“** legt ihr fest, wann eine Folie läuft. Die
Einladung zum Sommerfest verschwindet dann von selbst; in der Folienleiste steht sie blass als „abgelaufen“.

**Entfernte Folien** werden beim Veröffentlichen gelöscht, wenn keine andere Präsentation und kein Entwurf sie enthält; eben
erst gespeicherte bei einem späteren Veröffentlichen. Solange der Editor offen ist, holt „Rückgängig“ sie zurück.

## Präsentationen

Eine Präsentation kann auf mehreren Bildschirmen laufen. Beim Duplizieren entstehen eigene Folien oder auf Wunsch
verknüpfte, die sich gemeinsam ändern. Auf Wunsch zeigt ein Fortschrittsbalken, wie lange die Folie noch steht.

**Weiterschalten.** Unter **Präsentation → Weiterschalten** legst du fest, wie es von Folie zu Folie geht:

- **Nach Zeit** – jede Folie steht so lange wie ihre Anzeigedauer.
- **Nach Zeit, Klicks greifen ein** – wie oben, ein Klick schaltet aber sofort weiter.
- **Per Klick** – die Folie bleibt stehen, bis jemand weiterschaltet.

Klicks kommen vom Handy ([Für Musiker](Musiker.md#präsentation-per-klick)) oder von einem Presenter. Sie wirken nur auf
Bildschirmen, die ein Administrator dafür [freigegeben hat](Einrichtung.md#musiker-steuern-das-liedblatt).

![Präsentationen als Kacheln mit Format, Zahl der Folien und den Bildschirmen, die sie zeigen](bilder/playlists.png)

### Präsentation einbetten

Sollen etwa Termine und Spendeninformation vor und nach dem Gottesdienst laufen, aber nur einmal gepflegt werden, legt ihr
sie als **Hauptteil** an und **bettet** ihn in die Schleifen davor und danach **ein**. Jede Schleife hat eigene Folien
dazu, etwa „Herzlich willkommen" oder „Einladung zum Stehcafé". Neue Folien im Hauptteil erscheinen in beiden.

```mermaid
flowchart LR
    H["Hauptteil<br>Termine, Spenden"]
    V["Vor dem Gottesdienst<br>Willkommen + Hauptteil"]
    N["Nach dem Gottesdienst<br>Hauptteil + Stehcafé"]
    H -->|"eingebettet"| V
    H -->|"eingebettet"| N
```

**So geht es:** In der Schleife unter „Neue Folie" **„Präsentation einbetten …"** wählen, den Hauptteil anklicken und
„Einbetten". Er steht als **ein Eintrag** in der Folienliste und lässt sich verschieben oder wieder entfernen.

**Gut zu wissen:**

- **Bearbeitet wird nur im Hauptteil** („Bearbeiten" am Eintrag). Was dort veröffentlicht wird, läuft sofort in jeder Schleife
  mit.
- Eine Präsentation bettet **höchstens eine** andere ein, und diese darf selbst nichts einbetten. Beide haben **dasselbe
  Format**.
- **Fortschrittsbalken und Hinweisband** kommen von der äußeren Präsentation. Ausgeschaltete Folien bleiben aus.
- **Löschen** lässt sich der Hauptteil erst, wenn ihn keine Präsentation mehr einbettet. Wo er läuft, steht auf seiner Karte.

## Zeitpläne

Welche Präsentation ein Bildschirm wann zeigt: **nach Uhrzeit** („sonntags 9–12 Uhr") oder **rund um Termine** („30 Minuten
vor Beginn"). Passt keine Regel, läuft die Standard-Präsentation. Eine **Zeitleiste über sieben Tage** zeigt, was wann läuft.

- **Über Mitternacht:** „samstags 22:00–02:00“ endet am Sonntag um 2 Uhr.
- **Nach dem Gottesdienst:** Mit **„Ende des Ablaufs“** wechselt der Bildschirm, sobald der letzte Punkt im Ablaufplan vorbei
  ist, spätestens nach der eingestellten Zeit.
- **Schwarzer Bildschirm:** eine Präsentation mit einer schwarzen Folie anlegen.

![Zeitpläne: je Bildschirm eine Kachel mit Vorschau, Zeitleiste über sieben Tage und den Regeln](bilder/zeitplaene.png)

## Hinweise

Ein Band über allen Folien, als Laufschrift oder stehend – etwa „Heute Parkplatz gesperrt". Es verschwindet zur
eingestellten Zeit von selbst; eine Zeitleiste zeigt, wann es auf welchem Fernseher steht.

![Seite „Hinweise": Kacheln mit Vorschau des Bands, Zeitleiste über sieben Tage und den Bildschirmen](bilder/hinweise.png)

Für alles, was sofort alle sehen sollen, gibt es die **Sofortmeldung**: „Gottesdienst fällt heute aus" füllt nach etwa
20 Sekunden den ganzen Bildschirm, als **Dringend** (rot) oder als **Information** in deinen Farben. Du wählst die
Bildschirme und wie lange sie steht, höchstens 24 Stunden; dann verschwindet sie von selbst. Ändern und beenden kannst du
sie auf derselben Seite. Dort, auf der Startseite und unter „Zeitpläne“ siehst du, ob sie auf den Bildschirmen angekommen ist. Die „Steuerung“ am
Handy sagt, bis wann sie über der Präsentation steht. Für
Notfälle ist sie nicht gedacht: Ohne Netz kommt sie nicht an.

## Mediathek

Bilder und Videos einmal hochladen und überall verwenden. Unter jeder Datei steht, wo sie läuft; „Unbenutzt" hilft
beim Aufräumen, und vor dem Löschen warnt die Mediathek, wenn eine Datei noch verwendet wird – auch in einem Entwurf
oder einer Vorlage.

![Mediathek mit Suche, Filtern und der Angabe, wo ein Bild verwendet wird](bilder/mediathek.png)

## Design

Einmal für alle Bildschirme: Farben, Ecken, Schrift und die Darstellung der Termine, mit Vorschau. Dazu eine
**Farbpalette** mit den Farben der Gemeinde und **eigene Schriften** – etwa die Hausschrift, als Datei oder aus einem Link.

![Design: Einstellungen links, Vorschau rechts](bilder/design.png)

## Verlauf

Die Seite **„Verlauf"** zeigt für die letzten 30 Tage, wer wann was veröffentlicht, angelegt oder gelöscht hat,
eingrenzbar nach Person und Bereich.

## Am Handy und auf dem Tablet

Die Folie bleibt im Blick, Einstellungen öffnen sich als Blatt von unten, zwei Finger zoomen. Ein Baustein bewegt sich
erst, wenn man ihn angetippt hat, damit ein Wisch nichts verschiebt.

<img src="bilder/handy.png" alt="Editor am Handy: die Folie mit einer gewählten Terminliste, darunter die Zeile des Bausteins und die Folienzeile" width="320">

## Am Fernseher

Dort gibt es nichts zu bedienen: Der Fernseher meldet sich selbst an, übernimmt Änderungen nach etwa 20 Sekunden,
zeigt bei einem Netzausfall den letzten Stand und lädt jede Nacht neu. Was er tut, wenn ChurchTools nicht erreichbar
ist, zeigt [Wenn ChurchTools ausfällt](Ausfall.md).
