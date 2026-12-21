import { createElement } from 'lwc';
import DxtemplateSelectorCmp from 'c/dxtemplateSelectorCmp';
import getRuntimeInfo from '@salesforce/apex/DxRuntimeController.getRuntimeInfo';
import checkPreflight from '@salesforce/apex/DxPreflight.check';
import saveDocument from '@salesforce/apex/DxRuntimeController.saveDocument';

jest.mock('@salesforce/client/formFactor', () => ({ default: 'Small' }), { virtual: true });
jest.mock('@salesforce/apex/DxPreflight.check', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxRuntimeController.getRuntimeInfo', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxRuntimeController.saveDocument', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('c/dxShowSelectedTemplate', () => require('../../../../../../jest-mocks/stubs/showSelectedTemplate'), { virtual: true });
jest.mock('c/dxError', () => ({ logError: jest.fn(() => 'logged'), reason: jest.fn() }), { virtual: true });
jest.mock('lightning/navigation', () => {
    const Navigate = Symbol('Navigate');
    const calls = [];
    const NavigationMixin = Base => class extends Base {
        [Navigate](pageReference) { calls.push(pageReference); }
    };
    NavigationMixin.Navigate = Navigate;
    return { NavigationMixin, __calls: calls };
}, { virtual: true });
const { __calls: navigateCalls } = require('lightning/navigation');

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
// two timers: the template child is mounted one timer after the panel opened
const flush = async () => { await tick(); await tick(); };
const T1 = 'a01000000000001AAA';
const info = overrides => ({
    objectName: 'Account', objectLabel: 'Account', recordName: 'Acme', saveAs: 'File', autoSave: true, isSite: false,
    templates: [{ id: T1, name: 'Proposal', version: 1 }], ...overrides
});
const q = (element, selector) => element.shadowRoot.querySelector(selector);
const button = (element, label) => Array.from(element.shadowRoot.querySelectorAll('lightning-button')).find(b => b.label === label);

async function run(overrides) {
    getRuntimeInfo.mockResolvedValue(info(overrides));
    const element = createElement('c-dxtemplate-selector-cmp', { is: DxtemplateSelectorCmp });
    element.recordId = '001000000000001AAA';
    document.body.appendChild(element);
    await flush();
    button(element, 'Generate').click();
    await flush();
    q(element, 'c-dx-show-selected-template').dispatchEvent(new CustomEvent('pdfgeneration', {
        detail: { documentid: 'a02', downloadURL: '/servlet/servlet.FileDownload?file=00P000000000001AAA', attachmentid: '00P000000000001AAA' }
    }));
    await flush();
    return element;
}

describe('c-dxtemplate-selector-cmp (Salesforce mobile app)', () => {
    beforeEach(() => {
        checkPreflight.mockResolvedValue({ enabled: false });
        navigateCalls.length = 0;
        saveDocument.mockResolvedValue({ savedAs: 'File', contentDocumentId: '069000000000001AAA', linked: true, fileName: 'x.pdf' });
    });
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        window.localStorage.clear();
        jest.clearAllMocks();
    });

    it('is one column with no embedded PDF and no pop-up window', async () => {
        const popup = jest.spyOn(window, 'open').mockImplementation(() => null);
        const element = await run();
        expect(q(element, 'article').className).toContain('dx-mobile');
        expect(q(element, 'iframe')).toBeNull();
        expect(popup).not.toHaveBeenCalled();
        popup.mockRestore();
    });

    it('opens the saved File in the platform viewer with View document', async () => {
        const element = await run();
        expect(q(element, 'a.dx-download')).toBeNull();
        button(element, 'View document').click();
        expect(navigateCalls).toEqual([{
            type: 'standard__namedPage',
            attributes: { pageName: 'filePreview' },
            state: { recordIds: '069000000000001AAA', selectedRecordId: '069000000000001AAA' }
        }]);
    });

    it('falls back to a download link when no File exists (classic Attachment)', async () => {
        saveDocument.mockResolvedValue({ savedAs: 'Attachment', attachmentId: '00P000000000009AAA', linked: true, fileName: 'x.pdf' });
        const element = await run({ saveAs: 'Attachment' });
        expect(button(element, 'View document')).toBeUndefined();
        expect(q(element, 'a.dx-download')).not.toBeNull();
    });

    it('never uses the file viewer on a site, even on a phone', async () => {
        const element = await run({ isSite: true });
        expect(button(element, 'View document')).toBeUndefined();
        expect(q(element, 'a.dx-download').getAttribute('href')).toBe('/servlet/servlet.FileDownload?file=00P000000000001AAA');
        expect(navigateCalls).toHaveLength(0);
    });
});
