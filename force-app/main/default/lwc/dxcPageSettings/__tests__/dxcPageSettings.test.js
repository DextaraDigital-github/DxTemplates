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

    it('saves a typed footer border weight', async () => {
        const element = open();
        await flush();
        const weight = [...element.shadowRoot.querySelectorAll('lightning-input[data-path="footer.borderWeight"]')].pop();
        weight.value = '3';
        weight.dispatchEvent(new CustomEvent('change'));
        find(element, 'lightning-button.save').click();
        await flush();
        const footer = JSON.parse(saveTemplateData.mock.calls[0][0].jsonData).footerProperties;
        expect(footer.borderWeight).toBe('3px');
        expect(footer.borderTop.startsWith('3px solid')).toBe(true);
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
        expect(numberFields.length).toBeGreaterThan(2);
        expect(numberFields.filter(tag => !/step=/.test(tag))).toEqual([]);
    });

    it('loads, edits, and saves Paper size and Orientation into pageSetup and disables them when active', async () => {
        const savedProps = JSON.stringify({
            pageSetup: { size: 'A3', orientation: 'Landscape' },
            pageMargins: { 'margin-left': '10px', 'margin-right': '10px', 'margin-top': '10px', 'margin-bottom': '10px', 'line-height': '1.2px' },
            footerProperties: { height: '80px', marginleft: '10px', marginright: '10px', margintop: '10px', marginbottom: '10px', paddingleft: '10px', paddingright: '10px', paddingtop: '10px', paddingbottom: '10px', borderWeight: '1px', borderOpacity: 1, borderColor: { value: '#000000' } },
            headerProperties: { firstPageHeaders: { height: '80px' }, normalHeaders: { height: '80px' } }
        });
        const element = open({ templateInfo: { ...template, pageProperties: savedProps } });
        await flush();

        const sizeCombo = find(element, 'lightning-combobox.page-size');
        const orientCombo = find(element, 'lightning-combobox.page-orientation');
        expect(sizeCombo).not.toBeNull();
        expect(orientCombo).not.toBeNull();
        expect(sizeCombo.value).toBe('A3');
        expect(orientCombo.value).toBe('Landscape');
        expect(sizeCombo.options.map(o => o.value)).toEqual(['A3', 'A4', 'A5', 'B4', 'B5', 'Letter', 'Legal', 'Ledger']);

        sizeCombo.dispatchEvent(new CustomEvent('change', { detail: { value: 'Letter' } }));
        orientCombo.dispatchEvent(new CustomEvent('change', { detail: { value: 'Portrait' } }));
        await flush();

        find(element, 'lightning-button.save').click();
        await flush();

        const saved = JSON.parse(saveTemplateData.mock.calls[0][0].jsonData);
        expect(saved.pageSetup).toEqual({ size: 'Letter', orientation: 'Portrait' });
        expect(Object.keys(saved)).toEqual(expect.arrayContaining(['pageMargins', 'headerProperties', 'footerProperties', 'pagePropCSS', 'headerJSONVal', 'footerJSONVal', 'pageSetup']));

        const locked = open({ templateInfo: { ...template, previouslyActive: true } });
        await flush();
        expect(find(locked, 'lightning-combobox.page-size').disabled).toBe(true);
        expect(find(locked, 'lightning-combobox.page-orientation').disabled).toBe(true);
    });

    const savedWith = async (properties, edit) => {
        const element = open({ templateInfo: { ...template, pageProperties: properties }, hasFirstHeader: true });
        await flush();
        edit(element);
        find(element, 'lightning-button.save').click();
        await flush();
        return JSON.parse(saveTemplateData.mock.calls.pop()[0].jsonData);
    };
    const change = (element, path, part, value) => {
        const field = find(element, `[data-path="${path}"][data-part="${part}"]`);
        field.dispatchEvent(new CustomEvent('change', { detail: { value } }));
    };

    it('changes the units of the first page header top margin and padding', async () => {
        const json = await savedWith(null, element => {
            change(element, 'firstHeader.margins.topMargin', 'unit', 'mm');
            change(element, 'firstHeader.paddings.topPadding', 'unit', 'cm');
        });
        expect(json.headerProperties.firstPageHeaders.margintop).toBe('0mm');
        expect(json.headerProperties.firstPageHeaders.paddingtop).toBe('0cm');
    });

    it('prints a chosen line spacing, keeps it when reopened and adds none when not chosen', async () => {
        const plain = await savedWith(null, () => {});
        expect(JSON.stringify(plain)).not.toMatch(/line-spacing|lineSpacing|line-height: /);

        const json = await savedWith(null, element => {
            change(element, 'page.lineSpacing', 'plain', '1.5');
            change(element, 'header.lineSpacing', 'plain', '1.15');
            change(element, 'footer.lineSpacing', 'plain', '2');
        });
        expect(json.pageMargins['line-spacing']).toBe('1.5');
        expect(json.headerJSONVal.header_left).toMatch(/line-height: 1\.15; \}$/);
        expect(json.headerJSONVal.first_header_left).not.toContain('line-height');
        expect(json.footerJSONVal.footer_right).toMatch(/line-height: 2; \}$/);

        const again = await savedWith(JSON.stringify(json), () => {});
        expect(again.pageMargins['line-spacing']).toBe('1.5');
        expect(again.footerJSONVal.footer_right.match(/line-height/g)).toHaveLength(1);
    });

    it('does not save a colour that is not one, a negative height or a huge line', async () => {
        const json = await savedWith(null, element => {
            change(element, 'footer.borderColor', 'text', 'notacol');
            change(element, 'footer.borderWeight', 'value', '999999');
            change(element, 'footer.height', 'value', '-50');
        });
        expect(json.footerProperties.borderTop).toBe('20px solid #000000');
        expect(json.footerProperties.height).toBe('0px');
    });

    it('turns a saved "inch" into the unit the PDF understands', async () => {
        const first = await savedWith(null, () => {});
        first.pageMargins['margin-right'] = '2inch';
        const json = await savedWith(JSON.stringify(first), () => {});
        expect(json.pageMargins['margin-right']).toBe('2in');
    });

    it('explains why page settings are disabled when the template is or was active', async () => {
        const activeEl = open({ templateInfo: { ...template, active: true, previouslyActive: true } });
        await flush();
        expect(activeEl.shadowRoot.textContent).toContain('This template is active, so page settings cannot be changed. Make a new version with Save as.');

        const prevEl = open({ templateInfo: { ...template, active: false, previouslyActive: true } });
        await flush();
        expect(prevEl.shadowRoot.textContent).toContain('This template was active, so page settings cannot be changed. Make a new version with Save as.');
    });

    it('clamps negative page margins to 0 while allowing negative header/footer inner margins', async () => {
        const json = await savedWith(null, element => {
            change(element, 'page.bottomMargin', 'value', '-50');
            change(element, 'page.topMargin', 'value', '-10');
            change(element, 'header.margins.topMargin', 'value', '-15');
        });
        expect(json.pageMargins['margin-bottom']).toBe('0px');
        expect(json.pageMargins['margin-top']).toBe('0px');
        expect(json.headerProperties.normalHeaders.margintop).toBe('-15px');
    });
});
