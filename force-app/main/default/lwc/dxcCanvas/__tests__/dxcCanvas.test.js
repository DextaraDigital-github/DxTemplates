// The canvas screen: choosing a template, and editing its sections in the existing section editors (in-page view) with the canvas following
// what was saved.
import { createElement } from 'lwc';
import DxcCanvas from 'c/dxcCanvas';
import getTemplates from '@salesforce/apex/DxcCanvasController.getTemplates';
import getCanvas from '@salesforce/apex/DxcCanvasController.getCanvas';
import getMissingFonts from '@salesforce/apex/DxFontController.getMissingFonts';
import getLivePreviewForLanguage from '@salesforce/apex/DxcCanvasController.getLivePreviewForLanguage';
import getAllUserLanguages from '@salesforce/apex/LanguageTranslatorClass.getAllUserLanguages';
import saveItem from '@salesforce/apex/DxcCanvasLayoutController.saveItem';
import deleteItem from '@salesforce/apex/DxcCanvasLayoutController.deleteItem';
import saveBandPins from '@salesforce/apex/DxcCanvasLayoutController.saveBandPins';
import saveSequences from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionSequences';
import DxcCanvasPreview from 'c/dxcCanvasPreview';
import DxcTranslations from 'c/dxcTranslations';
import DxcTemplateDetails from 'c/dxcTemplateDetails';
import DxcTemplateClone from 'c/dxcTemplateClone';
import DxcTemplateNew from 'c/dxcTemplateNew';
import DxcTemplateHome from 'c/dxcTemplateHome';
import DxcAdminSettings from 'c/dxcAdminSettings';
import getFeatures from '@salesforce/apex/DxAdminController.getFeatures';
import DxcPageSettings from 'c/dxcPageSettings';
import DxcWatermark from 'c/dxcWatermark';
import DxcSectionFilter from 'c/dxcSectionFilter';
import DxcCopySectionModal from 'c/dxcCopySectionModal';
import LightningConfirm from 'lightning/confirm';
import activateTemplate from '@salesforce/apex/SaveDocumentTemplate.activateTemplate';
import getPictures from '@salesforce/apex/DxPictureSharingController.getPictures';
import activateWithPictures from '@salesforce/apex/DxPictureSharingController.activate';
import DxPictureSharingModal from 'c/dxPictureSharingModal';
jest.mock('@salesforce/apex/DxPictureSharingController.getPictures', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxPictureSharingController.activate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
import deleteTemplate from '@salesforce/apex/SaveDocumentTemplate.deleteTemplate';
import deletetemplate from '@salesforce/apex/SaveDocumentTemplatesection.deletetemplate';
import duplicateSection from '@salesforce/apex/DxcCopySectionController.duplicate';
import undoCopy from '@salesforce/apex/DxcCopySectionController.undo';
import markTemplate from '@salesforce/apex/DxBuilderController.markTemplate';
import { calls as editorCalls, reset as resetEditorCalls } from '../../../../../../jest-mocks/designer/recorder';

// the last template opened is remembered in the browser: every test starts as a first visit
beforeEach(() => window.localStorage.clear());

jest.mock('@salesforce/apex/DxcCanvasController.getTemplates', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.getCanvas', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxFontController.getMissingFonts', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasController.getLivePreviewForLanguage', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LanguageTranslatorClass.getAllUserLanguages', () => {
    const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
    return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
}, { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasLayoutController.saveItem', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasLayoutController.deleteItem', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCanvasLayoutController.saveBandPins', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionSequences', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('c/dxcCanvasPreview', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcTranslations', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcTemplateDetails', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/templateHeader', () => require('../../../../../../jest-mocks/designer/templateHeaderStub'));
jest.mock('c/templateFooter', () => require('../../../../../../jest-mocks/designer/templateFooterStub'));
jest.mock('c/templateContentDetails', () => require('../../../../../../jest-mocks/designer/templateContentDetailsStub'));
jest.mock('c/dxcTableEditor', () => require('../testStubs/dxcTableEditorSectionsStub'));
jest.mock('c/templateRelatedObjects', () => require('../../../../../../jest-mocks/designer/templateRelatedObjectsStub'));
jest.mock('c/dxApexCache', () => ({ getPDFLinks: jest.fn(() => Promise.resolve([{ label: 'help' }])) }), { virtual: true });
jest.mock('c/dxcTemplateClone', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcTemplateNew', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcTemplateHome', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcPageSettings', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcWatermark', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcSectionFilter', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('c/dxcCopySectionModal', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('lightning/confirm', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.activateTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplate.deleteTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.deletetemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCopySectionController.duplicate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCopySectionController.undo', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxBuilderController.markTemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

jest.mock('c/dxcAdminSettings', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('@salesforce/apex/DxAdminController.getFeatures', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve());
// a click that closes a menu or popover finishes on a timer: wait for it
const settle = () => new Promise(resolve => setTimeout(resolve, 5)).then(flush);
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

async function openTemplate(names = ['Intro', 'Prices'], data = canvas(names)) {
    getCanvas.mockResolvedValue(data);
    const element = createElement('c-dxc-canvas', { is: DxcCanvas });
    document.body.appendChild(element);
    getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
    getAllUserLanguages.emit([{ value: 'en_US', label: 'English' }, { value: 'fr', label: 'French' }]);
    await flush();
    pickTemplate(element, 'T1');
    await flush();
    return element;
}
// choosing a template in the Templates drawer
const pickTemplate = (element, id) => find(element, 'c-dxc-template-drawer').dispatchEvent(new CustomEvent('select', { detail: { id } }));
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const clickIcon = (element, selector) => {
    const btn = find(element, selector);
    btn.shadowRoot.querySelector('button').click();
};
// opens the Add section menu in the left panel and clicks Add Existing Section
const clickAddExisting = async element => {
    clickIcon(element, 'c-dxc-icon-button.add');
    await flush();
    find(element, '.add-existing').click();
};
const editorView = element => find(element, 'c-dxc-section-editor-view');
const editorChild = (element, selector = '[data-editor]') => {
    const view = editorView(element);
    return view ? view.shadowRoot.querySelector(selector) : null;
};
const openPinPopover = async (element, name) => {
    clickIcon(element, `.pin-toolbar .pin-tb-${name}`);
    await flush();
};
const typeStepper = (element, selector, value) => {
    const stepper = find(element, selector);
    const input = stepper.shadowRoot.querySelector('input');
    input.value = String(value);
    input.dispatchEvent(new CustomEvent('input'));
    return stepper;
};
const blurStepper = (element, selector) => {
    find(element, selector).shadowRoot.querySelector('input').dispatchEvent(new CustomEvent('blur'));
};
const stepStepper = (element, selector, dir) => {
    find(element, selector).shadowRoot.querySelector(`lightning-button-icon.stepper-${dir > 0 ? 'inc' : 'dec'}`).click();
};

// The canvas scrolls a panel by setting its scrollTop (never scrollIntoView, which would move the Salesforce page).
const panelScroll = jest.fn();
const watchPanelScroll = () => {
    panelScroll.mockClear();
    Object.defineProperty(HTMLElement.prototype, 'scrollTop', {
        configurable: true,
        get() { return this.zzScrollTop || 0; },
        set(value) { this.zzScrollTop = value; panelScroll(value); }
    });
};

describe('c-dxc-canvas: no right panel and Template details dialog (U2)', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('shows one template button with a placeholder before a template is chosen, and no separate New, Templates or dropdown', async () => {
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        await flush();

        const button = find(element, 'button.pick');
        expect(button).not.toBeNull();
        expect(button.textContent).toContain('Choose a template');
        expect(button.title).toBeTruthy();
        expect(find(element, 'c-dxc-icon-button.new-template')).toBeNull();
        expect(find(element, 'c-dxc-icon-button.template-home')).toBeNull();
        expect(find(element, 'lightning-combobox.pick')).toBeNull();
    });

    it('shows the current template on the button and opens and closes the drawer with the button, Escape, the X and a click outside', async () => {
        const element = await openTemplate(['Intro']);
        expect(find(element, 'button.pick').textContent).toContain('(v1) Grant · Account');
        expect(find(element, 'button.pick').title).toBe('Grant');
        const drawer = find(element, 'c-dxc-template-drawer');
        expect(drawer.open).toBe(false);

        find(element, 'button.pick').click();
        await flush();
        expect(drawer.open).toBe(true);
        expect(drawer.currentId).toBe('T1');
        expect(drawer.templates).toHaveLength(1);

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await flush();
        expect(drawer.open).toBe(false);

        find(element, 'button.pick').click();
        await flush();
        drawer.dispatchEvent(new CustomEvent('close'));
        await flush();
        expect(drawer.open).toBe(false);

        find(element, 'button.pick').click();
        await flush();
        expect(drawer.open).toBe(true);
        // a click on the page (outside the button and the drawer) closes it once the click has finished
        find(element, '.bar').click();
        await new Promise(resolve => setTimeout(resolve, 5));
        await flush();
        expect(drawer.open).toBe(false);
    });

    it('keeps the drawer open for clicks on the button area and inside the drawer', async () => {
        const element = await openTemplate(['Intro']);
        const drawer = find(element, 'c-dxc-template-drawer');
        find(element, 'button.pick').click();
        await flush();
        drawer.click();
        await new Promise(resolve => setTimeout(resolve, 5));
        await flush();
        expect(drawer.open).toBe(true);
    });

    it('opens Templates and loads a chosen template after the unsaved-changes check', async () => {
        const element = await openTemplate(['Intro']);
        find(element, 'button.pick').click();
        await flush();
        find(element, 'c-dxc-template-drawer').dispatchEvent(new CustomEvent('full'));
        await flush();

        expect(find(element, 'c-dxc-template-drawer').open).toBe(false);
        expect(DxcTemplateHome.open).toHaveBeenCalledTimes(1);
        const options = DxcTemplateHome.open.mock.calls[0][0];
        expect(options.size).toBe('large');
        expect(typeof options.whenOpen).toBe('function');
        expect(typeof options.whenDeleted).toBe('function');

        getCanvas.mockResolvedValue(canvas(['Opened from Templates']));
        await options.whenOpen('T2');
        expect(getCanvas).toHaveBeenLastCalledWith({ templateId: 'T2' });

        // the list window keeps the drawer's list current
        options.whenListed([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }, { id: 'T2', name: 'New', relatedTo: 'Case', versionNumber: 1 }]);
        await flush();
        expect(find(element, 'c-dxc-template-drawer').templates).toHaveLength(2);
    });

    it('picks a template in the drawer: closes the drawer and loads it', async () => {
        const element = await openTemplate(['Intro']);
        find(element, 'button.pick').click();
        await flush();
        getCanvas.mockResolvedValue({ ...canvas(['Other']), template: { ...template, id: 'T2', name: 'Second' } });
        pickTemplate(element, 'T2');
        await flush();
        await flush();
        expect(getCanvas).toHaveBeenCalledWith({ templateId: 'T2' });
        expect(find(element, 'c-dxc-template-drawer').open).toBe(false);
    });

    it('opens the New template dialog and loads the created template', async () => {
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        await flush();

        find(element, 'button.pick').click();
        await flush();
        find(element, 'c-dxc-template-drawer').dispatchEvent(new CustomEvent('new'));
        await flush();
        expect(find(element, 'c-dxc-template-drawer').open).toBe(false);

        expect(DxcTemplateNew.open).toHaveBeenCalledTimes(1);
        const options = DxcTemplateNew.open.mock.calls[0][0];
        expect(options.size).toBe('small');
        expect(typeof options.whenCreated).toBe('function');

        getCanvas.mockResolvedValue({ ...canvas(['Intro']), template: { ...template, id: 'T2' } });
        await options.whenCreated('T2');
        expect(getCanvas).toHaveBeenCalledWith({ templateId: 'T2' });
    });

    it('renders no right panel or Selected/Template tabs in the DOM', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        expect(find(element, '.right')).toBeNull();
        expect(find(element, 'lightning-button.tab-item')).toBeNull();
        expect(find(element, 'lightning-button.tab-template')).toBeNull();
    });

    it('asks about pictures before activating, and does nothing when that is cancelled', async () => {
        getPictures.mockResolvedValue([{ documentId: '069A', access: 'NONE', canShare: true, places: [] }]);
        activateWithPictures.mockResolvedValue({ failed: [] });
        const open = jest.spyOn(DxPictureSharingModal, 'open');
        const element = await openTemplate(['Intro']);
        activateTemplate.mockClear();

        open.mockResolvedValueOnce(undefined);
        clickIcon(element, 'c-dxc-icon-button.activate');
        await flush();
        expect(activateTemplate).not.toHaveBeenCalled();
        expect(activateWithPictures).not.toHaveBeenCalled();

        open.mockResolvedValueOnce({ choices: [{ documentId: '069A', audience: 'ALL' }], skipped: false });
        clickIcon(element, 'c-dxc-icon-button.activate');
        await flush();
        expect(activateWithPictures).toHaveBeenCalledWith(expect.objectContaining({ choicesJson: JSON.stringify([{ documentId: '069A', audience: 'ALL' }]) }));
        expect(activateTemplate).not.toHaveBeenCalled();
        open.mockRestore();
        getPictures.mockReset();
    });

    it('opens Template details dialog from the top bar icon with template data and callbacks', async () => {
        activateTemplate.mockResolvedValue({ DxCPQ__Previously_Active__c: true });
        deleteTemplate.mockResolvedValue(undefined);
        const withVersions = {
            ...canvas(['Intro']),
            versions: [{ id: 'T1', versionNumber: 1, active: false }, { id: 'T0', versionNumber: 0, active: true }]
        };
        getCanvas.mockResolvedValue(withVersions);

        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        const templateBtn = find(element, 'c-dxc-icon-button.template-details');
        expect(templateBtn).not.toBeNull();
        expect(templateBtn.icon).toBe('utility:description');
        expect(templateBtn.tooltip).toBe('Template properties');

        templateBtn.shadowRoot.querySelector('button').click();
        await flush();
        expect(DxcTemplateDetails.open).toHaveBeenCalledTimes(1);
        const opts = DxcTemplateDetails.open.mock.calls[0][0];
        expect(opts.size).toBe('large');
        expect(opts.templateInfo).toEqual(template);
        expect(opts.versions).toHaveLength(2);

        // The dialog holds the properties form itself, so it only needs to say when something was saved
        expect(opts.whenProperties).toBeUndefined();
        expect(opts.whenPageSettings).toBeUndefined();
        expect(opts.whenClone).toBeUndefined();
        expect(opts.whenActivate).toBeUndefined();
        expect(opts.whenDelete).toBeUndefined();
        opts.whenChanged();
        await flush();
        expect(getCanvas).toHaveBeenCalledTimes(2);

        // Page settings: the link in the top bar
        find(element, '.page-setup-label').click();
        expect(DxcPageSettings.open).toHaveBeenCalledTimes(1);
        DxcPageSettings.open.mock.calls[0][0].whenSaved('{}');
        await flush();
        expect(getCanvas).toHaveBeenCalledTimes(3);

        // Watermark toolbar button
        clickIcon(element, 'c-dxc-icon-button.watermark');
        expect(DxcWatermark.open).toHaveBeenCalledTimes(1);
        DxcWatermark.open.mock.calls[0][0].whenSaved();
        await flush();
        expect(getCanvas).toHaveBeenCalledTimes(4);

        // Save as: icon in the top bar
        clickIcon(element, 'c-dxc-icon-button.save-as');
        await flush();
        expect(DxcTemplateClone.open).toHaveBeenCalledTimes(1);
        getCanvas.mockResolvedValue({ ...canvas(['Copy']), template: { ...template, id: 'T2', name: 'Grant v2' } });
        DxcTemplateClone.open.mock.calls[0][0].whenCreated({ id: 'T2', name: 'Grant v2' });
        await flush();
        expect(getCanvas).toHaveBeenLastCalledWith({ templateId: 'T2' });

        // Select version callback
        getCanvas.mockResolvedValue({ ...canvas(['Old']), template: { ...template, id: 'T0' } });
        opts.whenSelectVersion('T0');
        await flush();
        expect(getCanvas).toHaveBeenLastCalledWith({ templateId: 'T0' });

        // Activate: icon in the top bar
        clickIcon(element, 'c-dxc-icon-button.activate');
        await flush();
        expect(activateTemplate).toHaveBeenCalledWith({ templateId: 'T0', parentId: 'T1', isActive: true });

        // Delete: icon in the top bar, only after the user confirms
        LightningConfirm.open.mockResolvedValueOnce(false);
        clickIcon(element, 'c-dxc-icon-button.delete');
        await flush();
        expect(deleteTemplate).not.toHaveBeenCalled();
        LightningConfirm.open.mockResolvedValueOnce(true);
        clickIcon(element, 'c-dxc-icon-button.delete');
        await flush();
        expect(deleteTemplate).toHaveBeenCalledWith({ templateId: 'T0' });
        expect(find(element, '.designer')).toBeNull();
    });

    it('shows Save as, Activate and Delete as icons in the top bar, in that order, with a red Delete', async () => {
        const element = await openTemplate();
        const bar = [...element.shadowRoot.querySelectorAll('.bar c-dxc-icon-button')].map(b => b.className);
        expect(bar.indexOf('save-as')).toBeGreaterThan(-1);
        expect(bar.indexOf('save-as')).toBeLessThan(bar.indexOf('activate'));
        expect(bar.indexOf('activate')).toBeLessThan(bar.indexOf('delete'));
        expect(bar.indexOf('delete')).toBeLessThan(bar.indexOf('full-screen'));
        // groups: template, content view, language (with translations and preview), template actions, full screen last
        expect(bar.filter(c => ['template-details', 'translations', 'preview', 'save-as', 'activate', 'delete', 'full-screen'].includes(c))).toEqual(['template-details', 'translations', 'preview', 'save-as', 'activate', 'delete', 'full-screen']);
        expect(find(element, 'c-dxc-icon-button.save-as').icon).toBe('utility:copy');
        expect(find(element, 'c-dxc-icon-button.activate').label).toBe('Activate');
        expect(find(element, 'c-dxc-icon-button.activate').icon).toBe('utility:check');
        expect(find(element, 'c-dxc-icon-button.activate').tooltip).toBe('Activate this template');
        expect(find(element, 'c-dxc-icon-button.watermark').icon).toBe('dxc:watermark');
        const del = find(element, 'c-dxc-icon-button.delete');
        expect(del.variant).toBe('destructive');
        expect(del.disabled).toBe(false);
        expect(del.shadowRoot.querySelector('button').classList.contains('variant-destructive')).toBe(true);
    });

    it('shows Deactivate and disables Delete in the top bar for an active template', async () => {
        const data = canvas(['Intro']);
        data.template = { ...data.template, active: true };
        const element = await openTemplate(['Intro'], data);
        expect(find(element, 'c-dxc-icon-button.activate').label).toBe('Deactivate');
        expect(find(element, 'c-dxc-icon-button.activate').icon).toBe('utility:ban');
        expect(find(element, 'c-dxc-icon-button.activate').tooltip).toBe('Deactivate this template');
        expect(find(element, 'c-dxc-icon-button.delete').disabled).toBe(true);
    });
});

describe('c-dxc-canvas: editing sections in page (U3)', () => {
    beforeEach(() => resetEditorCalls());
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('switches to the in-page editor view on Edit icon and Back returns with selection and scroll position', async () => {
        const element = await openTemplate();
        const middle = find(element, '.middle');
        middle.scrollTop = 140;
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();

        const view = editorView(element);
        expect(view).not.toBeNull();
        expect(find(element, '.paper')).toBeNull();
        expect(view.templateInfo).toEqual(template);
        expect(view.section).toEqual({ id: 'S1', type: 'Context', name: 'Intro', sequence: 0 });
        expect(view.shadowRoot.querySelector('.breadcrumb').textContent).toBe('Grant > Intro (Text)');
        const child = editorChild(element, 'c-template-content-details');
        expect(child).not.toBeNull();
        expect(child.sectionrecordid).toBe('S1');

        view.shadowRoot.querySelector('lightning-button-icon.back-btn').click();
        await flush();
        expect(editorView(element)).toBeNull();
        expect(find(element, '.paper')).not.toBeNull();
        expect(find(element, '.block.selected').textContent).toContain('Intro');
        expect(find(element, '.middle').scrollTop).toBe(140);
    });

    it('also opens the in-page editor when the section is double clicked on the page', async () => {
        const element = await openTemplate();
        findAll(element, '.block')[1].dispatchEvent(new CustomEvent('dblclick'));
        await flush();
        expect(editorView(element).section).toMatchObject({ id: 'S2', type: 'Table' });
        expect(editorChild(element, 'c-dxc-table-editor')).not.toBeNull();
    });

    it('opens the header editor in-page from the header of the page', async () => {
        const element = await openTemplate();
        find(element, '.band.header').click();
        await flush();
        expect(editorView(element).section).toMatchObject({ id: 'H', type: 'Header' });
        expect(editorChild(element, 'c-template-header')).not.toBeNull();
    });

    it('always shows a header strip and a footer strip beside the page, to add or edit them in-page', async () => {
        const element = await openTemplate();
        const headerStrip = find(element, '.strip.header-strip');
        const footer = find(element, '.strip.footer-strip');
        expect(headerStrip.textContent).toContain('Edit header');
        expect(footer.textContent).toContain('Add footer');

        headerStrip.click();
        await flush();
        expect(editorView(element).section).toMatchObject({ id: 'H', type: 'Header' });
        editorView(element).shadowRoot.querySelector('lightning-button-icon.back-btn').click();
        await flush();

        find(element, '.strip.footer-strip').click();
        await flush();
        expect(editorView(element).newType).toBe('Footer');
        expect(editorView(element).section).toBeUndefined();
        expect(editorChild(element, 'c-template-footer')).not.toBeNull();
    });

    it('offers nothing to add on a locked template', async () => {
        const data = canvas(['Intro']);
        data.template = { ...data.template, active: true };
        const element = await openTemplate(['Intro'], data);
        expect(find(element, '.strip.header-strip').textContent).toContain('View header');
        expect(find(element, '.strip.footer-strip')).toBeNull();
        for (const name of ['add', 'add-text', 'add-pin', 'add-space']) {
            const button = find(element, 'c-dxc-icon-button.' + name);
            expect(button.disabled).toBe(true);
            expect(button.tooltip).toContain('Save as');
        }
    });

    it('adds a space between sections, saved as its own item', async () => {
        const element = await openTemplate();
        clickIcon(element, 'c-dxc-icon-button.add-space');
        await flush();
        expect(find(element, '.space-label').textContent).toBe('Space 5 mm');

        find(element, 'c-dxc-number-stepper.space-mm').whenChange({ value: 12 });
        await flush();
        expect(find(element, '.space-label').textContent).toBe('Space 12 mm');

        saveItem.mockResolvedValue('S_SPACE');
        saveSequences.mockResolvedValue();
        find(element, '.save-layout').click();
        await flush();
        const sent = saveItem.mock.calls.map(c => JSON.parse(c[0].itemJson));
        expect(sent).toContainEqual({ kind: 'space', heightMm: 12 });
    });

    it('offers to add a header when the template has none', async () => {
        const data = canvas(['Intro']);
        data.sections = data.sections.filter(s => s.type !== 'Header');
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();
        const headerStrip = find(element, '.strip.header-strip');
        expect(headerStrip.textContent).toContain('Add header');
        headerStrip.click();
        await flush();
        expect(editorView(element).newType).toBe('Header');
        expect(editorChild(element, 'c-template-header')).not.toBeNull();
    });

    it('adds a section: the in-page editor opens empty at the next position', async () => {
        const element = await openTemplate();
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        find(element, '.add-item[data-value="Table"]').click();
        await flush();
        expect(editorView(element).newType).toBe('Table');
        expect(editorView(element).position).toBe(2);
        expect(editorView(element).section).toBeUndefined();
        expect(editorChild(element, 'c-dxc-table-editor')).not.toBeNull();
    });

    it('offers a footer to add only when the template has none', async () => {
        const element = await openTemplate();
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        const values = findAll(element, '.add-item:not(.add-existing)').map(i => i.dataset.value);
        expect(values).toContain('Footer');
        expect(values).not.toContain('Header');
    });

    it('reloads the canvas and returns to the page when the editor saves a change', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();

        getCanvas.mockResolvedValue(canvas(['Intro changed', 'Prices', 'Added']));
        editorChild(element, 'c-template-content-details').dispatchEvent(new CustomEvent('savesectiondata', { detail: { Id: 'S1', Name: 'Intro changed' } }));
        await flush();

        expect(getCanvas).toHaveBeenCalledTimes(2);
        expect(editorView(element)).toBeNull();
        expect(find(element, '.paper')).not.toBeNull();
        const names = findAll(element, '.item').map(i => i.textContent);
        expect(names.join('|')).toContain('Intro changed');
        expect(names.join('|')).toContain('Added');
    });

    it('guards against unsaved changes when choosing another section from the left outline', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();

        // Clean editor -> switches without prompting
        findAll(element, '.item')[1].click();
        await flush();
        expect(LightningConfirm.open).not.toHaveBeenCalled();
        expect(editorView(element).section).toMatchObject({ id: 'S2', type: 'Table' });

        // Dirty editor -> prompts; cancel stays, confirm switches
        editorChild(element, 'c-dxc-table-editor').dispatchEvent(new CustomEvent('datasaved', { detail: false }));
        await flush();
        LightningConfirm.open.mockResolvedValue(false);
        findAll(element, '.item')[0].click();
        await flush();
        expect(LightningConfirm.open).toHaveBeenCalledWith(expect.objectContaining({
            message: 'Leave this section? Unsaved changes will be lost'
        }));
        expect(editorView(element).section).toMatchObject({ id: 'S2', type: 'Table' });

        LightningConfirm.open.mockResolvedValue(true);
        findAll(element, '.item')[0].click();
        await flush();
        expect(editorView(element).section).toMatchObject({ id: 'S1', type: 'Context' });
    });

    it('opens locked templates read-only in the in-page editor', async () => {
        getCanvas.mockResolvedValue({ ...canvas(['Intro']), template: { ...template, active: true, previouslyActive: true } });
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        findAll(element, '.block')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();

        expect(editorCalls.filter(c => c.method === 'handleActivateTemplate')[0].args).toEqual([true, 'Account']);
        expect(editorChild(element, 'c-template-content-details').documenttemplaterecord.DxCPQ__Previously_Active__c).toBe(false);
    });

    it('switches to full screen while editing and restores previous state on Back, save-and-return, and delete-and-return', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        expect(find(element, '.shell').classList.contains('full')).toBe(false);

        // Open editor when not in full screen -> enters full screen; Back restores non-full-screen
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();
        expect(find(element, '.shell').classList.contains('full')).toBe(true);

        // User can toggle full screen manually while editing, and Back still restores pre-editor state (false)
        clickIcon(element, 'c-dxc-icon-button.full-screen');
        await flush();
        expect(find(element, '.shell').classList.contains('full')).toBe(false);
        editorView(element).shadowRoot.querySelector('lightning-button-icon.back-btn').click();
        await flush();
        expect(find(element, '.shell').classList.contains('full')).toBe(false);

        // Save-and-return restores non-full-screen
        clickIcon(element, '.tb-edit');
        await flush();
        expect(find(element, '.shell').classList.contains('full')).toBe(true);
        getCanvas.mockResolvedValue(canvas(['Intro changed', 'Prices']));
        editorView(element).dispatchEvent(new CustomEvent('sectionsaved'));
        await flush();
        expect(editorView(element)).toBeNull();
        expect(find(element, '.shell').classList.contains('full')).toBe(false);

        // Delete-and-return restores non-full-screen
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();
        expect(find(element, '.shell').classList.contains('full')).toBe(true);
        getCanvas.mockResolvedValue(canvas(['Prices']));
        editorView(element).dispatchEvent(new CustomEvent('sectiondeleted'));
        await flush();
        expect(editorView(element)).toBeNull();
        expect(find(element, '.shell').classList.contains('full')).toBe(false);

        // When already in full screen before editing, Back and save-and-return keep full screen on
        clickIcon(element, 'c-dxc-icon-button.full-screen');
        await flush();
        expect(find(element, '.shell').classList.contains('full')).toBe(true);
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();
        expect(find(element, '.shell').classList.contains('full')).toBe(true);
        editorView(element).shadowRoot.querySelector('lightning-button-icon.back-btn').click();
        await flush();
        expect(find(element, '.shell').classList.contains('full')).toBe(true);
    });

    it('refreshes the layout baseline after sectionsaved so Save layout is not shown unless unsaved items exist', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();

        // Reload returns an updated/added section, with no unsaved layout items
        getCanvas.mockResolvedValue(canvas(['Intro', 'Prices', 'Added']));
        editorView(element).dispatchEvent(new CustomEvent('sectionsaved'));
        await flush();
        expect(find(element, 'lightning-button.save-layout')).toBeNull();

        // With an unsaved text block present, Save layout remains visible after sectionsaved
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        expect(find(element, 'lightning-button.save-layout')).not.toBeNull();
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, '.tb-edit');
        await flush();
        getCanvas.mockResolvedValue(canvas(['Intro v2', 'Prices', 'Added']));
        editorView(element).dispatchEvent(new CustomEvent('sectionsaved'));
        await flush();
        expect(find(element, 'lightning-button.save-layout')).not.toBeNull();
    });

    it('clears the outline highlight and page selection when editing the header or footer', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.item')[0].click();
        await flush();
        expect(find(element, '.item.selected')).not.toBeNull();
        expect(find(element, '.block.selected')).not.toBeNull();

        // Editing Header clears outline highlight and page selection
        find(element, '.band.header').click();
        await flush();
        expect(editorView(element).section).toMatchObject({ id: 'H', type: 'Header' });
        expect(find(element, '.item.selected')).toBeNull();
        editorView(element).shadowRoot.querySelector('lightning-button-icon.back-btn').click();
        await flush();
        expect(find(element, '.block.selected')).toBeNull();

        // Editing/adding Footer also clears outline highlight and page selection
        findAll(element, '.item')[1].click();
        await flush();
        expect(find(element, '.item.selected')).not.toBeNull();
        find(element, '.strip.footer-strip').click();
        await flush();
        expect(editorView(element).newType).toBe('Footer');
        expect(find(element, '.item.selected')).toBeNull();
    });

    // ----- saving the layout: text blocks and pinned items become sections (DxcCanvasLayoutController), the order is saved with the designer's Apex -----
    it('offers to save the layout only after a change, saves the order with the designer\'s Apex, and starts again from what was saved', async () => {
        saveSequences.mockResolvedValue('ok');
        const element = await openTemplate(['Intro', 'Prices']);
        expect(find(element, 'lightning-button.save-layout')).toBeNull();
        const handles = findAll(element, '.handle');
        const blocks = findAll(element, '.block');
        const dragStart = new CustomEvent('dragstart', { bubbles: true });
        Object.defineProperty(dragStart, 'dataTransfer', { value: { setData: jest.fn(), getData: () => handles[0].dataset.key } });
        handles[0].dispatchEvent(dragStart);
        blocks[1].dispatchEvent(new CustomEvent('drop', { bubbles: true }));
        await flush();
        const saved = canvas(['Intro', 'Prices']);
        saved.sections[1].sequence = 1; // Intro now second, Prices first
        saved.sections[2].sequence = 0;
        getCanvas.mockResolvedValue(saved);
        find(element, 'lightning-button.save-layout').click();
        await flush();
        expect(saveSequences).toHaveBeenCalledWith({ allSectionRecords: [{ Id: 'S2', DxCPQ__Sequence__c: 0 }, { Id: 'S1', DxCPQ__Sequence__c: 1 }] });
        expect(saveItem).not.toHaveBeenCalled();
        expect(getCanvas).toHaveBeenCalledTimes(2);
        expect(find(element, 'lightning-button.save-layout')).toBeNull();
    });

    it('saves a new text block as a section and puts it in its place with the id the server gave', async () => {
        saveSequences.mockResolvedValue('ok');
        saveItem.mockResolvedValue('NEWTEXT');
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.item')[0].click();
        await flush();
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        find(element, 'lightning-button.save-layout').click();
        await flush();
        expect(saveItem).toHaveBeenCalledTimes(1);
        const call = saveItem.mock.calls[0][0];
        expect(call.templateId).toBe('T1');
        expect(call.beforeSectionId).toBeNull();
        expect(JSON.parse(call.itemJson)).toEqual({ kind: 'text', text: 'Type here', newPage: false });
        expect(saveSequences).toHaveBeenCalledWith({ allSectionRecords: [{ Id: 'S1', DxCPQ__Sequence__c: 0 }, { Id: 'NEWTEXT', DxCPQ__Sequence__c: 1 }, { Id: 'S2', DxCPQ__Sequence__c: 2 }] });
    });

    it('saves a new auto pin as section-attached before the target block', async () => {
        saveSequences.mockResolvedValue('ok');
        saveItem.mockResolvedValue('NEWPIN');
        const element = await openTemplate(['Intro', 'Prices']);
        const mmPx = 96 / 25.4;
        find(element, '.paper').getBoundingClientRect = () => ({ top: 0, left: 0, width: 794, height: 1123 });
        const blocks = findAll(element, '.block');
        blocks[0].getBoundingClientRect = () => ({ top: 35 * mmPx, bottom: 80 * mmPx, left: 38, right: 756, width: 718, height: 45 * mmPx });
        blocks[1].getBoundingClientRect = () => ({ top: 95 * mmPx, bottom: 160 * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx });
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();
        find(element, 'lightning-button.save-layout').click();
        await flush();
        const call = saveItem.mock.calls[0][0];
        expect(call.beforeSectionId).toBe('S1');
        expect(JSON.parse(call.itemJson)).toMatchObject({ kind: 'pinned', attach: 'section', text: 'Pinned text' });
        expect(saveSequences).toHaveBeenCalledWith({ allSectionRecords: [{ Id: 'NEWPIN', DxCPQ__Sequence__c: 0 }, { Id: 'S1', DxCPQ__Sequence__c: 1 }, { Id: 'S2', DxCPQ__Sequence__c: 2 }] });
    });

    it('deletes a saved text block via the block toolbar delete icon', async () => {
        deletetemplate.mockResolvedValue('success');
        LightningConfirm.open.mockResolvedValue(true);
        const data = canvas(['Intro']);
        data.sections.push({ id: 'T1', name: 'Canvas Text', type: 'Context', sequence: 5, newPage: false, content: '<div></div>', layoutDetails: JSON.stringify({ kind: 'text', text: 'Saved text' }) });
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();
        const text = findAll(element, '.item').find(i => i.textContent.includes('Canvas Text'));
        text.click();
        await flush();
        getCanvas.mockResolvedValue(canvas(['Intro']));
        clickIcon(element, '.tb-delete');
        await flush();
        expect(deletetemplate).toHaveBeenCalledWith({ secidtobedeleted: 'T1', doctemplateid: 'T1' });
    });

    it('does not save the layout of a template that is active', async () => {
        getCanvas.mockResolvedValue({ ...canvas(['Intro', 'Prices']), template: { ...template, active: true } });
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();
        expect(find(element, 'c-dxc-icon-button.add-text').disabled).toBe(true);
        const save = find(element, 'lightning-button.save-layout');
        expect(!save || save.disabled).toBe(true);
    });

    it('does not open an editor or show a hide icon for a text block that exists only on the canvas', async () => {
        const element = await openTemplate();
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        const text = findAll(element, '.item').find(i => i.textContent.includes('New text'));
        text.click();
        await flush();
        expect(find(element, '.tb-edit')).toBeNull();
        expect(find(element, '.tb-hide')).toBeNull();
    });

    it('uploads a pinned image, enables Save layout, and saves imageId in the payload', async () => {
        saveSequences.mockResolvedValue('ok');
        saveItem.mockResolvedValue('NEWIMGPIN');
        const element = await openTemplate(['Intro', 'Prices']);
        const mmPx = 96 / 25.4;
        find(element, '.paper').getBoundingClientRect = () => ({ top: 0, left: 0, width: 794, height: 1123 });
        const blocks = findAll(element, '.block');
        blocks[0].getBoundingClientRect = () => ({ top: 35 * mmPx, bottom: 80 * mmPx, left: 38, right: 756, width: 718, height: 45 * mmPx });
        blocks[1].getBoundingClientRect = () => ({ top: 95 * mmPx, bottom: 160 * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx });
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        // Clear default text via Text popover
        await openPinPopover(element, 'text');
        const textarea = find(element, '.pin-popover lightning-textarea[data-field="text"]');
        textarea.value = '';
        textarea.dispatchEvent(new CustomEvent('change', { detail: { value: '' } }));
        await flush();

        // Upload image via Image popover
        await openPinPopover(element, 'image');
        find(element, '.pin-popover lightning-file-upload.pin-upload').dispatchEvent(
            new CustomEvent('uploadfinished', { detail: { files: [{ contentVersionId: '068000000000001AAA' }] } })
        );
        await flush();

        expect(find(element, 'lightning-button.save-layout')).not.toBeNull();
        expect(find(element, 'lightning-button.save-layout').disabled).toBe(false);
        expect(find(element, 'img.pin-thumb').getAttribute('src')).toBe('/sfc/servlet.shepherd/version/download/068000000000001AAA');
        const pageImg = find(element, '.pin img.pin-img');
        expect(pageImg.getAttribute('src')).toBe('/sfc/servlet.shepherd/version/download/068000000000001AAA');
        expect(pageImg.getAttribute('style')).toContain('width:50mm');

        // Save layout and verify payload
        getCanvas.mockResolvedValue(canvas(['Intro', 'Prices']));
        find(element, 'lightning-button.save-layout').click();
        await flush();
        expect(saveItem).toHaveBeenCalledTimes(1);
        expect(JSON.parse(saveItem.mock.calls[0][0].itemJson)).toMatchObject({
            kind: 'pinned',
            attach: 'section',
            text: '',
            imageId: '068000000000001AAA'
        });
    });

    it('removes a pinned image via Remove image and clears the thumbnail and page image', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const mmPx = 96 / 25.4;
        find(element, '.paper').getBoundingClientRect = () => ({ top: 0, left: 0, width: 794, height: 1123 });
        const blocks = findAll(element, '.block');
        blocks[0].getBoundingClientRect = () => ({ top: 35 * mmPx, bottom: 80 * mmPx, left: 38, right: 756, width: 718, height: 45 * mmPx });
        blocks[1].getBoundingClientRect = () => ({ top: 95 * mmPx, bottom: 160 * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx });
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        await openPinPopover(element, 'image');
        find(element, 'lightning-file-upload.pin-upload').dispatchEvent(
            new CustomEvent('uploadfinished', { detail: { files: [{ contentVersionId: '068000000000002AAA' }] } })
        );
        await flush();
        expect(find(element, 'img.pin-thumb')).not.toBeNull();
        expect(find(element, '.pin img.pin-img')).not.toBeNull();

        find(element, 'lightning-button.remove-pin-image').click();
        await flush();
        expect(find(element, 'img.pin-thumb')).toBeNull();
        expect(find(element, '.pin img.pin-img')).toBeNull();
        expect(find(element, 'lightning-button.save-layout')).not.toBeNull();
    });

    it('adjusts image width and height with Keep proportions on and off, and saves heightMm and keepRatio', async () => {
        saveSequences.mockResolvedValue('ok');
        saveItem.mockResolvedValue('NEWIMGPIN');
        const element = await openTemplate(['Intro', 'Prices']);
        const mmPx = 96 / 25.4;
        find(element, '.paper').getBoundingClientRect = () => ({ top: 0, left: 0, width: 794, height: 1123 });
        const blocks = findAll(element, '.block');
        blocks[0].getBoundingClientRect = () => ({ top: 35 * mmPx, bottom: 80 * mmPx, left: 38, right: 756, width: 718, height: 45 * mmPx });
        blocks[1].getBoundingClientRect = () => ({ top: 95 * mmPx, bottom: 160 * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx });
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        // Text-only pin does not show image size controls in Size and position popover
        await openPinPopover(element, 'size');
        expect(find(element, 'c-dxc-number-stepper.pin-height')).toBeNull();
        expect(find(element, 'lightning-input.pin-keep-ratio')).toBeNull();
        expect(find(element, 'lightning-button.reset-pin-size')).toBeNull();

        await openPinPopover(element, 'image');
        find(element, 'lightning-file-upload.pin-upload').dispatchEvent(
            new CustomEvent('uploadfinished', { detail: { files: [{ contentVersionId: '068000000000001AAA' }] } })
        );
        await flush();

        const thumb = find(element, 'img.pin-thumb');
        Object.defineProperty(thumb, 'naturalWidth', { value: 200, configurable: true });
        Object.defineProperty(thumb, 'naturalHeight', { value: 100, configurable: true });
        thumb.dispatchEvent(new CustomEvent('load'));
        await flush();

        await openPinPopover(element, 'size');
        expect(find(element, 'lightning-input.pin-keep-ratio').checked).toBe(true);

        // Keep proportions ON: changing width updates height from natural ratio (2:1)
        typeStepper(element, 'c-dxc-number-stepper[data-field="widthMm"]', '80');
        await flush();
        expect(find(element, 'c-dxc-number-stepper.pin-height').value).toBe(40);
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:80mm; height:40mm;');

        // Keep proportions ON: changing height updates width
        typeStepper(element, 'c-dxc-number-stepper.pin-height', '30');
        await flush();
        expect(find(element, 'c-dxc-number-stepper[data-field="widthMm"]').value).toBe(60);
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:60mm; height:30mm;');

        // Keep proportions OFF: width and height are independent
        find(element, 'lightning-input.pin-keep-ratio').dispatchEvent(new CustomEvent('change', { detail: { checked: false } }));
        await flush();
        typeStepper(element, 'c-dxc-number-stepper.pin-height', '50');
        await flush();
        expect(find(element, 'c-dxc-number-stepper[data-field="widthMm"]').value).toBe(60);
        expect(find(element, 'c-dxc-number-stepper.pin-height').value).toBe(50);
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:60mm; height:50mm;');

        getCanvas.mockResolvedValue(canvas(['Intro', 'Prices']));
        find(element, 'lightning-button.save-layout').click();
        await flush();
        expect(JSON.parse(saveItem.mock.calls[0][0].itemJson)).toMatchObject({
            kind: 'pinned',
            widthMm: 60,
            heightMm: 50,
            keepRatio: false,
            imageId: '068000000000001AAA'
        });
    });

    it('resets image height to automatic via Reset size and loads existing pins without heightMm cleanly', async () => {
        const data = canvas(['Intro']);
        data.sections.unshift({
            id: 'P_LEGACY',
            name: 'Canvas Pin (first)',
            type: 'Context',
            sequence: 0,
            newPage: false,
            content: '<div></div>',
            layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'first', xMm: 10, yMm: 10, widthMm: 45, text: '', imageId: '068000000000003AAA' })
        });
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        expect(find(element, 'lightning-button.save-layout')).toBeNull();
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:45mm; height:auto;');

        find(element, '.pin').click();
        await flush();
        await openPinPopover(element, 'size');
        expect(find(element, 'c-dxc-number-stepper.pin-height').value).toBe('');
        expect(find(element, 'lightning-input.pin-keep-ratio').checked).toBe(true);

        // Stretch, then reset size back to automatic
        find(element, 'lightning-input.pin-keep-ratio').dispatchEvent(new CustomEvent('change', { detail: { checked: false } }));
        await flush();
        typeStepper(element, 'c-dxc-number-stepper.pin-height', '70');
        await flush();
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:45mm; height:70mm;');

        find(element, 'lightning-button.reset-pin-size').click();
        await flush();
        expect(find(element, 'c-dxc-number-stepper.pin-height').value).toBe('');
        expect(find(element, 'lightning-input.pin-keep-ratio').checked).toBe(true);
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:45mm; height:auto;');
    });

    it('does not clamp width or height per keystroke while typing, and clamps on blur', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const mmPx = 96 / 25.4;
        find(element, '.paper').getBoundingClientRect = () => ({ top: 0, left: 0, width: 794, height: 1123 });
        const blocks = findAll(element, '.block');
        blocks[0].getBoundingClientRect = () => ({ top: 35 * mmPx, bottom: 80 * mmPx, left: 38, right: 756, width: 718, height: 45 * mmPx });
        blocks[1].getBoundingClientRect = () => ({ top: 95 * mmPx, bottom: 160 * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx });
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        await openPinPopover(element, 'image');
        find(element, 'lightning-file-upload.pin-upload').dispatchEvent(
            new CustomEvent('uploadfinished', { detail: { files: [{ contentVersionId: '068000000000001AAA' }] } })
        );
        await flush();

        const thumb = find(element, 'img.pin-thumb');
        Object.defineProperty(thumb, 'naturalWidth', { value: 200, configurable: true });
        Object.defineProperty(thumb, 'naturalHeight', { value: 100, configurable: true });
        thumb.dispatchEvent(new CustomEvent('load'));
        await flush();

        await openPinPopover(element, 'size');
        // Turn Keep proportions off, then type '2' followed by '20' in Height -> ends at 20
        find(element, 'lightning-input.pin-keep-ratio').dispatchEvent(new CustomEvent('change', { detail: { checked: false } }));
        await flush();

        typeStepper(element, 'c-dxc-number-stepper.pin-height', '2');
        await flush();
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:50mm; height:auto;');

        typeStepper(element, 'c-dxc-number-stepper.pin-height', '20');
        await flush();
        expect(find(element, 'c-dxc-number-stepper.pin-height').value).toBe(20);
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:50mm; height:20mm;');

        // Type '3' followed by '30' in Width -> ends at 30
        typeStepper(element, 'c-dxc-number-stepper[data-field="widthMm"]', '3');
        await flush();
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:50mm; height:20mm;');

        typeStepper(element, 'c-dxc-number-stepper[data-field="widthMm"]', '30');
        await flush();
        expect(find(element, 'c-dxc-number-stepper[data-field="widthMm"]').value).toBe(30);
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:30mm; height:20mm;');

        // Blur of an empty height gives auto (null)
        typeStepper(element, 'c-dxc-number-stepper.pin-height', '');
        await flush();
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:30mm; height:20mm;');
        blurStepper(element, 'c-dxc-number-stepper.pin-height');
        await flush();
        expect(find(element, 'c-dxc-number-stepper.pin-height').value).toBe('');
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:30mm; height:auto;');

        // Blur of 2 gives 5
        typeStepper(element, 'c-dxc-number-stepper[data-field="widthMm"]', '2');
        await flush();
        blurStepper(element, 'c-dxc-number-stepper[data-field="widthMm"]');
        await flush();
        expect(find(element, 'c-dxc-number-stepper[data-field="widthMm"]').value).toBe(5);
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:5mm; height:auto;');

        // With Keep proportions on, keep-ratio still follows the other dimension
        find(element, 'lightning-input.pin-keep-ratio').dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        typeStepper(element, 'c-dxc-number-stepper[data-field="widthMm"]', '80');
        await flush();
        expect(find(element, 'c-dxc-number-stepper.pin-height').value).toBe(40);
        expect(find(element, '.pin img.pin-img').getAttribute('style')).toBe('width:80mm; height:40mm;');
    });

    it('does not clamp From left / From top per keystroke while typing, and clamps on blur', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const mmPx = 96 / 25.4;
        find(element, '.paper').getBoundingClientRect = () => ({ top: 0, left: 0, width: 794, height: 1123 });
        const blocks = findAll(element, '.block');
        blocks[0].getBoundingClientRect = () => ({ top: 35 * mmPx, bottom: 80 * mmPx, left: 38, right: 756, width: 718, height: 45 * mmPx });
        blocks[1].getBoundingClientRect = () => ({ top: 95 * mmPx, bottom: 160 * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx });
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();
        await openPinPopover(element, 'size');

        const xStepper = typeStepper(element, 'c-dxc-number-stepper[data-field="xMm"]', '');
        await flush();
        // Clearing does not immediately clamp to 0
        expect(find(element, '.pin').getAttribute('style')).toContain('left:');

        typeStepper(element, 'c-dxc-number-stepper[data-field="xMm"]', '25');
        await flush();
        expect(find(element, 'c-dxc-number-stepper[data-field="xMm"]').value).toBe(25);

        // Out-of-range value is ignored while typing and clamped on blur
        typeStepper(element, 'c-dxc-number-stepper[data-field="xMm"]', '999');
        await flush();
        expect(xStepper.shadowRoot.querySelector('input').value).toBe('999');
        blurStepper(element, 'c-dxc-number-stepper[data-field="xMm"]');
        await flush();
        expect(find(element, 'c-dxc-number-stepper[data-field="xMm"]').value).toBe(160);
    });

    it('lays out Width/Height on one row and Keep proportions/Reset size on one row, and steps Width and From left', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const mmPx = 96 / 25.4;
        find(element, '.paper').getBoundingClientRect = () => ({ top: 0, left: 0, width: 794, height: 1123 });
        const blocks = findAll(element, '.block');
        blocks[0].getBoundingClientRect = () => ({ top: 35 * mmPx, bottom: 80 * mmPx, left: 38, right: 756, width: 718, height: 45 * mmPx });
        blocks[1].getBoundingClientRect = () => ({ top: 95 * mmPx, bottom: 160 * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx });
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        await openPinPopover(element, 'image');
        find(element, 'lightning-file-upload.pin-upload').dispatchEvent(
            new CustomEvent('uploadfinished', { detail: { files: [{ contentVersionId: '068000000000001AAA' }] } })
        );
        await flush();

        const thumb = find(element, 'img.pin-thumb');
        Object.defineProperty(thumb, 'naturalWidth', { value: 200, configurable: true });
        Object.defineProperty(thumb, 'naturalHeight', { value: 100, configurable: true });
        thumb.dispatchEvent(new CustomEvent('load'));
        await flush();

        await openPinPopover(element, 'size');

        const sizeRow = find(element, '.pin-popover .pin-size-row');
        expect(sizeRow.querySelector('c-dxc-number-stepper[data-field="widthMm"]')).not.toBeNull();
        expect(sizeRow.querySelector('c-dxc-number-stepper[data-field="heightMm"]')).not.toBeNull();

        const ratioRow = find(element, '.pin-popover .pin-ratio');
        expect(ratioRow.querySelector('lightning-input.pin-keep-ratio')).not.toBeNull();
        expect(ratioRow.querySelector('lightning-button.reset-pin-size')).not.toBeNull();

        // Stepping Width with Keep proportions ON updates Height
        stepStepper(element, 'c-dxc-number-stepper[data-field="widthMm"]', 1);
        await flush();
        expect(find(element, 'c-dxc-number-stepper[data-field="widthMm"]').value).toBe(51);
        expect(find(element, 'c-dxc-number-stepper.pin-height').value).toBe(26);

        // Stepping From left moves the pin
        const beforeX = find(element, 'c-dxc-number-stepper[data-field="xMm"]').value;
        const beforeStyle = find(element, '.pin').getAttribute('style');
        stepStepper(element, 'c-dxc-number-stepper[data-field="xMm"]', 1);
        await flush();
        expect(find(element, 'c-dxc-number-stepper[data-field="xMm"]').value).toBe(beforeX + 1);
        expect(find(element, '.pin').getAttribute('style')).not.toBe(beforeStyle);
    });

    it.each([
        ['all', 'Header: all pages', 1],
        ['first', 'Header: first page only', 1],
        ['notFirst', 'Header: all pages except the first', 0]
    ])('shows the header mode note "%s" under the header strip', async (mode, expectedNote, expectedHeaderCells) => {
        const base = canvas(['Intro']);
        base.sections[0].content = JSON.stringify({ sectionsCount: '1', displayOn: mode, sectionsContent: [{ value: '<p>HDR</p>', indexvar: 0 }] });
        getCanvas.mockResolvedValue(base);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        expect(find(element, '.header-mode-note').textContent).toBe(expectedNote);
        expect(findAll(element, '.band.header .cell')).toHaveLength(expectedHeaderCells);
    });
});

