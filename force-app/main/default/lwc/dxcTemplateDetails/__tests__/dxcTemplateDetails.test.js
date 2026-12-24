// The Template details dialog: it shows the template's own properties right away (no second screen), plus read-only version info and the version switcher.
// Properties: : name, description, currency settings, and where the values come from at generation (an Apex class or an autolaunched
// Flow). Name and description are saved by the record form (as in the current designer); the class or Flow by the designer's Apex updateTemplateDetails; currency by DxCurrencyController.saveSettings.
import { createElement } from 'lwc';
import DxcTemplateDetails from 'c/dxcTemplateDetails';
import updateTemplateDetails from '@salesforce/apex/SaveDocumentTemplate.updateTemplateDetails';
import getSettings from '@salesforce/apex/DxCurrencyController.getSettings';
import saveSettings from '@salesforce/apex/DxCurrencyController.saveSettings';
import getActiveCurrencies from '@salesforce/apex/DxCurrencyController.getActiveCurrencies';
import { formatCurrencyExample, prefixForStyle } from '../currencyExample';

jest.mock('@salesforce/apex/SaveDocumentTemplate.updateTemplateDetails', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxCurrencyController.getSettings', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxCurrencyController.saveSettings', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxCurrencyController.getActiveCurrencies', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('c/dxApexCache', () => ({
    getClassNames: jest.fn(() => Promise.resolve({ C1: 'MyHandler', C2: 'OtherHandler' })),
    getFlowNames: jest.fn(() => Promise.resolve({ F1: 'Quote values' }))
}), { virtual: true });

const flush = () => Array.from({ length: 6 }).reduce(p => p.then(() => Promise.resolve()), Promise.resolve());
const template = { id: 'T1', name: 'Grant', relatedTo: 'Account', active: false, previouslyActive: false, classId: null, flowId: null };
const defaultSettings = {
    settingsJson: '',
    multiCurrency: false,
    fieldOptions: [
        { label: 'Currency Code (Currency__c)', value: 'Currency__c' },
        { label: 'Account: Currency (Account.Currency__c)', value: 'Account.Currency__c' }
    ],
    currencyOptions: [
        { label: 'USD - US Dollar', value: 'USD' },
        { label: 'CAD - Canadian Dollar', value: 'CAD' },
        { label: 'EUR - Euro', value: 'EUR' },
        { label: 'JPY - Japanese Yen', value: 'JPY' },
        { label: 'CHF - Swiss Franc', value: 'CHF' }
    ]
};

