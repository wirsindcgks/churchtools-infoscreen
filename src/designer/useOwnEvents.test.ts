import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';
import { fetchEventList } from '../ct/api';
import type { HeartbeatDoc } from '../model/heartbeat';
import { useOwnEvents } from './useOwnEvents';

vi.mock('../ct/api', () => ({ fetchEventList: vi.fn() }));

const beats = (events: number) =>
    new Map<string, HeartbeatDoc>([['foyer', { kind: 'heartbeat', screen: 'foyer', at: '', version: '', playlistId: null, clockConfirmed: true, agenda: { calendars: [{ id: 2, events }] } }]]);

describe('useOwnEvents (Plan.md 156)', () => {
    beforeEach(() => void vi.mocked(fetchEventList).mockReset());

    it('asks only while a screen sees no events, again after ten minutes, and counts per calendar', async () => {
        vi.mocked(fetchEventList).mockResolvedValue([
            { calendar: { domainIdentifier: '2', title: 'Gottesdienste' } },
            { calendar: { domainIdentifier: '2', title: 'Gottesdienste' } },
            { calendar: { domainIdentifier: '3', title: 'Jugend' }, isCanceled: true },
        ]);
        const heartbeats = ref<Map<string, HeartbeatDoc> | null>(beats(4));
        const now = ref(new Date('2026-12-30T10:00:00Z'));
        const scope = effectScope();
        const own = scope.run(() => useOwnEvents(heartbeats, now, () => 'Europe/Berlin'))!;
        await flushPromises();
        expect(fetchEventList).not.toHaveBeenCalled();
        heartbeats.value = beats(0);
        await flushPromises();
        expect([...own.value!]).toEqual([[2, { count: 2, name: 'Gottesdienste' }]]);
        heartbeats.value = beats(0);
        await flushPromises();
        expect(fetchEventList).toHaveBeenCalledTimes(1);
        now.value = new Date('2026-12-30T10:10:00Z');
        await flushPromises();
        expect(fetchEventList).toHaveBeenCalledTimes(2);
        scope.stop();
    });

    it('knows nothing when the events cannot be read', async () => {
        vi.mocked(fetchEventList).mockRejectedValue(new Error('403'));
        const scope = effectScope();
        const own = scope.run(() => useOwnEvents(ref(beats(0)), ref(new Date()), () => 'Europe/Berlin'))!;
        await flushPromises();
        expect(own.value).toBeNull();
        scope.stop();
    });
});
