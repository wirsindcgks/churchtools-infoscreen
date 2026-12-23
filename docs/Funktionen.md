# Der Infoscreen Designer in Bildern

Was der Designer kann – für Gemeinden, die überlegen, ob er zu ihnen passt, und für alle, die ihn neu kennenlernen.
Einrichtung: [Einrichtungsanleitung](Einrichtung.md), Arbeiten damit: [Onboarding](Onboarding.md). Im Designer erklärt das
türkise „?“ jede Einstellung.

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
Präsentation im Editor; Adresse und Zeitplan stecken im Menü „…". Während einer Probe vom Handy steht dort **„Probe:
<Präsentation> bis 19:30, von <Name>"**, solange der Fernseher sie zeigt.

Einen Bildschirm mit Touch oder Maus kann ein Administrator unter „…“ → „Einstellungen“ → „Bedienung“ (auch über
**Einstellungen → Adressen der Bildschirme → „Einstellungen des Bildschirms“**) **interaktiv** schalten: Tippen oder Klicken
links blättert zurück, rechts vor; nach der Wartezeit (Vorgabe 30 Sekunden) ohne Eingabe läuft die Präsentation von selbst
weiter. Die Pfeile sind immer sichtbar oder erscheinen erst nach dem ersten Tippen. Hat eine Folie blätternde Bausteine
(Beiträge, Gruppen, Personen, Termine, Räume, Galerie), blättert ein Tippen erst die Seiten (mehrere Bausteine gemeinsam), an der
letzten bzw. ersten Seite die Folie. Bildschirme ohne Eingabegerät bleiben aus.

Unter „Bedienung“ gibt es außerdem **„Presenter am Gerät“**: Ein Presenter (USB oder Bluetooth), der am Gerät dieses
Bildschirms hängt – etwa am Raspberry Pi –, schaltet dort sofort weiter, ohne Umweg übers Handy.

- Bild ab und Pfeil rechts schalten vor, Bild auf und Pfeil links zurück, `b` und der Punkt (die Schwarz-Taste der
  meisten Presenter) legen Schwarz über den Bildschirm.
- Er wirkt nur bei Präsentationen mit „Per Klick“ oder „Klicks greifen ein“ auf einem für die Klicksteuerung
  freigegebenen Bildschirm; bei „Nach Zeit“ geschieht nichts.
- Er schaltet **Folien und die Seiten blätternder Bausteine, nicht die Liedteile** im Ablauf – die wählen die Musiker
  über das Handy (dort geht auch ein Presenter).
- Das Handy zeigt den Klick wie einen eigenen („zuletzt Presenter am Bildschirm, vor 5 s“).

![Startseite: zwei Bildschirme als Kacheln, quer und hochkant, jeweils mit der laufenden Folie](bilder/startseite.png)

## Der Editor

Folien gestalten wie in einem Folienprogramm: links die Folien, oben „+ Baustein", in der Mitte die Bildfläche, rechts die
Einstellungen. Ziehen, skalieren, drehen, ausrichten, kopieren und rückgängig machen gehen; beim Ziehen zeigt die
Bildfläche Abstände und rastet ein. Über dem gewählten Baustein steht ein **Kurzmenü** mit dem Wichtigsten, ein
**Doppelklick** führt zum Inhalt (Text schreibt man direkt auf der Folie).

**„⋯“ → „Daten neu laden“** holt Änderungen aus ChurchTools (Termin, Raum, Gruppe) in Vorschau und Auswahllisten, ohne die
Seite neu zu laden; Entwurf und Auswahl bleiben. Die Adresse des Editors führt zur gewählten Folie, auch nach dem Neuladen
oder als geteilter Link. Neu hier? Eine kurze **Einführung** zeigt die wichtigsten Stellen.

![Editor mit einer Terminliste als Karten, darüber das Kurzmenü mit den Kalendern](bilder/editor.png)

**Gestalten:** Bilder lassen sich zuschneiden, abdunkeln und mit runden Ecken und Schatten versehen, Text bekommt
Schatten oder eine farbige Hinterlegung. Farben kommen aus der Palette der Gemeinde.

![Editor mit einer gestalteten Folie: ein Bild mit runden Ecken, Schatten und abgedunkeltem Ton, darauf ein Text mit Schatten und Hinterlegung, daneben eine gedrehte gelbe Fläche mit ihrem Drehgriff](bilder/gestalten.png)

