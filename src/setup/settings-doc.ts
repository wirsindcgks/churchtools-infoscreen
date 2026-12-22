/**
 * What `saveSettings` is given: the settings as stored, with only the fields of one change replaced.
 * The settings document has several writers (the assistant's groups, the services an administrator
 * allows); none of them may lose what the others keep in it.
 */
import { SCHEMA_VERSION, type SettingsDoc } from '../model/schema';

export type SettingsFields = Omit<SettingsDoc, 'id' | 'kind'>;

/** The released rehearsal screens that still exist (Plan.md 125 A): the one reading of the release for the page, the plan and the check of rights. */
export function releasedRehearsalScreens(settings: Pick<SettingsDoc, 'rehearsalScreenIds'> | null | undefined, screens: readonly { id: string }[]): string[] {
    return (settings?.rehearsalScreenIds ?? []).filter((id) => screens.some((s) => s.id === id));
}

/** The released click screens that still exist (Plan.md 124 B): the one reading of the release for the page, the plan and the check of rights. */
export function releasedClickScreens(settings: Pick<SettingsDoc, 'clickScreenIds'> | null | undefined, screens: readonly { id: string }[]): string[] {
    return (settings?.clickScreenIds ?? []).filter((id) => screens.some((s) => s.id === id));
}

/** `current` is the stored document (null before the first save); a key in `changes` – even `undefined` – replaces it. */
export function settingsToSave(current: SettingsDoc | null, changes: Partial<SettingsFields>): SettingsFields {
    const kept: Partial<SettingsDoc> = { ...current };
    delete kept.id;
    delete kept.kind;
    return { ...kept, schema: { ...SCHEMA_VERSION }, ...changes };
}

/**
 * What a page really changed since it read the settings: only fields that differ between `before` and `now`. A page that stood
 * open while another one saved must not put back what it once read. Of the created groups the additions and removals count –
 * the other page may have made one too, and a group missing there could never be removed by the assistant again.
 */
export function changedFields(before: Partial<SettingsFields>, now: Partial<SettingsFields>, current: SettingsDoc | null): Partial<SettingsFields> {
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const changes = Object.fromEntries(
        (Object.keys(now) as (keyof SettingsFields)[]).filter((key) => !same(before[key], now[key])).map((key) => [key, now[key]]),
    ) as Partial<SettingsFields>;
    if ('createdGroupIds' in changes) {
        const removed = (before.createdGroupIds ?? []).filter((id) => !now.createdGroupIds?.includes(id));
        const ids = [...new Set([...(current?.createdGroupIds ?? []), ...(now.createdGroupIds ?? [])])].filter((id) => !removed.includes(id));
        changes.createdGroupIds = ids.length ? ids : undefined;
    }
    return changes;
}
