/**
 * What the click test needs beyond the made-up church of the pictures (`../fake-church.ts`): groups with roles, members and
 * rights for the setup, songs to search, person fields – and a church without rights or one that does not answer.
 */
import type { BrowserContext, Page } from '@playwright/test';
import { addToDemo, answerService, DOC_NOW, fakeChurch, releasedScreen, type DemoDoc } from '../fake-church';

/** `offline`: ChurchTools answers every request with 503. `powerless`: signed in, but without any right. */
export type Church = 'normal' | 'powerless' | 'offline';

const GROUPS = [
    { id: 42, name: 'Jugendkreis', posts: true },
    { id: 44, name: 'Gemeindechor', posts: true },
    { id: 61, name: 'Infoscreen-Designer', posts: false },
    { id: 62, name: 'Infoscreen-Devices', posts: false },
    { id: 63, name: 'Infoscreen-People', posts: false },
    { id: 64, name: 'Infoscreen-Musiker', posts: false },
    { id: 65, name: 'Band Sonntag', posts: false },
].map(({ id, name, posts }) => ({ id, name, information: { groupStatusId: 1 }, settings: { postsEnabled: posts, visibility: 'public' } }));

const PEOPLE = [
    { id: 1, firstName: 'Anna', lastName: 'Beispiel', statusId: 1 },
    { id: 2, firstName: 'Jonas', lastName: 'Muster', statusId: 1 },
    { id: 3, firstName: 'Lea', lastName: 'Sommer-Winterfeld von der Hohen Aue', statusId: 1 },
    { id: 4, firstName: 'Foyer', lastName: 'Fernseher', statusId: 1 },
];

/** Who is in which group; the device group holds the account of the TV. */
const membersOf = (groupId: number): number[] => (groupId === 62 ? [4] : groupId === 61 ? [1, 2] : [1, 2, 3]);

/** Rights of a role, enough for a mixed picture: the first calendars are there, the others missing. */
const grantsOf = (roleId: number) =>
    [
        { authId: 403, dataId: 1 },
        { authId: 403, dataId: 2 },
        { authId: 205, dataId: 1 },
        ...(roleId === 610 ? [{ authId: 501, dataId: null }, { authId: 502, dataId: 50 }] : []),
        ...(roleId === 620 ? [{ authId: 301, dataId: null }, { authId: 125, dataId: 1 }] : []),
    ].map((g) => ({ ...g, type: 'grant' }));

const songFile = (id: number) => ({ name: 'lied.chordpro', fileUrl: `http://localhost/files/lied-${id}.chordpro` });
const SONGS = [
    { id: 1, name: 'Segenslied', arrangements: [{ id: 501, name: 'Standard', isDefault: true, key: 'C', description: 'Ruhig beginnen', files: [songFile(501)] }, { id: 503, name: 'Akustisch', key: 'D', files: [] }] },
    { id: 2, name: 'Halleluja', arrangements: [{ id: 502, name: 'Standard', isDefault: true, key: 'G', files: [songFile(502)] }] },
];

const FIELDS = [
    { key: 'phonePrivate', name: 'Telefon privat', secLevel: 1, isActive: '1', fieldTypeCode: 'text', fieldCategoryCode: 'f_address' },
    { key: 'email', name: 'E-Mail', secLevel: 1, isActive: '1', fieldTypeCode: 'text', fieldCategoryCode: 'f_address' },
    { key: 'birthday', name: 'Geburtstag', secLevel: 2, isActive: '1', fieldTypeCode: 'date', fieldCategoryCode: 'f_address' },
];

const ALL_GROUP_RIGHTS = { 'administer groups': true };

/** The answer to a path the base does not have; `undefined` for one that is not there either. */
function answer(path: string): unknown {
    if (path === '/groups') return GROUPS;
    if (path === '/songs') return SONGS;
    if (path === '/fields') return FIELDS;
    if (path === '/persons') return PEOPLE;
    if (path === '/securitylevels') return [{ id: 1, name: 'Stufe 1' }, { id: 2, name: 'Stufe 2' }];
    if (path === '/tags/appointment') return [{ id: 1, name: 'Familie', color: 'blue' }, { id: 2, name: 'Musik', color: 'basic' }];
    if (path === '/group/grouptypes') return [{ id: 1, name: 'Kleingruppe', sortKey: 1 }, { id: 2, name: 'Dienst', sortKey: 2 }, { id: 3, name: 'Merkmal', sortKey: 3 }];
    if (path === '/permissions/locked') return { permissions: [{ authId: 125, dataId: null }], isCurrentUserAuthorizedPerson: false };
    if (path === '/permissions/global') {
        return {
            churchcore: { 'administer persons': true },
            churchgroup: ALL_GROUP_RIGHTS,
            churchwiki: { view: true, 'view category': [50], 'edit category': [50] },
        };
    }
    const [, first, id, rest] = /^\/(\w+)\/(\d+)(?:\/(.*))?$/.exec(path) ?? [];
    const n = Number(id);
    if (first === 'songs' && !rest) return SONGS.find((s) => s.id === n) ?? SONGS[0];
    if (first === 'groups') {
        if (!rest) return GROUPS.find((g) => g.id === n);
        if (rest === 'roles') return [{ id: n * 10, groupTypeRoleId: 15, name: 'Teilnehmer', isDefault: true }, { id: n * 10 + 1, groupTypeRoleId: 16, name: 'Leiter', isDefault: false }];
        if (rest === 'members') {
            return membersOf(n).map((personId, i) => {
                const p = PEOPLE.find((x) => x.id === personId)!;
                return {
                    personId,
                    groupTypeRoleId: i ? 15 : 16,
                    groupMemberStatus: 'active',
                    person: { domainType: 'person', domainIdentifier: String(personId), title: `${p.firstName} ${p.lastName}`, imageUrl: null, domainAttributes: { firstName: p.firstName, lastName: p.lastName } },
                    fields: [{ id: 1, name: 'Aufgabe', value: i ? '' : 'Ansprechperson', sortKey: 1 }],
                };
            });
        }
        if (rest === 'memberfields') return [{ type: 'group', field: { id: 1, name: 'Aufgabe', nameInTable: 'aufgabe', fieldTypeCode: 'text', securityLevel: 1 } }];
    }
    if (first === 'persons') {
        if (!rest) return PEOPLE.find((p) => p.id === n);
        if (rest === 'groups') return GROUPS.filter((g) => membersOf(g.id).includes(n)).map((g) => ({ group: { title: g.name, domainIdentifier: String(g.id) } }));
    }
    const grants = /^\/permissions\/(group_role|group_type_role|status|person)\/(\d+)$/.exec(path);
    if (grants) return grants[1] === 'group_role' ? grantsOf(Number(grants[2])) : [];
    if (path.startsWith('/permissions/origins/global/')) return { permissions: [{ authId: 403, origins: [{ type: 'groupRole', groupId: 62, value: [1, 2], revokedByGroupRoleId: null }] }] };
    if (path.startsWith('/permissions/origins/internal/')) return { groups: [{ groupId: 63, permissions: [{ authId: 10101, effectiveValue: 1, origins: [] }] }] };
    return undefined;
}

