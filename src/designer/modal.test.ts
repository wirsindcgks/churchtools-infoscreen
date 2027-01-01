import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, nextTick, ref } from 'vue';
import { vModal } from './modal';

const press = (key: string, shiftKey = false): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
};
const focused = () => (document.activeElement as HTMLElement).id;

const outer = ref(false);
const inner = ref(false);
const Page = defineComponent({
    directives: { modal: vModal },
    setup: () => ({ outer, inner, closeOuter: () => (outer.value = false) }),
    template: `
        <button id="opener">Öffnen</button>
        <div v-if="outer" id="outer" v-modal="closeOuter">
            <button id="first">a</button>
            <input id="copy" type="radio" name="mode"><input id="linked" type="radio" name="mode" checked>
            <button id="off" disabled>b</button>
        </div>
        <div v-if="inner" id="inner" v-modal><button id="answer">c</button></div>`,
});

let page: VueWrapper;
async function show(): Promise<void> {
    page = mount(Page, { attachTo: document.body });
    document.getElementById('opener')!.focus();
    outer.value = true;
    await nextTick();
    await nextTick();
}
afterEach(() => {
    outer.value = false;
    inner.value = false;
    page.unmount();
});

describe('v-modal (Plan.md 161)', () => {
    it('takes the focus, keeps Tab inside and gives the focus back', async () => {
        await show();
        expect(focused()).toBe('outer');
        press('Tab');
        expect(focused()).toBe('first');
        press('Tab', true);
        // The chosen radio button is the last stop: the browser would leave from there.
        expect(focused()).toBe('linked');
        press('Tab');
        expect(focused()).toBe('first');
        press('Escape');
        await nextTick();
        expect(document.getElementById('outer')).toBeNull();
        expect(focused()).toBe('opener');
    });

    it('closes the topmost window only, and not one that needs an answer', async () => {
        await show();
        inner.value = true;
        await nextTick();
        await nextTick();
        press('Escape');
        await nextTick();
        expect(document.getElementById('inner')).not.toBeNull();
        expect(document.getElementById('outer')).not.toBeNull();
        press('Tab');
        press('Tab');
        expect(focused()).toBe('answer');
        inner.value = false;
        await nextTick();
        expect(focused()).toBe('outer');
    });

    it('lets no key reach the page behind, and every key once it is closed', async () => {
        const behind = vi.fn();
        window.addEventListener('keydown', behind);
        await show();
        document.getElementById('opener')!.focus();
        press('Delete');
        expect(behind).not.toHaveBeenCalled();
        outer.value = false;
        await nextTick();
        press('Delete');
        expect(behind).toHaveBeenCalledOnce();
        window.removeEventListener('keydown', behind);
    });
});
