import LightningPrompt from 'lightning/prompt';
import { createElement } from 'lwc';
import TemplateContentDetails from 'c/templateContentDetails';
import { getDomainUrl } from 'c/dxApexCache';
import saveDocumentTemplateSectionDetails from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails';
import deletetemplate from '@salesforce/apex/SaveDocumentTemplatesection.deletetemplate';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import deleteContentVersions from '@salesforce/apex/ScreenshotController.deleteContentVersions';
import getOriginalImageIds from '@salesforce/apex/ScreenshotController.getOriginalImageIds';
import getImageBase64 from '@salesforce/apex/ScreenshotController.getImageBase64';
import getSObjectListFiltering from '@salesforce/apex/RelatedObjectsClass.getSObjectListFiltering';
import DxSectionCss from 'c/dxSectionCss';
import { loadCustomFamilies } from 'c/dxFontList';

jest.mock('c/dxFontList', () => ({ loadCustomFamilies: jest.fn(() => Promise.resolve([])) }));

jest.mock('c/dxSectionCss', () => ({ __esModule: true, default: { open: jest.fn() } }));
jest.mock('c/dxApexCache', () => ({ getDomainUrl: jest.fn() }));

// The runner's own ShowToastEvent stub drops the title and message; this one keeps them in `detail`.
jest.mock('lightning/platformShowToastEvent', () => ({
    ShowToastEvent: class extends CustomEvent {
        constructor(detail) {
            super('lightning__showtoast', { detail, bubbles: true, composed: true, cancelable: true });
        }
    }
}), { virtual: true });

// Every imperative Apex method the editor imports. getContentVersions is a wire in this component, so it is
// left to the runner's built-in wire stub.
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.ClauseBody', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.deletetemplate', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/LogHandler.createLog', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/RelatedObjectsClass.getSObjectListFiltering', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/RelatedObjectsClass.createRuleCondition', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/RelatedObjectsClass.getExistingConditions', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/RelatedObjectsClass.handleTemplateRuleResetCondition', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/ScreenshotController.deleteContentVersions', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/ScreenshotController.getOriginalImageIds', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/ScreenshotController.getImageBase64', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/ScreenshotController.saveImageBase64', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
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

const SECTION = {
    Name: 'Intro',
    DxCPQ__Document_Template__c: 'a00TEMPLATE',
    DxCPQ__Sequence__c: 3,
    DxCPQ__Type__c: 'Context',
    DxCPQ__New_Page__c: false,
    DxCPQ__DisplaySectionName__c: false,
    DxCPQ__Section_Content__c: '<p>Hello {!Account.Name}</p>',
    DxCPQ__Section_Visibility_Rule__c: null,
    DxCPQ__Resized_Images_Data__c: ''
};

function mount(props = {}) {
    const element = createElement('c-template-content-details', { is: TemplateContentDetails });
    // The designer always passes a string for sectionrecordid ('<Type>NotSaved' for a new section).
    Object.assign(element, { showdetails: true, sectiontype: 'Context', rowcount: 3, sectionrecordid: 'ContextNotSaved', documenttemplaterecord: { Id: 'a00TEMPLATE' }, ...props });
    document.body.appendChild(element);
    return element;
}

const button = (element, label) => [...element.shadowRoot.querySelectorAll('lightning-button')].find(b => b.label === label);
// The stub does not reflect `placeholder` as an attribute, so match on the property.
const nameInput = element => [...element.shadowRoot.querySelectorAll('lightning-input')].find(i => i.placeholder === 'Type Section Name Here...');

function listen(element, names) {
    const seen = [];
    names.forEach(name => element.addEventListener(name, e => seen.push({ name, detail: e.detail })));
    return seen;
}

