import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ShortcutsDialog from './ShortcutsDialog.vue';

describe('ShortcutsDialog (Plan.md 79, B3)', () => {
    it('shows Strg on a keyboard that is no Mac', () => {
        const text = mount(ShortcutsDialog, { props: { mac: false } }).text();
        expect(text).toContain('Strg+S');
        expect(text).toContain('Strg+Umschalt+Z');
        expect(text).not.toContain('⌘');
    });

    it('names what the keys and the mouse do', () => {
        const text = mount(ShortcutsDialog, { props: { mac: false } }).text();
        const actions = [
            'Entwurf sofort sichern', 'Rückgängig', 'Wiederholen', 'Kopieren', 'Ausschneiden', 'Einfügen', 'Duplizieren', 'Löschen', 'Pfeiltasten', 'Auswahl aufheben',
            'frei platzieren', 'Abstände', 'Alle Bausteine wählen', 'Baustein zur Auswahl hinzufügen oder wegnehmen',
        ];
        for (const action of actions) expect(text).toContain(action);
    });

    it('shows ⌘ on a Mac', () => {
        const text = mount(ShortcutsDialog, { props: { mac: true } }).text();
        expect(text).toContain('⌘S');
        expect(text).not.toContain('Strg');
    });

    it('closes on "Schließen" and on Escape', async () => {
        const dialog = mount(ShortcutsDialog, { props: { mac: false } });
        await dialog.get('[data-testid="shortcuts-close"]').trigger('click');
        await dialog.get('[data-testid="shortcuts-dialog"]').trigger('keydown', { key: 'Escape' });
        expect(dialog.emitted('close')).toHaveLength(2);
    });
});
