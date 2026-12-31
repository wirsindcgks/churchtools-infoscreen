import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { MediaInUseError, MediaLibrary, type MediaItem } from '../media/library';
import { answerQuestion, pendingQuestion } from './useConfirm';
import { useMediaLibrary } from './useMediaLibrary';

vi.mock('../store/backend', () => ({ getRepository: () => Promise.resolve({ repository: {} }) }));
vi.mock('../media/wiki', async (original) => ({ ...(await original<object>()), ensureOverviewPage: () => Promise.resolve() }));

const item = { fileId: 5, mediaId: 'm1', name: 'bild.png', kind: 'image', uses: [] } as unknown as MediaItem;
const inUse = new MediaInUseError([{ playlist: { id: 'p', name: 'Foyer' }, slide: { id: 's', name: 'Willkommen' }, screens: [] }]);

async function openLibrary(): Promise<ReturnType<typeof useMediaLibrary>> {
    let library!: ReturnType<typeof useMediaLibrary>;
    mount(defineComponent({ setup: () => ((library = useMediaLibrary(() => ({ slug: 'main', name: 'Main' }))), () => null) }));
    await flushPromises();
    return library;
}

describe('useMediaLibrary, deleting one file (Plan.md 157)', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(MediaLibrary.prototype, 'categoryId').mockResolvedValue(7);
        vi.spyOn(MediaLibrary.prototype, 'list').mockResolvedValue([item]);
    });

    it('names the file and the reason when deleting fails', async () => {
        vi.spyOn(MediaLibrary.prototype, 'remove').mockRejectedValue(new Error('abgelehnt'));
        const library = await openLibrary();
        vi.mocked(MediaLibrary.prototype.list).mockResolvedValue([]); // the file went, its entry did not
        const done = library.remove(item);
        answerQuestion(true);
        await done;
        expect(library.items.value).toEqual([]);
        expect(library.problem.value).toBe('Nicht gelöscht: „bild.png": abgelehnt.');
    });

    it('does so after the second question too, for a file a slide still shows', async () => {
        const remove = vi.spyOn(MediaLibrary.prototype, 'remove').mockRejectedValueOnce(inUse).mockRejectedValueOnce(new Error('abgelehnt'));
        const library = await openLibrary();
        const done = library.remove(item);
        answerQuestion(true);
        await flushPromises();
        expect(pendingQuestion.value?.message).toContain('Foyer › Willkommen');
        answerQuestion(true);
        await done;
        expect(remove).toHaveBeenLastCalledWith(item, true);
        expect(library.problem.value).toBe('Nicht gelöscht: „bild.png": abgelehnt.');
    });

    it('gives the reason in plain words, not the English of the client', async () => {
        const refused = Object.assign(new Error('Request failed with status code 500'), { isAxiosError: true, response: { status: 500 } });
        vi.spyOn(MediaLibrary.prototype, 'remove').mockRejectedValue(refused);
        const library = await openLibrary();
        const done = library.remove(item);
        answerQuestion(true);
        await done;
        expect(library.problem.value).toBe(
            'Nicht gelöscht: „bild.png": In ChurchTools ist ein Fehler aufgetreten (500). Versuche es später noch einmal.',
        );
    });

    it('names a picture the browser cannot open when uploading', async () => {
        vi.stubGlobal('createImageBitmap', () => Promise.reject(new DOMException('The source image could not be decoded.')));
        const library = await openLibrary();
        await library.upload([new File(['x'], 'kaputt.png', { type: 'image/png' })]);
        vi.unstubAllGlobals();
        expect(library.problem.value).toBe('Hochladen fehlgeschlagen: „kaputt.png" lässt sich nicht öffnen. Vielleicht ist die Datei beschädigt.');
    });
});