describe('c-template-content-details', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
        getDomainUrl.mockResolvedValue('https://example.my.salesforce.com');
        gettemplatesectiondata.mockResolvedValue({ ...SECTION });
        saveDocumentTemplateSectionDetails.mockResolvedValue({ Id: 'a02SECTION', Name: 'Intro' });
        deletetemplate.mockResolvedValue('Success');
        deleteContentVersions.mockResolvedValue(undefined);
        getSObjectListFiltering.mockResolvedValue([]);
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

    // Load smoke test. B4 removed duplicate declarations of showimages, imagesfound and ruleCondition, but the LWC
    // engine does not report plain-versus-plain duplicates, so this passes before and after; the proof for B4 is
    // ESLint's no-dupe-class-members rule.
    it('registers its decorators without engine errors', () => {
        jest.isolateModules(() => {
            require('c/templateContentDetails');
        });

        expect(console.error).not.toHaveBeenCalled();
    });

    it('shows the name field and the Save and Delete buttons when details are shown', async () => {
        const element = mount();
        await flush();

        expect(nameInput(element)).not.toBeNull();
        expect(button(element, 'Save')).toBeDefined();
        expect(button(element, 'Delete')).toBeDefined();
    });

    it('renders nothing while details are hidden', async () => {
        const element = mount({ showdetails: false });
        await flush();

        expect(element.shadowRoot.querySelector('lightning-button')).toBeNull();
    });

    it('asks Apex for the visibility-rule fields only when an object is already selected', async () => {
        mount();
        await flush();
        expect(getSObjectListFiltering).not.toHaveBeenCalled();

        mount({ selectedObjectName: 'Account' });
        await flush();
        expect(getSObjectListFiltering).toHaveBeenCalledWith({ selectedChildObjectLabel: 'Account' });
    });

    it('loads a saved section into the editor', async () => {
        const element = mount();
        element.loadsectionsectionvaluesforedit('a02SECTION');
        await flush();
        jest.runAllTimers();
        await flush();

        expect(gettemplatesectiondata).toHaveBeenCalledWith({ editrecordid: 'a02SECTION' });
        expect(nameInput(element).value).toBe('Intro');
        expect(element.shadowRoot.querySelector('lightning-input-rich-text').value).toBe('<p>Hello {!Account.Name}</p>');
    });

    it('saves the section, then reports success with a toast and the saved record', async () => {
        const element = mount();
        const seen = listen(element, ['savesectiondata', 'datasaved', 'lightning__showtoast']);
        element.loadsectionsectionvaluesforedit('a02SECTION');
        await flush();
        jest.runAllTimers();
        await flush();

        button(element, 'Save').click();
        await flush();

        expect(saveDocumentTemplateSectionDetails).toHaveBeenCalledTimes(1);
        expect(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails).toMatchObject({
            Id: 'a02SECTION',
            Name: 'Intro',
            DxCPQ__Type__c: 'Context',
            DxCPQ__Sequence__c: 3,
            DxCPQ__Document_Template__c: 'a00TEMPLATE',
            DxCPQ__Section_Content__c: '<p>Hello {!Account.Name}</p>'
        });
        expect(seen.find(e => e.name === 'savesectiondata').detail).toEqual({ Id: 'a02SECTION', Name: 'Intro' });
        expect(seen.some(e => e.name === 'datasaved' && e.detail === true)).toBe(true);
        const toast = seen.find(e => e.name === 'lightning__showtoast').detail;
        expect(toast).toMatchObject({ title: 'Success', variant: 'success', message: 'Section "Intro" was Saved' });
    });

    async function openSavedSection(content, extra = {}) {
        gettemplatesectiondata.mockResolvedValue({ ...SECTION, DxCPQ__Section_Content__c: content, ...extra });
        const element = mount();
        element.loadsectionsectionvaluesforedit('a02SECTION');
        await flush();
        jest.runAllTimers();
        await flush();
        return element;
    }

    const savedContent = () => saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Content__c;

    // C-D1 (same defect as Table D11): the PDF engine prints `courier` (lowercase) in Times; only a generic name
    // such as monospace gives Courier. The editor itself only accepts its own font names and silently ignores
    // "courier, monospace" (measured in the browser, Header cycle), so the dropdown must give it `courier` and the
    // stack is written when the section is saved (see the next test).
    it('gives the editor the font name it accepts for Courier', async () => {
        const element = await openSavedSection('<p>Hi</p>');

        const courier = [...element.shadowRoot.querySelectorAll('select[name="font"] option')].find(o => o.textContent === 'Courier');
        expect(courier.value).toBe('courier');
    });

    it('upgrades the old lowercase courier font to a stack the PDF can render when the section is saved', async () => {
        const element = await openSavedSection('<p><span style="font-family: courier;">Hi</span></p>');

        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe('<p><span style="font-family: courier, monospace;">Hi</span></p>');
    });

    // C-D3: a section with New Page ticked is stored wrapped in a page-break div and reopens with that div in the
    // editor, so every Update wrapped it once more (seen as three nested divs after three saves).
    it('keeps a single page-break wrapper however many times a New Page section is saved', async () => {
        const wrapped = '<div style="page-break-before : always;"><div style="page-break-before : always;"><p>Hi</p></div></div>';
        const element = await openSavedSection(wrapped, { DxCPQ__New_Page__c: true });

        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe('<div style="page-break-before : always;"><p>Hi</p></div>');
    });

    // C-D4: one click on Insert in the merge field dialog added the field to the text twice.
    it('inserts a chosen merge field once', async () => {
        const element = await openSavedSection('<p>Hello </p>');
        const toolbarButton = [...element.shadowRoot.querySelectorAll('lightning-rich-text-toolbar-button')]
            .find(b => b.iconAlternativeText === 'Add Merge Field');
        toolbarButton.click();
        await flush();
        element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp').getMergeField = () => 'Name';
        button(element, 'Insert').click();
        await flush();

        button(element, 'Save').click();
        await flush();

        expect(savedContent().match(/\.Name\}/g)).toHaveLength(1);
    });

    // answers the CSS window: a text is saved with that CSS, undefined is Cancel
    async function chooseCss(element, css) {
        DxSectionCss.open.mockResolvedValueOnce(css === undefined ? undefined : { css });
        element.shadowRoot.querySelector('lightning-button-icon[title="Custom Section CSS"]').click();
        await flush();
    }

    // an emptied CSS came back from the wrapper still in the editor when the window was opened again
    it('does not bring cleared custom CSS back when the window is opened again', async () => {
        const element = await openSavedSection('<div style="color: red;"><p>Hi</p></div>');
        await chooseCss(element, '');
        await chooseCss(element, undefined);

        button(element, 'Save').click();
        await flush();

        expect(DxSectionCss.open.mock.calls[1][0].css).toBe('');
        expect(savedContent()).toBe('<p>Hi</p>');
    });

    // the editor closed without a warning and the CSS was lost
    it('reports unsaved changes when the custom CSS changes, not when the window is cancelled', async () => {
        const element = await openSavedSection('<p>Hi</p>');
        await chooseCss(element, undefined);
        expect(element.dirty).toBe(false);

        await chooseCss(element, 'color: red;');

        expect(element.dirty).toBe(true);
    });

    // C-D2: the custom CSS wrapper was written as <div style="...> without the closing quote.
    it('closes the style attribute of the custom section CSS wrapper', async () => {
        const element = await openSavedSection('<p>Hi</p>');
        await chooseCss(element, 'color: red;');

        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe('<div style="color: red;"><p>Hi</p></div>');
    });

    // C-D8: the CSS typed for one section stayed in the component when the designer cleared the editor for the
    // next section, so the next section was saved with the first section's wrapper.
    it('does not carry the custom CSS of one section into the next section that is saved', async () => {
        const element = await openSavedSection('<p>Hi</p>');
        await chooseCss(element, 'color: red;');

        element.resetvaluesonchildcmp();
        gettemplatesectiondata.mockResolvedValue({ ...SECTION, DxCPQ__Section_Content__c: '<p>Other</p>' });
        element.loadsectionsectionvaluesforedit('a02OTHER');
        await flush();
        jest.runAllTimers();
        await flush();
        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe('<p>Other</p>');
    });

    // C-D9: a section saved with custom CSS reopens with the wrapper div in the editor; typing CSS again wrapped
    // it once more, and the dialog started empty although the section had CSS.
    it('shows the saved custom CSS in the dialog and replaces the wrapper instead of nesting it', async () => {
        const element = await openSavedSection('<div style="color: red;"><p>Hi</p></div>');
        await chooseCss(element, 'color: blue;');
        expect(DxSectionCss.open.mock.calls[0][0].css).toBe('color: red;');

        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe('<div style="color: blue;"><p>Hi</p></div>');
    });

    // Cancel in the dialog emptied the CSS, so the next save of the section lost it.
    it('keeps the saved custom CSS when the dialog is cancelled', async () => {
        const element = await openSavedSection('<div style="color: red;"><p>Hi</p></div>');
        await chooseCss(element, undefined);

        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe('<div style="color: red;"><p>Hi</p></div>');
    });

    it('takes the wrapper off when the custom CSS is cleared in the dialog', async () => {
        const element = await openSavedSection('<div style="color: red;"><p>Hi</p></div>');
        await chooseCss(element, '');

        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe('<p>Hi</p>');
    });

    // C-D12 (browser): the real editor removes the outer div from the text it reports, so editing a section with
    // custom CSS (without opening the CSS dialog) saved it without the CSS.
    it('keeps the custom CSS when the editor reports its text without the wrapper div', async () => {
        const element = await openSavedSection('<div style="color: red;"><p>Hi</p></div>');
        const editor = element.shadowRoot.querySelector('lightning-input-rich-text');
        editor.dispatchEvent(new CustomEvent('change', { detail: { value: '<p>Hi there</p>' } }));
        await flush();

        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe('<div style="color: red;"><p>Hi there</p></div>');
    });

    // Before, New Page won and the custom CSS was dropped silently.
    it('keeps both the custom CSS and the page break when New Page is ticked, and reopens without nesting', async () => {
        const stored = '<div style="page-break-before : always;"><div style="color: red;"><p>Hi</p></div></div>';
        const element = await openSavedSection(stored, { DxCPQ__New_Page__c: true });
        await chooseCss(element, undefined);
        expect(DxSectionCss.open.mock.calls[0][0].css).toBe('color: red;');

        button(element, 'Save').click();
        await flush();

        expect(savedContent()).toBe(stored);
    });

    describe('Resize Image', () => {
        const url = id => '/sfc/servlet.shepherd/version/download/' + id;
        const TWO_IMAGES = `<p><img src="${url('068AAA')}" style="width:50px;height:20px;"></p><p><img src="${url('068BBB')}"></p>`;
        // natural sizes by file: AAA is not measured (its size comes from the style), the original is big, the copy small
        const NATURAL = { '068ORIG': [800, 400], '068BBB': [100, 50] };

        beforeEach(() => {
            getImageBase64.mockResolvedValue('AAAA');
            HTMLCanvasElement.prototype.getContext = () => ({ clearRect() {}, drawImage() {} });
            HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA';
            getOriginalImageIds.mockImplementation(({ cvIds }) => Promise.resolve(Object.fromEntries(cvIds.map(id => [id, id === '068BBB' ? '068ORIG' : id]))));
            global.Image = class {
                set src(value) {
                    this.currentSrc = value;
                    const size = NATURAL[value.split('/').pop()] || [10, 10];
                    [this.naturalWidth, this.naturalHeight] = size;
                    Promise.resolve().then(() => this.onload && this.onload());
                }
            };
        });

        const resizeButton = element => [...element.shadowRoot.querySelectorAll('lightning-rich-text-toolbar-button')]
            .find(b => b.iconAlternativeText === 'Resize Image');
        const childImages = element => element.shadowRoot.querySelector('c-image-resize-c-m-p').images;
        // The dialog is taken out of the page once it closes, so keep hold of the element for a later event.
        const closeDialog = (child, detail) => child.dispatchEvent(new CustomEvent('closemodal', { detail }));

        async function openResize(element) {
            resizeButton(element).click();
            await flush();
            jest.runAllTimers();
            await flush();
        }

        it('offers a Resize Image button in the editor toolbar', async () => {
            const element = await openSavedSection(TWO_IMAGES);
            expect(resizeButton(element)).toBeTruthy();
        });

        it('lists the images in the order they appear and goes back to the full-size original of a resized copy', async () => {
            const element = await openSavedSection(TWO_IMAGES);
            await openResize(element);

            const images = childImages(element);
            expect(images).toHaveLength(2);
            expect(images[0]).toMatchObject({ id: 0, cvId: '068AAA', width: 50, height: 20 });
            expect(images[0].rcvid).toBeUndefined();
            expect(images[1]).toMatchObject({ id: 1, cvId: '068ORIG', rcvid: '068BBB', width: 800, height: 400, rwidth: 100, rheight: 50 });
            expect(images[1].URL).toBe(url('068ORIG'));
        });

        it('puts the new copy into the text and cleans up the copy it replaced', async () => {
            const element = await openSavedSection(TWO_IMAGES);
            await openResize(element);
            const child = element.shadowRoot.querySelector('c-image-resize-c-m-p');
            closeDialog(child, {
                process: 'Save',
                cvLst: ['068NEW'],
                imagesJSON: [
                    { oCVID: '068AAA', rCVID: undefined },
                    { oCVID: '068ORIG', rCVID: '068NEW' }
                ]
            });
            await flush();

            button(element, 'Save').click();
            await flush();

            expect(savedContent()).toContain(url('068NEW'));
            expect(savedContent()).not.toContain('068BBB');
            const [args] = deleteContentVersions.mock.calls[0];
            expect(args.rCVIDs).toContain('068NEW');
            expect(args.allCVs).toEqual(expect.arrayContaining(['068NEW', '068BBB']));
        });

        it('ignores what a cancelled dialog reports when the section is saved', async () => {
            const element = await openSavedSection(TWO_IMAGES);
            await openResize(element);
            const child = element.shadowRoot.querySelector('c-image-resize-c-m-p');
            closeDialog(child, { process: 'Save', cvLst: ['068NEW'], imagesJSON: [{ oCVID: '068AAA' }, { oCVID: '068ORIG', rCVID: '068NEW' }] });
            await flush();
            closeDialog(child, { process: 'Cancel', cvLst: ['068NEW', '068DROP'], imagesJSON: [{ oCVID: '068AAA' }, { oCVID: '068ORIG', rCVID: '068DROP' }] });
            await flush();

            button(element, 'Save').click();
            await flush();

            expect(savedContent()).toContain(url('068NEW'));
            const [args] = deleteContentVersions.mock.calls[0];
            expect(args.rCVIDs).toContain('068NEW');
            expect(args.rCVIDs).not.toContain('068DROP');
            expect(args.allCVs).toContain('068DROP');
        });

        it('tells the user when the section has no image', async () => {
            const element = await openSavedSection('<p>No pictures</p>');
            await openResize(element);
            expect(element.shadowRoot.querySelector('c-image-resize-c-m-p')).toBeNull();
            expect(element.shadowRoot.textContent).toContain('There are no Images');
        });
    });

    describe('Clause section', () => {
        const PAYMENT = { recordId: 'a00CLAUSE1', recordName: 'ZZ Payment Terms', recordObject: { DxCPQ__Body__c: '<p><b>Payment Terms</b></p>' } };
        const lookup = element => element.shadowRoot.querySelector('c-multi-lookup-component');
        const richText = element => element.shadowRoot.querySelector('lightning-input-rich-text');
        const pick = async (element, clause) => {
            lookup(element).dispatchEvent(new CustomEvent('singlepill', { detail: { selectedRecord: clause } }));
            await flush();
        };
        const mountClause = (props = {}) => mount({ showclausescreen: true, sectiontype: 'Clause', sectionrecordid: 'ClauseNotSaved', ...props });
        const saved = () => saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails;

        // The component starts with the filter " IsActive__c = true" for the lookup, and connectedCallback replaced it
        // with an undefined value, so the lookup offered inactive clauses too.
        it('offers only active clauses in the lookup', async () => {
            const element = mountClause();
            await flush();

            expect(lookup(element).whereClause).toBe(' IsActive__c = true');
        });

        it('fills the name and the text from the chosen clause', async () => {
            const element = mountClause();
            await flush();

            await pick(element, PAYMENT);

            expect(nameInput(element).value).toBe('ZZ Payment Terms');
            expect(richText(element).value).toBe('<p><b>Payment Terms</b></p>');
        });

        it('saves the chosen clause with the section, keeping the clause id as the text the server expects', async () => {
            const element = mountClause();
            await flush();
            await pick(element, PAYMENT);

            button(element, 'Save').click();
            await flush();

            expect(saved()).toMatchObject({
                Name: 'ZZ Payment Terms',
                DxCPQ__Type__c: 'Clause',
                DxCPQ__Document_Clause__c: '"a00CLAUSE1"',
                DxCPQ__Section_Content__c: '<p><b>Payment Terms</b></p>'
            });
        });

        it('refuses to save a Clause section without a clause, and says so', async () => {
            const element = mountClause();
            const seen = listen(element, ['lightning__showtoast']);
            await flush();
            nameInput(element).dispatchEvent(new CustomEvent('change', { detail: { value: 'My clause' } }));

            button(element, 'Save').click();
            await flush();

            expect(saveDocumentTemplateSectionDetails).not.toHaveBeenCalled();
            expect(seen[0].detail).toMatchObject({ title: 'Error', message: 'Please select a pre-defined Clause to save this section.' });
        });

        it('clears the name and the text when the clause is removed from the lookup', async () => {
            const element = mountClause();
            await flush();
            await pick(element, PAYMENT);

            lookup(element).dispatchEvent(new CustomEvent('removepill'));
            await flush();

            expect(nameInput(element).value).toBe('');
            expect(richText(element).value).toBe('');
        });

        // Removing the pill cleared the name and the text but not the clause id that Save checks, so a section with a
        // typed name and no text was saved against the clause that had just been removed.
        it('does not save against a clause that was removed from the lookup', async () => {
            const element = mountClause();
            const seen = listen(element, ['lightning__showtoast']);
            await flush();
            await pick(element, PAYMENT);
            lookup(element).dispatchEvent(new CustomEvent('removepill'));
            await flush();
            nameInput(element).dispatchEvent(new CustomEvent('change', { detail: { value: 'Typed after removal' } }));

            button(element, 'Save').click();
            await flush();

            expect(saveDocumentTemplateSectionDetails).not.toHaveBeenCalled();
            expect(seen[0].detail).toMatchObject({ title: 'Error', message: 'Please select a pre-defined Clause to save this section.' });
        });

        // C-D13: deleting a clause sets the section's clause to empty (SetNull), and from then on the section could not
        // be saved at all ("Please select a pre-defined Clause") although it still has its own copy of the text.
        it('still saves a Clause section whose clause was deleted, keeping its text', async () => {
            gettemplatesectiondata.mockResolvedValue({
                ...SECTION, Name: 'ZZ Temp Clause', DxCPQ__Type__c: 'Clause',
                DxCPQ__Section_Content__c: '<p>Dear {!Account.Name}</p>',
                DxCPQ__Document_Clause__c: null, DxCPQ__Document_Clause__r: null
            });
            const element = mountClause();
            await flush();
            element.loadsectionsectionvaluesforedit('a02SECTION');
            await flush();
            jest.runAllTimers();
            await flush();

            button(element, 'Save').click();
            await flush();

            expect(saveDocumentTemplateSectionDetails).toHaveBeenCalledTimes(1);
            expect(saved()).toMatchObject({ Id: 'a02SECTION', DxCPQ__Section_Content__c: '<p>Dear {!Account.Name}</p>' });
        });

        it('still refuses to save once the user removes the clause pill, even on a section whose clause is gone', async () => {
            gettemplatesectiondata.mockResolvedValue({
                ...SECTION, Name: 'ZZ Temp Clause', DxCPQ__Type__c: 'Clause',
                DxCPQ__Section_Content__c: '<p>Dear</p>', DxCPQ__Document_Clause__c: null, DxCPQ__Document_Clause__r: null
            });
            const element = mountClause();
            await flush();
            element.loadsectionsectionvaluesforedit('a02SECTION');
            await flush();
            jest.runAllTimers();
            await flush();
            lookup(element).dispatchEvent(new CustomEvent('removepill'));
            await flush();

            button(element, 'Save').click();
            await flush();

            expect(saveDocumentTemplateSectionDetails).not.toHaveBeenCalled();
        });

        it('keeps the clause and the edited text when a saved Clause section is opened and saved again', async () => {
            gettemplatesectiondata.mockResolvedValue({
                ...SECTION, Name: 'ZZ Payment Terms', DxCPQ__Type__c: 'Clause',
                DxCPQ__Section_Content__c: '<p>Edited by hand</p>',
                DxCPQ__Document_Clause__c: 'a00CLAUSE1', DxCPQ__Document_Clause__r: { Name: 'ZZ Payment Terms' }
            });
            const element = mountClause();
            await flush();
            element.loadsectionsectionvaluesforedit('a02SECTION');
            await flush();
            jest.runAllTimers();
            await flush();

            button(element, 'Save').click();
            await flush();

            expect(saved()).toMatchObject({
                Id: 'a02SECTION',
                DxCPQ__Document_Clause__c: '"a00CLAUSE1"',
                DxCPQ__Section_Content__c: '<p>Edited by hand</p>'
            });
        });

        // Update was pressed after the first save, `newpage` had been reset to false, and the second save removed the
        // page break from a section that had New Page ticked.
        it('keeps New Page when a section is saved twice without being reopened', async () => {
            const element = mountClause();
            await flush();
            await pick(element, PAYMENT);
            const checkbox = element.shadowRoot.querySelector('lightning-input[data-id="newpage"]');
            checkbox.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));

            button(element, 'Save').click();
            await flush();
            button(element, 'Save').click();
            await flush();

            expect(saveDocumentTemplateSectionDetails).toHaveBeenCalledTimes(2);
            const second = saveDocumentTemplateSectionDetails.mock.calls[1][0].Recorddetails;
            expect(second.DxCPQ__New_Page__c).toBe(true);
            expect(second.DxCPQ__Section_Content__c).toBe('<div style="page-break-before : always;"><p><b>Payment Terms</b></p></div>');
        });
    });

    it('does not call Apex when the section has no name, and shows an error toast', async () => {
        const element = mount();
        const seen = listen(element, ['savesectiondata', 'lightning__showtoast']);
        await flush();

        button(element, 'Save').click();
        await flush();

        expect(saveDocumentTemplateSectionDetails).not.toHaveBeenCalled();
        expect(seen.some(e => e.name === 'savesectiondata')).toBe(false);
        expect(seen.find(e => e.name === 'lightning__showtoast').detail).toMatchObject({
            title: 'Error',
            message: 'Please enter the required details to save this section.'
        });
    });

    it('deletes a saved section through Apex and then tells the parent', async () => {
        const element = mount({ sectionrecordid: 'a02SECTION' });
        const seen = listen(element, ['deletesectiondata']);
        await flush();

        button(element, 'Delete').click();
        await flush();

        expect(deletetemplate).toHaveBeenCalledWith({ secidtobedeleted: 'a02SECTION', doctemplateid: 'a00TEMPLATE' });
        expect(seen).toEqual([{ name: 'deletesectiondata', detail: 'a02SECTION' }]);
    });

    it('removes an unsaved section without calling Apex', async () => {
        const element = mount({ sectionrecordid: 'ContextNotSaved' });
        const seen = listen(element, ['deletesectiondata']);
        await flush();

        button(element, 'Delete').click();
        await flush();

        expect(deletetemplate).not.toHaveBeenCalled();
        expect(seen).toEqual([{ name: 'deletesectiondata', detail: 'ContextNotSaved' }]);
    });

    it('does not tell the parent about a delete that Apex did not confirm', async () => {
        deletetemplate.mockResolvedValue(null);
        const element = mount({ sectionrecordid: 'a02SECTION' });
        const seen = listen(element, ['deletesectiondata']);
        await flush();

        button(element, 'Delete').click();
        await flush();

        expect(seen).toEqual([]);
    });

    it('disables Save and Delete when the template is activated, and records the object', async () => {
        const element = mount();
        await flush();

        element.handleActivateTemplate(true, 'Account');
        await flush();

        expect(button(element, 'Save').disabled).toBe(true);
        expect(button(element, 'Delete').disabled).toBe(true);
        expect(getSObjectListFiltering).toHaveBeenCalledWith({ selectedChildObjectLabel: 'Account' });
    });

    it('re-enables the buttons when the template is deactivated', async () => {
        const element = mount();
        await flush();
        element.handleActivateTemplate(true, 'Account');
        await flush();

        element.handleActivateTemplate(false, 'Account');
        await flush();

        expect(button(element, 'Save').disabled).toBe(false);
        expect(button(element, 'Delete').disabled).toBe(false);
    });

    it('clears the editor and reports "saved" when the designer resets it', async () => {
        const element = mount();
        const seen = listen(element, ['datasaved']);
        element.loadsectionsectionvaluesforedit('a02SECTION');
        await flush();
        jest.runAllTimers();
        await flush();
        expect(nameInput(element).value).toBe('Intro');

        element.resetvaluesonchildcmp();
        await flush();
        jest.runAllTimers();

        expect(nameInput(element).value).toBe('');
        expect(seen.some(e => e.detail === true)).toBe(true);
    });

    // G7: renderedCallback used to call handleActivateTemplate on every render while Previously_Active__c was true.
    it('locks a previously active template once per section even across multiple re-renders', async () => {
        const element = mount({
            selectedObjectName: 'Account',
            sectionrecordid: 'a02SECTION1',
            documenttemplaterecord: { Id: 'a00TEMPLATE', DxCPQ__Previously_Active__c: true }
        });
        await flush();

        expect(nameInput(element).disabled).toBe(true);
        expect(button(element, 'Save').disabled).toBe(true);
        expect(button(element, 'Delete').disabled).toBe(true);
        getSObjectListFiltering.mockClear();

        for (let i = 0; i < 5; i++) {
            nameInput(element).dispatchEvent(new CustomEvent('change', { detail: { value: `Section ${i}` } }));
            // eslint-disable-next-line no-await-in-loop
            await flush();
        }

        expect(getSObjectListFiltering).not.toHaveBeenCalled();
    });

    it('locks again once when sectionrecordid changes on the same editor instance', async () => {
        const element = mount({
            selectedObjectName: 'Account',
            sectionrecordid: 'a02SECTION1',
            documenttemplaterecord: { Id: 'a00TEMPLATE', DxCPQ__Previously_Active__c: true }
        });
        await flush();
        getSObjectListFiltering.mockClear();

        element.sectionrecordid = 'a02SECTION2';
        nameInput(element).dispatchEvent(new CustomEvent('change', { detail: { value: 'Section 2' } }));
        await flush();

        expect(getSObjectListFiltering).toHaveBeenCalledTimes(1);

        nameInput(element).dispatchEvent(new CustomEvent('change', { detail: { value: 'Section 2 updated' } }));
        await flush();

        expect(getSObjectListFiltering).toHaveBeenCalledTimes(1);
    });

    it('does not lock when Previously_Active__c is false, and locks once if it becomes true later', async () => {
        const element = mount({
            selectedObjectName: 'Account',
            sectionrecordid: 'a02SECTION1',
            documenttemplaterecord: { Id: 'a00TEMPLATE', DxCPQ__Previously_Active__c: false }
        });
        await flush();

        expect(nameInput(element).disabled).toBe(false);
        expect(button(element, 'Save').disabled).toBe(false);
        expect(getSObjectListFiltering).toHaveBeenCalledTimes(1);
        getSObjectListFiltering.mockClear();

        element.documenttemplaterecord = { Id: 'a00TEMPLATE', DxCPQ__Previously_Active__c: true };
        nameInput(element).dispatchEvent(new CustomEvent('change', { detail: { value: 'Now Active' } }));
        await flush();

        expect(nameInput(element).disabled).toBe(true);
        expect(button(element, 'Save').disabled).toBe(true);
        expect(getSObjectListFiltering).toHaveBeenCalledTimes(1);

        nameInput(element).dispatchEvent(new CustomEvent('change', { detail: { value: 'Still Active' } }));
        await flush();

        expect(getSObjectListFiltering).toHaveBeenCalledTimes(1);
    });

    it('shows filter icon, Update, Save and Delete by default, and hides them when flags are set', async () => {
        const element = mount();
        await flush();

        const filterIcon = () => [...element.shadowRoot.querySelectorAll('lightning-button-icon')]
            .find(b => b.iconName === 'utility:filter_criteria_rule');
        expect(filterIcon()).toBeDefined();
        expect(button(element, 'Update')).toBeDefined();
        expect(button(element, 'Save')).toBeDefined();
        expect(button(element, 'Delete')).toBeDefined();

        element.hideVisibilityFilter = true;
        element.hideActionButtons = true;
        await flush();

        expect(filterIcon()).toBeUndefined();
        expect(button(element, 'Update')).toBeUndefined();
        expect(button(element, 'Save')).toBeUndefined();
        expect(button(element, 'Delete')).toBeUndefined();
    });

    it('exposes save() and dirty so an outside host can track edits and save once', async () => {
        const element = mount({ hideActionButtons: true });
        await flush();

        expect(element.dirty).toBe(false);
        nameInput(element).dispatchEvent(new CustomEvent('change', { detail: { value: 'Updated Intro' } }));
        await flush();
        expect(element.dirty).toBe(true);

        await element.save();
        await flush();

        expect(saveDocumentTemplateSectionDetails).toHaveBeenCalledTimes(1);
        expect(element.dirty).toBe(false);
    });

    it('dirty is false after loading a saved section', async () => {
        const element = await openSavedSection('<p>Saved</p>');

        expect(element.dirty).toBe(false);
    });

    it('warns instead of opening the link prompt when nothing is selected', async () => {
        const element = await openSavedSection('<p>Saved</p>');
        const seen = listen(element, ['lightning__showtoast']);
        LightningPrompt.open = jest.fn();
        window.getSelection = jest.fn(() => ({ rangeCount: 1, getRangeAt: () => ({ cloneRange: () => ({ collapsed: true, toString: () => '' }) }) }));

        const linkBtn = [...element.shadowRoot.querySelectorAll('lightning-rich-text-toolbar-button')]
            .find(b => b.iconAlternativeText === 'Add Link');
        linkBtn.click();
        await flush();

        expect(LightningPrompt.open).not.toHaveBeenCalled();
        expect(seen.find(e => e.name === 'lightning__showtoast').detail).toMatchObject({
            title: 'Select text first',
            variant: 'warning'
        });
    });

    it('opens the link prompt and links the whole selection when it includes a merge token (NB-CTD-013)', async () => {
        const element = await openSavedSection('<p>Hello world {!Account.Name}</p>');
        const editor = element.shadowRoot.querySelector('lightning-input-rich-text');
        editor.focus = jest.fn();
        editor.setFormat = jest.fn();
        LightningPrompt.open = jest.fn().mockResolvedValue('example.com');
        const range = { collapsed: false, startContainer: { isConnected: true }, toString: () => '' };
        window.getSelection = jest.fn(() => ({
            rangeCount: 1,
            isCollapsed: false,
            toString: () => 'Hello world {!Account.Name}',
            getRangeAt: () => ({ cloneRange: () => range }),
            removeAllRanges: jest.fn(),
            addRange: jest.fn()
        }));

        const linkBtn = [...element.shadowRoot.querySelectorAll('lightning-rich-text-toolbar-button')]
            .find(b => b.iconAlternativeText === 'Add Link');
        linkBtn.click();
        await flush();
        for (let i = 0; i < 12; i++) {
            jest.advanceTimersByTime(100);
            // eslint-disable-next-line no-await-in-loop
            await flush();
        }

        expect(LightningPrompt.open).toHaveBeenCalledTimes(1);
        expect(editor.setFormat).toHaveBeenCalledWith({ link: 'https://example.com' });
    });

    it('keeps the merge field dialog open with a message when Insert is clicked without picking a field', async () => {
        const element = await openSavedSection('<p>Saved</p>');
        const mergeBtn = [...element.shadowRoot.querySelectorAll('lightning-rich-text-toolbar-button')]
            .find(b => b.iconAlternativeText === 'Add Merge Field');
        mergeBtn.click();
        await flush();
        element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp').getMergeField = () => undefined;

        button(element, 'Insert').click();
        await flush();

        expect(element.shadowRoot.querySelector('c-dx-lookup-fields-displaycmp')).toBeTruthy();
        expect(element.shadowRoot.textContent).toContain('Choose a field first.');
    });

    it('remembers a collapsed cursor inside the editor and restores it when choosing a font', async () => {
        const element = await openSavedSection('<p>Line 1</p><p>Line 2</p>');
        const editor = element.shadowRoot.querySelector('lightning-input-rich-text');
        editor.focus = jest.fn();
        editor.setFormat = jest.fn();
        const cursorRange = { collapsed: true, startContainer: { isConnected: true }, toString: () => '' };
        const removeAllRanges = jest.fn();
        const addRange = jest.fn();
        window.getSelection = jest.fn(() => ({
            rangeCount: 1,
            getRangeAt: () => ({ cloneRange: () => cursorRange }),
            removeAllRanges,
            addRange
        }));

        editor.dispatchEvent(new CustomEvent('mouseup'));
        const fontSelect = element.shadowRoot.querySelector('select[name="font"]');
        fontSelect.value = 'courier';
        fontSelect.dispatchEvent(new CustomEvent('change'));

        for (let i = 0; i < 3; i++) {
            jest.advanceTimersByTime(50);
            // eslint-disable-next-line no-await-in-loop
            await flush();
        }

        expect(addRange).toHaveBeenCalledWith(cursorRange);
        expect(editor.setFormat).toHaveBeenCalledWith({ font: 'courier' });
        expect(fontSelect.value).toBe('');
    });

    it('keeps multicurrency symbols unchanged when saving section text', async () => {
        const element = await openSavedSection('<p>Initial</p>');
        const symbols = '<p>Currencies: ₹500 €100 £50 $25 ¢9 ¥1000 ₺8 ₽7 ₿1 ⃀2 ฿3 ៛4 ؋5 ﷼6 ৲7 ৳8 ֏9</p>';
        const editor = element.shadowRoot.querySelector('lightning-input-rich-text');
        editor.value = symbols;
        editor.dispatchEvent(new CustomEvent('change', { detail: { value: symbols } }));

        button(element, 'Save').click();
        await flush();

        expect(saveDocumentTemplateSectionDetails).toHaveBeenCalledTimes(1);
        expect(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Content__c).toBe(symbols);
    });

    it('inserts a currency symbol at the saved caret keeping formatting, appends when no caret exists, and ignores clicks when disabled', async () => {
        const element = await openSavedSection('<p><b>Total 100</b></p>');
        const currencyBtn = [...element.shadowRoot.querySelectorAll('lightning-rich-text-toolbar-button')]
            .find(b => b.iconAlternativeText === 'Insert currency symbol');
        expect(currencyBtn).toBeDefined();
        expect(currencyBtn.title).toBe('Insert currency symbol');

        const editor = element.shadowRoot.querySelector('lightning-input-rich-text');
        editor.focus = jest.fn();
        editor.insertTextAtCursor = jest.fn(mark => {
            editor.value = `<p><b>Total ${mark}100</b></p>`;
        });
        const savedRange = { collapsed: true, startContainer: { isConnected: true }, toString: () => '' };
        const removeAllRanges = jest.fn();
        const addRange = jest.fn();
        window.getSelection = jest.fn(() => ({
            rangeCount: 1,
            getRangeAt: () => ({ cloneRange: () => savedRange }),
            removeAllRanges,
            addRange
        }));

        // Place caret and open picker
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

        expect(addRange).toHaveBeenCalledWith(savedRange);
        expect(editor.value).toBe('<p><b>Total ₹100</b></p>');

        // Without caret placed, appends at end
        currencyBtn.click();
        await flush();
        picker.shadowRoot.querySelector('.symbol-tile[data-symbol="€"]').click();
        await flush();
        expect(editor.value).toBe('<p><b>Total ₹100</b></p>€');

        button(element, 'Save').click();
        await flush();
        expect(savedContent()).toBe('<p><b>Total ₹100</b></p>€');

        // Disabled editor ignores currency insertion
        element.handleActivateTemplate(true, 'Account');
        await flush();
        expect(currencyBtn.disabled).toBe(true);
        currencyBtn.click();
        await flush();
        expect(picker.isOpen).toBe(false);
        picker.dispatchEvent(new CustomEvent('select', { detail: { symbol: '$' } }));
        await flush();
        expect(editor.value).toBe('<p><b>Total ₹100</b></p>€');
    });

    it('includes custom font families from dxFontList in the font dropdown', async () => {
        loadCustomFamilies.mockResolvedValueOnce(['Roboto']);
        const element = mount();
        await flush();

        const options = [...element.shadowRoot.querySelectorAll('select[name="font"] option')]
            .map(o => ({ label: o.textContent.trim(), value: o.value }));
        expect(options).toContainEqual({ label: 'Roboto', value: 'custom:Roboto' });
    });
});
