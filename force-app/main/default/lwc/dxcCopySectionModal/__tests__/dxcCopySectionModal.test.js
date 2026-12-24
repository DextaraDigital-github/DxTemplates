import { createElement } from 'lwc';
import DxcCopySectionModal from 'c/dxcCopySectionModal';
import listTemplates from '@salesforce/apex/DxcCopySectionController.listTemplates';
import listSections from '@salesforce/apex/DxcCopySectionController.listSections';
import checkCopy from '@salesforce/apex/DxcCopySectionController.checkSections';
import copySections from '@salesforce/apex/DxcCopySectionController.copySections';

jest.mock('@salesforce/apex/DxcCopySectionController.listTemplates', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCopySectionController.listSections', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCopySectionController.checkSections', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/DxcCopySectionController.copySections', () => ({ __esModule: true, default: jest.fn() }), { virtual: true });

const flush = () => Promise.resolve().then(() => Promise.resolve()).then(() => Promise.resolve()).then(() => Promise.resolve());

const TEMPLATES = [
    { id: 'T1', name: 'Quote Draft', relatedTo: 'Quote', versionNumber: 1, active: false, previouslyActive: false, locked: false, canBeSource: true, canBeTarget: true, sectionCount: 3 },
    { id: 'T2', name: 'Opportunity Master', relatedTo: 'Opportunity', versionNumber: 2, active: true, previouslyActive: true, locked: true, canBeSource: true, canBeTarget: false, sectionCount: 4 },
    { id: 'T3', name: 'Account Brief', relatedTo: 'Account', versionNumber: 1, active: false, previouslyActive: false, locked: false, canBeSource: true, canBeTarget: true, sectionCount: 2 }
];

const SOURCE_SECTIONS = [
    { id: 'H_SRC', name: 'Header', type: 'Header', sectionGroup: 'header-footer', previewHtml: '<p>Header preview</p>', hasRule: false, attachedPinCount: 0 },
    { id: 'S1', name: 'Standard Terms', type: 'Context', sectionGroup: 'body', previewHtml: '<p>Standard <b>terms</b></p>', hasRule: false, attachedPinCount: 0 },
    { id: 'S2', name: 'Pricing Summary', type: 'Table', sectionGroup: 'body', previewHtml: '<table><tr><td>Pricing</td></tr></table>', hasRule: true, attachedPinCount: 1 },
    { id: 'P1', name: 'Confidential Stamp', type: 'Context', sectionGroup: 'pinned', pinAttach: 'every', previewHtml: '<p>Stamp</p>', hasRule: false, attachedPinCount: 0 }
];

function openModal(props = {}) {
    const element = createElement('c-dxc-copy-section-modal', { is: DxcCopySectionModal });
    Object.assign(element, {
        mode: 'addFrom',
        currentTemplate: { id: 'T1', name: 'Quote Draft', relatedTo: 'Quote', versionNumber: 1, hasHeader: true, hasFooter: false },
        targetSections: [{ sectionId: 'CUR1', name: 'Existing Intro', type: 'Context' }],
        ...props
    });
    document.body.appendChild(element);
    return element;
}

const find = (el, sel) => el.shadowRoot.querySelector(sel);
const findAll = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)];

