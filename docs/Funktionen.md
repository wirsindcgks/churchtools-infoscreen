# Der Infoscreen Designer in Bildern

Was der Designer kann, auf einen Blick – für Gemeinden, die überlegen, ob er zu ihnen passt, und für alle, die ihn
neu kennenlernen. Wie man ihn einrichtet, steht in der [Einrichtungsanleitung](Einrichtung.md), wie man damit
arbeitet, im [Onboarding](Onboarding.md). Einzelheiten zu jeder Einstellung zeigt im Designer das türkise „?“.

**Alle Bilder zeigen eine erfundene „Gemeinde am Markt"** mit ausgedachten Terminen, Gruppen, Namen und Bildern –
nichts davon stammt aus einer echten ChurchTools-Instanz.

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

Ein **Bildschirm** steht für einen Fernseher. Was er zeigt, ist eine **Präsentation** aus **Folien**, und jede Folie
besteht aus **Bausteinen**. Ein **Zeitplan** legt fest, wann welche Präsentation läuft. **Design**, **Vorlagen** und
**Hinweise** gelten für viele Folien zugleich.

## Die Bildschirme

Jeder Fernseher ist eine Kachel mit dem, was er gerade zeigt, und der Angabe, ob er **„online"** ist. Ein Klick
öffnet die laufende Präsentation im Editor; Adresse und Zeitplan stecken im Menü „…". Haben die Musiker eine Probe vom Handy
auf den Bildschirm geholt, steht dort **„Probe: <Präsentation> bis 19:30, von <Name>"** – so lange, wie der Fernseher sie zeigt.

Hat ein Bildschirm Touch-Bedienung oder eine Maus, lässt er sich unter „…“ → „Einstellungen“ → „Bedienung“ (dieselben
Einstellungen öffnet auch **Einstellungen → Adressen der Bildschirme → „Einstellungen des Bildschirms“**)
**interaktiv** schalten: Tippen oder Klicken links blättert zurück, rechts vor. Nach der Wartezeit (Vorgabe 30
Sekunden) ohne Eingabe läuft die Präsentation von selbst weiter. Die Pfeile sind immer sichtbar oder erscheinen erst
nach dem ersten Tippen. Auf Folien, die Seiten blättern (Beiträge, Gruppen, Personen, Termine, Räume, Galerie),
blättert ein Tippen zuerst die Seiten, erst an der letzten bzw. ersten Seite die Folie; mehrere blätternde Bausteine
blättern gemeinsam. Bildschirme ohne Eingabegerät bleiben aus.

Unter „Bedienung“ gibt es außerdem **„Presenter am Gerät“**: Ein Presenter (USB oder Bluetooth), der am Gerät dieses Bildschirms hängt – etwa am
Raspberry Pi –, schaltet dort sofort weiter, ohne Umweg übers Handy. Bild ab und Pfeil rechts schalten vor, Bild auf und Pfeil links zurück, `b` und der
Punkt (die Schwarz-Taste der meisten Presenter) legen Schwarz über den Bildschirm. Das wirkt nur bei Präsentationen mit „Per Klick“ oder „Klicks greifen ein“
auf einem für die Klicksteuerung freigegebenen Bildschirm; bei „Nach Zeit“ geschieht nichts. Am Gerät schaltet der Presenter **Folien und die Seiten
blätternder Bausteine, nicht die Liedteile** im Ablauf – die wählen die Musiker über das Handy (dort geht auch ein Presenter). Das Handy zeigt den Klick
wie einen eigenen („zuletzt Presenter am Bildschirm, vor 5 s“).

![Startseite: zwei Bildschirme als Kacheln, quer und hochkant, jeweils mit der laufenden Folie](bilder/startseite.png)

## Der Editor

Folien gestalten wie in einem Folienprogramm: links die Folien, oben „+ Baustein", in der Mitte die Bildfläche, rechts
die Einstellungen. Ziehen, skalieren, drehen, ausrichten, kopieren, rückgängig machen – beim Ziehen zeigt die
Bildfläche die Abstände und rastet ein. Über dem gewählten Baustein steht ein **Kurzmenü** mit dem Wichtigsten, ein
**Doppelklick** führt zum Inhalt: Text schreibt man direkt auf der Folie.

Ändert man in ChurchTools etwas – einen Termin, einen Raum, eine Gruppe –, holt **„⋯“ → „Daten neu laden“** es in die
Vorschau und in die Auswahllisten, ohne die Seite neu zu laden; Entwurf und Auswahl bleiben, wie sie sind. Die Adresse des Editors führt zur gewählten Folie – nach dem Neuladen
der Seite oder als Link geteilt.