**Mehrere Bausteine** wählt man mit Umschalt-Klick oder Auswahlrahmen, richtet sie gemeinsam aus, verteilt sie
gleichmäßig oder **gruppiert** sie. Ohne gewählten Baustein zeigt der Inspektor drei Ebenen mit je einer Zwischenzeile:
„Auf der Folie“ (die Liste „Bausteine“ erreicht auch Verdecktes), „Diese Folie“ und „Ganze Präsentation“. Am PC und am
Tablet quer hängen „Folie“ bis „Präsentation“ eingeklappt am unteren Rand, bei jeder Folie am selben Platz; am Handy
folgen sie der Liste.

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

Bausteine mit mehreren Seiten – etwa eine lange Terminliste – wechseln von selbst; ein dünner **Fortschritt** zeigt, wann
die nächste Seite kommt.

### Termine

Termine kommen live aus den **öffentlichen Kalendern** von ChurchTools; einzelne interne Kalender kann ein
Administrator freigeben. Die **Terminliste** zeigt sie als Zeilen, als Karten oder als **Besucherübersicht** fürs Foyer
– mit dem Raum, in den man gehen muss. Auf Wunsch stehen am Termin die gebuchten **Räume** und die **Dienste**
(„Predigt: Anna Beispiel"); Dienste erscheinen nur nach Freigabe durch einen Administrator. Termine mit bestimmten Tags,
etwa „Intern", lassen sich ausblenden.

Um vor und nach dem Gottesdienst schon den nächsten zu zeigen, schaltest du bei **Nächster Termin** „Nachfolgenden Termin
anzeigen“ ein, bei der **Terminliste** „Laufende und bald beginnende Termine auslassen“: Termine, die laufen oder bald
beginnen (einstellbar, vorgegeben 2 Stunden), werden ausgelassen.

![Terminliste mit Besucherübersicht, rechts Raum oder Ort](bilder/terminliste-besucher.png)

### Ablauf

Der Baustein **Ablauf** zeigt während des Gottesdienstes den **aktuellen und den nächsten Programmpunkt** aus der
Live-Agenda von ChurchTools, aufgebaut wie die Live-Ansicht: oben „Jetzt“, darunter „Dann“, rechts der **Countdown** im
Kreis, darunter die **Gesamtzeit** mit der Verspätung (rot, wenn der Gottesdienst hinter dem Plan liegt).

- Er nimmt den heutigen Termin der gewählten Kalender, dessen Ablaufplan gerade läuft, sonst den nächsten; vor dem Beginn
  steht der erste Punkt als „Gleich“.
- Er liest nur; weitergeschaltet wird in ChurchTools oder von außen, etwa aus der Präsentationssoftware.
- Zeitnah nachgefragt wird nur ab einer halben Stunde vor dem Beginn bis eine Stunde nach dem Ende eines Termins.

Neben der Ansicht „Nativ“ (wie oben) gibt es „Kacheln“, eine **Vorschau für die Mitwirkenden auf der Bühne** (Confidence
Monitor), nicht für die Gemeinde:

- „Jetzt“ ist eine große Karte mit **Kachel** (geplante Uhrzeit des Punktes, seine Stelle wie „3 von 5“ oder keine), dem
  Dienst oder „Lied“ als Abzeichen, der Verspätung als Pille und der **Restzeit** als große Ziffern „3:12“ (rot, wenn die
  Zeit um ist) oder als Ring.
- Um die Karte läuft der **Signalrahmen**: grün, ab einer einstellbaren Zahl Minuten vor Schluss („Gelb ab“) gelb,
  überzogen rot.
- Rechts steht „Dann“ mit Uhrzeit, Titel, Dienst und Dauer (in einem schmalen Baustein als Leiste darunter).

Ist der Baustein **schmaler als hoch** (etwa im Viertel der Aufteilung „Drei Viertel“ neben dem Liedblatt), stehen in beiden
Ansichten „Jetzt“ mit Titel, groß die Restzeit und „Dann“ untereinander; die Titel richten sich nach der Breite und werden
getrennt statt abgeschnitten.

Zuschalten lassen sich die **Notiz** des Punktes (Hinweise fürs Team – **für alle sichtbar** auf dem Bildschirm) und die
**Verantwortlichen** (Dienst und Namen der Eingeteilten; unbesetzte Dienste fallen weg). Die **Liedangaben** in „Jetzt“ und
„Dann“ (Tonart, Tempo und das Arrangement, wenn nicht das Standard-Arrangement) sind von Anfang an an. „Dann“ lässt sich
ausblenden.

In der Darstellung „Kacheln“ wählt man unter **Dienstgruppen** Gruppen, deren Notizen aus dem Ablaufplan (etwa für Band oder
Technik) unter dem laufenden Punkt stehen – für alle sichtbar, auch bei Dienstgruppen, die in ChurchTools nicht jeder sehen
darf. Dafür „Rechte aktualisieren“ wählen, außer bei offenen Dienstgruppen („Ohne Berechtigung einsehbar“). Welche Rechte
das Gerät sonst braucht, auch für Zeitplan-Regeln mit „Ende des Ablaufs“ (siehe [Zeitpläne](#zeitpläne)), steht in
[`Rechte.md`](Rechte.md#events-und-ablaufpläne--für-den-baustein-ablauf).

### Liedblatt

Der Baustein **Liedblatt** liest denselben Ablauf wie „Ablauf“ und zeigt den **Text des laufenden Liedes**, mit den
**Akkorden über der Silbe**, wenn die Datei sie enthält. Läuft kein Lied (oder der Gottesdienst noch nicht), steht das
nächste da, überschrieben mit „Als Nächstes“. Der Kopf nennt Titel, Tonart und Tempo; ohne Datei steht „Kein Liedtext
hinterlegt“.

**Die Datei** hängt am Arrangement des Liedes in ChurchTools: eine **ChordPro-Datei** (`.chordpro`, `.cho`, `.chopro`,
`.crd`) mit Akkorden (deutsche Schreibweise mit H und B oder englische), sonst der Liedtext ohne Akkorde aus einer `.sng`-
oder `.txt`-Datei. Weicht die Tonart des Arrangements von der der Datei ab (beide Dur oder beide Moll), werden die Akkorde
**transponiert**.

**Teile und Schriftgröße:**

- Der Baustein zeigt **Teil 1** des Liedes, bis Musiker auf dem Handy weiterschalten.
- Ein Teil mit mehr als vier Zeilen wird in gleich große Stücke geteilt („Refrain (1/2)“, „Refrain (2/2)“), damit die
  Schrift groß bleibt.
- Die Schrift ist für das ganze Lied gleich groß: so, dass sein größter Teil gerade passt – höchstens doppelt so groß wie
  unter „Schrift“ eingestellt, kleiner nur, wenn es nicht anders passt.

**Liedablauf:** Der Baustein liest Kürzel wie „V1, C, V2, C, B, B, C“ (Strophe, Refrain, Bridge, „Pre“, „Intro“, „Tag“, „Schluss“ …) aus der
**Bemerkung am Lied-Punkt** im Ablaufplan, sonst aus der **Beschreibung des Arrangements**. „Weiter“ folgt dann dieser
Reihenfolge samt Wiederholungen; derselbe Teil zweimal hintereinander ist ein Schritt („Bridge 2×“). Teile, die nicht
vorkommen, stehen auf dem Handy unter „Nicht im Ablauf“ zum spontanen Hinspringen.

**Presenter:** Statt zu tippen geht ein **Bluetooth-Presenter** am Handy: Bild ab oder Pfeil rechts wirkt wie „Weiter“,
Bild auf oder Pfeil links wie „Zurück“, auch in der Probe; beim ersten Klick steht „Presenter erkannt“ unter den Knöpfen.
Das Handy muss entsperrt sein und die Seite offen haben (sie hält den Bildschirm an).

**Schalter und Quelle:**

- „Nach Zeit blättern“, für Gemeinden ohne Handysteuerung: Der ganze Text steht in **Spalten** und blättert nach der Dauer
  des Liedes.
- „Akkorde“ blendet die Akkorde aus.
- Die **Quelle** „Probe“ statt „Ablauf“ zeigt das Lied, das die Musiker am Handy ohne Termin frei wählen – für eine eigene
  Probenpräsentation, die sie auch auf einen freigegebenen Bildschirm holen können ([Einrichtung](Einrichtung.md#proben)).
  Vor der ersten Wahl steht ein QR-Code zur Steuerung da.

![Editor mit dem Baustein „Ablauf“ als Kacheln über dem Baustein „Liedblatt“: der Liedtext „Segenslied“ mit den Akkorden über den Silben](bilder/liedblatt.png)

Liedtexte zu zeigen fällt unter die **CCLI-Lizenz** der Gemeinde: Copyright und Lizenznummer stehen deshalb unten auf dem
Baustein und sollten nicht verdeckt werden. Hat das Gerät kein Recht auf die Song-Kategorien, zeigt der Baustein nur den
Kopf ([Rechte](Rechte.md#lieder--für-den-baustein-liedblatt)).

### Gruppen

Die Gruppen der Gemeinde direkt aus einer **Gruppen-Homepage** von ChurchTools – mit Bild, Termin, freien Plätzen,
auf Wunsch der Leitung und einem **QR-Code zum Anmelden**. Gezeigt wird nur, was die Homepage ohnehin öffentlich zeigt.

![Editor mit dem Baustein „Gruppen": zwei Karten nebeneinander, rechts die Schalter für jede Angabe](bilder/gruppen.png)

### Personen

Ansprechpartner als **Karten** mit Name, Bild und Angaben wie Funktion oder Büro, aus den Mitgliedern einer Gruppe, die
ein Administrator freigegeben hat, oder einer eigenen Gruppe **„Infoscreen-People"**. Wer darin ist, darf erscheinen;
Einrichtung, Rechte und Datenschutz stehen
[in der Einrichtungsanleitung](Einrichtung.md#personen-auf-den-bildschirmen).

- Du wählst unter „Gruppe" die Gruppe, dazu Rollen, Sortierung, ob das Bild erscheint, und die **Bildform** (Kreis wie ein
  Profilbild oder Quadrat mit den Ecken der Karte).
- Was unter dem Namen steht, wählst du samt Reihenfolge in **einer** Liste „Angaben“: Rolle, Mitgliedsfelder und
  freigeschaltete Personenfelder, beliebig gemischt. Die **Stecknadel** heftet eine Angabe rechts an: in der Liste am
  rechten Rand der Zeile, auf der Karte rechts oben neben dem Namen (etwa eine Zimmernummer).
- Unter **„Name“** lässt sich der Name aus Feldern zusammensetzen: ein Muster mit Platzhaltern wie `{firstName}`,
  `{lastName}` und dem Schlüssel eines freigeschalteten Personenfelds (etwa `{nickname}`), zum Beispiel „Spitzname
  (Vorname) Nachname“. Eine Schnellwahl bietet die gängigen Muster, „Feld einfügen“ setzt einen Platzhalter an die Stelle
  des Cursors. Ein leeres Feld fällt samt leeren Klammern weg, und steht es vor einer Klammer, verliert diese ihre
  Klammerzeichen – ohne Spitzname heißt es dann einfach „Vorname Nachname“; die Reihenfolge der Personen bleibt nach Vor-
  und Nachname.
- Die **Ansicht** ist Karten (Raster, Spalten und Reihen einstellbar) oder eine **Liste** mit einer Zeile je Person (kleines
  Bild, Name, Angaben), die wie die anderen Listen seitenweise blättert.
- Mitgliedsfelder erscheinen passend zu ihrer Art: Auswahlfelder mit dem Namen der Option, ein angehaktes
  Kontrollkästchen mit dem Namen des Feldes (sonst nichts), Datum und Zahl in deutscher Schreibweise, Datum mit Uhrzeit in
  der Zeit der Gemeinde, Kommentarfelder formatiert (auf der Karte Zeile für Zeile, in der Liste als eine Zeile ohne
  Formatierungszeichen).
- Felder aus dem Personenprofil – etwa E-Mail-Adresse, Telefon, Ort, Spitzname, eigene Felder oder der Geburtstag (nur Tag
  und Monat) – gibt es unter „Angaben“ erst, wenn ein Administrator diese **Personenfelder**
  [freischaltet](Einrichtung.md#personenfelder-freischalten).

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

![Vollbild-Vorschau: zwei Gruppen-Karten mit QR-Code, unten ein Hinweisband](bilder/vorschau.png)

## Präsentationen

Eine Präsentation kann auf mehreren Bildschirmen laufen. Beim Duplizieren entstehen eigene Folien oder auf Wunsch
verknüpfte, die sich gemeinsam ändern. Auf Wunsch zeigt ein Fortschrittsbalken, wie lange die Folie noch steht.

**Weiterschalten.** Im Editor unter **Präsentation → Weiterschalten** legst du fest, wie es von Folie zu Folie geht:

- **Nach Zeit** – jede Folie steht so lange wie ihre Anzeigedauer.
- **Nach Zeit, Klicks greifen ein** – dasselbe, aber ein Klick vom Handy oder von einem Presenter springt sofort weiter;
  danach läuft die Zeit normal weiter.
- **Per Klick** – die Folie bleibt stehen, bis weitergeschaltet wird. Die Anzeigedauer gilt dann nicht (der Wert bleibt
  erhalten), es gibt keinen Fortschrittsbalken, und die Einstellungen dazu sind ausgegraut.

Die Vorschau im Editor läuft bei „Per Klick“ nicht von selbst weiter – mit den Pfeilen schaltest du von Hand. Klicks
wirken nur auf Bildschirmen, die auf der Einstellungsseite „Musiker“ für die Klicksteuerung freigegeben sind (siehe
[Einrichtung](Einrichtung.md)).

**Vom Handy weiterschalten.** Wie die Musiker die Handyseite „Steuerung“ bedienen (Probe, Lied, Folien, Lesemodus,
Presenter), steht in [Für Musiker](Musiker.md). Ergänzend dazu:

**Aufbau.** Die Seite geht vom **Monitor** aus, nicht von einem Bereich. Sie nimmt den ganzen Bildschirm ein, auch über der
Leiste von ChurchTools; der Pfeil oben links führt zurück in den Designer, wenn man von dort kam, sonst zur vorigen Seite
von ChurchTools. Nichts muss gescrollt werden, nur eine lange Liste von Teilen oder Folien rollt in ihrer Karte, die
laufende bleibt sichtbar.

- Im **Kopf** stehen der Zurück-Pfeil (44 × 44), der Name des Bildschirms mit kleinem Fernseher (zu lang, kürzt er mit „…“)
  und das **Auge**, solange die Mitte ein Lied zeigt. Bei mehreren Bildschirmen ist der Name mit kleinem Pfeil der Knopf
  zum Wechseln (die Seite merkt sich den letzten), bei einem steht er nur da.
- Das **Band** darunter ist eine Zeile (zu Langes kürzt mit „…“): etwa „Gottesdienst 10:30“ (Liedblatt mit der Quelle
  „Ablauf“), „Probe bis 19:11 · Anna“ mit „Ändern“, „Präsentation · Name“ (per Klick) oder „Zeitplan · Name“ (läuft nach
  Zeit, die Mitte bleibt leer). Meldet sich der Bildschirm nicht, steht dort „ist er an?“.

**Proben.** „Probe starten“ gibt es nur, wo der Bildschirm für Proben freigegeben ist, und nicht, solange er einen
Gottesdienst zeigt. Der Knopf öffnet ein **Blatt von unten** („Probe auf „Bühne““) mit der Präsentation (nur freigegebene
mit Probenblatt; eine einzige ist schon gewählt), der Dauer (1, 2 oder 3 Stunden, vorgewählt 2), dem Satz „Ein Gottesdienst
laut Zeitplan beendet die Probe.“ und „Probe starten“; „Abbrechen“, ein Tipp daneben oder Esc schließen es. „Ändern“ (oder
ein Tipp aufs Band) öffnet ein zweites Blatt mit **„+1 Std“**, **„+2 Std“** (höchstens vier Stunden ab jetzt) und
**„Beenden“** (zurück zum Zeitplan). Bis der Bildschirm Start, neue Zeit oder Ende übernommen hat, dreht sich im Band ein
Ring („Wechselt zur Probe …“, „Übernimmt die Zeit …“, „Zurück zum Zeitplan …“); meldet er sich eine Minute lang nicht,
steht dort „Reagiert nicht – ist er an?“.

**Die Mitte** zeigt nie zwei Dinge zugleich:

- **Lied im Gottesdienst:** Überschrift „Halleluja · C“, die **„Jetzt“-Zeile** („JETZT · Refrain · 3 von 5“, nur solange ein
  Teil läuft), die Teile als **Kacheln** in zwei Spalten (68 px hoch, der laufende blau und fett), „Danach · nächstes Lied“
  mit **„Weiter“** (wählt dessen ersten Teil) und die ausklappbare Liste **„Alle Lieder“**.
- **Lied in der Probe:** „Titel · Tonart“ und die **Lupe**, die die Suche als Blatt von unten öffnet (dort auch **„Lied
  beenden“**). Mehrere Arrangements stehen als kleine Knöpfe darunter: Das Wort „Arrangement“ fällt weg
  („Standard-Arrangement“ wird „Standard“, „Neues Arrangement“ wird „Neu“, gleiche werden nummeriert), lange Namen kürzen
  mit „…“, die Tonart bleibt ganz. Zeigt der Bildschirm kein Probenblatt, steht dort „Der Bildschirm zeigt kein
  Probenblatt.“.
- Bis zu acht Teile stehen auch auf einem kleinen Handy ohne Rollen. Am Ende steht darunter „Letzter Teil – …“, in der
  Probe „Letzter Teil.“ mit „Lied beenden“.
- **Präsentation per Klick:** „Jetzt“-Zeile („JETZT · Ankündigungen · 3 von 8“, darunter „zuletzt Tobias, vor 12 s“) und
  die **Folienliste** mit Nummer und Name (laufende blau und höher, gespielte blass), die sich zur laufenden Folie rollt.

Der Liedteil gilt je Gottesdienst bzw. für alle Probenmonitore; alle Liedblätter folgen. Ist kein Bildschirm freigegeben,
zeigt die Seite nur die Gottesdienst-Ansicht ohne Band (Termin, Lied, „Danach“).

**Zurück und Vor** stehen unten im Verhältnis 1 : 3. „Vor“ nennt klein, was kommt („Als Nächstes: Strophe 2“, der
Folienname). Ein „Schwarz“ gibt es am Handy nicht; hat der Presenter am Gerät den Bildschirm schwarz geschaltet, sagt das
die „Jetzt“-Zeile, und Vor holt das Bild zurück. Ein Klick kommt nach ein bis zwei Sekunden am Bildschirm an.

**Lesemodus** (seit 0.75.0): Das **Auge** zeigt das laufende Lied zum Mitlesen, Akkorde in der Tonart des Arrangements wie
am Bildschirm. „Zum laufenden Teil“ erscheint, sobald dessen Anfang nicht mehr zu sehen ist. Die Schrift hat acht Stufen
(70 bis 200 %). Hell („Sonne“) ist dunkle Schrift auf Weiß mit Akkorden in dunklem Blau und blassem Band. Nichts
schaltet dort den Bildschirm, auch nicht Suche, Leiste, Band oder Presenter-Tasten. Ohne Textdatei (nur PDF) steht „Für
dieses Lied gibt es keinen Text zum Mitlesen – vielleicht nur als PDF.“ Am Tablet hat die ganze Handyseite mehr Rand
(hochkant etwa 23 px, quer etwa 33 px), die Zeilen bleiben lesbar kurz.

**An den Enden.**

- Nach der letzten Folie beginnt Vor wieder bei der ersten; auf der ersten bewirkt Zurück nichts.
- Ein Lied bleibt dagegen stehen: Am letzten Teil geht Vor nicht zum nächsten Lied, am ersten geht Zurück nicht weiter. Der
  Knopf ist grau wie die anderen ausgegraut (nicht abgedunkeltes Blau), unter den Kacheln steht „Letzter Teil“. Das nächste
  Lied kommt über „Danach“ oder mit dem Ablauf.
- Steht das Lied auf einer Folie einer Präsentation per Klick, führt darunter die Zeile **„Nächste Folie: <Name> ›“** weiter.
- Auf Folien bleiben die Knöpfe bedienbar: Ob ein blätternder Baustein noch eine Seite hat, weiß nur der Bildschirm.

```mermaid
flowchart LR
    B["Bildschirm<br>Player"]
    T["Kategorie „Status“<br>Stand je Bildschirm"]
    K["Kopf und Band<br>Name, Art, Zeilen"]
    M["Mitte<br>Lied oder Folien"]
    L["Leiste<br>Zurück, Vor"]
    S["Kategorie „Steuerung“<br>Wahl und Klick"]
    B -->|"meldet Präsentation, Probe, Liedblatt, Folie"| T
    T -->|"liest alle 3 Sekunden"| K
    K --> M
    M --- L
    L -->|"schreibt"| S
    S -->|"liest jede Sekunde"| B
```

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

In der Folienliste der Schleife unter „Neue Folie" **„Präsentation einbetten …"** wählen, den Hauptteil anklicken und
„Einbetten". Er steht als **ein Eintrag** (Bild der ersten Folie, Name, Folienzahl) hinter der gewählten Folie, ohne
Auswahl am Ende. Du verschiebst ihn am Griff; der Papierkorb entfernt ihn (die Folien bleiben im Hauptteil). Die Vorschau
der ganzen Präsentation spielt seine Folien mit.

**Bearbeitet wird nur im Hauptteil** („Bearbeiten" am Eintrag). Was dort veröffentlicht wird, läuft sofort in jeder Schleife
mit; die Schleifen musst du nicht neu veröffentlichen.

**Die Regeln:**

- Es geht **eine Ebene**: Eine Präsentation, die selbst etwas einbettet, lässt sich nicht einbetten.
- Jede bettet **höchstens eine** andere ein. Ist sie selbst eingebettet, ist „Präsentation einbetten …" ausgegraut (mit
  Hinweis, warum).
- Der Hauptteil hat **dasselbe Format** wie die Schleife.
- **Ausgeschaltete Folien** bleiben auch eingebettet aus.
- **Fortschrittsbalken und Hinweisband** kommen von der äußeren Präsentation; der Balken zählt alle gezeigten Folien.

**Wo der Hauptteil läuft:** Auf der Seite „Präsentationen" zeigt seine Karte „Eingebettet in …" und bei den Bildschirmen
auch die, auf denen er über eine Schleife läuft. **Löschen** lässt er sich erst, wenn ihn keine Präsentation mehr
einbettet. Im **Verlauf** steht beim Veröffentlichen, wenn eine Präsentation eingebettet oder ihre Einbettung entfernt
wurde. Wer eine Schleife **dupliziert**, bekommt die Einbettung mit.

## Zeitpläne

Welche Präsentation ein Bildschirm wann zeigt: nach Uhrzeit („sonntags 9–12 Uhr") oder rund um Termine („30 Minuten
vor Beginn"). Eine Regel nach Uhrzeit darf über Mitternacht laufen: „samstags 22:00–02:00“ endet am Sonntag um 2 Uhr,
„bis 00:00“ um Mitternacht (auch „bis 23:59“ meint Mitternacht). Eine **Zeitleiste über sieben Tage** zeigt, was wann läuft.

Eine Regel rund um Termine kann statt mit „Beginn“ oder „Ende“ mit dem **Ende des Ablaufs** enden (Vorlage „Bis
Ablaufende“): Der Bildschirm wechselt nach dem Gottesdienst, sobald im Ablaufplan der letzte Punkt mit Dauer abgelaufen
ist – spätestens nach der eingestellten Zeit (Puffer) nach dem Ende des Termins. Danach läuft die nächste Regel oder die
Standard-Präsentation; „schwarz“ ist eine Präsentation mit einer schwarzen Folie. Die Vorschau im Dialog rechnet mit
dem Ende des Termins.

![Zeitpläne: je Bildschirm eine Kachel mit Vorschau, Zeitleiste über sieben Tage und den Regeln](bilder/zeitplaene.png)

## Hinweise

Ein Band über allen Folien, als Laufschrift oder stehend – etwa „Heute Parkplatz gesperrt". Es verschwindet zur
eingestellten Zeit von selbst; eine Zeitleiste zeigt, wann es auf welchem Fernseher steht.

![Seite „Hinweise": Kacheln mit Vorschau des Bands, Zeitleiste über sieben Tage und den Bildschirmen](bilder/hinweise.png)

## Mediathek

Bilder und Videos einmal hochladen und überall verwenden. Unter jeder Datei steht, wo sie läuft; „Unbenutzt" hilft
beim Aufräumen, und vor dem Löschen warnt die Mediathek, wenn eine Datei noch verwendet wird – auch in einem Entwurf
oder einer Vorlage.

![Mediathek mit Suche, Filtern und der Angabe, wo ein Bild verwendet wird](bilder/mediathek.png)

## Design

Einmal für alle Bildschirme: Farben, Ecken, Schrift und die Darstellung der Termine, mit Vorschau. Dazu eine
**Farbpalette** mit den Farben der Gemeinde und **eigene Schriften** – etwa die Hausschrift.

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
