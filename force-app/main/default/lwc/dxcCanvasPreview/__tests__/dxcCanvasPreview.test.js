// The popup that shows the REAL PDF of the canvas layout for a chosen record.
import { createElement } from 'lwc';
import DxcCanvasPreview from 'c/dxcCanvasPreview';
import createPreviewForLanguage from '@salesforce/apex/DxcCanvasController.createPreviewForLanguage';
import renderPreviewFile from '@salesforce/apex/DxcCanvasController.renderPreviewFile';

jest.mock('@salesforce/apex/DxcCanvasController.createPreviewForLanguage', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.renderPreviewFile', () => ({ default: jest.fn() }), { virtual: true });

// lets the pending server answers and the following re-render happen
// eslint-disable-next-line @lwc/lwc/no-async-operation
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function open(properties) {
    const element = createElement('c-dxc-canvas-preview', { is: DxcCanvasPreview });
    Object.assign(element, { templateId: 'T1', objectApiName: 'Account', payloadJson: '{"blocks":[],"pinned":[]}' }, properties);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const pick = (element, recordId) => find(element, 'lightning-record-picker').dispatchEvent(new CustomEvent('change', { detail: { recordId } }));

describe('c-dxc-canvas-preview', () => {
    beforeEach(() => {
        createPreviewForLanguage.mockResolvedValue('DOC1');
        renderPreviewFile.mockResolvedValue({ attachmentId: 'ATT1', size: 13 });
        URL.createObjectURL = jest.fn(() => 'blob:preview');
    });
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('shows the PDF at once for the record used last time', async () => {
        const element = open({ recordId: 'A1' });
        await flush();
        await flush();
        expect(createPreviewForLanguage).toHaveBeenCalledWith({
            templateId: 'T1',
            recordId: 'A1',
            payloadJson: '{"blocks":[],"pinned":[]}',
            previewLanguage: undefined
        });
        expect(renderPreviewFile).toHaveBeenCalledWith({ documentId: 'DOC1' });
        // a relative address: Lightning Web Security refuses a blob: address in an iframe
        expect(find(element, 'iframe').getAttribute('src')).toBe('/servlet/servlet.FileDownload?file=ATT1');
        expect(find(element, 'a').getAttribute('href')).toBe('/servlet/servlet.FileDownload?file=ATT1');
        expect(URL.createObjectURL).not.toHaveBeenCalled();
    });

    // an event sent from the popup is refused in the browser ("parameter 1 is not of type Event"), so the canvas passes a function
    it('waits for a record, then makes the PDF and tells the canvas which record was chosen', async () => {
        const chosen = jest.fn();
        const element = open({ whenRecordChosen: chosen });
        await flush();
        expect(createPreviewForLanguage).not.toHaveBeenCalled();
        expect(find(element, 'iframe')).toBeNull();

        pick(element, 'A2');
        await flush();
        await flush();
        expect(chosen).toHaveBeenCalledWith('A2');
        expect(createPreviewForLanguage).toHaveBeenCalledTimes(1);
        expect(find(element, 'iframe')).not.toBeNull();
    });

    it('shows why a PDF could not be made, and drops the PDF of the record before', async () => {
        const element = open({ recordId: 'A1' });
        await flush();
        await flush();
        createPreviewForLanguage.mockRejectedValue({ body: { message: 'Choose a Account record' } });
        pick(element, 'C1');
        await flush();
        await flush();
        expect(element.shadowRoot.textContent).toContain('Choose a Account record');
        expect(find(element, 'iframe')).toBeNull();
    });

    it('closes from its button', async () => {
        const element = open({ recordId: 'A1' });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        await flush();
        find(element, 'lightning-button.close').click();
        expect(closed).toHaveBeenCalled();
        document.body.removeChild(element);
    });

    it('displays previewLanguageLabel instead of the raw language code when provided', async () => {
        const element = open({ recordId: 'A1', previewLanguage: 'en_US', previewLanguageLabel: 'English' });
        await flush();
        await flush();
        expect(element.shadowRoot.textContent).toContain('Preview language: English');
        expect(element.shadowRoot.textContent).not.toContain('en_US');
        expect(createPreviewForLanguage).toHaveBeenCalledWith(expect.objectContaining({ previewLanguage: 'en_US' }));
    });
});
