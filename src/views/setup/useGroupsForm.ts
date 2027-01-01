import { computed } from 'vue';
import { t } from '../../i18n/designer';
import type { SettingsForm, Side } from './setup-context';
import type { SetupChecks } from './useSetupChecks';
import type { SetupCore } from './useSetupCore';

/** The choice of the two groups on the page „Gruppen und Rechte". */
export function useGroupsForm(core: SetupCore, { check }: Pick<SetupChecks, 'check'>) {
    const { groups, selected, savedGroups, persistSettings } = core;

    const dirty = computed(() => selected.designer !== savedGroups.designer || selected.device !== savedGroups.device);
    function discard(): void {
        const changed = (['designer', 'device'] as const).filter((side) => selected[side] !== savedGroups[side]);
        Object.assign(selected, savedGroups);
        for (const side of changed) void check(side);
    }
    const save = (): Promise<void> => persistSettings();

    /** „keine" stays a choice of its own: a group can be let go again. */
    const groupOptions = computed(() => [{ value: '', label: t.setup.groups.noneChosen }, ...groups.value.map((g) => ({ value: g.id, label: g.name }))]);

    function choose(side: Side, value: string): void {
        selected[side] = value ? Number(value) : null;
        void check(side);
    }

    return { dirty, discard, save, groupOptions, choose } satisfies SettingsForm & Record<string, unknown>;
}
