import LightningPrompt from 'lightning/prompt';
import { createElement } from 'lwc';
import TemplateHeaderType from 'c/templateHeaderType';
import getContentVersions from '@salesforce/apex/FooterClass.getContentVersions';
import { loadCustomFamilies } from 'c/dxFontList';

jest.mock('c/dxFontList', () => ({ loadCustomFamilies: jest.fn(() => Promise.resolve([])) }));

jest.mock('c/dxClipboard', () => ({ copyText: jest.fn() }));
jest.mock('lightning/platformShowToastEvent', () => ({
    ShowToastEvent: class extends CustomEvent {
        constructor(detail) {
            super('lightning__showtoast', { detail, bubbles: true, composed: true, cancelable: true });
        }
    }
}), { virtual: true });
jest.mock('@salesforce/apex/FooterClass.getContentVersions', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/FooterClass.getSearchedContentVersions', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxCurrencyController.getActiveCurrencies', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });

// Microtasks only, so it also works while timers are faked.
const flush = async () => {
    for (let i = 0; i < 15; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

function mount(props = {}) {
    const element = createElement('c-template-header-type', { is: TemplateHeaderType });
    Object.assign(element, {
        indexvar: 0, editorcontent: '<p>Start </p>', objectName: 'Account', headerAlign: 'Left',
        documenttemplaterecord: { Id: 'a00TEMPLATE', DxCPQ__Related_To_Type__c: 'Account' }, ...props
    });
    document.body.appendChild(element);
    return element;
}

const richText = element => element.shadowRoot.querySelector('lightning-input-rich-text');
const toolbarButton = (element, label) => [...element.shadowRoot.querySelectorAll('lightning-rich-text-toolbar-button')].find(b => b.iconAlternativeText === label);
const fontOptions = element => [...element.shadowRoot.querySelectorAll('select[name="font"] option')].map(o => ({ label: o.textContent.trim(), value: o.value }));

function listen(element) {
    const seen = [];
    element.addEventListener('saverichtextheader', e => seen.push(e.detail));
    return seen;
}

describe('c-template-header-type', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllTimers();
        jest.useRealTimers();
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it('shows the saved text and the alignment label of its column', async () => {
        const element = mount();
        await flush();

        expect(richText(element).value).toBe('<p>Start </p>');
        expect(element.shadowRoot.textContent).toContain('Left');
    });

    it('tells the header which column changed and what it now says', async () => {
        const element = mount({ indexvar: 2 });
        const seen = listen(element);
        await flush();

        richText(element).dispatchEvent(new CustomEvent('change', { detail: { value: '<p>New text</p>' } }));

        expect(seen).toHaveLength(1);
        expect(seen[0]).toMatchObject({ value: '<p>New text</p>', indexvar: 2 });
    });

    // The editor only accepts its own font names (it silently ignores "courier, monospace"), so the dropdown gives it
    // `courier` ...
    it('gives the editor the font name it accepts for Courier', async () => {
        const element = mount();
        await flush();

        expect(fontOptions(element).find(o => o.label === 'Courier').value).toBe('courier');
    });

    it('includes custom font families from dxFontList in the font dropdown', async () => {
        loadCustomFamilies.mockResolvedValueOnce(['Roboto']);
        const element = mount();
        await flush();

        expect(fontOptions(element)).toContainEqual({ label: 'Roboto', value: 'custom:Roboto' });
    });

    // ... and the PDF engine prints a lone `courier` in Times (same defect as Table D11, Context C-D1, Related Objects
    // R-D1), so the text goes to the header with the printable stack.
    it('sends Courier text with a font stack that the PDF can print', async () => {
        const element = mount();
        const seen = listen(element);
        await flush();

        richText(element).dispatchEvent(new CustomEvent('change', { detail: { value: '<p><span style="font-family: courier;">Page</span></p>' } }));

        expect(seen[0].value).toBe('<p><span style="font-family: courier, monospace;">Page</span></p>');
    });

    // Two spaces in a row collapse to one in the PDF unless they are saved as &nbsp;; the conversion was applied to a
    // local copy after the event had already been sent, so the saved text never had it.
    it('sends two spaces in a row as non-breaking spaces', async () => {
        const element = mount();
        const seen = listen(element);
        await flush();

        richText(element).dispatchEvent(new CustomEvent('change', { detail: { value: '<p>Page  1</p>' } }));

        expect(seen[0].value).toBe('<p>Page&nbsp;&nbsp;1</p>');
    });

    // Inserting a merge field changed the text in the editor but did not tell the header, so the field was lost
    // unless the user typed something afterwards.
    it('tells the header when a merge field is inserted', async () => {
        const element = mount();
        const seen = listen(element);
        await flush();
        toolbarButton(element, 'Add Merge Field').click();
        await flush();
        element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp').getMergeField = () => 'Name';

        [...element.shadowRoot.querySelectorAll('lightning-button')].find(b => b.label === 'Insert').click();
        await flush();

        expect(seen).toHaveLength(1);
        expect(seen[0].value).toBe('<p>Start </p>{!Account.Name}');
    });

    it('tells the header when a picture is chosen', async () => {
        const element = mount();
        const seen = listen(element);
        getContentVersions.emit([{ Id: '068IMAGE', Title: 'Logo' }]);
        await flush();
        toolbarButton(element, 'Add Image').click();
        await flush();

        element.shadowRoot.querySelector('div[data-id="068IMAGE"]').click();
        await flush();

        expect(seen).toHaveLength(1);
        expect(seen[0].value).toContain('<img src="/sfc/servlet.shepherd/version/download/068IMAGE"');
    });

    it('inserts a currency symbol at saved caret keeping formatting, appends without caret, and does nothing when disabled', async () => {
        const element = mount({ editorcontent: '<p><b>Price 100</b></p>' });
        const seen = listen(element);
        await flush();

        const currencyBtn = toolbarButton(element, 'Insert currency symbol');
        expect(currencyBtn).toBeDefined();
        expect(currencyBtn.title).toBe('Insert currency symbol');

        const editor = richText(element);
        editor.focus = jest.fn();
        editor.insertTextAtCursor = jest.fn(mark => {
            editor.value = `<p><b>Price ${mark}100</b></p>`;
        });
        const savedRange = { collapsed: true, startContainer: { isConnected: true }, toString: () => '' };
        window.getSelection = jest.fn(() => ({
            rangeCount: 1,
            getRangeAt: () => ({ cloneRange: () => savedRange }),
            removeAllRanges: jest.fn(),
            addRange: jest.fn()
        }));

        editor.dispatchEvent(new CustomEvent('mouseup'));
        currencyBtn.click();
        await flush();

        const picker = element.shadowRoot.querySelector('c-dx-currency-picker');
        expect(picker.isOpen).toBe(true);
        picker.shadowRoot.querySelector('.symbol-tile[data-symbol="₹"]').click();

        jest.advanceTimersByTime(400);
        await flush();
        for (let i = 0; i < 3; i++) {
            jest.advanceTimersByTime(50);
            // eslint-disable-next-line no-await-in-loop
            await flush();
        }

        expect(seen[0].value).toBe('<p><b>Price ₹100</b></p>');

        // Append at end when no caret exists
        currencyBtn.click();
        await flush();
        picker.shadowRoot.querySelector('.symbol-tile[data-symbol="€"]').click();
        await flush();
        expect(seen[1].value).toBe('<p><b>Price ₹100</b></p>€');

        // Disabled state does nothing
        element.handleActivateTemplate(true);
        await flush();
        expect(currencyBtn.disabled).toBe(true);
        currencyBtn.click();
        await flush();
        expect(picker.isOpen).toBe(false);
        picker.dispatchEvent(new CustomEvent('select', { detail: { symbol: '$' } }));
        await flush();
        expect(seen).toHaveLength(2);
    });
});

describe('c-template-header-type toolbar', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('offers one font box and switches off the built-in font and picture buttons', async () => {
        const element = mount();
        await flush();

        expect(element.shadowRoot.querySelectorAll('select[name="font"]')).toHaveLength(1);
        expect(richText(element).disabledCategories).toBe('FORMAT_FONT,INSERT_CONTENT');
        expect(fontOptions(element).map(o => o.label)).toEqual(['Font', 'Arial', 'Times New Roman', 'Courier']);
        expect(toolbarButton(element, 'Add Image')).toBeTruthy();
        expect(toolbarButton(element, 'Add Link')).toBeTruthy();
    });

    it('applies the chosen size and resets the box', async () => {
        const element = mount();
        await flush();
        const editor = richText(element);
        editor.setFormat = jest.fn();
        const size = element.shadowRoot.querySelector('select[name="size"]');

        size.value = '18';
        size.dispatchEvent(new CustomEvent('change'));
        expect(editor.setFormat).toHaveBeenCalledWith({ size: 18 });

        expect(size.value).toBe('');
    });

    it('adds the typed web address as a link', async () => {
        const element = mount();
        await flush();
        const editor = richText(element);
        editor.setFormat = jest.fn();
        const selected = { collapsed: false, startContainer: { isConnected: true }, toString: () => 'click here' };
        window.getSelection = jest.fn(() => ({ rangeCount: 1, getRangeAt: () => ({ cloneRange: () => selected }), removeAllRanges: jest.fn(), addRange: jest.fn() }));
        LightningPrompt.open = jest.fn().mockResolvedValue(' example.com/a ');

        toolbarButton(element, 'Add Link').click();
        await new Promise(resolve => setTimeout(resolve, 1500));
        await flush();

        expect(editor.setFormat).toHaveBeenCalledWith({ link: 'https://example.com/a' });
    });

    it('warns without opening the link prompt when nothing is selected', async () => {
        const element = mount();
        await flush();
        const toasts = [];
        element.addEventListener('lightning__showtoast', e => toasts.push(e.detail));
        LightningPrompt.open = jest.fn();
        window.getSelection = jest.fn(() => ({ rangeCount: 0 }));

        toolbarButton(element, 'Add Link').click();
        await flush();

        expect(LightningPrompt.open).not.toHaveBeenCalled();
        expect(toasts[0]).toMatchObject({ title: 'Select text first', variant: 'warning' });
    });

    it('keeps the merge field dialog open with a message when Insert has no field selected', async () => {
        const element = mount();
        await flush();
        toolbarButton(element, 'Add Merge Field').click();
        await flush();
        element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp').getMergeField = () => undefined;

        [...element.shadowRoot.querySelectorAll('lightning-button')].find(b => b.label === 'Insert').click();
        await flush();

        expect(element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp')).toBeTruthy();
        expect(element.shadowRoot.textContent).toContain('Choose a field first.');
    });

    it('keeps multicurrency symbols unchanged when saving header text', async () => {
        const element = mount({ indexvar: 1 });
        const seen = listen(element);
        await flush();
        const symbols = '<p>Total: ₹500 €100 £50 $25 ¢9 ¥1000 ₺8 ₽7 ₿1 ⃀2 ฿3 ៛4 ؋5 ﷼6 ৲7 ৳8 ֏9</p>';

        richText(element).dispatchEvent(new CustomEvent('change', { detail: { value: symbols } }));

        expect(seen).toHaveLength(1);
        expect(seen[0]).toMatchObject({ value: symbols, indexvar: 1 });
    });
});