describe('c-dxc-copy-section-modal', () => {
    beforeEach(() => {
        listTemplates.mockResolvedValue(TEMPLATES);
        listSections.mockResolvedValue(SOURCE_SECTIONS);
    });

    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('never offers current template in addFrom mode, groups sections, renders rich text preview, and picks insert position', async () => {
        const element = openModal({ mode: 'addFrom' });
        await flush();

        const picker = find(element, 'lightning-combobox.template-combobox');
        expect(picker.options.map(o => o.value)).toEqual(['T2', 'T3']);
        expect(picker.options.some(o => o.value === 'T1')).toBe(false);

        picker.dispatchEvent(new CustomEvent('change', { detail: { value: 'T2' } }));
        await flush();

        expect(listSections).toHaveBeenCalledWith({ templateId: 'T2' });
        expect(findAll(element, '.group-label').map(g => g.textContent)).toEqual(['Sections', 'Header and footer', 'Pinned on the page']);

        const headerMeta = find(element, '.pick-row[data-id="H_SRC"] .pick-meta');
        expect(headerMeta.textContent).toContain('You already have one');

        const s1Checkbox = find(element, 'input.pick-checkbox[data-id="S1"]');
        s1Checkbox.checked = true;
        s1Checkbox.dispatchEvent(new CustomEvent('change'));
        await flush();

        const richPreview = find(element, '.preview-body lightning-formatted-rich-text');
        expect(richPreview).not.toBeNull();
        expect(richPreview.value).toBe('<p>Standard <b>terms</b></p>');
        expect(find(element, 'lightning-combobox.position-combobox').options.map(o => o.value)).toEqual(['', 'CUR1']);
        expect(find(element, 'lightning-button.next-btn').label).toBe('Next: check (1)');
        expect(find(element, 'lightning-button.next-btn').disabled).toBe(false);
    });

    it('never offers current or locked templates in copyTo mode and pre-selects sourceSectionId', async () => {
        const element = openModal({ mode: 'copyTo', sourceSectionId: 'S1' });
        await flush();

        expect(listSections).toHaveBeenCalledWith({ templateId: 'T1' });
        const picker = find(element, 'lightning-combobox.template-combobox');
        expect(picker.options.map(o => o.value)).toEqual(['T3']);

        expect(find(element, 'input.pick-checkbox[data-id="S1"]').checked).toBe(true);
        expect(find(element, '.preview-body lightning-formatted-rich-text').value).toBe('<p>Standard <b>terms</b></p>');
        expect(find(element, 'lightning-combobox.position-combobox')).toBeNull();
    });

    it('renders Step 2 cards, starts blocked-until-acknowledged unticked, disables hard-blocked, requires acknowledgement cross-object, and re-runs check on changes', async () => {
        checkCopy
            .mockResolvedValueOnce({
                sourceTemplateId: 'T2',
                targetTemplateId: 'T1',
                sourceTemplateName: 'Opportunity Master',
                targetTemplateName: 'Quote Draft',
                sourceRelatedTo: 'Opportunity',
                targetRelatedTo: 'Quote',
                crossObject: true,
                canCopy: false,
                requiresAcknowledgement: true,
                translationsToAddCount: 2,
                templateWarnings: ['Different objects'],
                translationConflicts: [],
                sections: [
                    { sectionId: 'S1', name: 'Standard Terms', type: 'Context', sectionGroup: 'body', status: 'READY', willCopy: true, hardBlocked: false, requiresAcknowledgement: false, messages: [] },
                    { sectionId: 'S2', name: 'Pricing Summary', type: 'Table', sectionGroup: 'body', status: 'BLOCKED', willCopy: false, hardBlocked: false, requiresAcknowledgement: true, messages: ['Rule references Opportunity.Amount'] },
                    { sectionId: 'S3', name: 'Bad Child Table', type: 'Related Objects', sectionGroup: 'body', status: 'BLOCKED', willCopy: false, hardBlocked: true, requiresAcknowledgement: false, messages: ['Child object Missing__c does not exist'] }
                ]
            })
            .mockResolvedValueOnce({
                sourceTemplateId: 'T2',
                targetTemplateId: 'T1',
                sourceTemplateName: 'Opportunity Master',
                targetTemplateName: 'Quote Draft',
                sourceRelatedTo: 'Opportunity',
                targetRelatedTo: 'Quote',
                crossObject: true,
                canCopy: true,
                requiresAcknowledgement: false,
                translationsToAddCount: 1,
                templateWarnings: [],
                translationConflicts: [],
                sections: [
                    { sectionId: 'S1', name: 'Standard Terms', type: 'Context', sectionGroup: 'body', status: 'READY', willCopy: true, hardBlocked: false, requiresAcknowledgement: false, messages: [] }
                ]
            })
            .mockResolvedValueOnce({
                sourceTemplateId: 'T2',
                targetTemplateId: 'T1',
                sourceTemplateName: 'Opportunity Master',
                targetTemplateName: 'Quote Draft',
                sourceRelatedTo: 'Opportunity',
                targetRelatedTo: 'Quote',
                crossObject: true,
                canCopy: true,
                requiresAcknowledgement: false,
                translationsToAddCount: 0,
                templateWarnings: [],
                translationConflicts: [],
                sections: [
                    { sectionId: 'S1', name: 'Standard Terms', type: 'Context', sectionGroup: 'body', status: 'READY', willCopy: true, hardBlocked: false, requiresAcknowledgement: false, messages: [] }
                ]
            });

        copySections.mockResolvedValue({
            sourceTemplateId: 'T2',
            targetTemplateId: 'T1',
            createdSectionIds: ['NEW1'],
            warnings: [],
            sections: [{ sectionId: 'S1', willCopy: true }],
            undoToken: 'tok-1'
        });

        const closed = jest.fn();
        const element = openModal({ mode: 'addFrom' });
        element.addEventListener('modalclose', closed);
        await flush();

        find(element, 'lightning-combobox.template-combobox').dispatchEvent(new CustomEvent('change', { detail: { value: 'T2' } }));
        await flush();

        ['S1', 'S2'].forEach(id => {
            const cb = find(element, `input.pick-checkbox[data-id="${id}"]`);
            cb.checked = true;
            cb.dispatchEvent(new CustomEvent('change'));
        });
        await flush();

        find(element, 'lightning-button.next-btn').click();
        await flush();

        // Initial check returned READY (ticked), BLOCKED-ack (starts UNTICKED), BLOCKED-hard (disabled)
        // Re-check was triggered automatically for just the ticked S1
        expect(checkCopy).toHaveBeenCalledTimes(2);
        expect(checkCopy.mock.calls[1][0].sectionIds).toEqual(['S1']);

        expect(find(element, 'input.card-checkbox[data-id="S1"]').checked).toBe(true);
        expect(find(element, 'input.card-checkbox[data-id="S2"]').checked).toBe(false);
        expect(find(element, 'input.card-checkbox[data-id="S3"]').disabled).toBe(true);

        // Translations ticked by default
        expect(find(element, 'lightning-input.translations-checkbox').checked).toBe(true);

        // Cross-object acknowledgement missing -> Copy disabled
        const copyBtn = find(element, 'lightning-button.copy-btn');
        expect(copyBtn.label).toBe('Copy 1 section');
        expect(copyBtn.disabled).toBe(true);

        find(element, 'lightning-input.ack-checkbox').dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();

        expect(checkCopy).toHaveBeenCalledTimes(3);
        expect(JSON.parse(checkCopy.mock.calls[2][0].optionsJson).acknowledged).toBe(true);
        expect(find(element, 'lightning-button.copy-btn').disabled).toBe(false);

        find(element, 'lightning-button.copy-btn').click();
        await flush();

        expect(copySections).toHaveBeenCalledWith({
            sourceTemplateId: 'T2',
            targetTemplateId: 'T1',
            sectionIds: ['S1'],
            insertAfterSectionId: null,
            optionsJson: JSON.stringify({
                copyTranslations: true,
                acknowledged: true,
                replaceHeader: false,
                replaceFooter: false
            })
        });
        expect(closed).toHaveBeenCalled();
    });

    it('defaults header option to Keep existing, toggles to Replace, and displays server errors without closing', async () => {
        checkCopy
            .mockResolvedValueOnce({
                sourceTemplateId: 'T2',
                targetTemplateId: 'T1',
                sourceTemplateName: 'Opportunity Master',
                targetTemplateName: 'Quote Draft',
                sourceRelatedTo: 'Quote',
                targetRelatedTo: 'Quote',
                crossObject: false,
                canCopy: false,
                requiresAcknowledgement: false,
                translationsToAddCount: 0,
                templateWarnings: ['No sections will be copied'],
                translationConflicts: [],
                sections: [
                    { sectionId: 'H_SRC', name: 'Header', type: 'Header', sectionGroup: 'header-footer', status: 'ATTENTION', willCopy: false, hardBlocked: false, requiresAcknowledgement: false, messages: ['Target already has a Header'] }
                ]
            })
            .mockResolvedValueOnce({
                sourceTemplateId: 'T2',
                targetTemplateId: 'T1',
                sourceTemplateName: 'Opportunity Master',
                targetTemplateName: 'Quote Draft',
                sourceRelatedTo: 'Quote',
                targetRelatedTo: 'Quote',
                crossObject: false,
                canCopy: true,
                requiresAcknowledgement: false,
                translationsToAddCount: 0,
                templateWarnings: [],
                translationConflicts: [],
                sections: [
                    { sectionId: 'H_SRC', name: 'Header', type: 'Header', sectionGroup: 'header-footer', status: 'ATTENTION', willCopy: true, hardBlocked: false, requiresAcknowledgement: false, messages: ['Will replace target Header'] }
                ]
            });

        copySections.mockRejectedValue(new Error('Target template was locked concurrently'));

        const closed = jest.fn();
        const element = openModal({ mode: 'addFrom' });
        element.addEventListener('modalclose', closed);
        await flush();

        find(element, 'lightning-combobox.template-combobox').dispatchEvent(new CustomEvent('change', { detail: { value: 'T2' } }));
        await flush();

        const hdrCb = find(element, 'input.pick-checkbox[data-id="H_SRC"]');
        hdrCb.checked = true;
        hdrCb.dispatchEvent(new CustomEvent('change'));
        await flush();

        find(element, 'lightning-button.next-btn').click();
        await flush();

        const headerRadio = find(element, 'lightning-radio-group.header-mode-radio');
        expect(headerRadio.value).toBe('keep');
        expect(find(element, 'lightning-button.copy-btn').label).toBe('Copy 0 sections');
        expect(find(element, 'lightning-button.copy-btn').disabled).toBe(true);

        headerRadio.dispatchEvent(new CustomEvent('change', { detail: { value: 'replace' } }));
        await flush();

        expect(checkCopy).toHaveBeenCalledTimes(2);
        expect(JSON.parse(checkCopy.mock.calls[1][0].optionsJson).replaceHeader).toBe(true);
        expect(find(element, 'lightning-button.copy-btn').label).toBe('Copy 1 section');
        expect(find(element, 'lightning-button.copy-btn').disabled).toBe(false);

        find(element, 'lightning-button.copy-btn').click();
        await flush();

        expect(find(element, '.error-text').textContent).toContain('Target template was locked concurrently');
        expect(closed).not.toHaveBeenCalled();
    });

    it('keeps the "Put them" choice, and the ticked sections, when the user goes Back from the check step', async () => {
        checkCopy.mockResolvedValue({
            sourceTemplateId: 'T2', targetTemplateId: 'T1', sourceTemplateName: 'Opportunity Master', targetTemplateName: 'Quote Draft',
            crossObject: false, canCopy: true, requiresAcknowledgement: false, translationsToAddCount: 0, templateWarnings: [], translationConflicts: [],
            sections: [{ sectionId: 'S1', name: 'Standard Terms', type: 'Context', sectionGroup: 'body', status: 'READY', willCopy: true, hardBlocked: false, messages: [] }]
        });
        const element = openModal({ mode: 'addFrom' });
        await flush();
        find(element, 'lightning-combobox.template-combobox').dispatchEvent(new CustomEvent('change', { detail: { value: 'T2' } }));
        await flush();
        const cb = find(element, 'input.pick-checkbox[data-id="S1"]');
        cb.checked = true;
        cb.dispatchEvent(new CustomEvent('change'));
        await flush();
        find(element, 'lightning-combobox.position-combobox').dispatchEvent(new CustomEvent('change', { detail: { value: 'CUR1' } }));
        await flush();

        find(element, 'lightning-button.next-btn').click();
        await flush();
        expect(find(element, 'lightning-combobox.position-combobox')).toBeNull();
        find(element, 'lightning-button.back-btn').click();
        await flush();

        expect(find(element, 'lightning-combobox.position-combobox').value).toBe('CUR1');
        expect(find(element, 'lightning-combobox.template-combobox').value).toBe('T2');
        expect(find(element, 'input.pick-checkbox[data-id="S1"]').checked).toBe(true);
    });
});