describe('c-dxc-canvas: selected section toolbar (G9)', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('shows the toolbar only when a block is selected, and never on header/footer strips', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        expect(findAll(element, '.block-toolbar')).toHaveLength(0);
        expect(find(element, '.header-strip .block-toolbar')).toBeNull();
        expect(find(element, '.footer-strip .block-toolbar')).toBeNull();

        findAll(element, '.block')[0].click();
        await flush();
        expect(findAll(element, '.block-toolbar')).toHaveLength(1);
        const toolbarButtons = findAll(element, '.block-toolbar c-dxc-icon-button').map(b => b.className);
        expect(toolbarButtons).toEqual(['tb-edit', 'tb-up', 'tb-down', 'tb-filter', 'tb-hide', 'tb-duplicate', 'tb-copy-to', 'tb-delete']);
        expect(find(element, '.tb-edit').icon).toBe('utility:edit');
        expect(find(element, '.tb-edit').tooltip).toBe('Edit the content of this section');
        expect(find(element, '.tb-hide').icon).toBe('utility:hide');
        expect(find(element, '.tb-hide').tooltip).toBe('Leave this section out of the preview');
    });

    it('toggles a saved section in and out of preview via the Hide icon', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[0].click();
        await flush();

        const hideBtn = find(element, '.tb-hide');
        expect(hideBtn.tooltip).toBe('Leave this section out of the preview');
        hideBtn.shadowRoot.querySelector('button').click();
        await flush();

        expect(find(element, '.tb-hide').tooltip).toBe('Show this section in the preview again');
        expect(findAll(element, '.block')[0].classList.contains('hidden')).toBe(true);

        // Preview payload excludes the hidden section
        clickIcon(element, 'c-dxc-icon-button.preview');
        await flush();
        const payload = JSON.parse(DxcCanvasPreview.open.mock.calls[0][0].payloadJson);
        expect(payload.blocks.map(b => b.sectionId)).toEqual(['S2']);

        // Clicking again shows it in the preview again
        clickIcon(element, '.tb-hide');
        await flush();
        expect(find(element, '.tb-hide').tooltip).toBe('Leave this section out of the preview');
        expect(findAll(element, '.block')[0].classList.contains('hidden')).toBe(false);
    });

    it('disables Up on the first block, Down on the last, and both when locked', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[0].click();
        await flush();
        expect(find(element, '.tb-up').disabled).toBe(true);
        expect(find(element, '.tb-down').disabled).toBe(false);

        findAll(element, '.block')[1].click();
        await flush();
        expect(find(element, '.tb-up').disabled).toBe(false);
        expect(find(element, '.tb-down').disabled).toBe(true);

        // Locked template
        getCanvas.mockResolvedValue({ ...canvas(['Intro', 'Prices']), template: { ...template, active: true } });
        pickTemplate(element, 'T1');
        await flush();
        findAll(element, '.block')[0].click();
        await flush();
        expect(find(element, '.tb-up').disabled).toBe(true);
        expect(find(element, '.tb-down').disabled).toBe(true);
        expect(find(element, '.tb-down').tooltip).toBe('Active templates cannot be changed');
        expect(find(element, '.tb-delete').disabled).toBe(true);
    });

    it('moves a block up/down and persists saved section order immediately without losing unsaved text or pins', async () => {
        saveSequences.mockResolvedValue('ok');
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        // Select first block (Intro = S1) and move down via toolbar
        findAll(element, '.block')[0].click();
        await flush();
        clickIcon(element, '.tb-down');
        await flush();

        expect(saveSequences).toHaveBeenCalledWith({
            allSectionRecords: [
                { Id: 'S2', DxCPQ__Sequence__c: 0 },
                { Id: 'S1', DxCPQ__Sequence__c: 1 }
            ]
        });
        expect(getCanvas).toHaveBeenCalledTimes(1);
        expect(findAll(element, '.block')).toHaveLength(3);
        expect(findAll(element, '.pin')).toHaveLength(1);

        // Toolbar Move up also persists immediately
        clickIcon(element, '.tb-up');
        await flush();
        expect(saveSequences).toHaveBeenLastCalledWith({
            allSectionRecords: [
                { Id: 'S1', DxCPQ__Sequence__c: 0 },
                { Id: 'S2', DxCPQ__Sequence__c: 1 }
            ]
        });
    });

    it('asks before deleting a saved section, does nothing on cancel, and deletes + reloads on confirm', async () => {
        deletetemplate.mockResolvedValue('success');
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[0].click();
        await flush();

        // Cancel
        LightningConfirm.open.mockResolvedValue(false);
        clickIcon(element, '.tb-delete');
        await flush();
        expect(LightningConfirm.open).toHaveBeenCalledTimes(1);
        expect(deletetemplate).not.toHaveBeenCalled();

        // Confirm
        LightningConfirm.open.mockResolvedValue(true);
        const afterDelete = canvas(['Intro', 'Prices']);
        afterDelete.sections = afterDelete.sections.filter(s => s.id !== 'S1');
        getCanvas.mockResolvedValue(afterDelete);
        clickIcon(element, '.tb-delete');
        await flush();
        expect(deletetemplate).toHaveBeenCalledWith({ secidtobedeleted: 'S1', doctemplateid: 'T1' });
        expect(getCanvas).toHaveBeenCalledTimes(2);
        expect(findAll(element, '.block')).toHaveLength(1);
        // Selection moves to the next block (Prices)
        expect(find(element, '.block.selected').textContent).toContain('Prices');
    });

    it('deletes an unsaved text block from the model without confirmation or Apex', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        expect(findAll(element, '.block')).toHaveLength(2);

        findAll(element, '.block')[1].click();
        await flush();
        clickIcon(element, '.tb-delete');
        await flush();

        expect(LightningConfirm.open).not.toHaveBeenCalled();
        expect(deletetemplate).not.toHaveBeenCalled();
        expect(findAll(element, '.block')).toHaveLength(1);
    });

    it('opens the filter modal with section details and styles the icon when hasFilter is true', async () => {
        const data = canvas(['Intro', 'Prices']);
        data.sections[1].hasFilter = true;
        data.sections[1].filterExpression = 'Condition1 && Condition2';
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        // Section with filter -> brand variant + expression in tooltip
        findAll(element, '.block')[0].click();
        await flush();
        const filterBtn = find(element, '.tb-filter');
        expect(filterBtn.variant).toBe('brand');
        expect(filterBtn.tooltip).toContain('Condition1 && Condition2');

        filterBtn.shadowRoot.querySelector('button').click();
        await flush();
        expect(DxcSectionFilter.open).toHaveBeenCalledTimes(1);
        const opts = DxcSectionFilter.open.mock.calls[0][0];
        expect(opts).toMatchObject({ sectionId: 'S1', sectionName: 'Intro', objectApiName: 'Account', readOnly: false });
        opts.whenSaved();
        await flush();
        expect(getCanvas).toHaveBeenCalledTimes(2);

        // Section without filter -> plain border variant
        findAll(element, '.block')[1].click();
        await flush();
        expect(find(element, '.tb-filter').variant).toBe('border');
    });
});

