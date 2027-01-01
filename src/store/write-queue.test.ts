import { describe, expect, it } from 'vitest';
import { createQueue } from './write-queue';

describe('createQueue', () => {
    it('runs the tasks one after the other, in order, though they take different times', async () => {
        const queue = createQueue();
        const log: string[] = [];
        const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
        const a = queue(async () => {
            log.push('a start');
            await wait(20);
            log.push('a end');
            return 1;
        });
        const b = queue(async () => {
            log.push('b start');
            return 2;
        });
        expect(await Promise.all([a, b])).toEqual([1, 2]);
        expect(log).toEqual(['a start', 'a end', 'b start']);
    });

    it('goes on after a failing task, which still fails for its caller', async () => {
        const queue = createQueue();
        const failing = queue(async () => {
            throw new Error('nein');
        });
        const next = queue(async () => 'ja');
        await expect(failing).rejects.toThrow('nein');
        await expect(next).resolves.toBe('ja');
    });
});
