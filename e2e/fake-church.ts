/**
 * A made-up church, a "Gemeinde am Markt": calendars, appointments, groups, rooms, pictures and a service with songs, answered
 * in the browser – for the pictures of the documentation (`docs-screenshots.spec.ts`) and the click test (`crawl.ts`). No name,
 * appointment or picture of a real instance.
 */
import type { BrowserContext, Page, Route } from '@playwright/test';

const CALENDARS = [
    { id: 1, name: 'Gottesdienste', color: '#2e7d8c' },
    { id: 2, name: 'Jugend', color: '#c0613f' },
    { id: 3, name: 'Gemeindeleben', color: '#4c9a5f' },
    { id: 4, name: 'Musik', color: '#5c6bc0' },
];

/**
 * A picture as SVG: a gradient and shapes – enough to look like a photo's colours, made of nothing
 * real and without text (wish of the user, 2026-09-29). `_title` only names the picture in this file.
 */
function poster(_title: string, from: string, to: string): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
<rect width="1600" height="900" fill="url(#g)"/>
<circle cx="1260" cy="220" r="260" fill="#ffffff" opacity="0.12"/><circle cx="260" cy="760" r="340" fill="#000000" opacity="0.10"/>
<path d="M0 900L520 470L860 720L1150 520L1600 860V900Z" fill="#000000" opacity="0.14"/></svg>`;
}

/** A person's picture: a plain silhouette on a colour – no face of anyone real, no text. */
function avatar(colour: string): string {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="${colour}"/>
<circle cx="100" cy="78" r="38" fill="#ffffff" opacity="0.85"/><path d="M30 200c0-44 31-72 70-72s70 28 70 72z" fill="#ffffff" opacity="0.85"/></svg>`;
}

