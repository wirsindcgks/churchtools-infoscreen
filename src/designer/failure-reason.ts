/**
 * Why a request failed, in words somebody without a technical background can act on (Plan.md 157). Without it the
 * page shows the client's own "Request failed with status code 500".
 */
import { httpStatus, serverMessage } from '../ct/client';
import { t } from '../i18n/designer';
import { tr } from '../i18n/repository';
import { PartialPublishError } from '../store/screen-repository';

export function failureReason(error: unknown): string {
    // A publish that broke off wraps what ChurchTools answered; its own message quotes the client.
    if (error instanceof PartialPublishError) {
        const reason = failureReason(error.cause);
        return error.slideIds.length ? tr.partlyPublished(reason) : reason;
    }
    const status = httpStatus(error);
    if (status === null) {
        const e = error as { isAxiosError?: unknown; code?: unknown } | null;
        // The client gave up waiting (15 seconds, longer for uploads): the network may be fine.
        if (e?.code === 'ETIMEDOUT' || e?.code === 'ECONNABORTED' || e?.code === 'ERR_CANCELED') return t.common.failure.tooSlow;
        if (e?.isAxiosError === true) return t.common.failure.noAnswer;
        return error instanceof Error ? error.message : String(error);
    }
    // "Die Session ist abgelaufen" also stands for a missing right, so ChurchTools' own words mislead here.
    if (status === 401) return t.common.failure.refused;
    if (status === 403) return t.common.failure.noRight;
    if (status === 404) return t.common.failure.notFound;
    if (status === 429) return t.common.failure.tooMany;
    if (status >= 500) return t.common.failure.server(status);
    return serverMessage(error) ?? t.common.failure.other(status);
}
