// The popup of the canvas that hosts the existing section editors (text, table, related list, header, footer) for one section, exactly as the
// current designer does: same properties, same calls to load, same events back.
import { createElement } from 'lwc';
import DxcSectionEditor from 'c/dxcSectionEditor';
import { calls, reset as resetCalls } from '../../../../../../jest-mocks/designer/recorder';

jest.mock('c/templateHeader', () => require('../../../../../../jest-mocks/designer/templateHeaderStub'));
jest.mock('c/templateFooter', () => require('../../../../../../jest-mocks/designer/templateFooterStub'));
jest.mock('c/templateContentDetails', () => require('../../../../../../jest-mocks/designer/templateContentDetailsStub'));
jest.mock('c/templateTableDetails', () => require('../../../../../../jest-mocks/designer/templateTableDetailsStub'));
jest.mock('c/templateRelatedObjects', () => require('../../../../../../jest-mocks/designer/templateRelatedObjectsStub'));
jest.mock('c/dxApexCache', () => ({ getPDFLinks: jest.fn(() => Promise.resolve([{ label: 'help' }])) }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve());
const template = { id: 'T1', name: 'Grant', relatedTo: 'Account', active: false, versionNumber: 2, previouslyActive: false, parentTemplateId: 'P1' };

function open(properties) {
    const element = createElement('c-dxc-section-editor', { is: DxcSectionEditor });
    Object.assign(element, { templateInfo: template, whenChanged: jest.fn() }, properties);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const callsOf = method => calls.filter(c => c.method === method);

describe('c-dxc-section-editor', () => {
    beforeEach(() => resetCalls());
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it.each([
        ['Context', 'c-template-content-details', 'content'],
        ['Clause', 'c-template-content-details', 'content'],
        ['Table', 'c-template-table-details', 'table'],
        ['Related Objects', 'c-template-related-objects', 'related'],
        ['Header', 'c-template-header', 'header'],
        ['Footer', 'c-template-footer', 'footer']
    ])('opens a saved %s section in its own editor and loads it', async (type, tag, child) => {
        open({ section: { id: 'S1', type, name: 'One', sequence: 3 } });
        await flush();
        const editor = find(document.body.firstChild, tag);
        expect(editor).not.toBeNull();
        expect(editor.sectionrecordid).toBe('S1');
        expect(editor.documenttemplaterecord).toMatchObject({
            Id: 'T1', Name: 'Grant', DxCPQ__Related_To_Type__c: 'Account', DxCPQ__IsActive__c: false, DxCPQ__Version_Number__c: 2,
            DxCPQ__Previously_Active__c: false, DxCPQ__Parent_Template__c: 'P1'
        });
        const loaded = type === 'Header' || type === 'Footer' ? 'loadsectionvaluesforedit' : 'loadsectionsectionvaluesforedit';
        expect(callsOf(loaded)).toEqual([{ child, method: loaded, args: ['S1'] }]);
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
        expect(callsOf('resetvaluesonchildcmp')).toHaveLength(1);
        expect(callsOf('loadsectionsectionvaluesforedit')).toHaveLength(0);
    });

    it('gives a new table or related list the template id as the designer does', async () => {
        open({ newType: 'Table', position: 2 });
        await flush();
        expect(callsOf('assignDocTempId')).toEqual([{ child: 'table', method: 'assignDocTempId', args: ['T1'] }]);
    });

    it('creates a new header with the creation call', async () => {
        open({ newType: 'Header', position: 0 });
        await flush();
        expect(callsOf('loadsectionsvaluesforCreation')).toHaveLength(1);
    });

    // The text and table editors re-run their lock in every render when the template record says Previously_Active, and the lock refreshes their own state,
    // so they render forever and freeze the page (seen in Edge and Chrome). The popup locks them once, by the call, and does not hand them that flag.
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

    it('tells the canvas when a section was saved, and keeps the saved id for the next save of a new section', async () => {
        const whenChanged = jest.fn();
        const element = open({ newType: 'Context', position: 1, whenChanged });
        await flush();
        const editor = find(element, 'c-template-content-details');
        editor.dispatchEvent(new CustomEvent('savesectiondata', { detail: { Id: 'S9', Name: 'Saved' } }));
        await flush();
        expect(whenChanged).toHaveBeenCalledTimes(1);
        expect(find(element, 'c-template-content-details').sectionrecordid).toBe('S9');
    });

    it('tells the canvas and closes when the section was deleted', async () => {
        const whenChanged = jest.fn();
        const element = open({ section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 }, whenChanged });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        find(element, 'c-template-content-details').dispatchEvent(new CustomEvent('deletesectiondata', { detail: 'S1' }));
        expect(whenChanged).toHaveBeenCalledTimes(1);
        expect(closed).toHaveBeenCalled();
    });

    it('asks before closing with changes that are not saved', async () => {
        const element = open({ section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 } });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        find(element, 'c-template-content-details').dispatchEvent(new CustomEvent('datasaved', { detail: false }));
        await flush();
        find(element, 'lightning-button.close').click();
        await flush();
        expect(closed).not.toHaveBeenCalled();
        expect(element.shadowRoot.textContent).toContain('not saved');
        find(element, 'lightning-button.discard').click();
        expect(closed).toHaveBeenCalled();
    });

    it('closes at once when everything is saved', async () => {
        const element = open({ section: { id: 'S1', type: 'Context', name: 'One', sequence: 1 } });
        const closed = jest.fn();
        element.addEventListener('modalclose', closed);
        await flush();
        find(element, 'lightning-button.close').click();
        expect(closed).toHaveBeenCalled();
    });
});