Neu hier? Eine kurze **Einführung** zeigt die wichtigsten Stellen, und das türkise **„?“** an jedem Bereich erklärt
seine Einstellungen.

![Editor mit einer Terminliste als Karten, darüber das Kurzmenü mit den Kalendern](bilder/editor.png)

**Gestalten:** Bilder lassen sich zuschneiden, abdunkeln und mit runden Ecken und Schatten versehen, Text bekommt
Schatten oder eine farbige Hinterlegung. Farben kommen aus der Palette der Gemeinde, damit alles zusammenpasst.

![Editor mit einer gestalteten Folie: ein Bild mit runden Ecken, Schatten und abgedunkeltem Ton, darauf ein Text mit Schatten und Hinterlegung, daneben eine gedrehte gelbe Fläche mit ihrem Drehgriff](bilder/gestalten.png)

**Mehrere Bausteine** wählt man mit Umschalt-Klick oder einem Auswahlrahmen, richtet sie gemeinsam aus, verteilt sie
gleichmäßig oder **gruppiert** sie. Ist kein Baustein gewählt, zeigt der Inspektor drei Ebenen mit je einer Zwischenzeile: „Auf der Folie“ mit der Liste „Bausteine“, die auch erreicht, was verdeckt liegt, „Diese Folie“ und „Ganze Präsentation“. Am PC und am Tablet quer hängen „Folie“ bis „Präsentation“ eingeklappt am unteren Rand und stehen bei jeder Folie am selben Platz; am Handy folgen sie der Liste.

![Editor mit allen fünf Bausteinen einer Folie gewählt: darüber das Kurzmenü „5 Bausteine" mit offenem „Ausrichten"](bilder/mehrere.png)

**Aufteilung:** Eine Folie lässt sich in Bereiche gliedern – halb und halb oder zwei Drittel zu einem Drittel, auf
Wunsch mit Kopf- und Fußzeile. Ein Baustein, den man in einen Bereich setzt, füllt ihn genau aus und wandert mit, wenn
sich die Aufteilung ändert.

## Die Bausteine

Zwanzig Bausteine stehen unter „+ Baustein" zur Wahl, jeder mit einem Satz, was er zeigt:

| Gruppe | Bausteine |
| --- | --- |
| Gestalten | Text, Bild, Fläche, Linie, QR-Code, Uhr, Countdown |
| Termine aus ChurchTools | Terminliste, Nächster Termin, Ablauf, Liedblatt |
| Mehr aus ChurchTools | Gruppen, Personen, Beiträge, Raumbelegung, Gemeindekopf mit Logo |
| Medien und mehr | Galerie, Video, Webseite, Social Media |

Bausteine, die mehrere Seiten haben – etwa eine lange Terminliste –, wechseln von selbst; ein dünner **Fortschritt**
zeigt, wann die nächste Seite kommt.

### Termine

