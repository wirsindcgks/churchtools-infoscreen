import { computed, ref } from 'vue';
import { fetchResourceMasterdata } from '../../ct/api';
import { roomsOf } from '../../rooms/normalize';
import { sameIds, sortedIds } from './lists';
import type { SettingsForm } from './setup-context';
import type { SetupChecks } from './useSetupChecks';
import type { SetupCore } from './useSetupCore';

/** Which resource types count as rooms (Plan.md 86). */
export function useRoomsForm(core: SetupCore, { check }: Pick<SetupChecks, 'check'>) {
    const { data, masterdata, resourceTypes, chosenRoomTypes, roomTypeIds, computePlan, persistSettings } = core;

    /** The choice on the page until „Speichern"; it starts as what counts now. */
    const draftRoomTypes = ref<number[]>([]);
    const roomTypesFailed = ref(false);
    /** The choice is read: until then the overview shows no mark. */
    const roomTypesKnown = ref(false);
    let roomTypesRequested = false;

    /** Its own reads, like the services: a failure elsewhere on the page (the wiki, say) stops neither the choice nor its mark. */
    async function loadRoomTypes(): Promise<void> {
        if (roomTypesRequested || !data.repository) return;
        roomTypesRequested = true;
        try {
            const [resources, settings] = await Promise.all([fetchResourceMasterdata(), data.repository.loadSettings()]);
            masterdata.value = resources;
            chosenRoomTypes.value = settings?.roomTypeIds;
            draftRoomTypes.value = [...roomTypeIds.value];
            roomTypesKnown.value = true;
        } catch {
            roomTypesFailed.value = true;
        }
    }

    function toggleRoomType(id: number, on: boolean): void {
        draftRoomTypes.value = on ? [...draftRoomTypes.value, id] : draftRoomTypes.value.filter((a) => a !== id);
    }

    const dirty = computed(() => !!masterdata.value && !sameIds(draftRoomTypes.value, roomTypeIds.value));
    function discard(): void {
        draftRoomTypes.value = [...roomTypeIds.value];
    }
    async function save(): Promise<void> {
        if (!masterdata.value || !resourceTypes.value) return;
        const next = sortedIds(draftRoomTypes.value, new Set(resourceTypes.value.map((type) => type.id)));
        await persistSettings({ roomTypeIds: next });
        chosenRoomTypes.value = next;
        draftRoomTypes.value = [...next];
        // Other rooms need other rights: plan and check anew.
        data.rooms = roomsOf(masterdata.value, next);
        computePlan();
        void Promise.all([check('designer'), check('device')]);
    }

    return { dirty, discard, save, draftRoomTypes, roomTypesFailed, roomTypesKnown, loadRoomTypes, toggleRoomType } satisfies SettingsForm & Record<string, unknown>;
}
