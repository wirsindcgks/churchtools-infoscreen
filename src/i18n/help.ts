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
    'Zeigt vor und nach dem Gottesdienst schon den nächsten. Laufende Termine und solche, die in weniger als der gewählten Zeit beginnen, ' +
    'werden ausgelassen. Ein zweiter Gottesdienst am selben Tag erscheint, sobald er weiter entfernt ist. Liegen zwei Termine enger ' +
    'beieinander als die gewählte Zeit, die Zeit kürzer stellen.';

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
                'Was der Baustein zeigt. Eine neue Zeile im Feld ist auch auf dem Bildschirm eine neue Zeile. Schneller geht ein Doppelklick auf den Text ' +
                'direkt auf der Folie. Was nicht in den Rahmen passt, wird abgeschnitten – dann den Rahmen größer ziehen oder die Schrift kleiner ' +
                'stellen.',
        },
        image: {
            term: t.blocks.image,
            text:
                'Das Bild kommt aus der Mediathek; dort lädt man auch neue hoch. Der Fernseher bekommt höchstens 1920 × 1080 Bildpunkte – größere ' +
                'Dateien schaden nicht, werden aber nicht schärfer.',
        },
        video: {
            term: t.blocks.video,
            text:
                'Das Video kommt aus der Mediathek; dort lädt man MP4-Dateien hoch. Es beginnt jedes Mal von vorn, wenn die Folie erscheint, ' +
                'und läuft in Schleife, solange sie steht. Im Designer zeigt die Folie nur ein Standbild.',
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
                'Spielt den Ton des Videos mit. Viele Browser starten Ton erst nach einem Klick auf die Seite; bis dahin läuft das Video stumm, und der ' +
                'Fernseher zeigt einen Knopf „Ton an“.',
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
            text: 'Die Schriftgröße in Bildpunkten der Folie. Die Stufe „Text“ hat 44 px; kleiner ist aus einigen Metern Abstand schnell mühsam.',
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
            text: 'Die Farbe der Schrift. Je stärker sie sich vom Hintergrund abhebt, desto besser liest man sie von weitem.',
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
            text: 'Ein farbiges Band hinter jeder Zeile, wie mit einem Textmarker. Macht Text über unruhigen Bildern lesbar; Farbe und Deckkraft stehen darunter.',
        },
        highlightColor: {
            term: i.highlightColor,
            text: 'Die Farbe des Bandes hinter den Zeilen. Vorgegeben ist die Akzentfarbe des Designs.',
        },
        highlightOpacity: {
            term: i.highlightOpacity,
            text: 'Wie stark das Band deckt, von 0 % bis 100 %. Bei den vorgegebenen 80 % scheint das Bild noch leicht durch.',
        },
        vertical: {
            term: i.vertical,
            text: 'Wo der Text im Rahmen steht: oben, mittig oder unten. Das wirkt nur, wenn der Rahmen höher ist als der Text.',
        },
    },

    /** "Drehung und Deckkraft" – every block. */
    frameLook: {
        intro: 'Dreht den ganzen Baustein oder lässt ihn durchscheinen, gleich, was er zeigt.',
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
            { term: i.tone, text: 'Färbt das Bild: abdunkeln, aufhellen oder in Graustufen. Abgedunkelt oder aufgehellt trägt es Text darüber besser.' },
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
            'Nach Zeit: Jede Folie steht für ihre Anzeigedauer, dann kommt die nächste. Nach Zeit, Klicks greifen ein: dasselbe, aber ein Klick ' +
            'vom Handy oder Presenter springt sofort weiter, danach läuft die Zeit normal weiter. Per Klick: Die Folie bleibt bis zum ' +
            'Weiterschalten stehen; Anzeigedauer und Fortschritt gelten dann nicht. Klicks wirken nur auf Bildschirmen, die unter Einstellungen → ' +
            'Musiker für die Klicksteuerung freigegeben sind.',
    } satisfies HelpItem,

    /** "Form" of that bar (Plan.md 109), the same for every block and for the slide. */
    pageProgressStyle: {
        term: i.progressStyle,
        text:
            'Balken: eine Spur, die sich je Seite füllt, abgesetzt mit Seitenzahl. Segmente: ein Abschnitt je Seite, Beitrag, Bild oder Folie; ' +
            'man sieht, wie viele kommen – ohne Zahl.',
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
                'Die Bilder der Galerie in der Reihenfolge, in der sie erscheinen. Zum Umsortieren ziehen; ✕ nimmt das Bild aus der Galerie, in der ' +
                'Mediathek bleibt es.',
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
                'Was die Uhr zeigt: Uhrzeit, Datum oder beides. Sie geht nach der Uhr des Fernsehers; solange er deren Zeit nach einem Neustart ' +
                'noch nicht bestätigen konnte, bleibt der Baustein leer statt eine falsche Zeit zu zeigen.',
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
                'Ein Text, der statt der Zeit erscheint, solange ein Termin läuft – etwa „Der Gottesdienst hat begonnen“. Ohne Text zählt der Baustein ' +
                'gleich zum nächsten Termin.',
        },
    },

    /** "Darstellung" of the agenda block (Plan.md 118). */
    agenda: {
        intro:
            'Zeigt den laufenden Punkt des Ablaufplans und den nächsten, vor dem Beginn den ersten als „Gleich“. Der Baustein liest nur mit: ' +
            'Weitergeschaltet wird in ChurchTools oder von außen, etwa aus der Präsentationssoftware.',
        view: {
            term: i.view,
            text:
                '„Nativ“ zeigt wie ChurchTools „Jetzt“ oben, „Dann“ darunter und rechts den Countdown im Kreis. „Kacheln“ ist für die Bühne: „Jetzt“ ' +
                'als große Karte mit Restzeit und Signalrahmen, „Dann“ als schmale daneben.',
        },
        tile: {
            term: i.agendaTile,
            text: 'Die Kachel vor dem Titel nennt die geplante Uhrzeit des Punktes oder seine Stelle im Ablauf, etwa „3 von 5“. Lieder ohne Dauer zählen nicht mit.',
        },
        countdownStyle: {
            term: i.agendaCountdownStyle,
            text: 'Ziffern zeigen Minuten und Sekunden, aus der Entfernung am besten lesbar. Der Ring leert sich wie in ChurchTools.',
        },
        signal: {
            term: i.showSignal,
            text: 'Ein Rahmen um „Jetzt“: grün, ab „Gelb ab“ gelb, überzogen rot – zu sehen aus dem Augenwinkel.',
        },
        dark: {
            term: i.agendaDark,
            text: 'Schwarze Kacheln mit weißer Schrift für den Bühnenmonitor. Gilt unabhängig von den Karten im Design und der Farbe unter „Schrift“.',
        },
        groupNotes: 'Notizen aus dem Ablaufplan für eine Dienstgruppe (etwa Band oder Technik) erscheinen unter dem laufenden Punkt. Nur in der Darstellung ' +
            '„Eigene“. Sie stehen für alle sichtbar auf dem Bildschirm – auch die Notizen von Dienstgruppen, die in ChurchTools nicht jeder sehen ' +
            'darf. Damit der Bildschirm sie zeigt, in den Einstellungen „Rechte aktualisieren“ wählen; offene Dienstgruppen brauchen das nicht.',
        next: { term: i.showNext, text: 'Zeigt unter dem laufenden Punkt, was danach kommt.' },
        note: { term: i.showNote, text: 'Die Notiz des Punktes aus dem Ablaufplan – Hinweise fürs Team auf der Bühne. Sie steht für alle sichtbar auf dem Bildschirm.' },
        responsible: { term: i.showResponsible, text: 'Zeigt Dienst und Namen der Eingeteilten, unbesetzte Dienste fallen weg.' },
        song: {
            term: i.showSong,
            text: 'Bei Liedern Tonart und Tempo aus dem Arrangement, in „Jetzt“ und „Dann“. Das Arrangement steht dabei, wenn es nicht das Standard-Arrangement ist.',
        },
        countdown: {
            term: i.showCountdown,
            text: 'Die Restzeit des laufenden Punktes im Kreis rechts – in Minuten, in der letzten Minute in Sekunden. Ist sie um, steht sie mit Minus ' +
                'davor.',
        },
        clock: {
            term: i.agendaClock,
            text: 'Steht kein Ablauf an, zeigt der Baustein auf Wunsch groß die Uhrzeit. Darunter steht immer der nächste Termin mit Ablaufplan. Hängt ' +
                'über dem Bildschirm schon eine Uhr, aus lassen.',
        },
        delay: {
            term: i.showDelay,
            text:
                'Unter dem Kreis steht die „Gesamtzeit“: wie weit der Gottesdienst vom Ablaufplan abweicht. Wie in ChurchTools heißt Minus (in Rot), dass er ' +
                'später dran ist, Plus, dass er voraus ist.',
        },
    },

    /** The block "Liedblatt" (Plan.md 121 B). */
    songsheet: {
        intro:
            'Zeigt den Text des Liedes, das im Ablaufplan gerade dran ist, mit Akkorden über der Silbe. Ist der Punkt kein Lied, aber der nächste, ' +
            'steht dieses Lied da, überschrieben mit „Als Nächstes“; vor dem Beginn zählt der erste Punkt. Der Text kommt aus einer Datei am ' +
            'Arrangement des Liedes in ChurchTools: mit Akkorden aus einer ChordPro-Datei (.chordpro, .cho, .chopro, .crd), sonst ohne Akkorde aus ' +
            'einer .sng- oder .txt-Datei. Liedtexte auf dem Bildschirm zu zeigen fällt unter die CCLI-Lizenz eurer Gemeinde. Copyright und ' +
            'Lizenznummer bleiben deshalb unten stehen – bitte nicht verdecken. Das Gerät braucht das Recht „Einzelne Song-Kategorien sehen“; ohne ' +
            'es steht nur der Kopf mit den Liedangaben da. Musiker wählen den Liedteil auf dem Handy auf der Seite „Steuerung“ der Erweiterung ' +
            '(Adresse …/steuerung); ohne Tipp zeigt das Liedblatt Teil 1 des Liedes.',
        source: {
            term: i.songsheetSource,
            text:
                '„Ablauf“ zeigt das Lied, das im Ablaufplan gerade dran ist. „Probe“ zeigt das Lied, das die Musiker auf der Handyseite „Steuerung“ unter „Probe“ wählen – unabhängig von jedem Termin. ' +
                'Für Proben legst du eine zweite Präsentation mit einem Liedblatt der Quelle „Probe“ an und lässt den Zeitplan zwischen ihr und der Gottesdienst-Präsentation umschalten. Vor der ersten Wahl zeigt der Bildschirm einen QR-Code zur Steuerung.',
        },
        chords: {
            term: i.showChords,
            text:
                'Zeigt die Akkorde über den Silben, wenn die Datei welche enthält. Weicht die Tonart des Arrangements von der der Datei ab (gleiches ' +
                'Geschlecht, Dur oder Moll), werden sie in die des Arrangements übertragen. Ein Liedteil wird nie geteilt; passt er nicht auf den ' +
                'Bildschirm, wird die Schrift kleiner.',
        },
        lead: {
            term: i.songsheetLead,
            text: 'Das nächste Lied erscheint erst, wenn der laufende Punkt nur noch so viele Minuten hat. Während einer langen Predigt bleibt das Liedblatt so leer; ist der Schalter aus, steht das Lied sofort da.',
        },
        pageByTime: {
            term: i.pageByTime,
            text:
                'Ohne Handysteuerung zeigt das Liedblatt den ganzen Text in Spalten und blättert nach der Dauer des Liedes. ' +
                'Ist der Schalter aus, steht Teil 1, bis ein Musiker auf dem Handy weiterschaltet.',
        },
        songs: {
            term: i.songs,
            text:
                'Zeigt, welche Lieder der nächsten vier Wochen Akkorde haben, also eine ChordPro-Datei am Arrangement. „Nur Text“ heißt: nur eine .sng- ' +
                'oder .txt-Datei – das Liedblatt zeigt dann den Text ohne Akkorde. „Nur PDF“ und „Keine Datei“: Das Liedblatt bleibt bei den ' +
                'Liedangaben. Eine ChordPro-Datei bekommt ihr zum Beispiel aus SongSelect und legt sie in ChurchTools am Arrangement ab.',
        },
    },

    /** "Darstellung" of the shape. */
    shape: {
        intro: 'Eine Fläche als Hintergrund für Text, als farbiger Balken oder als Kreis.',
        form: { term: i.shapeForm, text: 'Rechteck oder Ellipse. Eine Ellipse in einem quadratischen Rahmen ist ein Kreis.' },
        kind: {
            term: t.common.fill.kind,
            text: 'Eine Farbe oder ein Verlauf zwischen zwei Farben. Der Winkel gibt die Richtung des Verlaufs: 0° läuft von unten nach oben, 90° von links nach rechts.',
        },
        corners: { term: i.cornerRadius, text: 'Rundet die Ecken des Rechtecks ab, in Bildpunkten. 0 heißt eckig.' },
        border: { term: i.shapeBorder, text: 'Eine Linie um die Form, so breit wie angegeben. 0 nimmt den Rand weg.' },
        borderColor: { term: i.shapeBorderColor, text: 'Die Farbe des Rands. Anfangs ist es die Textfarbe des Designs.' },
    },

    /** "Darstellung" of the line. */
    line: {
        intro: 'Eine waagrechte Linie, etwa als Trenner zwischen Überschrift und Text; schräg oder senkrecht wird sie mit der Drehung.',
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
                'Die Gruppen, deren Beiträge der Baustein zeigt: neueste zuerst, abgelaufene nie. Der Fernseher zeigt nur Beiträge öffentlicher Gruppen ' +
                '– die übrigen sind hier als „nicht öffentlich“ markiert, die Vorschau zeigt sie mit deinen Rechten trotzdem.',
        } satisfies HelpTopic,
        intro: 'Wie die Beiträge erscheinen und welche in Frage kommen.',
        view: {
            term: i.view,
            text: 'Einer nach dem anderen oder mehrere untereinander. „Hervorgehoben“ zeigt je einen Beitrag groß, mit Bild; „Liste“ so viele, wie in den Rahmen passen.',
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
                        'Zeigt nur Gruppen, die ChurchTools auf dieser Homepage öffentlich zeigt. Eine Gruppen-Homepage legt man in ChurchTools ' +
                        'an der Obergruppe an: Einstellungen → Allgemein → Außendarstellung.',
                },
                {
                    term: i.allGroups,
                    text:
                        'Zeigt jede Gruppe der Homepage, auch neue. Ausgeschaltet wählt man Gruppen einzeln und legt ihre Reihenfolge durch Ziehen fest.',
                },
            ],
        } satisfies HelpTopic,
        intro: 'Ob die Gruppen als Karten mit QR-Code erscheinen oder als Liste, und wie lange jede Seite steht.',
        view: {
            term: i.view,
            text:
                '„Hervorgehoben“ zeigt Karten mit QR-Code zur Gruppenseite, „Liste“ so viele Zeilen, wie in den Rahmen passen. ' +
                'Beide blättern, wenn nicht alle Gruppen Platz haben.',
        },
        order: {
            term: i.order,
            text: 'Nach Wochentag, beginnend mit Montag, oder nach Namen. Eine eigene Auswahl behält die Reihenfolge, die man ihr gibt.',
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
                'Was eine Gruppe zeigt. Beschreibung, QR-Code und Bild der Leitung gibt es nur in der Ansicht „Hervorgehoben“. Namen der Leitung erscheinen nur, ' +
                'wenn die Gruppen-Homepage in ChurchTools die Leiter zeigt – dann sind sie ohnehin öffentlich.',
        } satisfies HelpTopic,
    },

    /** The sections of the people block. */
    people: {
        group: {
            intro:
                'Aus welcher Gruppe die Personen kommen: eine vorhandene, die ein Administrator unter Einstellungen → „Personen auf Bildschirmen“ ' +
                'freigegeben hat, oder eine dort auf Wunsch angelegte eigene Gruppe „Infoscreen-People“. Ein Gruppenwechsel setzt Rollen und Angaben ' +
                'zurück, denn sie gehören zur Gruppe. Angaben (Mitgliedsfelder) sieht der Fernseher nur mit dem gruppeninternen Recht ' +
                '„Gruppenmitgliedsfelder sehen“, das ein Administrator ihm gibt; sonst stehen Name, Bild und Rolle da.',
        } satisfies HelpTopic,
        roles: {
            intro: 'Die Rollen der gewählten Gruppe, deren Personen erscheinen. Ohne Auswahl erscheinen alle.',
        } satisfies HelpTopic,
        fields: {
            intro:
                'Was unter dem Namen steht, in der Reihenfolge der Liste (zum Umsortieren ziehen). Die Stecknadel heftet eine Angabe rechts an – in der ' +
                'Liste am rechten Rand, auf Karten rechts oben neben dem Namen (etwa eine Zimmernummer). Zur Wahl stehen die Rolle in der Gruppe, die ' +
                'Mitgliedsfelder der Gruppe (bis zu acht) und die freigeschalteten Personenfelder. Mitgliedsfelder legt man in ChurchTools an der ' +
                'Gruppe an. Der Fernseher sieht nur Felder bis zu der Sicherheitsstufe, die ihm ein Administrator freigegeben hat. Auswahlfelder ' +
                'erscheinen mit dem Namen der Option, ein Kontrollkästchen mit dem Namen des Feldes (nur wenn es angehakt ist), Datum und Zahl in ' +
                'deutscher Schreibweise, Kommentarfelder formatiert. Personenfelder (aus dem Personenprofil, etwa Telefon, E-Mail, Ort, Spitzname, ' +
                'Geburtstag) stehen nur zur Wahl, wenn ein Administrator sie unter Einstellungen → Personen freigeschaltet hat; nimmt er eines zurück, ' +
                'verschwindet es sofort vom Fernseher. Der Geburtstag erscheint nur als Tag und Monat, nie mit dem Jahr. Die Angaben stehen auf dem ' +
                'Fernseher für alle, die vorbeigehen – wähle nur, was die Personen dort sehen lassen wollen.',
        } satisfies HelpTopic,
        name: {
            intro:
                'Wie der Name auf Karte und Liste zusammengesetzt wird. Platzhalter in geschweiften Klammern: {firstName} (Vorname), {lastName} ' +
                '(Nachname) und die Schlüssel freigeschalteter Personenfelder, etwa {nickname}. Die Schnellwahl setzt ein gängiges Muster, „Feld ' +
                'einfügen“ einen Platzhalter an die Stelle des Cursors. Ein leeres Feld lässt seinen Platzhalter weg, Klammern ohne Inhalt verschwinden ' +
                'mit – „{nickname} ({firstName}) {lastName}“ wird für jemanden ohne Spitzname zu „Valentin Mustermann“. Ein Personenfeld erscheint nur, ' +
                'wenn ein Administrator es freigeschaltet hat. Die Reihenfolge der Personen richtet sich weiter nach Vor- und Nachname.',
        } satisfies HelpTopic,
        intro: 'Wie die Personen erscheinen: Ansicht, Reihenfolge, Bild, wie viele auf einer Seite stehen und wie lange jede Seite bleibt.',
        layout: { term: i.view, text: 'Karten zeigen jede Person mit Bild in einem Raster aus Spalten und Reihen. Die Liste zeigt eine Zeile je Person (kleines rundes Bild, ' +
            'Name, gewählte Angaben) und passt, wo viele Personen auf eine Seite sollen. Beide blättern, wenn nicht alle Platz haben.' },
        sort: { term: i.order, text: 'Nach Nachname, nach Vorname oder nach Rolle – in der Reihenfolge der Rollen in ChurchTools, darin nach Nachname.' },
        picture: { term: i.showPicture, text: 'Zeigt das Bild, das die Person in ChurchTools hat. Ohne Bild steht dort der Anfangsbuchstabe.' },
        imageShape: { term: i.imageShape, text: 'Das Bild rund wie ein Profilbild oder als Quadrat mit denselben Ecken wie die Karte – in Karten und Liste.' },
        grid: { term: i.columns, text: 'Nur bei Karten: wie viele nebeneinander und untereinander auf einer Seite stehen, je 1 bis 6. Passen nicht alle Personen darauf, ' +
            'blättert der Baustein.' },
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
                        'Zeigt, wofür der Raum gebucht ist. Buchungstitel können Namen enthalten, etwa „Gespräch Familie X“ – für solche Räume ausschalten, ' +
                        'dann steht dort „Belegt“.',
                },
            ],
        } satisfies HelpTopic,
        intro: 'Ob der Baustein mehrere Räume im Überblick zeigt oder das Türschild eines Raums.',
        view: {
            term: i.view,
            text:
                '„Übersicht“ zeigt die Belegung aller gewählten Räume und blättert, wenn sie nicht auf eine Seite passt. ' +
                '„Türschild“ zeigt den ersten Raum der Liste: was gerade läuft, bis wann er frei ist und was danach kommt.',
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
                'Der Link zu einem Profil, etwa instagram.com/gemeinde; mit Enter kommt er in die Liste. Der Designer erkennt Zeichen und Name aus dem ' +
                'Link, ohne Abfrage im Internet. Ein Baustein fasst höchstens 12 Profile.',
        },
        list: {
            intro: 'Die Profile in der Reihenfolge, in der sie erscheinen; zum Umsortieren ziehen.',
            items: [
                { term: i.socialLink, text: 'Der Link zum Profil. Ändert man ihn, erkennt der Designer Zeichen und Name neu.' },
                { term: i.socialLabel, text: 'Ersetzt den aus dem Link erkannten Namen, etwa durch „@gemeinde“. Bleibt das Feld leer, gilt der erkannte Name.' },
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
                'Die Adresse der Seite im Rahmen oder ihr Einbettungscode. Sie gilt nach Enter oder beim Verlassen des Feldes; erst dann lädt die ' +
                'Seite. Aus einem Einbettungscode („iframe“), wie ihn Karten, Umfragen oder Pinnwände anbieten, wird nur die Adresse übernommen. Viele ' +
                'Seiten verbieten das Einbetten, auch manche Gemeinde-Website – dann bleibt der Rahmen leer oder zeigt einen Fehler; man sieht es ' +
                'gleich auf der Folie. Die Seite wird nur gezeigt, nicht bedient. Ohne Netz bleibt der Rahmen leer.',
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
                'Was der Code enthält, meist eine Adresse mit https://. Je kürzer der Inhalt, desto gröber das Muster – ' +
                'und desto weiter weg kann man noch fotografieren.',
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
                    'Zeigt das Logo aus den Gemeindeinfos von ChurchTools. Ist es auf dem Hintergrund schlecht zu sehen, nimmt „Logo wählen“ ein eigenes ' +
                    'aus der Mediathek; „Logo zurücksetzen“ nimmt wieder das aus ChurchTools.',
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
            'Was hinter allen Bausteinen der Folie liegt: eine Farbe, ein Verlauf oder ein Bild aus der Mediathek. Ein Bild füllt die ganze Folie, ' +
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
            text: 'Wie viele Termine die Liste höchstens zeigt, die nächsten zuerst. Für alle Termine des Zeitraums „Alle Termine, seitenweise“ einschalten.',
        },
        showAll: {
            term: i.showAll,
            text:
                'Zeigt jeden Termin des Zeitraums und blättert, wenn nicht alle auf eine Seite passen. Darunter steht die Zahl der Seiten; reicht die ' +
                'Dauer der Folie nicht, läuft sie länger.',
        },
        skipSoon: { term: i.skipSoonList, text: SKIP_SOON_TEXT },
        secondsPerPage: { term: i.secondsPerPage, text: 'Wie lange jede Seite stehen bleibt, bevor die Liste weiterblättert. Vorgegeben sind 10 Sekunden.' },
    },

    /** "Räume zeigen für" of the appointment blocks. */
    roomsFor: {
        intro: 'Für welche Kalender und Räume der gebuchte Raum genannt wird. Ein abgeschalteter Raum wird nur nicht genannt; der Termin bleibt in der ' +
            'Liste.',
    } satisfies HelpTopic,
};
