import { createElement } from 'lwc';
import DxcTranslations from 'c/dxcTranslations';
import getAllUserLanguages from '@salesforce/apex/LanguageTranslatorClass.getAllUserLanguages';
import getCanvasTranslations from '@salesforce/apex/DxcCanvasController.getCanvasTranslations';
import saveCanvasTranslations from '@salesforce/apex/DxcCanvasController.saveCanvasTranslations';
import getFields from '@salesforce/apex/MergeFieldsClass.getFields';

jest.mock('@salesforce/apex/LanguageTranslatorClass.getAllUserLanguages', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.getCanvasTranslations', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.saveCanvasTranslations', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/MergeFieldsClass.getFields', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());
const find = (element, selector) => element.shadowRoot.querySelector(selector);

function open(properties = {}) {
    const element = createElement('c-dxc-translations', { is: DxcTranslations });
    Object.assign(element, { templateId: 'T1', relatedTo: 'Account', previewLanguage: 'en_US', sourceWords: ['Hello'] }, properties);
    document.body.appendChild(element);
    return element;
}

describe('c-dxc-translations', () => {
    beforeEach(() => {
        getAllUserLanguages.mockResolvedValue([
            { value: 'en_US', label: 'English' },
            { value: 'fr', label: 'French' }
        ]);
        getCanvasTranslations.mockResolvedValue([
            { id: 'a0T000000000001AAA', name: 'Goodbye', fieldValue: 'Goodbye', translatedValue: 'Au revoir' }
        ]);
        saveCanvasTranslations.mockResolvedValue([]);
        getFields.mockResolvedValue([{ name: 'Account name', apiName: 'Name', dataType: 'STRING' }]);
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('loads the selected language and combines saved words with tokens found in the template', async () => {
        const element = open();
        await flush();
        await flush();

        expect(getCanvasTranslations).toHaveBeenCalledWith({ templateId: 'T1', language: 'en_US' });
        expect(element.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(element.shadowRoot.textContent).toContain("The PDF uses the record's language");
        expect(find(element, 'lightning-input[data-field="fieldValue"]')).not.toBeNull();
    });

    it('deletes a saved word only when the translations are saved', async () => {
        const element = open({ sourceWords: [] });
        await flush();
        await flush();

        find(element, 'lightning-button-icon.delete-row').click();
        await flush();
        expect(element.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(0);
        expect(saveCanvasTranslations).not.toHaveBeenCalled();

        const save = find(element, 'lightning-button.save');
        expect(save.disabled).toBe(false);
        save.click();
        await flush();
        expect(JSON.parse(saveCanvasTranslations.mock.calls[0][0].rowsJson)).toEqual([{ id: 'a0T000000000001AAA', deleted: true }]);
    });

    it('reloads words for a changed language and saves edits against the same template', async () => {
        const element = open();
        await flush();
        await flush();

        const language = find(element, 'lightning-combobox.language');
        language.dispatchEvent(new CustomEvent('change', { detail: { value: 'fr' } }));
        await flush();
        expect(getCanvasTranslations).toHaveBeenLastCalledWith({ templateId: 'T1', language: 'fr' });

        const close = jest.fn();
        element.addEventListener('modalclose', close);
        find(element, 'lightning-button.save').click();
        await flush();
        expect(saveCanvasTranslations).toHaveBeenCalledWith({
            templateId: 'T1',
            language: 'fr',
            rowsJson: expect.stringContaining('"fieldValue":"Hello","translatedValue":""')
        });
        expect(close).toHaveBeenCalled();
    });

    it('offers fields for the template object and adds the selected API token', async () => {
        const element = open();
        await flush();
        await flush();
        find(element, 'lightning-button[title="Add a template merge-field token"]').click();
        await flush();
        expect(getFields).toHaveBeenCalledWith({ selectedObject: 'Account' });
        const field = find(element, 'lightning-combobox.field');
        field.dispatchEvent(new CustomEvent('change', { detail: { value: 'Name' } }));
        find(element, 'lightning-button[title="Add this merge-field token to the translation list"]').click();
        await flush();
        expect([...element.shadowRoot.querySelectorAll('tbody tr')]).toHaveLength(3);
    });

    it('imports quoted CSV values into the translation rows without saving them prematurely', async () => {
        const element = open();
        await flush();
        await flush();
        jest.spyOn(FileReader.prototype, 'readAsText').mockImplementation(function () {
            Object.defineProperty(this, 'result', {
                configurable: true,
                value: 'Name,Field Value,Translated Value\r\nHello,Hello,"Bonjour, cher ami"'
            });
            this.onload();
        });
        const input = find(element, '.toolbar lightning-input');
        expect(input).not.toBeNull();
        Object.defineProperty(input, 'files', { configurable: true, value: [new File(['csv'], 'words.csv', { type: 'text/csv' })] });
        input.dispatchEvent(new CustomEvent('change'));
        await flush();

        expect(element.shadowRoot.textContent).toContain('words.csv loaded');
        const importedRow = [...element.shadowRoot.querySelectorAll('tbody tr')].find(row =>
            row.querySelector('lightning-input[data-field="fieldValue"]').value === 'Hello'
        );
        expect(importedRow.querySelector('lightning-textarea[data-field="translatedValue"]').value).toBe('Bonjour, cher ami');
        expect(saveCanvasTranslations).not.toHaveBeenCalled();
    });

    it('imports the classic designer columns for the selected language only', async () => {
        const element = open();
        await flush();
        await flush();
        jest.spyOn(FileReader.prototype, 'readAsText').mockImplementation(function () {
            Object.defineProperty(this, 'result', {
                configurable: true,
                value: 'Name,DxCPQ__FieldValue__c,DxCPQ__Translated_Value__c,DxCPQ__Language__c\nHi,ZzClassic,Salut,en_US\nHi2,ZzOther,Hallo,de'
            });
            this.onload();
        });
        const input = find(element, '.toolbar lightning-input');
        Object.defineProperty(input, 'files', { configurable: true, value: [new File(['csv'], 'old.csv', { type: 'text/csv' })] });
        input.dispatchEvent(new CustomEvent('change'));
        await flush();

        const values = [...element.shadowRoot.querySelectorAll('lightning-input[data-field="fieldValue"]')].map(item => item.value);
        expect(values).toContain('ZzClassic');
        expect(values).not.toContain('ZzOther');
    });

    it('shows required and duplicate messages instead of silently blocking save, and keeps <<Word>> rows deduplicated', async () => {
        getCanvasTranslations.mockResolvedValue([
            { id: 'a0T000000000001AAA', name: 'ZZHELLO', fieldValue: 'Hello', translatedValue: 'Namaste & <b> "q"' }
        ]);
        const element = open({ sourceWords: ['ZZHELLO'] });
        await flush();
        await flush();

        // <<ZZHELLO>> matches saved row.name, so no second row should be appended.
        expect(element.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(1);
        expect(find(element, 'lightning-textarea[data-field="translatedValue"]').value).toBe('Namaste & <b> "q"');

        find(element, 'lightning-button.add-row').click();
        await flush();
        expect(find(element, 'lightning-button.save').disabled).toBe(false);
        expect(element.shadowRoot.textContent).toContain('Source value is required');

        find(element, 'lightning-button.save').click();
        await flush();
        expect(saveCanvasTranslations).not.toHaveBeenCalled();
        expect(find(element, '.slds-alert_error').textContent).toContain('Source value is required');

        const inputs = [...element.shadowRoot.querySelectorAll('lightning-input[data-field="fieldValue"]')];
        inputs[1].dispatchEvent(new CustomEvent('change', { detail: { value: 'Hello' } }));
        await flush();
        find(element, 'lightning-button.save').click();
        await flush();
        expect(saveCanvasTranslations).not.toHaveBeenCalled();
        expect(find(element, '.slds-alert_error').textContent).toContain('Duplicate Source value "Hello"');
    });
});
