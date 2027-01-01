/** Runs the tasks one after the other, in the order they were given; a failing task does not stop the ones behind it. Returns the result of the task. */
export function createQueue(): <T>(task: () => Promise<T>) => Promise<T> {
    let tail: Promise<unknown> = Promise.resolve();
    return (task) => {
        const run = tail.then(task, task);
        tail = run.catch(() => undefined);
        return run;
    };
}
