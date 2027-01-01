import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ValueTooLargeError } from '../model/read';
import { makePlaylist, makeScreen, makeSlide, makeTemplate, templateBlock, textBlock } from '../model/testing';
import { DEFAULT_THEME, SCHEMA_VERSION, type Banner, type Block, type ContentBlock, type ScreenBundle } from '../model/schema';
import { createBlock } from '../designer/ops';
import { MemoryKv } from './memory-kv';
import {
    ConflictError,
    ORPHAN_GRACE_MS,
    PlaylistEmbeddedError,
    PlaylistInUseError,
    PlaylistNotFoundError,
    ScreenNotFoundError,
    ScreenRepository,
    SlideConflictError,
    SlugTakenError,
    TemplateInUseError,
} from './screen-repository';

function bundle(overrides: Partial<ScreenBundle> = {}): ScreenBundle {
    return {
        screen: makeScreen(),
        playlists: [makePlaylist({ slideIds: ['slide-1', 'slide-2'] })],
        slides: [makeSlide({ id: 'slide-1', blocks: [textBlock('t1')] }), makeSlide({ id: 'slide-2', name: 'Termine' })],
        ...overrides,
    };
}

const save = { updatedBy: 'Anna' };

/** A slide with a song sheet of the source "Probe" (`rehearsal`) or of the agenda. */
const sheetSlide = (id: string, source?: 'rehearsal'): ReturnType<typeof makeSlide> =>
    makeSlide({ id, blocks: [{ ...(createBlock('songsheet', { width: 1920, height: 1080 }, [2], DEFAULT_THEME) as ContentBlock), id: `${id}-sheet`, ...(source ? { source } : {}) } as ContentBlock] });

function banner(overrides: Partial<Banner> = {}): Banner {
    return {
        text: 'Heute Parkplatz gesperrt',
        mode: 'scroll',
        position: 'bottom',
        height: 90,
        speed: 140,
        background: '#1e293b',
        style: { fontFamily: 'lato', fontSize: 32, fontWeight: 600, color: '#ffffff', align: 'left' },
        ...overrides,
    };
}