describe('c-dxc-canvas: follow moved section and outline filter indicator (G9b)', () => {
    beforeEach(() => {
        watchPanelScroll();
    });

    afterEach(() => {
        delete HTMLElement.prototype.scrollTop;
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('shows the filter icon with expression title only for hasFilter outline rows, and updates on save/clear', async () => {
        const data = canvas(['Intro', 'Prices']);
        data.sections[1].hasFilter = true;
        data.sections[1].filterExpression = 'Status = "Draft"';
        getCanvas.mockResolvedValue(data);

        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        const items = findAll(element, '.item');
        const introIcon = items[0].querySelector('lightning-icon.outline-filter');
        expect(introIcon).not.toBeNull();
        expect(introIcon.iconName).toBe('utility:visibility_rule_assigned');
        expect(introIcon.size).toBe('x-small');
        expect(introIcon.alternativeText).toBe('Visibility filter applied');
        expect(introIcon.title).toBe('Status = "Draft"');
        expect(items[1].querySelector('lightning-icon.outline-filter')).toBeNull();

        // Clear filter from dialog -> icon disappears after canvas refresh
        findAll(element, '.block')[0].click();
        await flush();
        clickIcon(element, '.tb-filter');
        await flush();
        const cleared = canvas(['Intro', 'Prices']);
        cleared.sections[1].hasFilter = false;
        cleared.sections[1].filterExpression = '';
        getCanvas.mockResolvedValue(cleared);
        DxcSectionFilter.open.mock.calls[0][0].whenSaved();
        await flush();
        expect(findAll(element, '.item')[0].querySelector('lightning-icon.outline-filter')).toBeNull();

        // Save filter on second section -> icon appears immediately after refresh
        findAll(element, '.block')[1].click();
        await flush();
        clickIcon(element, '.tb-filter');
        await flush();
        const added = canvas(['Intro', 'Prices']);
        added.sections[2].hasFilter = true;
        added.sections[2].filterExpression = 'Amount > 100';
        getCanvas.mockResolvedValue(added);
        DxcSectionFilter.open.mock.calls[1][0].whenSaved();
        await flush();
        const pricesIcon = findAll(element, '.item')[1].querySelector('lightning-icon.outline-filter');
        expect(pricesIcon).not.toBeNull();
        expect(pricesIcon.title).toBe('Amount > 100');
    });

    it('keeps the moved block selected, scrolls it and its outline row into view, and sets highlight class once', async () => {
        saveSequences.mockResolvedValue('ok');
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[0].click();
        await flush();
        panelScroll.mockClear();

        clickIcon(element, '.tb-down');
        await flush();

        expect(find(element, '.block.selected').textContent).toContain('Intro');
        expect(find(element, '.item.selected').textContent).toContain('Intro');
        expect(findAll(element, '.block.follow')).toHaveLength(1);
        expect(find(element, '.block.selected').classList.contains('follow')).toBe(true);
        expect(panelScroll).toHaveBeenCalledWith(0);
        expect(panelScroll).toHaveBeenCalledTimes(2);
    });

    it('does not scroll when the move is blocked (first/last) or when the template is locked', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[0].click();
        await flush();
        panelScroll.mockClear();

        // First block: Move up is blocked
        clickIcon(element, '.tb-up');
        await flush();
        expect(panelScroll).not.toHaveBeenCalled();
        expect(findAll(element, '.block.follow')).toHaveLength(0);

        // Last block: Move down is blocked
        findAll(element, '.block')[1].click();
        await flush();
        panelScroll.mockClear();
        clickIcon(element, '.tb-down');
        await flush();
        expect(panelScroll).not.toHaveBeenCalled();

        // Locked template: Move down is blocked
        getCanvas.mockResolvedValue({ ...canvas(['Intro', 'Prices']), template: { ...template, active: true } });
        pickTemplate(element, 'T1');
        await flush();
        findAll(element, '.block')[0].click();
        await flush();
        panelScroll.mockClear();
        clickIcon(element, '.tb-down');
        await flush();
        expect(panelScroll).not.toHaveBeenCalled();
    });

    it('selects and scrolls to the neighbour block after Delete (next, or previous when last)', async () => {
        deletetemplate.mockResolvedValue('success');
        LightningConfirm.open.mockResolvedValue(true);
        const element = await openTemplate(['Intro', 'Prices', 'Terms']);

        // Delete first -> selects next (Prices)
        findAll(element, '.block')[0].click();
        await flush();
        panelScroll.mockClear();
        const withoutIntro = canvas(['Intro', 'Prices', 'Terms']);
        withoutIntro.sections = withoutIntro.sections.filter(s => s.id !== 'S1');
        getCanvas.mockResolvedValue(withoutIntro);
        clickIcon(element, '.tb-delete');
        await flush();
        expect(find(element, '.block.selected').textContent).toContain('Prices');
        expect(panelScroll).toHaveBeenCalledWith(0);

        // Delete last -> selects previous (Prices)
        findAll(element, '.block')[1].click();
        await flush();
        panelScroll.mockClear();
        const onlyPrices = canvas(['Intro', 'Prices', 'Terms']);
        onlyPrices.sections = onlyPrices.sections.filter(s => s.id === 'H' || s.id === 'S2');
        getCanvas.mockResolvedValue(onlyPrices);
        clickIcon(element, '.tb-delete');
        await flush();
        expect(find(element, '.block.selected').textContent).toContain('Prices');
        expect(panelScroll).toHaveBeenCalledWith(0);
    });

    it('selects and scrolls to newly added text block, pinned item, and section', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        panelScroll.mockClear();

        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        expect(find(element, '.block.selected').textContent).toContain('New text');
        expect(panelScroll).toHaveBeenCalledWith(0);

        panelScroll.mockClear();
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();
        expect(find(element, '.pin.selected')).not.toBeNull();
        expect(panelScroll).toHaveBeenCalledWith(0);

        panelScroll.mockClear();
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        find(element, '.add-item[data-value="Table"]').click();
        await flush();
                getCanvas.mockResolvedValue(canvas(['Intro', 'Prices', 'Added']));
        editorChild(element, 'c-dxc-table-editor').dispatchEvent(new CustomEvent('savesectiondata', { detail: { Id: 'S3', Name: 'Added' } }));
        await flush();
        expect(find(element, '.block.selected').textContent).toContain('Added');
        expect(panelScroll).toHaveBeenCalledWith(0);
    });

    it('keeps selection by Id across server layout reload', async () => {
        saveSequences.mockResolvedValue('ok');
        saveItem.mockResolvedValue('NEWTEXT');
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();

        const reloaded = canvas(['Intro', 'Prices']);
        reloaded.sections.splice(1, 0, {
            id: 'NEWTEXT',
            name: 'Canvas Text',
            type: 'Context',
            sequence: 1,
            newPage: false,
            content: '<div></div>',
            layoutDetails: JSON.stringify({ kind: 'text', text: 'Type here', newPage: false })
        });
        reloaded.sections[2].sequence = 2;
        reloaded.sections[3].sequence = 3;
        getCanvas.mockResolvedValue(reloaded);

        find(element, 'lightning-button.save-layout').click();
        await flush();

        expect(find(element, '.block.selected')).not.toBeNull();
        expect(find(element, '.item.selected').textContent).toContain('Canvas Text');
    });

    it('hides Save layout after Move down of a saved section, including when saved layout items exist unchanged', async () => {
        saveSequences.mockResolvedValue('ok');
        const data = canvas(['Intro', 'Prices']);
        data.sections.push(
            { id: 'T1', name: 'Canvas Text', type: 'Context', sequence: 2, newPage: false, content: '<div></div>', layoutDetails: JSON.stringify({ kind: 'text', text: 'Saved text', newPage: false }) },
            { id: 'P1', name: 'Canvas Pin', type: 'Context', sequence: 3, newPage: false, content: '<div></div>', layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'first', xMm: 10, yMm: 20, widthMm: 50, text: 'Saved pin' }) }
        );
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        expect(find(element, 'lightning-button.save-layout')).toBeNull();
        findAll(element, '.block')[0].click();
        await flush();
        clickIcon(element, '.tb-down');
        await flush();

        expect(saveSequences).toHaveBeenCalledTimes(1);
        expect(find(element, 'lightning-button.save-layout')).toBeNull();
    });

    it('keeps Save layout rendered after Move down when an unsaved text block or pin position change is present', async () => {
        saveSequences.mockResolvedValue('ok');
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        expect(find(element, 'lightning-button.save-layout')).not.toBeNull();

        findAll(element, '.block')[0].click();
        await flush();
        clickIcon(element, '.tb-down');
        await flush();

        expect(saveSequences).toHaveBeenCalledTimes(1);
        expect(find(element, 'lightning-button.save-layout')).not.toBeNull();
    });

    it('hides Save layout after Delete of a saved section', async () => {
        deletetemplate.mockResolvedValue('success');
        LightningConfirm.open.mockResolvedValue(true);
        const element = await openTemplate(['Intro', 'Prices']);

        findAll(element, '.block')[0].click();
        await flush();
        getCanvas.mockResolvedValue(canvas(['Prices']));
        clickIcon(element, '.tb-delete');
        await flush();

        expect(deletetemplate).toHaveBeenCalledWith({ secidtobedeleted: 'S1', doctemplateid: 'T1' });
        expect(find(element, 'lightning-button.save-layout')).toBeNull();
    });
});

