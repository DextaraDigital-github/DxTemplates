// Pure helpers of the runtime panel (dxtemplateSelectorCmp), kept free of LWC code so they can be unit tested.

const STORAGE_PREFIX = 'dxt.templates.';
const KEEP = 5;

// localStorage may be missing or blocked (Lightning Web Security, private browsing): the panel then simply does not remember.
function storage() {
    try {
        return window.localStorage || null;
    } catch (error) {
        return null;
    }
}

// Template ids this user generated lately for the object, newest first.
export function readRecentTemplates(objectApiName) {
    const store = storage();
    if (!store || !objectApiName) {
        return [];
    }
    try {
        const list = JSON.parse(store.getItem(STORAGE_PREFIX + objectApiName) || '[]');
        return Array.isArray(list) ? list.filter(id => typeof id === 'string') : [];
    } catch (error) {
        return [];
    }
}

export function rememberTemplate(objectApiName, templateId) {
    const store = storage();
    if (!store || !objectApiName || !templateId) {
        return;
    }
    try {
        const next = [templateId, ...readRecentTemplates(objectApiName).filter(id => id !== templateId)].slice(0, KEEP);
        store.setItem(STORAGE_PREFIX + objectApiName, JSON.stringify(next));
    } catch (error) {
        // nothing to do: the next visit starts without a remembered template
    }
}

// Which template is preselected: the one the user used last (if it is still offered), else the one the admin named
// in the page builder (exact name first, then a name that contains it), else the only template there is.
export function pickInitialTemplate(templates, objectApiName, defaultTemplateName) {
    const offered = new Set(templates.map(t => t.id));
    const last = readRecentTemplates(objectApiName).find(id => offered.has(id));
    if (last) {
        return last;
    }
    const wanted = String(defaultTemplateName || '').trim().toLowerCase();
    if (wanted) {
        const match = templates.find(t => t.name.toLowerCase() === wanted) || templates.find(t => t.name.toLowerCase().includes(wanted));
        if (match) {
            return match.id;
        }
    }
    return templates.length === 1 ? templates[0].id : undefined;
}

export function templateLabel(template) {
    return template.version ? `${template.name} (v${template.version})` : template.name;
}

// "Template - Record name - 15 Dec 2026"
export function buildDocumentName(templateName, recordName, when) {
    const date = when.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return [templateName, recordName, date].filter(part => part && String(part).trim()).join(' - ');
}
