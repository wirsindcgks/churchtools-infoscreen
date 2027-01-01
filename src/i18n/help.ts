/**
 * The texts of the help bar (Plan.md 98, D), ordered by the section of the inspector they explain. The first sentence of
 * each item is also the tip on its label (Plan.md 98, C), so it has to stand alone; the rest is for the bar only.
 * Texts that several blocks share and that were written before D stay under their keys in `designer.ts`.
 */
import type { HelpItem, HelpTopic } from '../designer/help/types';
import { t } from './designer';

const i = t.inspector;

/** Plan.md 140: the help of the skip, the same for the next appointment and the list. */
const SKIP_SOON_TEXT =
    'Zeigt vor und nach dem Gottesdienst schon den nächsten. Ausgelassen wird, was gerade läuft oder in weniger als der gewählten Zeit ' +
    'beginnt. Liegen zwei Termine enger beieinander als die gewählte Zeit, stell sie kürzer.';

export const th = {
    /** The page "Verlauf" (Plan.md 100). */
    history: {
        intro:
            'Wer wann etwas gespeichert hat: eine Zeile je Vorgang, die letzten 30 Tage. So weißt du bei einer überraschenden Änderung, wen du ' +
            'fragen kannst. Die Zeilen sagen, was und wo geändert wurde, nicht jedes einzelne Feld.',
        items: [
            {
                term: 'Person',
                text: 'Zeigt nur die Änderungen einer Person. Zur Wahl stehen alle, die in den letzten 30 Tagen etwas gespeichert haben.',
            },
            {
                term: 'Bereich',
                text: 'Zeigt nur Präsentationen, Bildschirme, das Design, Vorlagen, Medien oder die Einstellungen des Moduls.',
            },
            {
                term: 'Nicht fälschungssicher',
                text: 'ChurchTools merkt sich zu einem Eintrag keinen Urheber, den Namen trägt der Designer ein. Der Verlauf hilft beim Nachfragen, er ist kein Beweis.',
            },
        ] satisfies HelpItem[],
    },

    /** Loose fields at the top of a block, shown under "Allgemein". */
    general: {
        text: {
            term: i.text,
            text:
                'Was der Baustein zeigt; geht auch per Doppelklick auf der Folie. Zeilenumbrüche bleiben. Was nicht in den Rahmen passt, ' +
                'wird abgeschnitten – dann den Rahmen vergrößern oder die Schrift verkleinern.',
        },
        image: {
            term: t.blocks.image,
            text:
                'Das Bild kommt aus der Mediathek; dort lädt man auch neue hoch. Der Fernseher zeigt höchstens 1920 × 1080 Bildpunkte, ' +
                'größere Dateien werden nicht schärfer.',
        },
        video: {
            term: t.blocks.video,
            text:
                'Das Video kommt aus der Mediathek; dort lädt man MP4-Dateien hoch. Es beginnt mit der Folie von vorn und läuft in ' +
                'Schleife. Im Designer steht nur ein Standbild.',
        },
        videoRuntime: {
            term: t.help.terms.runtime,
            text:
                'Die Folie dauert mindestens so lange wie das Video. Der Fernseher lädt es mit der Präsentation vorab und spielt es dann auch ohne Netz, ' +
                'solange sein Speicher reicht.',
        },
        sound: {
            term: i.sound,
            text:
                'Spielt den Ton des Videos mit. Viele Browser starten ihn erst nach einem Klick; bis dahin läuft das Video stumm, und auf ' +
                'dem Fernseher steht ein Knopf „Ton an“.',
        },
        slideshowAdd: {
            term: i.addImages,
            text:
                'Wählt mehrere Bilder auf einmal aus der Mediathek; sie kommen in der Reihenfolge des Anklickens ans Ende der Galerie. Eine Galerie ' +
                'fasst höchstens 30 Bilder.',
        },
    } satisfies Record<string, HelpItem>,

    /** "Schrift" – items by field; `FontSection` takes the ones it shows. */
    font: {
        intro:
            'Wie der Text dieses Bausteins aussieht. Größen zählen in Bildpunkten der Folie (quer 1920 × 1080); der Fernseher skaliert die ganze ' +
            'Folie, das Verhältnis bleibt.',
        level: {
            term: i.textLevel,
            text:
                'Setzt Größe und Stärke auf einmal: Überschrift, Untertitel oder Text, passend zueinander und zur Folie. Ändert man Größe oder Stärke ' +
                'von Hand, ist keine Stufe mehr gewählt.',
        },
        family: {
            term: i.fontFamily,
            text:
                'Die Schrift des Textes. Oben steht die des Designs, darunter die eigenen Schriften der Gemeinde und alle übrigen. Eigene lädt man auf ' +
                'der Seite „Design“ hoch.',
        },
        size: {
            term: i.fontSize,
            text:
                'Die Schriftgröße in Bildpunkten der Folie, nicht in Punkt (pt). Werte aus einer üblichen PowerPoint-Folie (16:9) einfach verdoppeln: ' +
                '24 pt sind hier 48 px. Die Stufe „Text“ hat 44 px; kleiner ist aus einigen Metern Abstand schnell mühsam.',
        },
        weight: {
            term: i.fontWeight,
            text: 'Wie kräftig die Buchstaben sind: Normal, Halbfett oder Fett. Fehlt einer Schrift eine Stärke, nimmt der Browser die nächstliegende.',
        },
        uppercase: {
            term: i.uppercase,
            text: 'Zeigt den Text in Großbuchstaben, ohne ihn zu ändern.',
        },
        color: {
            term: t.common.fill.solid,
            text: 'Die Farbe der Schrift. Je stärker der Kontrast zum Hintergrund, desto besser liest man sie von weitem.',
        },
        align: {
            term: i.align,
            text: 'Richtet die Zeilen links, mittig oder rechts im Rahmen des Bausteins aus.',
        },
        lineHeight: {
            term: i.lineHeight,
            text: 'Der Abstand zwischen den Zeilen. Eng passt zu großen Überschriften über mehrere Zeilen, Weit zu längerem Text.',
        },
        letterSpacing: {
            term: i.letterSpacing,
            text: 'Der Abstand zwischen den Buchstaben. Weit liest sich gut in Großbuchstaben, Eng bei sehr großer Schrift.',
        },
        shadow: {
            term: i.shadow,
            text: 'Ein weicher oder kräftiger Schatten hinter den Buchstaben. Hilft, wenn der Text über einem Bild oder Video steht.',
        },
        highlight: {
            term: i.highlight,
            text: 'Ein farbiges Band hinter jeder Zeile, wie mit einem Textmarker. Macht Text über unruhigen Bildern lesbar.',
        },
        highlightColor: {
            term: i.highlightColor,
            text: 'Die Farbe des Bandes hinter den Zeilen. Vorgegeben ist die Akzentfarbe des Designs.',
        },
        highlightOpacity: {
            term: i.highlightOpacity,
            text: 'Wie stark das Band deckt, von 0 % bis 100 %. Vorgegeben sind 80 %.',
        },
        vertical: {
            term: i.vertical,
            text: 'Wo der Text im Rahmen steht: oben, mittig oder unten. Wirkt nur, wenn der Rahmen höher ist als der Text.',
        },
        details: {
            term: i.textDetails,
            text:
                'Wie groß die Angaben neben dem Titel sind: Uhrzeit, Ort, Untertitel und Beschreibung. Bei „Groß“ passen je nach Darstellung weniger Einträge auf ' +
                'eine Seite.',
        },
        place: {
            term: i.textPlace,
            text: 'Wie groß der Ort ist, unabhängig von Uhrzeit und Untertitel. Solange du nichts wählst, ist er so groß wie die Nebenangaben.',
        },
    },

    /** "Drehung und Deckkraft" – every block. */
    frameLook: {
        intro: 'Dreht den ganzen Baustein oder lässt ihn durchscheinen.',
        items: [
            {
                term: i.rotation,
                text:
                    'Dreht den Baustein um seine Mitte, von −180° bis 180°. Auf der Folie geht es auch mit dem Drehgriff am Rahmen; er rastet alle 45° ein, ' +
                    'mit gedrückter Umschalttaste nicht.',
            },
            { term: i.opacity, text: 'Wie sichtbar der Baustein ist, von 0 % (unsichtbar) bis 100 %. Dazwischen scheint durch, was dahinter liegt.' },
        ],
    } satisfies HelpTopic,

    /** "Anordnen" – every block; "Im Bereich fest" only where the slide has a layout. */
    arrange: {
        intro:
            'Ein einzelner Baustein richtet sich an der Folie aus, mehrere gewählte aneinander; eine Gruppe zählt wie ein Baustein. Verteilen setzt ' +
            'gleiche Abstände und braucht mindestens drei Bausteine oder Gruppen.\n\nEbene 1 liegt ganz hinten, die höchste ganz vorne. Die vier ' +
            'Knöpfe holen den Baustein ganz nach vorne, eine Ebene nach vorne, eine nach hinten oder ganz nach hinten.',
        regionFixed: { term: i.regionFixed, text: i.regionFixedInfo },
    },

    /** "Genaue Maße" – every block. */
    measures: {
        intro:
            'Lage und Größe des Bausteins in Bildpunkten der Folie (quer 1920 × 1080, hochkant 1080 × 1920). X zählt vom linken, Y vom oberen Rand ' +
            'bis zur linken oberen Ecke des Bausteins. Ist der Baustein im Bereich fest, gibt die Aufteilung die Maße vor.',
    } satisfies HelpTopic,

    /** Corners and shadow of a picture, video or gallery that fills its frame (`PictureFrameFields`). */
    pictureFrame: {
        corners: { term: i.cornerRadius, text: 'Rundet die Ecken ab, in Bildpunkten. 0 heißt eckig; das Feld steht nur bei „Füllen“.' },
        shadow: { term: i.shadow, text: 'Ein Schatten unter dem Rahmen, weich oder kräftig. Er hebt den Baustein vom Hintergrund ab.' },
    } satisfies Record<string, HelpItem>,

    /** "Darstellung" of the image block. */
    image: {
        intro: 'Wie das Bild im Rahmen sitzt und wirkt.',
        items: [
            {
                term: i.fit,
                text:
                    'Ob das Bild ganz zu sehen ist oder den Rahmen füllt. „Ganz zeigen“ lässt bei unpassendem Seitenverhältnis freie Ränder, „Füllen“ ' +
                    'schneidet ab, was übersteht.',
            },
            { term: i.tone, text: 'Dunkelt das Bild ab, hellt es auf oder macht es grau. Text darüber liest sich dann besser.' },
            {
                term: i.cropChoose,
                text:
                    'Bei „Füllen“ der Teil des Bildes, der sichtbar bleibt. Auf der Folie verschiebt man das Bild im Rahmen und vergrößert es mit „Zoom“; ' +
                    '„Fertig“ übernimmt, „Zurücksetzen“ nimmt wieder die Mitte.',
            },
        ],
    },

    /** "Darstellung" of the video block. */
    video: {
        intro: 'Wie das Video im Rahmen sitzt.',
        fit: {
            term: i.fit,
            text:
                'Ob das Video ganz zu sehen ist oder den Rahmen füllt. „Ganz zeigen“ lässt bei unpassendem Seitenverhältnis freie Ränder, „Füllen“ ' +
                'schneidet ab, was übersteht.',
        },
    },

    /** "Fortschritt" of the blocks that turn by themselves (Plan.md 105); `next` names what comes next. */
    pageProgress: (next: string): HelpItem => ({
        term: i.pageProgress,
        text: `Ein dünner Balken unten im Baustein zeigt, wann ${next} kommt. Aus ändert nichts am Takt. Zeigt die Präsentation ihren Fortschritt, bleibt der des Bausteins aus.`,
    }),

    /** "Weiterschalten" of the presentation (Plan.md 124 B). */
    advance: {
        term: i.advance,
        text:
            'Nach Zeit: Jede Folie steht für ihre Anzeigedauer. Nach Zeit, Klicks greifen ein: Ein Klick vom Handy oder Presenter springt ' +
            'zusätzlich sofort weiter. Per Klick: Die Folie bleibt bis zum Weiterschalten stehen; Anzeigedauer und Fortschritt gelten ' +
            'nicht. Klicks wirken nur auf Bildschirmen, die unter Einstellungen → Musiker für die Klicksteuerung freigegeben sind.',
    } satisfies HelpItem,

    /** "Form" of that bar (Plan.md 109), the same for every block and for the slide. */
    pageProgressStyle: {
        term: i.progressStyle,
        text:
            'Balken: eine Spur, die sich je Seite füllt, abgesetzt mit Seitenzahl. Segmente: ein Abschnitt je Seite, Beitrag, Bild oder ' +
            'Folie, ohne Zahl.',
    } satisfies HelpItem,

    /** "Lage" of that bar (Plan.md 107), the same for every block and for the slide. */
    pageProgressPlacement: {
        term: i.progressPlacement,
        text: 'Abgesetzt: etwas über dem Rand, beim Balken mit Seitenzahl. Am Rand: eine dünne Linie über die ganze Breite, bündig unten, ohne Zahl.',
    } satisfies HelpItem,

    /** "Bilder" and "Darstellung" of the gallery. */
    slideshow: {
        images: {
            intro:
                'Die Bilder in der Reihenfolge, in der sie erscheinen; zum Umsortieren ziehen. ✕ nimmt ein Bild aus der Galerie, nicht aus ' +
                'der Mediathek.',
        } satisfies HelpTopic,
        intro: 'Wie lange jedes Bild steht, wie es wechselt und wie es im Rahmen sitzt.',
        seconds: {
            term: i.secondsPerImage,
            text: 'Wie lange jedes Bild stehen bleibt, von 3 bis 60 Sekunden. Die Folie läuft, bis jedes einmal zu sehen war.',
        },
        transition: {
            term: i.transition,
            text: 'Wie ein Bild dem nächsten Platz macht: überblenden, schieben oder aufdecken. „Ohne“ wechselt sofort.',
        },
        motion: {
            term: i.motion,
            text: 'Ein langsamer Zoom, solange ein Bild steht. „Abwechselnd“ zoomt beim einen Bild hinein, beim nächsten heraus.',
        },
        fit: {
            term: i.fit,
            text:
                'Ob jedes Bild ganz zu sehen ist oder den Rahmen füllt. Vorgegeben ist „Füllen“, das Überstehendes abschneidet; „Ganz zeigen“ lässt ' +
                'freie Ränder.',
        },
    },

    /** "Darstellung" of the clock. */
    clock: {
        view: {
            term: i.view,
            text:
                'Uhrzeit, Datum oder beides, nach der Uhr des Fernsehers. Kann er sie nach einem Neustart noch nicht bestätigen, bleibt ' +
                'der Baustein leer, statt eine falsche Zeit zu zeigen.',
        },
    },

    /** "Darstellung" of the countdown. */
    countdown: {
        intro:
            'Ab einem Tag zeigt der Countdown Tage und Stunden, darunter die Zeit bis auf die Sekunde. Steht kein Termin an, ' +
            'steht dort „Kein Termin in Sicht“.',
        showTitle: { term: i.showTitle, text: 'Nennt den Titel des Termins, bis zu dem gezählt wird.' },
        running: {
            term: i.duringAppointment,
            text:
                'Erscheint statt der Zeit, solange ein Termin läuft, etwa „Der Gottesdienst hat begonnen“. Ohne Text zählt der Baustein ' +
                'gleich zum nächsten Termin.',
        },
    },

    /** "Darstellung" of the agenda block (Plan.md 118). */
    agenda: {
        intro:
            'Zeigt den laufenden Punkt des Ablaufplans und den nächsten, vor dem Beginn den ersten als „Gleich“. Weitergeschaltet wird in ' +
            'ChurchTools oder von außen, etwa aus der Präsentationssoftware.',
        view: {
            term: i.view,
            text:
                '„Nativ“ zeigt wie ChurchTools „Jetzt“ oben, „Dann“ darunter und rechts den Countdown im Kreis. „Kacheln“ ist für die Bühne: „Jetzt“ ' +
                'als große Karte mit Restzeit und Signalrahmen, „Dann“ als schmale daneben.',
        },
        tile: {
            term: i.agendaTile,
            text:
                'Die Kachel vor dem Titel: geplante Uhrzeit des Punktes oder seine Stelle im Ablauf, etwa „3 von 5“. Lieder ohne Dauer zählen ' +
                'nicht mit.',
        },
        countdownStyle: {
            term: i.agendaCountdownStyle,
            text: 'Ziffern zeigen Minuten und Sekunden, aus der Entfernung am besten lesbar. Der Ring leert sich wie in ChurchTools.',
        },
        signal: {
            term: i.showSignal,
            text: 'Ein Rahmen um „Jetzt“: grün, ab „Gelb ab“ gelb, überzogen rot.',
        },
        dark: {
            term: i.agendaDark,
            text: 'Schwarze Kacheln mit weißer Schrift für den Bühnenmonitor, unabhängig vom Design und der Farbe unter „Schrift“.',
        },
        groupNotes:
            'Zeigt Notizen für eine Dienstgruppe, etwa Band oder Technik, unter dem laufenden Punkt; nur in der Darstellung „Kacheln“. Sie ' +
            'stehen für alle sichtbar auf dem Bildschirm, auch wenn sie in ChurchTools nicht jeder sehen darf. Fehlen sie auf dem ' +
            'Fernseher, muss ein Administrator einmal „Rechte aktualisieren“ wählen.',
        next: { term: i.showNext, text: 'Zeigt unter dem laufenden Punkt, was danach kommt.' },
        note: { term: i.showNote, text: 'Die Notiz des Punktes aus dem Ablaufplan. Sie steht für alle sichtbar auf dem Bildschirm.' },
        responsible: { term: i.showResponsible, text: 'Zeigt Dienst und Namen der Eingeteilten, unbesetzte Dienste fallen weg.' },
        song: {
            term: i.showSong,
            text:
                'Bei Liedern Tonart und Tempo des Arrangements, dazu sein Name, wenn es nicht das Standard-Arrangement ist. Gilt für „Jetzt“ ' +
                'und „Dann“.',
        },
        countdown: {
            term: i.showCountdown,
            text: 'Die Restzeit des laufenden Punktes im Kreis rechts, in Minuten, in der letzten Minute in Sekunden. Überzogen steht ein Minus davor.',
        },
        clock: {
            term: i.agendaClock,
            text: 'Zeigt groß die Uhrzeit, wenn gerade kein Ablauf läuft. Darunter steht immer das nächste Event.',
        },
        delay: {
            term: i.showDelay,
            text:
                'Die „Gesamtzeit“ unter dem Kreis: wie weit der Gottesdienst vom Ablaufplan abweicht. Wie in ChurchTools heißt Minus (rot) ' +
                'später, Plus voraus.',
        },
    },

    /** The block "Liedblatt" (Plan.md 121 B). */
    songsheet: {
        intro:
            'Zeigt den Text des laufenden Liedes aus dem Ablaufplan, mit Akkorden über der Silbe. Ist erst der nächste Punkt ein Lied, ' +
            'steht es unter „Als Nächstes“.\n\nText und Akkorde kommen aus einer Datei am Arrangement in ChurchTools: mit Akkorden aus ' +
            'ChordPro (.chordpro, .cho, .chopro, .crd), ohne aus .sng oder .txt. Unter „Lieder“ siehst du, wo eine fehlt. Zeigt nur der ' +
            'Fernseher keinen Text, muss ein Administrator einmal „Rechte aktualisieren“ wählen.\n\nMusiker wählen den Liedteil auf der ' +
            'Handyseite „Steuerung“; ohne Tipp steht Teil 1 da.\n\nLiedtexte zu zeigen fällt unter die CCLI-Lizenz eurer Gemeinde. Copyright und Lizenznummer ' +
            'unten bitte nicht verdecken.',
        source: {
            term: i.songsheetSource,
            text:
                '„Ablauf“ zeigt das Lied, das im Ablaufplan gerade dran ist. „Probe“ zeigt das Lied, das die Musiker auf der Handyseite ' +
                '„Steuerung“ wählen, unabhängig von Terminen; bis dahin steht dort ein QR-Code zur Steuerung. Für Proben legst du eine ' +
                'zweite Präsentation mit einem Liedblatt der Quelle „Probe“ an und lässt den Zeitplan umschalten.',
        },
        chords: {
            term: i.showChords,
            text:
                'Zeigt die Akkorde über den Silben, wenn die Datei welche enthält. Sie werden in die Tonart des Arrangements übertragen, ' +
                'wenn beide Dur oder beide Moll sind. Wie groß der Text ist, stellst du unter „Schrift“ ein.',
        },
        lines: {
            term: i.songsheetLines,
            text:
                'Der Liedtext erscheint in Teilen mit höchstens so vielen Zeilen. Bei weniger Zeilen wird die Schrift größer, dafür ' +
                'schalten die Musiker öfter weiter. Lange Zeilen begrenzt die Breite. ' +
                'Bei „Nach Zeit blättern“ gilt es erst, sobald ein Musiker wählt.',
        },
        sizing: {
            term: i.sizing,
            text:
                '„Automatisch“ macht den Text so groß wie möglich, höchstens doppelt so groß wie unter „Größe“. Bei weniger als 4 „Zeilen je Teil“ darf er weiter wachsen. Alle Teile eines Liedes sind ' +
                'dann gleich groß, der längste bestimmt die Größe. Bei „Feste Größe“ gilt dein Wert ' +
                'im ganzen Lied; lange Zeilen brechen um. Passt ein Teil damit nicht auf den Bildschirm, wird das ganze Lied kleiner. ' +
                'Beides gilt auch für die Anzeige „Kein Lied gewählt“.',
        },
        lead: {
            term: i.songsheetLead,
            text:
                'Das nächste Lied erscheint erst, wenn der laufende Punkt nur noch so viele Minuten hat. So bleibt das Liedblatt während der ' +
                'Predigt leer; ausgeschaltet steht das Lied sofort da.',
        },
        pageByTime: {
            term: i.pageByTime,
            text:
                'Zeigt den ganzen Text in Spalten und blättert nach der Dauer des Liedes, solange kein Musiker auf dem Handy wählt. ' +
                'Ausgeschaltet steht Teil 1, bis ein Musiker weiterschaltet.',
        },
        songs: {
            term: i.songs,
            text:
                'Zeigt, welche Lieder der nächsten vier Wochen Akkorde haben, also eine ChordPro-Datei am Arrangement. „Nur Text“: nur ' +
                'eine .sng- oder .txt-Datei, also ohne Akkorde. „Nur PDF“: Text und Akkorde kommen aus dem PDF, wenn es ein Textblatt ist; bei Noten und Scans geht das nicht. ' +
                '„Keine Datei“: Es stehen nur die Liedangaben da. ' +
                'ChordPro-Dateien gibt es etwa bei SongSelect; leg sie in ChurchTools am Arrangement ab.',
        },
    },

    /** "Darstellung" of the shape. */
    shape: {
        intro: 'Eine Fläche als Hintergrund für Text, als farbiger Balken oder als Kreis.',
        form: { term: i.shapeForm, text: 'Rechteck oder Ellipse. Eine Ellipse in einem quadratischen Rahmen ist ein Kreis.' },
        kind: {
            term: t.common.fill.kind,
            text: 'Eine Farbe oder ein Verlauf zwischen zwei Farben. Winkel 0° läuft von unten nach oben, 90° von links nach rechts.',
        },
        corners: { term: i.cornerRadius, text: 'Rundet die Ecken des Rechtecks ab, in Bildpunkten. 0 heißt eckig.' },
        border: { term: i.shapeBorder, text: 'Eine Linie um die Form, so breit wie angegeben. 0 nimmt den Rand weg.' },
        borderColor: { term: i.shapeBorderColor, text: 'Die Farbe des Rands. Anfangs ist es die Textfarbe des Designs.' },
    },

    /** "Darstellung" of the line. */
    line: {
        intro: 'Eine waagrechte Linie, etwa zwischen Überschrift und Text; schräg oder senkrecht wird sie mit der Drehung.',
        items: [
            { term: t.common.fill.solid, text: 'Die Farbe der Linie.' },
            { term: i.lineThickness, text: 'Wie dick die Linie ist, in Bildpunkten der Folie. Wird sie dicker als ihr Rahmen, wächst der Rahmen mit.' },
            { term: i.lineDash, text: 'Durchgezogen oder gestrichelt.' },
        ],
    } satisfies HelpTopic,

    /** "Darstellung" of the next appointment; "Raum zeigen" comes from `appointment-help.ts`. */
    nextAppointment: {
        intro: 'Wie der nächste Termin der gewählten Kalender aussieht.',
        view: {
            term: i.view,
            text:
                '„Schlicht“ zeigt den Termin als Text, „Hervorgehoben“ als Karte. „Wie im Design“ folgt der Wahl auf der Seite „Design“.',
        },
        showCalendar: { term: i.showCalendar, text: 'Zeigt auf der Karte, aus welchem Kalender der Termin stammt.' },
        skipSoon: { term: i.skipSoon, text: SKIP_SOON_TEXT },
        showImage: {
            term: i.showAppointmentImage,
            text: 'Zeigt das Bild des Termins aus ChurchTools neben dem Text. Hat der Termin keins, bekommt der Text den ganzen Platz.',
        },
    },

    /** The sections of the posts block. */
    posts: {
        groups: {
            intro:
                'Die Gruppen, deren Beiträge der Baustein zeigt: neueste zuerst, abgelaufene nie. Der Fernseher zeigt nur öffentliche ' +
                'Gruppen. Beiträge der als „nicht öffentlich“ markierten siehst du nur in der Vorschau, mit deinen Rechten.',
        } satisfies HelpTopic,
        intro: 'Wie die Beiträge erscheinen und welche in Frage kommen.',
        view: {
            term: i.view,
            text: '„Hervorgehoben“ zeigt je einen Beitrag groß, mit Bild. „Liste“ zeigt so viele untereinander, wie in den Rahmen passen.',
        },
        count: { term: i.count, text: 'Wie viele Beiträge der Baustein höchstens zeigt, von 1 bis 10, die neuesten zuerst.' },
        period: { term: i.period, text: 'Zeigt nur Beiträge, die höchstens so viele Tage alt sind, von 1 bis 365.' },
        seconds: {
            term: i.secondsPerPost,
            text: 'Wie lange jeder Beitrag stehen bleibt, vorgegeben sind 15 Sekunden. Die Folie läuft, bis jeder einmal zu sehen war.',
        },
        fit: {
            term: i.fit,
            text: 'Ob das Bild des Beitrags ganz zu sehen ist oder seinen Platz füllt. „Füllen“ schneidet Überstehendes ab; welcher Teil bleibt, sagt ' +
                '„Ausschnitt“.',
        },
        focus: { term: i.focus, text: 'Der Teil des Bildes, der beim Zuschneiden sichtbar bleibt. Er gilt für alle Beiträge dieses Bausteins.' },
        details: {
            intro: 'Was ein Beitrag zeigt; Ausgeschaltetes nimmt keinen Platz. Bild und Name gibt es nur in der Ansicht „Hervorgehoben“.',
            items: [{ term: i.postShow.showAuthor, text: 'Der Name der Person, die den Beitrag geschrieben hat.' }],
        } satisfies HelpTopic,
    },

    /** The sections of the groups block. */
    groups: {
        homepage: {
            intro: 'Die Gruppen einer Gruppen-Homepage aus ChurchTools – alle oder eine Auswahl in eigener Reihenfolge.',
            items: [
                {
                    term: i.groupsHomepage,
                    text:
                        'Zeigt nur Gruppen, die ChurchTools auf dieser Homepage öffentlich zeigt. Anlegen: in ChurchTools an der ' +
                        'Obergruppe unter Einstellungen → Allgemein → Außendarstellung.',
                },
                {
                    term: i.allGroups,
                    text:
                        'Zeigt jede Gruppe der Homepage, auch neue. Ausgeschaltet wählst du einzelne und ordnest sie durch Ziehen.',
                },
            ],
        } satisfies HelpTopic,
        intro: 'Karten mit QR-Code oder Liste, und wie lange jede Seite steht.',
        view: {
            term: i.view,
            text:
                '„Hervorgehoben“ zeigt Karten mit QR-Code zur Gruppenseite, „Liste“ so viele Zeilen, wie passen. Beide blättern, wenn ' +
                'nicht alle Platz haben.',
        },
        order: {
            term: i.order,
            text: 'Nach Wochentag ab Montag oder nach Namen. Eine eigene Auswahl behält ihre Reihenfolge.',
        },
        perPage: (wide: boolean): HelpItem => ({
            term: i.groupsPerPage,
            text:
                `Wie viele Karten auf einer Seite stehen, 1 bis 4. In diesem Baustein stehen sie ${wide ? 'nebeneinander' : 'untereinander'}; ` +
                'jede Karte richtet sich nach ihrer eigenen Form – zwei in einem breiten Baustein stehen hochkant.',
        }),
        seconds: (term: string): HelpItem => ({
            term,
            text:
                'Wie lange jede Seite stehen bleibt, vorgegeben sind 15 Sekunden – genug, um den QR-Code zu fotografieren. Die Folie läuft, bis jede ' +
                'Seite einmal zu sehen war.',
        }),
        details: {
            intro:
                'Was eine Gruppe zeigt. Beschreibung, QR-Code und Bild der Leitung gibt es nur bei „Hervorgehoben“. Namen der Leitung ' +
                'erscheinen nur, wenn die Gruppen-Homepage in ChurchTools sie öffentlich zeigt.',
        } satisfies HelpTopic,
    },

    /** The sections of the people block. */
    people: {
        group: {
            intro:
                'Die Gruppe, deren Mitglieder erscheinen. Zur Wahl steht, was ein Administrator unter Einstellungen → „Personen auf ' +
                'Bildschirmen“ freigegeben hat, dazu „Infoscreen-People“, falls angelegt. Ein Wechsel setzt Rollen und Angaben zurück.',
        } satisfies HelpTopic,
        roles: {
            intro: 'Die Rollen der gewählten Gruppe, deren Personen erscheinen. Ohne Auswahl erscheinen alle.',
        } satisfies HelpTopic,
        fields: {
            intro:
                'Was unter dem Namen steht, in der Reihenfolge der Liste (zum Umsortieren ziehen). Die Stecknadel heftet eine Angabe ' +
                'rechts an, etwa eine Zimmernummer.\n\nZur Wahl stehen die Rolle, bis zu acht Mitgliedsfelder der Gruppe und Felder aus dem ' +
                'Profil, etwa Telefon. Fehlt ein Feld oder bleibt es auf dem Fernseher leer, muss ein Administrator es unter ' +
                'Einstellungen → „Personen auf Bildschirmen“ oder in ChurchTools freigeben.\n\nEin Kontrollkästchen erscheint als Name ' +
                'des Feldes, nur wenn es angehakt ist; vom Geburtstag nur Tag und Monat.\n\nDie Angaben stehen für alle sichtbar auf dem Fernseher – wähle ' +
                'nur, was die Personen dort sehen lassen wollen.',
        } satisfies HelpTopic,
        name: {
            intro:
                'Wie der Name zusammengesetzt wird. Am einfachsten wählst du ein Muster aus der Schnellwahl. Eigene Muster bestehen aus ' +
                'Platzhaltern: {firstName} (Vorname), {lastName} (Nachname) und freigeschalteten Personenfeldern, etwa {nickname}. ' +
                'Leere Felder fallen samt ihren Klammern weg. Sortiert wird weiter nach Vor- und Nachname.',
        } satisfies HelpTopic,
        intro: 'Wie die Personen erscheinen und wie lange jede Seite bleibt.',
        layout: { term: i.view, text:
            'Karten zeigen jede Person mit Bild in Spalten und Reihen, die Liste eine Zeile je Person mit kleinem Bild. Beide blättern, wenn ' +
            'nicht alle Platz haben.' },
        sort: { term: i.order, text: 'Nach Nachname, nach Vorname oder nach Rolle – in der Reihenfolge der Rollen in ChurchTools, darin nach Nachname.' },
        picture: { term: i.showPicture, text: 'Zeigt das Bild, das die Person in ChurchTools hat. Ohne Bild steht dort der Anfangsbuchstabe.' },
        imageShape: { term: i.imageShape, text: 'Rund wie ein Profilbild oder als Quadrat mit den Ecken der Karte.' },
        grid: { term: i.columns, text: 'Nur bei Karten: wie viele nebeneinander und untereinander auf einer Seite stehen, je 1 bis 6.' },
        seconds: { term: i.secondsPerPage, text: 'Wie lange jede Seite stehen bleibt, vorgegeben sind 15 Sekunden. Die Folie läuft, bis jede einmal zu sehen war.' },
    },

    /** The sections of the room occupancy. */
    rooms: {
        add: {
            term: i.addAllRooms,
            text: 'Nimmt alle Räume auf, die du sehen darfst, höchstens 30. Einzelne kommen über „+ Raum“ dazu.',
        },
        list: {
            intro:
                'Die Räume in der Reihenfolge, in der sie erscheinen; zum Umsortieren ziehen. Gezeigt werden nur bestätigte Buchungen.',
            items: [
                { term: i.signpost, text: 'Ein kurzer Hinweis, wie man den Raum findet, etwa „1. OG, links“. Er steht beim Namen des Raums.' },
                {
                    term: i.showTitles,
                    text:
                        'Zeigt, wofür der Raum gebucht ist. Buchungstitel können Namen enthalten, etwa „Gespräch Familie X“; ausgeschaltet ' +
                        'steht dort „Belegt“.',
                },
            ],
        } satisfies HelpTopic,
        intro: 'Mehrere Räume im Überblick oder das Türschild eines Raums.',
        view: {
            term: i.view,
            text:
                '„Übersicht“ zeigt die Belegung aller gewählten Räume und blättert, wenn nötig. „Türschild“ zeigt den ersten Raum der ' +
                'Liste: was gerade läuft, bis wann er frei ist und was danach kommt.',
        },
        period: { term: i.period, text: 'Wie viele Tage ab heute der Baustein vorausschaut, von 1 bis 14.' },
        seconds: {
            term: i.secondsPerPage,
            text: 'Wie lange jede Seite der Übersicht stehen bleibt, vorgegeben sind 10 Sekunden. Die Folie läuft, bis jede einmal zu sehen war.',
        },
    },

    /** The sections of the social media block. */
    social: {
        add: {
            term: i.socialAdd,
            text:
                'Der Link zu einem Profil, etwa instagram.com/gemeinde; Enter nimmt ihn auf. Zeichen und Name erkennt der Designer am ' +
                'Link, ohne Abfrage im Internet. Höchstens 12 Profile je Baustein.',
        },
        list: {
            intro: 'Die Profile in der Reihenfolge, in der sie erscheinen; zum Umsortieren ziehen.',
            items: [
                { term: i.socialLink, text: 'Der Link zum Profil. Ändert man ihn, erkennt der Designer Zeichen und Name neu.' },
                { term: i.socialLabel, text: 'Ersetzt den aus dem Link erkannten Namen, etwa durch „@gemeinde“.' },
            ],
        } satisfies HelpTopic,
        look: {
            intro: 'Wie die Profile angeordnet sind und wie ihre Zeichen aussehen.',
            items: [
                { term: i.socialLayout, text: 'Die Profile untereinander oder nebeneinander. Nebeneinander passt gut in eine Fußzeile.' },
                { term: i.socialBrand, text: 'Zeigt jedes Zeichen weiß auf der Farbe seiner Plattform. Ausgeschaltet steht das Zeichen allein in der Schriftfarbe.' },
            ],
        } satisfies HelpTopic,
    },

    /** The web page block. */
    web: {
        address: {
            term: i.webAddress,
            text:
                'Die Adresse der Seite oder ihr Einbettungscode („iframe“). Viele Seiten verbieten das Einbetten: Dann bleibt der Rahmen leer ' +
                'oder zeigt einen Fehler, schon hier auf der Folie. Die Seite lässt sich auf dem Bildschirm nicht bedienen und bleibt ohne ' +
                'Netz leer.',
        },
        look: {
            intro: 'Wie groß die Seite im Rahmen erscheint.',
            items: [
                {
                    term: i.webSize,
                    text: 'Vergrößert oder verkleinert die Seite im Rahmen. Bei 50 % passt mehr hinein, 200 % passt zu Seiten, die fürs Handy gemacht sind.',
                },
            ],
        } satisfies HelpTopic,
    },

    /** The QR code block. */
    qr: {
        content: {
            term: i.qrContent,
            text:
                'Was der Code enthält, meist eine Adresse mit https://. Je kürzer der Inhalt, desto weiter weg kann man ihn fotografieren.',
        },
        look: {
            intro: 'Dunkel auf hell lesen alle Handykameras am sichersten.',
            items: [
                { term: t.common.fill.solid, text: 'Die Farbe des Musters.' },
                { term: t.common.color.background, text: 'Die Farbe hinter dem Muster. Sie muss sich deutlich davon abheben.' },
            ],
        } satisfies HelpTopic,
    },

    /** "Darstellung" of the church header. */
    churchHeader: {
        intro: 'Name und Logo der Gemeinde, wie sie in ChurchTools in den Gemeindeinfos stehen.',
        items: [
            { term: i.showChurchName, text: 'Zeigt den Namen der Gemeinde aus ChurchTools.' },
            {
                term: i.showLogo,
                text:
                    'Zeigt das Logo aus den Gemeindeinfos von ChurchTools. „Logo wählen“ nimmt ein eigenes aus der Mediathek, „Logo ' +
                    'zurücksetzen“ wieder das aus ChurchTools.',
            },
        ],
    } satisfies HelpTopic,

    /** The loose buttons of a template block. */
    template: {
        edit: {
            term: t.templates.edit.start,
            text: 'Öffnet die Vorlage zum Bearbeiten. Änderungen erscheinen auf allen Folien mit dieser Vorlage.',
        },
        unlink: {
            term: t.templates.unlink,
            text: 'Macht aus der Vorlage eigene Bausteine nur für diese Folie; spätere Änderungen an der Vorlage erreichen sie nicht mehr.',
        },
    },

    /** "Hintergrund" of the slide. */
    background: {
        intro:
            'Was hinter allen Bausteinen liegt: eine Farbe, ein Verlauf oder ein Bild aus der Mediathek. Ein Bild füllt die ganze Folie, ' +
            'Überstehendes wird abgeschnitten.',
    } satisfies HelpTopic,

    /** "Darstellung" of the appointment list; "Raum zeigen" depends on the form, see `appointment-help.ts`. */
    appointmentList: {
        intro: 'Wie die Termine aussehen, wie weit die Liste vorausschaut und wie viele sie zeigt.',
        view: {
            term: i.view,
            text:
                'Die Form der Liste: Zeilen, Karten oder die Besucherübersicht. „Wie im Design“ folgt der Wahl auf der Seite „Design“.',
        },
        showCalendar: { term: i.showCalendar, text: 'Zeigt auf jeder Karte, aus welchem Kalender der Termin stammt.' },
        period: { term: i.period, text: 'Wie viele Tage ab heute die Liste vorausschaut, von 1 bis 366.' },
        count: {
            term: i.count,
            text:
                'Wie viele Termine die Liste höchstens zeigt, die nächsten zuerst. Für alle Termine des Zeitraums „Alle Termine, seitenweise“ ' +
                'einschalten.',
        },
        showAll: {
            term: i.showAll,
            text:
                'Zeigt jeden Termin des Zeitraums und blättert, wenn nötig; darunter steht die Zahl der Seiten. Reicht die Dauer der Folie ' +
                'nicht, läuft sie länger.',
        },
        skipSoon: { term: i.skipSoonList, text: SKIP_SOON_TEXT },
        secondsPerPage: { term: i.secondsPerPage, text: 'Wie lange jede Seite stehen bleibt, bevor die Liste weiterblättert. Vorgegeben sind 10 Sekunden.' },
    },

    /** "Räume zeigen für" of the appointment blocks. */
    roomsFor: {
        intro: 'Für welche Kalender und Räume der gebuchte Raum genannt wird. Der Termin bleibt in jedem Fall in der Liste.',
    } satisfies HelpTopic,
};
