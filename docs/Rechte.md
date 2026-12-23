# Rechte im Infoscreen Designer – wer braucht was?

Zum Nachschlagen für ChurchTools-Administratoren: welche Rolle welche Rechte braucht und woher sie kommen. **Für die Einrichtung
brauchst du diese Seite nicht** – die Rechte vergibt der Assistent ([Einrichtungsanleitung](Einrichtung.md)).

## Die drei Rollen auf einen Blick

| Rolle | Wer | Darf |
| --- | --- | --- |
| **Administrator** | ChurchTools-Admins | Extension installieren, **Einstellungen** öffnen, **Bildschirme anlegen, einstellen, löschen** |
| **Gestalter** | Mitglieder von **„Infoscreen-Designer"** | Folien, Präsentationen, Zeitpläne und Bilder gestalten – nicht die Bildschirme selbst und nicht die Einstellungen |
| **Gerät** | Konten der Fernseher in **„Infoscreen-Devices"** | nur lesen; schreiben nur sein Lebenszeichen |

Auf Wunsch kommen dazu: **„Infoscreen-People"** für den Baustein „Personen" ([unten](#personen--für-den-baustein-personen))
und **„Infoscreen-Musiker"** für die Handysteuerung des Liedblatts ([unten](#musiker--für-die-handysteuerung)).

```mermaid
flowchart LR
    AS["Einrichtungs-<br>assistent"] --> GD["„Infoscreen-Designer“<br>Gestalter"]
    AS --> GV["„Infoscreen-Devices“<br>Fernseher"]
    GD --> M1["Modul: gestalten"]
    GD --> W1["Wiki „Infoscreen“:<br>Bilder hochladen"]
    GD --> R1["alle Räume sehen"]
    GV --> M2["Modul: lesen,<br>Lebenszeichen schreiben"]
    GV --> W2["Wiki „Infoscreen“:<br>Videos laden"]
    GV --> R2["Räume und Dienste,<br>die Bildschirme zeigen"]
    AS -.->|"auf Wunsch"| GP["„Infoscreen-People“<br>Personen auf Bildschirmen"]
    GV --> P2["Gruppe und Mitglieder<br>sehen (nur diese Gruppe)"]
    OB["Öffentlicher Benutzer"] -.->|"öffentliche Kalender"| GV
```

**Rechte vergibt niemand von Hand an Personen.** Der Assistent gibt sie den Gruppen „Infoscreen-Designer",
„Infoscreen-Devices" und, falls angelegt, „Infoscreen-Musiker" ([Einrichtung, Schritt
4](Einrichtung.md#4-gruppen-und-rechte-anlegen-lassen)); du nimmst danach nur Personen auf oder heraus. Mit dem
Assistenten vergibt ein Administrator von Hand nur die Modulrechte der Administratoren ([Schritt
2](Einrichtung.md#2-dir-selbst-die-modulrechte-geben)) und, wenn der Baustein „Personen" Mitglieds- oder Personenfelder
zeigen soll, `10126`, `125` oder `10101` ([unten](#personen--für-den-baustein-personen)).

**Gruppen und Beiträge brauchen kein eigenes Recht** – die Bausteine zeigen nur, was ChurchTools ohnehin öffentlich
zeigt.

## Rechte je Rolle

**Kategorien** sind die Ablagen des Moduls: **Screens**, **Playlists**, **Slides**, **Medien**, **Einstellungen**,
**Entwürfe**, **Status** (Lebenszeichen der Fernseher) und **Steuerung** (der Liedteil, den Musiker vom Handy wählen).

### Modul „Infoscreen Designer"

| Im Assistenten | In der Rechteverwaltung (API) | Administrator | Gestalter | Gerät |
| --- | --- | --- | --- | --- |
| „Infoscreen Designer" sehen | `view` | ✓ | ✓ | ✓ |
| Kategorien sehen | `view custom category` | alle | alle | alle außer Entwürfe |
| – | `create custom category` | ✓ ¹ | – | – |
| Daten in Kategorie sehen | `view custom data` | alle | alle | alle außer Entwürfe |
| Daten in Kategorie erstellen | `create custom data` | alle | Playlists, Slides, Medien, Entwürfe | Status |
| Daten in Kategorie bearbeiten | `edit custom data` | alle | Playlists, Slides, Medien, Entwürfe | Status |
| Daten in Kategorie löschen | `delete custom data` | alle | Playlists, Slides, Medien, Entwürfe | – |
| – | `edit custom category`, `delete custom category` | – | – | – |

¹ Nur damit der Designer beim ersten Öffnen seine Kategorien anlegen kann.

Die Kategorie **Steuerung** steht nicht in der Tabelle:

- Das Gerät bekommt dort „Kategorien sehen" und „Daten in Kategorie sehen", sobald ein Baustein „Liedblatt" gezeigt
  wird **oder** Bildschirme für Proben vom Handy (Einstellungen → Musiker) oder für die Klicksteuerung freigegeben sind.
  Fällt alles davon weg, nimmt „Rechte aktualisieren" die Rechte zurück.
- Gestalter bekommen dasselbe Leserecht, sobald Bildschirme für Proben freigegeben sind, und behalten es; es schadet
  ihnen nicht.

Weil das Gerät die Entwürfe nicht sieht, kann ein Fernseher **nie einen Entwurf zeigen**.

**Die Adresse eines Fernsehers ist ein Schlüssel.** Wer sie samt Token kennt, liest alles, was das Gerätekonto lesen
darf, auch freigegebene interne Kalender und Personen. Schreiben kann er nur in der Kategorie „Status“, dort aber die
Lebenszeichen **aller** Bildschirme ändern oder löschen: ChurchTools vergibt das Recht je Kategorie, nicht je Eintrag,
und prüft das Löschen über „bearbeiten“ (Befunde.md G54). An Bildschirmen, Folien und Einstellungen ändert er nichts.
Ist eine Adresse in falsche Hände geraten, änderst du das Passwort des Gerätekontos (damit gilt sie nicht mehr) und
erzeugst eine neue ([Einrichtung](Einrichtung.md)).

### Wiki – für die Mediathek

| Im Assistenten | In der Rechteverwaltung | Administrator | Gestalter | Gerät |
| --- | --- | --- | --- | --- |
| „Wiki" sehen | „Wiki" sehen (`view`, 501) | ✓ | ✓ | – |
| Wiki-Bereich „Infoscreen" sehen | Einzelne Wiki-Kategorien sehen (`view category`, 502) | ✓ | ✓ | ✓ ² |
| Wiki-Bereich „Infoscreen" bearbeiten | Einzelne Wiki-Kategorien bearbeiten (`edit category`, 503) | ✓ | ✓ | – |

² Für Videos; Bilder kommen ohne Anmeldung.

**Das Bearbeiten eng vergeben:** Wer es hat, kann im Wiki Bilder löschen, an der Warnung der Mediathek vorbei.

### Kalender – für Termine auf den Bildschirmen

| Im Assistenten | In der Rechteverwaltung | Administrator | Gestalter | Gerät |
| --- | --- | --- | --- | --- |
| Einzelnen Kalender sehen | Einzelnen Kalender sehen (`view category`, 403) | für die Vorschau | freigegebene interne Kalender | freigegebene interne Kalender ³ |

³ **Öffentliche Kalender** sieht das Gerät ohne eigenes Recht, über den öffentlichen Benutzer (Berechtigungen →
Benutzer → „Öffentlicher Benutzer" → Kalender). Der Assistent gibt das Recht nur für **interne Kalender, die ein
Administrator für Bildschirme freigegeben hat**; über die Adresse des Fernsehers sind sie dann ganz lesbar.

### Ressourcen – für die Raumbelegung

| Im Assistenten | In der Rechteverwaltung | Administrator | Gestalter | Gerät |
| --- | --- | --- | --- | --- |
| Ressource sehen | Ressource sehen (`view resource`, 205) | für die Vorschau | **alle Räume** | **jeden Raum, den ein Bildschirm zeigt** – alle Räume, sobald ein Termin-Baustein „Raum zeigen" an hat |

Nur Räume, nicht Gegenstände und Fahrzeuge.

### Events – für Dienste am Termin

| Im Assistenten | In der Rechteverwaltung | Administrator | Gestalter | Gerät |
| --- | --- | --- | --- | --- |
| Events von einzelnen Kalendern sehen | Events von einzelnen Kalendern sehen (`view events`, 306) | für die Vorschau | für die Vorschau | **jeden Kalender, dessen Termine Dienste zeigen** |

Das Gerät sieht damit nur zugesagte Dienste aus Dienstgruppen, die „Ohne Berechtigung einsehbar" sind.

### Events und Ablaufpläne – für den Baustein „Ablauf"

| Im Assistenten | In der Rechteverwaltung | Administrator | Gestalter | Gerät |
| --- | --- | --- | --- | --- |
| Events sehen (für den Baustein „Ablauf") | Events (`view`, 301), ohne Daten | – | – | **ja, sobald ein Baustein „Ablauf" oder eine Zeitplan-Regel „Ende des Ablaufs" einen Kalender hat** |
| Events von einzelnen Kalendern sehen | Events von einzelnen Kalendern sehen (`view events`, 306) | – | – | **jeden öffentlichen oder freigegebenen Kalender eines Bausteins „Ablauf" oder einer Zeitplan-Regel „Ende des Ablaufs"** |
| Ablaufpläne für einzelne Kalender sehen | Ablaufpläne für einzelne Kalender sehen (`view agenda`, 331) | – | – | **jeden öffentlichen oder freigegebenen Kalender eines Bausteins „Ablauf" oder einer Zeitplan-Regel „Ende des Ablaufs"** |
| Dienste einzelner Dienstkategorien sehen | Dienste einzelner Dienstkategorien sehen (`view servicegroup`, 304) | – | – | **jede Dienstgruppe, deren Notizen ein Baustein „Ablauf" zeigt, außer den offenen („Ohne Berechtigung einsehbar")** |

Steuerrechte für den Ablauf (Programmpunkte weiterschalten, bearbeiten) vergibt der Assistent nie.

Der Baustein „Liedblatt" liest denselben Ablauf; seine Kalender zählen hier wie die eines Bausteins „Ablauf".

### Lieder – für den Baustein „Liedblatt"

| Im Assistenten | In der Rechteverwaltung | Administrator | Gestalter | Gerät |
| --- | --- | --- | --- | --- |
| Alle Song-Kategorien sehen (für den Baustein „Liedblatt") | Einzelne Song-Kategorien sehen (`view songcategory`, 313), alle Kategorien | – | – | **ja, sobald eine Folie einen Baustein „Liedblatt" zeigt** |

Damit liest das Gerät die Lieder des Ablaufs mit ihren Arrangements und Dateien (ChordPro, `.sng`, `.txt`). Fehlt das
Recht, bleiben die Liedblätter leer, und die Einstellungsseite warnt. Gilt es nur für einzelne Kategorien, zeigt der
Baustein Lieder anderer Kategorien ohne Liedtext; die Einstellungsseite weist darauf hin. Liedtexte auf einem
Bildschirm zu zeigen, fällt unter die CCLI-Lizenz der Gemeinde.

### Musiker – für die Handysteuerung

Die Gruppe **„Infoscreen-Musiker"** legt der Assistent auf der Einstellungsseite „Musiker" an, sobald ein Liedblatt
gezeigt wird. Ihre Rollen lesen Ablauf und Lieder wie das Gerät; auf Screens, Playlists, Slides, Medien und
Einstellungen haben sie kein Recht. Die Beiträge der Gruppe sind abgeschaltet.

| Im Assistenten | In der Rechteverwaltung | Musiker |
| --- | --- | --- |
| „Infoscreen Designer" sehen | `view` | ✓ |
| Steuerung der Musiker sehen (Kategorie „Steuerung") | `view custom category`, `view custom data` | nur Steuerung |
| Steuerung der Musiker anlegen (Kategorie „Steuerung") | `create custom data` | nur Steuerung |
| Steuerung der Musiker ändern (Kategorie „Steuerung") | `edit custom data` | nur Steuerung |
| Steuerung der Musiker löschen (Kategorie „Steuerung") | `delete custom data` | nur Steuerung |
| Stand der Bildschirme sehen (Kategorie „Status") | `view custom category`, `view custom data` | nur Status, und nur solange Bildschirme für Proben oder die Klicksteuerung freigegeben sind |
| Events sehen (für den Baustein „Ablauf") | Events (`view`, 301), ohne Daten | ✓ |
| Events von einzelnen Kalendern sehen | `view events`, 306 | die Kalender der Bausteine „Ablauf" und „Liedblatt" |
| Ablaufpläne für einzelne Kalender sehen | `view agenda`, 331 | dieselben Kalender |
| Alle Song-Kategorien sehen (für den Baustein „Liedblatt") | `view songcategory`, 313, alle Kategorien | ✓ |

Das Leserecht auf **Status** brauchen die Musiker, um zu sehen, was ein Bildschirm zeigt: welche Präsentation läuft, ob
eine Probe gilt und, bei der Klicksteuerung, wo er in seiner Präsentation steht. Freigegeben wird unter Einstellungen →
Musiker („Bildschirme für Proben", „Bildschirme für die Klicksteuerung"); ohne Freigabe nimmt „Rechte aktualisieren"
das Recht zurück. Die Kategorie gibt es erst, wenn ein Administrator die Startseite geöffnet hat.

Die Mitglieder kommen aus den gewählten **Bandgruppen** über die „Automatische Mitgliedschaft" der Gruppe; **von Hand
aufgenommene Mitglieder entfernt der nächste Abgleich.** Zum Einrichten braucht der Assistent „Personen verwalten",
sonst machst du das selbst ([Hintergründe](Administration.md#gruppen-und-mitglieder)).

### Personen – für den Baustein „Personen"

Der Baustein zeigt Mitglieder von Gruppen, die ein Administrator freigegeben hat, und der eigenen Gruppe
„Infoscreen-People", falls angelegt. Welcher Weg wann passt, steht in
[Personen – Hintergründe](Administration.md#personen-auf-den-bildschirmen).

| Im Assistenten | In der Rechteverwaltung | Administrator | Gestalter | Gerät |
| --- | --- | --- | --- | --- |
| Gruppe „Infoscreen-People" inkl. ihrer Gruppenmitglieder sehen | Gruppe inkl. ihrer Gruppenmitglieder sehen (`1104`, global, für diese Gruppe) | für die Vorschau | für die Vorschau | **nur „Infoscreen-People"** – Name, Bild, Rolle |
| – (setzt der Administrator) | Gruppenmitgliedsfelder sehen (`10126`, gruppenintern, bis zum Sicherheitslevel der gewünschten Mitgliedsfelder) | – | – | an der **Rolle, die das Gerät in der Gruppe hat** (oder über eine Obergruppe) |
| Freigegebene Gruppe inkl. ihrer Gruppenmitglieder sehen | Gruppe inkl. ihrer Gruppenmitglieder sehen (`1104`, global, je freigegebener Gruppe) | – | – | **nur die Gruppen, die ein Administrator unter „Personen auf Bildschirmen" freigegeben hat** – Name, Bild, Rolle |
| – (setzt der Administrator, nur für Personenfelder) | Personendaten sehen (`125`, global) **oder** Gruppenmitglieder sehen (`10101`, gruppenintern), bis zum Sicherheitslevel der Felder | – | – | Felder aus dem Profil, etwa Telefon oder E-Mail |

- **`1104` vergibt der Assistent**, beim Speichern der Freigabe. Nimmst du sie zurück, fällt das Recht für diese Gruppe wieder
  weg. Ein `1104`, das du von Hand auf eine andere Gruppe vergeben hast, bleibt stehen.
- **`10126`, `125` und `10101` vergibt er nie** und nimmt sie nie zurück. `125` und `10101` geben schon auf dem ersten
  Sicherheitslevel die E-Mail-Adresse frei und sind nur für [Personenfelder](Administration.md#personenfelder-freischalten)
  nötig. `125` gilt für alle Personen, die das Gerät sieht, `10101` nur für die Mitglieder der einen Gruppe.
- **Reichweite:** Je gezeigter Gruppe zählt das höhere Level aus `125` und `10101`. Angeboten werden nur Felder, die jedes Gerät in
  jeder gezeigten Gruppe sieht ([Sicherheitslevel](Administration.md#sicherheitslevel)).
- **Die Prüfung der Gerätegruppe** nennt als Hinweis, wenn `10126` fehlt oder Personenfelder freigeschaltet sind. Sie warnt, wenn
  - das Gerät mehr sieht, als die Felder brauchen, oder ein Feld außerhalb seiner Reichweite liegt,
  - ein Recht auf ein Level zeigt, das es nicht gibt (ChurchTools nimmt das ohne Fehlermeldung an),
  - `125` ohne freigeschaltete Felder besteht oder `10101` in einer Gruppe, die kein Bildschirm zeigt.
- **Beiträge** sind in „Infoscreen-Devices“ und „Infoscreen-People“ abgeschaltet: Der Gruppentyp „Merkmal“ gibt seinen Rollen sonst
  „Beitrag in Gruppe schreiben“ (`10130`, `10131`, gruppenintern). Vor diesen Rechten warnt die Prüfung nur, solange die Beiträge
  noch eingeschaltet sind.

### ChurchTools selbst – nur für Administratoren

| Bereich | Recht | Wofür |
| --- | --- | --- |
| Administration | „Erweiterungen verwalten" | Extension hochladen und aktualisieren |
| Administration | „Berechtigungen verwalten" | Einstellungen des Designers, der Assistent, „Rechte aktualisieren", Adressen für Fernseher |
| Gruppen | „Gruppen eines Gruppentyps erstellen" und „… sehen" für den gewählten Gruppentyp | „Gruppen und Rechte anlegen" |
| Gruppen | „Gruppen eines Gruppentyps löschen" für diesen Typ | „Automatische Einrichtung rückgängig machen" |
| Gruppen | „Gruppenmitgliedschaften … bearbeiten" für diesen Typ | Gestalter und Gerätekonten aufnehmen |
| Gruppen | statt der drei Zeilen oben: „Gruppen verwalten" | alles davon auf einmal |
| Wiki | „„Wiki" sehen" und „Stammdaten bearbeiten" | den Wiki-Bereich „Infoscreen" anlegen |
| Personen | „Personen erstellen" und „Personen bearbeiten" | das Gerätekonto anlegen |
| Administration | „Personen simulieren, Passwort ändern und Zugang sperren" | dem Gerätekonto ein Passwort setzen |
| Infoscreen Designer | die Modulrechte aus [Schritt 2](Einrichtung.md#2-dir-selbst-die-modulrechte-geben) | Bildschirme anlegen, einstellen, löschen |

Fehlt ein Recht, nennt es die Einstellungsseite. **„Berechtigungen verwalten" ist mächtig** – wer es hat, kann sich jedes
andere Recht selbst geben. Ein **Super-Admin** hat alles davon und braucht auch die Modulrechte nicht ausdrücklich.

## Was „Rechte aktualisieren" zurücknimmt

„Rechte aktualisieren" nimmt auch zurück, was kein Bildschirm mehr braucht, **nur an den Gruppen des Assistenten** und
nur an Kalendern und Räumen, die du selbst siehst. Vorher zeigt eine Vorschau, was wegfällt.

| Im Assistenten | In der Rechteverwaltung (API) | Gruppe | Wann es wegfällt |
| --- | --- | --- | --- |
| Einzelnen Kalender sehen | Einzelnen Kalender sehen (`view category`, 403) | Gerät, Gestalter | Der Kalender ist nicht mehr für Bildschirme freigegeben |
| Events von einzelnen Kalendern sehen | Events von einzelnen Kalendern sehen (`view events`, 306) | Gerät, Musiker | Kein Baustein zeigt mehr Dienste oder Ablauf dieses Kalenders |
| Ablaufpläne für einzelne Kalender sehen | Ablaufpläne für einzelne Kalender sehen (`view agenda`, 331) | Gerät, Musiker | Kein Baustein „Ablauf" und keine Zeitplan-Regel „Ende des Ablaufs" nutzt diesen Kalender mehr |
| Dienste einzelner Dienstkategorien sehen | Dienste einzelner Dienstkategorien sehen (`view servicegroup`, 304) | Gerät | Kein Baustein „Ablauf" zeigt die Notizen dieser Dienstgruppe mehr |
| Events sehen (für den Baustein „Ablauf") | Events (`view`, 301), ohne Daten | Gerät | Kein Baustein „Ablauf" und keine Zeitplan-Regel „Ende des Ablaufs" hat mehr einen Kalender |
| Ressource sehen | Ressource sehen (`view resource`, 205) | Gerät, Gestalter | Der Raum wird nicht mehr gebraucht |
| Freigegebene Gruppe inkl. ihrer Gruppenmitglieder sehen | Gruppe inkl. ihrer Gruppenmitglieder sehen (`1104`) | Gerät | Schon beim Speichern, wenn du die Freigabe zurücknimmst ([oben](#personen--für-den-baustein-personen)) |
| Anlegen von Bildschirmen und Einstellungen | `create custom data` | Gestalter, Gerät, Musiker | immer – das ist Sache der Administratoren |
| Bearbeiten von Bildschirmen und Einstellungen | `edit custom data` | Gestalter, Gerät, Musiker | immer |
| Löschen von Bildschirmen und Einstellungen | `delete custom data` | Gestalter, Gerät, Musiker | immer |

„Alle Song-Kategorien sehen" (313) nimmt „Rechte aktualisieren" **nie** zurück, auch wenn kein Baustein „Liedblatt" mehr
gezeigt wird: Ein Recht für alle Kategorien lässt sich nicht von einem von Hand vergebenen unterscheiden.

**Deshalb an den Gruppen des Assistenten nichts von Hand ergänzen** – wer mehr vergeben will, nimmt eine eigene
Gruppe. Entzogene Rechte wirken bei ChurchTools noch bis zu einer Dreiviertelstunde nach.

## Was brauche ich für …?

| Ich will … | Rolle | Fehlt es, dann … |
| --- | --- | --- |
| den Menüpunkt „Infoscreen Designer" sehen | alle | „Infoscreen Designer" sehen |
| Folien gestalten und speichern | Gestalter | Mitglied in „Infoscreen-Designer" werden |
| Bilder und Videos hochladen | Gestalter | Mitglied in „Infoscreen-Designer" werden |
| einen Bildschirm anlegen, umbenennen, löschen | Administrator | Modulrechte für **Screens** ([Schritt 2](Einrichtung.md#2-dir-selbst-die-modulrechte-geben)) |
| dass der Fernseher Termine zeigt | – | der Kalender muss **öffentlich** oder für Bildschirme freigegeben sein |
| dass der Fernseher Räume, Dienste oder den Ablauf zeigt | Administrator | „Rechte aktualisieren" |
| dass Musiker das Liedblatt vom Handy steuern | Administrator | Gruppe „Infoscreen-Musiker" auf der Einstellungsseite „Musiker" anlegen, Bandgruppen wählen; „Rechte aktualisieren" |
| dass der Fernseher Personen einer Gruppe zeigt | Administrator | die Gruppe unter „Personen auf Bildschirmen" freigeben |
| dass er dazu Mitgliedsfelder zeigt, etwa „Büro" | Administrator | dem Gerät „Gruppenmitgliedsfelder sehen" geben ([Wege](Administration.md#mitgliedsfelder-einer-gruppe-zeigen)) |
| dass der Fernseher Telefon, E-Mail, Ort oder Geburtstag einer Person zeigt | Administrator | in ChurchTools der Gerätegruppe „Personendaten sehen" bis zum Sicherheitslevel der Felder geben, dann unter „Personen auf Bildschirmen" die Personenfelder freischalten ([Schritte](Administration.md#personenfelder-freischalten)) |

Die Startseite des Designers nennt fehlende Rechte selbst.

## Woher die Rechte kommen

- **Über die Gruppen des Assistenten:** Alle Rollen einer Gruppe bekommen dieselben Rechte. Nach einem Update einmal
  **„Rechte aktualisieren"**.
- **Rechte addieren sich.** Was der Personenstatus, der Gruppentyp oder eine andere Gruppe erlaubt, kommt dazu. Ein
  Gerätekonto bekommt deshalb einen Status mit wenig Rechten und gehört in **keine weitere Gruppe**, sonst darf jeder,
  der die Adresse des Fernsehers kennt, mehr. Die Prüfung in den Einstellungen warnt davor und nennt die Herkunft.
- **Gruppenrechte wirken nur, solange die Gruppe „aktiv" ist.**
