import { computed, ref } from 'vue';
import { serviceChoices, type ServiceInfo } from '../../appointments/services';
import { fetchServiceGroups, fetchServices } from '../../ct/api';
import { useConfirm } from '../../designer/useConfirm';
import { t } from '../../i18n/designer';
import { sameIds, sortedIds } from './lists';
import type { SettingsForm } from './setup-context';
import type { SetupCore } from './useSetupCore';

/** The services an administrator may allow (Plan.md 58). */
export function useServicesForm(core: SetupCore) {
    const { data, persistSettings } = core;
    const { confirm } = useConfirm();

    /** Null until loaded or where they cannot be. */
    const serviceList = ref<ServiceInfo[] | null>(null);
    const servicesFailed = ref(false);
    /** As stored; `draftServices` is the choice on the page until „Speichern". */
    const allowedServices = ref<number[]>([]);
    const draftServices = ref<number[]>([]);
    let servicesRequested = false;
    /** Most services the settings hold – the schema's limit. */
    const ALLOWED_SERVICES_MAX = 50;

    async function loadServices(): Promise<void> {
        if (servicesRequested || !data.repository) return;
        servicesRequested = true;
        try {
            // Its own reads, so a failure elsewhere on the page (the wiki, say) does not stop it; unreadable settings must not save over them.
            const [list, serviceGroups, settings] = await Promise.all([fetchServices(), fetchServiceGroups(), data.repository.loadSettings()]);
            allowedServices.value = settings?.allowedServiceIds ?? [];
            draftServices.value = [...allowedServices.value];
            serviceList.value = serviceChoices(list, serviceGroups);
        } catch {
            servicesFailed.value = true;
        }
    }

    /** Releasing asks first: names go public (Plan.md 58). Saved with „Speichern", like every choice here. */
    async function toggleAllowedService(id: number, on: boolean, box: HTMLInputElement): Promise<void> {
        if (!serviceList.value) return;
        if (on) {
            const name = serviceList.value.find((s) => s.id === id)?.name ?? t.setup.services.fallbackName(id);
            if (!(await confirm({ message: t.setup.services.confirm(name), confirmLabel: t.setup.services.release }))) {
                box.checked = false;
                return;
            }
        }
        draftServices.value = on ? [...draftServices.value, id] : draftServices.value.filter((a) => a !== id);
    }

    const dirty = computed(() => !!serviceList.value && !sameIds(draftServices.value, allowedServices.value));
    function discard(): void {
        draftServices.value = [...allowedServices.value];
    }
    async function save(): Promise<void> {
        if (!serviceList.value) return;
        const next = sortedIds(draftServices.value, new Set(serviceList.value.map((s) => s.id)));
        await persistSettings({ allowedServiceIds: next });
        allowedServices.value = next;
        draftServices.value = [...next];
    }

    return {
        dirty,
        discard,
        save,
        serviceList,
        servicesFailed,
        allowedServices,
        draftServices,
        ALLOWED_SERVICES_MAX,
        loadServices,
        toggleAllowedService,
    } satisfies SettingsForm & Record<string, unknown>;
}
