import { describe, expect, it } from 'vitest';
import type { Appointment } from '../appointments/normalize';
import { zonedTimeToInstant } from '../appointments/zoned';
import { makePlaylist, makeScreen } from '../model/testing';
import type { AppointmentEndPoint, AppointmentPoint, ScheduleRule } from '../model/schema';
import {
    createAppointmentRule,
    createTimeRule,
    dayTimeline,
    PALETTE,
    pointLabel,
    playlistColors,
    ruleSummary,
    scheduleProblems,
    weekdaysLabel,
    weekTimeline,
    windowPatch,
} from './schedule-ops';

const TZ = 'Europe/Berlin';
// 2026-09-27 is a Sunday.
const SUNDAY = { year: 2026, month: 9, day: 27 };

function appointment(start: Date, end: Date, calendarId = 3): Appointment {
    return {
        key: 'a',
        baseId: 1,
        calendarId,
        calendarName: 'Gottesdienste',
        color: null,
        title: 'Gottesdienst',
        subtitle: '',
        start,
        end,
        allDay: false,
        startDate: '2026-09-27',
        endDate: '2026-09-27',
        startTime: null,
        endTime: null,
        multiDay: false,
        imageUrl: null,
        location: null,
        description: '',
        tagIds: [],
    };
}

describe('scheduleProblems', () => {
    const playlists = [makePlaylist({ id: 'standard' }), makePlaylist({ id: 'gd', name: 'Gottesdienst' })];

    it('accepts a sound schedule', () => {
        const screen = makeScreen({ defaultPlaylistId: 'standard', schedule: [createTimeRule('gd')] });
        expect(scheduleProblems(screen, playlists)).toEqual([]);
    });

    it('takes a rule beyond midnight, until midnight and over the whole day (schema 1.73)', () => {
        const rule = (from: string, to: string) => ({ ...createTimeRule('gd'), from, to }) as ScheduleRule;
        const screen = makeScreen({ defaultPlaylistId: 'standard', schedule: [rule('22:00', '02:00'), rule('18:00', '00:00'), rule('00:00', '00:00')] });
        expect(scheduleProblems(screen, playlists)).toEqual([]);
        expect(screen.schedule.map((r) => ruleSummary(r, String))).toEqual(['So 22:00–02:00 (Folgetag)', 'So 18:00–00:00', 'So 00:00–00:00']);
    });

    it('names each rule that could never switch', () => {
        const screen = makeScreen({
            defaultPlaylistId: 'standard',
            schedule: [
                { kind: 'time', playlistId: 'gd', weekdays: [], from: '09:00', to: '12:00' },
                { kind: 'time', playlistId: 'gd', weekdays: [7], from: '22:00', to: '22:00' },
                { kind: 'appointment', playlistId: 'weg', calendarIds: [], minutesBefore: 0, minutesAfter: 0 },
            ],
        });
        const problems = scheduleProblems(screen, playlists);
        expect(problems).toEqual([
            'Regel 1: mindestens einen Wochentag wählen.',
            'Regel 2: „von" und „bis" sind gleich – die Regel würde nie laufen.',
            'Regel 3: Die Präsentation gibt es nicht mehr.',
            'Regel 3: mindestens einen Kalender wählen.',
        ]);
    });
});

describe('scheduleProblems and formats (schema 1.4)', () => {
    it('refuses a playlist designed for another format than the screen', () => {
        const playlists = [
            makePlaylist({ id: 'quer', stage: { width: 1920, height: 1080 } }),
            makePlaylist({ id: 'hoch', stage: { width: 1080, height: 1920 } }),
        ];
        const screen = makeScreen({ defaultPlaylistId: 'hoch', schedule: [createTimeRule('hoch')] });
        expect(scheduleProblems(screen, playlists)).toEqual([
            'Die Standard-Präsentation hat ein anderes Format als der Bildschirm.',
            'Regel 1: Die Präsentation hat ein anderes Format als der Bildschirm.',
        ]);
        expect(scheduleProblems({ ...screen, defaultPlaylistId: 'quer', schedule: [] }, playlists)).toEqual([]);
    });
});

