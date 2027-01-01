import { computed, ref } from 'vue';
import type { Calendar } from '../../ct/api';
import type { SettingsDoc } from '../../model/schema';
import { sameIds, sortedIds } from './lists';
import type { SettingsForm } from './setup-context';
import type { SetupChecks } from './useSetupChecks';
import type { SetupCore } from './useSetupCore';

/**
 * The non-public calendars an administrator may release for screens (Plan.md 85 b): the ones the administrator sees and the public
 * user does not.
 */
export function useCalendarsForm(core: SetupCore, { check }: Pick<SetupChecks, 'check'>) {
    const { releasedCalendars, computePlan, persistSettings } = core;

    /** Null until loaded. */
    const internalCalendars = ref<Calendar[] | null>(null);
    /** The choice on the page until „Speichern". */
    const draftCalendars = ref<number[]>([]);
    /** Most calendars the settings hold – the schema's limit. */
    const RELEASED_CALENDARS_MAX = 50;

    /** Takes over what was read on arrival. */
    function read(calendarList: Calendar[], publicCalendarIds: number[], settings: SettingsDoc | null): void {
        const publicIds = new Set(publicCalendarIds);
        internalCalendars.value = calendarList.filter((c) => !publicIds.has(c.id));
        releasedCalendars.value = sortedIds(settings?.screenCalendarIds ?? [], new Set(internalCalendars.value.map((c) => c.id)));
        draftCalendars.value = [...releasedCalendars.value];
    }

    function toggleReleasedCalendar(id: number, on: boolean): void {
        draftCalendars.value = on ? [...draftCalendars.value, id] : draftCalendars.value.filter((a) => a !== id);
    }

    const dirty = computed(() => !!internalCalendars.value && !sameIds(draftCalendars.value, releasedCalendars.value));
    function discard(): void {
        draftCalendars.value = [...releasedCalendars.value];
    }
    async function save(): Promise<void> {
        if (!internalCalendars.value) return;
        // A calendar that is gone or has become public leaves the release without a word.
        const next = sortedIds(draftCalendars.value, new Set(internalCalendars.value.map((c) => c.id)));
        await persistSettings({ screenCalendarIds: next });
        releasedCalendars.value = next;
        draftCalendars.value = [...next];
        // Other calendars need other rights: plan and check anew.
        computePlan();
        void Promise.all([check('designer'), check('device')]);
    }

    return { dirty, discard, save, read, internalCalendars, draftCalendars, RELEASED_CALENDARS_MAX, toggleReleasedCalendar } satisfies SettingsForm & Record<string, unknown>;
}
