// The page settings popup (cloned from the current designer): it opens with the template's saved page properties, saves them with the designer's Apex and
// the same JSON, and tells the canvas. A template that was active is read only.
import { createElement } from 'lwc';
import DxcPageSettings from 'c/dxcPageSettings';
import saveTemplateData from '@salesforce/apex/SaveDocumentTemplatesection.saveTemplateData';

jest.mock('@salesforce/apex/SaveDocumentTemplatesection.saveTemplateData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const fs = require('fs');
const path = require('path');

const flush = async () => {
    for (let i = 0; i < 12; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};
const template = { id: 'T1', active: false, previouslyActive: false, pageProperties: null };

function open(properties) {
    const element = createElement('c-dxc-page-settings', { is: DxcPageSettings });
    Object.assign(element, { templateInfo: template, whenSaved: jest.fn() }, properties);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);

describe('c-dxc-page-settings', () => {
    beforeEach(() => saveTemplateData.mockResolvedValue('Success'));
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('opens with the designer\'s defaults when the template has no saved page properties', async () => {
        const element = open();
        await flush();
        const left = [...element.shadowRoot.querySelectorAll('lightning-input')].find(i => i.label === 'Left Margin');
        expect(left).toBeDefined();
        expect(find(element, 'lightning-button.save').disabled).toBe(false);
    });

    // a popup cannot raise a toast (nor send an event) in the browser: the saving helper asks the canvas to show it, and must still close the popup
    it('saves the page properties for the template with the designer\'s Apex, tells the canvas, shows the toast through it, and closes', async () => {
        const whenSaved = jest.fn();
        const notify = jest.fn();
        const element = open({ whenSaved, notify });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        find(element, 'lightning-button.save').click();
        await flush();
        expect(saveTemplateData).toHaveBeenCalledTimes(1);
        const call = saveTemplateData.mock.calls[0][0];
        expect(call.templateId).toBe('T1');
        const json = JSON.parse(call.jsonData);
        expect(Object.keys(json)).toEqual(expect.arrayContaining(['pageMargins', 'headerProperties', 'footerProperties', 'pagePropCSS', 'headerJSONVal', 'footerJSONVal']));
        expect(whenSaved).toHaveBeenCalledWith(call.jsonData);
        expect(notify).toHaveBeenCalledWith('Success', 'Page Configurations are saved successfully!', 'success');
        expect(closed).toHaveBeenCalled();
    });

    it('does not offer a save for a template that was active', async () => {
        const element = open({ templateInfo: { ...template, previouslyActive: true } });
        await flush();
        expect(find(element, 'lightning-button.save').disabled).toBe(true);
    });

    // As in the current designer: a number field without `step` takes whole numbers only, but margins and paddings are often fractions.
    it('lets every number field take decimals', () => {
        const html = fs.readFileSync(path.join(__dirname, '..', 'dxcPageSettings.html'), 'utf8');
        const numberFields = html.match(/<lightning-input\b[^>]*type="number"[^>]*>/g);
        expect(numberFields.length).toBeGreaterThan(30);
        expect(numberFields.filter(tag => !/step=/.test(tag))).toEqual([]);
    });
});
