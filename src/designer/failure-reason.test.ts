import { describe, expect, it } from 'vitest';
import { PartialPublishError } from '../store/screen-repository';
import { failureReason } from './failure-reason';

/** What the ChurchTools client throws: an English message, and the answer if there was one. */
const failed = (status?: number, data?: unknown) =>
    Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, ...(status ? { response: { status, data } } : {}) });

describe('failureReason', () => {
    it.each([
        ['no answer', failed(), 'Keine Verbindung zu ChurchTools'],
        ['401, although ChurchTools blames the session', failed(401, { translatedMessage: 'Die Session ist abgelaufen.' }), 'oder dir fehlt ein Recht'],
        ['403', failed(403, {}), 'Dir fehlt in ChurchTools das Recht dazu'],
        ['429', failed(429), 'Warte eine Minute'],
        ['500, whatever it says', failed(500, { message: 'SQLSTATE[23000]' }), 'In ChurchTools ist ein Fehler aufgetreten (500)'],
        ['another status with words of ChurchTools', failed(400, { translatedMessage: 'Die Datei ist zu groß.' }), 'Die Datei ist zu groß.'],
        ['404', failed(404, { message: 'Not found' }), 'nicht gefunden'],
        ['another status without any', failed(409), 'ChurchTools hat das abgelehnt (409)'],
        ['the client gave up waiting', Object.assign(failed(), { code: 'ETIMEDOUT' }), 'Es hat zu lange gedauert'],
        ['an error of our own', new Error('Nur MP4-Videos'), 'Nur MP4-Videos'],
    ])('%s', (_, error, text) => {
        expect(failureReason(error)).toContain(text);
        expect(failureReason(error)).not.toContain('Request failed');
    });

    it.each([
        ['nothing arrived yet', [], 'Dir fehlt in ChurchTools das Recht dazu'],
        ['some slides did', ['a'], 'Nur ein Teil der Folien wurde veröffentlicht (Dir fehlt in ChurchTools das Recht dazu'],
    ])('a publish that broke off: %s', (_, slideIds, text) => {
        const reason = failureReason(new PartialPublishError(slideIds, '2027-01-01T09:00:00Z', failed(403, {})));
        expect(reason.startsWith(text)).toBe(true);
        expect(reason).not.toContain('Request failed');
    });
});
