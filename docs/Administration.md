# Hintergründe für Administratoren

Zum Nachschlagen: Hier steht, was für den Alltag nicht nötig ist, aber bei der Einrichtung oder einer Rückfrage hilft.
Der Weg Schritt für Schritt steht in der [Einrichtung](Einrichtung.md), jedes einzelne Recht in der
[Rechte-Übersicht](Rechte.md).

| Thema | Wann du es brauchst |
| --- | --- |
| [Personen](#personen-auf-den-bildschirmen) | Karten sollen mehr zeigen als Name, Bild und Rolle |
| [Musiker](#musiker-und-handysteuerung) | die Band steuert vom Handy oder probt am Bildschirm |
| [Handyseite](#die-handyseite-im-einzelnen) | jemand fragt, warum sich die Handyseite so verhält |
| [Ablauf und Liedblatt](#ablauf-und-liedblatt) | ein Liedtext fehlt oder sieht anders aus als erwartet |
| [Bedienung am Gerät](#bedienung-am-gerät) | Touch, Maus oder Presenter am Bildschirm |
| [Rechte aktualisieren und Updates](#rechte-aktualisieren-und-updates) | etwas ändert sich nicht sofort |
| [Gesperrte Rechte](#gesperrte-rechte) | der Assistent meldet gesperrte Rechte |

## Personen auf den Bildschirmen

Der Baustein „Personen“ zeigt Mitglieder von Gruppen, die du unter **Einstellungen → Personen auf Bildschirmen**
freigibst, und der eigenen Gruppe [„Infoscreen-People“](#die-eigene-gruppe-infoscreen-people), falls angelegt. Wer dort
Mitglied ist, darf erscheinen. Je nachdem, was auf der Karte stehen soll, braucht der Fernseher mehr:

| Was die Karte zeigt | Was der Fernseher dafür braucht | Wer es vergibt |
| --- | --- | --- |
| Name, Bild, Rolle | „Gruppe inkl. ihrer Gruppenmitglieder sehen“ für diese Gruppe | der Assistent beim Speichern |
| Mitgliedsfelder der Gruppe, etwa „Funktion“ oder „Büro“ | „Gruppenmitgliedsfelder sehen“, bis zum Sicherheitslevel der Felder | du, in ChurchTools |
| Felder aus dem Profil, etwa Telefon oder E-Mail | „Personendaten sehen“ oder „Gruppenmitglieder sehen“, bis zum Sicherheitslevel der Felder, **und** dein Haken im Designer | du, in ChurchTools und im Designer |

### Sicherheitslevel

Jedes Feld in ChurchTools hat ein **Sicherheitslevel**. Es bestimmt, wer das Feld sehen darf.

- **Der Fernseher sieht Felder bis zu dem Level, das du ihm gibst.** Ohne Recht sieht er keine. Der Infoscreen vergibt
  diese Rechte nie selbst.
- **Ein höheres Level schließt alle niedrigeren ein.** Gib deshalb das niedrigste, in dem die gewünschten Felder liegen.
- **Die Level sind je Gemeinde verschieden.** Ab Werk hat ChurchTools vier, weitere lassen sich anlegen. Welches Level ein
  Feld hat, steht in ChurchTools am Feld; dort lässt es sich ändern.
- **Freigegeben wird immer das ganze Level, nicht ein einzelnes Feld.** Was der Baustein nicht zeigt, kann das Konto des
  Fernsehers trotzdem lesen, und damit jeder, der die Adresse des Fernsehers kennt.
- **Ändert jemand das Level eines Feldes**, ändert sich auch, was der Fernseher lesen kann. Prüfe das nach solchen
  Änderungen.

Zum Nachlesen bei ChurchTools:
[Personenfelder und ihr Sicherheitslevel](https://churchtools.academy/de/help/churchtools-module/einstellungen-fuer-das-personenmodul/wie-erstelle-bearbeite-ich-personenfelder/),
[Mitgliedsfelder einer Gruppe](https://churchtools.academy/en/help/churchtools-modules/my-group/how-to-create-group-member-fields/)
(englisch).

### Mitgliedsfelder einer Gruppe zeigen

Mitgliedsfelder legst du in ChurchTools an der Gruppe an (Gruppe → Einstellungen → Mitgliedsfelder) und trägst die Werte
je Mitglied ein. Damit der Fernseher sie sieht, braucht er das gruppeninterne Recht **„Gruppenmitgliedsfelder sehen“**. Es
gilt für alle, die diese Rolle haben. Es gibt drei Wege:

- **Über die eigene Gruppe „Infoscreen-People“:** am einfachsten. Die Geräte sind dort automatisch Mitglied; gib das Recht
  der Standardrolle dieser Gruppe.
- **Über eine Obergruppe:** praktisch bei mehreren Gruppen unter einem Dach.
  1. Das Gerätekonto in die Obergruppe aufnehmen.
  2. Dort unter Berechtigungen → **„Berechtigung für die Untergruppen“** mindestens „Eine Ebene von Untergruppen“ wählen.
  3. Der Rolle des Gerätekontos „Gruppenmitgliedsfelder sehen“ geben.

  **Achtung:** In der Obergruppe selbst bekommt das Gerät alles, was der Gruppentyp seiner Rolle vorgibt. Beim Typ
  „Dienst“ ist das etwa „Gruppenmitglieder sehen“ und damit die E-Mail-Adressen der Mitglieder. Wähle eine Obergruppe und
  Rolle ohne dieses Recht; die Prüfung der Gerätegruppe warnt davor.
- **Als Mitglied der gezeigten Gruppe:** das Gerätekonto von Hand aufnehmen und seiner Rolle das Recht geben. Eine
  automatische Gruppe mit „Aus Gruppe entfernen“ wirft es beim nächsten Lauf wieder hinaus. Nimm dann
  „Infoscreen-Devices“ als Oder-Bedingung in den Filter auf.

Fehlt das Recht, zeigen die Karten Name, Bild und Rolle. Die Prüfung der Gerätegruppe nennt das als Hinweis.

### Personenfelder freischalten

Der Baustein kann auch Felder aus dem **Profil** zeigen: Telefon, Handy, E-Mail, PLZ, Ort, Spitzname, eigene Felder der
Gemeinde. Möglich sind aktive, sichtbare Felder vom Typ Text, Kommentar, Datum, Zahl oder Kontrollkästchen, Auswahlfelder
noch nicht. Vom Geburtstag erscheinen nur Tag und Monat.

1. **In ChurchTools das Recht geben**, auf dem niedrigsten passenden [Sicherheitslevel](#sicherheitslevel):
   - **eng:** der Rolle des Gerätekontos in der gezeigten Gruppe „Gruppenmitglieder sehen“. Gilt nur für deren Mitglieder.
     Das Gerät muss dort Mitglied sein oder das Recht über eine Obergruppe erben.
   - **weit:** der Gerätegruppe „Personendaten sehen“. Gilt für alle Personen, die das Gerät sieht.
2. **Einstellungen → Personen auf Bildschirmen → „Personenfelder“:** die Felder ankreuzen und speichern. Was auf einem
   höheren Level liegt, als die Geräte sehen, steht unter „… weitere Felder sehen die Geräte nicht“.
3. **Im Baustein** die Felder unter „Angaben“ wählen.

Ein Feld wird nur angeboten, wenn **jedes** Gerät es in **jeder** gezeigten Gruppe sieht. Nimmst du ein Feld zurück,
verschwindet es sofort vom Fernseher.

> **Datenschutz:** Beide Rechte geben schon auf dem ersten Level die E-Mail-Adresse frei. Mit ihnen kann das Gerät alle
> Felder bis zu seinem Level lesen, auch E-Mail, Telefon und Geburtsdatum, ebenso jeder mit der Adresse eines Fernsehers.
> Stimme die Freigabe mit der Gemeindeleitung und den betroffenen Personen ab. Brauchst du keine Personenfelder, gib dem
> Gerät keines der beiden Rechte; die Prüfung warnt davor.

### Die eigene Gruppe „Infoscreen-People“

Sie ist freiwillig. Unter **Einstellungen → Personen auf Bildschirmen** legt der Assistent sie an, sobald die Gruppen des
Infoscreens eingerichtet sind. Bestehende Gruppen, Rollen und Rechte bleiben unberührt.

- **Die Geräte müssen Mitglied sein**, sonst bleiben die Mitgliedsfelder leer. Beim Anlegen nimmt der Assistent sie auf;
  ein neues Gerätekonto holt „Rechte aktualisieren“ nach. Als Karten erscheinen Geräte nicht.
- **Beiträge sind in „Infoscreen-Devices“ und „Infoscreen-People“ abgeschaltet**, weil die Konten dort sonst Beiträge
  schreiben dürften. Bei einer älteren Einrichtung holt „Rechte aktualisieren“ das nach. Eigene Gruppen fasst der Assistent
  nie an.

### Eine vorhandene Gruppe zeigen

Beim Speichern der Freigabe gibt der Assistent nur der Gerätegruppe das Recht, diese Gruppe zu sehen. Die Gruppe selbst
bleibt, wie sie ist. Nimmst du die Freigabe zurück, fällt das Recht wieder weg. Klappt das einmal nicht, bleibt die Freigabe
gespeichert, und „Rechte aktualisieren“ holt es nach. Eine nicht freigegebene Gruppe zeigt der Baustein nicht; er sagt
„Gruppe ist nicht für Bildschirme freigegeben“.

### Namen und Felder auf der Karte

- **Name aus Feldern zusammensetzen:** unter „Name“ mit Platzhaltern wie `{firstName}`, `{lastName}` und freigeschalteten
  Personenfeldern, etwa `{nickname}`. Leere Felder fallen samt ihren Klammern weg. Die Schnellwahl bietet gängige Muster.
  Sortiert wird weiter nach Vor- und Nachname.
- **Mitgliedsfelder erscheinen passend zu ihrer Art:** Auswahlfelder mit dem Namen der Option, ein angehaktes
  Kontrollkästchen mit dem Namen des Feldes (sonst nichts), Datum und Zahl in deutscher Schreibweise, Kommentarfelder
  formatiert (in der Listenansicht einzeilig und ohne Formatierung).

## Musiker und Handysteuerung

Die Einrichtung steht in der [Einrichtungsanleitung](Einrichtung.md#musiker-steuern-das-liedblatt), die Bedienung in
[Für Musiker](Musiker.md).

### Gruppen und Mitglieder

Die Rechte hat allein **„Infoscreen-Musiker“**. Deine **Bandgruppen** bleiben, wie sie sind, und liefern nur die
Mitglieder, über die **automatische Mitgliedschaft** von ChurchTools.

```mermaid
flowchart LR
    A["Lobpreisteam"] -->|Mitglieder| M["Infoscreen-Musiker"]
    B["Band"] -->|Mitglieder| M
    M -->|Rechte| S["Handyseite „Steuerung“"]
```

- **Gastmusiker** nimmst du in eine Bandgruppe auf. Wer von Hand in „Infoscreen-Musiker“ kommt, fliegt beim nächsten
  Abgleich heraus.
- **Neue Bandmitglieder** übernimmt ChurchTools mit seinen geplanten Aufgaben, nicht sofort. Sofort geht es mit
  „Speichern“ auf der Seite „Musiker“ oder „Einmalig ausführen“ an der Gruppe.
- **Prüfen in ChurchTools:** Gruppe „Infoscreen-Musiker“ → Einstellungen → Automatische Mitgliedschaft. Dort stehen der
  Filter „Mitgliedschaft in einer Gruppe“ mit deinen Bandgruppen, „Person ist nicht archiviert“ und „Person ist nicht
  verstorben“.
- **Ohne das Recht „Personen verwalten“** legt der Assistent nur Gruppe und Rechte an. Die automatische Mitgliedschaft
  richtest du dann dort selbst ein.
- **Was Musiker sehen dürfen:** Ablauf und Live-Agenda der gezeigten Kalender und **alle Song-Kategorien** mit ihren Dateien.
  Schreiben dürfen sie nur die Steuerung ([Rechte](Rechte.md#musiker--für-die-handysteuerung)).
- „Rechte aktualisieren“ pflegt die Gruppe mit, „Automatische Einrichtung rückgängig machen“ löscht sie mit.

### Freigaben für Proben und Klicksteuerung

- **Zur Wahl für Proben** stehen nur Präsentationen mit einem Liedblatt der Quelle „Probe“. Verliert eine freigegebene
  Präsentation es, bleibt der Bildschirm bei seinem Zeitplan, und die Seite „Musiker“ warnt.
- **Die Musiker sehen weder Bildschirme noch Präsentationen.** Deshalb schreibt die Seite beim Speichern eine Liste mit den
  Namen in die Kategorie „Steuerung“. Öffnet ein Administrator die Seite nach einer Umbenennung, bringt sie die Liste auf
  den neuen Stand.
- **Nach dem Speichern „Rechte aktualisieren“**, damit Fernseher und Musiker lesen dürfen, was sie brauchen. Die Kategorie
  „Status“ gibt es erst, wenn ein Administrator einmal die Startseite geöffnet hat.

### Während einer Probe

- Beginnt eine Terminregel des Zeitplans, endet die Probe: **Der Gottesdienst gewinnt.**
- Verlängern geht bis höchstens vier Stunden ab jetzt. Die Wahl eines Liedes endet von selbst nach zwölf Stunden.
- Start, neue Zeit und Ende brauchen einige Sekunden, bis der Bildschirm sie übernimmt.
- Die Kachel im Designer zeigt die laufende Probe mit Präsentation, Endzeit und Namen. Das Handy sieht dagegen nicht, ob ein
  Gottesdienst die Probe schon beendet hat.

## Die Handyseite im Einzelnen

```mermaid
flowchart LR
    B["Bildschirm"]
    T["Kategorie „Status“<br>was der Bildschirm zeigt"]
    H["Handyseite"]
    S["Kategorie „Steuerung“<br>was die Musiker wählen"]
    B -->|"meldet"| T
    T -->|"alle 3 Sekunden,<br>nach einem Tipp jede Sekunde"| H
    H -->|"schreibt"| S
    S -->|"jede Sekunde"| B
```

- **Ein Tipp kommt nach ein bis zwei Sekunden am Bildschirm an.** Der gewählte Liedteil gilt für alle Liedblätter des
  Gottesdienstes bzw. für alle Probenbildschirme.
- **Viele Handys im selben WLAN:** ChurchTools erlaubt 600 Anfragen je Minute und Internetanschluss. Ein Handy, das
  mitliest, braucht davon etwa 25, denn der Bildschirm meldet Ablauf und Liedteil in einem Wert. Rund 20 Handys passen
  so neben den Bühnenmonitor; im Mobilfunk zählen sie nicht mit. **Wer steuert, hat Vorrang:** Sein Handy fragt öfter
  nach. Wer nur mitliest, sieht einen neuen Teil nach zwei bis drei Sekunden.
- **„Gerade fragen sehr viele Geräte zugleich an“:** Das Limit ist erreicht. Handys, die steuern, warten gut eine Minute,
  die anderen eine halbe Minute länger. Ein Tipp wird weiter sofort gesendet, kann in dieser Zeit aber scheitern; dann
  steht dort „Nicht gespeichert“.
- **Den Bühnenmonitor freigeben lohnt sich** auch dafür: Ohne freigegebenen Bildschirm liest jedes Handy Ablauf und
  Liedteil selbst und braucht mehr Anfragen. Das gilt auch, solange der Bildschirm aus ist oder noch eine ältere Version
  zeigt.
- **Welcher Bildschirm?** Bei mehreren wählt man oben am Namen; die Seite merkt sich den letzten. Ist keiner freigegeben,
  zeigt sie nur den Gottesdienst nach dem Ablauf, ohne Band.
- **„Probe starten“** gibt es nur bei freigegebenen Bildschirmen und nicht, während der Bildschirm einen Gottesdienst zeigt oder
  in ChurchTools ein Ablauf läuft (gestartet und noch nicht am Ende) – gleich, was der Bildschirm zeigt. Es zählen alle Abläufe,
  die der Musiker sehen darf, auch aus einem anderen Raum. Darf er keine sehen, bleibt der Knopf da.
  Eine Probe, die dann schon läuft, lässt sich nur noch beenden, nicht verlängern; die Seite bietet das Beenden an.
  Der Bildschirm zeigt danach, was sein Zeitplan vorsieht.
- **An den Enden:** Eine Präsentation beginnt nach der letzten Folie von vorn, auf der ersten bewirkt „Zurück“ nichts. Ein
  Lied bleibt am letzten Teil stehen; weiter geht es über „Danach“ oder „Nächste Folie“.
- **„Reagiert nicht – ist er an?“** steht dort, wenn der Bildschirm sich eine Minute lang nicht meldet.
- **Schwarz schalten** geht nur mit einem Presenter am Gerät. „Vor“ auf dem Handy holt das Bild zurück.
- **Arrangements** stehen gekürzt da: „Standard-Arrangement“ als „Standard“, „Neues Arrangement“ als „Neu“; gleiche werden
  nummeriert.
- **Auf Tablet und Computer** steht auch der Liedtext (Fenster ab 744 × 600 Pixel): hochkant über den Kacheln, quer
  links daneben.
- **Im Lesemodus** schaltet nichts den Bildschirm, auch kein Presenter. Die Akkorde stehen in der Tonart des Arrangements.
  Die Schrift hat acht Stufen von 70 bis 200 %.
- **Zurück zu ChurchTools** führt der Pfeil oben links. Wer auch Gestalter ist, landet über das Menü im Designer und kommt
  mit „Steuerung“ unten in der Seitenleiste zur Handyseite.

## Ablauf und Liedblatt

### Ablauf

- **Welcher Termin?** Der heutige Termin der gewählten Kalender, dessen Ablaufplan gerade läuft, sonst der nächste. Vor dem
  Beginn steht der erste Punkt als „Gleich“.
- **Kein Ablauf gerade?** Dann steht dort „Aktuell kein Event geplant“ und darunter das nächste Event der gewählten Kalender mit
  Datum, Uhrzeit und Name, auch wenn es noch keinen Ablaufplan hat. Gesucht wird acht Wochen voraus. Der Name fehlt bei
  internen Terminen und bei Kalendern, die weder öffentlich noch für Bildschirme freigegeben sind.
- **Weitergeschaltet** wird in ChurchTools oder von außen, etwa aus der Präsentationssoftware. Der Baustein liest nur, und
  zwar von einer halben Stunde vor Beginn bis eine Stunde nach dem Ende.
- **Ansicht „Kacheln“:** Der Rahmen um „Jetzt“ ist grün, ab „Gelb ab“ gelb, überzogen rot. Ist der Baustein schmaler als
  hoch, stehen „Jetzt“, Restzeit und „Dann“ untereinander.
- **Notizen und Verantwortliche** sind auf dem Bildschirm **für alle sichtbar**, auch Notizen von Dienstgruppen, die in
  ChurchTools nicht jeder sehen darf. Für diese braucht es „Rechte aktualisieren“, für offene Dienstgruppen („Ohne
  Berechtigung einsehbar“) nicht.

### Liedblatt: die Datei

Der Text kommt aus einer Datei am **Arrangement** des Liedes in ChurchTools:

| Datei | Ergebnis |
| --- | --- |
| ChordPro (`.chordpro`, `.cho`, `.chopro`, `.crd`) | Text mit Akkorden, deutsche (H, B) oder englische Schreibweise |
| `.sng`, `.txt` | Text ohne Akkorde |
| nur PDF | Text und Akkorde aus dem PDF, wenn es ein Textblatt ist; bei Noten und Scans „Nur PDF ohne lesbaren Text hinterlegt“ |
| keine Datei | nur Titel, Tonart und Tempo |

- **PDF nur als Rückfall:** Es zählt erst, wenn keine der anderen Dateien da ist. Bei mehreren PDFs kommen die mit „Chord“ oder
  „Akkord“ im Namen zuerst, Noten zuletzt; geöffnet werden höchstens drei. Abschnitte erkennt das Modul an Überschriften wie
  „Verse 1“ oder „Refrain“. Sieht etwas falsch aus, hilft eine ChordPro-Datei am Arrangement.
- **Tonart:** Weicht sie von der des Arrangements ab, werden die Akkorde umgerechnet, solange beide Dur oder beide Moll sind.
- **Rechte:** Das Gerät braucht das Recht auf die Song-Kategorien
  ([Rechte](Rechte.md#lieder--für-den-baustein-liedblatt)), sonst steht nur der Kopf da.
- **Lizenz:** Liedtexte zu zeigen fällt unter die CCLI-Lizenz der Gemeinde. Copyright und Lizenznummer stehen unten auf dem
  Baustein; bitte nicht verdecken.

### Liedblatt: Teile und Reihenfolge

- **Reihenfolge der Teile:** aus Kürzeln wie „V1, C, V2, C, B“ in der **Bemerkung am Lied-Punkt** im Ablaufplan, sonst in der
  **Beschreibung des Arrangements**. Möglich sind auch „Pre“, „Intro“, „Tag“ und „Schluss“. Derselbe Teil zweimal
  hintereinander ist ein Schritt („Bridge 2×“). Teile außerhalb des Ablaufs stehen auf dem Handy unter „Nicht im Ablauf“.
- **Lange Teile** mit mehr als vier Zeilen werden aufgeteilt („Refrain (1/2)“). Mit „Zeilen je Teil“ am Baustein stellst du
  die Zahl um; weniger als vier gilt nur auf Bildschirmen, die unter „Musiker“ freigegeben sind.
- **Schriftgröße „Automatisch“:** für das ganze Lied gleich, so groß, dass der größte Teil passt, höchstens doppelt so groß
  wie die „Größe“ unter „Schrift“. Ein Teil mit langen Zeilen macht deshalb das ganze Lied kleiner.
- **Schriftgröße „Feste Größe“:** Die „Größe“ gilt im ganzen Lied, lange Zeilen brechen um. Passt ein Teil damit nicht, wird
  das ganze Lied kleiner, damit die Schrift beim Weiterschalten gleich bleibt.
  „Kein Lied gewählt“ mit dem QR-Code folgt derselben Einstellung.

## Bedienung am Gerät

Beides stellst du an der Kachel des Bildschirms ein: **„…“ → „Einstellungen“ → „Bedienung“**.

- **Interaktiv (Touch oder Maus):** Tippen links blättert zurück, rechts vor. Hat eine Folie blätternde Bausteine, blättern
  erst deren Seiten, dann die Folie. Nach der Wartezeit (Vorgabe 30 Sekunden) läuft die Präsentation von selbst weiter. Die
  Pfeile sind immer sichtbar oder erst nach dem ersten Tippen.
- **Presenter am Gerät (USB oder Bluetooth):** Bild ab und Pfeil rechts schalten vor, Bild auf und Pfeil links zurück, `b` und
  der Punkt schalten schwarz.
  - Er wirkt nur auf Bildschirmen, die für die Klicksteuerung freigegeben sind, und nur bei Präsentationen mit „Per Klick“
    oder „Nach Zeit, Klicks greifen ein“.
  - Er schaltet Folien und Seiten, nicht die Liedteile im Ablauf. Die wählen die Musiker am Handy, wo auch ein Presenter geht.
  - Der Browser des Geräts muss im Vordergrund sein; ein offener Dialog oder ein anderes Fenster schluckt die Tasten.

## Sofortmeldung

- **Bildschirme mit „Ablauf“ oder „Liedblatt“ sind nicht vorgewählt,** weil die Meldung sonst den Liedtext verdeckt.
  Dazuwählen geht.
- **Videos auf der Folie sind währenddessen stumm.** Der Ton eingebetteter Webseiten läuft weiter.
- **Kein Alarmwerkzeug:** Ein Fernseher ohne Netz erfährt nichts von ihr.
- **Gespeichert wird sie wie eine Präsentation** (Kategorie `playlists`). Wer gestalten darf, darf sie senden; neue
  Rechte gibt es nicht.
- **Ob sie angekommen ist,** meldet der Bildschirm mit seinem Lebenszeichen; es braucht also dessen Recht.
- **„Keine Rückmeldung“** heißt: Der Bildschirm hat sich noch nie gemeldet. Er war nie an, läuft ohne Geräte-Anmeldung
  in einem Browser, oder das Recht fehlt.
- **„Nicht angekommen“** steht erst zwei Minuten nach dem Senden, solange heißt es „wird übertragen“.

## Vorherige Fassung

- **Je Präsentation wird genau eine Fassung aufgehoben:** die vor dem letzten Veröffentlichen. Das nächste Veröffentlichen
  mit einer Änderung ersetzt sie.
- **Sie liegt in der Kategorie „Entwürfe“** (`drafts`), die Fernseher nicht sehen. Ohne diese Kategorie oder ohne Recht darauf
  gibt es die Funktion nicht; veröffentlicht wird trotzdem.
- **Medien und Vorlagen werden nicht mit aufgehoben.** Eine gelöschte Datei kommt nicht zurück, eine geänderte Vorlage zeigt
  ihren heutigen Stand, eine gelöschte fehlt.
- **Bricht das Veröffentlichen ab,** bleibt die Fassung von davor aufgehoben, auch nach dem Neuladen der Seite.
- **Lässt sie sich nicht aufheben** (fast volle Folie, ChurchTools antwortet nicht), wird trotzdem veröffentlicht; eine ältere Fassung
  wird dann nicht mehr angeboten.
- **Verknüpfte Folien:** Wird die geladene Fassung veröffentlicht, ändern sich betroffene Folien auch in den anderen
  Präsentationen. Eine entfernte Folie, die noch in einer anderen Präsentation läuft, kommt mit ihrem heutigen Inhalt zurück.
- Laufband und Hinweise bleiben, wie sie sind.

## Rechte aktualisieren und Updates

- **„Rechte aktualisieren“ nimmt auch Rechte zurück**, die kein Bildschirm mehr braucht. Eine Vorschau zeigt vorher, was
  dazukommt und was wegfällt ([Einzelheiten](Rechte.md#was-rechte-aktualisieren-zurücknimmt)).
- **Ein Hinweis unten rechts sagt Administratoren Bescheid**, wenn „Rechte aktualisieren“ etwas zu tun hat, auf jeder Seite
  außer im Editor, in den Einstellungen und auf der Handyseite „Steuerung“. „Später“ blendet ihn in diesem Browser für den Tag aus; der Punkt am Menüpunkt
  „Einstellungen“ bleibt.
- **Entzogene Rechte wirken in ChurchTools noch bis zu einer Dreiviertelstunde nach.** Vom Fernseher verschwinden
  zurückgenommene Kalender, Gruppen und Felder sofort.
- **Neue Fassung:** Die Fernseher fragen alle 15 Minuten danach und laden sich selbst neu. Zeigt ein Bildschirm „Ablauf“ oder
  „Liedblatt“, wartet er bis eine Stunde nach dem Ende der Veranstaltung, ebenso nach einer Probe. Solange nennt die Kachel die
  ältere Fassung. Spätestens das nächtliche Neuladen bringt die neue.
- **Anfang und Ende richten sich nach ChurchTools,** nicht nach der Uhr des Fernsehers: „Zeigen ab“ und „Zeigen bis“ einer Folie,
  das Ende eines Hinweises und der Sofortmeldung. Nur wenn der Fernseher seit dem Einschalten keine Verbindung hatte, zählt seine
  eigene Uhr. Der Zeitplan eines Bildschirms wartet, bis die Uhr des Geräts stimmt, und zeigt so lange die Standard-Präsentation.
  Eine ältere Fassung kennt den Zeitraum einer Folie nicht und zeigt sie weiter, bis der Fernseher die neue geladen hat.

## Gesperrte Rechte

Weisungsbefugte können einzelne Rechte in ChurchTools sperren. Auch der Assistent kann sie dann nicht vergeben oder
zurücknehmen. Er nennt die Rechte und hat in dem Fall **nichts verändert**.

**Helfen kann** eine weisungsbefugte Person, die auch „Berechtigungen verwalten“ hat. Sie vergibt das Recht selbst an die
Rolle der Infoscreen-Gruppe oder hebt die Sperre auf (Rechteverwaltung → „Gesperrte Berechtigungen“). Danach den Assistenten
noch einmal starten.

- Weisungsbefugte trägt ein Super-Admin ein: System-Einstellungen → Datenschutz/Sicherheit → Weisungsbefugnis. Für sie selbst
  gilt die Sperre nicht.
- Eine Sperre auf einen einzelnen Kalender gilt nur für diesen.
- Gesperrte Rechte, die eine Rolle schon hat, lässt „Rechte aktualisieren“ stehen und läuft weiter.
