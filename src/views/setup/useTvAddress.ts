import { reactive, ref } from 'vue';
import { currentPerson, displayName, instanceBaseUrl } from '../../ct/client';
import { failureReason } from '../../designer/failure-reason';
import { playerUrl } from '../../designer/player-url';
import type { ScreenDoc } from '../../model/schema';
import { withDeviceLogin } from '../../player/device-login';
import { createDeviceLogin } from '../../setup/device-token';
import type { SetupCore } from './useSetupCore';

/**
 * Addresses for the TVs, way B (Plan.md, D; G9, G32): the device account's
 * token goes into the address, so the TV signs itself in on every load.
 * Password and token are kept nowhere – not in the settings, which designers
 * can read; the address exists only on this page and in the kiosk browser.
 */
export function useTvAddress(core: SetupCore) {
    const { data, screens } = core;

    /**
     * The settings of a screen from here too (Plan.md 132 C, #407): the screen chosen for the address opens the dialog of its card on
     * the start page. Both ways are the administrators' alone; the name of the one saving comes with the first opening.
     */
    const configuringScreen = ref<ScreenDoc | null>(null);
    const settingsAuthor = ref<string | null>(null);
    async function openScreenSettings(): Promise<void> {
        const screen = screens.value.find((sc) => sc.slug === device.slug);
        if (!screen) return;
        if (settingsAuthor.value === null) settingsAuthor.value = await currentPerson().then(displayName, () => '');
        configuringScreen.value = screen;
    }
    async function screenSettingsSaved(): Promise<void> {
        configuringScreen.value = null;
        if (data.repository) screens.value = await data.repository.listScreens();
    }
    const device = reactive({
        slug: '',
        username: '',
        password: '',
        busy: false,
        error: null as string | null,
        url: null as string | null,
        personId: null as number | null,
        copied: false,
    });

    async function createTvAddress(): Promise<void> {
        if (!device.slug || !device.username.trim() || !device.password) return;
        Object.assign(device, { busy: true, error: null, url: null, personId: null, copied: false });
        try {
            const login = await createDeviceLogin(instanceBaseUrl(), device.username, device.password);
            device.url = withDeviceLogin(playerUrl(device.slug), login);
            device.personId = login.personId;
        } catch (e) {
            device.error = failureReason(e);
        } finally {
            device.password = '';
            device.busy = false;
        }
    }

    async function copyTvAddress(): Promise<void> {
        if (!device.url) return;
        try {
            await navigator.clipboard.writeText(device.url);
            device.copied = true;
        } catch {
            // Without clipboard access the address stays visible for copying by hand.
        }
    }

    return { configuringScreen, settingsAuthor, openScreenSettings, screenSettingsSaved, device, createTvAddress, copyTvAddress };
}