Termine kommen live aus den **öffentlichen Kalendern** von ChurchTools; einzelne interne Kalender kann ein
Administrator freigeben. Die **Terminliste** zeigt sie als Zeilen, als Karten oder als **Besucherübersicht** fürs
Foyer – mit dem Raum, in den man gehen muss. Auf Wunsch stehen am Termin die gebuchten **Räume** und die **Dienste**
(„Predigt: Anna Beispiel"); Dienste erscheinen nur nach Freigabe durch einen Administrator. Termine mit bestimmten
Tags, etwa „Intern", lassen sich ausblenden. Wer vor und nach dem Gottesdienst schon den nächsten zeigen will, schaltet bei
**Nächster Termin** „Nachfolgenden Termin anzeigen“ ein, bei der **Terminliste** „Laufende und bald beginnende Termine
auslassen“: Termine, die laufen oder bald beginnen (einstellbar, vorgegeben 2 Stunden), werden ausgelassen.

![Terminliste mit Besucherübersicht, rechts Raum oder Ort](bilder/terminliste-besucher.png)

### Ablauf

Der Baustein **Ablauf** zeigt während des Gottesdienstes den **aktuellen und den nächsten Programmpunkt** aus der
Live-Agenda von ChurchTools – im Aufbau der Live-Ansicht: oben „Jetzt“ mit dem laufenden Punkt, darunter „Dann“ mit
dem nächsten, rechts der **Countdown** im Kreis und darunter die **Gesamtzeit** mit der Verspätung (in Rot, wenn der
Gottesdienst später dran ist als geplant). Welcher Termin gezeigt wird, entscheidet der Baustein selbst: der heutige
Termin der gewählten Kalender, dessen Ablaufplan gerade läuft, sonst der nächste – vor dem Beginn steht dort der erste
Punkt als „Gleich“. Der Baustein liest nur; weitergeschaltet wird wie bisher in ChurchTools oder von außen, etwa aus
der Präsentationssoftware. Zeitnah nachgefragt wird nur rund um einen Termin: ab einer halben Stunde vor dem Beginn bis
eine Stunde nach dem Ende.

Der Baustein hat **zwei Ansichten**: „Nativ“ (wie oben beschrieben) und „Kacheln“, gedacht als **Vorschau für die
Mitwirkenden auf der Bühne** (Confidence Monitor), nicht für die Gemeinde. „Jetzt“ ist eine große Karte mit **Kachel**
(geplante Uhrzeit des Punktes, seine Stelle im Ablauf wie „3 von 5“ oder keine), dem Dienst oder „Lied“ als Abzeichen,
der Verspätung als Pille und der **Restzeit** als große Ziffern „3:12“ (rot, wenn die Zeit um ist) oder als Ring. Um die
Karte läuft der **Signalrahmen**: grün, ab einer einstellbaren Zahl Minuten vor Schluss („Gelb ab“) gelb, überzogen rot –
aus dem Augenwinkel zu sehen. Rechts daneben steht „Dann“ mit Uhrzeit, Titel, Dienst und Dauer (in einem schmalen
Baustein als Leiste darunter). Ist der Baustein **schmaler als hoch** – etwa im Viertel der Aufteilung „Drei Viertel“
neben dem Liedblatt –, stehen in beiden Darstellungen alle Teile untereinander: oben „Jetzt“ mit dem Titel, in der Mitte
groß die Restzeit, unten „Dann“; die Titel richten sich nach der Breite und werden getrennt statt abgeschnitten. Zusätzlich lassen sich die **Notiz** des Punktes aus dem Ablaufplan (Hinweise fürs Team –
sie steht für alle sichtbar auf dem Bildschirm) und die **Verantwortlichen** (Dienst und Namen der Eingeteilten;
unbesetzte Dienste fallen weg) einschalten. Bei Liedern stehen die **Liedangaben** in „Jetzt“ und „Dann“: Tonart und
Tempo aus dem Arrangement, dazu das Arrangement, wenn es nicht das Standard-Arrangement ist; sie sind von Anfang an
eingeschaltet. „Dann“ lässt sich in beiden Ansichten ausblenden. In der Darstellung „Eigene“ lassen sich unter
**Dienstgruppen** Gruppen wählen, deren Notizen aus dem Ablaufplan (etwa für Band oder Technik) unter dem laufenden Punkt
erscheinen – für alle sichtbar, auch bei Dienstgruppen, die in ChurchTools nicht jeder sehen darf. Damit ein Bildschirm
sie zeigt, in den Einstellungen „Rechte aktualisieren“ wählen; offene Dienstgruppen („Ohne Berechtigung einsehbar“)
brauchen das nicht.

Die Rechte, die das Gerät dafür braucht, vergeben die Einrichtung und „Rechte aktualisieren“ für die Kalender der
Ablauf-Bausteine und für die Kalender von Zeitplan-Regeln mit „Ende des Ablaufs“ (siehe [Zeitpläne](#zeitpläne));
welche es sind, steht in [`Rechte.md`](Rechte.md).

### Liedblatt

Der Baustein **Liedblatt** liest denselben Ablauf wie „Ablauf“ und zeigt den **Text des Liedes, das gerade dran ist** –
mit den **Akkorden über der Silbe**, wenn die Datei sie enthält. Ist der laufende Punkt kein Lied (oder der Gottesdienst
noch nicht begonnen), steht das nächste Lied da, überschrieben mit „Als Nächstes“. Den Text liest der Baustein aus einer
Datei am Arrangement des Liedes in ChurchTools: eine **ChordPro-Datei** (`.chordpro`, `.cho`, `.chopro`, `.crd`) mit
Akkorden (deutsche Schreibweise mit H und B ebenso wie die englische), sonst den Liedtext aus einer `.sng`- oder `.txt`-Datei, dann ohne Akkorde. Weicht die Tonart des Arrangements von
der der Datei ab (beide Dur oder beide Moll), werden die Akkorde **transponiert**. Der Kopf nennt Titel, Tonart und Tempo; wo
keine Datei liegt, steht „Kein Liedtext hinterlegt“. Der Baustein zeigt **Teil 1** des Liedes, bis Musiker auf dem Handy weiterschalten; ein Teil mit mehr als vier Zeilen
wird in gleich große Stücke geteilt („Refrain (1/2)“, „Refrain (2/2)“), damit die Schrift groß bleibt. Die Schrift ist für das
ganze Lied gleich groß: so groß, dass sein größter Teil gerade passt – höchstens doppelt so groß wie unter „Schrift“ eingestellt,
kleiner nur, wenn es nicht anders passt. Den **Liedablauf** liest der Baustein als Kürzel wie „V1, C, V2, C, B, B, C“ (Strophe, Refrain,
Bridge, „Pre“, „Intro“, „Tag“, „Schluss“ …): aus der **Bemerkung am Lied-Punkt** im Ablaufplan, sonst aus der **Beschreibung des
Arrangements**. Dann führt „Weiter“ in dieser Reihenfolge durch das Lied, Wiederholungen eingeschlossen; derselbe Teil zweimal
hintereinander ist ein Schritt („Bridge 2×“). Teile, die im Ablauf nicht vorkommen, stehen auf dem Handy darunter unter „Nicht im
Ablauf“ – zum spontanen Hinspringen. Statt zu tippen geht auch ein **Bluetooth-Presenter**, mit dem Handy gekoppelt: Bild ab
oder Pfeil rechts wirkt wie „Weiter“, Bild auf oder Pfeil links wie „Zurück“, auch in der Probe; beim ersten Klick steht
„Presenter erkannt“ unter den Knöpfen. Das Handy muss dafür entsperrt sein und die Seite offen haben – die Seite hält den
Bildschirm an, solange sie offen ist. Der Schalter „Nach Zeit blättern“ ist für Gemeinden ohne Handysteuerung: Dann steht der ganze Text in **Spalten**
und der Baustein blättert nach der Dauer des Liedes. Der Schalter „Akkorde“ blendet die Akkorde aus. Die **Quelle** „Probe“ statt „Ablauf“ zeigt das Lied, das die Musiker auf der Handyseite frei wählen, ohne Termin – für eine eigene Probenpräsentation (siehe [Einrichtung](Einrichtung.md#proben)); die Musiker können diese Präsentation auch vom Handy auf einen freigegebenen Bildschirm holen; vor der ersten Wahl steht ein QR-Code zur Steuerung da.

![Editor mit dem Baustein „Ablauf“ als Kacheln über dem Baustein „Liedblatt“: der Liedtext „Segenslied“ mit den Akkorden über den Silben](bilder/liedblatt.png)

Liedtexte auf dem Bildschirm zu zeigen fällt unter die **CCLI-Lizenz** der Gemeinde: Copyright und Lizenznummer stehen
deshalb unten auf dem Baustein und sollten nicht verdeckt werden. Das Gerät braucht dafür in ChurchTools das Recht
„Einzelne Song-Kategorien sehen“ für die Kategorien der Lieder; ohne es zeigt der Baustein nur den Kopf.

### Gruppen

Die Gruppen der Gemeinde direkt aus einer **Gruppen-Homepage** von ChurchTools – mit Bild, Termin, freien Plätzen,
auf Wunsch der Leitung und einem **QR-Code zum Anmelden**. Gezeigt wird nur, was die Homepage ohnehin öffentlich zeigt.

![Editor mit dem Baustein „Gruppen": zwei Karten nebeneinander, rechts die Schalter für jede Angabe](bilder/gruppen.png)

### Personen

Ansprechpartner als **Karten** mit Name, Bild und Angaben wie Funktion oder Büro – aus den Mitgliedern einer Gruppe.
Ein Administrator **gibt vorhandene Gruppen frei**; auf Wunsch lässt sich auch eine eigene Gruppe **„Infoscreen-People"**
anlegen, in der die Geräte automatisch Mitglied werden. Wer in der Gruppe ist, darf erscheinen; die Angaben
sind Mitgliedsfelder der Gruppe. Der Baustein wählt unter „Gruppe"
die gewünschte (Name, Bild und Rolle; Mitgliedsfelder nur mit dem Recht „Gruppenmitgliedsfelder sehen“, das ein Administrator dem Gerät gibt). Man wählt Rollen,
Sortierung und ob das Bild erscheint; die **Bildform** ist ein Kreis wie ein Profilbild oder ein Quadrat mit den Ecken der Karte. Was unter dem Namen steht, wählt man in **einer** Liste
„Angaben“ samt Reihenfolge: die Rolle in der Gruppe, Mitgliedsfelder und freigeschaltete Personenfelder, beliebig gemischt. Die **Stecknadel** an einer Angabe heftet sie rechts an: in der Liste steht sie am rechten Rand der Zeile, auf der Karte rechts oben in der Zeile des Namens (etwa eine Zimmernummer).
Unter **„Name“** lässt sich der Name aus Feldern zusammensetzen: ein Muster mit Platzhaltern wie `{firstName}`, `{lastName}` und
dem Schlüssel eines freigeschalteten Personenfelds (etwa `{nickname}`), zum Beispiel „Spitzname (Vorname) Nachname“. Eine
Schnellwahl bietet die gängigen Muster, „Feld einfügen“ setzt einen Platzhalter an die Stelle des Cursors. Ein leeres Feld fällt samt
leeren Klammern weg, und steht es vor einer Klammer, verliert diese ihre Klammerzeichen – ohne Spitzname heißt es dann
einfach „Vorname Nachname“; die Reihenfolge der Personen bleibt nach Vor- und Nachname.
Die **Ansicht** wechselt zwischen Karten (im Raster, Spalten und Reihen einstellbar) und einer **Liste** mit einer Zeile je
Person – kleines Bild, Name und die gewählten Angaben –, die wie die anderen Listen seitenweise blättert.
Jede Art von Mitgliedsfeld erscheint passend: Auswahlfelder mit dem Namen der Option, ein Kontrollkästchen mit dem Namen des
Feldes (nur, wenn es angehakt ist), Datum und Zahl in deutscher Schreibweise, Datum mit Uhrzeit in der Zeit der Gemeinde, und ein
Kommentarfeld formatiert (auf der Karte Zeile für Zeile, in der Liste als eine Zeile ohne Formatierungszeichen).
Felder aus dem Personenprofil – etwa E-Mail-Adresse, Telefon, Ort, Spitzname, eigene Felder der Gemeinde oder der Geburtstag (Tag und Monat) – zeigt der Baustein nur, wenn ein Administrator diese **Personenfelder**
ausdrücklich freischaltet (nur in der Sicherheitsstufe, die ein Administrator den Geräten gibt, mit Datenschutzhinweis und Rückfrage). Der Baustein bietet
sie dann unter „Angaben“ an. Einrichtung und Datenschutz stehen
[in der Einrichtungsanleitung](Einrichtung.md#personen-auf-den-bildschirmen).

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

Ausprobieren ist gefahrlos: Der Editor **sichert jede Änderung von selbst als Entwurf**, die Fernseher zeigen weiter
den veröffentlichten Stand. Die **Vorschau** spielt den Entwurf im Vollbild ab – genau wie am Fernseher. Erst
**„Veröffentlichen"** bringt ihn auf die Fernseher. Der Entwurf gehört der Präsentation, nicht der Person: Wer sie als
Nächstes öffnet, arbeitet daran weiter.

![Vollbild-Vorschau: zwei Gruppen-Karten mit QR-Code, unten ein Hinweisband](bilder/vorschau.png)

## Präsentationen

Eine Präsentation kann auf mehreren Bildschirmen laufen. Beim Duplizieren entstehen eigene Folien oder auf Wunsch
verknüpfte, die sich gemeinsam ändern. Auf Wunsch zeigt ein Fortschrittsbalken, wie lange die Folie noch steht.

**Weiterschalten.** Im Editor unter **Präsentation → Weiterschalten** legst du fest, wie die Präsentation von Folie zu Folie geht:

- **Nach Zeit** – wie bisher: Jede Folie steht so lange wie ihre Anzeigedauer.
- **Nach Zeit, Klicks greifen ein** – dasselbe, aber ein Klick vom Handy oder von einem Presenter springt sofort weiter; danach läuft die Zeit normal weiter.
- **Per Klick** – die Folie bleibt stehen, bis weitergeschaltet wird. Die Anzeigedauer gilt dann nicht (der Wert bleibt erhalten), und es gibt keinen
  Fortschrittsbalken; die Einstellungen dazu sind ausgegraut.

Die Vorschau im Editor läuft bei „Per Klick“ nicht von selbst weiter – mit den Pfeilen schaltest du von Hand. Klicks wirken nur auf Bildschirmen, die
auf der Einstellungsseite „Musiker“ für die Klicksteuerung freigegeben sind (siehe [Einrichtung](Einrichtung.md)).

**Vom Handy weiterschalten.** Die Handyseite „Steuerung“ nimmt den ganzen Bildschirm ein, auch über der Leiste von ChurchTools; der Pfeil oben links führt zurück – in den Designer, wenn man von dort kam, sonst zur vorigen Seite von ChurchTools. Nichts muss gescrollt werden: Nur eine lange Liste von Teilen oder Folien rollt in ihrer Karte, die laufende bleibt sichtbar.

Die Seite geht vom **Monitor** aus, nicht von einem Bereich. Ganz oben steht der **Kopf**: links der Zurück-Pfeil (44 × 44), daneben der Name des Bildschirms mit einem kleinen Fernseher davor in einer Zeile (zu lang, kürzt er mit „…“); bei mehreren Bildschirmen ist der Name mit einem kleinen Pfeil selbst der Knopf zum Wechseln (die Seite merkt sich den letzten), bei einem steht er nur da. Rechts steht das **Auge** für den Lesemodus (siehe unten), solange die Mitte ein Lied zeigt. Darunter liegt das **Band**, eine farbige Zeile: ein Punkt, das Wort der Art fett, dahinter die Angaben – alles in einer Zeile, zu Langes kürzt mit „…“.:

- grün **„Gottesdienst 10:30“** – der Bildschirm zeigt ein Liedblatt mit der Quelle „Ablauf“;
- gelb **„Probe bis 19:11 · Anna“** mit dem Knopf **„Ändern“** rechts – die Musiker haben den Bildschirm für eine Probe übernommen (Ende und Name); „Ändern“ (oder ein Tipp aufs ganze Band) öffnet das Blatt zum Verlängern und Beenden;
- lila **„Präsentation · Name“** – eine Präsentation per Klick; die laufende Folie steht in der „Jetzt“-Zeile der Mitte;
- grau **„Zeitplan · Name“** – der Bildschirm läuft nach Zeit; dann bleibt die Mitte leer.

Meldet sich der Bildschirm nicht, steht das im Band („ist er an?“).

**Proben starten und beenden.** Wo der Bildschirm für Proben freigegeben ist, steht rechts im Band der Knopf **„Probe starten“** (ein Wort im Rahmen statt eines Pfeils – Laien lesen ein Wort sicherer) – nicht, solange er einen Gottesdienst zeigt, damit niemand ihn aus Versehen herausnimmt. Der Knopf öffnet ein **Blatt von unten**: „Probe auf „Bühne““, die Präsentation (nur freigegebene mit Probenblatt; gibt es nur eine, ist sie schon gewählt), die Dauer 1, 2 oder 3 Stunden (vorgewählt sind 2) dazu der Satz „Ein Gottesdienst laut Zeitplan beendet die Probe.“ (man liest ihn vor dem Start, nicht mehr in der Karte) und der große Knopf „Probe starten“; „Abbrechen“, ein Tipp neben das Blatt und die Esc-Taste schließen es. Danach zeigt das Band die Probe: „Probe bis 10:52 · Anna“ mit „Ändern“. „Ändern“ öffnet ein zweites **Blatt** („Probe auf „Bühne““) mit **„+1 Std“** und **„+2 Std“** (schieben das Ende um diese Zeit weiter, höchstens vier Stunden ab jetzt) und **„Beenden“** (schaltet den Bildschirm auf den Zeitplan zurück). Beginnt vorher ein Gottesdienst laut Zeitplan, endet die Probe von selbst.

Der Bildschirm fragt nur alle paar Sekunden nach, ob sich etwas geändert hat; bis er Start, neue Zeit oder Ende übernommen hat, dreht sich im Band ein Ring mit einem kurzen Hinweis („Wechselt zur Probe …“, „Übernimmt die Zeit …“, „Zurück zum Zeitplan …“). Meldet er sich eine Minute lang nicht, steht dort „Reagiert nicht – ist er an?“.


Die **Mitte** richtet sich nach dem Stand – nie zwei Dinge zugleich: bei einem Liedblatt das **Lied**, flach auf dem Hintergrund: die Überschrift „Halleluja · C“, darunter die schmale **„Jetzt“-Zeile** (blau, „JETZT · Refrain · 3 von 5“ – der laufende Teil und wo er im Lied steht, nur solange ein Teil läuft), dann die Teile als **Kacheln** in zwei Spalten (68 px hoch, der laufende blau und fett), unten die flache Zeile „Danach · nächstes Lied“ mit dem Knopf **„Weiter“** (ein Tipp wählt dessen ersten Teil) und die ausklappbare Liste **„Alle Lieder“**; in der Probe stattdessen die Überschrift mit „Titel · Tonart“ in einer Zeile, rechts die **Lupe** (sie öffnet die Suche als Blatt von unten; dort steht unten auch **„Lied beenden“** als Textknopf) und, wo es mehrere gibt, den Arrangements als kleinen Knöpfen unter dem Titel – mit kurzen Namen: das Wort „Arrangement“ fällt weg („Standard-Arrangement“ wird „Standard“, „Neues Arrangement“ wird „Neu“, gleiche werden nummeriert), lange eigene Namen kürzen mit „…“, die Tonart bleibt immer ganz. Die Kacheln füllen den Rest der Mitte: bis zu acht Teile stehen auch auf einem kleinen Handy ohne Rollen, darunter die kleine Zeile „Letzter Teil – …“, wenn man am Ende ist; in der Probe steht dort „Letzter Teil.“ mit dem Knopf **„Lied beenden“**. Zeigt der Bildschirm trotz laufender Probe kein Probenblatt, sagt die Mitte „Der Bildschirm zeigt kein Probenblatt.“; bei einer Präsentation per Klick die **„Jetzt“-Zeile** („JETZT · Ankündigungen · 3 von 8“, darunter klein „zuletzt Tobias, vor 12 s“) und die **Folienliste** aus breiten Zeilen mit Nummer und Name (die laufende blau und etwas höher, gespielte blass ohne Hintergrund), die in sich rollt und die laufende Folie ins Bild holt; läuft der Bildschirm nach Zeit, bleibt die Mitte leer. Der Liedteil gilt wie bisher je Gottesdienst bzw. für alle Probenmonitore – alle Liedblätter folgen. Ist kein Bildschirm freigegeben, zeigt die Seite nur die Gottesdienst-Ansicht ohne Band (Termin, Lied, „Danach“).

Unten stehen fest zwei Knöpfe im Verhältnis 1 : 3: **Zurück**, schmal und als Wort (der Pfeil oben links verlässt die Seite), und **Vor**, groß und hell. „Vor“ ist der Hauptknopf und nennt klein, was kommt („Als Nächstes: Strophe 2“, der Name der Folie). Ein „Schwarz“ gibt es am Handy nicht; ist der Bildschirm gerade schwarz (am Gerät mit der Taste des Presenters gesetzt), sagt das die „Jetzt“-Zeile statt des Foliennamens, und ein Tipp auf Vor holt das Bild zurück. Ein Klick kommt nach ein bis zwei Sekunden am Bildschirm an. Auch hier geht ein **Bluetooth-Presenter**: Bild ab und Pfeil rechts wirken wie Vor, Bild auf und Pfeil links wie Zurück.

**Lesemodus – mitlesen statt steuern** (seit 0.75.0). Das **Auge** oben rechts schaltet die Handyseite in eine Leseansicht des laufenden Liedes, gedacht etwa fürs Tablet am Notenständer: alle Teile untereinander mit den Akkorden über der Silbe (in der Tonart des Arrangements, wie am Bildschirm), der laufende Teil hell und an den oberen Rand gerollt, die anderen blass. Die Ansicht folgt dem Liedteil, den die Band schaltet; wer von Hand wegrollt, bekommt unten **„Zum laufenden Teil“**, sobald dessen Anfang nicht mehr zu sehen ist. **„−“/„+“** neben dem Titel stellen die Schrift in acht Stufen (70 bis 200 %), dazwischen steht die Größe („130 %“) – ein Tipp darauf stellt 100 % wieder her; jedes Gerät merkt sich Größe und Lesemodus. **Hell lesen:** Im Lesemodus steht neben dem Auge eine Sonne; sie macht die ganze Seite hell (dunkle Schrift auf Weiß, Akkorde in dunklem Blau, das Band blass in seiner Farbe), der Mond stellt zurück. Hell gilt nur, solange gelesen wird – die Bühnensteuerung bleibt dunkel –, und jedes Gerät merkt sich die Wahl. Auch bei großer Schrift brechen lange Zeilen und Wörter um, nichts rollt seitlich. Im Lesemodus schaltet nichts den Bildschirm: keine Kacheln, keine Leiste, keine Suche, im Band weder „Ändern“ noch „Probe starten“, die Tasten eines Presenters ruhen. Das Auge gibt es nur, solange die Mitte ein Lied zeigt (Gottesdienst oder Probe). Hat ein Lied keine Datei mit Text (nur PDF), steht „Für dieses Lied gibt es keinen Text zum Mitlesen – vielleicht nur als PDF.“ Am Tablet hat die ganze Handyseite ringsum mehr Rand (hochkant etwa 23 px, quer etwa 33 px), die Zeilen im Lesemodus bleiben lesbar kurz.

**An den Enden.** Auf der letzten Folie beginnt Vor wieder bei der ersten, auf der ersten bewirkt Zurück nichts. Am letzten Teil eines Liedes bleibt es dagegen stehen: Vor geht nicht zum nächsten Lied, am ersten Teil geht Zurück nicht weiter; der Knopf ist dann ausgegraut (grau wie die anderen, nicht in abgedunkeltem Blau), und unter den Kacheln steht „Letzter Teil“. Das nächste Lied kommt über „Danach“ oder mit dem Ablauf. Steht das Lied auf einer Folie einer Präsentation per Klick, führt darunter die flache Zeile **„Nächste Folie: <Name> ›“** weiter – so kommt man vom Liedende auf die nächste Folie, ohne dass Vor seine Regel ändert. Auf Folien bleiben die Knöpfe bedienbar: Ob ein blätternder Baustein dort noch eine Seite hat, weiß nur der Bildschirm.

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

Terminfolien und Spendeninformation sollen vor und nach dem Gottesdienst laufen, aber nur einmal gepflegt werden? Dann
legt ihr sie als **Hauptteil** an und **bettet** ihn in die Schleifen davor und danach **ein**. Jede Schleife hat ihre
eigenen Folien dazu, etwa „Herzlich willkommen" am Anfang oder „Einladung zum Stehcafé" am Ende. Kommt im Hauptteil eine
Folie dazu, erscheint sie in beiden Schleifen – ohne dass ihr sie dort nachtragt.

```mermaid
flowchart LR
    H["Hauptteil<br>Termine, Spenden"]
    V["Vor dem Gottesdienst<br>Willkommen + Hauptteil"]
    N["Nach dem Gottesdienst<br>Hauptteil + Stehcafé"]
    H -->|"eingebettet"| V
    H -->|"eingebettet"| N
```

**So geht es:** In der Folienliste der Schleife, unter „Neue Folie", **„Präsentation einbetten …"** wählen, den
Hauptteil anklicken und „Einbetten". Er steht als **ein Eintrag** in der Liste, mit dem Bild seiner ersten Folie, seinem
Namen und der Zahl seiner Folien – hinter der gewählten Folie, ohne Auswahl am Ende. Am Griff lässt er sich wie eine
Folie verschieben, mit dem Papierkorb wieder entfernen (die Folien bleiben im Hauptteil). Die Vorschau der ganzen
Präsentation spielt die eingebetteten Folien an ihrer Stelle mit.

**Bearbeitet wird nur im Hauptteil:** „Bearbeiten" am Eintrag öffnet ihn. Was dort veröffentlicht wird,
läuft sofort in jeder Schleife mit, die ihn einbettet – die Schleifen selbst müssen nicht neu veröffentlicht werden.

**Die Regeln:**

- Es geht **eine Ebene**: Eine Präsentation, die selbst etwas einbettet, lässt sich nicht einbetten.
- Jede Präsentation bettet **höchstens eine** andere ein. Ist sie selbst irgendwo eingebettet, ist „Präsentation einbetten …"
  ausgegraut; der Hinweis daran nennt den Grund.
- Der Hauptteil hat **dasselbe Format** wie die Schleife.
- **Ausgeschaltete Folien** des Hauptteils bleiben auch eingebettet aus.
- **Fortschrittsbalken und Hinweisband** sind die der äußeren Präsentation; der Balken zählt alle gezeigten Folien.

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

Wer hat wann was veröffentlicht, angelegt oder gelöscht? Die Seite **„Verlauf"** zeigt es für die letzten 30 Tage,
eingrenzbar nach Person und Bereich.

## Am Handy und auf dem Tablet

Der Designer ist für den Finger gebaut: Die Folie bleibt im Blick, Einstellungen öffnen sich als Blatt von unten, zwei
Finger zoomen. Ein Baustein bewegt sich erst, wenn man ihn angetippt hat – so scrollt ein Wisch nicht aus Versehen etwas
weg.

<img src="bilder/handy.png" alt="Editor am Handy: die Folie mit einer gewählten Terminliste, darunter die Zeile des Bausteins und die Folienzeile" width="320">

## Am Fernseher

Dort gibt es nichts zu bedienen: Der Fernseher meldet sich selbst an, übernimmt Änderungen nach etwa 20 Sekunden,
zeigt bei einem Netzausfall den letzten Stand und lädt jede Nacht neu. Was er tut, wenn ChurchTools nicht erreichbar
ist, zeigt [Wenn ChurchTools ausfällt](Ausfall.md).