describe('c-dxc-canvas: Content / List view switch and toolbar headroom', () => {
    beforeEach(() => {
        if (window.localStorage && typeof window.localStorage.clear === 'function') {
            window.localStorage.clear();
        }
        watchPanelScroll();
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it('renders Content and List switch buttons with Content as default', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const contentBtn = find(element, '.view-switch c-dxc-icon-button[data-view="content"]');
        const listBtn = find(element, '.view-switch c-dxc-icon-button[data-view="list"]');
        expect(contentBtn).not.toBeNull();
        expect(listBtn).not.toBeNull();
        expect(contentBtn.variant).toBe('brand');
        expect(listBtn.variant).toBe('border');
        expect(find(element, '.paper')).not.toBeNull();
        expect(find(element, '.list-table')).toBeNull();
    });

    it('shows one row per block and pin in List view with type chip, new page, filter icon and title, and details', async () => {
        getCanvas.mockResolvedValue({
            template,
            versions: [],
            pageSetup: '{}',
            sections: [
                { id: 'H', name: 'Header', type: 'Header', sequence: -1, newPage: false, content: header },
                { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, newPage: false, content: '<p>Intro</p>', hasFilter: true, filterExpression: 'Amount > 100' },
                { id: 'S2', name: 'Line Items', type: 'Related Objects', sequence: 1, newPage: true, content: '<tr><th>Item</th></tr>', relatedObject: 'OpportunityLineItem' },
                { id: 'S3', name: 'Terms', type: 'Clause', sequence: 2, newPage: false, content: '<p style="page-break-before: always;">Terms</p>' },
                { id: 'P1', name: 'Pin', type: 'Context', sequence: 3, newPage: false, content: '<div></div>', layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'first', xMm: 10, yMm: 20, widthMm: 50, text: 'Stamp', imageId: '068000000000001' }) }
            ]
        });
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        // Add an unsaved text block so we also verify Text block chip
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();

        // Switch to List view
        clickIcon(element, '.view-switch c-dxc-icon-button[data-view="list"]');
        await flush();

        // Paper, strips, header mode note, and zoom controls are hidden
        expect(find(element, '.paper')).toBeNull();
        expect(find(element, '.header-strip')).toBeNull();
        expect(find(element, '.footer-strip')).toBeNull();
        expect(find(element, '.header-mode-note')).toBeNull();
        expect(find(element, 'button.zoom-trigger')).toBeNull();

        const rows = findAll(element, 'table.list-table tbody tr.list-row');
        expect(rows).toHaveLength(5);

        // Row 1: Intro (Context, filter)
        expect(rows[0].querySelector('.col-pos').textContent).toBe('1');
        expect(rows[0].querySelector('.col-name').textContent).toContain('Intro');
        expect(rows[0].querySelector('.col-type .type').textContent).toBe('Text');
        expect(rows[0].querySelector('.col-newpage lightning-icon')).toBeNull();
        const filterIcon = rows[0].querySelector('.col-filter lightning-icon');
        expect(filterIcon).not.toBeNull();
        expect(filterIcon.title).toBe('Amount > 100');
        expect(rows[0].querySelector('.col-details').textContent).toBe('');

        // Row 2: Line Items (Related Objects, new page, relatedObject detail)
        expect(rows[1].querySelector('.col-pos').textContent).toBe('2');
        expect(rows[1].querySelector('.col-type .type').textContent).toBe('Related Objects');
        expect(rows[1].querySelector('.col-newpage lightning-icon')).not.toBeNull();
        expect(rows[1].querySelector('.col-details').textContent).toBe('OpportunityLineItem');

        // Row 3: Terms (Clause, page-break-before in HTML -> new page)
        expect(rows[2].querySelector('.col-pos').textContent).toBe('3');
        expect(rows[2].querySelector('.col-type .type').textContent).toBe('Clause');
        expect(rows[2].querySelector('.col-newpage lightning-icon')).not.toBeNull();

        // Row 4: New text (Text block)
        expect(rows[3].querySelector('.col-pos').textContent).toBe('4');
        expect(rows[3].querySelector('.col-type .type').textContent).toBe('Text block');

        // Row 5: Pinned item (no #, type chip, attachment + image details, only Edit/Remove)
        expect(rows[4].querySelector('.col-pos').textContent).toBe('');
        expect(rows[4].querySelector('.col-name').textContent).toContain('Stamp');
        expect(rows[4].querySelector('.col-type .type').textContent).toBe('Pinned item');
        expect(rows[4].querySelector('.col-details').textContent).toContain('First page');
        expect(rows[4].querySelector('.col-details').textContent).toContain('Image');
        expect(rows[4].querySelector('.list-up')).toBeNull();
        expect(rows[4].querySelector('.list-down')).toBeNull();
        expect(rows[4].querySelector('.list-edit')).not.toBeNull();
        expect(rows[4].querySelector('.list-remove-pin')).not.toBeNull();
    });

    it('selects row on click, opens editor on dblclick, and keeps selection when switching back to Content', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, '.view-switch c-dxc-icon-button[data-view="list"]');
        await flush();

        const rows = findAll(element, 'table.list-table tbody tr.list-row');
        rows[1].click();
        await flush();

        expect(rows[1].classList.contains('selected')).toBe(true);

        // Double click opens in-page section editor
        rows[1].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        await flush();
        expect(editorView(element)).not.toBeNull();
        expect(editorView(element).section.id).toBe('S2');

        // Back returns to List view with selection kept
        editorView(element).shadowRoot.querySelector('lightning-button-icon.back-btn').click();
        await flush();
        expect(editorView(element)).toBeNull();
        expect(find(element, 'table.list-table')).not.toBeNull();

        // Switch back to Content -> keeps selection and scrolls to selected block
        panelScroll.mockClear();
        clickIcon(element, '.view-switch c-dxc-icon-button[data-view="content"]');
        await flush();

        expect(find(element, '.block.selected').textContent).toContain('Prices');
        expect(panelScroll).toHaveBeenCalled();
    });

    it('runs existing handlers from List row actions and disables at ends and when locked', async () => {
        saveSequences.mockResolvedValue('ok');
        deletetemplate.mockResolvedValue('success');
        LightningConfirm.open.mockResolvedValue(true);

        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, '.view-switch c-dxc-icon-button[data-view="list"]');
        await flush();

        let rows = findAll(element, 'table.list-table tbody tr.list-row');
        // Disabled at the ends
        expect(rows[0].querySelector('.list-up').disabled).toBe(true);
        expect(rows[0].querySelector('.list-down').disabled).toBe(false);
        expect(rows[1].querySelector('.list-up').disabled).toBe(false);
        expect(rows[1].querySelector('.list-down').disabled).toBe(true);

        // Move down on first row -> saves sequences immediately
        rows[0].querySelector('.list-down').click();
        await flush();
        expect(saveSequences).toHaveBeenCalledWith({
            allSectionRecords: [
                { Id: 'S2', DxCPQ__Sequence__c: 0 },
                { Id: 'S1', DxCPQ__Sequence__c: 1 }
            ]
        });

        // Filter opens modal
        rows = findAll(element, 'table.list-table tbody tr.list-row');
        rows[0].querySelector('.list-filter-btn').click();
        await flush();
        expect(DxcSectionFilter.open).toHaveBeenCalledTimes(1);

        // Edit opens in-page section editor, Back returns to List view
        rows[0].querySelector('.list-edit').click();
        await flush();
        expect(editorView(element)).not.toBeNull();
        editorView(element).shadowRoot.querySelector('lightning-button-icon.back-btn').click();
        await flush();
        expect(editorView(element)).toBeNull();
        rows = findAll(element, 'table.list-table tbody tr.list-row');

        // Delete asks to confirm and deletes
        getCanvas.mockResolvedValue(canvas(['Intro']));
        rows[0].querySelector('.list-delete').click();
        await flush();
        expect(LightningConfirm.open).toHaveBeenCalledTimes(1);
        expect(deletetemplate).toHaveBeenCalledWith({ secidtobedeleted: 'S2', doctemplateid: 'T1' });

        // Locked template disables move and delete
        getCanvas.mockResolvedValue({ ...canvas(['Intro', 'Prices']), template: { ...template, active: true } });
        pickTemplate(element, 'T1');
        await flush();
        rows = findAll(element, 'table.list-table tbody tr.list-row');
        expect(rows[0].querySelector('.list-down').disabled).toBe(true);
        expect(rows[0].querySelector('.list-delete').disabled).toBe(true);
    });

    it('remembers view choice in localStorage and does not break when localStorage throws', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, '.view-switch c-dxc-icon-button[data-view="list"]');
        await flush();
        expect(window.localStorage.getItem('dxcCanvas.view')).toBe('list');

        // Re-create component -> restores List view from localStorage
        const second = await openTemplate(['Intro', 'Prices']);
        expect(find(second, '.list-table')).not.toBeNull();

        // Throwing localStorage getter does not break mounting or switching
        jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
            throw new Error('Storage blocked');
        });
        const third = await openTemplate(['Intro', 'Prices']);
        expect(find(third, '.paper')).not.toBeNull();
        clickIcon(third, '.view-switch c-dxc-icon-button[data-view="list"]');
        await flush();
        expect(find(third, '.list-table')).not.toBeNull();
    });

    it('adds 32px * zoom headroom above a selected block when scrolled into view from the outline', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const middle = find(element, '.middle');
        const block = findAll(element, '.block')[1];
        middle.scrollTop = 200;
        middle.getBoundingClientRect = () => ({ top: 100, bottom: 700, width: 800, height: 600 });
        block.getBoundingClientRect = () => ({ top: 105, bottom: 205, width: 700, height: 100 });

        findAll(element, '.item')[1].click();
        await flush();

        // Default zoom when middleWidth is 0 is 1; gap is 5px, headroom is 32px -> scrollTop decreases by 27
        expect(middle.scrollTop).toBe(173);
    });
});

