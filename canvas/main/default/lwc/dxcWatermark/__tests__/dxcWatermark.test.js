// The watermark popup (cloned from the current designer): it opens with the saved watermark, and a template that was active is read only. Drawing and saving
// the images use the browser's canvas, which the test environment does not have, so those are checked in the browser (docs/testing/watermark-ui-test-log.md).
import { createElement } from 'lwc';
import DxcWatermark from 'c/dxcWatermark';
import getDocumentTemplateData from '@salesforce/apex/DisplayPDFController.getDocumentTemplateData';

jest.mock('@salesforce/apex/DisplayPDFController.getDocumentTemplateData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DisplayPDFController.saveContentVersion', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/ProductSetupCtrl.getOriginalImageCVID', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = async () => {
    for (let i = 0; i < 12; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};
const template = { id: 'T1', active: false, previouslyActive: false };
const saved = [
    { name: 'Text', isPrimary: true, contentVersionID: 'CV1', pageOption: 'All Pages - Text', fontsize: '20', opacity: '0.5', color: '#ff0000', rotation: '45', textVal: 'DRAFT', pageTextOption: 'All Pages - Text' },
    { name: 'Image', isPrimary: false, contentVersionID: 'CV2', pageOption: 'All Pages - Image', opacity: '1.0', rotation: '0', pageImageOption: 'All Pages - Image', imageScale: 100, originalImageCVId: '' }
];

function open(properties) {
    const element = createElement('c-dxc-watermark', { is: DxcWatermark });
    Object.assign(element, { templateInfo: template, notify: jest.fn(), whenSaved: jest.fn() }, properties);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);

describe('c-dxc-watermark', () => {
    beforeEach(() => getDocumentTemplateData.mockResolvedValue({ DxCPQ__Watermark_Data__c: JSON.stringify(saved) }));
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('asks for the saved watermark of its template when it opens', async () => {
        open();
        await flush();
        expect(getDocumentTemplateData).toHaveBeenCalledWith({ templateId: 'T1' });
    });

    it('offers a save for an editable template, and closes on cancel', async () => {
        const element = open();
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        expect(find(element, 'lightning-button.save')).not.toBeNull();
        find(element, 'lightning-button.cancel').click();
        expect(closed).toHaveBeenCalledTimes(1);
    });

    it('is read only for a template that was active', async () => {
        const element = open({ templateInfo: { ...template, previouslyActive: true } });
        await flush();
        expect(find(element, 'lightning-button.save')).toBeNull();
        expect(find(element, 'lightning-input[data-label="watermarkText"]').disabled).toBe(true);
    });

    it('explains that filled table or related list cells cover the watermark', async () => {
        const element = open();
        await flush();
        expect(element.shadowRoot.textContent).toContain('Filled table or related list cells will hide the watermark');
    });

    it('shrinks long watermark text to fit inside the canvas width', async () => {
        const fillText = jest.fn();
        const context = {
            clearRect: jest.fn(),
            translate: jest.fn(),
            rotate: jest.fn(),
            globalAlpha: 1,
            fillStyle: '',
            font: '22px Arial',
            measureText(text) {
                const size = parseFloat(this.font) || 22;
                return { width: (text || '').length * size * 0.6 };
            },
            fillText
        };
        const getContextSpy = jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
        const element = open();
        await flush();

        find(element, 'lightning-tab[data-name="Text"]').dispatchEvent(new CustomEvent('active'));
        const longText = 'CONFIDENTIAL — do not distribute this document outside the company';
        const input = find(element, 'lightning-input[data-label="watermarkText"]');
        input.value = longText;
        input.dispatchEvent(new CustomEvent('change'));
        await flush();

        expect(parseFloat(context.font)).toBeLessThan(22);
        expect(fillText).toHaveBeenCalled();
        getContextSpy.mockRestore();
    });
});
