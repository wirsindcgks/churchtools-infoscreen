/**
 * What the store says to the designer (Plan.md 79, B1): conflicts, missing documents, the names of what it
 * creates. Apart from `designer.ts` because the player imports the store and must not pull in the designer's
 * texts. German values, English keys; a text with a number or a name is a function.
 */
export const tr = {
    slugTaken: (slug: string) => `Die Adresse „${slug}" ist schon vergeben.`,
    /** Thrown for screens, presentations, schedules and the design alike – so it names none of them. */
    conflict: (revision: number, by: string | undefined) =>
        `Inzwischen wurde ein neuerer Stand gespeichert (Stand ${revision}` + (by ? `, von ${by}` : '') + ').',
    slideConflict: (name: string, playlist: string | null, by: string | undefined) =>
        `Die Folie „${name}" wurde inzwischen geändert` +
        (playlist ? ` (in „${playlist}")` : '') +
        (by ? `, von ${by}` : '') +
        '.',
    /** A tab from before an update of the extension: it must not save over what the newer one stored. */
    newerData: 'Der Infoscreen Designer wurde inzwischen aktualisiert. Bitte lade diese Seite neu – mit dem alten Stand würde Speichern neue Inhalte löschen. Hilft das nicht, installiert ein Administrator die neueste Version.',
    /** Some slides arrived, the presentation did not: screens may show both states mixed. */
    partlyPublished: (reason: string) =>
        `Nur ein Teil der Folien wurde veröffentlicht (${reason}). Deine Änderungen sind noch da – bitte veröffentliche noch einmal.`,
    draftConflict: (revision: number, by: string | undefined) =>
        `Der Entwurf wurde inzwischen weitergeführt (Stand ${revision}` + (by ? `, von ${by}` : '') + ').',
    draftsUnavailable: 'Entwürfe sind nicht verfügbar: Die Kategorie „Entwürfe" fehlt, oder das Recht darauf.',
    controlUnavailable: 'Die Steuerung ist nicht eingerichtet: Die Kategorie „Steuerung" fehlt, oder das Recht darauf.',
    playlistNotFound: 'Diese Präsentation gibt es nicht (mehr).',
    playlistInUse: (screens: string[]) =>
        `Die Präsentation läuft noch auf ${screens.map((s) => `„${s}"`).join(', ')}. Erst dort im Zeitplan eine andere wählen.`,
    playlistEmbedded: (names: string[]) =>
        `Die Präsentation ist eingebettet in ${names.map((n) => `„${n}"`).join(', ')}. Erst dort die Einbettung entfernen.`,
    templateInUse: (names: string[]) =>
        `Diese Vorlage steckt noch in: ${names.join(', ')}. Zuerst dort lösen oder entfernen.`,
    /** A playlist whose slides exist only as drafts. */
    draftSuffix: (name: string) => `${name} (Entwurf)`,
    playlistMissing: 'Präsentation fehlt.',
    slideMissing: 'Folie fehlt.',
    slideTooFull: (name: string) => `Die Folie „${name}“ ist zu voll. Verteile die Bausteine auf zwei Folien.`,
    /** Documents without a name of their own. */
    kinds: { theme: 'Design', settings: 'Einstellungen', schedule: 'Zeitplan', alert: 'Sofortmeldung' },
    tooLarge: (name: string) => `„${name}“ ist zu groß zum Speichern. Entferne etwas daraus.`,
    templateMissing: 'Vorlage fehlt.',
    mediaMissing: 'Medium fehlt.',
    slideMissingInStore: (id: string) => `Folie ${id} fehlt im Speicherstand.`,
    playlistMissingInStore: (id: string) => `Präsentation ${id} fehlt im Speicherstand.`,
    embedMissing: (id: string) => `Die eingebettete Präsentation ${id} gibt es nicht mehr.`,
    embedEmbeds: (name: string) => `„${name}" bettet selbst eine Präsentation ein und lässt sich deshalb nicht einbetten.`,
    embedEmbedded: (names: string) => `Diese Präsentation ist in „${names}" eingebettet und kann deshalb selbst nichts einbetten.`,
    otherFormat: (staged: string, current: string) => `„${staged}" ist für ein anderes Format gestaltet als „${current}".`,
    newSlide: 'Neue Folie',
    newPlaylist: 'Neue Präsentation',
    themeName: 'Design',
    settingsName: 'Einstellungen',
    copyOf: (name: string) => `${name} (Kopie)`,
};