describe('c-dxc-canvas: watermark on canvas', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    const openWithWatermark = async (watermarkVersionId, watermarkPages) => {
        getCanvas.mockResolvedValue({
            ...canvas(['Intro']),
            template: { ...template, hasWatermark: !!watermarkVersionId, watermarkVersionId, watermarkPages }
        });
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();
        return element;
    };

    it('renders no watermark image or note when the template has no watermark', async () => {
        const element = await openWithWatermark(null, null);
        expect(find(element, '.watermark-img')).toBeNull();
        expect(find(element, '.watermark-note')).toBeNull();
    });

    it('renders the watermark image centered on page 1 and note for All Pages, and falls back on image error', async () => {
        const element = await openWithWatermark('068WM1', 'all');
        const img = find(element, '.paper .watermark-img');
        expect(img).not.toBeNull();
        expect(img.getAttribute('src')).toBe('/sfc/servlet.shepherd/version/renditionDownload?rendition=ORIGINAL_Png&versionId=068WM1');
        expect(find(element, '.watermark-note').textContent).toBe('Watermark: all pages');

        img.dispatchEvent(new CustomEvent('error'));
        await flush();
        expect(find(element, '.paper .watermark-img').getAttribute('src')).toBe('/sfc/servlet.shepherd/version/download/068WM1');
    });

    it('renders the watermark image on page 1 for Only First Page with matching note', async () => {
        const element = await openWithWatermark('068WM2', 'onlyFirst');
        expect(find(element, '.paper .watermark-img')).not.toBeNull();
        expect(find(element, '.watermark-note').textContent).toBe('Watermark: first page only');
    });

    it('does not render the watermark image on page 1 for All Pages Except First Page but shows the note', async () => {
        const element = await openWithWatermark('068WM3', 'exceptFirst');
        expect(find(element, '.paper .watermark-img')).toBeNull();
        expect(find(element, '.watermark-note').textContent).toBe('Watermark: all pages except the first');
    });

    it('opens the watermark dialog when clicking the note and refreshes the canvas after save', async () => {
        const element = await openWithWatermark('068WM1', 'all');
        find(element, '.watermark-note').click();
        await flush();
        expect(DxcWatermark.open).toHaveBeenCalledTimes(1);
        const options = DxcWatermark.open.mock.calls[0][0];

        // Saving a new watermark updates the canvas without a page reload
        getCanvas.mockResolvedValue({
            ...canvas(['Intro']),
            template: { ...template, hasWatermark: true, watermarkVersionId: '068WM9', watermarkPages: 'onlyFirst' }
        });
        options.whenSaved();
        await flush();
        expect(find(element, '.paper .watermark-img').getAttribute('src')).toBe('/sfc/servlet.shepherd/version/renditionDownload?rendition=ORIGINAL_Png&versionId=068WM9');
        expect(find(element, '.watermark-note').textContent).toBe('Watermark: first page only');

        // Clearing the watermark removes both image and note
        getCanvas.mockResolvedValue({
            ...canvas(['Intro']),
            template: { ...template, hasWatermark: false, watermarkVersionId: null, watermarkPages: null }
        });
        options.whenSaved();
        await flush();
        expect(find(element, '.paper .watermark-img')).toBeNull();
        expect(find(element, '.watermark-note')).toBeNull();
    });
});

describe('c-dxc-canvas: G12 free-move pins and link on save', () => {
    const MM_PX = 96 / 25.4;

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    const mockPaperAndBlocks = (element, blockRangesMm) => {
        const paper = find(element, '.paper');
        paper.getBoundingClientRect = () => ({ top: 0, left: 0, width: 794, height: 1123 });
        const blocks = findAll(element, '.block');
        blocks.forEach((b, idx) => {
            const r = blockRangesMm[idx];
            if (r) {
                b.getBoundingClientRect = () => ({
                    top: r.topMm * MM_PX,
                    bottom: r.bottomMm * MM_PX,
                    left: 38,
                    right: 756,
                    width: 718,
                    height: (r.bottomMm - r.topMm) * MM_PX
                });
            }
        });
    };

    it('defaults new pins to auto, updates live "Will be linked to" and dashed target highlight while dragging, and stops at bands', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        mockPaperAndBlocks(element, [
            { topMm: 35, bottomMm: 80 },
            { topMm: 95, bottomMm: 160 }
        ]);

        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        await openPinPopover(element, 'attach');
        expect(find(element, 'lightning-combobox[data-field="attach"]').value).toBe('auto');
        expect(find(element, '.pin-target-note').textContent).toContain('Will be linked to: Intro');

        // Drag pin down onto Prices (e.g. +100mm vertically, and into left margin to x=0)
        const pinEl = find(element, '.pin');
        pinEl.dispatchEvent(new MouseEvent('mousedown', { clientX: 200, clientY: 50, bubbles: true }));
        window.dispatchEvent(new MouseEvent('mousemove', { clientX: 200 - 200 * MM_PX, clientY: 50 + 100 * MM_PX }));
        await flush();

        await openPinPopover(element, 'attach');
        expect(find(element, '.pin-target-note').textContent).toContain('Will be linked to: Prices');
        expect(findAll(element, '.block')[1].classList.contains('pin-target')).toBe(true);

        // Dragging above header band stops at header bottom; dragging below footer stops at footer top
        window.dispatchEvent(new MouseEvent('mousemove', { clientX: 200, clientY: 50 - 500 * MM_PX }));
        await flush();
        await openPinPopover(element, 'size');
        expect(Number(find(element, 'c-dxc-number-stepper[data-field="yMm"]').value)).toBeGreaterThanOrEqual(0);

        window.dispatchEvent(new MouseEvent('mouseup'));
        await flush();
        expect(findAll(element, '.block.pin-target')).toHaveLength(0);
    });

    it('links an auto pin to the block under its top-left corner on Save layout (including unsaved text block) and shows safety clamp toast', async () => {
        saveSequences.mockResolvedValue('ok');
        saveItem.mockResolvedValueOnce('NEWTEXT').mockResolvedValueOnce('NEWPIN');
        const element = await openTemplate(['Intro', 'Prices']);

        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        // Mock Intro (35..70), Prices (80..120), New text (130..180)
        mockPaperAndBlocks(element, [
            { topMm: 35, bottomMm: 70 },
            { topMm: 80, bottomMm: 120 },
            { topMm: 130, bottomMm: 180 }
        ]);

        // Place pin at x=0 (beyond -8mm from textAreaLeft ~ 10mm, so safety clamp triggers) and y=145 (inside New text)
        await openPinPopover(element, 'size');
        typeStepper(element, 'c-dxc-number-stepper[data-field="xMm"]', '0');
        blurStepper(element, 'c-dxc-number-stepper[data-field="xMm"]');
        typeStepper(element, 'c-dxc-number-stepper[data-field="yMm"]', '145');
        blurStepper(element, 'c-dxc-number-stepper[data-field="yMm"]');
        await flush();

        const toastHandler = jest.fn();
        element.addEventListener('lightning__showtoast', toastHandler);

        getCanvas.mockResolvedValue(canvas(['Intro', 'Prices']));
        find(element, 'lightning-button.save-layout').click();
        await flush();

        expect(saveItem).toHaveBeenCalledTimes(2);
        const pinCall = saveItem.mock.calls[1][0];
        expect(pinCall.beforeSectionId).toBe('NEWTEXT');
        expect(JSON.parse(pinCall.itemJson)).toMatchObject({
            kind: 'pinned',
            attach: 'section',
            xMm: -8,
            yMm: 15
        });
        expect(toastHandler).toHaveBeenCalledTimes(1);
    });

    it('converts saved section pins back to sheet coordinates after load and prevents dragging on locked templates', async () => {
        const data = canvas(['Intro', 'Prices']);
        data.sections.splice(2, 0, {
            id: 'P1',
            name: 'Canvas Pin (section)',
            type: 'Context',
            sequence: 1,
            newPage: false,
            content: '<div></div>',
            layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'section', xMm: 20, yMm: 12, widthMm: 50, text: 'SEC-PIN' })
        });
        data.sections[3].sequence = 2;
        getCanvas.mockResolvedValue(data);

        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        // Mock block positions and trigger resize/render so sheet sync runs
        mockPaperAndBlocks(element, [
            { topMm: 35, bottomMm: 70 },
            { topMm: 90, bottomMm: 150 }
        ]);
        // Re-load to run one-shot post-load sync with mocked rects
        pickTemplate(element, 'T1');
        await flush();
        // Save layout should still be hidden after load sync
        expect(find(element, 'lightning-button.save-layout')).toBeNull();

        // Locked template: pin cannot be dragged
        getCanvas.mockResolvedValue({ ...data, template: { ...template, active: true } });
        pickTemplate(element, 'T1');
        await flush();
        const pinBefore = find(element, '.pin').getAttribute('style');
        find(element, '.pin').dispatchEvent(new MouseEvent('mousedown', { clientX: 100, clientY: 100, bubbles: true }));
        window.dispatchEvent(new MouseEvent('mousemove', { clientX: 250, clientY: 250 }));
        window.dispatchEvent(new MouseEvent('mouseup'));
        await flush();
        expect(find(element, '.pin').getAttribute('style')).toBe(pinBefore);
    });
});

describe('c-dxc-canvas: header and footer band pins (G13)', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    const headerWithPin = JSON.stringify({
        sectionsCount: '1',
        sectionsContent: [{ value: '<p>HDR</p>', indexvar: 0 }],
        pins: [{ key: 'hp1', xMm: 12, yMm: 3, widthMm: 30, heightMm: 15, keepRatio: true, text: 'HDR-PIN', imageId: null }]
    });
    const footerWithPin = JSON.stringify({
        sectionsCount: '1',
        sectionsContent: [{ value: '<p>FTR</p>', indexvar: 0 }],
        pins: [{ key: 'fp1', xMm: 50, yMm: 4, widthMm: 40, heightMm: null, keepRatio: true, text: 'FTR-PIN', imageId: null }]
    });

    it('renders band pins inside the header and footer bands (clipped by overflow:hidden) and shows band note in panel', async () => {
        const data = {
            template,
            versions: [],
            pageSetup: JSON.stringify({ headerHeight: '100px', margins: { 'margin-bottom': '80px' }, styles: {} }),
            sections: [
                { id: 'H', name: 'Header', type: 'Header', sequence: -1, newPage: false, content: headerWithPin },
                { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, newPage: false, content: '<p>Intro</p>' },
                { id: 'F', name: 'Footer', type: 'Footer', sequence: 99, newPage: false, content: footerWithPin }
            ]
        };
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        const hdrPin = find(element, '.band.header .pin[data-key="hp1"]');
        const ftrPin = find(element, '.band.footer .pin[data-key="fp1"]');
        expect(hdrPin).not.toBeNull();
        expect(ftrPin).not.toBeNull();

        hdrPin.click();
        await flush();
        await openPinPopover(element, 'attach');
        const note = find(element, '.pin-target-note');
        expect(note.textContent).toContain('Printed with the header');
    });

    it('saves pins dropped on header or footer via saveBandPins and deletes body section when moved into a band', async () => {
        saveBandPins.mockResolvedValue();
        deleteItem.mockResolvedValue();
        saveSequences.mockResolvedValue();
        const data = {
            template,
            versions: [],
            pageSetup: JSON.stringify({ headerHeight: '100px', margins: { 'margin-bottom': '80px' }, styles: {} }),
            sections: [
                { id: 'H', name: 'Header', type: 'Header', sequence: -1, newPage: false, content: header },
                { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, newPage: false, content: '<p>Intro</p>' },
                {
                    id: 'P1', name: 'Canvas Pin (first)', type: 'Context', sequence: 1, newPage: false, content: '<div></div>',
                    layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'first', xMm: 10, yMm: 10, widthMm: 30, text: 'MOVING' })
                },
                { id: 'F', name: 'Footer', type: 'Footer', sequence: 99, newPage: false, content: JSON.stringify({ sectionsCount: '1', sectionsContent: [{ value: '<p>F</p>', indexvar: 0 }] }) }
            ]
        };
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        find(element, '.pin').click();
        await flush();

        // Move the body pin into the header band (y = 5mm < 100px ~ 26.46mm)
        await openPinPopover(element, 'size');
        typeStepper(element, 'c-dxc-number-stepper[data-field="yMm"]', '5');
        blurStepper(element, 'c-dxc-number-stepper[data-field="yMm"]');
        await flush();

        find(element, 'lightning-button.save-layout').click();
        await flush();

        expect(deleteItem).toHaveBeenCalledWith({ sectionId: 'P1' });
        expect(saveBandPins).toHaveBeenCalledWith({
            templateId: 'T1',
            band: 'header',
            pinsJson: expect.stringContaining('"text":"MOVING"')
        });
        expect(saveBandPins).toHaveBeenCalledWith({
            templateId: 'T1',
            band: 'footer',
            pinsJson: '[]'
        });
    });

    it('shows "Add a footer first to pin items in it" toast when dropping on footer band without a footer section', async () => {
        saveItem.mockResolvedValue('P_BODY');
        saveBandPins.mockResolvedValue();
        saveSequences.mockResolvedValue();
        const data = canvas(['Intro']); // has Header, no Footer
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();
        await openPinPopover(element, 'size');
        typeStepper(element, 'c-dxc-number-stepper[data-field="yMm"]', '285');
        blurStepper(element, 'c-dxc-number-stepper[data-field="yMm"]');
        await flush();

        const toastHandler = jest.fn();
        element.addEventListener('lightning__showtoast', toastHandler);
        find(element, 'lightning-button.save-layout').click();
        await flush();

        expect(toastHandler).toHaveBeenCalledTimes(1);
        expect(saveBandPins).not.toHaveBeenCalledWith(expect.objectContaining({ band: 'footer' }));
    });

    it('prevents dragging band pins on locked templates', async () => {
        const data = {
            template: { ...template, active: true },
            versions: [],
            pageSetup: JSON.stringify({ headerHeight: '100px', margins: { 'margin-bottom': '80px' }, styles: {} }),
            sections: [
                { id: 'H', name: 'Header', type: 'Header', sequence: -1, newPage: false, content: headerWithPin },
                { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, newPage: false, content: '<p>Intro</p>' }
            ]
        };
        getCanvas.mockResolvedValue(data);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        const hdrPin = find(element, '.band.header .pin[data-key="hp1"]');
        const styleBefore = hdrPin.getAttribute('style');
        hdrPin.dispatchEvent(new MouseEvent('mousedown', { clientX: 50, clientY: 10, bubbles: true }));
        window.dispatchEvent(new MouseEvent('mousemove', { clientX: 150, clientY: 100 }));
        window.dispatchEvent(new MouseEvent('mouseup'));
        await flush();
        expect(hdrPin.getAttribute('style')).toBe(styleBefore);
    });
});

