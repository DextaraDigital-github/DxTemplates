// In-page section editor view hosting the existing section editors (text, table, related list, header, footer)
// with the same properties, load calls, and events back.
import { createElement } from 'lwc';
import DxcSectionEditorView from 'c/dxcSectionEditorView';
import { calls, reset as resetCalls } from '../../../../../../jest-mocks/designer/recorder';

jest.mock('c/templateHeader', () => require('../../../../../../jest-mocks/designer/templateHeaderStub'));
jest.mock('c/templateFooter', () => require('../../../../../../jest-mocks/designer/templateFooterStub'));
jest.mock('c/templateContentDetails', () => require('../../../../../../jest-mocks/designer/templateContentDetailsStub'));
jest.mock('c/templateTableDetails', () => require('../../../../../../jest-mocks/designer/templateTableDetailsStub'));
jest.mock('c/dxcTableEditor', () => require('../testStubs/dxcTableEditorSectionsStub'));
jest.mock('c/templateRelatedObjects', () => require('../../../../../../jest-mocks/designer/templateRelatedObjectsStub'));
jest.mock('c/dxApexCache', () => ({ getPDFLinks: jest.fn(() => Promise.resolve([{ label: 'help' }])) }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve());
const template = { id: 'T1', name: 'Grant', relatedTo: 'Account', active: false, versionNumber: 2, previouslyActive: false, parentTemplateId: 'P1' };

function open(properties) {
    const element = createElement('c-dxc-section-editor-view', { is: DxcSectionEditorView });
    Object.assign(element, { templateInfo: template }, properties);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const callsOf = method => calls.filter(c => c.method === method);

describe('c-dxc-section-editor-view', () => {
    beforeEach(() => resetCalls());
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it.each([
        ['Context', 'c-template-content-details', 'content'],
        ['Clause', 'c-template-content-details', 'content'],
        ['Table', 'c-dxc-table-editor', 'dxcTable'],
        ['Related Objects', 'c-template-related-objects', 'related'],
        ['Header', 'c-template-header', 'header'],
        ['Footer', 'c-template-footer', 'footer']
    ])('opens a saved %s section in its own editor and loads it', async (type, tag, child) => {
        const element = open({ section: { id: 'S1', type, name: 'One', sequence: 3 } });
        await flush();
        const editor = find(element, tag);
        expect(editor).not.toBeNull();
        expect(editor.sectionrecordid).toBe('S1');
        expect(editor.rowcount).toBe(3);
        expect(editor.sectiontype).toBe(type);
        expect(editor.documenttemplaterecord).toMatchObject({
            Id: 'T1', Name: 'Grant', DxCPQ__Related_To_Type__c: 'Account', DxCPQ__IsActive__c: false, DxCPQ__Version_Number__c: 2,
            DxCPQ__Previously_Active__c: false, DxCPQ__Parent_Template__c: 'P1'
        });
        const loaded = type === 'Header' || type === 'Footer' ? 'loadsectionvaluesforedit' : 'loadsectionsectionvaluesforedit';
        expect(callsOf(loaded)).toEqual([{ child, method: loaded, args: ['S1'] }]);
    });

    it('renders the Back icon button with title/alternative-text and the breadcrumb', async () => {
        const element = open({ section: { id: 'S1', type: 'Table', name: 'Pricing', sequence: 1 } });
        await flush();
        const backBtn = find(element, 'lightning-button-icon.back-btn');
        expect(backBtn).not.toBeNull();
        expect(backBtn.iconName).toBe('utility:back');
        expect(backBtn.title).toBe('Back to the page');
        expect(backBtn.alternativeText).toBe('Back to the page');
        expect(find(element, '.breadcrumb').textContent).toBe('Grant > Pricing (Table)');
    });

    it('only the editor of the section type is created', async () => {
        const element = open({ section: { id: 'S1', type: 'Table', name: 'T', sequence: 1 } });
        await flush();
        expect(find(element, 'c-template-content-details')).toBeNull();
        expect(find(element, 'c-template-header')).toBeNull();
    });

    it('opens a new text section empty, at the position given, with the template to save into', async () => {
        const element = open({ newType: 'Context', position: 7 });
        await flush();
        const editor = find(element, 'c-template-content-details');
        expect(editor.sectiontype).toBe('Context');
        expect(editor.rowcount).toBe(7);
        expect(editor.sectionrecordid).toBe('ContextNotSaved');
        expect(find(element, '.breadcrumb').textContent).toBe('Grant > New Context section');
        expect(callsOf('resetvaluesonchildcmp')).toHaveLength(1);
        expect(callsOf('loadsectionsectionvaluesforedit')).toHaveLength(0);
    });

    it('gives a new table or related list the template id as the designer does', async () => {
        open({ newType: 'Table', position: 2 });
        await flush();
        expect(callsOf('assignDocTempId')).toEqual([{ child: 'dxcTable', method: 'assignDocTempId', args: ['T1'] }]);
    });

    it('passes only table sections to the new table editor', async () => {
        const sections = [
            { id: 'S1', name: 'Prices', type: 'Table' },
            { id: 'S2', name: 'Terms', type: 'Context' }
        ];
        const element = open({ newType: 'Table', sections });
        await flush();

        expect(find(element, 'c-dxc-table-editor').sections).toEqual([sections[0]]);
    });

    it('creates a new header with the creation call', async () => {
        open({ newType: 'Header', position: 0 });
        await flush();
        expect(callsOf('loadsectionsvaluesforCreation')).toHaveLength(1);
    });

    // The text and table editors re-run their lock in every render when the template record says Previously_Active, and the lock refreshes their own state,
    // so they render forever and freeze the page (seen in Edge and Chrome). The view locks them once, by the call, and does not hand them that flag.
    it('does not give the editors the Previously_Active flag of an active template (it makes them loop), but locks them by the call', async () => {
        const element = open({ templateInfo: { ...template, active: true, previouslyActive: true }, section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 } });
        await flush();
        expect(find(element, 'c-template-content-details').documenttemplaterecord.DxCPQ__Previously_Active__c).toBe(false);
        expect(callsOf('handleActivateTemplate')).toHaveLength(1);
    });

    it('tells an editor that the template is active, so that it locks', async () => {
        open({ templateInfo: { ...template, active: true }, section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 } });
        await flush();
        expect(callsOf('handleActivateTemplate')[0].args).toEqual([true, 'Account']);
    });

    it('dispatches sectionsaved when a section was saved, and keeps the saved id for the next save of a new section', async () => {
        const savedHandler = jest.fn();
        const element = open({ newType: 'Context', position: 1 });
        element.addEventListener('sectionsaved', savedHandler);
        await flush();
        const editor = find(element, 'c-template-content-details');
        editor.dispatchEvent(new CustomEvent('savesectiondata', { detail: { Id: 'S9', Name: 'Saved' } }));
        await flush();
        expect(savedHandler).toHaveBeenCalledTimes(1);
        expect(savedHandler.mock.calls[0][0].detail).toEqual({ savedId: 'S9' });
        expect(find(element, 'c-template-content-details').sectionrecordid).toBe('S9');
    });

    it('dispatches sectiondeleted when the section was deleted', async () => {
        const element = open({ section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 } });
        const deleted = jest.fn();
        element.addEventListener('sectiondeleted', deleted);
        await flush();
        find(element, 'c-template-content-details').dispatchEvent(new CustomEvent('deletesectiondata', { detail: 'S1' }));
        expect(deleted).toHaveBeenCalledTimes(1);
    });

    it('asks before going back with changes that are not saved, and emits dirtychange', async () => {
        const element = open({ section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 } });
        const back = jest.fn();
        const dirty = jest.fn();
        element.addEventListener('back', back);
        element.addEventListener('dirtychange', dirty);
        await flush();
        find(element, 'c-template-content-details').dispatchEvent(new CustomEvent('datasaved', { detail: false }));
        await flush();
        expect(dirty).toHaveBeenLastCalledWith(expect.objectContaining({ detail: true }));
        find(element, 'lightning-button-icon.back-btn').click();
        await flush();
        expect(back).not.toHaveBeenCalled();
        expect(element.shadowRoot.textContent).toContain('not saved');
        find(element, 'lightning-button.keep').click();
        await flush();
        expect(element.shadowRoot.textContent).not.toContain('not saved');
        find(element, 'lightning-button-icon.back-btn').click();
        await flush();
        find(element, 'lightning-button.discard').click();
        expect(back).toHaveBeenCalledTimes(1);
    });

    it('goes back at once when everything is saved', async () => {
        const element = open({ section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 } });
        const back = jest.fn();
        element.addEventListener('back', back);
        await flush();
        find(element, 'lightning-button-icon.back-btn').click();
        expect(back).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['Context', 'c-template-content-details', true],
        ['Clause', 'c-template-content-details', true],
        ['Table', 'c-dxc-table-editor', true],
        ['Related Objects', 'c-template-related-objects', true],
        ['Header', 'c-template-header', undefined],
        ['Footer', 'c-template-footer', undefined]
    ])('passes hide flags to %s editor (visibility filter hidden: %s)', async (type, tag, expectedFilterHidden) => {
        const element = open({ section: { id: 'S1', type, name: 'One', sequence: 1 } });
        await flush();
        const editor = find(element, tag);
        expect(editor.hideActionButtons).toBe(true);
        expect(editor.hideVisibilityFilter).toBe(expectedFilterHidden);
    });

    it('renders a primary Save button in the editor bar that calls save() of the rendered editor', async () => {
        const element = open({ section: { id: 'S1', type: 'Table', name: 'Pricing', sequence: 1 } });
        await flush();
        const saveBtn = find(element, 'lightning-button.save-btn');
        expect(saveBtn).not.toBeNull();
        expect(saveBtn.label).toBe('Save');
        expect(saveBtn.variant).toBe('brand');
        expect(saveBtn.disabled).toBe(false);

        saveBtn.click();
        await flush();

        expect(callsOf('save')).toEqual([{ child: 'dxcTable', method: 'save', args: [] }]);
    });

    it('falls back to the classic table editor when useClassicTable is true', async () => {
        const element = open({ section: { id: 'S1', type: 'Table', name: 'Pricing', sequence: 1 }, useClassicTable: true });
        await flush();
        expect(find(element, 'c-template-table-details')).not.toBeNull();
        expect(find(element, 'c-dxc-table-editor')).toBeNull();
        expect(find(element, 'lightning-button.classic-table-btn')).toBeNull();
    });

    it('swaps to the classic table editor when clicking "Use the classic table editor"', async () => {
        const element = open({ section: { id: 'S1', type: 'Table', name: 'Pricing', sequence: 1 } });
        await flush();
        expect(find(element, 'c-dxc-table-editor')).not.toBeNull();
        const switchBtn = find(element, 'lightning-button.classic-table-btn');
        expect(switchBtn).not.toBeNull();

        switchBtn.click();
        await flush();

        expect(find(element, 'c-dxc-table-editor')).toBeNull();
        const classic = find(element, 'c-template-table-details');
        expect(classic).not.toBeNull();
        expect(classic.hideVisibilityFilter).toBe(true);
        expect(classic.hideActionButtons).toBe(true);
    });

    it('disables the top bar Save button when the template is active or previously active', async () => {
        const element = open({
            templateInfo: { ...template, active: true },
            section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 }
        });
        await flush();
        expect(find(element, 'lightning-button.save-btn').disabled).toBe(true);
    });

    it('disables the top bar Save button while saving and re-enables it when done', async () => {
        const element = open({ section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 } });
        await flush();
        const editor = find(element, 'c-template-content-details');
        let finishSave;
        editor.save = jest.fn(() => new Promise(resolve => { finishSave = resolve; }));

        const saveBtn = find(element, 'lightning-button.save-btn');
        saveBtn.click();
        await flush();
        expect(find(element, 'lightning-button.save-btn').disabled).toBe(true);

        finishSave();
        await flush();
        expect(find(element, 'lightning-button.save-btn').disabled).toBe(false);
    });
});
