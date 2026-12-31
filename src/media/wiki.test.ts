import { churchtoolsClient } from '@churchtools/churchtools-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCategory, ensureOverviewPage, findCategory, overviewText, pickCategory, setCategoryInMenu, uploadFile, uploadTimeoutMs, wikiRestoreLogLine } from './wiki';

describe('the wiki area of the media library (G36, Plan.md F)', () => {
    afterEach(() => vi.restoreAllMocks());

    it('findCategory looks for the area by name and creates nothing without a match', async () => {
        const get = vi.spyOn(churchtoolsClient, 'get').mockResolvedValue([]);
        const post = vi.spyOn(churchtoolsClient, 'post');
        expect(await findCategory()).toBeNull();
        expect(get).toHaveBeenCalledWith('/wiki/categories');
        expect(post).not.toHaveBeenCalled();
    });

    it('findCategory returns a matching area unchanged', async () => {
        vi.spyOn(churchtoolsClient, 'get').mockResolvedValue([{ id: 7, name: 'Infoscreen' }]);
        expect(await findCategory()).toEqual({ id: 7, name: 'Infoscreen' });
    });

    it('finds a renamed area by the id the settings keep, then by the created one, last by name (Plan.md 84, G58)', () => {
        const areas = [{ id: 7, name: 'Infoscreen' }, { id: 9, name: 'Bilder Foyer' }, { id: 11, name: 'Alt' }];
        expect(pickCategory(areas, { wikiCategoryId: 9, createdWikiCategoryId: 11 })?.id).toBe(9);
        expect(pickCategory(areas, { createdWikiCategoryId: 11 })?.id).toBe(11);
        expect(pickCategory(areas, { wikiCategoryId: 99 })?.id).toBe(7);
        expect(pickCategory(areas, null)?.id).toBe(7);
        expect(pickCategory([{ id: 9, name: 'Bilder Foyer' }], null)).toBeNull();
    });

    it('leaves the overview page alone when only the line break at the end is missing, as ChurchTools stores it', async () => {
        const get = vi.spyOn(churchtoolsClient, 'get').mockResolvedValue({ guid: 'g', text: overviewText('/x/').trim() });
        const patch = vi.spyOn(churchtoolsClient, 'patch').mockResolvedValue({});
        await ensureOverviewPage(7, '/x/');
        expect(patch).not.toHaveBeenCalled();
        get.mockResolvedValue({ guid: 'g', text: `${overviewText('/x/').trim()} alt` });
        await ensureOverviewPage(7, '/x/');
        expect(patch).toHaveBeenCalledOnce();
    });

    it('gives an upload time by its size instead of the 15 seconds of the client (Plan.md 158)', async () => {
        const post = vi.spyOn(churchtoolsClient, 'post').mockResolvedValue([{ id: 1, name: 'v.mp4' }]);
        const file = new Blob([new Uint8Array(1_000_000)]);
        await uploadFile(7, 'g', file, 'v.mp4');
        expect(post.mock.calls[0]?.[2]).toEqual({ timeout: 68_000 });
        expect(uploadTimeoutMs(128 * 1024 * 1024)).toBeGreaterThan(17 * 60_000); // the largest video at 1 Mbit/s
    });

    it('createCategory is created under „Ausgeblendet": the library is looked after in the designer', async () => {
        const post = vi.spyOn(churchtoolsClient, 'post').mockResolvedValue({ id: 7, name: 'Infoscreen' });
        await createCategory();
        expect(post.mock.calls[0]?.[1]).toMatchObject({ name: 'Infoscreen', inMenu: false, fileAccessWithoutPermission: false });
    });

    it('moves between „Kategorien" and „Ausgeblendet" with the whole category, as PUT wants it', async () => {
        const put = vi.spyOn(churchtoolsClient, 'put').mockResolvedValue({ id: 1, name: 'Infoscreen', inMenu: false });
        await setCategoryInMenu({ id: 1, name: 'Infoscreen', sortKey: 99, campusId: null, inMenu: true, fileAccessWithoutPermission: false }, false);
        expect(put).toHaveBeenCalledWith('/wiki/categories/1', {
            name: 'Infoscreen',
            sortKey: 99,
            campusId: null,
            inMenu: false,
            fileAccessWithoutPermission: false,
        });
    });

    it('wikiRestoreLogLine names „Kategorien" only once the area actually moved back there', () => {
        expect(wikiRestoreLogLine('Infoscreen', 'shown')).toBe(
            'Wiki-Bereich „Infoscreen" bleibt erhalten und steht im Wiki wieder unter „Kategorien" – dort lassen sich die Bilder sichern.',
        );
    });

    it('wikiRestoreLogLine skips „Kategorien" when the area already stood there', () => {
        expect(wikiRestoreLogLine('Infoscreen', 'already-shown')).toBe(
            'Wiki-Bereich „Infoscreen" bleibt erhalten – dort lassen sich die Bilder sichern.',
        );
    });

    it('wikiRestoreLogLine reports a failed toggle without failing the removal itself', () => {
        expect(wikiRestoreLogLine('Infoscreen', { error: 'Netzwerkfehler' })).toBe(
            'Wiki-Bereich konnte nicht wieder eingeblendet werden: Netzwerkfehler – im Wiki unter „Ausgeblendet" zu finden.',
        );
    });
});