describe('c-dxc-canvas: U1 icons and hover texts', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        if (window.localStorage && typeof window.localStorage.clear === 'function') {
            window.localStorage.clear();
        }
        jest.clearAllMocks();
    });

    it('renders the left panel add controls as one icon row with hover texts, no Add heading, and Outline right below', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const addRow = find(element, '.left .add-row');
        expect(addRow).not.toBeNull();

        const addText = addRow.querySelector('c-dxc-icon-button.add-text');
        const addPin = addRow.querySelector('c-dxc-icon-button.add-pin');
        const addSection = addRow.querySelector('c-dxc-icon-button.add');
        expect(addText).not.toBeNull();
        expect(addPin).not.toBeNull();
        expect(addSection).not.toBeNull();

        expect(addText.tooltip).toBe('Add a text block to the page');
        expect(addText.shadowRoot.querySelector('button').getAttribute('aria-label')).toBe('Add text');
        expect(addPin.tooltip).toBe('Add a pinned text or image that you can place anywhere');
        expect(addPin.shadowRoot.querySelector('button').getAttribute('aria-label')).toBe('Add pin');
        expect(addSection.tooltip).toBe('Add a section to the template (text, table, related list, clause...)');
        expect(addSection.shadowRoot.querySelector('button').getAttribute('aria-label')).toBe('Add section');

        const headings = findAll(element, '.left .heading').map(h => h.textContent.trim());
        expect(headings).toEqual(['Outline']);
        expect(addRow.nextElementSibling.classList.contains('heading')).toBe(true);
    });

    it('removes the poc-note badge and uses icon buttons with hover texts in the top bar', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        expect(find(element, '.poc-note')).toBeNull();

        const contentBtn = find(element, '.view-switch c-dxc-icon-button[data-view="content"]');
        const listBtn = find(element, '.view-switch c-dxc-icon-button[data-view="list"]');
        const zoomTrigger = find(element, 'button.zoom-trigger');
        const fullScreen = find(element, 'c-dxc-icon-button.full-screen');
        const preview = find(element, 'c-dxc-icon-button.preview');

        expect(contentBtn.tooltip).toBe('Content view: see the page');
        expect(listBtn.tooltip).toBe('List view: see the sections and their properties');
        expect(zoomTrigger).not.toBeNull();
        expect(zoomTrigger.querySelector('.zoom-percent').textContent).toBe('100%');
        expect(zoomTrigger.title).toBe('Zoom: automatic fit (100%)');
        expect(fullScreen.tooltip).toBe('Full screen');
        expect(fullScreen.icon).toBe('utility:expand_alt');
        expect(preview.tooltip).toBe('Preview the PDF with a record');
        expect(preview.variant).toBe('brand');
        expect(preview.mode).toBe('expand');
        expect(preview.label).toBe('Preview PDF');

        const outlineNames = findAll(element, '.left .item .item-name');
        expect(outlineNames[0].title).toBe('Intro');
        expect(outlineNames[1].title).toBe('Prices');

        fullScreen.shadowRoot.querySelector('button').click();
        await flush();
        expect(find(element, 'c-dxc-icon-button.full-screen').tooltip).toBe('Exit full screen');
        expect(find(element, 'c-dxc-icon-button.full-screen').icon).toBe('utility:contract_alt');
    });

    it('gives every lightning-button-icon a non-empty title or alternative-text and has no icon-only lightning-button', async () => {
        const data = canvas(['Intro', 'Prices']);
        data.sections[1].hasFilter = true;
        data.sections[1].filterExpression = 'Amount > 100';
        data.sections[2].newPage = true;
        getCanvas.mockResolvedValue(data);

        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        // Select a block so the on-page toolbar renders too
        findAll(element, '.block')[0].click();
        await flush();

        const assertControls = () => {
            findAll(element, 'c-dxc-icon-button').forEach(btn => {
                const inner = btn.shadowRoot.querySelector('button');
                expect(Boolean((inner.title && inner.title.trim()) && (inner.getAttribute('aria-label') && inner.getAttribute('aria-label').trim()))).toBe(true);
            });
            findAll(element, 'lightning-button-icon').forEach(btn => {
                expect(Boolean((btn.title && btn.title.trim()) || (btn.alternativeText && btn.alternativeText.trim()))).toBe(true);
            });
            findAll(element, 'lightning-button').forEach(btn => {
                expect(Boolean(btn.label && btn.label.trim())).toBe(true);
            });
        };

        assertControls();

        // Also verify in List view
        clickIcon(element, '.view-switch c-dxc-icon-button[data-view="list"]');
        await flush();
        assertControls();
    });
});

describe('c-dxc-canvas: selected pinned item floating toolbar and popovers (U2)', () => {
    beforeEach(() => {
        if (window.localStorage && typeof window.localStorage.clear === 'function') {
            window.localStorage.clear();
        }
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        if (window.localStorage && typeof window.localStorage.clear === 'function') {
            window.localStorage.clear();
        }
        jest.clearAllMocks();
    });

    it('shows the floating toolbar for a selected pin with all 5 icons and hover texts, and deletes via toolbar', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        const toolbar = find(element, '.pin-toolbar');
        expect(toolbar).not.toBeNull();
        const icons = findAll(element, '.pin-toolbar c-dxc-icon-button');
        expect(icons.map(i => i.className)).toEqual(['pin-tb-image', 'pin-tb-text', 'pin-tb-attach', 'pin-tb-size', 'pin-tb-delete']);
        expect(icons.map(i => i.icon)).toEqual(['utility:image', 'utility:edit_form', 'dxc:anchor', 'utility:expand', 'utility:delete']);
        icons.forEach(btn => {
            expect(btn.mode).toBe('chip');
            expect(Boolean(btn.tooltip && btn.label)).toBe(true);
        });

        clickIcon(element, '.pin-tb-delete');
        await flush();
        expect(find(element, '.pin')).toBeNull();
        expect(find(element, '.pin-toolbar')).toBeNull();
    });

    it('opens popovers with slds-popover classes and closes them on Escape or outside click', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        expect(find(element, '.pin-popover')).toBeNull();

        await openPinPopover(element, 'text');
        const popover = find(element, '.pin-popover');
        expect(popover).not.toBeNull();
        expect(popover.classList.contains('slds-popover')).toBe(true);
        expect(find(element, '.pin-popover lightning-textarea[data-field="text"]')).not.toBeNull();

        // Escape closes the popover
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await flush();
        expect(find(element, '.pin-popover')).toBeNull();

        // Outside click closes the popover
        await openPinPopover(element, 'attach');
        expect(find(element, '.pin-popover lightning-combobox[data-field="attach"]')).not.toBeNull();
        window.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        expect(find(element, '.pin-popover')).toBeNull();
    });

    it('keeps the pin popover open when the Pinned to combobox has focus and its inner parts take the click', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();
        await openPinPopover(element, 'attach');
        const combo = find(element, '.pin-popover lightning-combobox[data-field="attach"]');
        combo.setAttribute('tabindex', '0');
        combo.focus();
        window.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        expect(find(element, '.pin-popover')).not.toBeNull();

        // once focus has left the popover, an outside click still closes it
        combo.blur();
        window.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        expect(find(element, '.pin-popover')).toBeNull();
    });
    // a click inside the page can be stopped before it reaches the window, and the menu still has to close
    it('shows a check mark in the Filter column of the list view, like New page, for sections with a filter', async () => {
        const data = canvas(['Intro', 'Prices']);
        data.sections[1].hasFilter = true;
        data.sections[1].filterExpression = 'Status = "Draft"';
        const element = await openTemplate(['Intro', 'Prices'], data);
        clickIcon(element, 'c-dxc-icon-button[data-view="list"]');
        await flush();
        const marks = findAll(element, 'lightning-icon.list-filter');
        expect(marks).toHaveLength(1);
        expect(marks[0].iconName).toBe('utility:check');
        expect(marks[0].title).toBe('Status = "Draft"');
    });

    it('closes the add section menu on a click outside it, even when that click is stopped from bubbling', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        expect(find(element, '.add-dropdown')).not.toBeNull();

        const outside = find(element, '.heading');
        outside.addEventListener('click', e => e.stopPropagation());
        outside.click();
        await settle();
        expect(find(element, '.add-dropdown')).toBeNull();

        // clicking inside the menu wrapper (its own button) still toggles it as before
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        expect(find(element, '.add-dropdown')).not.toBeNull();
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        expect(find(element, '.add-dropdown')).toBeNull();
    });

    it('keeps the add section menu open when the click is inside it', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        find(element, '.add-dropdown').click();
        await settle();
        expect(find(element, '.add-dropdown')).not.toBeNull();
    });

    it('places the floating pin toolbar below the pin when it would go above the top of the scroll area', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        const middle = find(element, '.middle');
        const pinEl = find(element, '.pin');
        middle.getBoundingClientRect = () => ({ top: 100, bottom: 700, width: 800, height: 600 });
        pinEl.getBoundingClientRect = () => ({ top: 110, bottom: 150, left: 200, right: 300, width: 100, height: 40 });

        middle.dispatchEvent(new CustomEvent('scroll'));
        await flush();

        expect(find(element, '.pin-toolbar').classList.contains('below')).toBe(true);
    });

    it('clamps pin popovers inside the viewport when opened near the right or bottom edge', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        const sizeBtn = find(element, '.pin-toolbar .pin-tb-size');
        sizeBtn.getBoundingClientRect = () => ({ left: window.innerWidth - 34, right: window.innerWidth - 10, top: 200, bottom: 224, width: 24, height: 24 });
        sizeBtn.shadowRoot.querySelector('button').click();
        await flush();

        const popover = find(element, '.pin-popover');
        expect(popover).not.toBeNull();
        const left = parseFloat(popover.style.left);
        expect(left).toBeGreaterThanOrEqual(8);
        expect(left + 280).toBeLessThanOrEqual(window.innerWidth - 8);
        expect(left + 300).toBeLessThanOrEqual(window.innerWidth - 8);

        // Close and reopen from a button near the bottom edge
        sizeBtn.shadowRoot.querySelector('button').click();
        await flush();
        const textBtn = find(element, '.pin-toolbar .pin-tb-text');
        const bottomTop = window.innerHeight - 48;
        textBtn.getBoundingClientRect = () => ({ left: 200, right: 224, top: bottomTop, bottom: bottomTop + 24, width: 24, height: 24 });
        textBtn.shadowRoot.querySelector('button').click();
        await flush();

        const bottomPopover = find(element, '.pin-popover');
        const top = parseFloat(bottomPopover.style.top);
        expect(top).toBeGreaterThanOrEqual(8);
        expect(top).toBeLessThan(bottomTop);
    });
});

describe('c-dxc-canvas: page size and orientation (U4)', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('shows the paper size and orientation label next to the zoom with its tooltip', async () => {
        const element = await openTemplate(['Intro']);
        const label = find(element, '.page-setup-label');
        expect(label).not.toBeNull();
        expect(label.textContent).toBe('A4 · Portrait');
        expect(label.title).toBe('Page size and orientation: click to change page settings');
        expect(label.tagName).toBe('BUTTON');
        expect(label.type).toBe('button');
    });

    it('opens the page settings dialog when the label is clicked', async () => {
        const element = await openTemplate(['Intro']);
        find(element, '.page-setup-label').click();
        await flush();
        expect(DxcPageSettings.open).toHaveBeenCalledTimes(1);
        expect(DxcPageSettings.open.mock.calls[0][0].templateInfo).toBeDefined();
    });

    it('sizes the paper, watermark layer and strips to the template page size and orientation', async () => {
        const landscapeCanvas = {
            ...canvas(['Intro']),
            template: { ...template, watermarkVersionId: '068000000000001AAA', watermarkPages: 'all', pageSize: 'A4', pageOrientation: 'Landscape' },
            pageSetup: JSON.stringify({ pageSize: 'A4', pageOrientation: 'Landscape' })
        };
        getCanvas.mockResolvedValue(landscapeCanvas);
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        await flush();
        pickTemplate(element, 'T1');
        await flush();

        expect(find(element, '.page-setup-label').textContent).toBe('A4 · Landscape');
        const paper = find(element, '.paper');
        expect(paper.style.width).toBe('1123px');
        expect(paper.style.minHeight).toBe('794px');
        expect(find(element, '.watermark-layer').style.height).toBe('794px');
        expect(find(element, '.header-strip').style.width).toBe('1123px');
    });
});

describe('c-dxc-canvas: no stray Save layout button after reload (U5)', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('does not show Save layout after saving page settings, properties, watermark, clone, section, or order', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        expect(find(element, '.save-layout')).toBeNull();

        // Page settings save (changes pageSize/orientation -> changes model.page)
        clickIcon(element, 'c-dxc-icon-button.template-details');
        await flush();
        const detailsArgs = DxcTemplateDetails.open.mock.calls[0][0];
        find(element, '.page-setup-label').click();
        await flush();
        getCanvas.mockResolvedValue({
            ...canvas(['Intro', 'Prices']),
            template: { ...template, pageSize: 'Letter', pageOrientation: 'Landscape' },
            pageSetup: JSON.stringify({ pageSize: 'Letter', pageOrientation: 'Landscape' })
        });
        await DxcPageSettings.open.mock.calls[0][0].whenSaved();
        await flush();
        expect(find(element, '.save-layout')).toBeNull();

        // Template properties save
        getCanvas.mockResolvedValue({
            ...canvas(['Intro', 'Prices']),
            template: { ...template, name: 'Renamed Grant' }
        });
        await detailsArgs.whenChanged();
        await flush();
        expect(find(element, '.save-layout')).toBeNull();

        // Watermark save
        clickIcon(element, 'c-dxc-icon-button.watermark');
        await flush();
        getCanvas.mockResolvedValue({
            ...canvas(['Intro', 'Prices']),
            template: { ...template, watermarkVersionId: '068000000000001AAA', watermarkPages: 'all' }
        });
        await DxcWatermark.open.mock.calls[0][0].whenSaved();
        await flush();
        expect(find(element, '.save-layout')).toBeNull();

        // Clone
        clickIcon(element, 'c-dxc-icon-button.save-as');
        await flush();
        getCanvas.mockResolvedValue(canvas(['Intro', 'Prices']));
        await DxcTemplateClone.open.mock.calls[0][0].whenCreated({ id: 'T2' });
        await flush();
        expect(find(element, '.save-layout')).toBeNull();

        // Section save in editor
        findAll(element, '.block')[0].click();
        await flush();
        clickIcon(element, 'c-dxc-icon-button.tb-edit');
        await flush();
        getCanvas.mockResolvedValue(canvas(['Intro updated', 'Prices']));
        editorView(element).dispatchEvent(new CustomEvent('sectionsaved', { detail: { savedId: 'S1' } }));
        await flush();
        expect(find(element, '.save-layout')).toBeNull();

        // Order change
        saveSequences.mockResolvedValue(true);
        findAll(element, '.block')[1].click();
        await flush();
        clickIcon(element, 'c-dxc-icon-button.tb-up');
        await flush();
        expect(find(element, '.save-layout')).toBeNull();
    });

    it('keeps Save layout visible after reload when there is an unsaved text block', async () => {
        const element = await openTemplate(['Intro']);
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        expect(find(element, '.save-layout')).not.toBeNull();

        clickIcon(element, 'c-dxc-icon-button.template-details');
        await flush();
        find(element, '.page-setup-label').click();
        await flush();
        getCanvas.mockResolvedValue({
            ...canvas(['Intro']),
            pageSetup: JSON.stringify({ pageSize: 'Letter', pageOrientation: 'Portrait' })
        });
        await DxcPageSettings.open.mock.calls[0][0].whenSaved();
        await flush();
        expect(find(element, '.save-layout')).not.toBeNull();
    });

    it('does not show Save layout after post-render pin sync on reload when saved section heights change', async () => {
        const mmPx = 96 / 25.4;
        let pricesTopMm = 95;
        const rectSpy = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
            if (this.classList && this.classList.contains('paper')) {
                return { top: 0, left: 0, width: 794, height: 1123 };
            }
            if (this.classList && this.classList.contains('block') && this.parentElement) {
                const idx = [...this.parentElement.querySelectorAll('.block')].indexOf(this);
                if (idx === 0) {
                    return { top: 35 * mmPx, bottom: (pricesTopMm - 10) * mmPx, left: 38, right: 756, width: 718, height: (pricesTopMm - 45) * mmPx };
                }
                if (idx === 1) {
                    return { top: pricesTopMm * mmPx, bottom: (pricesTopMm + 65) * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx };
                }
            }
            return { top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0 };
        });

        try {
            const withPin = names => {
                const data = canvas(names);
                data.sections.splice(2, 0, {
                    id: 'P1',
                    name: 'Canvas Pin (section)',
                    type: 'Context',
                    sequence: 1,
                    newPage: false,
                    content: '<div></div>',
                    layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'section', xMm: 10, yMm: 5, widthMm: 50, text: 'Saved pin' })
                });
                data.sections[3].sequence = 2;
                return data;
            };

            getCanvas.mockResolvedValue(withPin(['Intro', 'Prices']));
            const element = createElement('c-dxc-canvas', { is: DxcCanvas });
            document.body.appendChild(element);
            getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
            await flush();
            pickTemplate(element, 'T1');
            await flush();
            await flush();
            expect(find(element, '.save-layout')).toBeNull();

            // Edit Intro in the section editor so Prices shifts down after save and reload
            findAll(element, '.block')[0].click();
            await flush();
            clickIcon(element, 'c-dxc-icon-button.tb-edit');
            await flush();

            pricesTopMm = 120;
            getCanvas.mockResolvedValue(withPin(['Intro taller', 'Prices']));
            editorView(element).dispatchEvent(new CustomEvent('sectionsaved', { detail: { savedId: 'S1' } }));
            await flush();
            await flush();

            expect(find(element, '.save-layout')).toBeNull();
        } finally {
            rectSpy.mockRestore();
        }
    });

    it('shows Save layout when a saved pin is actually dragged after reload', async () => {
        const mmPx = 96 / 25.4;
        const rectSpy = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function () {
            if (this.classList && this.classList.contains('paper')) {
                return { top: 0, left: 0, width: 794, height: 1123 };
            }
            if (this.classList && this.classList.contains('block') && this.parentElement) {
                const idx = [...this.parentElement.querySelectorAll('.block')].indexOf(this);
                if (idx === 0) {
                    return { top: 35 * mmPx, bottom: 80 * mmPx, left: 38, right: 756, width: 718, height: 45 * mmPx };
                }
                if (idx === 1) {
                    return { top: 95 * mmPx, bottom: 160 * mmPx, left: 38, right: 756, width: 718, height: 65 * mmPx };
                }
            }
            return { top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0 };
        });

        try {
            const withPin = names => {
                const data = canvas(names);
                data.sections.splice(2, 0, {
                    id: 'P1',
                    name: 'Canvas Pin (section)',
                    type: 'Context',
                    sequence: 1,
                    newPage: false,
                    content: '<div></div>',
                    layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'section', xMm: 10, yMm: 5, widthMm: 50, text: 'Saved pin' })
                });
                data.sections[3].sequence = 2;
                return data;
            };

            getCanvas.mockResolvedValue(withPin(['Intro', 'Prices']));
            const element = createElement('c-dxc-canvas', { is: DxcCanvas });
            document.body.appendChild(element);
            getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
            await flush();
            pickTemplate(element, 'T1');
            await flush();
            await flush();
            expect(find(element, '.save-layout')).toBeNull();

            const pin = find(element, '.pin');
            pin.dispatchEvent(new MouseEvent('mousedown', { clientX: 100, clientY: 100, bubbles: true }));
            window.dispatchEvent(new MouseEvent('mousemove', { clientX: 140, clientY: 130 }));
            window.dispatchEvent(new MouseEvent('mouseup'));
            await flush();

            expect(find(element, '.save-layout')).not.toBeNull();
        } finally {
            rectSpy.mockRestore();
        }
    });
});

