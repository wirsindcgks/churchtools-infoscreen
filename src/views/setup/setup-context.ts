import { inject, type ComputedRef, type InjectionKey } from 'vue';
import type { useAssistant } from './useAssistant';
import type { useCalendarsForm } from './useCalendarsForm';
import type { useGroupsForm } from './useGroupsForm';
import type { useMusiciansForm } from './useMusiciansForm';
import type { usePeopleForm } from './usePeopleForm';
import type { useRoomsForm } from './useRoomsForm';
import type { useServicesForm } from './useServicesForm';
import type { SetupChecks } from './useSetupChecks';
import type { SetupCore } from './useSetupCore';
import type { useTvAddress } from './useTvAddress';

export type Side = 'designer' | 'device';
export type SetupPage = 'overview' | 'groups' | 'tv' | 'wiki' | 'services' | 'rooms' | 'calendars' | 'people' | 'musicians';
/** The pages with a choice: they save with „Speichern" in the head. */
export type FormPage = 'groups' | 'services' | 'rooms' | 'calendars' | 'people' | 'musicians';

export interface SettingsForm {
    dirty: ComputedRef<boolean>;
    /** Brings back what is stored. */
    discard(): void;
    save(): Promise<void>;
}

/** What `SetupView` makes once and hands to its pages. */
export interface SetupContext {
    core: SetupCore;
    checks: SetupChecks;
    actions: ReturnType<typeof useAssistant>;
    forms: {
        groups: ReturnType<typeof useGroupsForm>;
        services: ReturnType<typeof useServicesForm>;
        rooms: ReturnType<typeof useRoomsForm>;
        calendars: ReturnType<typeof useCalendarsForm>;
        people: ReturnType<typeof usePeopleForm>;
        musicians: ReturnType<typeof useMusiciansForm>;
    };
    tv: ReturnType<typeof useTvAddress>;
}

export const SETUP_KEY: InjectionKey<SetupContext> = Symbol('setup');

export function useSetup(): SetupContext {
    const context = inject(SETUP_KEY);
    if (!context) throw new Error('The settings pages belong into SetupView.');
    return context;
}