describe('ScreenRepository', () => {
    let kv: MemoryKv;
    let repo: ScreenRepository;

    beforeEach(() => {
        kv = new MemoryKv();
        repo = new ScreenRepository(kv);
    });

    it('creates its categories once', async () => {
        await repo.ensureCategories();
        await new ScreenRepository(kv).ensureCategories();
        expect((await kv.listCategories()).map((c) => c.shorty)).toEqual([
            'screens',
            'playlists',
            'slides',
            'media',
            'settings',
        ]);
    });

    it('saves a new screen and loads it by slug', async () => {
        const saved = await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
        expect(saved.revision).toBe(1);

        const loaded = await repo.loadScreen('foyer-links');
        expect(loaded.issues).toEqual([]);
        expect(loaded.screen.updatedBy).toBe('Anna');
        expect(loaded.playlists[0]?.slideIds).toEqual(['slide-1', 'slide-2']);
        expect(loaded.slides.map((s) => s.id).sort()).toEqual(['slide-1', 'slide-2']);
    });

    it('loads an embedded presentation with its slides (Plan.md 120)', async () => {
        await repo.saveScreen(
            bundle({
                playlists: [
                    makePlaylist({ slideIds: ['slide-1'], embeds: [{ playlistId: 'main', position: 1 }, { playlistId: 'gone', position: 0 }] }),
                    makePlaylist({ id: 'main', name: 'Hauptteil', slideIds: ['slide-2'] }),
                ],
            }),
            { ...save, expectedRevision: null },
        );
        const loaded = await repo.loadScreen('foyer-links');
        expect(loaded.playlists.map((p) => p.id)).toEqual(['playlist-1', 'main']);
        expect(loaded.slides.map((s) => s.id).sort()).toEqual(['slide-1', 'slide-2']);
        expect(loaded.issues.map((i) => i.documentId)).toEqual(['gone']);
        const [overview] = await repo.listScreenOverviews();
        expect(overview?.slideCount).toBe(2);
    });

    it('writes slides first, then playlists, the index last', async () => {
        const ids = await repo.ensureCategories();
        kv.writes.length = 0;
        await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
        expect(kv.writes.map((w) => ('categoryId' in w ? w.categoryId : -1))).toEqual([
            ids.slides,
            ids.slides,
            ids.playlists,
            ids.screens,
        ]);
    });

    it('keeps the old screen visible when a save breaks off before the index', async () => {
        await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
        const next = bundle({
            playlists: [makePlaylist({ slideIds: ['slide-3'] })],
            slides: [makeSlide({ id: 'slide-3', name: 'Neu' })],
        });
        kv.failFromWrite = kv.writes.length + 2; // slide and playlist succeed, index fails
        await expect(repo.saveScreen(next, { ...save, expectedRevision: 1 })).rejects.toThrow('simulated');

        kv.failFromWrite = null;
        const loaded = await repo.loadScreen('foyer-links');
        expect(loaded.screen.revision).toBe(1);
        // The playlist was updated in place – a known limit, see Befunde.md G22.
        expect(loaded.issues).toEqual([]);
    });

    it('detects a concurrent edit instead of overwriting it', async () => {
        await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
        await repo.saveScreen(bundle(), { updatedBy: 'Ben', expectedRevision: 1 });

        const stale = repo.saveScreen(bundle(), { ...save, expectedRevision: 1 });
        await expect(stale).rejects.toBeInstanceOf(ConflictError);
        await expect(stale).rejects.toThrow('Ben');
    });

    it('keeps slugs unique', async () => {
        await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
        const other = bundle({ screen: makeScreen({ id: 'screen-2' }) });
        await expect(repo.saveScreen(other, { ...save, expectedRevision: null })).rejects.toBeInstanceOf(
            SlugTakenError,
        );
    });

    it('checks size limits before the first write', async () => {
        await repo.ensureCategories();
        kv.writes.length = 0;
        const huge = bundle({
            slides: [
                makeSlide({ id: 'slide-1' }),
                makeSlide({ id: 'slide-2', blocks: [textBlock('big', 'x'.repeat(10_000))] }),
            ],
        });
        await expect(repo.saveScreen(huge, { ...save, expectedRevision: null })).rejects.toBeInstanceOf(
            ValueTooLargeError,
        );
        expect(kv.writes).toEqual([]);
    });

    it('refuses to save a playlist that references a slide not in the bundle', async () => {
        const broken = bundle({ slides: [makeSlide({ id: 'slide-1' })] });
        await expect(repo.saveScreen(broken, { ...save, expectedRevision: null })).rejects.toThrow('slide-2');
    });

    it('lets two playlists share a slide', async () => {
        await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
        const second = bundle({
            screen: makeScreen({ id: 'screen-2', slug: 'foyer-rechts', defaultPlaylistId: 'playlist-2' }),
            playlists: [makePlaylist({ id: 'playlist-2', slideIds: ['slide-1'] })],
            slides: [makeSlide({ id: 'slide-1', blocks: [textBlock('t1')] })],
        });
        await repo.saveScreen(second, { ...save, expectedRevision: null });

        const slideValues = await kv.listValues((await repo.ensureCategories()).slides);
        expect(slideValues).toHaveLength(2);
        expect((await repo.loadScreen('foyer-rechts')).slides.map((s) => s.id)).toEqual(['slide-1']);
    });

    it('reports a missing slide instead of failing the whole screen', async () => {
        await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
        const ids = await repo.ensureCategories();
        const [first] = await kv.listValues(ids.slides);
        await kv.deleteValue(ids.slides, first!.id);

        const loaded = await repo.loadScreen('foyer-links');
        expect(loaded.slides).toHaveLength(1);
        expect(loaded.issues.map((i) => i.message)).toEqual(['Folie fehlt.']);
    });

    it('counts an own header logo as a use of that image, so deleting it warns (schema 1.1)', async () => {
        const header = {
            id: 'h',
            type: 'church-header' as const,
            x: 0,
            y: 0,
            width: 800,
            height: 100,
            showLogo: true,
            showName: true,
            logoMediaId: 'logo-weiss',
            style: { fontFamily: 'sans', fontSize: 40, fontWeight: 400 as const, color: '#fff', align: 'left' as const },
        };
        await repo.saveMedia({
            schema: { major: 1, minor: 1 },
            kind: 'media',
            id: 'logo-weiss',
            name: 'Logo weiß',
            fileId: 7,
            imageUrl: 'https://gemeinde.example/images/7/abc',
        });
        await repo.saveScreen(bundle({ slides: [makeSlide({ id: 'slide-1', blocks: [header] }), makeSlide({ id: 'slide-2' })] }), {
            ...save,
            expectedRevision: null,
        });
        expect(await repo.mediaUsage('logo-weiss')).toHaveLength(1);
        expect((await repo.loadScreen('foyer-links')).media.map((m) => m.id)).toEqual(['logo-weiss']);
    });

    it('counts every image of a slideshow as a use, and loads them (schema 1.15)', async () => {
        const slideshow = { id: 'dia', type: 'slideshow' as const, x: 0, y: 0, width: 1200, height: 675, mediaIds: ['bild-1', 'bild-2'], fit: 'cover' as const, seconds: 6, transition: 'fade' as const, motion: 'none' as const };
        for (const [n, id] of ['bild-1', 'bild-2', 'bild-3'].entries()) {
            await repo.saveMedia({
                schema: { major: 1, minor: 15 },
                kind: 'media',
                id,
                name: id,
                fileId: 20 + n,
                imageUrl: `https://gemeinde.example/images/${20 + n}/abc`,
            });
        }
        await repo.saveScreen(bundle({ slides: [makeSlide({ id: 'slide-1', blocks: [slideshow] }), makeSlide({ id: 'slide-2' })] }), {
            ...save,
            expectedRevision: null,
        });
        expect(await repo.mediaUsage('bild-1')).toHaveLength(1);
        expect(await repo.mediaUsage('bild-2')).toHaveLength(1);
        expect(await repo.mediaUsage('bild-3')).toHaveLength(0);
        expect((await repo.loadScreen('foyer-links')).media.map((m) => m.id).sort()).toEqual(['bild-1', 'bild-2']);
    });

    it('counts a video as a use, loads it, and knows whether any is shown (schema 1.18)', async () => {
        const video = { id: 'film', type: 'video' as const, x: 0, y: 0, width: 1280, height: 720, mediaId: 'clip-1', fit: 'contain' as const, sound: false };
        expect(await repo.videoInUse()).toBe(false);
        for (const [n, id] of ['clip-1', 'clip-2'].entries()) {
            await repo.saveMedia({
                schema: { major: 1, minor: 18 },
                kind: 'media',
                id,
                name: `${id}.mp4`,
                fileId: 30 + n,
                imageUrl: '',
                mediaType: 'video',
                fileUrl: `https://gemeinde.example/?q=public/filedownload&id=${30 + n}&filename=abc`,
                durationSeconds: 12,
            });
        }
        await repo.saveScreen(bundle({ slides: [makeSlide({ id: 'slide-1', blocks: [{ ...video, mediaId: undefined }] }), makeSlide({ id: 'slide-2' })] }), {
            ...save,
            expectedRevision: null,
        });
        // A video block nobody has chosen a video for needs nothing yet.
        expect(await repo.videoInUse()).toBe(false);
        await repo.saveScreen(bundle({ slides: [makeSlide({ id: 'slide-1', blocks: [video] }), makeSlide({ id: 'slide-2' })] }), {
            ...save,
            expectedRevision: 1,
        });
        expect(await repo.videoInUse()).toBe(true);
        expect(await repo.mediaUsage('clip-1')).toHaveLength(1);
        expect(await repo.mediaUsage('clip-2')).toHaveLength(0);
        expect((await repo.loadScreen('foyer-links')).media.map((m) => m.id)).toEqual(['clip-1']);
    });

    it('lists each screen with its first enabled slide and the number of slides', async () => {
        const slides = [
            makeSlide({ id: 'slide-1', enabled: false }),
            makeSlide({ id: 'slide-2', name: 'Termine' }),
        ];
        await repo.saveScreen(bundle({ slides }), { ...save, expectedRevision: null });
        const [overview] = await repo.listScreenOverviews();
        expect(overview?.screen.slug).toBe('foyer-links');
        expect(overview?.firstSlide?.id).toBe('slide-2');
        expect(overview?.slideCount).toBe(2);
        expect(overview?.media).toEqual([]);
    });

    it('lists no overviews and reads nothing more when there is no screen', async () => {
        expect(await repo.listScreenOverviews()).toEqual([]);
    });

    describe('playlists on their own and schedules (schema 1.4, Plan.md 17 and 19)', () => {
        async function created() {
            const screen = await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            return { screen, loaded: await repo.loadScreen('foyer-links') };
        }
        const PORTRAIT = { width: 1080, height: 1920 };
        const LANDSCAPE = { width: 1920, height: 1080 };

        it('keeps a screen without schedule document running on the values of its index', async () => {
            const { loaded } = await created();
            expect(loaded.schedule).toBeNull();
            expect(loaded.screen.defaultPlaylistId).toBe(makePlaylist().id);
        });

        it('gives a playlist without a format that of the screen that shows it, until it is saved', async () => {
            await created();
            const [overview] = await repo.listPlaylists();
            expect(overview?.playlist).toMatchObject({ name: 'Standard', stage: LANDSCAPE, revision: 0 });
            expect(overview?.screens.map((s) => s.slug)).toEqual(['foyer-links']);
            expect(overview?.slideCount).toBe(2);
        });

        it('tells when a playlist was last edited – also through a linked slide saved elsewhere', async () => {
            const made = await repo.createPlaylist({ name: 'Gottesdienst', stage: LANDSCAPE }, 'Anna', new Date('2026-09-01T08:00:00Z'));
            const twin = await repo.duplicatePlaylist(made.id, 'Ben', new Date('2026-09-02T08:00:00Z'), { linked: true });
            const find = async (id: string) => (await repo.listPlaylists()).find((o) => o.playlist.id === id);
            expect(await find(made.id)).toMatchObject({ editedAt: '2026-09-01T08:00:00.000Z', editedBy: 'Anna' });
            expect(await find(twin.id)).toMatchObject({ editedAt: '2026-09-02T08:00:00.000Z', editedBy: 'Ben' });

            const { playlist, slides } = await repo.loadPlaylist(twin.id);
            await repo.savePlaylist(
                { playlist, slides },
                { expectedRevision: playlist.revision, updatedBy: 'Ben', now: new Date('2026-09-03T08:00:00Z') },
            );
            // The slide is shown by both: the first playlist changed too – by Ben, who saved the slide from the twin (Plan.md 66).
            expect(await find(made.id)).toMatchObject({ editedAt: '2026-09-03T08:00:00.000Z', editedBy: 'Ben' });
            expect(await find(twin.id)).toMatchObject({ editedAt: '2026-09-03T08:00:00.000Z', editedBy: 'Ben' });
        });

        it('copies the progress with its placement and style (Plan.md 109)', async () => {
            const made = await repo.createPlaylist({ name: 'Gottesdienst', stage: LANDSCAPE }, 'Anna');
            const { playlist, slides } = await repo.loadPlaylist(made.id);
            await repo.savePlaylist(
                { playlist: { ...playlist, progress: true, progressPlacement: 'edge', progressStyle: 'segments' }, slides },
                { expectedRevision: playlist.revision, updatedBy: 'Anna' },
            );
            const copy = await repo.duplicatePlaylist(made.id, 'Ben');
            expect((await repo.loadPlaylist(copy.id)).playlist).toMatchObject({
                progress: true,
                progressPlacement: 'edge',
                progressStyle: 'segments',
            });
        });

        it('copies the advance of the presentation (Plan.md 124 B)', async () => {
            const made = await repo.createPlaylist({ name: 'Gottesdienst', stage: LANDSCAPE }, 'Anna');
            const { playlist, slides } = await repo.loadPlaylist(made.id);
            await repo.savePlaylist({ playlist: { ...playlist, advance: 'click' }, slides }, { expectedRevision: playlist.revision, updatedBy: 'Anna' });
            const copy = await repo.duplicatePlaylist(made.id, 'Ben');
            expect((await repo.loadPlaylist(copy.id)).playlist.advance).toBe('click');
        });

        it('creates a playlist that runs nowhere yet and keeps it through a tidy-up', async () => {
            const made = await repo.createPlaylist({ name: 'Gottesdienst', stage: LANDSCAPE }, 'Anna');
            const loaded = await repo.loadPlaylist(made.id);
            expect(loaded.playlist).toMatchObject({ name: 'Gottesdienst', revision: 1, updatedBy: 'Anna' });
            expect(loaded.slides).toHaveLength(1);
            expect(loaded.screens).toEqual([]);
            await repo.drafts.ensureCategory();
            expect(await repo.deleteUnusedSlides(new Date(Date.now() + ORPHAN_GRACE_MS + 1000))).toBe(0);
            expect((await repo.loadPlaylist(made.id)).slides).toHaveLength(1);
        });

        it('saves a playlist with its slides – screens and schedules stay as they are', async () => {
            const { screen } = await created();
            const loaded = await repo.loadPlaylist(makePlaylist().id);
            const ids = await repo.ensureCategories();
            kv.writes.length = 0;
            const saved = await repo.savePlaylist(
                { playlist: { ...loaded.playlist, name: 'Wochenüberblick' }, slides: loaded.slides },
                { expectedRevision: 0, updatedBy: 'Gestalterin' },
            );
            expect(saved).toMatchObject({ revision: 1, updatedBy: 'Gestalterin', stage: LANDSCAPE });
            const category = (w: (typeof kv.writes)[number]) => ('categoryId' in w ? w.categoryId : null);
            expect(kv.writes.some((w) => category(w) === ids.screens)).toBe(false);
            expect(category(kv.writes.at(-1)!)).toBe(ids.playlists); // the playlist last
            const again = await repo.loadScreen('foyer-links');
            expect(again.screen.revision).toBe(screen.revision);
            expect(again.playlists[0]).toMatchObject({ name: 'Wochenüberblick', revision: 1 });
        });

        it('detects two designers saving the same playlist', async () => {
            await created();
            const loaded = await repo.loadPlaylist(makePlaylist().id);
            await repo.savePlaylist(loaded, { expectedRevision: 0, updatedBy: 'Ben' });
            await expect(repo.savePlaylist(loaded, { expectedRevision: 0, updatedBy: 'Anna' })).rejects.toMatchObject({
                name: 'ConflictError',
                current: { revision: 1, updatedBy: 'Ben' },
            });
            await expect(repo.savePlaylist(loaded, { expectedRevision: 1, updatedBy: 'Anna' })).resolves.toMatchObject({ revision: 2 });
        });

        describe('saveBanners – the band of "Hinweise" (Plan.md, Nächste Schritte 34)', () => {
            async function twoPlaylists() {
                await created();
                const second = await repo.createPlaylist({ name: 'Zweite', stage: LANDSCAPE }, 'Anna');
                return { first: makePlaylist().id, second: second.id };
            }

            it('sets the band on several playlists at once, without touching their slides', async () => {
                const { first, second } = await twoPlaylists();
                const before = await repo.loadPlaylist(first);
                const saved = await repo.saveBanners(
                    [
                        { playlistId: first, expectedRevision: 0, banner: banner() },
                        { playlistId: second, expectedRevision: 1, banner: banner() },
                    ],
                    { updatedBy: 'Anna' },
                );
                expect(saved.map((p) => p.revision)).toEqual([1, 2]);
                expect(saved.every((p) => p.banner?.text === 'Heute Parkplatz gesperrt')).toBe(true);
                const again = await repo.loadPlaylist(first);
                expect(again.slides).toEqual(before.slides);
            });

            it('removes the band from one playlist, keeping it on another', async () => {
                const { first, second } = await twoPlaylists();
                await repo.saveBanners(
                    [
                        { playlistId: first, expectedRevision: 0, banner: banner() },
                        { playlistId: second, expectedRevision: 1, banner: banner() },
                    ],
                    { updatedBy: 'Anna' },
                );
                await repo.saveBanners([{ playlistId: first, expectedRevision: 1, banner: null }], { updatedBy: 'Anna' });
                const [loadedFirst, loadedSecond] = await Promise.all([repo.loadPlaylist(first), repo.loadPlaylist(second)]);
                expect(loadedFirst.playlist.banner).toBeUndefined();
                expect(loadedSecond.playlist.banner?.text).toBe('Heute Parkplatz gesperrt');
            });

            it('stamps a band when it changes, not when only the playlist is saved (Plan.md 66)', async () => {
                const { first } = await twoPlaylists();
                await repo.saveBanners([{ playlistId: first, expectedRevision: 0, banner: banner() }], {
                    updatedBy: 'Anna',
                    now: new Date('2026-10-05T08:00:00Z'),
                });
                const stamped = { updatedAt: '2026-10-05T08:00:00.000Z', updatedBy: 'Anna' };
                expect((await repo.loadPlaylist(first)).playlist.banner).toMatchObject(stamped);

                // Ben saves the playlist for a slide – the band stays as Anna left it.
                const loaded = await repo.loadPlaylist(first);
                await repo.savePlaylist(loaded, { expectedRevision: 1, updatedBy: 'Ben', now: new Date('2026-10-05T09:00:00Z') });
                expect((await repo.loadPlaylist(first)).playlist.banner).toMatchObject(stamped);

                // Ben changes the text in the editor – now the band is his.
                const edited = await repo.loadPlaylist(first);
                edited.playlist.banner = { ...edited.playlist.banner!, text: 'Parkplatz wieder frei' };
                await repo.savePlaylist(edited, { expectedRevision: 2, updatedBy: 'Ben', now: new Date('2026-10-05T10:00:00Z') });
                expect((await repo.loadPlaylist(first)).playlist.banner).toMatchObject({
                    updatedAt: '2026-10-05T10:00:00.000Z',
                    updatedBy: 'Ben',
                });
            });

            it('finishes a save that broke off halfway when it is tried again', async () => {
                const { first, second } = await twoPlaylists();
                const changes = [
                    { playlistId: first, expectedRevision: 0, banner: banner() },
                    { playlistId: second, expectedRevision: 1, banner: banner() },
                ];
                await repo.changelogSettled();
                kv.failFromWrite = kv.writes.length + 1;
                await expect(repo.saveBanners(changes, { updatedBy: 'Anna' })).rejects.toThrow('simulated failure');
                kv.failFromWrite = null;
                expect((await repo.saveBanners(changes, { updatedBy: 'Anna' })).map((p) => p.id)).toEqual([second]);
                expect((await repo.loadPlaylist(first)).playlist.banner?.text).toBe('Heute Parkplatz gesperrt');
            });

            it('writes nothing when one of several revisions is stale', async () => {
                const { first, second } = await twoPlaylists();
                // Someone else saved the second playlist in between – its revision is now 2, not the assumed 1.
                await repo.savePlaylist(await repo.loadPlaylist(second), { expectedRevision: 1, updatedBy: 'Ben' });

                await expect(
                    repo.saveBanners(
                        [
                            { playlistId: first, expectedRevision: 0, banner: banner() },
                            { playlistId: second, expectedRevision: 1, banner: banner() },
                        ],
                        { updatedBy: 'Anna' },
                    ),
                ).rejects.toBeInstanceOf(ConflictError);
                expect((await repo.loadPlaylist(first)).playlist.banner).toBeUndefined();
            });
        });

        it('lets several screens show one playlist, chosen in their schedules', async () => {
            const { screen } = await created();
            const other = await repo.saveScreen(
                bundle({
                    screen: makeScreen({ id: 'screen-2', slug: 'cafe', name: 'Café', defaultPlaylistId: 'eigene' }),
                    playlists: [makePlaylist({ id: 'eigene', slideIds: ['slide-2'] })],
                    slides: [makeSlide({ id: 'slide-2' })],
                }),
                { ...save, expectedRevision: null },
            );
            const shared = await repo.createPlaylist({ name: 'Gottesdienst', stage: LANDSCAPE }, 'Anna');
            for (const s of [screen, other]) {
                await repo.saveSchedule(s.id, { defaultPlaylistId: shared.id, rules: [] }, { expectedRevision: null, updatedBy: 'Anna' });
            }
            const overview = (await repo.listPlaylists()).find((o) => o.playlist.id === shared.id);
            expect(overview?.screens.map((s) => s.name)).toEqual(['Café', 'Foyer links']);
            expect((await repo.loadScreen('cafe')).playlists.map((p) => p.id)).toEqual([shared.id]);
            await expect(repo.deletePlaylist(shared.id)).rejects.toBeInstanceOf(PlaylistInUseError);
        });

        it('saves a schedule against its own revision and refuses a playlist of another format', async () => {
            const { screen } = await created();
            const evening = await repo.createPlaylist({ name: 'Abend', stage: LANDSCAPE }, 'Anna');
            const tall = await repo.createPlaylist({ name: 'Hochkant', stage: PORTRAIT }, 'Anna');
            const rules = [{ kind: 'time' as const, playlistId: evening.id, weekdays: [5], from: '18:00', to: '22:00' }];
            const saved = await repo.saveSchedule(
                screen.id,
                { defaultPlaylistId: makePlaylist().id, rules },
                { expectedRevision: null, updatedBy: 'Gestalterin' },
            );
            expect(saved).toMatchObject({ kind: 'schedule', revision: 1, rules });
            const again = await repo.loadScreen('foyer-links');
            expect(again.screen.schedule).toEqual(rules);
            expect(again.playlists.map((p) => p.id)).toEqual([makePlaylist().id, evening.id]);
            expect(again.screen.revision).toBe(screen.revision); // the administrators' document is untouched
            // The tile knows every playlist the screen may show, to show the one that runs now (Plan.md 17).
            const [overview] = await repo.listScreenOverviews();
            expect(Object.keys(overview!.playlists).sort()).toEqual([makePlaylist().id, evening.id].sort());
            expect(overview!.playlists[evening.id]).toMatchObject({ name: 'Abend', slideCount: 1 });
            expect(overview!.playlists[evening.id]!.firstSlide).not.toBeNull();

            await expect(
                repo.saveSchedule(screen.id, { defaultPlaylistId: tall.id, rules: [] }, { expectedRevision: 1, updatedBy: 'X' }),
            ).rejects.toThrow(/anderes Format/);
            await expect(
                repo.saveSchedule(screen.id, { defaultPlaylistId: evening.id, rules: [] }, { expectedRevision: null, updatedBy: 'X' }),
            ).rejects.toBeInstanceOf(ConflictError);
        });

        it('deletes a playlist no screen shows, with its slides', async () => {
            await repo.drafts.ensureCategory();
            const ids = await repo.ensureCategories();
            const old = await repo.createPlaylist({ name: 'Alt', stage: LANDSCAPE }, 'Anna', new Date(Date.now() - 2 * ORPHAN_GRACE_MS));
            expect(await kv.listValues(ids.slides)).toHaveLength(1);
            await repo.deletePlaylist(old.id);
            await expect(repo.loadPlaylist(old.id)).rejects.toBeInstanceOf(PlaylistNotFoundError);
            expect(await kv.listValues(ids.slides)).toEqual([]);
        });

        it('still deletes the playlist when its slides cannot be deleted', async () => {
            const made = await repo.createPlaylist({ name: 'Entwurf', stage: LANDSCAPE }, 'Anna');
            vi.spyOn(repo, 'deleteUnusedSlides').mockRejectedValue(new Error('weg'));
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            await repo.deletePlaylist(made.id);
            await expect(repo.loadPlaylist(made.id)).rejects.toBeInstanceOf(PlaylistNotFoundError);
            expect(warn).toHaveBeenCalledOnce();
        });

        it('discards the draft of a deleted playlist with it, and still deletes when that fails', async () => {
            await repo.drafts.ensureCategory();
            const made = await repo.createPlaylist({ name: 'Entwurf', stage: LANDSCAPE }, 'Anna');
            await repo.drafts.save(
                { playlistId: made.id, name: 'Neu', slideIds: [], slides: [] },
                { expectedRevision: 0, updatedBy: 'Anna' },
            );
            await repo.deletePlaylist(made.id);
            expect(await repo.drafts.load(made.id)).toBeNull();

            const second = await repo.createPlaylist({ name: 'Zweite', stage: LANDSCAPE }, 'Anna');
            vi.spyOn(repo.drafts, 'discard').mockRejectedValue(new Error('weg'));
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            await repo.deletePlaylist(second.id);
            await expect(repo.loadPlaylist(second.id)).rejects.toBeInstanceOf(PlaylistNotFoundError);
        });

        it('saves screen settings against the index revision only', async () => {
            const { screen } = await created();
            await repo.saveSchedule(screen.id, { defaultPlaylistId: makePlaylist().id, rules: [] }, { expectedRevision: null, updatedBy: 'Gestalterin' });
            const renamed = await repo.saveScreenSettings(
                screen.id,
                { name: 'Foyer rechts', overscanPercent: 3 },
                { expectedRevision: screen.revision, updatedBy: 'Admin' },
            );
            expect(renamed).toMatchObject({ name: 'Foyer rechts', overscanPercent: 3, revision: screen.revision + 1 });
            await expect(
                repo.saveScreenSettings(screen.id, { name: 'Alt' }, { expectedRevision: screen.revision, updatedBy: 'Admin' }),
            ).rejects.toBeInstanceOf(ConflictError);
            expect((await repo.loadScreen('foyer-links')).schedule?.revision).toBe(1); // schedule untouched
        });

        it('stores the interaction settings and logs "interaction" only when they change (Plan.md 127 B)', async () => {
            const { screen } = await created();
            const record = vi.spyOn(repo.changelog, 'record');
            const detailsOf = async () => {
                await repo.changelogSettled();
                return record.mock.calls.map(([entry]) => entry.details ?? []);
            };
            const renamed = await repo.saveScreenSettings(screen.id, { name: 'Neu' }, { expectedRevision: screen.revision, updatedBy: 'Admin' });
            expect((await detailsOf()).flat()).not.toContain('interaction');
            const on = await repo.saveScreenSettings(
                screen.id,
                { interactive: true, interactionWaitSeconds: 45, interactionArrows: 'after-tap' },
                { expectedRevision: renamed.revision, updatedBy: 'Admin' },
            );
            expect(on).toMatchObject({ interactive: true, interactionWaitSeconds: 45, interactionArrows: 'after-tap' });
            expect((await detailsOf()).flat()).toContain('interaction');
            record.mockClear();
            await repo.saveScreenSettings(screen.id, { name: 'Neu', interactive: true, interactionWaitSeconds: 45 }, { expectedRevision: on.revision, updatedBy: 'Admin' });
            expect((await detailsOf()).flat()).not.toContain('interaction');
        });

        it('logs "interaction" when the presenter setting changes (Plan.md 124 E)', async () => {
            const { screen } = await created();
            const record = vi.spyOn(repo.changelog, 'record');
            const off = await repo.saveScreenSettings(screen.id, { presenterKeys: false }, { expectedRevision: screen.revision, updatedBy: 'Admin' });
            await repo.changelogSettled();
            expect(record.mock.calls.flatMap(([entry]) => entry.details ?? [])).not.toContain('interaction');
            const on = await repo.saveScreenSettings(screen.id, { presenterKeys: true }, { expectedRevision: off.revision, updatedBy: 'Admin' });
            await repo.changelogSettled();
            expect(on.presenterKeys).toBe(true);
            expect(record.mock.calls.flatMap(([entry]) => entry.details ?? [])).toContain('interaction');
        });

        it('keeps the playlists of a deleted screen, with their slides', async () => {
            await created();
            await repo.drafts.ensureCategory();
            await repo.deleteScreen('foyer-links');
            expect(await repo.deleteUnusedSlides(new Date(Date.now() + ORPHAN_GRACE_MS + 1000))).toBe(0);
            expect((await repo.listPlaylists()).map((o) => o.playlist.id)).toEqual([makePlaylist().id]);
        });

        it('tells the player cheaply what was last saved: one read of the playlists (Plan.md 26)', async () => {
            const { screen } = await created();
            const ids = await repo.ensureCategories();
            expect(await repo.contentRevisions(screen.id)).toEqual({ schedule: null, playlists: { [makePlaylist().id]: 0 }, theme: null, templates: {}, alert: null });
            const loaded = await repo.loadPlaylist(makePlaylist().id);
            await repo.savePlaylist(loaded, { expectedRevision: 0, updatedBy: 'Anna' });
            await repo.saveSchedule(screen.id, { defaultPlaylistId: makePlaylist().id, rules: [] }, { expectedRevision: null, updatedBy: 'Anna' });
            kv.reads.length = 0;
            expect(await repo.contentRevisions(screen.id)).toEqual({ schedule: 1, playlists: { [makePlaylist().id]: 1 }, theme: null, templates: {}, alert: null });
            expect(kv.reads).toEqual([ids.playlists]);
        });

        it('keeps one theme for all screens beside the playlists, checked against its revision (Plan.md 27)', async () => {
            const { screen } = await created();
            expect(await repo.loadTheme()).toBeNull();
            const look = { corners: 'square' as const, accent: '#e11d48', text: '#111111', background: '#f8fafc', font: 'oswald', appointments: 'large' as const, imageRatio: '4:3' as const, cards: 'tint' as const, cardColor: '#1e293b', cardOpacity: 80 };
            const first = await repo.saveTheme(look, { expectedRevision: null, updatedBy: 'Anna' });
            expect(first).toMatchObject({ ...look, id: 'theme', kind: 'theme', revision: 1, updatedBy: 'Anna' });
            await expect(repo.saveTheme(look, { expectedRevision: null, updatedBy: 'Ben' })).rejects.toBeInstanceOf(ConflictError);
            await repo.saveTheme({ ...look, corners: 'round' }, { expectedRevision: 1, updatedBy: 'Ben' });

            // One document, not a playlist; the screen brings it along, the quick check sees its revision.
            expect((await repo.listPlaylists()).map((o) => o.playlist.id)).toEqual([makePlaylist().id]);
            const ids = await repo.ensureCategories();
            expect(await kv.listValues(ids.playlists)).toHaveLength(2);
            expect((await repo.loadScreen(screen.slug)).theme).toMatchObject({ corners: 'round', revision: 2 });
            expect((await repo.contentRevisions(screen.id)).theme).toBe(2);
            // A new playlist's first slide starts in the theme's background.
            const made = await repo.createPlaylist({ name: 'Neu', stage: { width: 1920, height: 1080 } }, 'Anna');
            const slide = (await repo.loadPlaylist(made.id)).slides[0]!;
            expect(slide.background).toEqual({ kind: 'solid', color: '#f8fafc' });
        });

        it('counts a calendar that only a schedule rule uses (for the device rights)', async () => {
            const { screen } = await created();
            const rules = [
                { kind: 'appointment' as const, playlistId: makePlaylist().id, calendarIds: [9], minutesBefore: 30, minutesAfter: 60 },
            ];
            await repo.saveSchedule(screen.id, { defaultPlaylistId: makePlaylist().id, rules }, { expectedRevision: null, updatedBy: 'Gestalterin' });
            expect(await repo.calendarIdsInUse()).toContain(9);
        });

        it('counts a calendar for the agenda rights that only a rule "Ende des Ablaufs" uses', async () => {
            const { screen } = await created();
            const rule = (calendarId: number, anchor: 'end' | 'agendaEnd') => ({
                kind: 'appointment' as const,
                playlistId: makePlaylist().id,
                calendarIds: [calendarId],
                minutesBefore: 30,
                minutesAfter: 30,
                from: { anchor: 'start' as const, minutes: -30 },
                to: { anchor, minutes: 30 },
            });
            const rules = [rule(8, 'end'), rule(9, 'agendaEnd')];
            await repo.saveSchedule(screen.id, { defaultPlaylistId: makePlaylist().id, rules }, { expectedRevision: null, updatedBy: 'Gestalterin' });
            expect(await repo.agendaCalendarIdsInUse()).toEqual([9]);
        });
    });

    it('collects the rooms every rooms block shows, once and sorted (schema 1.16, for the device rights)', async () => {
        expect(await repo.roomIdsInUse()).toEqual([]);
        const block = (id: string, ids: number[]) => ({
            id,
            type: 'rooms' as const,
            x: 0,
            y: 0,
            width: 1400,
            height: 700,
            rooms: ids.map((resourceId) => ({ resourceId, hint: '', showTitles: true })),
            layout: 'overview' as const,
            days: 1 as const,
            style: { fontFamily: 'sans', fontSize: 44, fontWeight: 400 as const, color: '#fff', align: 'left' as const },
        });
        await repo.saveScreen(
            bundle({ slides: [makeSlide({ id: 'slide-1', blocks: [block('a', [5, 2])] }), makeSlide({ id: 'slide-2', blocks: [block('b', [2, 3])] })] }),
            { ...save, expectedRevision: null },
        );
        expect(await repo.roomIdsInUse()).toEqual([2, 3, 5]);
    });

    it('knows whether a block shows the rooms of its appointments (Plan.md 50, for the device rights)', async () => {
        expect(await repo.appointmentRoomsInUse()).toBe(false);
        const style = { fontFamily: 'sans', fontSize: 44, fontWeight: 400 as const, color: '#fff', align: 'left' as const };
        const frame = { x: 0, y: 0, width: 1400, height: 700, calendarIds: [2], style };
        const blocks = (showRooms: boolean, layout: 'rows' | 'cards') => [
            { id: 'l', type: 'appointment-list' as const, ...frame, horizonDays: 14, limit: 5, layout, showRooms },
        ];
        await repo.saveScreen(
            bundle({ slides: [makeSlide({ id: 'slide-1', blocks: blocks(true, 'rows') }), makeSlide({ id: 'slide-2' })] }),
            { ...save, expectedRevision: null },
        );
        // Rows ask for rooms as well since schema 1.34 (Plan.md 82).
        expect(await repo.appointmentRoomsInUse()).toBe(true);
        await repo.saveScreen(
            bundle({ slides: [makeSlide({ id: 'slide-1', blocks: blocks(false, 'rows') }), makeSlide({ id: 'slide-2' })] }),
            { ...save, expectedRevision: 1 },
        );
        expect(await repo.appointmentRoomsInUse()).toBe(false);
        await repo.saveScreen(
            bundle({ slides: [makeSlide({ id: 'slide-1', blocks: blocks(true, 'cards') }), makeSlide({ id: 'slide-2' })] }),
            { ...save, expectedRevision: 2 },
        );
        expect(await repo.appointmentRoomsInUse()).toBe(true);
    });

    it('collects the calendars of the blocks that show services (Plan.md 51, for the device rights)', async () => {
        expect(await repo.serviceCalendarIdsInUse()).toEqual([]);
        const style = { fontFamily: 'sans', fontSize: 44, fontWeight: 400 as const, color: '#fff', align: 'left' as const };
        const frame = { x: 0, y: 0, width: 1400, height: 700, style };
        const blocks = [
            { id: 'n', type: 'next-appointment' as const, ...frame, calendarIds: [7, 3], showImage: true, services: [1] },
            { id: 'l', type: 'appointment-list' as const, ...frame, calendarIds: [5], horizonDays: 14, limit: 5, layout: 'cards' as const },
            { id: 'r', type: 'appointment-list' as const, ...frame, calendarIds: [6], horizonDays: 14, limit: 5, layout: 'rows' as const, services: [1] },
        ];
        await repo.saveScreen(bundle({ slides: [makeSlide({ id: 'slide-1', blocks }), makeSlide({ id: 'slide-2' })] }), { ...save, expectedRevision: null });
        expect(await repo.serviceCalendarIdsInUse()).toEqual([3, 7]);
    });

    it('collects the calendars of the blocks "Ablauf" (Plan.md 118, for the device rights)', async () => {
        expect(await repo.agendaCalendarIdsInUse()).toEqual([]);
        const style = { fontFamily: 'sans', fontSize: 44, fontWeight: 400 as const, color: '#fff', align: 'left' as const };
        const frame = { x: 0, y: 0, width: 1400, height: 700, style };
        const blocks = [
            { id: 'a', type: 'agenda' as const, ...frame, calendarIds: [7, 3], showCountdown: true, showDelay: true, showNext: true, showNote: false, showResponsible: false, showSong: true, showSignal: true, showClock: false },
            { id: 'l', type: 'appointment-list' as const, ...frame, calendarIds: [5], horizonDays: 14, limit: 5, layout: 'cards' as const },
        ];
        await repo.saveScreen(bundle({ slides: [makeSlide({ id: 'slide-1', blocks }), makeSlide({ id: 'slide-2' })] }), { ...save, expectedRevision: null });
        expect(await repo.agendaCalendarIdsInUse()).toEqual([3, 7]);
    });

    it('collects the service groups of the notes of the cards of the blocks "Ablauf", once and sorted (Plan.md 119)', async () => {
        expect(await repo.agendaServiceGroupIdsInUse()).toEqual([]);
        const style = { fontFamily: 'sans', fontSize: 44, fontWeight: 400 as const, color: '#fff', align: 'left' as const };
        const frame = { x: 0, y: 0, width: 1400, height: 700, style, calendarIds: [1], showCountdown: true, showDelay: true, showNext: true, showNote: false, showResponsible: false, showSong: true, showSignal: true, showClock: false };
        const blocks = [
            { id: 'a', type: 'agenda' as const, ...frame, layout: 'card' as const, serviceGroupIds: [7, 3] },
            { id: 'b', type: 'agenda' as const, ...frame, layout: 'card' as const, serviceGroupIds: [3, 5] },
            { id: 'c', type: 'agenda' as const, ...frame, layout: 'churchtools' as const, serviceGroupIds: [9] },
        ];
        await repo.saveScreen(bundle({ slides: [makeSlide({ id: 'slide-1', blocks }), makeSlide({ id: 'slide-2' })] }), { ...save, expectedRevision: null });
        expect(await repo.agendaServiceGroupIdsInUse()).toEqual([3, 5, 7]);
    });

    it('throws for an unknown slug', async () => {
        await expect(repo.loadScreen('gibt-es-nicht')).rejects.toBeInstanceOf(ScreenNotFoundError);
    });

    describe('deleteUnusedSlides (Plan.md 141)', () => {
        const savedAt = new Date('2026-10-04T08:00:00Z');
        const later = new Date(savedAt.getTime() + ORPHAN_GRACE_MS * 2);
        const PLAYLIST = makePlaylist().id;

        /** Two slides, then `slide-2` is removed and that is published. */
        async function removed(options: { drafts?: boolean } = {}) {
            if (options.drafts !== false) await repo.drafts.ensureCategory();
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null, now: savedAt });
            const loaded = await repo.loadPlaylist(PLAYLIST);
            await repo.savePlaylist(
                { playlist: { ...loaded.playlist, slideIds: ['slide-1'] }, slides: loaded.slides.filter((s) => s.id === 'slide-1') },
                { expectedRevision: loaded.playlist.revision ?? 0, updatedBy: 'Anna', now: savedAt, changedSlideIds: [] },
            );
        }
        const storedIds = async () =>
            (await kv.listValues((await repo.ensureCategories()).slides)).map((v) => (JSON.parse(v.value) as { id: string }).id).sort();

        it('deletes a removed slide, but only after the grace period', async () => {
            await removed();
            expect(await repo.deleteUnusedSlides(new Date(savedAt.getTime() + ORPHAN_GRACE_MS / 2))).toBe(0);
            expect(await storedIds()).toEqual(['slide-1', 'slide-2']);
            expect(await repo.deleteUnusedSlides(later)).toBe(1);
            expect(await storedIds()).toEqual(['slide-1']);
        });

        it('keeps a slide as long as any draft lists it, also one of another playlist', async () => {
            await removed();
            const other = await repo.createPlaylist({ name: 'Andere', stage: { width: 1920, height: 1080 } }, 'Ben', savedAt);
            await repo.drafts.save({ playlistId: other.id, name: 'Andere', slideIds: ['slide-2'], slides: [] }, { expectedRevision: 0, updatedBy: 'Ben' });
            expect(await repo.deleteUnusedSlides(later)).toBe(0);
            await repo.drafts.discard(other.id);
            expect(await repo.deleteUnusedSlides(later)).toBe(1);
        });

        it('deletes nothing when the drafts cannot be seen, read or were written by a newer build', async () => {
            await removed({ drafts: false });
            expect(await repo.deleteUnusedSlides(later)).toBe(0);
            const drafts = (await repo.drafts.ensureCategory())!;
            const broken = await kv.createValue(drafts, '{"kind":"playlist-draft"');
            expect(await repo.deleteUnusedSlides(later)).toBe(0);
            await kv.deleteValue(drafts, broken.id);
            await repo.drafts.save({ playlistId: 'p', name: 'P', slideIds: [], slides: [] }, { expectedRevision: 0, updatedBy: 'Ben' });
            const [draft] = await kv.listValues(drafts);
            const doc = JSON.parse(draft!.value) as { schema: { major: number; minor: number } };
            await kv.updateValue(drafts, draft!.id, JSON.stringify({ ...doc, schema: { ...doc.schema, minor: doc.schema.minor + 1 } }));
            expect(await repo.deleteUnusedSlides(later)).toBe(0);
            vi.spyOn(kv, 'listValues').mockImplementation(async (id) => {
                if (id === drafts) throw Object.assign(new Error('Forbidden'), { response: { status: 403 } });
                return MemoryKv.prototype.listValues.call(kv, id);
            });
            expect(await repo.deleteUnusedSlides(later)).toBe(0);
        });

        it('deletes nothing when a playlist cannot be read', async () => {
            await removed();
            await kv.createValue((await repo.ensureCategories()).playlists, '{"kind":"playlist"');
            expect(await repo.deleteUnusedSlides(later)).toBe(0);
            expect(await storedIds()).toEqual(['slide-1', 'slide-2']);
        });

        it('deletes nothing when a playlist was written by a newer build', async () => {
            await removed();
            const { playlists } = await repo.ensureCategories();
            const stored = (await kv.listValues(playlists)).find((v) => (JSON.parse(v.value) as { id: string }).id === PLAYLIST)!;
            const doc = JSON.parse(stored.value) as { schema: { major: number; minor: number } };
            await kv.updateValue(playlists, stored.id, JSON.stringify({ ...doc, schema: { ...doc.schema, minor: doc.schema.minor + 1 } }));
            await expect(repo.deleteUnusedSlides(later)).rejects.toThrow();
            expect(await storedIds()).toEqual(['slide-1', 'slide-2']);
        });

        it('brings a slide back that someone published while it was being deleted', async () => {
            await removed();
            const { playlists } = await repo.ensureCategories();
            const stored = (await kv.listValues(playlists)).find((v) => (JSON.parse(v.value) as { id: string }).id === PLAYLIST)!;
            const remove = kv.deleteValue.bind(kv);
            vi.spyOn(kv, 'deleteValue').mockImplementation(async (category, id) => {
                await kv.updateValue(playlists, stored.id, JSON.stringify({ ...(JSON.parse(stored.value) as object), slideIds: ['slide-1', 'slide-2'] }));
                await remove(category, id);
            });
            expect(await repo.deleteUnusedSlides(later)).toBe(0);
            expect((await repo.loadPlaylist(PLAYLIST)).slides.map((s) => s.id)).toEqual(['slide-1', 'slide-2']);
        });

        it('publishing writes a listed slide again that is gone from the store, though it was not changed', async () => {
            await removed();
            const { playlist, slides } = await repo.loadPlaylist(PLAYLIST);
            const kept = makeSlide({ id: 'slide-2', updatedAt: savedAt.toISOString() });
            await repo.deleteUnusedSlides(later);
            await repo.savePlaylist(
                { playlist: { ...playlist, slideIds: ['slide-1', 'slide-2'] }, slides: [...slides, kept] },
                { expectedRevision: playlist.revision, updatedBy: 'Ben', now: later, changedSlideIds: [] },
            );
            expect((await repo.loadPlaylist(PLAYLIST)).slides.map((s) => s.id)).toEqual(['slide-1', 'slide-2']);
        });
    });

    describe('linked slides (Plan.md 49)', () => {
        const savedAt = new Date('2026-10-04T08:00:00Z');
        const later = (minutes: number) => new Date(savedAt.getTime() + minutes * 60_000);
        const A = makePlaylist().id;

        /** Playlist A of the screen and B, a linked duplicate of it: both show the same two slides. */
        async function linkedPair() {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null, now: savedAt });
            const b = await repo.duplicatePlaylist(A, 'Anna', later(1), { linked: true });
            return { b: b.id };
        }
        const withName = <T extends { slides: { id: string; name: string }[] }>(loaded: T, id: string, name: string): T => ({
            ...loaded,
            slides: loaded.slides.map((s) => (s.id === id ? { ...s, name } : s)),
        });

        it('writes only the slides it is told changed', async () => {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null, now: savedAt });
            const loaded = await repo.loadPlaylist(A);
            kv.writes.length = 0;
            await repo.savePlaylist(withName(loaded, 'slide-1', 'Neu'), {
                expectedRevision: 0,
                updatedBy: 'Anna',
                changedSlideIds: ['slide-1'],
            });
            expect(kv.writes).toHaveLength(2); // the slide, then the playlist
            const after = await repo.loadPlaylist(A);
            expect(after.slides.find((x) => x.id === 'slide-1')?.name).toBe('Neu');
            expect(after.slides.find((x) => x.id === 'slide-2')?.updatedAt).toBe(savedAt.toISOString());
        });

        it('throws before the first write when a shared slide was saved from another playlist', async () => {
            const { b } = await linkedPair();
            const inA = await repo.loadPlaylist(A);
            const inB = await repo.loadPlaylist(b);
            await repo.savePlaylist(withName(inB, 'slide-1', 'Von Ben'), {
                expectedRevision: inB.playlist.revision,
                updatedBy: 'Ben',
                now: later(5),
                changedSlideIds: ['slide-1'],
            });
            kv.writes.length = 0;
            const attempt = repo.savePlaylist(withName(inA, 'slide-2', 'Von Anna'), {
                expectedRevision: 0,
                updatedBy: 'Anna',
                now: later(9),
                changedSlideIds: ['slide-1', 'slide-2'],
            });
            await expect(attempt).rejects.toBeInstanceOf(SlideConflictError);
            await expect(attempt).rejects.toMatchObject({
                current: { slide: { id: 'slide-1', name: 'Von Ben' }, playlist: 'Standard (Kopie)', updatedBy: 'Ben' },
            });
            expect(kv.writes).toHaveLength(0);
            expect((await repo.loadPlaylist(A)).slides.find((x) => x.id === 'slide-2')?.name).toBe('Termine');
        });

        it('lets an unshared slide through even if its stored copy is newer', async () => {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null, now: savedAt });
            const stale = await repo.loadPlaylist(A);
            const current = await repo.loadPlaylist(A);
            await repo.savePlaylist(current, { expectedRevision: 0, updatedBy: 'Ben', now: later(5) });
            await expect(
                repo.savePlaylist(withName(stale, 'slide-1', 'Neu'), {
                    expectedRevision: 1,
                    updatedBy: 'Anna',
                    now: later(9),
                    changedSlideIds: ['slide-1'],
                }),
            ).resolves.toMatchObject({ revision: 2 });
        });

        it('tells for each slide which other playlists show it, sorted by name', async () => {
            const { b } = await linkedPair();
            const c = await repo.duplicatePlaylist(A, 'Anna', later(2), { linked: true });
            await repo.savePlaylist(
                { ...(await repo.loadPlaylist(c.id)), playlist: { ...(await repo.loadPlaylist(c.id)).playlist, name: 'Aula' } },
                { expectedRevision: 1, updatedBy: 'Anna', now: later(3), changedSlideIds: [] },
            );
            const inA = await repo.loadPlaylist(A);
            expect(inA.sharedWith['slide-1']?.map((p) => p.name)).toEqual(['Aula', 'Standard (Kopie)']);
            const own = await repo.createPlaylist({ name: 'Allein', stage: { width: 1920, height: 1080 } }, 'Anna');
            expect((await repo.loadPlaylist(own.id)).sharedWith).toEqual({});
            expect((await repo.loadPlaylist(b)).sharedWith['slide-2']?.map((p) => p.id)).toContain(A);
        });

        it('works out sharedWith for extra slide ids of a draft as well', async () => {
            await linkedPair();
            const own = await repo.createPlaylist({ name: 'Allein', stage: { width: 1920, height: 1080 } }, 'Anna');
            const loaded = await repo.loadPlaylist(own.id, ['slide-1']);
            expect(loaded.sharedWith['slide-1']?.map((p) => p.id)).toContain(A);
        });

        it('duplicates linked: the same slide ids, no slide written; by default copies', async () => {
            const { b } = await linkedPair();
            const ids = await repo.ensureCategories();
            const linked = await repo.loadPlaylist(b);
            expect(linked.playlist.slideIds).toEqual(['slide-1', 'slide-2']);
            expect(await kv.listValues(ids.slides)).toHaveLength(2);

            const copy = await repo.duplicatePlaylist(A, 'Anna', later(3));
            expect(copy.slideIds.some((id) => id === 'slide-1' || id === 'slide-2')).toBe(false);
            expect(await kv.listValues(ids.slides)).toHaveLength(4);
        });

        it('keeps shared slides while any playlist shows them', async () => {
            const { b } = await linkedPair();
            await repo.drafts.ensureCategory();
            const ids = await repo.ensureCategories();
            await repo.deleteScreen('foyer-links');
            await repo.deletePlaylist(A);
            expect((await repo.loadPlaylist(b)).slides).toHaveLength(2);
            await repo.deletePlaylist(b);
            expect(await kv.listValues(ids.slides)).toEqual([]);
        });
    });

    describe('the services an administrator allows (Plan.md 58)', () => {
        const settings = { schema: { major: 1, minor: 20 }, id: 'settings', kind: 'settings' };

        it('comes with the loaded screen', async () => {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            expect((await repo.loadScreen('foyer-links')).allowedServiceIds).toEqual([]); // no settings yet
            await repo.saveSettings({ schema: { major: 1, minor: 20 }, designerGroupId: 4 });
            expect((await repo.loadScreen('foyer-links')).allowedServiceIds).toEqual([]); // no field
            await repo.saveSettings({ schema: { major: 1, minor: 20 }, allowedServiceIds: [3, 7] });
            expect((await repo.loadScreen('foyer-links')).allowedServiceIds).toEqual([3, 7]);
        });

        it('adds the released rehearsal presentations of a released screen (Plan.md 125 B)', async () => {
            const base = bundle({ playlists: [makePlaylist({ slideIds: ['slide-1'] }), makePlaylist({ id: 'probe', slideIds: ['slide-2'] })], slides: [makeSlide({ id: 'slide-1', blocks: [textBlock('t1')] }), sheetSlide('slide-2', 'rehearsal')] });
            await repo.saveScreen(base, { ...save, expectedRevision: null });
            const none = await repo.loadScreen('foyer-links');
            expect(none.rehearsalScreenIds).toBeUndefined();
            expect(none.playlists.map((p) => p.id)).toEqual(['playlist-1']);
            await repo.saveSettings({ schema: { major: 1, minor: 63 }, rehearsalScreenIds: ['screen-1'], rehearsalPlaylistIds: ['probe', 'gone'] });
            const loaded = await repo.loadScreen('foyer-links');
            expect(loaded.rehearsalScreenIds).toEqual(['screen-1']);
            expect(loaded.rehearsalPlaylistIds).toEqual(['probe']);
            expect(loaded.playlists.map((p) => p.id)).toEqual(['playlist-1', 'probe']);
            expect(loaded.slides.map((s) => s.id).sort()).toEqual(['slide-1', 'slide-2']);
            expect(loaded.issues).toEqual([]);
        });

        it('counts a released presentation without a rehearsal sheet as not released – the player stays with its schedule (Plan.md 135 B)', async () => {
            // "probe" was released with a rehearsal sheet and lost it (here: it is the sheet of the agenda); "mit" still has one.
            const base = bundle({
                playlists: [makePlaylist({ slideIds: ['slide-1'] }), makePlaylist({ id: 'probe', name: 'Ablauf', slideIds: ['slide-2'] }), makePlaylist({ id: 'mit', slideIds: ['slide-3'] })],
                slides: [makeSlide({ id: 'slide-1', blocks: [textBlock('t1')] }), sheetSlide('slide-2'), sheetSlide('slide-3', 'rehearsal')],
            });
            await repo.saveScreen(base, { ...save, expectedRevision: null });
            await repo.saveSettings({ schema: { major: 1, minor: 68 }, rehearsalScreenIds: ['screen-1'], rehearsalPlaylistIds: ['probe', 'mit'] });
            expect((await repo.loadScreen('foyer-links')).rehearsalPlaylistIds).toEqual(['mit']);
            const [overview] = await repo.listScreenOverviews();
            expect(overview!.rehearsalPlaylistIds).toEqual(['mit']);
            expect(Object.keys(overview!.playlists)).not.toContain('probe');
        });

        it('gives the tile of a released screen the released rehearsal presentations (Plan.md 125 D)', async () => {
            const base = bundle({ playlists: [makePlaylist({ slideIds: ['slide-1'] }), makePlaylist({ id: 'probe', name: 'Probe', slideIds: ['slide-2'] })], slides: [makeSlide({ id: 'slide-1', blocks: [textBlock('t1')] }), sheetSlide('slide-2', 'rehearsal')] });
            await repo.saveScreen(base, { ...save, expectedRevision: null });
            const [none] = await repo.listScreenOverviews();
            expect(none!.rehearsalPlaylistIds).toBeUndefined();
            expect(Object.keys(none!.playlists)).toEqual(['playlist-1']);
            await repo.saveSettings({ schema: { major: 1, minor: 68 }, rehearsalScreenIds: ['screen-1'], rehearsalPlaylistIds: ['probe', 'gone'] });
            const [released] = await repo.listScreenOverviews();
            expect(released!.rehearsalPlaylistIds).toEqual(['probe']);
            expect(released!.playlists.probe).toMatchObject({ name: 'Probe', slideCount: 1 });
        });

        it('is none when the settings cannot be read – the screen still loads', async () => {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            await repo.saveSettings({ schema: { major: 1, minor: 20 }, allowedServiceIds: [3] });
            const settingsId = (await repo.ensureCategories()).settings;
            const listValues = kv.listValues.bind(kv);
            kv.listValues = async (categoryId) => {
                if (categoryId === settingsId) throw new Error('403');
                return listValues(categoryId);
            };
            const loaded = await repo.loadScreen('foyer-links');
            expect(loaded.allowedServiceIds).toEqual([]);
            expect(loaded.screen.slug).toBe('foyer-links');
        });

        it('keeps the releases of the last reading over a hiccup of the network, but not without the right', async () => {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            await repo.saveSettings({ schema: { major: 1, minor: 20 }, allowedServiceIds: [3] });
            expect((await repo.loadScreen('foyer-links')).allowedServiceIds).toEqual([3]);
            const settingsId = (await repo.ensureCategories()).settings;
            const listValues = kv.listValues.bind(kv);
            let failure: unknown = new Error('Network Error');
            kv.listValues = async (categoryId) => {
                if (categoryId === settingsId) throw failure;
                return listValues(categoryId);
            };
            expect((await repo.loadScreen('foyer-links')).allowedServiceIds).toEqual([3]);
            failure = Object.assign(new Error('403'), { response: { status: 403 } });
            expect((await repo.loadScreen('foyer-links')).allowedServiceIds).toEqual([]);
        });

        it('is none when the settings document is broken', async () => {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            const ids = await repo.ensureCategories();
            await kv.createValue(ids.settings, JSON.stringify({ ...settings, allowedServiceIds: ['x'] }));
            expect((await repo.loadScreen('foyer-links')).allowedServiceIds).toEqual([]);
        });
    });

    describe('templates (schema 1.41, Plan.md 87)', () => {
        const LANDSCAPE = { width: 1920, height: 1080 };
        const head = {
            id: 'template-1',
            name: 'Seitenkopf',
            stage: { width: 1920, height: 1080 },
            width: 1920,
            height: 200,
            blocks: [{ id: 'bild', type: 'image' as const, x: 0, y: 0, width: 100, height: 100, mediaId: 'logo', fit: 'contain' as const }],
        };
        const withTemplate = (templateId = 'template-1') =>
            bundle({ slides: [makeSlide({ id: 'slide-1', blocks: [textBlock('t1'), templateBlock('kopf', templateId, 50, 60)] }), makeSlide({ id: 'slide-2' })] });
        async function logo() {
            await repo.saveMedia({ schema: { major: 1, minor: 1 }, kind: 'media', id: 'logo', name: 'Logo', fileId: 7, imageUrl: 'https://gemeinde.example/images/7/abc' });
        }

        it('saves new, updates against the revision and reports a conflict with the stored name', async () => {
            const first = await repo.saveTemplate(head, { expectedRevision: null, updatedBy: 'Anna' });
            expect(first).toMatchObject({ kind: 'template', revision: 1, updatedBy: 'Anna', name: 'Seitenkopf' });
            expect(first.schema).toEqual({ ...SCHEMA_VERSION });
            const second = await repo.saveTemplate({ ...head, name: 'Kopf' }, { expectedRevision: 1, updatedBy: 'Ben' });
            expect(second.revision).toBe(2);
            const error = await repo.saveTemplate({ ...head, name: 'Dritter' }, { expectedRevision: 1, updatedBy: 'Cleo' }).catch((e: unknown) => e);
            expect(error).toBeInstanceOf(ConflictError);
            expect((error as ConflictError).current).toMatchObject({ name: 'Kopf', revision: 2, updatedBy: 'Ben' });
            await expect(repo.saveTemplate(head, { expectedRevision: null, updatedBy: 'Cleo' })).rejects.toBeInstanceOf(ConflictError);
        });

        it('lists them sorted by name', async () => {
            await repo.saveTemplate({ ...head, id: 'a', name: 'Zeile' }, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.saveTemplate({ ...head, id: 'b', name: 'Ärger' }, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.saveTemplate({ ...head, id: 'c', name: 'Kopf' }, { expectedRevision: null, updatedBy: 'Anna' });
            expect((await repo.listTemplates()).map((t) => t.name)).toEqual(['Ärger', 'Kopf', 'Zeile']);
        });

        it('expands the slides when loading, brings the picture of the template along and names only used templates', async () => {
            await logo();
            await repo.saveTemplate(head, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.saveTemplate({ ...head, id: 'unused', name: 'Unbenutzt' }, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.saveScreen(withTemplate(), { ...save, expectedRevision: null });
            const loaded = await repo.loadScreen('foyer-links');
            const blocks = loaded.slides.find((s) => s.id === 'slide-1')!.blocks;
            expect(blocks.map((b) => b.id)).toEqual(['t1', 'kopf/bild']);
            expect([blocks[1]?.x, blocks[1]?.y]).toEqual([50, 60]);
            expect(loaded.media.map((m) => m.id)).toEqual(['logo']);
            expect(loaded.templates?.map((t) => t.id)).toEqual(['template-1']);
            expect(loaded.issues).toEqual([]);
        });

        it('reports a template that is missing and draws nothing for it', async () => {
            await repo.saveScreen(withTemplate('weg'), { ...save, expectedRevision: null });
            const loaded = await repo.loadScreen('foyer-links');
            expect(loaded.slides.find((s) => s.id === 'slide-1')!.blocks.map((b) => b.id)).toEqual(['t1']);
            expect(loaded.issues).toEqual([{ documentId: 'weg', message: 'Vorlage fehlt.' }]);
            expect(loaded.templates).toEqual([]);
        });

        it('keeps the skipped blocks of a template in the issues', async () => {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            const ids = await repo.ensureCategories();
            await kv.createValue(ids.playlists, JSON.stringify({ ...makeTemplate(), blocks: [{ id: 'x', type: 'hologram' }] }));
            const loaded = await repo.loadScreen('foyer-links');
            expect(loaded.issues).toHaveLength(1);
            expect(loaded.issues[0]).toMatchObject({ documentId: 'template-1' });
        });

        it('hands the quick check the revision of every template', async () => {
            const { id } = await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            await repo.saveTemplate(head, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.saveTemplate(head, { expectedRevision: 1, updatedBy: 'Anna' });
            await repo.saveTemplate({ ...head, id: 'other' }, { expectedRevision: null, updatedBy: 'Anna' });
            expect((await repo.contentRevisions(id)).templates).toEqual({ 'template-1': 2, other: 1 });
        });

        it('leaves templates standing when unused slides are deleted', async () => {
            await repo.drafts.ensureCategory();
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            await repo.saveTemplate(head, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.deleteUnusedSlides(new Date(Date.now() + ORPHAN_GRACE_MS + 1000));
            expect(await repo.listTemplates()).toHaveLength(1);
        });

        it('tells where a template is used, in playlists and in drafts, and keeps what is derived out of the store', async () => {
            await repo.saveTemplate(head, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.saveScreen(withTemplate(), { ...save, expectedRevision: null });
            await repo.drafts.ensureCategory();
            await repo.drafts.save(
                { playlistId: 'playlist-1', name: 'Standard', slideIds: ['slide-1', 'slide-3'], slides: [makeSlide({ id: 'slide-3', blocks: [templateBlock('k2'), templateBlock('k3')] })] },
                { expectedRevision: 0, updatedBy: 'Anna' },
            );
            const uses = (await repo.templateUses()).get('template-1')!;
            expect(uses).toEqual([
                { playlist: { id: 'playlist-1', name: 'Standard' }, slideIds: ['slide-1'], draft: false },
                { playlist: { id: 'playlist-1', name: 'Standard' }, slideIds: ['slide-3'], draft: true },
            ]);
            expect((await repo.templateUses()).has('unused')).toBe(false);
        });

        it('deletes a template nobody uses and refuses one on a slide or in a draft, naming the playlists', async () => {
            await repo.saveTemplate(head, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.saveTemplate({ ...head, id: 'free', name: 'Frei' }, { expectedRevision: null, updatedBy: 'Anna' });
            await repo.saveScreen(withTemplate(), { ...save, expectedRevision: null });
            await repo.deleteTemplate('free');
            expect((await repo.listTemplates()).map((t) => t.id)).toEqual(['template-1']);

            const error = await repo.deleteTemplate('template-1').catch((e: unknown) => e);
            expect(error).toBeInstanceOf(TemplateInUseError);
            expect((error as TemplateInUseError).playlistNames).toEqual(['Standard']);

            // Only in a draft: the playlist no longer shows it, but the draft would publish it again.
            await repo.savePlaylist(
                { playlist: { ...makePlaylist({ slideIds: ['slide-2'] }), stage: LANDSCAPE }, slides: [makeSlide({ id: 'slide-2' })] },
                { expectedRevision: 0, updatedBy: 'Anna' },
            );
            await repo.drafts.ensureCategory();
            await repo.drafts.save(
                { playlistId: 'playlist-1', name: 'Standard', slideIds: ['slide-3'], slides: [makeSlide({ id: 'slide-3', blocks: [templateBlock('k2')] })] },
                { expectedRevision: 0, updatedBy: 'Anna' },
            );
            const inDraft = await repo.deleteTemplate('template-1').catch((e: unknown) => e);
            expect((inDraft as TemplateInUseError).playlistNames).toEqual(['Standard (Entwurf)']);
            await repo.drafts.discard('playlist-1');
            await repo.deleteTemplate('template-1');
            expect(await repo.listTemplates()).toEqual([]);
        });

        it('lets calendars, rooms and media of a template count for the devices and the library', async () => {
            await repo.saveTemplate(
                {
                    ...head,
                    blocks: [
                        { ...(createBlock('appointment-list', LANDSCAPE, [9], DEFAULT_THEME) as ContentBlock), id: 'liste' },
                        head.blocks[0]!,
                    ],
                },
                { expectedRevision: null, updatedBy: 'Anna' },
            );
            await repo.saveScreen(withTemplate(), { ...save, expectedRevision: null });
            expect(await repo.calendarIdsInUse()).toEqual([9]);
            expect(await repo.mediaUsage('logo')).toMatchObject([
                { playlist: { name: 'Standard' }, slide: { name: 'Begrüßung' } },
                { slide: { name: 'Seitenkopf' }, template: true },
            ]);
        });

        it('reads on when the category holds a document of a kind it does not know (an older player with a template)', async () => {
            await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
            const ids = await repo.ensureCategories();
            await kv.createValue(ids.playlists, JSON.stringify({ schema: { major: 1, minor: 41 }, kind: 'something-new', id: 'n' }));
            const loaded = await repo.loadScreen('foyer-links');
            expect(loaded.issues).toHaveLength(1);
            expect(loaded.playlists.map((p) => p.id)).toEqual(['playlist-1']);
            expect(loaded.slides).toHaveLength(2);
        });
    });
});

describe('ScreenRepository.fontUses (Plan.md 103)', () => {
    it('names the slides and banners that use a custom font, and only custom fonts', async () => {
        const repo = new ScreenRepository(new MemoryKv());
        const styled = (id: string, fontFamily: string): ContentBlock => {
            const block = textBlock(id) as Extract<ContentBlock, { type: 'text' }>;
            return { ...block, style: { ...block.style, fontFamily } };
        };
        const playlist = makePlaylist({ slideIds: ['slide-1', 'slide-2'], banner: banner({ style: { ...banner().style, fontFamily: 'custom-a' } }) });
        await repo.saveScreen(
            bundle({
                playlists: [playlist],
                slides: [
                    makeSlide({ id: 'slide-1', name: 'Begrüßung', blocks: [styled('a', 'custom-a'), styled('b', 'custom-a'), styled('c', 'lato')] }),
                    makeSlide({ id: 'slide-2', name: 'Termine', blocks: [styled('d', 'custom-b')] }),
                ],
            }),
            { ...save, expectedRevision: null },
        );
        const uses = await repo.fontUses();
        expect([...uses.keys()].sort()).toEqual(['custom-a', 'custom-b']);
        expect(uses.get('custom-a')).toEqual([
            { playlist: { id: playlist.id, name: playlist.name }, slide: null, blocks: 1 },
            { playlist: { id: playlist.id, name: playlist.name }, slide: { id: 'slide-1', name: 'Begrüßung' }, blocks: 2 },
        ]);
        expect(uses.get('custom-b')).toHaveLength(1);
    });
});

describe('what a device must be able to read', () => {
    const list = (calendarId: number): Block => ({ ...createBlock('appointment-list', { width: 1920, height: 1080 }), calendarIds: [calendarId] }) as Block;

    async function withRemovedSlide() {
        const kv = new MemoryKv();
        const repo = new ScreenRepository(kv);
        const made = await repo.createPlaylist({ name: 'Foyer', stage: { width: 1920, height: 1080 } }, 'Anna');
        const loaded = await repo.loadPlaylist(made.id);
        const gone = makeSlide({ id: 'weg', blocks: [list(77)] });
        const slides = [{ ...loaded.slides[0]!, blocks: [list(5)] }, gone];
        const first = await repo.savePlaylist({ playlist: { ...loaded.playlist, slideIds: slides.map((s) => s.id) }, slides }, { expectedRevision: 1, updatedBy: 'Anna' });
        expect(await repo.calendarIdsInUse()).toEqual([5, 77]);
        await repo.savePlaylist({ playlist: { ...first, slideIds: [slides[0]!.id] }, slides: [slides[0]!] }, { expectedRevision: 2, updatedBy: 'Anna' });
        return { kv, repo };
    }

    it('no longer counts a slide taken out of its presentation, though it stays in the store', async () => {
        const { kv, repo } = await withRemovedSlide();
        expect(await repo.calendarIdsInUse()).toEqual([5]);
        const { slides } = await repo.ensureCategories();
        expect((await kv.listValues(slides)).some((v) => v.value.includes('"weg"'))).toBe(true);
    });

    it('counts every slide while a presentation cannot be read', async () => {
        const { kv, repo } = await withRemovedSlide();
        await kv.createValue((await repo.ensureCategories()).playlists, '{"kind":"playlist","id":"kaputt"}');
        expect(await repo.calendarIdsInUse()).toEqual([5, 77]);
    });
});

describe('embedded presentations (Plan.md 120)', () => {
    async function twoPlaylists() {
        const repo = new ScreenRepository(new MemoryKv());
        const stage = { width: 1920, height: 1080 };
        const outer = await repo.createPlaylist({ name: 'Vorher', stage }, 'Anna');
        const main = await repo.createPlaylist({ name: 'Hauptteil', stage }, 'Anna');
        const embed = (id: string) => ({ playlistId: id, position: 1 });
        /** Saves `id` as the designer would: the loaded bundle with the embeds. */
        const saveWith = async (id: string, embeds?: { playlistId: string; position: number }[]) => {
            const loaded = await repo.loadPlaylist(id);
            const playlist = { ...loaded.playlist, ...(embeds ? { embeds } : {}) };
            return repo.savePlaylist({ playlist, slides: loaded.slides }, { expectedRevision: loaded.playlist.revision, updatedBy: 'Anna' });
        };
        return { repo, outer, main, embed, saveWith, stage };
    }

    it('loads the embedded presentations with their slides, and who embeds a presentation', async () => {
        const { repo, outer, main, embed, saveWith } = await twoPlaylists();
        await saveWith(outer.id, [embed(main.id)]);
        const loaded = await repo.loadPlaylist(outer.id);
        expect(loaded.embedded.map((e) => e.playlist.id)).toEqual([main.id]);
        expect(loaded.embedded[0]?.slides).toHaveLength(1);
        expect(loaded.embeddedIn).toEqual([]);
        expect((await repo.loadPlaylist(main.id)).embeddedIn).toEqual([{ id: outer.id, name: 'Vorher' }]);
        // asked for by a draft, though not published
        expect((await repo.loadPlaylist(main.id, [], [outer.id])).embedded.map((e) => e.playlist.id)).toEqual([outer.id]);
    });

    it('leaves the field out without an embed', async () => {
        const { repo, outer, saveWith } = await twoPlaylists();
        await saveWith(outer.id);
        expect((await repo.loadPlaylist(outer.id)).playlist).not.toHaveProperty('embeds');
    });

    it('refuses to publish an embed that is missing, of another format, itself embedding, or in an embedded presentation', async () => {
        const { repo, outer, main, embed, saveWith } = await twoPlaylists();
        await expect(saveWith(outer.id, [embed('gone')])).rejects.toThrow('gibt es nicht mehr');
        const portrait = await repo.createPlaylist({ name: 'Hochkant', stage: { width: 1080, height: 1920 } }, 'Anna');
        await expect(saveWith(outer.id, [embed(portrait.id)])).rejects.toThrow('anderes Format');
        await saveWith(outer.id, [embed(main.id)]);
        const third = await repo.createPlaylist({ name: 'Dritte', stage: outer.stage }, 'Anna');
        await expect(saveWith(third.id, [embed(outer.id)])).rejects.toThrow('bettet selbst eine Präsentation ein');
        await expect(saveWith(main.id, [embed(third.id)])).rejects.toThrow('eingebettet');
        expect((await repo.loadPlaylist(main.id)).playlist).not.toHaveProperty('embeds');
    });

    describe('where the main part runs, deleting, duplicating (Plan.md 120 C)', () => {
        async function shown() {
            const repo = new ScreenRepository(new MemoryKv());
            const stage = { width: 1920, height: 1080 };
            await repo.saveScreen(
                {
                    screen: makeScreen(),
                    playlists: [
                        makePlaylist({ slideIds: ['slide-1', 'slide-2'], stage, embeds: [{ playlistId: 'main', position: 1 }] }),
                        makePlaylist({ id: 'main', name: 'Hauptteil', slideIds: ['slide-3'], stage }),
                    ],
                    slides: [makeSlide({ id: 'slide-1' }), makeSlide({ id: 'slide-2' }), makeSlide({ id: 'slide-3' })],
                },
                { ...save, expectedRevision: null },
            );
            return repo;
        }

        it('counts the screens of the presentations embedding it, and names those', async () => {
            const repo = await shown();
            const overviews = await repo.listPlaylists();
            const main = overviews.find((o) => o.playlist.id === 'main')!;
            // Its slides run there, its band does not: apart from the screens that choose it.
            expect(main.screens).toEqual([]);
            expect(main.embeddedScreens?.map((s) => s.slug)).toEqual(['foyer-links']);
            expect(main.embeddedIn).toEqual([{ id: 'playlist-1', name: 'Standard' }]);
            expect(overviews.find((o) => o.playlist.id === 'playlist-1')!.embeddedIn).toEqual([]);
            expect((await repo.loadPlaylist('main')).screens.map((s) => s.slug)).toEqual(['foyer-links']);
        });

        it('refuses to delete it while it is embedded, naming the presentations', async () => {
            const repo = await shown();
            const refused = repo.deletePlaylist('main');
            await expect(refused).rejects.toBeInstanceOf(PlaylistEmbeddedError);
            await expect(refused).rejects.toThrow('„Standard"');
            expect((await repo.listPlaylists()).map((o) => o.playlist.id)).toContain('main');
        });

        it('takes the embeds over into a copy', async () => {
            const repo = await shown();
            const copy = await repo.duplicatePlaylist('playlist-1', 'Ben');
            expect(copy.embeds).toEqual([{ playlistId: 'main', position: 1 }]);
            expect((await repo.duplicatePlaylist('main', 'Ben')).embeds).toBeUndefined();
        });
    });

    it('writes embedding and removing it into the changelog', async () => {
        const { repo, outer, main, embed, saveWith } = await twoPlaylists();
        await repo.changelog.ensureCategory();
        await saveWith(outer.id, [embed(main.id)]);
        await repo.changelogSettled();
        const published = async () => (await repo.changelog.list(new Date()))!.filter((c) => c.action === 'published').map((c) => c.details);
        expect((await published()).flat()).toContain('embedded:Hauptteil');
        const loaded = await repo.loadPlaylist(outer.id);
        const without = { ...loaded.playlist };
        delete without.embeds;
        await repo.savePlaylist({ playlist: without, slides: loaded.slides }, { expectedRevision: loaded.playlist.revision, updatedBy: 'Anna' });
        await repo.changelogSettled();
        expect((await published()).flat()).toContain('unembedded:Hauptteil');
    });
});


describe('the immediate alert (Plan.md 160)', () => {
    const message = { title: 'Gottesdienst fällt aus', look: 'urgent' as const, until: '2027-01-03T11:30', screenIds: ['screen-1'] };
    const at = (minute: number) => new Date(Date.UTC(2027, 0, 3, 8, minute));
    let kv: MemoryKv;
    let repo: ScreenRepository;

    beforeEach(async () => {
        kv = new MemoryKv();
        repo = new ScreenRepository(kv);
        await repo.saveScreen(bundle(), { ...save, expectedRevision: null });
    });

    it('is sent, changed and ended, and stands in the changelog each time', async () => {
        await repo.changelog.ensureCategory();
        expect(await repo.loadAlert()).toBeNull();
        const sent = await repo.saveAlert(message, { ...save, expectedRevision: null, now: at(0) });
        await repo.changelogSettled();
        const changed = await repo.saveAlert({ ...message, title: 'Bitte Parkplatz räumen' }, { ...save, expectedRevision: sent.revision, now: at(1) });
        await repo.changelogSettled();
        expect(changed.revision).toBe(2);
        expect((await repo.loadAlert())?.title).toBe('Bitte Parkplatz räumen');
        await repo.endAlert({ expectedRevision: 2, ...save, now: at(2) });
        await repo.changelogSettled();
        expect(await repo.loadAlert()).toBeNull();
        await expect(repo.endAlert({ expectedRevision: 2, ...save })).resolves.toBeUndefined();
        const lines = ((await repo.changelog.list(at(3))) ?? []).filter((e) => e.area === 'alert');
        expect(lines.map((e) => [e.action, e.targetName]).sort()).toEqual([
            ['created', 'Gottesdienst fällt aus'],
            ['deleted', 'Bitte Parkplatz räumen'],
            ['saved', 'Bitte Parkplatz räumen'],
        ]);
    });

    it('does not let two designers overwrite or end each other unnoticed', async () => {
        await repo.saveAlert(message, { ...save, expectedRevision: null });
        await expect(repo.saveAlert(message, { updatedBy: 'Ben', expectedRevision: null })).rejects.toThrow(ConflictError);
        await repo.saveAlert(message, { updatedBy: 'Ben', expectedRevision: 1 });
        await expect(repo.endAlert({ expectedRevision: 1, ...save })).rejects.toThrow(ConflictError);
        expect(await repo.loadAlert()).not.toBeNull();
    });

    it('does not take a new one for the one that was ended, although both have revision 1', async () => {
        const first = await repo.saveAlert(message, { ...save, expectedRevision: null, now: at(0) });
        await repo.endAlert({ expectedRevision: 1, expectedUpdatedAt: first.updatedAt, updatedBy: 'Ben' });
        const second = await repo.saveAlert({ ...message, title: 'Von Ben' }, { updatedBy: 'Ben', expectedRevision: null, now: at(1) });
        expect(second.revision).toBe(first.revision);
        const stale = { ...save, expectedRevision: 1, expectedUpdatedAt: first.updatedAt };
        await expect(repo.saveAlert(message, stale)).rejects.toThrow(ConflictError);
        await expect(repo.endAlert(stale)).rejects.toThrow(ConflictError);
        expect((await repo.loadAlert())?.title).toBe('Von Ben');
        await repo.endAlert({ ...stale, expectedUpdatedAt: second.updatedAt });
        expect(await repo.loadAlert()).toBeNull();
    });

    it('tells both designers where they stand when they send the first one at once', async () => {
        const other = new ScreenRepository(kv);
        const results = await Promise.allSettled([
            repo.saveAlert(message, { updatedBy: 'Anna', expectedRevision: null }),
            other.saveAlert({ ...message, title: 'Bitte Parkplatz räumen' }, { updatedBy: 'Ben', expectedRevision: null }),
        ]);
        const sent = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value.title] : []));
        const refused = results.flatMap((r) => (r.status === 'rejected' ? [r.reason as unknown] : []));
        expect(sent).toHaveLength(1);
        expect(refused).toHaveLength(1);
        expect(refused[0]).toBeInstanceOf(ConflictError);
        expect((await repo.loadAlert())?.title).toBe(sent[0]);
        const values = await kv.listValues((await repo.ensureCategories()).playlists);
        expect(values.filter((v) => v.value.includes('"kind":"alert"'))).toHaveLength(1);
    });

    it('ends doubles along with it, and does not mind that someone else was quicker', async () => {
        const doc = await repo.saveAlert(message, { ...save, expectedRevision: null });
        const category = (await repo.ensureCategories()).playlists;
        await kv.createValue(category, JSON.stringify(doc));
        await repo.endAlert({ expectedRevision: 1, ...save });
        expect(await repo.loadAlert()).toBeNull();

        await repo.saveAlert(message, { ...save, expectedRevision: null });
        const remove = kv.deleteValue.bind(kv);
        const gone = vi.spyOn(kv, 'deleteValue').mockImplementationOnce(async (categoryId, valueId) => {
            await remove(categoryId, valueId); // the other designer
            throw new Error('404');
        });
        await expect(repo.endAlert({ expectedRevision: 1, ...save })).resolves.toBeUndefined();
        await repo.saveAlert(message, { ...save, expectedRevision: null });
        gone.mockRejectedValueOnce(new Error('403'));
        await expect(repo.endAlert({ expectedRevision: 1, ...save })).rejects.toThrow('403');
        gone.mockRestore();
    });

    it('counts the replacement of an expired one as sent, not as changed', async () => {
        await repo.changelog.ensureCategory();
        await repo.saveAlert(message, { ...save, expectedRevision: null, now: at(0) });
        await repo.saveAlert(message, { ...save, expectedRevision: 1, now: at(1), replacesExpired: true });
        await repo.changelogSettled();
        const lines = ((await repo.changelog.list(at(3))) ?? []).filter((e) => e.area === 'alert');
        expect(lines.map((e) => e.action)).toEqual(['created', 'created']);
    });

    it('reaches only the chosen screens, with a mark that does not repeat after it was ended', async () => {
        const first = await repo.saveAlert(message, { ...save, expectedRevision: null, now: at(0) });
        expect((await repo.loadScreen('foyer-links')).alert?.title).toBe(message.title);
        expect((await repo.contentRevisions('screen-1')).alert).toBe(first.updatedAt);
        expect((await repo.contentRevisions('screen-2')).alert).toBeNull();
        await repo.saveAlert({ ...message, screenIds: ['screen-2'] }, { ...save, expectedRevision: 1, now: at(1) });
        expect((await repo.loadScreen('foyer-links')).alert).toBeNull();
        expect((await repo.contentRevisions('screen-1')).alert).toBeNull();
        await repo.endAlert({ expectedRevision: 2, ...save });
        const again = await repo.saveAlert(message, { ...save, expectedRevision: null, now: at(2) });
        expect(again.revision).toBe(1);
        expect((await repo.contentRevisions('screen-1')).alert).not.toBe(first.updatedAt);
    });

    it('is no presentation and leaves their slides alone', async () => {
        await repo.saveAlert(message, { ...save, expectedRevision: null });
        expect((await repo.listPlaylists()).map((p) => p.playlist.id)).toEqual(['playlist-1']);
        expect(Object.keys((await repo.contentRevisions('screen-1')).playlists)).toEqual(['playlist-1']);
        await repo.deleteUnusedSlides(new Date(Date.now() + 2 * ORPHAN_GRACE_MS));
        expect((await repo.loadScreen('foyer-links')).slides).toHaveLength(2);
        expect(await repo.loadAlert()).not.toBeNull();
    });
});

describe('the screens an immediate alert can go to (Plan.md 160)', () => {
    const slide = (id: string, type: 'agenda' | 'songsheet' | null, extra: Partial<ReturnType<typeof makeSlide>> = {}) =>
        makeSlide({ id, blocks: type ? [{ ...(createBlock(type, { width: 1920, height: 1080 }, [2], DEFAULT_THEME) as ContentBlock), id: `${id}-b` } as ContentBlock] : [textBlock(`${id}-b`)], ...extra });

    it('says where an "Ablauf" or a "Liedblatt" may show: rules and embedded count, slides switched off do not', async () => {
        const repo = new ScreenRepository(new MemoryKv());
        const put = (screen: ScreenBundle['screen'], playlists: ScreenBundle['playlists'], slides: ScreenBundle['slides']) =>
            repo.saveScreen({ screen, playlists, slides }, { ...save, expectedRevision: null });
        await put(makeScreen({ id: 'plain', slug: 'plain', name: 'A', defaultPlaylistId: 'p1' }), [makePlaylist({ id: 'p1', slideIds: ['s1', 'off'] })], [slide('s1', null), slide('off', 'agenda', { enabled: false })]);
        await put(
            makeScreen({ id: 'rule', slug: 'rule', name: 'B', defaultPlaylistId: 'p2', schedule: [{ kind: 'time', playlistId: 'p3', weekdays: [7], from: '10:00', to: '12:00' }] }),
            [makePlaylist({ id: 'p2', slideIds: ['s2'] }), makePlaylist({ id: 'p3', slideIds: ['s3'] })],
            [slide('s2', null), slide('s3', 'agenda')],
        );
        await put(
            makeScreen({ id: 'embed', slug: 'embed', name: 'C', defaultPlaylistId: 'p4' }),
            [makePlaylist({ id: 'p4', slideIds: ['s4'], embeds: [{ playlistId: 'p5', position: 1 }] }), makePlaylist({ id: 'p5', slideIds: ['s5'] })],
            [slide('s4', null), slide('s5', 'songsheet')],
        );
        expect((await repo.alertTargets()).map((t) => [t.screen.id, t.agenda, t.songsheet])).toEqual([
            ['plain', false, false],
            ['rule', true, false],
            ['embed', false, true],
        ]);
    });

    it('counts the rehearsal presentations only on the screens they are released for', async () => {
        const repo = new ScreenRepository(new MemoryKv());
        const sheet = slide('s2', 'songsheet');
        const rehearsal = { ...sheet, blocks: sheet.blocks.map((b) => ({ ...b, source: 'rehearsal' }) as ContentBlock) };
        for (const [id, name] of [['stage', 'A'], ['foyer', 'B']] as const) {
            await repo.saveScreen(
                { screen: makeScreen({ id, slug: id, name, defaultPlaylistId: `${id}-p` }), playlists: [makePlaylist({ id: `${id}-p`, slideIds: [`${id}-s`] })], slides: [slide(`${id}-s`, null)] },
                { ...save, expectedRevision: null },
            );
        }
        await repo.saveScreen(
            { screen: makeScreen({ id: 'room', slug: 'room', name: 'C', defaultPlaylistId: 'songs' }), playlists: [makePlaylist({ id: 'songs', slideIds: ['s2'] })], slides: [rehearsal] },
            { ...save, expectedRevision: null },
        );
        const sheets = async () => (await repo.alertTargets()).map((t) => [t.screen.id, t.songsheet]);
        expect(await sheets()).toEqual([['stage', false], ['foyer', false], ['room', true]]);
        await repo.saveSettings({ schema: { ...SCHEMA_VERSION }, rehearsalScreenIds: ['stage'], rehearsalPlaylistIds: ['songs'] });
        expect(await sheets()).toEqual([['stage', true], ['foyer', false], ['room', true]]);
    });

describe('the version before the last publishing (Plan.md 161 H)', () => {
    let kv: MemoryKv;
    let repo: ScreenRepository;
    const at = (hour: number) => new Date(`2026-10-10T${String(hour).padStart(2, '0')}:00:00Z`);

    beforeEach(async () => {
        kv = new MemoryKv();
        repo = new ScreenRepository(kv);
        await repo.drafts.ensureCategory();
    });

    /** A playlist with the slides "Eins" and "Zwei", published once by Anna. */
    async function published() {
        const made = await repo.createPlaylist({ name: 'Foyer', stage: { width: 1920, height: 1080 } }, 'Anna', at(8));
        const loaded = await repo.loadPlaylist(made.id);
        const slides = [{ ...loaded.slides[0]!, name: 'Eins' }, makeSlide({ id: 'zwei', name: 'Zwei' })];
        await repo.savePlaylist({ playlist: { ...loaded.playlist, slideIds: slides.map((s) => s.id) }, slides }, { expectedRevision: 1, updatedBy: 'Anna', now: at(9) });
        return made.id;
    }

    async function publish(id: string, names: Record<string, string>, options: { drop?: string; add?: string; now: Date; attemptAt?: string }) {
        const loaded = await repo.loadPlaylist(id);
        const slides = [...loaded.slides.filter((s) => s.name !== options.drop), ...(options.add ? [makeSlide({ id: options.add, name: options.add })] : [])];
        const renamed = slides.map((s) => (names[s.name] ? { ...s, name: names[s.name]! } : s));
        return repo.savePlaylist(
            { playlist: { ...loaded.playlist, slideIds: renamed.map((s) => s.id) }, slides: renamed },
            {
                expectedRevision: loaded.playlist.revision,
                updatedBy: 'Ben',
                now: options.now,
                attemptAt: options.attemptAt,
                changedSlideIds: renamed.filter((s, i) => s.name !== slides[i]!.name).map((s) => s.id),
            },
        );
    }

    const names = async (id: string) => (await repo.drafts.loadPrevious(id))?.slides.map((s) => s.name);

    it('keeps the overwritten and removed slides, not the unchanged and new ones', async () => {
        const id = await published();
        await publish(id, { Eins: 'Eins neu' }, { drop: 'Zwei', add: 'drei', now: at(10) });
        const kept = await repo.drafts.loadPrevious(id);
        expect(kept?.playlist).toMatchObject({ publishedBy: 'Anna', publishedAt: at(9).toISOString(), updatedBy: 'Ben' });
        expect(kept?.playlist.slideIds).toHaveLength(2);
        expect(kept?.slides.map((s) => s.name)).toEqual(['Eins', 'Zwei']);
    });

    it('is replaced by the next publishing with a change, and left by one without and by the band', async () => {
        const id = await published();
        await publish(id, { Eins: 'Zweite Fassung' }, { now: at(10) });
        await publish(id, { 'Zweite Fassung': 'Dritte Fassung' }, { now: at(11) });
        expect(await names(id)).toEqual(['Zweite Fassung']);
        await publish(id, {}, { now: at(12) });
        const loaded = await repo.loadPlaylist(id);
        await repo.saveBanners(
            [{ playlistId: id, expectedRevision: loaded.playlist.revision, banner: banner() }],
            { updatedBy: 'Ben', now: at(13) },
        );
        await repo.drafts.discard(id);
        expect(await names(id)).toEqual(['Zweite Fassung']);
    });

    it('does not keep publishing from happening when it fails', async () => {
        const id = await published();
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        vi.spyOn(repo.drafts, 'savePrevious').mockRejectedValueOnce(new Error('kein Recht'));
        await publish(id, { Eins: 'Neu' }, { now: at(10) });
        expect((await repo.loadPlaylist(id)).slides[0]?.name).toBe('Neu');
        expect(warn).toHaveBeenCalled();
        vi.restoreAllMocks();
    });

    it('keeps the true old version through publishings that break off and are tried again', async () => {
        const id = await published();
        const update = kv.updateValue.bind(kv);
        const slidesId = (await repo.ensureCategories()).slides;
        let written = 0;
        // Of each try, the first slide arrives and the second does not.
        const failSecond = vi.spyOn(kv, 'updateValue').mockImplementation((category, value, text) => {
            if (category === slidesId && ++written % 2 === 0) return Promise.reject(new Error('offline'));
            return update(category, value, text);
        });
        const first = await publish(id, { Eins: 'Eins neu', Zwei: 'Zwei neu' }, { now: at(10) }).catch((e: unknown) => e);
        expect(first).toMatchObject({ name: 'PartialPublishError', writtenAt: at(10).toISOString() });
        const second = await publish(id, { 'Eins neu': 'Eins neuer', Zwei: 'Zwei neu' }, { now: at(11), attemptAt: at(10).toISOString() }).catch((e: unknown) => e);
        expect(second).toMatchObject({ name: 'PartialPublishError' });
        failSecond.mockRestore();
        await publish(id, { Zwei: 'Zwei neu' }, { now: at(12), attemptAt: at(11).toISOString() });
        expect(await names(id)).toEqual(['Eins', 'Zwei']);
        expect((await repo.drafts.loadPrevious(id))?.playlist).toMatchObject({ publishedBy: 'Anna', updatedAt: at(12).toISOString() });
    });

    it('keeps it also when the page was reloaded after the break, and keeps the state of another person who published since', async () => {
        const id = await published();
        const slidesId = (await repo.ensureCategories()).slides;
        const update = kv.updateValue.bind(kv);
        let written = 0;
        const fail = vi.spyOn(kv, 'updateValue').mockImplementation((category, value, text) =>
            category === slidesId && ++written === 2 ? Promise.reject(new Error('offline')) : update(category, value, text));
        await publish(id, { Eins: 'Halb', Zwei: 'Zwei neu' }, { now: at(10) }).catch(() => undefined);
        fail.mockRestore();
        await publish(id, { Halb: 'Ganz' }, { now: at(11) });
        expect(await names(id)).toEqual(['Eins', 'Zwei']);
        await publish(id, { Ganz: 'Danach' }, { now: at(12) });
        expect(await names(id)).toEqual(['Ganz']);
    });

    it('drops the one before when the new one cannot be kept', async () => {
        const id = await published();
        await publish(id, { Eins: 'Zweite Fassung' }, { now: at(10) });
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        vi.spyOn(repo.drafts, 'savePrevious').mockRejectedValueOnce(new Error('zu groß'));
        await publish(id, { 'Zweite Fassung': 'Dritte Fassung' }, { now: at(11) });
        expect(await repo.drafts.loadPrevious(id)).toBeNull();
        expect(warn).toHaveBeenCalled();
        vi.restoreAllMocks();
    });

    it('makes none for a retry whose first try kept none', async () => {
        const id = await published();
        await repo.drafts.discardPrevious(id);
        await publish(id, { Eins: 'Neu' }, { now: at(11), attemptAt: at(10).toISOString() });
        expect(await repo.drafts.loadPrevious(id)).toBeNull();
    });

    it('goes with the deleted playlist', async () => {
        const id = await published();
        await publish(id, { Eins: 'Neu' }, { now: at(10) });
        await repo.deletePlaylist(id);
        expect(await kv.listValues((await repo.drafts.categoryId())!)).toEqual([]);
    });
});
});