describe('c-dxc-canvas: icon buttons (U6)', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('uses c-dxc-icon-button in top bar and left panel, with expanding hover label on Preview PDF', async () => {
        const element = await openTemplate(['Intro', 'Prices']);

        const topBarIcons = findAll(element, '.bar c-dxc-icon-button');
        expect(topBarIcons.length).toBeGreaterThanOrEqual(7);
        const preview = find(element, '.bar c-dxc-icon-button.preview');
        expect(preview.mode).toBe('expand');
        expect(preview.label).toBe('Preview PDF');
        expect(preview.shadowRoot.querySelector('button').classList.contains('expand')).toBe(true);
        expect(preview.shadowRoot.querySelector('button').classList.contains('permanent')).toBe(false);
        expect(preview.shadowRoot.querySelector('button').getAttribute('aria-label')).toBe('Preview PDF');

        const leftIcons = findAll(element, '.left .add-row c-dxc-icon-button');
        expect(leftIcons.map(b => b.className)).toEqual(['add-text', 'add-pin', 'add', 'add-space', 'watermark']);
        leftIcons.forEach(btn => expect(btn.mode).toBe('expand'));
    });

    it('opens translation editing for the selected template and lets the user choose a preview language without a globe icon', async () => {
        DxcTranslations.open.mockResolvedValue({ language: 'fr', saved: true });
        const element = await openTemplate(['Intro', 'Prices']);
        const button = find(element, '.bar c-dxc-icon-button.translations');
        expect(button.tooltip).toBe('View and edit translation words by language');
        clickIcon(element, '.bar c-dxc-icon-button.translations');
        await flush();
        expect(DxcTranslations.open).toHaveBeenCalledWith(expect.objectContaining({
            label: 'Translations',
            templateId: 'T1',
            relatedTo: 'Account',
            previewLanguage: 'en_US'
        }));

        expect(find(element, '.preview-language-wrap lightning-icon[icon-name="utility:world"]')).toBeNull();
        expect(find(element, '.preview-language-wrap').title).toBe('Preview language: French');
        const language = find(element, 'lightning-combobox.preview-language');
        expect(language.label).toBe('Preview language');
        language.dispatchEvent(new CustomEvent('change', { detail: { value: 'fr' } }));
        await flush();
        expect(language.value).toBe('fr');
    });

    it('renders compact zoom control with menu, fit width, zoom in/out, fixed levels, and closes on outside click and Esc', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const trigger = find(element, 'button.zoom-trigger');
        expect(trigger).not.toBeNull();
        expect(trigger.querySelector('.zoom-percent').textContent).toBe('100%');
        expect(trigger.title).toBe('Zoom: automatic fit (100%)');
        expect(find(element, '.zoom-dropdown')).toBeNull();

        // Open menu: Fit width shows a check mark in fit mode
        trigger.click();
        await flush();
        expect(find(element, '.zoom-dropdown')).not.toBeNull();
        expect(find(element, '.zoom-fit .zoom-check lightning-icon')).not.toBeNull();
        expect(findAll(element, '.zoom-level').map(b => b.textContent.trim())).toEqual(['50%', '75%', '100%', '150%']);

        // Choosing 100% sets zoom to 100% and closes the menu
        find(element, '.zoom-level[data-zoom="1"]').click();
        await flush();
        expect(find(element, '.zoom-dropdown')).toBeNull();
        expect(find(element, 'button.zoom-trigger .zoom-percent').textContent).toBe('100%');
        expect(find(element, 'button.zoom-trigger').title).toBe('Zoom: 100%');

        // Reopen: Fit width no longer has check mark; Zoom in steps to 110% and closes menu
        find(element, 'button.zoom-trigger').click();
        await flush();
        expect(find(element, '.zoom-fit .zoom-check lightning-icon')).toBeNull();
        find(element, '.zoom-in').click();
        await flush();
        expect(find(element, '.zoom-dropdown')).toBeNull();
        expect(find(element, 'button.zoom-trigger .zoom-percent').textContent).toBe('110%');

        // Zoom out steps back to 100% and closes menu
        find(element, 'button.zoom-trigger').click();
        await flush();
        find(element, '.zoom-out').click();
        await flush();
        expect(find(element, '.zoom-dropdown')).toBeNull();
        expect(find(element, 'button.zoom-trigger .zoom-percent').textContent).toBe('100%');

        // Fit width returns to fit mode and shows check mark again when reopened
        find(element, 'button.zoom-trigger').click();
        await flush();
        find(element, '.zoom-fit').click();
        await flush();
        expect(find(element, '.zoom-dropdown')).toBeNull();
        expect(find(element, 'button.zoom-trigger').title).toBe('Zoom: automatic fit (100%)');

        // Closes on Escape
        find(element, 'button.zoom-trigger').click();
        await flush();
        expect(find(element, '.zoom-dropdown')).not.toBeNull();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await flush();
        expect(find(element, '.zoom-dropdown')).toBeNull();

        // Closes on outside click (even when propagation is stopped)
        find(element, 'button.zoom-trigger').click();
        await flush();
        expect(find(element, '.zoom-dropdown')).not.toBeNull();
        const outside = find(element, '.heading');
        outside.addEventListener('click', e => e.stopPropagation());
        outside.click();
        await settle();
        expect(find(element, '.zoom-dropdown')).toBeNull();
    });

    it('uses chip mode (no widening) in dense section and pin toolbars', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[0].click();
        await flush();

        const sectionButtons = findAll(element, '.block-toolbar c-dxc-icon-button');
        expect(sectionButtons.length).toBeGreaterThanOrEqual(5);
        sectionButtons.forEach(btn => {
            expect(btn.mode).toBe('chip');
            expect(btn.shadowRoot.querySelector('button').classList.contains('expand')).toBe(false);
            expect(btn.shadowRoot.querySelector('.chip')).not.toBeNull();
        });

        const editBtn = find(element, '.block-toolbar .tb-edit');
        editBtn.shadowRoot.querySelector('.wrap').dispatchEvent(new CustomEvent('mouseenter'));
        await flush();
        expect(editBtn.shadowRoot.querySelector('.wrap').classList.contains('chip-visible')).toBe(true);
        expect(editBtn.shadowRoot.querySelector('button').classList.contains('expanded')).toBe(false);

        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();
        const pinButtons = findAll(element, '.pin-toolbar c-dxc-icon-button');
        expect(pinButtons).toHaveLength(5);
        pinButtons.forEach(btn => {
            expect(btn.mode).toBe('chip');
            expect(btn.shadowRoot.querySelector('button').classList.contains('expand')).toBe(false);
            expect(btn.shadowRoot.querySelector('.chip')).not.toBeNull();
        });
    });
});

describe('c-dxc-canvas: L1 live data preview', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        if (window.sessionStorage && typeof window.sessionStorage.clear === 'function') {
            window.sessionStorage.clear();
        }
        jest.clearAllMocks();
    });

    const liveResponse = () => ({
        recordLabel: 'Acme Corp',
        sections: {
            S1: '<p>Hello Acme Corp</p>',
            S2: '<p>Prices for Acme Corp</p>'
        },
        hiddenSectionIds: ['S2'],
        header: JSON.stringify({ sectionsCount: '1', sectionsContent: [{ value: '<p>HDR Acme Corp</p>', indexvar: 0 }] }),
        footer: JSON.stringify({ sectionsCount: '1', sectionsContent: [{ value: '<p>FTR Acme Corp</p>', indexvar: 0 }] }),
        texts: ['Merged text for Acme Corp', 'Merged pin for Acme Corp']
    });

    it('leaves out the pinned items of a section the record hides, as the PDF does, and brings them back on Stop', async () => {
        getLivePreviewForLanguage.mockResolvedValue({ ...liveResponse(), texts: ['Only with Prices'] });
        const data = canvas(['Intro', 'Prices']);
        // a pin belongs to the section that follows it: this one is fixed to Prices (S2), which the record hides
        data.sections.splice(2, 0, {
            id: 'P1', name: 'Canvas Pin', type: 'Context', sequence: 0.5, newPage: false, content: '<div></div>',
            layoutDetails: JSON.stringify({ kind: 'pinned', attach: 'section', xMm: 5, yMm: 120, widthMm: 40, text: 'Only with Prices' })
        });
        const element = await openTemplate(['Intro', 'Prices'], data);
        expect(findAll(element, '.pin').some(el => el.textContent.includes('Only with Prices'))).toBe(true);

        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker').dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await flush();

        await settle();
        expect(findAll(element, '.pin').some(el => el.textContent.includes('Only with Prices'))).toBe(false);
        clickIcon(element, '.live-banner c-dxc-icon-button.live-stop');
        await flush();
        expect(findAll(element, '.pin').some(el => el.textContent.includes('Only with Prices'))).toBe(true);
    });

    it('opens the live data popover with record picker bound to template object and shows hover texts', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        const liveBtn = find(element, 'c-dxc-icon-button.live-data');
        expect(liveBtn).not.toBeNull();
        expect(liveBtn.icon).toBe('utility:record_lookup');
        expect(liveBtn.label).toBe('Live data');
        expect(liveBtn.tooltip).toBe('Show real values from a record instead of merge fields');

        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();

        const picker = find(element, '.live-popover lightning-record-picker.live-record-picker');
        expect(picker).not.toBeNull();
        expect(picker.objectApiName).toBe('Account');
        expect(picker.label).toBe('Record');
        expect(picker.placeholder).toBe('Search records');
    });

    it('calls getLivePreview with all text blocks and pin texts, renders merged values and hidden chip, and restores raw on Stop', async () => {
        getLivePreviewForLanguage.mockResolvedValue(liveResponse());
        const element = await openTemplate(['Intro', 'Prices']);

        // Add a text block and a pin with merge fields (raw)
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        clickIcon(element, 'c-dxc-icon-button.add-pin');
        await flush();

        // Open live data popover and choose a record
        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        const picker = find(element, '.live-popover lightning-record-picker.live-record-picker');
        picker.dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await flush();

        expect(getLivePreviewForLanguage).toHaveBeenCalledWith({
            templateId: 'T1',
            recordId: '001000000000001AAA',
            texts: ['Type here', 'Pinned text'],
            previewLanguage: 'en_US'
        });

        // Banner with record label and Stop button
        const banner = find(element, '.live-banner');
        expect(banner).not.toBeNull();
        expect(banner.textContent).toContain('Showing real values from Acme Corp');
        const stopBtn = find(element, '.live-banner c-dxc-icon-button.live-stop');
        expect(stopBtn).not.toBeNull();
        expect(stopBtn.tooltip).toBe('Back to merge fields');

        // Sections, text block, pin, header/footer show merged values
        const htmlEls = findAll(element, '.block .html');
        expect(htmlEls.some(el => el.textContent.includes('Hello Acme Corp'))).toBe(true);
        expect(find(element, '.block .text.html').textContent).toContain('Merged text for Acme Corp');
        expect(find(element, '.pin .pin-text.html').textContent).toContain('Merged pin for Acme Corp');
        expect(find(element, '.band.header .html').textContent).toContain('HDR Acme Corp');

        // Hidden section shows reduced opacity class and chip
        const hiddenBlock = findAll(element, '.block').find(b => b.classList.contains('hidden'));
        expect(hiddenBlock).not.toBeUndefined();
        const chip = hiddenBlock.querySelector('.live-hidden-chip');
        expect(chip).not.toBeNull();
        expect(chip.textContent).toContain('Hidden for this record');
        expect(chip.title).toContain('PDF');

        // Stop restores raw values
        clickIcon(element, '.live-banner c-dxc-icon-button.live-stop');
        await flush();
        expect(find(element, '.live-banner')).toBeNull();
        expect(findAll(element, '.block .html').some(el => el.textContent.includes('Intro'))).toBe(true);
        expect(find(element, '.block .text p').textContent).toBe('Type here');
        expect(find(element, '.pin').textContent).toContain('Pinned text');
        expect(find(element, '.band.header .html').textContent).toContain('HDR');
    });

    it('never writes merged values on Save layout and does not show a stray Save layout button when toggling live data', async () => {
        getLivePreviewForLanguage.mockResolvedValue(liveResponse());
        const element = await openTemplate(['Intro', 'Prices']);
        expect(find(element, '.save-layout')).toBeNull();

        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker')
            .dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await flush();

        // No stray Save layout button from turning live data on
        expect(find(element, '.save-layout')).toBeNull();

        clickIcon(element, '.live-banner c-dxc-icon-button.live-stop');
        await flush();
        // No stray Save layout button from turning live data off
        expect(find(element, '.save-layout')).toBeNull();

        // Add a text block, turn live data on, then Save layout: raw text must be saved
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();
        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker')
            .dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await flush();

        saveItem.mockResolvedValue('S_NEW');
        saveSequences.mockResolvedValue();
        find(element, '.save-layout').click();
        await flush();

        expect(saveItem).toHaveBeenCalled();
        const savedJson = JSON.parse(saveItem.mock.calls[0][0].itemJson);
        expect(savedJson.text).toBe('Type here');
    });

    it('shows raw text when double-clicking a text block while live data is active and restores merged on blur', async () => {
        getLivePreviewForLanguage.mockResolvedValue({
            ...liveResponse(),
            texts: ['Merged text for Acme Corp']
        });
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();

        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker')
            .dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await flush();

        const textBlock = findAll(element, '.block')[2];
        expect(textBlock.querySelector('.text.html').textContent).toContain('Merged text for Acme Corp');

        textBlock.dispatchEvent(new CustomEvent('dblclick'));
        await flush();

        const editor = textBlock.querySelector('lightning-textarea.text-editor');
        expect(editor).not.toBeNull();
        expect(editor.value).toBe('Type here');

        editor.dispatchEvent(new CustomEvent('blur'));
        await flush();
        expect(textBlock.querySelector('.text.html').textContent).toContain('Merged text for Acme Corp');
    });

    it('shows a spinner while loading and shows a toast leaving raw values on Apex error', async () => {
        let resolveLive;
        getLivePreviewForLanguage.mockImplementation(() => new Promise(resolve => {
            resolveLive = resolve;
        }));
        const element = await openTemplate(['Intro', 'Prices']);
        const toastHandler = jest.fn();
        element.addEventListener('lightning__showtoast', toastHandler);

        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker')
            .dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await Promise.resolve();
        await Promise.resolve();

        expect(find(element, '.live-data-wrap lightning-spinner.live-spinner')).not.toBeNull();

        resolveLive(liveResponse());
        await flush();
        expect(find(element, '.live-data-wrap lightning-spinner.live-spinner')).toBeNull();

        // Now test error path
        getLivePreviewForLanguage.mockRejectedValue({ body: { message: 'Record access denied' } });
        clickIcon(element, '.live-banner c-dxc-icon-button.live-stop');
        await flush();
        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker')
            .dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await flush();

        expect(toastHandler).toHaveBeenCalledTimes(1);
        expect(find(element, '.live-banner')).toBeNull();
        expect(findAll(element, '.block .html').some(el => el.textContent.includes('Intro'))).toBe(true);
    });

    it('shows LivePreview.warnings as a visible non-blocking note and clears them on the next preview or Stop', async () => {
        getLivePreviewForLanguage.mockResolvedValueOnce({
            ...liveResponse(),
            warnings: ['Mixed currencies in chart rows; chart omitted.']
        });
        const element = await openTemplate(['Intro', 'Prices']);

        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker')
            .dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await flush();

        expect(find(element, '.live-banner')).not.toBeNull();
        expect(find(element, '.slds-alert_error')).toBeNull();
        expect(findAll(element, '.block .html').some(el => el.textContent.includes('Hello Acme Corp'))).toBe(true);
        const warningBanner = find(element, '.live-warnings');
        expect(warningBanner).not.toBeNull();
        expect(warningBanner.textContent).toContain('Mixed currencies in chart rows; chart omitted.');

        // Next preview without warnings clears the warning banner
        getLivePreviewForLanguage.mockResolvedValueOnce({
            ...liveResponse(),
            recordLabel: 'Beta Corp',
            warnings: []
        });
        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker')
            .dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000002AAA' } }));
        await flush();

        expect(find(element, '.live-banner').textContent).toContain('Beta Corp');
        expect(find(element, '.live-warnings')).toBeNull();

        // Warnings also clear when Stop is clicked
        getLivePreviewForLanguage.mockResolvedValueOnce({
            ...liveResponse(),
            warnings: ['Mixed currencies in chart rows; chart omitted.']
        });
        clickIcon(element, 'c-dxc-icon-button.live-data');
        await flush();
        find(element, '.live-popover lightning-record-picker.live-record-picker')
            .dispatchEvent(new CustomEvent('change', { detail: { recordId: '001000000000001AAA' } }));
        await flush();
        expect(find(element, '.live-warnings')).not.toBeNull();

        clickIcon(element, '.live-banner c-dxc-icon-button.live-stop');
        await flush();
        expect(find(element, '.live-warnings')).toBeNull();
    });

    it('shows the 500-template limit banner when 500 templates are returned and passes all of them to the drawer', async () => {
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        const fiveHundred = Array.from({ length: 500 }, (_, i) => ({
            id: `T${i}`,
            name: `Very Long Template Name ${i}`,
            relatedTo: 'Account',
            versionNumber: i + 1
        }));
        getTemplates.emit(fiveHundred);
        await flush();

        expect(find(element, '.limit-banner').textContent).toContain('500');
        expect(find(element, 'c-dxc-template-drawer').templates).toHaveLength(500);
    });

    it('resets the canvas scroll position when switching to another template', async () => {
        watchPanelScroll();
        const element = await openTemplate(['Intro', 'Prices']);
        const middle = find(element, '.middle');
        middle.scrollTop = 450;

        getCanvas.mockResolvedValue({
            template: { ...template, id: 'T2', name: 'Second' },
            versions: [],
            pageSetup: '{}',
            sections: [{ id: 'S9', name: 'Other', type: 'Context', sequence: 0, newPage: false, content: '<p>Other</p>' }]
        });
        pickTemplate(element, 'T2');
        await flush();
        await flush();

        expect(middle.scrollTop).toBe(0);
    });

    it('labels Context sections as Text in the outline, tag, and list view and uses the vertical space icon for Add space', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        expect(find(element, 'c-dxc-icon-button.add-space').icon).toBe('dxc:vertical_space');
        expect(find(element, '.left .item .type').textContent).toBe('Text');

        find(element, '.block').click();
        await flush();
        expect(find(element, '.block-corner .tag').textContent).toBe('Intro · Text');

        clickIcon(element, 'c-dxc-icon-button[data-view="list"]');
        await flush();
        expect(find(element, '.list-row .col-type .type').textContent).toBe('Text');
    });

    it('shows a read-only banner with Save as for deactivated and active templates', async () => {
        const deactivated = await openTemplate(['Intro'], {
            ...canvas(['Intro']),
            template: { ...template, active: false, previouslyActive: true }
        });
        expect(find(deactivated, '.locked-banner').textContent).toContain('was active before');
        expect(find(deactivated, '.locked-banner .locked-save-as')).not.toBeNull();

        const active = await openTemplate(['Intro'], {
            ...canvas(['Intro']),
            template: { ...template, active: true, previouslyActive: true }
        });
        expect(find(active, '.locked-banner').textContent).toContain('is active and read-only');
    });

    it('exposes full template and section names in hover titles on the picker, outline, and list view', async () => {
        const longTemplateName = 'A'.repeat(80);
        const longSectionName = 'B'.repeat(80);
        const element = await openTemplate([longSectionName], {
            ...canvas([longSectionName]),
            template: { ...template, name: longTemplateName }
        });

        expect(find(element, 'button.pick').title).toBe(longTemplateName);
        expect(find(element, '.left .item-name').title).toBe(longSectionName);

        clickIcon(element, 'c-dxc-icon-button[data-view="list"]');
        await flush();
        expect(find(element, '.list-row .col-name').title).toBe(longSectionName);
    });
});

