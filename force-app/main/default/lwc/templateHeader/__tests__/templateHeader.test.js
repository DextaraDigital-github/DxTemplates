import { createElement } from 'lwc';
import TemplateHeader from 'c/templateHeader';
import getAllConstants from '@salesforce/apex/PopUpMessageSelector.getAllConstants';
import saveDocumentTemplateSectionDetails from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails';
import deletetemplate from '@salesforce/apex/SaveDocumentTemplatesection.deletetemplate';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';

// The runner's own ShowToastEvent stub drops the title and message; this one keeps them in `detail`.
jest.mock('lightning/platformShowToastEvent', () => ({
    ShowToastEvent: class extends CustomEvent {
        constructor(detail) {
            super('lightning__showtoast', { detail, bubbles: true, composed: true, cancelable: true });
        }
    }
}), { virtual: true });

jest.mock('@salesforce/apex/PopUpMessageSelector.getAllConstants', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.deletetemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/FooterClass.getContentVersions', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/FooterClass.getSearchedContentVersions', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

// Microtasks only, so it also works while timers are faked.
const flush = async () => {
    for (let i = 0; i < 15; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

function mount(props = {}) {
    const element = createElement('c-template-header', { is: TemplateHeader });
    Object.assign(element, {
        showheaderdetails: true, sectiontype: 'Header', rowcount: 1, sectionrecordid: 'HeaderNotSaved',
        documenttemplaterecord: { Id: 'a00TEMPLATE', DxCPQ__Related_To_Type__c: 'Account' }, selectedObjectName: 'Account', ...props
    });
    document.body.appendChild(element);
    return element;
}

const button = (element, label) => [...element.shadowRoot.querySelectorAll('lightning-button')].find(b => b.label === label);
const combo = (element, label) => [...element.shadowRoot.querySelectorAll('lightning-combobox')].find(c => c.label === label);
const editors = element => [...element.shadowRoot.querySelectorAll('c-template-header-type')];
const choose = async (element, label, value) => {
    combo(element, label).dispatchEvent(new CustomEvent('change', { detail: { value } }));
    await flush();
};
// What a section editor tells the header when its text changes.
const typeInto = async (editor, indexvar, value) => {
    editor.dispatchEvent(new CustomEvent('saverichtextheader', { detail: { value, indexvar, key: 'k' + indexvar } }));
    await flush();
};
const savedContent = () => JSON.parse(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Content__c);

function listen(element, names) {
    const seen = [];
    names.forEach(name => element.addEventListener(name, e => seen.push({ name, detail: e.detail })));
    return seen;
}

describe('c-template-header', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
        saveDocumentTemplateSectionDetails.mockResolvedValue({ Id: 'a02HEADER', Name: 'Header' });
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

    it('registers its decorators without engine errors', () => {
        jest.isolateModules(() => {
            require('c/templateHeader');
        });

        expect(console.error).not.toHaveBeenCalled();
    });

    it('shows the fixed name "Header", the column count and the Save and Delete buttons', async () => {
        const element = mount();
        await flush();

        const name = [...element.shadowRoot.querySelectorAll('lightning-input')].find(i => i.name === 'name');
        expect(name.value).toBe('Header');
        expect(combo(element, 'Select column count')).toBeDefined();
        expect(button(element, 'Save')).toBeDefined();
        expect(button(element, 'Delete')).toBeDefined();
    });

    // Reducing the columns of the header re-read the first-page cells at the wrong position and lost their alignment.
    it('keeps the alignment of the first-page header cells when the header columns are reduced', async () => {
        const element = mount();
        await flush();
        const unique = element.shadowRoot.querySelector('lightning-input[data-id="uniqueheader"]');
        unique.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        await choose(element, '(First page Header) Select column count', '3');
        await choose(element, 'Select column count', '3');

        await choose(element, 'Select column count', '2');

        const firstPage = [...element.shadowRoot.querySelectorAll('c-template-header-type')].slice(0, 3);
        expect(firstPage.map(e => e.headerAlign)).toEqual(['Left', 'Center', 'Right']);
    });

    it('opens one editor per chosen column, labelled Left, Center and Right', async () => {
        const element = mount();
        await flush();

        await choose(element, 'Select column count', '3');

        expect(editors(element)).toHaveLength(3);
        expect(editors(element).map(e => e.headerAlign)).toEqual(['Left', 'Center', 'Right']);
    });

    it('keeps the text of a hidden column when the count goes down and up again', async () => {
        const element = mount();
        await flush();
        await choose(element, 'Select column count', '3');
        await typeInto(editors(element)[2], 2, '<p>Right text</p>');

        await choose(element, 'Select column count', '1');
        expect(editors(element)).toHaveLength(1);
        await choose(element, 'Select column count', '3');

        const rightEditor = editors(element).find(e => e.indexvar === 2);
        expect(rightEditor.editorcontent).toBe('<p>Right text</p>');
    });

    it('saves the column count and the text of each column, then tells the designer', async () => {
        const element = mount();
        const seen = listen(element, ['savesectiondata', 'datasaved', 'lightning__showtoast']);
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        await flush();
        await choose(element, 'Select column count', '2');
        await typeInto(editors(element)[0], 0, '<p>Company</p>');
        await typeInto(editors(element)[1], 1, '<p>Date</p>');

        button(element, 'Save').click();
        await flush();

        expect(saveDocumentTemplateSectionDetails).toHaveBeenCalledTimes(1);
        expect(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails).toMatchObject({
            Name: 'Header', DxCPQ__Type__c: 'Header', DxCPQ__Sequence__c: 1, DxCPQ__Document_Template__c: 'a00TEMPLATE'
        });
        const content = savedContent();
        expect(content.sectionsCount).toBe('2');
        expect(content.sectionsContent.map(c => [c.indexvar, c.value]).sort()).toEqual([[0, '<p>Company</p>'], [1, '<p>Date</p>']]);
        expect(seen.find(e => e.name === 'savesectiondata').detail).toEqual({ Id: 'a02HEADER', Name: 'Header' });
        expect(seen.some(e => e.name === 'datasaved' && e.detail === true)).toBe(true);
        expect(seen.find(e => e.name === 'lightning__showtoast').detail).toMatchObject({ title: 'Success', variant: 'success', message: 'Section "Header" was Saved' });
    });

    it('saves a first-page header next to the normal one when "Unique First Page Header" is ticked', async () => {
        const element = mount();
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        await flush();
        await choose(element, 'Select column count', '1');
        await typeInto(editors(element)[0], 0, '<p>Normal</p>');
        element.shadowRoot.querySelector('lightning-input[data-id="uniqueheader"]').dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        await choose(element, '(First page Header) Select column count', '1');
        const firstEditor = editors(element).find(e => e.indexvar === 3);
        await typeInto(firstEditor, 3, '<p>Cover</p>');

        button(element, 'Save').click();
        await flush();

        const content = savedContent();
        expect(content.sectionsFirstCount).toBe('1');
        expect(content.sectionsContent.map(c => [c.indexvar, c.value]).sort()).toEqual([[0, '<p>Normal</p>'], [3, '<p>Cover</p>']]);
    });

    // The PDF uses a separate first-page header whenever sectionsFirstCount is saved, so unticking the box must
    // remove the first-page header from what is saved (it used to stay in the data and in the PDF).
    it('saves no first-page header after "Unique First Page Header" has been unticked again', async () => {
        const element = mount();
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        await flush();
        await choose(element, 'Select column count', '1');
        await typeInto(editors(element)[0], 0, '<p>Normal</p>');
        const checkbox = element.shadowRoot.querySelector('lightning-input[data-id="uniqueheader"]');
        checkbox.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        await choose(element, '(First page Header) Select column count', '1');
        await typeInto(editors(element).find(e => e.indexvar === 3), 3, '<p>Cover</p>');
        element.shadowRoot.querySelector('lightning-input[data-id="uniqueheader"]').dispatchEvent(new CustomEvent('change', { detail: { checked: false } }));
        await flush();

        button(element, 'Save').click();
        await flush();

        const content = savedContent();
        expect(content.sectionsFirstCount == null).toBe(true);
        expect(content.sectionsContent.map(c => c.indexvar)).toEqual([0]);
    });

    it('opens a saved header with its columns and text, and saves it again unchanged', async () => {
        gettemplatesectiondata.mockResolvedValue({
            Name: 'Header',
            DxCPQ__Section_Content__c: JSON.stringify({
                sectionsCount: '2', sectionsFirstCount: null,
                sectionsContent: [
                    { value: '<p>Right</p>', indexvar: 1, key: 'k1' },
                    { value: '<p>Left</p>', indexvar: 0, key: 'k0', columnCount: '2', headerVal: 'Left' }
                ]
            })
        });
        const element = mount({ sectionrecordid: 'a02HEADER' });
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        element.loadsectionvaluesforedit('a02HEADER');
        await flush();
        jest.runAllTimers();
        await flush();

        expect(editors(element).map(e => e.editorcontent)).toEqual(['<p>Left</p>', '<p>Right</p>']);
        button(element, 'Save').click();
        await flush();
        const content = savedContent();
        expect(content.sectionsCount).toBe('2');
        expect(content.sectionsContent.map(c => [c.indexvar, c.value]).sort()).toEqual([[0, '<p>Left</p>'], [1, '<p>Right</p>']]);
        expect(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.Id).toBe('a02HEADER');
    });

    it('gives a picture in a header a size style so that it fits, once', async () => {
        const element = mount();
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        await flush();
        await choose(element, 'Select column count', '1');
        await typeInto(editors(element)[0], 0, '<p><img src="/sfc/servlet.shepherd/version/download/068X"></p>');

        button(element, 'Save').click();
        await flush();

        const value = savedContent().sectionsContent[0].value;
        expect(value).toContain('height:50px; width:auto; margin:0 50px 0 0;');
        expect(value.match(/style=/g)).toHaveLength(1);
    });

    it('disables Save and Delete when the template is activated', async () => {
        const element = mount();
        await flush();

        element.handleActivateTemplate(true);
        await flush();

        expect(button(element, 'Save').disabled).toBe(true);
        expect(button(element, 'Delete').disabled).toBe(true);
        expect(combo(element, 'Show header on').disabled).toBe(true);
    });

    it('defaults "Show header on" to "all" and saves displayOn', async () => {
        const element = mount();
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        await flush();

        expect(combo(element, 'Show header on').value).toBe('all');

        await choose(element, 'Select column count', '1');
        await typeInto(editors(element)[0], 0, '<p>Header</p>');
        button(element, 'Save').click();
        await flush();

        expect(savedContent().displayOn).toBe('all');
    });

    it.each(['all', 'first', 'notFirst'])('loads and saves displayOn "%s"', async mode => {
        gettemplatesectiondata.mockResolvedValue({
            Name: 'Header',
            DxCPQ__Section_Content__c: JSON.stringify({
                sectionsCount: '1', sectionsFirstCount: null, displayOn: mode,
                sectionsContent: [{ value: '<p>Header</p>', indexvar: 0, key: 'k0', columnCount: '1', headerVal: '' }]
            })
        });
        const element = mount({ sectionrecordid: 'a02HEADER' });
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        element.loadsectionvaluesforedit('a02HEADER');
        await flush();
        jest.runAllTimers();
        await flush();

        expect(combo(element, 'Show header on').value).toBe(mode);

        const nextMode = mode === 'first' ? 'notFirst' : 'first';
        await choose(element, 'Show header on', nextMode);
        button(element, 'Save').click();
        await flush();

        expect(savedContent().displayOn).toBe(nextMode);
    });

    it('keeps existing pins unchanged when saving the header', async () => {
        const pins = [{ key: 'hp1', xMm: 12, yMm: 3, widthMm: 30, heightMm: 15, keepRatio: true, text: 'Pin', imageId: null }];
        gettemplatesectiondata.mockResolvedValue({
            Name: 'Header',
            DxCPQ__Section_Content__c: JSON.stringify({
                sectionsCount: '1', sectionsFirstCount: null, displayOn: 'all',
                sectionsContent: [{ value: '<p>Header</p>', indexvar: 0, key: 'k0', columnCount: '1', headerVal: '' }],
                pins
            })
        });
        const element = mount({ sectionrecordid: 'a02HEADER' });
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        element.loadsectionvaluesforedit('a02HEADER');
        await flush();
        jest.runAllTimers();
        await flush();

        button(element, 'Save').click();
        await flush();

        expect(savedContent().pins).toEqual(pins);
    });

    it('hides only Save and keeps Delete when hideActionButtons is true, and exposes save()', async () => {
        saveDocumentTemplateSectionDetails.mockResolvedValue({ Id: 'a02HEADER' });
        const element = mount();
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        await flush();

        expect(button(element, 'Save')).toBeDefined();
        expect(button(element, 'Delete')).toBeDefined();

        element.hideActionButtons = true;
        await flush();

        expect(button(element, 'Save')).toBeUndefined();
        expect(button(element, 'Delete')).toBeDefined();

        await choose(element, 'Select column count', '1');
        await element.save();
        await flush();

        expect(saveDocumentTemplateSectionDetails).toHaveBeenCalledTimes(1);
    });

    it('dirty is false after loading a saved section, true after user edit, and false after save', async () => {
        gettemplatesectiondata.mockResolvedValue({
            Name: 'Header',
            DxCPQ__Section_Content__c: JSON.stringify({
                sectionsCount: '1', sectionsFirstCount: null, displayOn: 'all',
                sectionsContent: [{ value: '<p>Header</p>', indexvar: 0, key: 'k0', columnCount: '1', headerVal: '' }]
            })
        });
        const element = mount({ sectionrecordid: 'a02HEADER', hideActionButtons: true });
        getAllConstants.emit({ TEMPLATEHEADER_CREATED: ' was Saved' });
        element.loadsectionvaluesforedit('a02HEADER');
        await flush();
        jest.runAllTimers();
        await flush();

        expect(element.dirty).toBe(false);
        await choose(element, 'Show header on', 'first');
        expect(element.dirty).toBe(true);

        await element.save();
        await flush();

        expect(element.dirty).toBe(false);
    });

    it('refuses to save without a column count or with Unique First Page Header lacking its column count', async () => {
        const element = mount();
        const seen = listen(element, ['lightning__showtoast']);
        await flush();

        button(element, 'Save').click();
        await flush();
        expect(saveDocumentTemplateSectionDetails).not.toHaveBeenCalled();
        expect(seen[0].detail).toMatchObject({ title: 'Column count needed', variant: 'error' });

        await choose(element, 'Select column count', '1');
        element.shadowRoot.querySelector('lightning-input[data-id="uniqueheader"]').dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();

        button(element, 'Save').click();
        await flush();
        expect(saveDocumentTemplateSectionDetails).not.toHaveBeenCalled();
        expect(seen[1].detail).toMatchObject({ title: 'First page header incomplete', variant: 'error' });
    });

    it('warns in the editor when header lines exceed the configured header height and when displayOn="notFirst" hides Unique First Page Header', async () => {
        const element = mount();
        await flush();
        await choose(element, 'Select column count', '1');
        await typeInto(editors(element)[0], 0, '<p>1</p><p>2</p><p>3</p><p>4</p><p>5</p><p>6</p><p>7</p><p>8</p>');

        expect(element.shadowRoot.textContent).toContain('taller than the 100 px header');

        element.shadowRoot.querySelector('lightning-input[data-id="uniqueheader"]').dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await choose(element, 'Show header on', 'notFirst');

        expect(element.shadowRoot.textContent).toContain('All pages except the first');
    });

    describe('Delete button', () => {
        const deleteButton = element => [...element.shadowRoot.querySelectorAll('lightning-button')].find(b => b.label === 'Delete');
        const watch = element => {
            const deletes = [];
            const toasts = [];
            element.addEventListener('deletesectiondata', e => deletes.push(e.detail));
            element.addEventListener('lightning__showtoast', e => toasts.push(e.detail));
            return { deletes, toasts };
        };

        it('removes an unsaved header without calling Apex', async () => {
            const element = mount({ sectionrecordid: 'HeaderNotSaved' });
            const { deletes } = watch(element);

            deleteButton(element).click();
            await flush();

            expect(deletetemplate).not.toHaveBeenCalled();
            expect(deletes).toEqual(['HeaderNotSaved']);
        });

        it('deletes a saved header through Apex, then tells the designer', async () => {
            deletetemplate.mockResolvedValue('success');
            const element = mount({ sectionrecordid: 'a02HEADER' });
            const { deletes, toasts } = watch(element);

            deleteButton(element).click();
            await flush();

            expect(deletetemplate).toHaveBeenCalledWith({ secidtobedeleted: 'a02HEADER', doctemplateid: 'a00TEMPLATE' });
            expect(deletes).toEqual(['a02HEADER']);
            expect(toasts.some(t => t.variant === 'success' && t.message === 'The header was deleted.')).toBe(true);
        });

        it('shows an error and keeps the header when Apex fails', async () => {
            deletetemplate.mockRejectedValue({ body: { message: 'boom' } });
            const element = mount({ sectionrecordid: 'a02HEADER' });
            const { deletes, toasts } = watch(element);

            deleteButton(element).click();
            await flush();

            expect(deletes).toEqual([]);
            expect(toasts.some(t => t.variant === 'error' && t.message.startsWith('The header was not deleted.'))).toBe(true);
        });

        it('shows an error and keeps the header when Apex returns nothing', async () => {
            deletetemplate.mockResolvedValue(null);
            const element = mount({ sectionrecordid: 'a02HEADER' });
            const { deletes, toasts } = watch(element);

            deleteButton(element).click();
            await flush();

            expect(deletes).toEqual([]);
            expect(toasts.some(t => t.variant === 'error')).toBe(true);
        });
    });
});