/** The church in the state wanted (it may change while a page is open); `onUnknown` gets every path nobody made up. Nothing leaves the browser. */
/** For a page or, with its further windows, for a whole browser context. */
export async function answerChurch(page: Page | BrowserContext, origin: string, state: { church: Church }, onUnknown: (path: string) => void): Promise<void> {
    // Whatever is not asked for below ends here: no request reaches another host.
    await page.route((url) => url.origin !== origin, (route) => route.abort());
    await fakeChurch(page, origin, onUnknown);
    await answerService(page);
    await page.route('**/api/**', (route) => {
        const path = new URL(route.request().url()).pathname.replace(/^.*?\/api/, '');
        const { church } = state;
        if (church === 'offline') return route.fulfill({ status: 503, contentType: 'text/html', body: '<html><body>Wartung</body></html>' });
        if (route.request().method() !== 'GET') return route.fallback();
        if (church === 'powerless') {
            if (path === '/permissions/global') return route.fulfill({ json: { data: {} } });
            if (/^\/(permissions|groups|persons|wiki|events|songs)\b/.test(path)) return route.fulfill({ status: 403, json: { message: 'Keine Berechtigung' } });
        }
        const data = answer(path);
        if (data === undefined) return route.fallback();
        return route.fulfill({ json: { data, meta: { pagination: { total: Array.isArray(data) ? data.length : 1, current: 1, lastPage: 1 } } } });
    });
    await page.route(/\?q=churchservice/, (route) => (state.church === 'normal' ? route.fallback() : route.fulfill({ status: state.church === 'offline' ? 503 : 403, body: '' })));
}

export const TEMPLATE_ID = 'klicktest-vorlage';

/** Everything the setup can have set up: groups, released services, fields and calendars; and one template. */
function settledModule(): DemoDoc[] {
    return [
        {
            shorty: 'settings',
            name: 'Einstellungen',
            doc: {
                id: 'settings', kind: 'settings', designerGroupId: 61, deviceGroupId: 62, peopleGroupId: 63, musicianGroupId: 64, createdGroupIds: [61, 62, 63, 64], createdGroupTypeId: 3,
                musicianSourceGroupIds: [65], peopleGroupIds: [44], allowedServiceIds: [1], roomTypeIds: [1], personFields: ['email'], screenCalendarIds: [4], wikiCategoryId: 50,
            },
        },
        {
            shorty: 'templates',
            name: 'Vorlagen',
            doc: {
                id: TEMPLATE_ID, kind: 'template', name: 'Fußzeile', stage: { width: 1920, height: 1080 }, width: 800, height: 120, revision: 1, updatedAt: DOC_NOW.toISOString(), updatedBy: 'Anna Beispiel',
                blocks: [{ id: 'strich', type: 'shape', x: 0, y: 0, width: 800, height: 8, fill: { kind: 'solid', color: '#2e7d8c' }, cornerRadius: 0 }],
            },
        },
    ];
}

/** Fills the demo store of this browser. */
export async function settle(page: Page): Promise<void> {
    await addToDemo(page, [...settledModule(), ...releasedScreen()]);
}

/** A rehearsal runs on the released screen, with a song chosen (Plan.md 135). */
export async function startRehearsal(page: Page): Promise<void> {
    const at = DOC_NOW.toISOString();
    const until = new Date(DOC_NOW.getTime() + 3_600_000).toISOString();
    await addToDemo(page, [
        { shorty: 'steuerung', name: 'Steuerung', doc: { kind: 'rehearsalCatalog', screens: [{ id: 's1', name: 'Bühne' }, { id: 's2', name: 'Foyer' }], playlists: [{ id: 'p1', name: 'Probe' }], clickScreens: [], at } },
        { shorty: 'steuerung', name: 'Steuerung', doc: { kind: 'rehearsal', songId: 1, arrangementId: 501, section: 0, at, by: 'Anna Beispiel' } },
        { shorty: 'status', name: 'Status', doc: { kind: 'position', screenId: 's1', playlistId: 'p1', playlistName: 'Probe', advance: 'time', rehearsal: { until, by: 'Anna Beispiel' }, songsheet: { source: 'rehearsal' }, seq: 0, at } },
    ]);
}