describe('c-dxc-canvas: duplicate, copy to, and add from another template', () => {
    // the designer remembers Content or List view; every test starts from the default
    beforeEach(() => window.localStorage.clear());

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('offers Add Existing Section in the add menu and Duplicate/Copy to on sections in both Content and List views', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        expect(findAll(element, '.add-existing')).toHaveLength(1);
        expect(find(element, '.add-existing').disabled).toBe(false);
        expect(find(element, '.add-existing').textContent.trim()).toBe('Add Existing Section');
        expect(Boolean(find(element, '.add-existing').title)).toBe(true);

        findAll(element, '.block')[0].click();
        await flush();
        expect(find(element, '.tb-duplicate').disabled).toBe(false);
        expect(find(element, '.tb-copy-to').disabled).toBe(false);

        clickIcon(element, 'c-dxc-icon-button[data-view="list"]');
        await settle();
        clickIcon(element, 'c-dxc-icon-button.add');
        await flush();
        expect(findAll(element, '.add-existing')).toHaveLength(1);
        expect(findAll(element, '.list-duplicate')).toHaveLength(2);
        expect(findAll(element, '.list-copy-to')).toHaveLength(2);
    });

    it('disables Add from and Duplicate on locked templates while keeping Copy to enabled', async () => {
        const element = await openTemplate(['Intro'], {
            ...canvas(['Intro']),
            template: { ...template, active: true, previouslyActive: true }
        });

        // the add menu itself is disabled on a locked template, so Add Existing Section cannot be reached
        expect(find(element, 'c-dxc-icon-button.add').disabled).toBe(true);
        findAll(element, '.block')[0].click();
        await flush();
        expect(find(element, '.tb-duplicate').disabled).toBe(true);
        expect(find(element, '.tb-copy-to').disabled).toBe(false);

        DxcCopySectionModal.open.mockResolvedValue(null);
        clickIcon(element, '.tb-copy-to');
        await flush();
        expect(DxcCopySectionModal.open).toHaveBeenCalledWith(expect.objectContaining({
            mode: 'copyTo',
            sourceSectionId: 'S1'
        }));
    });

    it('opens the Copy to another template dialog from a List view row for that row (NB-CAN-138)', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, 'c-dxc-icon-button[data-view="list"]');
        await settle();

        DxcCopySectionModal.open.mockResolvedValue(null);
        const rowButtons = findAll(element, '.list-copy-to');
        expect(rowButtons).toHaveLength(2);
        rowButtons[1].shadowRoot.querySelector('button').click();
        await flush();

        expect(DxcCopySectionModal.open).toHaveBeenCalledTimes(1);
        expect(DxcCopySectionModal.open).toHaveBeenCalledWith(expect.objectContaining({
            mode: 'copyTo',
            sourceSectionId: 'S2'
        }));
    });

    it('opens the Copy to another template dialog from the block toolbar (NB-CAN-101)', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[1].click();
        await flush();

        DxcCopySectionModal.open.mockResolvedValue(null);
        clickIcon(element, '.tb-copy-to');
        await flush();

        expect(DxcCopySectionModal.open).toHaveBeenCalledTimes(1);
        expect(DxcCopySectionModal.open).toHaveBeenCalledWith(expect.objectContaining({
            mode: 'copyTo',
            sourceSectionId: 'S2'
        }));
    });

    it('duplicates a section in one click, reloads canvas, highlights new section, and shows error on failure', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[0].click();
        await flush();

        duplicateSection.mockResolvedValueOnce({
            templateId: 'T1',
            sourceSectionId: 'S1',
            newSectionId: 'S_DUP',
            newName: 'Intro (Copy)',
            createdSectionIds: ['S_DUP'],
            messages: []
        });
        getCanvas.mockResolvedValueOnce({
            template,
            versions: [],
            pageSetup: '{}',
            sections: [
                { id: 'H', name: 'Header', type: 'Header', sequence: -1, newPage: false, content: header },
                { id: 'S1', name: 'Intro', type: 'Context', sequence: 0, newPage: false, content: '<p>Intro</p>' },
                { id: 'S_DUP', name: 'Intro (Copy)', type: 'Context', sequence: 1, newPage: false, content: '<p>Intro</p>' },
                { id: 'S2', name: 'Prices', type: 'Table', sequence: 2, newPage: false, content: '<p>Prices</p>' }
            ]
        });

        clickIcon(element, '.tb-duplicate');
        await flush();
        await flush();

        expect(duplicateSection).toHaveBeenCalledWith({ sectionId: 'S1' });
        expect(DxcCopySectionModal.open).not.toHaveBeenCalled();
        const blocks = findAll(element, '.block');
        expect(blocks).toHaveLength(3);
        expect(blocks[1].classList.contains('selected')).toBe(true);
        expect(blocks[1].classList.contains('follow')).toBe(true);
        expect(find(element, '.copy-banner-msg').textContent).toContain('Intro (Copy)');

        duplicateSection.mockRejectedValueOnce(new Error('Duplicate failed on server'));
        clickIcon(element, '.tb-duplicate');
        await flush();
        expect(find(element, '.slds-alert_error').textContent).toContain('Duplicate failed on server');
    });

    it('asks to save unsaved changes before copying or duplicating and aborts when declined', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        clickIcon(element, 'c-dxc-icon-button.add-text');
        await flush();

        LightningConfirm.open.mockResolvedValueOnce(false);
        await clickAddExisting(element);
        await flush();
        expect(DxcCopySectionModal.open).not.toHaveBeenCalled();

        LightningConfirm.open.mockResolvedValueOnce(true);
        saveItem.mockResolvedValueOnce('S_NEW_TEXT');
        saveSequences.mockResolvedValueOnce(true);
        getCanvas.mockResolvedValueOnce(canvas(['Intro', 'Prices', 'New text']));
        DxcCopySectionModal.open.mockResolvedValueOnce(null);

        await clickAddExisting(element);
        await flush();
        await flush();
        await flush();
        expect(saveItem).toHaveBeenCalled();
        expect(DxcCopySectionModal.open).toHaveBeenCalledWith(expect.objectContaining({ mode: 'addFrom' }));
    });

    it('shows banner with Open template and Undo after copyTo, and reloads highlighted sections after addFrom', async () => {
        const element = await openTemplate(['Intro', 'Prices']);
        findAll(element, '.block')[0].click();
        await flush();

        DxcCopySectionModal.open.mockResolvedValueOnce({
            mode: 'copyTo',
            sourceTemplateName: 'Grant',
            targetTemplateName: 'Target Doc',
            copyResult: {
                sourceTemplateId: 'T1',
                targetTemplateId: 'T2',
                createdSectionIds: ['S_TARGET_1'],
                warnings: ['Copied merged fields should be checked'],
                translationConflicts: [],
                sections: [{ sectionId: 'S1', willCopy: true }],
                undoToken: 'tok-copy-1'
            }
        });

        clickIcon(element, '.tb-copy-to');
        await flush();

        expect(find(element, '.copy-banner-msg').textContent).toContain('1 section copied to "Target Doc"');
        expect(find(element, '.copy-banner-warnings').textContent).toContain('Copied merged fields should be checked');

        undoCopy.mockResolvedValueOnce({ targetTemplateId: 'T2', message: 'Removed 1 copied section.' });
        find(element, '.copy-banner-undo').click();
        await flush();
        expect(undoCopy).toHaveBeenCalledWith({ token: 'tok-copy-1' });
        expect(find(element, '.copy-banner-msg').textContent).toContain('Removed 1 copied section.');

        getCanvas.mockResolvedValueOnce({
            template: { ...template, id: 'T2', name: 'Target Doc' },
            versions: [],
            pageSetup: '{}',
            sections: [{ id: 'S9', name: 'Target Body', type: 'Context', sequence: 0, newPage: false, content: '<p>Target</p>' }]
        });
        find(element, '.copy-banner-open').click();
        await flush();
        await flush();
        expect(getCanvas).toHaveBeenLastCalledWith({ templateId: 'T2' });

        DxcCopySectionModal.open.mockResolvedValueOnce({
            mode: 'addFrom',
            sourceTemplateName: 'Source Doc',
            targetTemplateName: 'Target Doc',
            copyResult: {
                sourceTemplateId: 'T3',
                targetTemplateId: 'T2',
                createdSectionIds: ['S10', 'S11'],
                warnings: [],
                translationConflicts: [],
                sections: [{ sectionId: 'SRC1', willCopy: true }, { sectionId: 'SRC2', willCopy: true }],
                undoToken: 'tok-add-1'
            }
        });
        getCanvas.mockResolvedValueOnce({
            template: { ...template, id: 'T2', name: 'Target Doc' },
            versions: [],
            pageSetup: '{}',
            sections: [
                { id: 'S9', name: 'Target Body', type: 'Context', sequence: 0, newPage: false, content: '<p>Target</p>' },
                { id: 'S10', name: 'Added A', type: 'Context', sequence: 1, newPage: false, content: '<p>A</p>' },
                { id: 'S11', name: 'Added B', type: 'Context', sequence: 2, newPage: false, content: '<p>B</p>' }
            ]
        });

        await clickAddExisting(element);
        await flush();
        await flush();

        const addedBlocks = findAll(element, '.block');
        expect(addedBlocks).toHaveLength(3);
        expect(addedBlocks[1].classList.contains('follow')).toBe(true);
        expect(addedBlocks[2].classList.contains('follow')).toBe(true);
    });
});

describe('c-dxc-canvas: landing', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });
    const land = async () => {
        getCanvas.mockResolvedValue(canvas(['Intro', 'Prices']));
        const element = createElement('c-dxc-canvas', { is: DxcCanvas });
        document.body.appendChild(element);
        getTemplates.emit([{ id: 'T1', name: 'Grant', relatedTo: 'Account', versionNumber: 1 }]);
        getAllUserLanguages.emit([{ value: 'en_US', label: 'English' }]);
        await settle();
        return element;
    };

    it('first visit: shows the start screen with the drawer open and docked (no dimming layer)', async () => {
        const element = await land();
        expect(find(element, 'c-dxc-start-screen')).not.toBeNull();
        expect(find(element, 'c-dxc-template-drawer').open).toBe(true);
        expect(find(element, 'c-dxc-template-drawer').docked).toBe(true);
        expect(getCanvas).not.toHaveBeenCalled();
    });

    it('picking a card opens the template, closes the drawer and remembers it', async () => {
        const element = await land();
        find(element, 'c-dxc-start-screen').dispatchEvent(new CustomEvent('select', { detail: { id: 'T1' } }));
        await settle();
        expect(getCanvas).toHaveBeenCalledWith({ templateId: 'T1' });
        expect(find(element, 'c-dxc-start-screen')).toBeNull();
        expect(find(element, 'c-dxc-template-drawer').open).toBe(false);
        expect(JSON.parse(window.localStorage.getItem('dxc.recentTemplates'))).toEqual(['T1']);
    });

    it('returning user: the last template opens by itself and the drawer stays closed', async () => {
        window.localStorage.setItem('dxc.recentTemplates', JSON.stringify(['gone', 'T1']));
        const element = await land();
        expect(getCanvas).toHaveBeenCalledWith({ templateId: 'T1' });
        expect(find(element, 'c-dxc-start-screen')).toBeNull();
        expect(find(element, 'c-dxc-template-drawer').open).toBe(false);
    });

    it('a remembered template that no longer exists falls back to the start screen', async () => {
        window.localStorage.setItem('dxc.recentTemplates', JSON.stringify(['gone']));
        const element = await land();
        expect(getCanvas).not.toHaveBeenCalled();
        expect(find(element, 'c-dxc-start-screen')).not.toBeNull();
    });

    it('Esc and a click outside leave the docked drawer open on the start screen', async () => {
        const element = await land();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await settle();
        expect(find(element, 'c-dxc-template-drawer').open).toBe(true);
    });
});

describe('missing font banner', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
        getMissingFonts.mockReset();
    });

    it('names each font of the open template that cannot be used', async () => {
        getMissingFonts.mockResolvedValue(['Acme Serif']);
        const element = await openTemplate();
        await flush();
        expect(getMissingFonts).toHaveBeenCalledWith({ templateId: 'T1' });
        expect(find(element, '.font-banner').textContent).toBe('Font Acme Serif is not available. The PDF will use Arial. Choose another font.');
    });

    it('shows nothing when every font is available or the check fails', async () => {
        getMissingFonts.mockRejectedValue(new Error('no access'));
        const element = await openTemplate();
        await flush();
        expect(find(element, '.font-banner')).toBeNull();
    });
});

describe('admin settings and feature switches', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
        getFeatures.mockReset();
    });

    it('shows the admin button only to a DxTemplates administrator', async () => {
        getFeatures.mockResolvedValue({ isAdmin: false, translationsEnabled: true });
        let element = await openTemplate();
        expect(find(element, '.admin-settings')).toBeNull();
        expect(find(element, '.translations')).not.toBeNull();
        document.body.removeChild(element);

        getFeatures.mockResolvedValue({ isAdmin: true, translationsEnabled: true });
        element = await openTemplate();
        expect(find(element, '.admin-settings')).not.toBeNull();
    });

    it('hides the translation tools when they are switched off', async () => {
        getFeatures.mockResolvedValue({ isAdmin: false, translationsEnabled: false });
        const element = await openTemplate();
        expect(find(element, '.translations')).toBeNull();
        expect(find(element, '.preview-language')).toBeNull();
        expect(find(element, '.preview')).not.toBeNull();
    });

    it('keeps the translation tools and hides the admin button when the switches cannot be read', async () => {
        getFeatures.mockRejectedValue(new Error('no access'));
        const element = await openTemplate();
        expect(find(element, '.translations')).not.toBeNull();
        expect(find(element, '.admin-settings')).toBeNull();
    });

    it('refreshes the canvas font check after Admin settings closes', async () => {
        getFeatures.mockResolvedValue({ isAdmin: true, translationsEnabled: true });
        getMissingFonts.mockResolvedValueOnce(['Acme Serif']).mockResolvedValueOnce([]);
        DxcAdminSettings.open.mockResolvedValue({ fontsChanged: true });
        const element = await openTemplate();
        await flush();
        expect(find(element, '.font-banner').textContent).toContain('Acme Serif');

        clickIcon(element, '.admin-settings');
        await settle();
        expect(DxcAdminSettings.open).toHaveBeenCalledWith(expect.objectContaining({ size: 'large' }));
        expect(getMissingFonts).toHaveBeenCalledTimes(2);
        expect(find(element, '.font-banner')).toBeNull();
    });
});

describe('markTemplate on first save', () => {
    beforeEach(() => {
        markTemplate.mockResolvedValue();
        activateTemplate.mockResolvedValue();
        saveSequences.mockResolvedValue();
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('does not mark on open, preview, activate, or clone alone', async () => {
        const element = await openTemplate();
        expect(markTemplate).not.toHaveBeenCalled();

        clickIcon(element, '.preview');
        await flush();
        expect(markTemplate).not.toHaveBeenCalled();

        clickIcon(element, '.activate');
        await flush();
        expect(markTemplate).not.toHaveBeenCalled();

        clickIcon(element, '.save-as');
        await flush();
        expect(markTemplate).not.toHaveBeenCalled();
    });

    it('marks once after the first successful save and retries if marking fails', async () => {
        const element = await openTemplate();

        markTemplate.mockRejectedValueOnce(new Error('transient'));
        find(element, '.page-setup-label').click();
        const pageCall = DxcPageSettings.open.mock.calls[0][0];
        await pageCall.whenSaved();
        await flush();
        expect(markTemplate).toHaveBeenCalledTimes(1);
        expect(markTemplate).toHaveBeenCalledWith({ templateId: 'T1' });

        markTemplate.mockResolvedValueOnce();
        clickIcon(element, 'c-dxc-icon-button.watermark');
        const wmCall = DxcWatermark.open.mock.calls[0][0];
        await wmCall.whenSaved();
        await flush();
        expect(markTemplate).toHaveBeenCalledTimes(2);

        clickIcon(element, 'c-dxc-icon-button.template-details');
        const detailsCall = DxcTemplateDetails.open.mock.calls[0][0];
        await detailsCall.whenChanged();
        await flush();
        expect(markTemplate).toHaveBeenCalledTimes(2);
    });
});

describe("help icon", () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it("puts the Need Help? icon in the top bar, wired to the Canvas Builder guide", async () => {
        const element = await openTemplate();
        const help = find(element, "c-dxc-help-button");
        expect(help).not.toBeNull();
        expect(help.helpKey).toBe("Canvas Builder");
        expect(help.closest(".bar") || help.parentElement.closest(".bar")).not.toBeNull();
    });
});
