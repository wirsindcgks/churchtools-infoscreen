/** The object in a stored value – a JSON string or the object itself; `null` for anything else. Never throws. */
export function objectOf(raw: unknown): Record<string, unknown> | null {
    let value = raw;
    if (typeof value === 'string') {
        try {
            value = JSON.parse(value);
        } catch {
            return null;
        }
    }
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}