const PICTURES: Record<number, string> = {
    77: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><circle cx="200" cy="200" r="190" fill="#ffffff"/><path d="M200 70v260M120 150h160" stroke="#2e7d8c" stroke-width="44" stroke-linecap="round"/></svg>`,
    901: poster('Gottesdienst', '#1d3557', '#2e7d8c'),
    902: poster('Jugendtreff', '#7c2d12', '#c0613f'),
    903: poster('Frühstück', '#14532d', '#4c9a5f'),
    904: poster('Konzert', '#312e81', '#5c6bc0'),
    905: poster('Sommerfest', '#9a3412', '#eab308'),
    911: poster('Hauskreis', '#1e3a8a', '#0ea5e9'),
    912: poster('Jugend', '#7c2d12', '#f97316'),
    913: poster('Kinder', '#14532d', '#84cc16'),
    914: poster('Chor', '#4c1d95', '#a855f7'),
    921: avatar('#0f766e'),
    922: avatar('#b45309'),
    923: avatar('#7c3aed'),
    924: avatar('#be123c'),
    932: poster('Freizeit', '#9a3412', '#f97316'),
};

/** Master data as a group homepage names it (G40): weekdays with ChurchTools' order, Monday first. */
const WEEKDAY = {
    wednesday: { id: 3, name: 'wednesday', nameTranslated: 'Mittwoch', sortKey: 2 },
    thursday: { id: 4, name: 'thursday', nameTranslated: 'Donnerstag', sortKey: 3 },
    friday: { id: 5, name: 'friday', nameTranslated: 'Freitag', sortKey: 4 },
    saturday: { id: 6, name: 'saturday', nameTranslated: 'Samstag', sortKey: 5 },
    sunday: { id: 0, name: 'sunday', nameTranslated: 'Sonntag', sortKey: 6 },
};

function leader(first: string, last: string, picture: number | null): unknown {
    return {
        domainType: 'person',
        title: `${first} ${last}`,
        imageUrl: picture ? `${origin}/images/${picture}/person.svg` : null,
        domainAttributes: { firstName: first, lastName: last, isArchived: false, dateOfDeath: null },
    };
}

/** The homepage "Kleingruppen" of the made-up church, with what ChurchTools shows the public. */
function homepage(): unknown {
    const group = (
        id: number,
        name: string,
        weekday: keyof typeof WEEKDAY,
        time: string,
        target: string,
        category: string,
        color: string,
        note: string,
        picture: number | null,
        leaders: unknown[],
        places: [number | null, number] = [null, 0],
    ) => ({
        id,
        name,
        maxMemberCount: places[0],
        currentMemberCount: places[1],
        requestedSeatsCount: 0,
        allowWaitinglist: false,
        information: {
            note,
            imageUrl: picture ? `${origin}/images/${picture}/gruppe.svg` : null,
            meetingTime: time,
            weekday: WEEKDAY[weekday],
            targetGroup: { name: target, nameTranslated: target, sortKey: 1 },
            groupCategory: { name: category, sortKey: 10 },
            color,
            leader: leaders,
        },
    });
    return {
        showLeaders: true,
        showGroupImages: true,
        groups: [
            group(41, 'Hauskreis Mitte', 'wednesday', '19:30', 'Erwachsene', 'Hauskreise', 'sky',
                'Wir lesen gemeinsam in der Bibel, beten füreinander und teilen den Alltag. Neue sind jederzeit willkommen – **einfach vorbeikommen**.',
                911, [leader('Anna', 'Beispiel', 921), leader('Jonas', 'Muster', 922)], [12, 9]),
            group(42, 'Jugendkreis', 'friday', '19:00', 'Jugendliche', 'Jugend', 'orange',
                'Spiele, Gespräche und Andacht für alle zwischen 13 und 19 Jahren. Einmal im Monat kochen wir zusammen.',
                912, [leader('Lea', 'Sommer', 923)]),
            group(43, 'Kinderkirche', 'sunday', '10:00', 'Kinder', 'Kinder', 'lime',
                'Parallel zum Gottesdienst: Geschichten aus der Bibel, Lieder und Basteln für Kinder von 3 bis 11 Jahren.',
                913, [leader('Tim', 'Kaiser', 924)]),
            group(44, 'Gemeindechor', 'thursday', '20:00', 'Jeder', 'Musik', 'purple',
                'Vierstimmig, von Gospel bis Choral. Notenkenntnisse helfen, sind aber keine Bedingung.',
                914, [leader('Jonas', 'Muster', 922)], [30, 28]),
            group(45, 'Werkstatt-Team', 'saturday', '10:00', 'Erwachsene', 'Dienste', 'teal',
                'Wir reparieren, was im Gemeindehaus anfällt, und bauen für Feste auf.',
                null, [leader('Anna', 'Beispiel', 921)]),
        ],
    };
}

/** Groups with posts switched on, and two posts – for the posts block. */
const POST_GROUPS = [
    { id: 42, name: 'Jugendkreis', settings: { postsEnabled: true, visibility: 'public' } },
    { id: 44, name: 'Gemeindechor', settings: { postsEnabled: true, visibility: 'public' } },
];

function posts(): unknown[] {
    const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
    return [
        {
            id: 2,
            title: 'Sommerfreizeit: Anmeldung offen',
            content: 'Vom 3. bis 10. August fahren wir an die Ostsee. **Anmeldeschluss ist der 30. Juni.**\n\nFragen? Sprich uns nach dem Jugendkreis an.',
            publishedDate: daysAgo(1),
            group: { domainIdentifier: '42', title: 'Jugendkreis', color: { key: 'orange' }, initials: 'JK' },
            imagesMeta: [{ imageUrl: `${origin}/images/932/freizeit.svg`, aspectRatio: 16 / 9 }],
        },
        {
            id: 1,
            title: 'Neue Stimmen gesucht',
            content: 'Für das Konzert im Herbst suchen wir Verstärkung im Tenor und Bass.',
            publishedDate: daysAgo(4),
            group: { domainIdentifier: '44', title: 'Gemeindechor', color: { key: 'purple' }, initials: 'GC' },
            imagesMeta: [],
        },
    ];
}

/** The rooms booked for an appointment (by its number), as `include[]=bookings` sends them – Saal and Jugendkeller of `RESOURCES`. */
const APPOINTMENT_ROOMS: Record<number, number> = { 1: 1, 5: 1, 2: 3 };

function appointments(withBookings: boolean): unknown[] {
    const items = [
        ['Gottesdienst', 'mit Kinderprogramm', 1, 0, 10, 901, 'Kirchsaal'],
        ['Jugendtreff', 'Spieleabend', 2, 1, 19, 902, 'Jugendraum'],
        ['Gemeindefrühstück', '', 3, 3, 9, 903, 'Foyer'],
        ['Chorprobe', '', 4, 4, 19, null, 'Kirchsaal'],
        ['Gottesdienst', 'Erntedank', 1, 7, 10, 901, 'Kirchsaal'],
        ['Konzertabend', 'Chor und Band', 4, 9, 19, 904, 'Kirchsaal'],
        ['Sommerfest', 'für die ganze Familie', 3, 12, 14, 905, 'Gemeindegarten'],
    ] as const;
    return items.map(([title, subtitle, calendar, inDays, hour, picture, place], i) => {
        const start = new Date();
        start.setDate(start.getDate() + 1 + inDays);
        start.setHours(hour, 0, 0, 0);
        const c = CALENDARS.find((x) => x.id === calendar)!;
        return {
            appointment: {
                base: {
                    id: i + 1,
                    title,
                    subtitle,
                    description: '<p>Herzliche Einladung – wir freuen uns auf dich. Für Kinder gibt es ein eigenes Programm.</p>',
                    allDay: false,
                    calendar: { id: c.id, name: c.name, color: c.color },
                    address: { name: place },
                    image: picture ? { imageUrl: `${origin}/images/${picture}/bild.svg` } : null,
                },
                calculated: { startDate: start.toISOString(), endDate: new Date(start.getTime() + 5_400_000).toISOString() },
            },
            ...(withBookings
                ? {
                      bookings: APPOINTMENT_ROOMS[i + 1]
                          ? [{ base: { id: 100 + i, title: 'Buchung', resourceId: APPOINTMENT_ROOMS[i + 1], statusId: 2 } }]
                          : [],
                  }
                : {}),
        };
    });
}

let origin = '';
const WIKI = 50;
const FILES = [
    [905, 'sommerfest-plakat.jpg'],
    [901, 'gottesdienst-einladung.jpg'],
    [902, 'jugendtreff.jpg'],
    [903, 'fruehstueck.jpg'],
    [904, 'konzertabend.jpg'],
] as const;

/** The rooms of the made-up church – and a projector, which the block does not offer. */
const RESOURCE_TYPES = [
    { id: 1, name: 'resource.type.room', nameTranslated: 'Raum', sortKey: 10 },
    { id: 2, name: 'resource.type.item', nameTranslated: 'Gegenstand', sortKey: 20 },
];
const RESOURCES = [
    { id: 1, name: 'Saal', nameTranslated: 'Saal', sortKey: 10, resourceTypeId: 1 },
    { id: 2, name: 'Gruppenraum 1', nameTranslated: 'Gruppenraum 1', sortKey: 20, resourceTypeId: 1 },
    { id: 3, name: 'Jugendkeller', nameTranslated: 'Jugendkeller', sortKey: 30, resourceTypeId: 1 },
    { id: 4, name: 'Beamer', nameTranslated: 'Beamer', sortKey: 40, resourceTypeId: 2 },
];

/**
 * The pictures are taken on an ordinary morning, today at 10:30 – the browser's clock is fixed to it
 * (`fakeChurch`), so that the rooms show a Sunday-like morning whenever the pictures are made. Appointments
 * start tomorrow at the earliest and posts lie days back, so they do not mind.
 */
export const DOC_NOW = (() => {
    const now = new Date();
    now.setHours(10, 30, 0, 0);
    return now;
})();

/** Bookings around `DOC_NOW`: one running, the others to come today. */
function bookings(resourceId: number): unknown[] {
    const at = (minutes: number) => new Date(DOC_NOW.getTime() + minutes * 60_000).toISOString().replace(/\.\d+Z$/, 'Z');
    const make = (id: number, title: string, from: number, to: number) => {
        const base = { id, title, resourceId, statusId: 2, allDay: false, startDate: at(from), endDate: at(to) };
        return { booking: { base, calculated: { startDate: base.startDate, endDate: base.endDate } } };
    };
    if (resourceId === 1) return [make(1, 'Gottesdienst', -30, 60), make(2, 'Chorprobe', 450, 540)];
    if (resourceId === 2) return [make(3, 'Kindergottesdienst', -30, 60), make(4, 'Bibelgespräch', 510, 600)];
    if (resourceId === 3) return [make(5, 'Jugendtreff', 450, 600)];
    return [];
}

/**
 * Every answer of the made-up church; writes stop here. What it does not know goes on to the next route (the made-up church of
 * `church-test.ts`) – unless `onUnknown` is given: then the path is reported and answered with a `404`.
 */
export async function fakeChurch(page: Page | BrowserContext, at: string, onUnknown?: (path: string) => void): Promise<void> {
    origin = at;
    // From this moment on the clock runs: a frozen one makes Vue drop every handler after the first of an event
    // (its time stamp is never later than the handler's), and a press on a block would not choose it.
    await page.clock.setSystemTime(DOC_NOW);
    await page.route('**/images/**', (route) => {
        const id = Number(/\/images\/(\d+)\//.exec(route.request().url())?.[1]);
        return route.fulfill({ contentType: 'image/svg+xml', body: PICTURES[id] ?? poster('Bild', '#334155', '#64748b') });
    });
    // The real one answers with a redirect to the picture; WebKit refuses a made-up redirect.
    await page.route('**/logo', (route) => route.fulfill({ contentType: 'image/svg+xml', body: PICTURES[77] }));
    await page.route('**/api/**', (route: Route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname.replace(/^.*?\/api/, '');
        const json = (data: unknown) => route.fulfill({ json: { data } });
        if (request.method() !== 'GET') return json({});
        if (path === '/whoami') return json({ id: 1, firstName: 'Anna', lastName: 'Beispiel' });
        if (path === '/config') return json({ timezone: 'Europe/Berlin' });
        if (path === '/info') return json({ siteName: 'Gemeinde am Markt' });
        if (path === '/calendars') return json(CALENDARS);
        if (path === '/calendars/appointments') {
            return json(appointments(new URL(request.url()).searchParams.has('include[]')));
        }
        if (path === '/groups') return route.fulfill({ json: { data: POST_GROUPS, meta: { pagination: { lastPage: 1 } } } });
        if (path === '/posts') return json(posts());
        if (path === '/grouphomepages') {
            return json([
                {
                    domainType: 'grouphomepage',
                    domainIdentifier: '1',
                    title: 'Kleingruppen',
                    apiUrl: `${origin}/api/grouphomepages/kleingruppen`,
                    domainAttributes: { parentGroupId: 40, childGroupIds: [41, 42, 43, 44, 45] },
                },
            ]);
        }
        if (path === '/grouphomepages/kleingruppen') return json(homepage());
        if (path === '/services') {
            return json([
                { id: 1, name: 'Predigt', serviceGroupId: 1, hidePersonName: false, sortKey: 10 },
                { id: 2, name: 'Moderation', serviceGroupId: 1, hidePersonName: false, sortKey: 20 },
            ]);
        }
        if (path === '/servicegroups') return json([{ id: 1, name: 'Programm', viewAll: true }]);
        if (path === '/resource/masterdata') return json({ resourceTypes: RESOURCE_TYPES, resources: RESOURCES });
        if (path === '/bookings') {
            const ids = new URL(request.url()).searchParams.getAll('resource_ids[]').map(Number);
            return json(ids.flatMap(bookings));
        }
        if (path === '/wiki/categories') return json([{ id: WIKI, name: 'Infoscreen', inMenu: false }]);
        if (path === `/wiki/categories/${WIKI}/pages`) return json([{ guid: 'p-media', title: 'mediathek' }]);
        if (path.startsWith(`/wiki/categories/${WIKI}/pages/`)) return json({ guid: 'p-main', title: 'main', text: '' });
        if (path === `/files/wiki_${WIKI}/p-media`) {
            return json(
                FILES.map(([id, name], i) => ({
                    id,
                    name,
                    imageUrl: `${origin}/images/${id}/${name}`,
                    imageMetadata: { width: 1600, height: 900 },
                    meta: { createdDate: `2026-09-${20 - i}T10:00:00Z` },
                })),
            );
        }
        // The rights of a designer of the made-up church: the media library's wiki area may be seen and edited.
        if (path === '/permissions/global') {
            return json({
                churchcore: { 'administer persons': true },
                churchwiki: { view: true, 'view category': [WIKI], 'edit category': [WIKI] },
            });
        }
        if (onUnknown) {
            onUnknown(path);
            return route.fulfill({ status: 404, json: { message: 'nicht nachgestellt' } });
        }
        // The rest to the made-up church of `church-test.ts`, if there is one.
        return route.fallback();
    });
}

/** A made-up service that runs since twelve minutes: its agenda with two songs, their sheets, and the live position on the first song. */
export async function answerService(page: Page | BrowserContext): Promise<void> {
    const at = (minutes: number) => new Date(DOC_NOW.getTime() + minutes * 60_000).toISOString();
    const song = (title: string, arrangementId: number) => ({
        type: 'song',
        title: '',
        duration: 300,
        song: { title, arrangementId, key: 'C', bpm: 96, arrangement: 'Standard', isDefault: true },
    });
    const items = [
        { type: 'normal', title: 'Begrüßung', duration: 300 },
        song('Segenslied', 501),
        { type: 'normal', title: 'Predigt', duration: 1800 },
        song('Halleluja', 502),
        { type: 'normal', title: 'Segen', duration: 300 },
    ];
    const chordPro = (title: string) => `{title: ${title}}
{key: C}
{comment: Strophe 1}
[C]Gott segne [G]dich auf [Am]allen [F]Wegen
{comment: Refrain}
[F]Halle[C]luja, [G]Halle[Am]luja
{comment: Strophe 2}
[C]Er trägt uns [G]durch die [Am]Zeit und [F]weiter
{comment: Bridge}
[F]Wir [G]singen [C]heut für [C]dich`;
    await page.route('**/api/events**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/agenda/songs')) {
            const file = (id: number) => ({ name: 'lied.chordpro', fileUrl: `${origin}/files/lied-${id}.chordpro` });
            return route.fulfill({ json: { data: [{ id: 1, arrangements: [{ id: 501, files: [file(501)] }] }, { id: 2, arrangements: [{ id: 502, files: [file(502)] }] }] } });
        }
        if (path.endsWith('/agenda')) return route.fulfill({ json: { data: { calendarId: 1, items } } });
        return route.fulfill({ json: { data: [{ id: 7, name: 'Gottesdienst', startDate: at(-12), endDate: at(60), calendar: { domainIdentifier: '1' } }] } });
    });
    await page.route('**/files/lied-*.chordpro', (route) => route.fulfill({ contentType: 'text/plain', body: chordPro('Lied') }));
    await page.route('**/csrftoken', (route) => route.fulfill({ json: { data: 'token' } }));
    // The old interface answers the live position: the second point (the song) began two minutes ago.
    await page.route(/\?q=churchservice/, (route) =>
        route.fulfill({ json: { status: 'success', data: { pos_id: '2', switchdate: at(-2), addseconds: '0', currentTime: DOC_NOW.getTime() } } }),
    );
}

/** A document for a category of the demo store (`src/dev/demo-kv.ts`); the category is made if it is missing. */
export interface DemoDoc {
    shorty: string;
    name: string;
    doc: Record<string, unknown>;
}

/** Puts documents into the demo store of this browser; those of the module itself get the schema version of the seeded ones. */
export async function addToDemo(page: Page, docs: DemoDoc[]): Promise<void> {
    await page.goto('./'); // seeds the demo store
    await page.waitForFunction(() => localStorage.getItem('infoscreen-designer.demo-store') !== null);
    await page.evaluate((entries) => {
        const key = 'infoscreen-designer.demo-store';
        const state = JSON.parse(localStorage.getItem(key)!) as { nextId: number; categories: { id: number; shorty: string; name: string }[]; values: [number, { id: number; value: string }[]][] };
        const schema = state.values.flatMap(([, list]) => list).map((v) => (JSON.parse(v.value) as { schema?: unknown }).schema).find(Boolean);
        for (const { shorty, name, doc } of entries) {
            let category = state.categories.find((c) => c.shorty === shorty);
            if (!category) state.categories.push((category = { id: state.nextId++, shorty, name }));
            let entry = state.values.find(([id]) => id === category!.id);
            if (!entry) state.values.push((entry = [category.id, []]));
            entry[1].push({ id: state.nextId++, value: JSON.stringify('id' in doc ? { schema, ...doc } : doc) });
        }
        localStorage.setItem(key, JSON.stringify(state));
    }, docs);
}

/** A screen released for rehearsals that shows the songsheet of the service (Plan.md 135): the monitor card of "Steuerung". */
export function releasedScreen(): DemoDoc[] {
    const at = DOC_NOW.toISOString();
    return [
        { shorty: 'steuerung', name: 'Steuerung', doc: { kind: 'rehearsalCatalog', screens: [{ id: 's1', name: 'Bühne' }], playlists: [{ id: 'p1', name: 'Probe' }], clickScreens: [], at } },
        { shorty: 'status', name: 'Status', doc: { kind: 'position', screenId: 's1', playlistId: 'p2', playlistName: 'Gottesdienst', advance: 'time', songsheet: { source: 'agenda', eventId: 7 }, seq: 0, at } },
    ];
}
