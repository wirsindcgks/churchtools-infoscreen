/** The same ids or keys, in any order. */
export const sameIds = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((id) => b.includes(id));
export const sortedIds = (ids: Iterable<number>, known: Set<number>): number[] => [...new Set(ids)].filter((id) => known.has(id)).sort((a, b) => a - b);

/** Most groups the settings hold – the schema's limit. */
export const RELEASED_GROUPS_MAX = 50;
