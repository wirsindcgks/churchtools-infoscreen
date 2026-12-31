/**
 * Why a request failed, in words somebody without a technical background can act on (Plan.md 157). Without it the
 * page shows the client's own "Request failed with status code 500".
 */
import { httpStatus, serverMessage } from '../ct/client';
import { t } from '../i18n/designer';

export function failureReason(error: unknown): string {
    const status = httpStatus(error);
    if (status === null) {
        const e = error as { isAxiosError?: unknown } | null;
        // The client's own error without an answer: no network, or ChurchTools did not answer in time.
        if (e?.isAxiosError === true) return t.common.failure.noAnswer;
        return error instanceof Error ? error.message : String(error);
    }
    // "Die Session ist abgelaufen" also stands for a missing right, so ChurchTools' own words mislead here.
    if (status === 401) return t.common.failure.refused;
    if (status === 403) return t.common.failure.noRight;
    if (status === 429) return t.common.failure.tooMany;
    if (status >= 500) return t.common.failure.server(status);
    return serverMessage(error) ?? t.common.failure.other(status);
}
