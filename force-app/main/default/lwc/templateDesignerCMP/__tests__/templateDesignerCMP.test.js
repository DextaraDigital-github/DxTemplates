import { createElement } from 'lwc';
import TemplateDesignerCMP from 'c/templateDesignerCMP';
import { calls, reset as resetCalls } from '../../../../../../jest-mocks/designer/recorder';
import { getDomainUrl, getClassNames, getFlowNames, getPDFLinks, getAllUserLanguages } from 'c/dxApexCache';
import getAllDocumentTemplateSections from '@salesforce/apex/SaveDocumentTemplatesection.getAllDocumentTemplateSections';
import activateTemplate from '@salesforce/apex/SaveDocumentTemplate.activateTemplate';
import getPictures from '@salesforce/apex/DxPictureSharingController.getPictures';
import DxPictureSharingModal from 'c/dxPictureSharingModal';
jest.mock('@salesforce/apex/DxPictureSharingController.getPictures', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
import updateTemplateDetails from '@salesforce/apex/SaveDocumentTemplate.updateTemplateDetails';
import gettemplatedata from '@salesforce/apex/SaveDocumentTemplate.gettemplatedata';
import deleteTemplate from '@salesforce/apex/SaveDocumentTemplate.deleteTemplate';
import getAllPopupMessages from '@salesforce/apex/PopUpMessageSelector.getAllConstants';
import getState from '@salesforce/apex/DxBuilderController.getState';

// The five section editors are replaced by stubs that record every call the designer makes on them.
jest.mock('c/templateHeader', () => require('../../../../../../jest-mocks/designer/templateHeaderStub'));
jest.mock('c/templateFooter', () => require('../../../../../../jest-mocks/designer/templateFooterStub'));
jest.mock('c/templateContentDetails', () => require('../../../../../../jest-mocks/designer/templateContentDetailsStub'));
jest.mock('c/templateTableDetails', () => require('../../../../../../jest-mocks/designer/templateTableDetailsStub'));
jest.mock('c/templateRelatedObjects', () => require('../../../../../../jest-mocks/designer/templateRelatedObjectsStub'));

// The runner's bundled stubs do not include this module, which cloneDocumentCmp imports.
jest.mock('lightning/actions', () => ({ CloseActionScreenEvent: class CloseActionScreenEvent {} }), { virtual: true });

// Lookups cached by c/dxApexCache.
jest.mock('c/dxApexCache', () => ({
    getDomainUrl: jest.fn(),
    getClassNames: jest.fn(),
    getFlowNames: jest.fn(),
    getPDFLinks: jest.fn(),
    getAllUserLanguages: jest.fn()
}));

// Every other Apex method the designer imports.
jest.mock('@salesforce/apex/PopUpMessageSelector.getAllConstants', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionSequences', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.CloneTemplateSection', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.getAllDocumentTemplateSections', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.activateTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.deleteTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.updateTemplateDetails', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.gettemplatedata', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DisplayPDFController.saveContentVersion', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DisplayPDFController.getDocumentTemplateData', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LogHandler.createLog', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/ProductSetupCtrl.getOriginalImageCVID', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LanguageTranslatorClass.insertTranslatedRecords', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LanguageTranslatorClass.createUpdateMethod', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LanguageTranslatorClass.deleteMethod', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LanguageTranslatorClass.selectedLangMethod', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LanguageTranslatorClass.currectUserLang', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxBuilderController.getState', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

// Microtasks only, so it also works while timers are faked.
const flush = async () => {
    for (let i = 0; i < 15; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

const template = { Name: 'Test Template', DxCPQ__Related_To_Type__c: 'Account', DxCPQ__IsActive__c: false, DxCPQ__Version_Number__c: 1, DxCPQ__Parent_Template__c: null, DxCPQ__Previously_Active__c: false, DxCPQ__PDF_Page_Properties__c: '' };
const section = (Id, Type, Sequence, Name) => ({ Id, Name, DxCPQ__Type__c: Type, DxCPQ__Sequence__c: Sequence, DxCPQ__Section_Content__c: '{}', DxCPQ__Section_Visibility_Rule__c: null, DxCPQ__Document_Template__r: template });
const sections = () => [
    section('a01HEADER', 'Header', 1, 'Header'),
    section('a01CONTEXT', 'Context', 2, 'Intro'),
    section('a01FOOTER', 'Footer', 3, 'Footer')
];

function mount(recordId = 'a00TEMPLATE') {
    const element = createElement('c-template-designer-c-m-p', { is: TemplateDesignerCMP });
    element.recordId = recordId;
    document.body.appendChild(element);
    return element;
}

const child = (element, tag) => element.shadowRoot.querySelector(tag);
const button = (element, label) => [...element.shadowRoot.querySelectorAll('lightning-button')].find(b => b.label === label);

async function mountLoaded() {
    const element = mount();
    await flush();
    jest.advanceTimersByTime(2500);
    await flush();
    return element;
}

describe('c-template-designer-c-m-p', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
        resetCalls();
        getDomainUrl.mockResolvedValue('https://example.my.salesforce.com');
        getClassNames.mockResolvedValue({ Cls: 'Class' });
        getFlowNames.mockResolvedValue({ Flw: 'Flow' });
        getPDFLinks.mockResolvedValue([]);
        getAllUserLanguages.mockResolvedValue([{ label: 'English', value: 'en_US' }]);
        getAllDocumentTemplateSections.mockResolvedValue(sections());
        activateTemplate.mockResolvedValue({ DxCPQ__Previously_Active__c: true });
        getState.mockResolvedValue({ templateLocked: false });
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


    // B4: `borderOptions` was both a getter and a field, which the LWC engine reports as "Invalid observed
    // borderOptions field. Found a duplicate accessor" when the class is registered.
    it('registers its decorators without engine errors', () => {
        jest.isolateModules(() => {
            require('c/templateDesignerCMP');
        });

        expect(console.error).not.toHaveBeenCalled();
    });

    it('loads the sections of the selected template and each lookup once when it connects', async () => {
        await mountLoaded();

        expect(getAllDocumentTemplateSections).toHaveBeenCalledTimes(1);
        expect(getAllDocumentTemplateSections).toHaveBeenCalledWith({ docTempId: 'a00TEMPLATE' });
        [getDomainUrl, getClassNames, getFlowNames, getPDFLinks, getAllUserLanguages].forEach(lookup => {
            expect(lookup).toHaveBeenCalledTimes(1);
        });
    });

    // Smoke test: mounting and loading the sections raises no console error. It does NOT prove that the dead
    // attributes (recordidvalueprop, recordidtoedit, wherecondition) are gone: the same test passes on the old
    // template, because the engine does not log for them here. That removal is verified by reading the template.
    it('mounts and loads the sections without console errors', async () => {
        await mountLoaded();

        expect(console.error).not.toHaveBeenCalled();
    });

    it('opens the header section for editing once the sections have loaded', async () => {
        await mountLoaded();

        expect(calls).toContainEqual({ child: 'header', method: 'loadsectionvaluesforedit', args: ['a01HEADER'] });
    });

    it('refreshes from memory, without a server call or new lookups, when a section is saved', async () => {
        const element = await mountLoaded();

        child(element, 'c-template-content-details').dispatchEvent(
            new CustomEvent('savesectiondata', { detail: { Id: 'a01CONTEXT', Name: 'Intro (edited)', DxCPQ__Section_Visibility_Rule__c: null } })
        );
        await flush();
        jest.advanceTimersByTime(2500);

        expect(getAllDocumentTemplateSections).toHaveBeenCalledTimes(1);
        [getDomainUrl, getClassNames, getFlowNames, getPDFLinks, getAllUserLanguages].forEach(lookup => {
            expect(lookup).toHaveBeenCalledTimes(1);
        });
    });

    it('reloads the sections from the server, but not the lookups, when a section is deleted', async () => {
        const element = await mountLoaded();

        child(element, 'c-template-content-details').dispatchEvent(new CustomEvent('deletesectiondata'));
        await flush();
        jest.advanceTimersByTime(2500);

        expect(getAllDocumentTemplateSections).toHaveBeenCalledTimes(2);
        [getDomainUrl, getClassNames, getFlowNames, getPDFLinks, getAllUserLanguages].forEach(lookup => {
            expect(lookup).toHaveBeenCalledTimes(1);
        });
    });

    it('reloads the sections of another template when the setup page switches templates', async () => {
        const element = await mountLoaded();

        element.handleConnectedCallback({ Id: 'a00OTHER', DxCPQ__Related_To_Type__c: 'Opportunity' });
        await flush();
        jest.advanceTimersByTime(2500);

        expect(getAllDocumentTemplateSections).toHaveBeenCalledTimes(2);
        expect(getAllDocumentTemplateSections).toHaveBeenLastCalledWith({ docTempId: 'a00OTHER' });
        expect(getClassNames).toHaveBeenCalledTimes(1);
    });

    // Selecting a second template while the first one was still loading merged the sections of both into one list:
    // every answer pushed its sections into the same shared array.
    it('lists only the sections of the template selected last when an earlier template answers late', async () => {
        const element = await mountLoaded();
        const own = (Id, name) => [
            section(`${Id}HEADER`, 'Header', 1, 'Header'),
            section(`${Id}CONTEXT`, 'Context', 2, name),
            section(`${Id}FOOTER`, 'Footer', 3, 'Footer')
        ];
        let releaseFirst;
        const slowFirst = new Promise(resolve => { releaseFirst = () => resolve(own('a01A', 'Section of A')); });
        getAllDocumentTemplateSections.mockReturnValueOnce(slowFirst).mockResolvedValueOnce(own('a01B', 'Section of B'));

        element.handleConnectedCallback({ Id: 'a00A', DxCPQ__Related_To_Type__c: 'Account' });
        element.handleConnectedCallback({ Id: 'a00B', DxCPQ__Related_To_Type__c: 'Account' });
        await flush();
        jest.advanceTimersByTime(2500);
        await flush();
        releaseFirst();
        await flush();
        jest.advanceTimersByTime(2500);
        await flush();

        const listed = [...element.shadowRoot.querySelectorAll('.grabable')].map(item => item.textContent);
        expect(listed.some(text => text.includes('Section of B'))).toBe(true);
        expect(listed.some(text => text.includes('Section of A'))).toBe(false);
    });

    it('tells every section editor about activation, in order, and then activates the template', async () => {
        const element = await mountLoaded();
        element.isSaved = true;
        resetCalls();

        button(element, 'Activate').click();
        await flush();

        const activation = calls.filter(c => c.method === 'handleActivateTemplate');
        expect(activation.map(c => c.child)).toEqual(['content', 'table', 'related', 'header', 'footer']);
        activation.forEach(c => expect(c.args).toEqual([true, 'Account']));
        expect(activateTemplate).toHaveBeenCalledWith({ templateId: 'a00TEMPLATE', parentId: null, isActive: true });
    });

    it('leaves everything as it was when the picture review is cancelled', async () => {
        getPictures.mockResolvedValueOnce([{ documentId: '069A', access: 'NONE', canShare: true, places: [] }]);
        jest.spyOn(DxPictureSharingModal, 'open').mockResolvedValueOnce(undefined);
        const element = await mountLoaded();
        element.isSaved = true;
        resetCalls();

        button(element, 'Activate').click();
        await flush();

        expect(calls.filter(c => c.method === 'handleActivateTemplate')).toHaveLength(0);
        expect(activateTemplate).not.toHaveBeenCalled();
        expect(button(element, 'Activate')).not.toBeUndefined();
    });

    it('does not activate while there are unsaved changes', async () => {
        const element = await mountLoaded();
        element.isSaved = false;
        resetCalls();

        button(element, 'Activate').click();
        await flush();

        expect(calls.filter(c => c.method === 'handleActivateTemplate')).toHaveLength(0);
        expect(activateTemplate).not.toHaveBeenCalled();
    });

    // Edit Properties: a description-only save wiped the template's Apex class / flow because the choice made in an
    // earlier visit of the dialog (editTemp) was kept and sent again.
    it('sends no class or flow change when the dialog is saved without touching them, even after an earlier visit', async () => {
        gettemplatedata.mockResolvedValue([{}]);
        updateTemplateDetails.mockResolvedValue();
        const element = await mountLoaded();
        element.isSaved = true;
        getAllPopupMessages.emit({ TEMPLATE_DESIGN_UPDATED: " updated" });
        const open = async () => {
            element.shadowRoot.querySelector('[title="Edit Properties"]').click();
            await flush();
            jest.advanceTimersByTime(1000);
            await flush();
        };
        const save = async () => {
            const form = element.shadowRoot.querySelector('lightning-record-edit-form');
            form.dispatchEvent(new CustomEvent('success', { detail: { id: 'a00TEMPLATE', fields: { Name: { value: 'Test Template' }, DxCPQ__Version_Number__c: { value: 1 } } } }));
            await flush();
        };

        await open();
        const search = element.shadowRoot.querySelector('[data-id="object"]');
        search.dispatchEvent(new CustomEvent('selectedcategoryvalues', { detail: { values: [] } }));
        await save();
        updateTemplateDetails.mockClear();

        await open();
        await save();

        expect(updateTemplateDetails).toHaveBeenCalledTimes(1);
        expect(updateTemplateDetails.mock.calls[0][0].templateData).toEqual({});
    });

    // Edit Properties: the Flow / Apex class switch kept an earlier unsaved choice for a template that has neither.
    it('starts the Flow / Apex class switch from the saved template each time the dialog opens', async () => {
        gettemplatedata.mockResolvedValue([{}]);
        const element = await mountLoaded();
        element.isSaved = true;
        const open = async () => {
            element.shadowRoot.querySelector('[title="Edit Properties"]').click();
            await flush();
            jest.advanceTimersByTime(1000);
            await flush();
        };

        await open();
        const toggle = () => element.shadowRoot.querySelector('input[name="checkbox-toggle-16"]');
        toggle().checked = true;
        toggle().dispatchEvent(new CustomEvent('change'));
        await flush();
        expect(toggle().checked).toBe(true);
        await open();

        expect(toggle().checked).toBe(false);
    });

    // Delete: a template someone else already deleted must leave the list and say why, not stay in it with a technical error.
    it('takes a template that no longer exists off the list', async () => {
        const gone = { body: { message: 'This template no longer exists or you do not have access to it. Refresh the list.' } };
        deleteTemplate.mockRejectedValue(gone);
        const element = await mountLoaded();
        element.isSaved = true;
        const removed = jest.fn();
        element.addEventListener('deletetemplate', removed);

        button(element, 'Delete').click();
        await flush();
        [...element.shadowRoot.querySelectorAll('lightning-button')].filter(b => b.label === 'Delete').pop().click();
        await flush();

        expect(deleteTemplate).toHaveBeenCalledTimes(1);
        expect(removed).toHaveBeenCalledTimes(1);
    });

    it('keeps a template on the list when its delete fails for another reason', async () => {
        deleteTemplate.mockRejectedValue({ body: { message: 'Insufficient access' } });
        const element = await mountLoaded();
        element.isSaved = true;
        const removed = jest.fn();
        element.addEventListener('deletetemplate', removed);

        button(element, 'Delete').click();
        await flush();
        [...element.shadowRoot.querySelectorAll('lightning-button')].filter(b => b.label === 'Delete').pop().click();
        await flush();

        expect(deleteTemplate).toHaveBeenCalledTimes(1);
        expect(removed).not.toHaveBeenCalled();
    });

    it('clamps negative classic page margins to 0 in Page properties', async () => {
        const element = await mountLoaded();
        element.shadowRoot.querySelector('[title="Configure Page properties"]').click();
        await flush();

        const bottomInput = element.shadowRoot.querySelector('lightning-input[data-id="bottomMarginVal"]');
        bottomInput.value = -50;
        bottomInput.dispatchEvent(new CustomEvent('change'));
        await flush();

        expect(bottomInput.value).toBe(0);
    });
});

describe('Edit Template name', () => {
    it('is wired to refuse a name of only spaces', () => {
        const markup = require('fs').readFileSync(require.resolve('../templateDesignerCMP.html'), 'utf8');
        expect(markup).toContain('onsubmit={handleEditSubmit}');
        expect(markup).toContain('Filled table or related list cells will hide the watermark');
        const code = require('fs').readFileSync(require.resolve('../templateDesignerCMP.js'), 'utf8');
        expect(code).toContain('Enter a template name.');
    });
});

describe('Classic designer fixes (U43, U45)', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
        resetCalls();
        getDomainUrl.mockResolvedValue('https://example.my.salesforce.com');
        getClassNames.mockResolvedValue({});
        getFlowNames.mockResolvedValue({});
        getPDFLinks.mockResolvedValue([]);
        getAllUserLanguages.mockResolvedValue([{ label: 'English', value: 'en_US' }]);
        getAllDocumentTemplateSections.mockResolvedValue(sections());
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

    it('keeps at most one section highlighted when switching between header, sections, and footer (U43)', async () => {
        const element = mount();
        await flush();
        jest.advanceTimersByTime(2500);
        await flush();

        expect(element.shadowRoot.querySelectorAll('.grabable.active')).toHaveLength(1);

        const sectionRow = element.shadowRoot.querySelector('[data-sectiontype="Context"]');
        sectionRow.click();
        await flush();
        expect(element.shadowRoot.querySelectorAll('.grabable.active')).toHaveLength(1);

        const footerRow = element.shadowRoot.querySelector('[data-sectiontype="Footer"]');
        footerRow.click();
        await flush();
        expect(element.shadowRoot.querySelectorAll('.grabable.active')).toHaveLength(1);
    });

    it('shows a message when Preview is clicked without choosing a record (U45)', async () => {
        const element = mount();
        await flush();
        jest.advanceTimersByTime(2500);
        await flush();
        element.isSaved = true;

        button(element, 'Preview').click();
        await flush();

        const previewBtn = [...element.shadowRoot.querySelectorAll('lightning-button')]
            .find(b => b.label === 'Preview' && b.title === 'preview');
        expect(previewBtn.disabled).toBeFalsy();

        previewBtn.click();
        await flush();

        const alert = element.shadowRoot.querySelector('[role="alert"]');
        expect(alert).not.toBeNull();
        expect(alert.textContent).toContain('Select a record to preview.');
    });

    it('spells permanently correctly in the delete confirmation (U45)', () => {
        const markup = require('fs').readFileSync(require.resolve('../templateDesignerCMP.html'), 'utf8');
        expect(markup).toContain('permanently');
        expect(markup).not.toContain('permanantly');
    });

    it('locks editing, disables actions, keeps Preview enabled, and emits switchbuilder when templateLocked is true', async () => {
        getState.mockResolvedValue({ templateLocked: true });
        const element = await mountLoaded();

        const banner = element.shadowRoot.querySelector('.locked-builder-banner');
        expect(banner).not.toBeNull();
        expect(banner.textContent).toContain('new builder');
        expect(button(element, 'Activate').disabled).toBe(true);
        expect(button(element, 'Delete').disabled).toBe(true);
        expect(button(element, 'Preview').disabled).toBeFalsy();

        const sectionRow = element.shadowRoot.querySelector('[data-sectiontype="Context"]');
        expect(sectionRow.draggable).toBe(false);

        const switchHandler = jest.fn();
        element.addEventListener('switchbuilder', switchHandler);
        element.shadowRoot.querySelector('.locked-switch-btn').click();
        expect(switchHandler).toHaveBeenCalledTimes(1);

        ['Section : Context', 'Section : Related Objects', 'Section : Clause', 'Section : Table'].forEach(title => {
            expect(element.shadowRoot.querySelector(`lightning-button-icon[title="${title}"]`).disabled).toBe(true);
        });
    });

    it('disables or hides change controls and shows the locked note in view-only dialogs when templateLocked is true', async () => {
        getState.mockResolvedValue({ templateLocked: true });
        gettemplatedata.mockResolvedValue([{}]);
        const currectUserLang = require('@salesforce/apex/LanguageTranslatorClass.currectUserLang').default;
        const selectedLangMethod = require('@salesforce/apex/LanguageTranslatorClass.selectedLangMethod').default;
        currectUserLang.mockResolvedValue('English');
        selectedLangMethod.mockResolvedValue([]);

        const element = await mountLoaded();
        element.isSaved = true;

        // Edit Properties
        element.shadowRoot.querySelector('[title="Edit Properties"]').click();
        await flush();
        expect(element.shadowRoot.querySelector('.locked-dialog-note').textContent).toContain('only be edited in the new builder');
        const editInputFields = [...element.shadowRoot.querySelectorAll('lightning-input-field')];
        expect(editInputFields.map(f => f.fieldName)).toEqual(['Name', 'DxCPQ__Description__c']);
        editInputFields.forEach(field => expect(field.disabled).toBe(true));
        expect(element.shadowRoot.querySelector('input[name="checkbox-toggle-16"]').disabled).toBe(true);
        expect(element.shadowRoot.querySelector('c-search-category').disabled).toBe(true);
        expect([...element.shadowRoot.querySelectorAll('lightning-button')].find(b => b.label === 'Save' || b.type === 'submit')).toBeUndefined();

        // Watermark Settings (opened from Edit Properties)
        button(element, 'Watermark Settings').click();
        await flush();
        expect(element.shadowRoot.querySelector('.locked-dialog-note').textContent).toContain('only be edited in the new builder');
        expect(element.shadowRoot.querySelector('lightning-input[data-label="watermarkText"]').disabled).toBe(true);
        expect(element.shadowRoot.querySelector('input[type="file"]').disabled).toBe(true);
        expect(element.shadowRoot.querySelector('.slds-modal__footer button.slds-button_brand')).toBeNull();

        // Page Properties
        element.shadowRoot.querySelector('[title="Configure Page properties"]').click();
        await flush();
        expect(element.shadowRoot.querySelector('.locked-dialog-note').textContent).toContain('only be edited in the new builder');
        expect(element.shadowRoot.querySelector('lightning-input[data-id="bottomMarginVal"]').disabled).toBe(true);
        expect([...element.shadowRoot.querySelectorAll('.slds-modal__footer lightning-button')].find(b => b.label === 'Save').disabled).toBe(true);
        element.shadowRoot.querySelector('.slds-modal__footer button.slds-button_neutral').click();
        await flush();

        // Translations
        element.shadowRoot.querySelector('button.la-language').click();
        await flush();
        const transModal = element.shadowRoot.querySelector('c-modal[data-id="translation"]');
        expect(transModal.querySelector('.locked-dialog-note').textContent).toContain('only be edited in the new builder');
        expect(transModal.querySelector('[data-id="importTranslation"]').disabled).toBe(true);
        expect(transModal.querySelector('lightning-button-icon[title="Delete"]').disabled).toBe(true);
        expect(transModal.querySelector('lightning-button-icon[title="New"]').disabled).toBe(true);
        expect(transModal.querySelector('lightning-rich-text-toolbar-button').disabled).toBe(true);
        expect([...transModal.querySelectorAll('lightning-button')].find(b => b.label === 'Save').disabled).toBe(true);
    });

    it('re-checks the lock right before saving from an already-open tab', async () => {
        getState.mockResolvedValueOnce({ templateLocked: false });
        const element = await mountLoaded();
        expect(element.shadowRoot.querySelector('.locked-builder-banner')).toBeNull();

        getState.mockResolvedValueOnce({ templateLocked: true });
        element.isSaved = true;
        button(element, 'Activate').click();
        await flush();

        expect(activateTemplate).not.toHaveBeenCalled();
        expect(element.shadowRoot.querySelector('.locked-builder-banner')).not.toBeNull();
    });
});