describe('dayTimeline', () => {
    it('shows a time rule as its own stretch of the day', () => {
        const screen = makeScreen({ defaultPlaylistId: 'standard', schedule: [createTimeRule('gd')] });
        expect(dayTimeline(screen, SUNDAY, TZ, [])).toEqual([
            { start: 0, end: 540, playlistId: 'standard', ruleIndex: -1 },
            { start: 540, end: 720, playlistId: 'gd', ruleIndex: 0 },
            { start: 720, end: 1440, playlistId: 'standard', ruleIndex: -1 },
        ]);
        expect(dayTimeline(screen, { ...SUNDAY, day: 28 }, TZ, [])).toHaveLength(1); // Monday
    });

    it('lets the upper rule win and follows the appointment it is bound to', () => {
        const service = appointment(
            zonedTimeToInstant({ ...SUNDAY, hour: 10 }, TZ),
            zonedTimeToInstant({ ...SUNDAY, hour: 11, minute: 30 }, TZ),
        );
        const screen = makeScreen({
            defaultPlaylistId: 'standard',
            schedule: [
                { kind: 'appointment', playlistId: 'gd', calendarIds: [3], minutesBefore: 30, minutesAfter: 30 },
                { kind: 'time', playlistId: 'abend', weekdays: [7], from: '11:00', to: '20:00' },
            ],
        });
        expect(dayTimeline(screen, SUNDAY, TZ, [service])).toEqual([
            { start: 0, end: 570, playlistId: 'standard', ruleIndex: -1 },
            { start: 570, end: 720, playlistId: 'gd', ruleIndex: 0 },
            { start: 720, end: 1200, playlistId: 'abend', ruleIndex: 1 },
            { start: 1200, end: 1440, playlistId: 'standard', ruleIndex: -1 },
        ]);
    });
});

describe('weekTimeline', () => {
    it('starts with the given day and counts weekdays on', () => {
        const screen = makeScreen({ defaultPlaylistId: 'standard', schedule: [] });
        const week = weekTimeline(screen, SUNDAY, 7, TZ, []);
        expect(week).toHaveLength(7);
        expect(week[0]!.date).toEqual(SUNDAY);
        expect(week.map((d) => d.weekday)).toEqual([7, 1, 2, 3, 4, 5, 6]);
        expect(week[6]!.date).toEqual({ year: 2026, month: 10, day: 3 }); // across the month end
    });

    it('shows a rule for Sundays on the Sunday only', () => {
        const screen = makeScreen({ defaultPlaylistId: 'standard', schedule: [createTimeRule('gd')] });
        const week = weekTimeline(screen, { ...SUNDAY, day: 24 }, 7, TZ, []); // Thursday to Wednesday
        const withRule = week.filter((d) => d.segments.some((s) => s.ruleIndex === 0));
        expect(withRule.map((d) => d.weekday)).toEqual([7]);
    });

    it('shows a rule beyond midnight on both days, without a gap at midnight', () => {
        const rule = { ...createTimeRule('gd'), weekdays: [6], from: '22:00', to: '02:00' } as ScheduleRule;
        const week = weekTimeline(makeScreen({ defaultPlaylistId: 'standard', schedule: [rule] }), { ...SUNDAY, day: 26 }, 3, TZ, []);
        expect(week[0]!.segments.at(-1)).toEqual({ start: 1320, end: 1440, playlistId: 'gd', ruleIndex: 0 });
        expect(week[1]!.segments[0]).toEqual({ start: 0, end: 120, playlistId: 'gd', ruleIndex: 0 });
        expect(week[2]!.segments).toHaveLength(1);
    });

    it('shows an appointment rule on the day of the appointment only', () => {
        const service = appointment(
            zonedTimeToInstant({ ...SUNDAY, day: 29, hour: 10 }, TZ),
            zonedTimeToInstant({ ...SUNDAY, day: 29, hour: 11 }, TZ),
        );
        const screen = makeScreen({
            defaultPlaylistId: 'standard',
            schedule: [{ kind: 'appointment', playlistId: 'gd', calendarIds: [3], minutesBefore: 0, minutesAfter: 0 }],
        });
        const week = weekTimeline(screen, SUNDAY, 7, TZ, [service]);
        expect(week.map((d) => d.segments.some((s) => s.ruleIndex === 0))).toEqual([false, false, true, false, false, false, false]);
    });

    it('keeps seven whole days over the end of daylight saving time', () => {
        // 2026-10-25: the clocks go back in Europe/Berlin, the day has 25 hours.
        const screen = makeScreen({ defaultPlaylistId: 'standard', schedule: [createTimeRule('gd')] });
        const week = weekTimeline(screen, { year: 2026, month: 10, day: 22 }, 7, TZ, []);
        expect(week.map((d) => d.date.day)).toEqual([22, 23, 24, 25, 26, 27, 28]);
        for (const day of week) {
            expect(day.segments[0]!.start).toBe(0);
            expect(day.segments.at(-1)!.end).toBe(1440);
            for (let i = 1; i < day.segments.length; i++) expect(day.segments[i]!.start).toBe(day.segments[i - 1]!.end);
        }
        expect(week[3]!.weekday).toBe(7);
        expect(week[3]!.segments.map((s) => s.ruleIndex)).toEqual([-1, 0, -1]);
    });
});