function open(properties) {
    const element = createElement('c-dxc-template-details', { is: DxcTemplateDetails });
    Object.assign(element, { templateInfo: template, whenChanged: jest.fn() }, properties);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const choose = (element, selector, value) => find(element, selector).dispatchEvent(new CustomEvent('change', { detail: { value } }));
const submitted = (element, fields) => find(element, 'lightning-record-edit-form').dispatchEvent(new CustomEvent('success', { detail: { id: 'T1', fields } }));

describe('c-dxc-template-details', () => {
    it('shows the properties form directly with the template name as title, and no action buttons', async () => {
        const element = open({ templateInfo: { ...template, versionNumber: 2, hasWatermark: true }, versions: [{ id: 'T1', label: 'Version 2 · shown' }, { id: 'T0', label: 'Version 1 (active)' }] });
        await flush();
        expect(find(element, 'lightning-modal-header').label).toBe('Grant');
        expect(find(element, 'lightning-input.name').value).toBe('Grant');
        const fieldNames = [...element.shadowRoot.querySelectorAll('lightning-input-field')].map(f => f.fieldName);
        expect(fieldNames).toEqual(['DxCPQ__Related_To_Type__c', 'DxCPQ__Description__c']);
        expect(find(element, 'lightning-button.save')).not.toBeNull();
        for (const cls of ['properties', 'page-settings', 'watermark', 'clone', 'activate', 'delete']) {
            expect(find(element, 'lightning-button.' + cls)).toBeNull();
        }
        const text = element.shadowRoot.textContent;
        expect(text).toContain('v2 · Draft');
        expect(text).toContain('Watermark');
        expect(find(element, '.watermark') === null).toBe(true);
    });

    it('shows Active in the version and status line', async () => {
        const element = open({ templateInfo: { ...template, versionNumber: 3, active: true, previouslyActive: true } });
        await flush();
        expect(element.shadowRoot.textContent).toContain('v3 · Active');
        expect(find(element, 'lightning-button.save')).toBeNull();
    });

    it('calls whenSelectVersion when a version button is clicked and closes', async () => {
        const whenSelectVersion = jest.fn();
        const element = open({ whenSelectVersion, versions: [{ id: 'T1', label: 'Version 2 · shown' }, { id: 'T0', label: 'Version 1' }] });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        const btn = [...element.shadowRoot.querySelectorAll('lightning-button.version')].find(b => b.dataset.id === 'T0');
        expect(btn.title).toBe('Version 1');
        btn.click();
        await flush();
        expect(whenSelectVersion).toHaveBeenCalledWith('T0');
        expect(closed).toHaveBeenCalledTimes(1);
    });

    it('hides the Versions row when there are none and Close discards without saving', async () => {
        const element = open();
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        expect(find(element, '[data-section="versions"]')).toBeNull();
        choose(element, 'lightning-input.name', 'Changed');
        find(element, 'lightning-button.close').click();
        await flush();
        expect(closed).toHaveBeenCalledTimes(1);
        expect(updateTemplateDetails).not.toHaveBeenCalled();
        expect(saveSettings).not.toHaveBeenCalled();
    });

    beforeEach(() => {
        updateTemplateDetails.mockResolvedValue(undefined);
        getSettings.mockResolvedValue({ ...defaultSettings });
        saveSettings.mockResolvedValue(undefined);
        getActiveCurrencies.mockResolvedValue({ isMultiCurrency: false, currencies: [] });
    });
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('starts with the way values are supplied today', async () => {
        const element = open({ templateInfo: { ...template, classId: 'C2' } });
        await flush();
        expect(find(element, 'lightning-radio-group.process').value).toBe('class');
        expect(find(element, 'lightning-combobox.class').value).toBe('C2');
        expect(find(element, 'lightning-combobox.class').options).toEqual([{ label: 'MyHandler', value: 'C1' }, { label: 'OtherHandler', value: 'C2' }]);
        expect(find(element, 'lightning-combobox.flow')).toBeNull();
    });

    it('offers no class or Flow when the template has none', async () => {
        const element = open();
        await flush();
        expect(find(element, 'lightning-radio-group.process').value).toBe('none');
        expect(find(element, 'lightning-combobox.class')).toBeNull();
        expect(find(element, 'lightning-combobox.flow')).toBeNull();
    });

    it('switches from a class to a Flow: the class is cleared, as the designer does', async () => {
        const whenChanged = jest.fn();
        const element = open({ templateInfo: { ...template, classId: 'C1' }, whenChanged });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        choose(element, 'lightning-radio-group.process', 'flow');
        await flush();
        choose(element, 'lightning-combobox.flow', 'F1');
        submitted(element, { Name: { value: 'Grant' } });
        await flush();
        expect(updateTemplateDetails).toHaveBeenCalledWith({ templateData: { classId: ' ', flowId: 'F1' }, idval: 'T1' });
        expect(saveSettings).not.toHaveBeenCalled();
        expect(whenChanged).toHaveBeenCalledTimes(1);
        expect(closed).toHaveBeenCalled();
    });

    it('keeps Escape inside the comboboxes so it cannot close the dialog and lose the edits (NB-DET-017)', async () => {
        getSettings.mockResolvedValue(defaultSettings);
        const element = open({});
        await flush();
        choose(element, 'lightning-radio-group.process', 'class');
        await flush();
        const escapeOn = selector => {
            const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true });
            const reachedModal = jest.fn();
            element.shadowRoot.addEventListener('keydown', reachedModal);
            find(element, selector).dispatchEvent(event);
            element.shadowRoot.removeEventListener('keydown', reachedModal);
            return reachedModal;
        };
        expect(escapeOn('lightning-combobox.class')).not.toHaveBeenCalled();
        expect(escapeOn('lightning-combobox.currency-field')).not.toHaveBeenCalled();
        expect(escapeOn('lightning-combobox.currency-fallback')).not.toHaveBeenCalled();
        choose(element, 'lightning-radio-group.process', 'flow');
        await flush();
        expect(escapeOn('lightning-combobox.flow')).not.toHaveBeenCalled();
    });

    it('saves the currency style after the process radios were toggled Apex, Flow, None', async () => {
        getSettings.mockResolvedValue(defaultSettings);
        saveSettings.mockResolvedValue();
        const element = open({});
        await flush();
        choose(element, 'lightning-radio-group.currency-style', 'country');
        for (const value of ['class', 'flow', 'none']) {
            choose(element, 'lightning-radio-group.process', value);
            await flush();
        }
        submitted(element, { Name: { value: 'Grant' } });
        await flush();
        expect(updateTemplateDetails).not.toHaveBeenCalled();
        expect(saveSettings).toHaveBeenCalledWith({ templateId: 'T1', settingsJson: JSON.stringify({ field: '', fallback: '', style: 'country' }) });
    });
    it('clears both when none is chosen', async () => {
        const element = open({ templateInfo: { ...template, flowId: 'F1' } });
        await flush();
        choose(element, 'lightning-radio-group.process', 'none');
        await flush();
        submitted(element, {});
        await flush();
        expect(updateTemplateDetails).toHaveBeenCalledWith({ templateData: { classId: ' ', flowId: ' ' }, idval: 'T1' });
    });

    it('does not touch the class, Flow, or currency settings when only the name changed', async () => {
        const whenChanged = jest.fn();
        const element = open({ whenChanged });
        await flush();
        submitted(element, { Name: { value: 'New name' } });
        await flush();
        expect(updateTemplateDetails).not.toHaveBeenCalled();
        expect(saveSettings).not.toHaveBeenCalled();
        expect(whenChanged).toHaveBeenCalledTimes(1);
    });

    it('keeps Save, the version details and the version links in the footer', async () => {
        const element = open({ versions: [{ id: 'T1', label: 'Version 1 · shown' }] });
        await flush();
        const footer = find(element, 'lightning-modal-footer');
        for (const selector of ['lightning-button.save', 'lightning-button.close', '[data-section="details"]', '[data-section="versions"]']) {
            expect(footer.querySelector(selector)).not.toBeNull();
        }
        const buttons = [...footer.querySelectorAll('.footer-actions lightning-button')].map(b => b.label);
        expect(buttons).toEqual(['Save', 'Close']);
    });

    it('submits the form from the footer Save by pressing the submit button inside it', async () => {
        const element = open();
        await flush();
        const inner = find(element, 'lightning-record-edit-form lightning-button.form-submit');
        expect(inner.type).toBe('submit');
        inner.click = jest.fn();
        find(element, 'lightning-button.save').click();
        expect(inner.click).toHaveBeenCalledTimes(1);
    });

    it('is read only for a template that was active', async () => {
        const element = open({ templateInfo: { ...template, previouslyActive: true, classId: 'C1' } });
        await flush();
        expect(element.shadowRoot.textContent).toContain('This template was active, so it cannot be changed. Make a new version with Save as.');
        expect(find(element, 'lightning-radio-group.process').disabled).toBe(true);
        expect(find(element, 'lightning-combobox.class').disabled).toBe(true);
        expect(find(element, 'lightning-combobox.currency-field').disabled).toBe(true);
        expect(find(element, 'lightning-combobox.currency-fallback').disabled).toBe(true);
        expect(find(element, 'lightning-radio-group.currency-style').disabled).toBe(true);
        expect(find(element, 'lightning-button.save')).toBeNull();
        expect(find(element, 'lightning-button.form-submit')).toBeNull();
    });

    it('says "is active" when the template is currently active', async () => {
        const element = open({ templateInfo: { ...template, active: true, previouslyActive: true } });
        await flush();
        expect(element.shadowRoot.textContent).toContain('This template is active, so it cannot be changed. Make a new version with Save as.');
    });

    it('shows live character counter, enforces maxlength 80, and submits edited Name', async () => {
        const element = open();
        await flush();

        const nameInput = find(element, 'lightning-input.name');
        expect(Number(nameInput.maxLength)).toBe(80);
        expect(find(element, '.name-count').textContent.trim()).toBe('5 / 80');

        const form = find(element, 'lightning-record-edit-form');
        form.submit = jest.fn();

        choose(element, 'lightning-input.name', 'a'.repeat(81));
        await flush();
        expect(find(element, '.name-count').textContent.trim()).toBe('81 / 80');
        form.dispatchEvent(new CustomEvent('submit', { detail: { fields: { DxCPQ__Description__c: 'Desc' } }, cancelable: true }));
        await flush();
        expect(element.shadowRoot.textContent).toContain('Template name must be 80 characters or fewer.');
        expect(form.submit).not.toHaveBeenCalled();

        choose(element, 'lightning-input.name', 'Updated Grant');
        await flush();
        expect(find(element, '.name-count').textContent.trim()).toBe('13 / 80');
        form.dispatchEvent(new CustomEvent('submit', { detail: { fields: { DxCPQ__Description__c: 'Desc' } }, cancelable: true }));
        await flush();
        expect(form.submit).toHaveBeenCalledWith({ DxCPQ__Description__c: 'Desc', Name: 'Updated Grant' });
    });

    it('renders Currency block with None/Org currency defaults, help text, Symbol style, and live example', async () => {
        const element = open();
        await flush();

        expect(getSettings).toHaveBeenCalledWith({ templateId: 'T1' });
        const fieldBox = find(element, 'lightning-combobox.currency-field');
        const fallbackBox = find(element, 'lightning-combobox.currency-fallback');
        const styleGroup = find(element, 'lightning-radio-group.currency-style');

        expect(fieldBox.label).toBe('Take it from this field');
        expect(fieldBox.value).toBe('');
        expect(fieldBox.options[0]).toEqual({ label: 'None', value: '' });
        expect(fieldBox.options.slice(1)).toEqual(defaultSettings.fieldOptions);
        expect(fieldBox.fieldLevelHelp).toBeTruthy();

        expect(fallbackBox.label).toBe('If the field is empty');
        expect(fallbackBox.value).toBe('');
        expect(fallbackBox.options[0]).toEqual({ label: 'Org currency', value: '' });
        expect(fallbackBox.options.slice(1)).toEqual(defaultSettings.currencyOptions);
        expect(fallbackBox.fieldLevelHelp).toBeTruthy();

        expect(styleGroup.label).toBe('Show currency as');
        expect(styleGroup.value).toBe('symbol');
        expect(styleGroup.options).toEqual([
            { label: 'Symbol', value: 'symbol' },
            { label: 'Code', value: 'code' },
            { label: 'Symbol with country', value: 'country' }
        ]);

        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: $1,250.00');
    });

    it('loads existing currency settings and updates the live example for style, country prefix, zero-decimal, and unknown symbol', async () => {
        getSettings.mockResolvedValue({
            ...defaultSettings,
            settingsJson: JSON.stringify({ field: 'Account.Currency__c', fallback: 'CAD', style: 'code' })
        });
        const element = open();
        await flush();

        expect(find(element, 'lightning-combobox.currency-field').value).toBe('Account.Currency__c');
        expect(find(element, 'lightning-combobox.currency-fallback').value).toBe('CAD');
        expect(find(element, 'lightning-radio-group.currency-style').value).toBe('code');
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: CAD 1,250.00');

        choose(element, 'lightning-radio-group.currency-style', 'country');
        await flush();
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: C$1,250.00');

        choose(element, 'lightning-radio-group.currency-style', 'symbol');
        await flush();
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: $1,250.00');

        choose(element, 'lightning-combobox.currency-fallback', 'JPY');
        await flush();
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: ¥1,250');

        choose(element, 'lightning-radio-group.currency-style', 'country');
        await flush();
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: JP¥1,250');

        choose(element, 'lightning-combobox.currency-fallback', 'EUR');
        await flush();
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: €1,250.00');

        choose(element, 'lightning-combobox.currency-fallback', 'CHF');
        choose(element, 'lightning-radio-group.currency-style', 'symbol');
        await flush();
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: CHF 1,250.00');
    });

    it('saves changed currency settings when the dialog saves', async () => {
        const whenChanged = jest.fn();
        const element = open({ whenChanged });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();

        choose(element, 'lightning-combobox.currency-field', 'Currency__c');
        choose(element, 'lightning-combobox.currency-fallback', 'CAD');
        choose(element, 'lightning-radio-group.currency-style', 'country');
        await flush();

        submitted(element, {});
        await flush();

        expect(saveSettings).toHaveBeenCalledWith({
            templateId: 'T1',
            settingsJson: JSON.stringify({ field: 'Currency__c', fallback: 'CAD', style: 'country' })
        });
        expect(whenChanged).toHaveBeenCalledTimes(1);
        expect(closed).toHaveBeenCalled();
    });

    it('still calls saveSettings when existing settings are cleared to empty field, empty fallback, and symbol style', async () => {
        getSettings.mockResolvedValue({
            ...defaultSettings,
            settingsJson: JSON.stringify({ field: 'Currency__c', fallback: 'CAD', style: 'code' })
        });
        const element = open();
        await flush();

        choose(element, 'lightning-combobox.currency-field', '');
        choose(element, 'lightning-combobox.currency-fallback', '');
        choose(element, 'lightning-radio-group.currency-style', 'symbol');
        await flush();

        submitted(element, {});
        await flush();

        expect(saveSettings).toHaveBeenCalledWith({
            templateId: 'T1',
            settingsJson: JSON.stringify({ field: '', fallback: '', style: 'symbol' })
        });
    });

    it('replaces the two comboboxes with the multi-currency note and still saves style changes', async () => {
        getSettings.mockResolvedValue({
            settingsJson: '',
            multiCurrency: true,
            fieldOptions: [],
            currencyOptions: defaultSettings.currencyOptions
        });
        getActiveCurrencies.mockResolvedValue({
            isMultiCurrency: true,
            currencies: [{ isoCode: 'EUR', isCorporate: true }]
        });
        const element = open();
        await flush();

        expect(find(element, 'lightning-combobox.currency-field')).toBeNull();
        expect(find(element, 'lightning-combobox.currency-fallback')).toBeNull();
        expect(find(element, '.currency-multi-note').textContent.trim()).toBe("Each record's own currency is used");
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: €1,250.00');

        choose(element, 'lightning-radio-group.currency-style', 'code');
        await flush();
        expect(find(element, '.currency-example').textContent.trim()).toBe('Example: EUR 1,250.00');

        submitted(element, {});
        await flush();

        expect(saveSettings).toHaveBeenCalledWith({
            templateId: 'T1',
            settingsJson: JSON.stringify({ field: '', fallback: '', style: 'code' })
        });
    });

    it('shows server errors from getSettings and saveSettings in the existing error area', async () => {
        getSettings.mockRejectedValueOnce({ body: { message: 'Unable to load currency settings.' } });
        const failedLoad = open();
        await flush();

        expect(find(failedLoad, '.slds-alert_error').textContent).toContain('Unable to load currency settings.');
        expect(find(failedLoad, 'lightning-combobox.currency-field').disabled).toBe(true);
        expect(find(failedLoad, 'lightning-radio-group.currency-style').disabled).toBe(true);

        getSettings.mockResolvedValue({ ...defaultSettings });
        saveSettings.mockRejectedValueOnce({ body: { message: 'Active templates cannot be edited.' } });
        const whenChanged = jest.fn();
        const failedSave = open({ whenChanged });
        const closed = jest.fn();
        failedSave.addEventListener('modalclose', closed);
        await flush();

        choose(failedSave, 'lightning-radio-group.currency-style', 'code');
        await flush();
        submitted(failedSave, {});
        await flush();

        expect(find(failedSave, '.slds-alert_error').textContent).toContain('Active templates cannot be edited.');
        expect(whenChanged).not.toHaveBeenCalled();
        expect(closed).not.toHaveBeenCalled();
    });

    it('matches DxCurrencyFormat.prefixForStyle and zero-decimal rules in currencyExample helpers', () => {
        expect(prefixForStyle('USD', 'symbol')).toBe('$');
        expect(prefixForStyle('CAD', 'symbol')).toBe('$');
        expect(prefixForStyle('CNY', 'symbol')).toBe('¥');
        expect(prefixForStyle('RUB', 'symbol')).toBe('₽');
        expect(prefixForStyle('UAH', 'symbol')).toBe('₴');
        expect(prefixForStyle('AMD', 'symbol')).toBe('֏');
        expect(prefixForStyle('AZN', 'symbol')).toBe('₼');
        expect(prefixForStyle('BDT', 'symbol')).toBe('৳');
        expect(prefixForStyle('KHR', 'symbol')).toBe('៛');
        expect(prefixForStyle('LAK', 'symbol')).toBe('₭');
        expect(prefixForStyle('PYG', 'symbol')).toBe('₲');
        expect(prefixForStyle('GHS', 'symbol')).toBe('₵');
        expect(prefixForStyle('CRC', 'symbol')).toBe('₡');
        expect(prefixForStyle('XAF', 'symbol')).toBe('XAF ');
        expect(prefixForStyle('USD', 'country')).toBe('US$');
        expect(prefixForStyle('CNY', 'country')).toBe('CN¥');
        expect(prefixForStyle('JPY', 'country')).toBe('JP¥');
        expect(prefixForStyle('eur', ' CODE ')).toBe('EUR ');
        expect(prefixForStyle('', 'symbol')).toBe('');

        expect(formatCurrencyExample('PYG', 'symbol', 1250)).toBe('₲1,250');
        expect(formatCurrencyExample('XOF', 'symbol', 1250)).toBe('XOF 1,250');
        expect(formatCurrencyExample('BHD', 'symbol', 1250)).toBe('BHD 1,250.00');
    });
});
