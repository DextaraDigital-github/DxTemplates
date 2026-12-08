// One way to report a failed call: the console gets what product support needs, the log object gets a copy, and the caller gets the reason to show.
// Pass record ids only in `ids`, never field values or document content.
import createLog from '@salesforce/apex/LogHandler.createLog';

export function reason(error) {
    const body = error && error.body;
    return (body && (body.message || (body.pageErrors && body.pageErrors[0] && body.pageErrors[0].message))) ||
        (error && error.message) || String(error);
}

export function logError(component, action, error, ids = {}) {
    const body = (error && error.body) || {};
    const detail = {
        message: reason(error),
        type: body.exceptionType || (error && error.name),
        status: error && error.status,
        stack: body.stackTrace || (error && error.stack),
        ids,
        at: new Date().toISOString()
    };
    const text = JSON.stringify(detail, null, 2);
    // eslint-disable-next-line no-console
    console.error(`[DxTemplates] ${component} | ${action} failed: ${detail.message}\n${text}`);
    // A second call, because the log row of a failed Apex call is rolled back with it. Never fails the caller.
    try {
        const recordId = Object.values(ids).find(value => /^([a-zA-Z0-9]{15}|[a-zA-Z0-9]{18})$/.test(value)) || null;
        const saved = createLog({ recordId, className: `${component}.${action}`, exceptionMessage: text, LogData: detail.message, logType: 'Exception' });
        if (saved && saved.catch) {
            saved.catch(() => {});
        }
    } catch (ignored) {
        // the console line above is still there
    }
    return detail.message;
}