describe('playlistColors', () => {
    it('colors the default first, then the rules in order, each playlist once', () => {
        const colors = playlistColors('standard', [{ playlistId: 'a' }, { playlistId: 'standard' }, { playlistId: 'b' }, { playlistId: 'a' }]);
        expect([...colors]).toEqual([
            ['standard', PALETTE[0]],
            ['a', PALETTE[1]],
            ['b', PALETTE[2]],
        ]);
    });

    it('wraps around the palette after eight', () => {
        const rules = Array.from({ length: 9 }, (_, i) => ({ playlistId: `p${i}` }));
        const colors = playlistColors('standard', rules);
        expect(colors.size).toBe(10);
        expect(colors.get('p6')).toBe(PALETTE[7]);
        expect(colors.get('p7')).toBe(PALETTE[0]);
    });

    it('leaves out playlists that do not exist, and their place', () => {
        const colors = playlistColors('gone', [{ playlistId: 'a' }], new Set(['a']));
        expect([...colors]).toEqual([['a', PALETTE[0]]]);
    });
});

describe('rules in words', () => {
    it('names runs of days the way people say them', () => {
        expect(weekdaysLabel([1, 2, 3, 4, 5])).toBe('Mo–Fr');
        expect(weekdaysLabel([6, 7])).toBe('Sa, So');
        expect(weekdaysLabel([1, 3, 4, 5, 7])).toBe('Mo, Mi–Fr, So');
        expect(weekdaysLabel([1, 2, 3, 4, 5, 6, 7])).toBe('täglich');
    });

    it('sums up a rule in one line', () => {
        const names = (id: number) => ({ 3: 'Gottesdienste', 4: 'Jugend' })[id] ?? `Kalender ${id}`;
        expect(ruleSummary(createTimeRule('gd'), names)).toBe('So 09:00–12:00');
        expect(
            ruleSummary({ kind: 'appointment', playlistId: 'gd', calendarIds: [3, 4], minutesBefore: 30, minutesAfter: 15 }, names),
        ).toBe('30 Min. vor Beginn bis 15 Min. nach Ende von Terminen in Gottesdienste, Jugend');
        const farewell = { ...createAppointmentRule('gd', [3]), ...windowPatch({ anchor: 'start', minutes: 75 }, { anchor: 'end', minutes: 0 }) };
        expect(ruleSummary(farewell, names)).toBe('75 Min. nach Beginn bis Ende von Terminen in Gottesdienste');
    });

    it('keeps the nearest old-style window for players older than 1.5', () => {
        expect(windowPatch({ anchor: 'start', minutes: -30 }, { anchor: 'start', minutes: 10 })).toMatchObject({
            minutesBefore: 30,
            minutesAfter: 0,
        });
        expect(windowPatch({ anchor: 'end', minutes: -5 }, { anchor: 'end', minutes: 20 })).toMatchObject({
            minutesBefore: 0,
            minutesAfter: 20,
        });
    });

    it('takes the buffer of "Ende des Ablaufs" as the old-style end, and names it', () => {
        expect(windowPatch({ anchor: 'start', minutes: -30 }, { anchor: 'agendaEnd', minutes: 30 })).toMatchObject({
            to: { anchor: 'agendaEnd', minutes: 30 },
            minutesBefore: 30,
            minutesAfter: 30,
        });
        expect(pointLabel({ anchor: 'agendaEnd', minutes: 30 })).toBe('Ende des Ablaufs (spätestens 30 Min. nach Ende)');
        expect(pointLabel({ anchor: 'agendaEnd', minutes: 0 })).toBe('Ende des Ablaufs (spätestens Ende)');
    });

    it('accepts "Ende des Ablaufs" after the beginning, refuses it before an end-relative one', () => {
        const playlists = [makePlaylist({ id: 'standard' }), makePlaylist({ id: 'gd' })];
        const rule = (from: AppointmentPoint, to: AppointmentEndPoint) => ({ ...createAppointmentRule('gd', [3]), ...windowPatch(from, to) });
        const screen = makeScreen({
            defaultPlaylistId: 'standard',
            schedule: [
                rule({ anchor: 'start', minutes: -30 }, { anchor: 'agendaEnd', minutes: 30 }),
                rule({ anchor: 'end', minutes: 5 }, { anchor: 'agendaEnd', minutes: 0 }),
            ],
        });
        expect(scheduleProblems(screen, playlists)).toEqual(['Regel 2: „bis" muss nach „von" liegen.']);
    });

    it('refuses a window that can never open', () => {
        const playlists = [makePlaylist({ id: 'standard' }), makePlaylist({ id: 'gd' })];
        const rule = (from: AppointmentPoint, to: AppointmentPoint) => ({ ...createAppointmentRule('gd', [3]), ...windowPatch(from, to) });
        const screen = makeScreen({
            defaultPlaylistId: 'standard',
            schedule: [
                rule({ anchor: 'start', minutes: 10 }, { anchor: 'start', minutes: -30 }),
                rule({ anchor: 'end', minutes: 0 }, { anchor: 'start', minutes: 30 }),
                rule({ anchor: 'start', minutes: 75 }, { anchor: 'end', minutes: 0 }),
            ],
        });
        expect(scheduleProblems(screen, playlists)).toEqual([
            'Regel 1: „bis" muss nach „von" liegen.',
            'Regel 2: „bis" muss nach „von" liegen.',
        ]);
    });
});
