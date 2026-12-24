import { createElement } from 'lwc';
import DxcTemplateHome from 'c/dxcTemplateHome';
import getCurrentTemplates from '@salesforce/apex/DxcCanvasController.getCurrentTemplates';
import getCanvas from '@salesforce/apex/DxcCanvasController.getCanvas';
import getRelatedToChoices from '@salesforce/apex/DxcCanvasController.getRelatedToChoices';
import deleteTemplate from '@salesforce/apex/SaveDocumentTemplate.deleteTemplate';
import exportData from '@salesforce/apex/TemplateMigration.exportData';
import importData from '@salesforce/apex/TemplateMigration.importData';
import LightningConfirm from 'lightning/confirm';
import DxcTemplateClone from 'c/dxcTemplateClone';

jest.mock('@salesforce/apex/DxcCanvasController.getCurrentTemplates', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.getCanvas', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.getRelatedToChoices', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.deleteTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/TemplateMigration.exportData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/TemplateMigration.importData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('lightning/confirm', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcTemplateClone', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve());
const templates = [
    { id: 'T2', name: 'Grant', relatedTo: 'Account', versionNumber: 2, active: false },
    { id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1, active: true },
    { id: 'T3', name: 'Quote', relatedTo: 'Opportunity', versionNumber: 1, active: false }
];
const templateInfo = { id: 'T3', name: 'Quote', relatedTo: 'Opportunity', pageProperties: '{}' };
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];

async function openHome(rows = templates) {
    getCurrentTemplates.mockResolvedValue(rows);
    const element = createElement('c-dxc-template-home', { is: DxcTemplateHome });
    element.whenListed = jest.fn();
    document.body.appendChild(element);
    await flush();
    return element;
}

function chooseAction(element, id, action) {
    const menu = findAll(element, 'lightning-button-menu').find(item => item.dataset.id === id);
    menu.dispatchEvent(new CustomEvent('select', { detail: { value: action }, bubbles: true, composed: true }));
}

function uploadJson(element, content) {
    const input = find(element, '.import-file');
    Object.defineProperty(input, 'files', { configurable: true, value: [{ content }] });
    input.dispatchEvent(new CustomEvent('change', { bubbles: true, composed: true }));
}

describe('c-dxc-template-home', () => {
    const originalFileReader = global.FileReader;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    beforeEach(() => {
        global.FileReader = class {
            readAsText(file) {
                this.result = file.content;
                this.onload();
            }
        };
        URL.createObjectURL = jest.fn(() => 'blob:templates');
        URL.revokeObjectURL = jest.fn();
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        global.FileReader = originalFileReader;
        URL.createObjectURL = originalCreateObjectURL;
        URL.revokeObjectURL = originalRevokeObjectURL;
        jest.clearAllMocks();
    });

    it('filters by name, object, and the object combobox options', async () => {
        const element = await openHome();
        const search = find(element, '.search');
        search.value = 'grant';
        search.dispatchEvent(new CustomEvent('change', { detail: { value: search.value } }));
        await flush();
        expect(findAll(element, 'tbody tr')).toHaveLength(2);
        expect(find(element, '.object-filter').options).toEqual([
            { label: 'All objects', value: '' },
            { label: 'Account', value: 'Account' },
            { label: 'Opportunity', value: 'Opportunity' }
        ]);

        search.value = 'opportunity';
        search.dispatchEvent(new CustomEvent('change', { detail: { value: search.value } }));
        await flush();
        expect(findAll(element, 'tbody tr')).toHaveLength(1);
        expect(find(element, 'tbody tr').textContent).toContain('Quote');

        find(element, '.object-filter').dispatchEvent(new CustomEvent('change', { detail: { value: 'Account' } }));
        await flush();
        expect(find(element, '.empty-state').textContent).toContain('No templates match your search');
    });

    it('shows empty collection and no-search-match states', async () => {
        const empty = await openHome([]);
        expect(find(empty, '.empty-state').textContent).toContain('No templates yet');
        document.body.removeChild(empty);

        const element = await openHome();
        const search = find(element, '.search');
        search.value = 'missing';
        search.dispatchEvent(new CustomEvent('change', { detail: { value: search.value } }));
        await flush();
        expect(find(element, '.empty-state').textContent).toContain('No templates match your search');
    });

    it('opens the selected row template through whenOpen', async () => {
        const whenOpen = jest.fn();
        const element = createElement('c-dxc-template-home', { is: DxcTemplateHome });
        element.whenOpen = whenOpen;
        getCurrentTemplates.mockResolvedValue(templates);
        document.body.appendChild(element);
        await flush();
        chooseAction(element, 'T2', 'open');
        expect(whenOpen).toHaveBeenCalledWith('T2');
    });

    it('duplicates through the existing clone dialog using templateInfo and opens the new template', async () => {
        const whenOpen = jest.fn();
        const element = createElement('c-dxc-template-home', { is: DxcTemplateHome });
        element.whenOpen = whenOpen;
        getCurrentTemplates.mockResolvedValue(templates);
        getCanvas.mockResolvedValue({ template: templateInfo });
        DxcTemplateClone.open.mockResolvedValue(undefined);
        document.body.appendChild(element);
        await flush();

        chooseAction(element, 'T3', 'duplicate');
        await flush();
        expect(getCanvas).toHaveBeenCalledWith({ templateId: 'T3' });
        const options = DxcTemplateClone.open.mock.calls[0][0];
        expect(options.templateInfo).toEqual(templateInfo);
        options.whenCreated({ id: 'T4' });
        expect(whenOpen).toHaveBeenCalledWith('T4');
    });

    it('blocks deleting active templates and confirms then removes drafts after success', async () => {
        const whenDeleted = jest.fn();
        const element = createElement('c-dxc-template-home', { is: DxcTemplateHome });
        element.whenDeleted = whenDeleted;
        getCurrentTemplates.mockResolvedValue(templates);
        LightningConfirm.open.mockResolvedValue(true);
        deleteTemplate.mockResolvedValue(undefined);
        document.body.appendChild(element);
        await flush();

        chooseAction(element, 'T1', 'delete');
        await flush();
        expect(LightningConfirm.open).not.toHaveBeenCalled();
        expect(deleteTemplate).not.toHaveBeenCalled();

        chooseAction(element, 'T2', 'delete');
        await flush();
        expect(LightningConfirm.open).toHaveBeenCalledWith(expect.objectContaining({ label: 'Delete template', theme: 'warning' }));
        expect(LightningConfirm.open.mock.calls[0][0].message).not.toMatch(/undefined/);
        expect(LightningConfirm.open.mock.calls[0][0].message).toMatch(/ v\d+\? This cannot be undone/);
        expect(deleteTemplate).toHaveBeenCalledWith({ templateId: 'T2' });
        expect(findAll(element, 'tbody tr')).toHaveLength(2);
        expect(whenDeleted).toHaveBeenCalledWith('T2');
    });

    it('exports selected template ids as a dated JSON download', async () => {
        const element = await openHome();
        expect(find(element, '.export').disabled).toBe(true);
        const checkbox = findAll(element, 'tbody lightning-input')[0];
        checkbox.dispatchEvent(new CustomEvent('change', { detail: { checked: true }, bubbles: true, composed: true }));
        await flush();
        exportData.mockResolvedValue('{"Templates":[]}');
        find(element, '.export').click();
        await flush();

        expect(exportData).toHaveBeenCalledWith({ templateIds: ['T2'] });
        expect(URL.createObjectURL).toHaveBeenCalled();
    });

    it('imports valid JSON, shows the server summary and warnings, refreshes, and offers Open', async () => {
        const element = await openHome();
        getRelatedToChoices.mockResolvedValue([{ label: 'Account', value: 'Account' }]);
        importData.mockResolvedValue({
            templates: [{ id: 'T9', name: 'Imported', version: 1 }],
            sections: 1, rules: 2, conditions: 3, clauses: 4, translations: 5, files: 6,
            warnings: ['Review imported files']
        });
        getCurrentTemplates.mockResolvedValueOnce([...templates, { id: 'T9', name: 'Imported', relatedTo: 'Account', versionNumber: 1 }]);
        uploadJson(element, JSON.stringify({ Templates: [{ Name: 'Imported', DxCPQ__Related_To_Type__c: 'Account' }] }));
        await flush();
        await flush();

        expect(importData).toHaveBeenCalledWith({ fileContent: expect.stringContaining('"Templates"') });
        expect(find(element, '.import-summary').textContent).toContain('Imported (version 1)');
        expect(find(element, '.import-summary').textContent).toContain('1 section, 2 rules, 3 conditions, 4 clauses, 5 translations, 6 files');
        expect(find(element, '.warning').textContent).toBe('Review imported files');
        expect(find(element, '.open-imported')).not.toBeNull();
        expect(getCurrentTemplates).toHaveBeenCalledTimes(2);
        // the canvas template picker is told about the new list
        expect(element.whenListed).toHaveBeenLastCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'T9' })]));
    });

    it('shows inline errors for invalid JSON, invalid object values, and import failures', async () => {
        const element = await openHome();
        uploadJson(element, '{invalid');
        await flush();
        expect(find(element, '[role="alert"]').textContent).toContain('Data is not in JSON format');

        getRelatedToChoices.mockResolvedValue([{ label: 'Account', value: 'Account' }]);
        uploadJson(element, JSON.stringify({ Templates: [{ Name: 'Unknown', DxCPQ__Related_To_Type__c: 'BadObject' }] }));
        await flush();
        expect(find(element, '[role="alert"]').textContent).toContain('Unknown has the "Related to Type" value');

        importData.mockRejectedValue({ body: { message: 'Import rejected' } });
        uploadJson(element, JSON.stringify({ Templates: [{ Name: 'Imported', DxCPQ__Related_To_Type__c: 'Account' }] }));
        await flush();
        expect(find(element, '[role="alert"]').textContent).toBe('Import rejected');
    });

    it('shows a notice when the 500-template limit is reached and omits it below 500', async () => {
        const element = await openHome();
        expect(find(element, '.limit-note')).toBeNull();

        const fiveHundred = Array.from({ length: 500 }, (_, i) => ({
            id: `T${i}`,
            name: `Template ${i}`,
            relatedTo: 'Account',
            versionNumber: 1,
            active: false
        }));
        const full = await openHome(fiveHundred);
        expect(find(full, '.limit-note').textContent).toContain('500');
    });

    it('sets a hover title with the full 80-character name on shortened template list cells', async () => {
        const longName = 'N'.repeat(80);
        const element = await openHome([{
            id: 'T80',
            name: longName,
            relatedTo: 'Account',
            versionNumber: 1,
            active: false
        }]);

        const nameCell = element.shadowRoot.querySelector('.name-cell span.slds-truncate');
        expect(nameCell.textContent).toBe(longName);
        expect(nameCell.title).toBe(longName);
    });
});
