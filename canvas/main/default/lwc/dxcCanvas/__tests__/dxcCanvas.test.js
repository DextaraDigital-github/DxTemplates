// The canvas screen: choosing a template, and editing its sections in the existing section editors (opened in a popup) with the canvas following
// what was saved.
import { createElement } from 'lwc';
import DxcCanvas from 'c/dxcCanvas';
import getTemplates from '@salesforce/apex/DxcCanvasController.getTemplates';
import getCanvas from '@salesforce/apex/DxcCanvasController.getCanvas';
import saveSequences from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionSequences';
import DxcSectionEditor from 'c/dxcSectionEditor';

jest.mock('@salesforce/apex/DxcCanvasController.getTemplates', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.getCanvas', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionSequences', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('c/dxcCanvasPreview', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcSectionEditor', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve());
const header = JSON.stringify({ sectionsCount: '1', sectionsContent: [{ value: '<p>HDR</p>', indexvar: 0 }] });
const template = { id: 'T1', name: 'Grant', relatedTo: 'Account', active: false, versionNumber: 1, previouslyActive: false, parentTemplateId: 'T1' };
const canvas = names => ({
    template,
    versions: [],
    pageSetup: '{}',
    sections: [
        { id: 'H', name: 'Header', type: 'Header', sequence: -1, newPage: false, content: header },
        ...names.map((name, i) => ({ id: `S${i + 1}`, name, type: i === 1 ? 'Table' : 'Context', sequence: i, newPage: false, content: `<p>${name}</p>` }))
    ]
});

async function openTemplate(names = ['Intro', 'Prices']) {
    getCanvas.mockResolvedValue(canvas(names));
    const element = createElement('c-dxc-canvas', { is: DxcCanvas });
    document.body.appendChild(element);
    getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
    await flush();
    element.shadowRoot.querySelector('lightning-combobox.pick').dispatchEvent(new CustomEvent('change', { detail: { value: 'T1' } }));
    await flush();
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const opened = () => DxcSectionEditor.open.mock.calls[0][0];

describe('c-dxc-canvas: editing sections', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('opens the editor of the selected section with the template and the section', async () => {
        const element = await openTemplate();
        findAll(element, '.item')[0].click();
        await flush();
        find(element, 'lightning-button.edit').click();
        expect(DxcSectionEditor.open).toHaveBeenCalledTimes(1);
        expect(opened()).toMatchObject({ size: 'full', templateInfo: template, section: { id: 'S1', type: 'Context', name: 'Intro', sequence: 0 } });
    });

    it('also opens it when the section is double clicked on the page', async () => {
        const element = await openTemplate();
        findAll(element, '.block')[1].dispatchEvent(new CustomEvent('dblclick'));
        await flush();
        expect(opened().section).toMatchObject({ id: 'S2', type: 'Table' });
    });

    it('opens the header editor from the header of the page', async () => {
        const element = await openTemplate();
        find(element, '.band.header').click();
        await flush();
        expect(opened().section).toMatchObject({ id: 'H', type: 'Header' });
    });

    it('adds a section: the editor opens empty at the next position', async () => {
        const element = await openTemplate();
        find(element, 'lightning-button-menu.add').dispatchEvent(new CustomEvent('select', { detail: { value: 'Table' } }));
        await flush();
        expect(opened()).toMatchObject({ size: 'full', newType: 'Table', position: 2 });
        expect(opened().section).toBeUndefined();
    });

    it('offers a footer to add only when the template has none', async () => {
        const element = await openTemplate();
        const values = findAll(element, 'lightning-menu-item.add-item').map(i => i.value);
        expect(values).toContain('Footer');
        expect(values).not.toContain('Header');
    });

    it('reads the template again when the editor reports a change, and shows it', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.item')[0].click();
        await flush();
        find(element, 'lightning-button.edit').click();
        getCanvas.mockResolvedValue(canvas(['Intro changed', 'Prices', 'Added']));
        opened().whenChanged();
        await flush();
        expect(getCanvas).toHaveBeenCalledTimes(2);
        const names = findAll(element, '.item').map(i => i.textContent);
        expect(names.join('|')).toContain('Intro changed');
        expect(names.join('|')).toContain('Added');
    });

    it('offers to save the order only after a section was moved, and saves it with the designer\'s Apex', async () => {
        saveSequences.mockResolvedValue('ok');
        const element = await openTemplate(['Intro', 'Prices']);
        expect(find(element, 'lightning-button.save-order')).toBeNull();
        findAll(element, '.item')[0].click();
        await flush();
        find(element, 'lightning-button.move-down').click();
        await flush();
        const saved = canvas(['Intro', 'Prices']);
        saved.sections[1].sequence = 1; // Intro now second, Prices first
        saved.sections[2].sequence = 0;
        getCanvas.mockResolvedValue(saved);
        find(element, 'lightning-button.save-order').click();
        await flush();
        expect(saveSequences).toHaveBeenCalledWith({ allSectionRecords: [{ Id: 'S2', DxCPQ__Sequence__c: 0 }, { Id: 'S1', DxCPQ__Sequence__c: 1 }] });
        expect(getCanvas).toHaveBeenCalledTimes(2);
        expect(find(element, 'lightning-button.save-order')).toBeNull();
    });

    it('does not save the order of a template that is active', async () => {
        getCanvas.mockResolvedValue({ ...canvas(['Intro', 'Prices']), template: { ...template, active: true } });
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        element.shadowRoot.querySelector('lightning-combobox.pick').dispatchEvent(new CustomEvent('change', { detail: { value: 'T1' } }));
        await flush();
        findAll(element, '.item')[0].click();
        await flush();
        find(element, 'lightning-button.move-down').click();
        await flush();
        expect(find(element, 'lightning-button.save-order').disabled).toBe(true);
    });

    it('does not open an editor for a text block that exists only on the canvas', async () => {
        const element = await openTemplate();
        find(element, 'lightning-button.add-text').click();
        await flush();
        const text = findAll(element, '.item').find(i => i.textContent.includes('New text'));
        text.click();
        await flush();
        expect(find(element, 'lightning-button.edit')).toBeNull();
    });
});
