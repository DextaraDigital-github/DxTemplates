import { createElement } from 'lwc';
import DxtemplateSelectorCmp from 'c/dxtemplateSelectorCmp';
import getRuntimeInfo from '@salesforce/apex/DxRuntimeController.getRuntimeInfo';
import saveDocument from '@salesforce/apex/DxRuntimeController.saveDocument';
import checkPreflight from '@salesforce/apex/DxPreflight.check';

jest.mock('@salesforce/apex/DxPreflight.check', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxRuntimeController.getRuntimeInfo', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxRuntimeController.saveDocument', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('c/dxShowSelectedTemplate', () => require('../../../../../../jest-mocks/stubs/showSelectedTemplate'), { virtual: true });

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function open(properties) {
    const element = createElement('c-dxtemplate-selector-cmp', { is: DxtemplateSelectorCmp });
    Object.assign(element, properties);
    document.body.appendChild(element);
    return element;
}

const info = overrides => ({
    objectName: 'Account', objectLabel: 'Account', recordName: 'ZZ', saveAs: 'File', autoSave: true, isSite: false,
    templates: [{ id: 'a01000000000001AAA', name: 'Proposal', version: 1 }], ...overrides
});

describe('c-dxtemplate-selector-cmp on a page that does not name the object', () => {
    beforeEach(() => {
        checkPreflight.mockResolvedValue({ enabled: false });
    });
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        window.localStorage.clear();
        jest.clearAllMocks();
    });

    // Experience Cloud record pages pass the record id but leave the object name empty: the server reads it from the record.
    it('asks for the templates with the record id only and files what it remembers under the object of the record', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        const element = open({ recordId: '001000000000001AAA' });
        await flush();
        expect(getRuntimeInfo).toHaveBeenCalledWith({ recordId: '001000000000001AAA', objectApiName: undefined });
        expect(element.shadowRoot.querySelector('lightning-combobox').options).toHaveLength(1);
        // the one and only template is preselected, for the object that came from the server
        expect(element.shadowRoot.querySelector('lightning-combobox').value).toBe('a01000000000001AAA');
    });

    it('keeps the download and says what happened when the record refuses the document', async () => {
        getRuntimeInfo.mockResolvedValue(info({ isSite: true }));
        saveDocument.mockResolvedValue({ savedAs: 'File', linked: false, contentDocumentId: '069000000000001AAA', fileName: 'ZZ.pdf' });
        const element = open({ recordId: '001000000000001AAA' });
        await flush();
        await flush();
        element.shadowRoot.querySelector('c-dx-show-selected-template').dispatchEvent(new CustomEvent('pdfgeneration', {
            detail: { downloadURL: '/zzportal/servlet/servlet.FileDownload?file=00P1', attachmentid: '00P000000000001AAA' }
        }));
        await flush();
        await flush();
        const note = element.shadowRoot.querySelector('.dx-note').textContent;
        expect(note).toContain('could not add the document to this record');
        expect(note).toContain('Download it');
        expect(element.shadowRoot.querySelector('a.dx-download').getAttribute('href')).toBe('/zzportal/servlet/servlet.FileDownload?file=00P1');
    });

    it('passes the object name of the page when there is one', async () => {
        getRuntimeInfo.mockResolvedValue(info());
        open({ recordId: '001000000000001AAA', objectApiName: 'Account' });
        await flush();
        expect(getRuntimeInfo).toHaveBeenCalledWith({ recordId: '001000000000001AAA', objectApiName: 'Account' });
    });
});
