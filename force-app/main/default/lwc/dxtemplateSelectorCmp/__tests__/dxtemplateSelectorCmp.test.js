import { createElement } from 'lwc';
import DxtemplateSelectorCmp from 'c/dxtemplateSelectorCmp';
import getRuntimeInfo from '@salesforce/apex/DxRuntimeController.getRuntimeInfo';
import checkPreflight from '@salesforce/apex/DxPreflight.check';
import saveDocument from '@salesforce/apex/DxRuntimeController.saveDocument';

jest.mock('@salesforce/apex/DxPreflight.check', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxRuntimeController.getRuntimeInfo', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxRuntimeController.saveDocument', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('c/dxShowSelectedTemplate', () => require('../../../../../../jest-mocks/stubs/showSelectedTemplate'), { virtual: true });
jest.mock('c/dxError', () => ({ logError: jest.fn(() => 'logged'), reason: jest.fn() }), { virtual: true });

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
// two timers: the template child is mounted one timer after the panel opened
const flush = async () => { await tick(); await tick(); };
const RECORD = '001000000000001AAA';
const T1 = 'a01000000000001AAA';
const T2 = 'a01000000000002AAA';

const info = overrides => ({
    objectName: 'Account', objectLabel: 'Account', recordName: 'Acme', saveAs: 'File', autoSave: true, isSite: false,
    templates: [{ id: T1, name: 'Proposal', version: 3 }, { id: T2, name: 'Order Summary', version: null }], ...overrides
});

function open(properties) {
    const element = createElement('c-dxtemplate-selector-cmp', { is: DxtemplateSelectorCmp });
    Object.assign(element, { recordId: RECORD, objectApiName: 'Account' }, properties);
    document.body.appendChild(element);
    return element;
}

const q = (element, selector) => element.shadowRoot.querySelector(selector);
const labels = element => Array.from(element.shadowRoot.querySelectorAll('lightning-button')).map(b => b.label);
const button = (element, label) => Array.from(element.shadowRoot.querySelectorAll('lightning-button')).find(b => b.label === label);

async function generate(element) {
    button(element, 'Generate').click();
    await flush();
    q(element, 'c-dx-show-selected-template').dispatchEvent(new CustomEvent('pdfgeneration', {
        detail: { documentid: 'a02', downloadURL: '/servlet/servlet.FileDownload?file=00P000000000001AAA', attachmentid: '00P000000000001AAA' }
    }));
    await flush();
}

describe('c-dxtemplate-selector-cmp (desktop)', () => {
    beforeEach(() => {
        checkPreflight.mockResolvedValue({ enabled: false });
        globalThis.dxStubGenerated = [];
        saveDocument.mockResolvedValue({ savedAs: 'File', contentDocumentId: '069000000000001AAA', linked: true, fileName: 'Proposal - Acme.pdf' });
    });
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        window.localStorage.clear();
        jest.clearAllMocks();
    });

    it('lists the templates with their version and fills the document name by the pattern', async () => {
        getRuntimeInfo.mockResolvedValue(info({ templates: [{ id: T1, name: 'Proposal', version: 3 }, { id: T2, name: 'Order Summary' }], }));
        const element = open({ defaultTemplateName: 'proposal' });
        await flush();
        const options = q(element, 'lightning-combobox').options;
        expect(options.map(o => o.label)).toEqual(['Proposal (v3)', 'Order Summary']);
        expect(q(element, 'lightning-combobox').value).toBe(T1);
        expect(q(element, 'lightning-input.dx-name').value).toMatch(/^Proposal - Acme - \d{1,2} \w{3} \d{4}$/);
    });

    it('preselects the template used last before the one the admin named', async () => {
        window.localStorage.setItem('dxt.templates.Account', JSON.stringify([T2]));
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        expect(q(element, 'lightning-combobox').value).toBe(T2);
    });

    it('offers the recent templates as chips and switches template on a click', async () => {
        window.localStorage.setItem('dxt.templates.Account', JSON.stringify([T2, T1]));
        getRuntimeInfo.mockResolvedValue(info());
        const element = open();
        await flush();
        const chips = element.shadowRoot.querySelectorAll('button.dx-chip');
        expect(chips).toHaveLength(1);
        expect(chips[0].textContent).toBe('Proposal');
        chips[0].click();
        await flush();
        expect(q(element, 'lightning-combobox').value).toBe(T1);
        expect(q(element, 'lightning-input.dx-name').value).toMatch(/^Proposal - Acme/);
    });

    it('keeps a name the user typed when the template changes', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        q(element, 'lightning-input.dx-name').dispatchEvent(new CustomEvent('change', { detail: { value: 'My own name' } }));
        q(element, 'lightning-combobox').dispatchEvent(new CustomEvent('change', { detail: { value: T2 } }));
        await flush();
        expect(q(element, 'lightning-input.dx-name').value).toBe('My own name');
    });

    it('shows a search box for long lists and filters by it', async () => {
        const many = Array.from({ length: 12 }, (_, i) => ({ id: 'a01' + String(i).padStart(15, '0'), name: i === 4 ? 'Renewal Quote' : 'Template ' + i }));
        getRuntimeInfo.mockResolvedValue(info({ templates: many }));
        const element = open();
        await flush();
        expect(q(element, 'lightning-input.dx-search')).not.toBeNull();
        q(element, 'lightning-input.dx-search').dispatchEvent(new CustomEvent('change', { detail: { value: 'renew' } }));
        await flush();
        expect(q(element, 'lightning-combobox').options.map(o => o.label)).toEqual(['Renewal Quote']);
    });

    it('hides page size and orientation and lets the template decide', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        expect(element.shadowRoot.querySelectorAll('lightning-combobox')).toHaveLength(1);
        button(element, 'Generate').click();
        await flush();
        expect(globalThis.dxStubGenerated[0].pageProperties).toEqual({});
    });

    it('uses a paper size and orientation only when the page builder sets them', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal', defaultPageSize: ' letter ', defaultPageOrientation: 'landscape' });
        await flush();
        button(element, 'Generate').click();
        expect(globalThis.dxStubGenerated[0].pageProperties).toEqual({ pageSize: 'Letter', pageOrientation: 'Landscape' });
    });

    it('generates once, saves to the record and shows the result with a preview titled by the template', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        expect(saveDocument).toHaveBeenCalledWith(expect.objectContaining({ documentid: '00P000000000001AAA', recordId: RECORD, templateId: T1, language: null }));
        const frame = q(element, 'iframe.dx-preview-frame');
        expect(frame.title).toBe('Proposal');
        expect(frame.src).toContain('/servlet/servlet.FileDownload?file=00P000000000001AAA');
        expect(element.shadowRoot.querySelector('.dx-note').textContent).toContain("Saved to this record's Files as Proposal - Acme.pdf");
        const download = q(element, 'a.dx-download');
        expect(download.getAttribute('href')).toContain('00P000000000001AAA');
        expect(labels(element)).toContain('Generate again');
        expect(labels(element)).not.toContain('View document');
        expect(JSON.parse(window.localStorage.getItem('dxt.templates.Account'))).toEqual([T1]);
    });

    it('announces the saved document to the page (the history and the email use it)', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        const saved = jest.fn();
        element.addEventListener('documentsaved', saved);
        await flush();
        await generate(element);
        expect(saved).toHaveBeenCalledTimes(1);
        expect(saved.mock.calls[0][0].detail.contentDocumentId).toBe('069000000000001AAA');
    });

    it('asks before saving when the admin turned automatic saving off', async () => {
        getRuntimeInfo.mockResolvedValue(info({ autoSave: false }));
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        expect(saveDocument).not.toHaveBeenCalled();
        expect(element.shadowRoot.querySelector('.dx-note').textContent).toContain('not saved to the record yet');
        button(element, 'Save to record').click();
        await flush();
        expect(saveDocument).toHaveBeenCalledTimes(1);
        expect(labels(element)).not.toContain('Save to record');
    });

    it('tells that a File is only in the user files when it could not be linked', async () => {
        saveDocument.mockResolvedValue({ savedAs: 'File', contentDocumentId: '069000000000001AAA', linked: false, fileName: 'x.pdf' });
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        const note = element.shadowRoot.querySelector('.dx-note').textContent;
        expect(note).toContain('Saved to your files, not linked to the record');
        expect(note).not.toContain('Saved to this record');
    });

    it('never reports a false success when saving fails; download stays available', async () => {
        saveDocument.mockRejectedValue({ body: { message: 'INSUFFICIENT_ACCESS' } });
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        const note = element.shadowRoot.querySelector('.dx-note');
        expect(note.textContent).toContain('could not save the document');
        expect(note.textContent).not.toContain('Saved to');
        expect(note.className).toContain('dx-note_error');
        expect(q(element, 'a.dx-download')).not.toBeNull();
        expect(labels(element)).toContain('Try saving again');
    });

    it('follows a classic Attachment save with the link of the saved attachment', async () => {
        saveDocument.mockResolvedValue({ savedAs: 'Attachment', attachmentId: '00P000000000009AAA', linked: true, fileName: 'x.pdf' });
        getRuntimeInfo.mockResolvedValue(info({ saveAs: 'Attachment' }));
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        expect(q(element, 'a.dx-download').getAttribute('href')).toBe('/servlet/servlet.FileDownload?file=00P000000000009AAA');
        expect(element.shadowRoot.querySelector('.dx-note').textContent).toContain('Saved to this record as x.pdf');
    });

    it('goes back to the choice on Generate again with a fresh name', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        button(element, 'Generate again').click();
        await flush();
        expect(q(element, 'iframe')).toBeNull();
        expect(button(element, 'Generate')).toBeTruthy();
        await flush();
        expect(button(element, 'Generate').disabled).toBe(false);
    });

    it('keeps Generate off until the template is loaded', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        expect(button(element, 'Generate').disabled).toBe(true);
        await flush();
        expect(button(element, 'Generate').disabled).toBe(false);
    });

    it('says plainly when there is no template for the object', async () => {
        getRuntimeInfo.mockResolvedValue(info({ templates: [] }));
        const element = open();
        await flush();
        expect(element.shadowRoot.querySelector('.dx-note').textContent).toContain('no active template for Account');
        expect(labels(element)).not.toContain('Generate');
    });

    it('shows a readable error and a retry when the panel cannot open', async () => {
        getRuntimeInfo.mockRejectedValueOnce({ body: { message: 'no access' } }).mockResolvedValue(info());
        const element = open();
        await flush();
        expect(element.shadowRoot.querySelector('[role="alert"]').textContent).toContain('could not open');
        button(element, 'Try again').click();
        await flush();
        expect(q(element, 'lightning-combobox')).not.toBeNull();
    });

    it('asks the pre-flight check once per template choice, with the record', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        expect(checkPreflight).toHaveBeenCalledTimes(1);
        expect(checkPreflight).toHaveBeenCalledWith({ templateId: T1, recordId: RECORD, language: null });
        q(element, 'lightning-input.dx-name').dispatchEvent(new CustomEvent('change', { detail: { value: 'typing does not ask again' } }));
        await flush();
        expect(checkPreflight).toHaveBeenCalledTimes(1);
        q(element, 'lightning-combobox').dispatchEvent(new CustomEvent('change', { detail: { value: T2 } }));
        await flush();
        expect(checkPreflight).toHaveBeenCalledTimes(2);
    });

    it('shows what the check found and still lets the user generate (Generate anyway)', async () => {
        checkPreflight.mockResolvedValue({ enabled: true, blankFields: [{ token: 'Account.Industry', sectionName: 'S' }], hiddenSections: [{ id: 'a', name: 'Discount note' }] });
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        const summary = q(element, 'c-dx-preflight-summary');
        expect(summary.shadowRoot.textContent).toContain('1 empty value: Account.Industry');
        expect(button(element, 'Generate anyway').disabled).toBe(false);
        button(element, 'Generate anyway').click();
        expect(globalThis.dxStubGenerated).toHaveLength(1);
    });

    it('says Ready to generate when the check finds nothing', async () => {
        checkPreflight.mockResolvedValue({ enabled: true });
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        expect(q(element, 'c-dx-preflight-summary').shadowRoot.textContent).toContain('Ready to generate');
        expect(button(element, 'Generate')).toBeTruthy();
    });

    it('shows nothing when the check is switched off or fails, and Generate still works', async () => {
        checkPreflight.mockRejectedValue(new Error('boom'));
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        expect(q(element, 'c-dx-preflight-summary').shadowRoot.querySelector('.dx-pf')).toBeNull();
        button(element, 'Generate').click();
        expect(globalThis.dxStubGenerated).toHaveLength(1);
    });

    it('asks the check again after Generate again', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        button(element, 'Generate again').click();
        await flush();
        expect(checkPreflight).toHaveBeenCalledTimes(2);
    });

    it('does not use a pop-up window for the preview', async () => {
        const open2 = jest.spyOn(window, 'open').mockImplementation(() => null);
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        expect(open2).not.toHaveBeenCalled();
        open2.mockRestore();
    });

    it('offers Email only when the server allows it, and opens the compose window in place of the result', async () => {
        getRuntimeInfo.mockResolvedValue(info({ emailEnabled: true }));
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        button(element, 'Email…').click();
        await flush();
        const compose = q(element, 'c-dx-email-compose');
        expect(compose.documentId).toBe('069000000000001AAA');
        expect(compose.recordId).toBe(RECORD);
        expect(q(element, 'iframe')).toBeNull();
        compose.dispatchEvent(new CustomEvent('sent', { detail: { recipients: ['a@b.com'], activitySaved: true } }));
        await flush();
        expect(q(element, '.dx-email-sent').textContent).toContain('Email sent to a@b.com');
        expect(button(element, 'Email again…')).toBeTruthy();
    });

    it('saves first when saving is not automatic, then opens the compose window', async () => {
        getRuntimeInfo.mockResolvedValue(info({ emailEnabled: true, autoSave: false }));
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        button(element, 'Email…').click();
        await flush();
        expect(saveDocument).toHaveBeenCalledTimes(1);
        expect(q(element, 'c-dx-email-compose')).not.toBeNull();
    });

    it('has no Email button when email is off', async () => {
        getRuntimeInfo.mockResolvedValue(info({ emailEnabled: false }));
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        expect(labels(element)).not.toContain('Email…');
    });

    it('has no Email button when the File is not on the record', async () => {
        saveDocument.mockResolvedValue({ savedAs: 'File', contentDocumentId: '069000000000001AAA', linked: false, fileName: 'x.pdf' });
        getRuntimeInfo.mockResolvedValue(info({ emailEnabled: true }));
        const element = open({ defaultTemplateName: 'Proposal' });
        await flush();
        await generate(element);
        expect(labels(element)).not.toContain('Email…');
    });
});
