/**
 * What every modal window owes the keyboard (Plan.md 161 E): `v-modal="close"` on the element with `aria-modal="true"`. Tab stays in the
 * window, Escape closes the topmost one only, the focus starts inside and returns to where it was. No key reaches the page behind – the
 * editor listens on `window`, and its Delete would take the block behind the dialog. Without a function (`v-modal`) Escape does nothing:
 * for a question that needs an answer. `ConfirmDialog` lies above all of them and keeps its own keys.
 */
import { nextTick, type Directive } from 'vue';

interface Modal {
    el: HTMLElement;
    close: (() => void) | undefined;
    before: HTMLElement | null;
}

const open: Modal[] = [];
const openers = new WeakMap<HTMLElement, HTMLElement | null>();

/** What has the focus now and keeps existing: an entry of a menu is gone once it is chosen, the button that opened the menu is not. */
function opener(): HTMLElement | null {
    const at = document.activeElement;
    if (!(at instanceof HTMLElement) || at === document.body) return null;
    return at.closest('[role="menu"]')?.parentElement?.querySelector<HTMLElement>('[aria-haspopup="menu"]') ?? at;
}

const FOCUSABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, video[controls], [contenteditable="true"], [tabindex]';

/** Where Tab stops: a group of radio buttons is one stop, at the chosen one. */
function stops(el: HTMLElement): HTMLElement[] {
    const all = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (f) => f.tabIndex >= 0 && !f.matches(':disabled') && !f.closest('[inert]') && (f.checkVisibility?.({ visibilityProperty: true }) ?? true),
    );
    const radios = all.filter((f): f is HTMLInputElement => f instanceof HTMLInputElement && f.type === 'radio' && !!f.name);
    return all.filter((f) => !radios.includes(f as HTMLInputElement) || (f as HTMLInputElement).checked || !radios.some((r) => r.checked && r.name === (f as HTMLInputElement).name));
}

function onKey(event: KeyboardEvent): void {
    const top = open.at(-1);
    if (!top) return;
    event.stopPropagation();
    if (event.key === 'Escape') {
        if (!event.defaultPrevented) top.close?.();
    } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault(); // the editor does not see it, and the browser would offer to save the page
    } else if (event.key === 'Tab') {
        const list = stops(top.el);
        const at = document.activeElement;
        const edge = event.shiftKey ? list[0] : list.at(-1);
        if (list.length && top.el.contains(at) && at !== top.el && at !== edge) return;
        // From the window itself Tab goes on to its first stop, as the browser does; only backwards it would leave.
        event.preventDefault();
        (event.shiftKey ? list.at(-1) : list[0])?.focus();
    }
}

export const vModal: Directive<HTMLElement, (() => void) | undefined> = {
    // Before any part of the window takes the focus.
    beforeMount(el) {
        openers.set(el, opener());
    },
    mounted(el, { value }) {
        if (!open.length) document.addEventListener('keydown', onKey);
        open.push({ el, close: value, before: openers.get(el) ?? null });
        if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
        el.style.outline = 'none';
        // Where nothing in the window asks for the focus, the window takes it: the reader says its title, and no keyboard jumps up.
        void nextTick(() => {
            if (open.at(-1)?.el === el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
        });
    },
    updated(el, { value }) {
        const modal = open.find((m) => m.el === el);
        if (modal) modal.close = value;
    },
    unmounted(el) {
        const at = open.findIndex((m) => m.el === el);
        if (at < 0) return;
        const [modal] = open.splice(at, 1);
        if (!open.length) document.removeEventListener('keydown', onKey);
        // Somebody else may have the focus already: a window that opened as this one closed.
        const now = document.activeElement;
        if ((!now || now === document.body) && modal!.before?.isConnected) modal!.before.focus({ preventScroll: true });
    },
};
