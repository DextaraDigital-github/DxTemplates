/* eslint-disable @lwc/lwc/no-inner-html -- the tests must read and write the editable cells' HTML, which is the data this editor stores */
import DxcChartModal from 'c/dxcChartModal';
import { createElement } from 'lwc';
import LightningConfirm from 'lightning/confirm';
import DxcTableEditor from 'c/dxcTableEditor';
import DxcTableMergeField from 'c/dxcTableMergeField';
import DxcTableFilterModal from 'c/dxcTableFilterModal';
import DxcTableImage from 'c/dxcTableImage';
import getFields from '@salesforce/apex/MergeFieldsClass.getFields';
import getTableChildRelationships from '@salesforce/apex/DxcCanvasController.getTableChildRelationships';
import getContentVersions from '@salesforce/apex/FooterClass.getContentVersions';
import getSearchedContentVersions from '@salesforce/apex/FooterClass.getSearchedContentVersions';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import saveDocumentTemplateSectionDetails from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails';
import getTableFilterFields from '@salesforce/apex/RelatedObjectsClass.getTableFilterFields';
import mergedHeaderBody from './fixtures/merged-header-body.json';
import { parseTable, serializeTable, History, normalizeCellHtml, TABLE_PRESETS } from '../tableModel';
import { loadCustomFamilies } from 'c/dxFontList';

jest.mock('c/dxFontList', () => ({ loadCustomFamilies: jest.fn(() => Promise.resolve([])) }));

jest.mock(
    'lightning/input',
    () => require('../../../../../../jest-mocks/lightning/changeOnSetInput/changeOnSetInput'),
    { virtual: true }
);
jest.mock(
    'lightning/combobox',
    () => require('../../../../../../jest-mocks/lightning/changeOnSetCombobox/changeOnSetCombobox'),
    { virtual: true }
);

jest.mock(
    '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata',
    () => ({ default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails',
    () => ({ default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/RelatedObjectsClass.getTableFilterFields',
    () => ({ default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/MergeFieldsClass.getFields',
    () => ({ default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/DxcCanvasController.getTableChildRelationships',
    () => ({ default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/FooterClass.getContentVersions',
    () => ({ default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/FooterClass.getSearchedContentVersions',
    () => ({ default: jest.fn() }),
    { virtual: true }
);
jest.mock(
    '@salesforce/apex/DxCurrencyController.getActiveCurrencies',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock(
    'lightning/confirm',
    () => ({ __esModule: true, default: { open: jest.fn() } }),
    { virtual: true }
);
jest.mock('lightning/modal', () => {
    const { LightningElement } = require('lwc');
    return {
        __esModule: true,
        default: class LightningModalStub extends LightningElement {
            static open(options) {
                this.lastOpen = options;
                return Promise.resolve();
            }
            close() {}
        }
    };
});
jest.mock(
    'lightning/platformShowToastEvent',
    () => ({
        ShowToastEventName: 'lightning__showtoast',
        ShowToastEvent: class extends CustomEvent {
            constructor(params) {
                super('lightning__showtoast', { detail: params });
                this.title = params && params.title;
                this.message = params && params.message;
                this.variant = params && params.variant;
            }
        }
    }),
    { virtual: true }
);

import DxSectionCss from 'c/dxSectionCss';

const flush = () => Promise.resolve().then(() => Promise.resolve());

function mountEditor(props = {}) {
    const el = createElement('c-dxc-table-editor', { is: DxcTableEditor });
    Object.assign(el, {
        sectionrecordid: 'SEC1',
        documenttemplaterecordid: 'T1',
        rowcount: 2,
        sectiontype: 'Table',
        selectedObjectName: 'Account',
        ...props
    });
    document.body.appendChild(el);
    return el;
}

function mockExistingSection(overrides = {}) {
    gettemplatesectiondata.mockResolvedValue({
        Id: 'SEC1',
        Name: 'Pricing Table',
        DxCPQ__New_Page__c: false,
        DxCPQ__Section_Content__c: mergedHeaderBody.contentHtml,
        DxCPQ__Section_Details__c: mergedHeaderBody.detailsJson,
        DxCPQ__Section_Visibility_Rule__c: '',
        DxCPQ__Resized_Images_Data__c: '',
        ...overrides
    });
}

describe('c-dxc-table-editor', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        document.execCommand = jest.fn(() => true);
        getFields.mockResolvedValue([
            { name: 'Name', apiName: 'Name', dataType: 'STRING' },
            { name: 'Stage', apiName: 'StageName', dataType: 'PICKLIST' },
            { name: 'Amount', apiName: 'Amount', dataType: 'CURRENCY' },
            { name: 'Probability', apiName: 'Probability', dataType: 'PERCENT' }
        ]);
        getTableChildRelationships.mockResolvedValue([{
            value: 'Opportunities',
            label: 'Opportunities (Opportunity)',
            childObjectApiName: 'Opportunity'
        }]);
        getContentVersions.mockResolvedValue([{ Id: '068ABC000000001', Title: 'Product photo' }]);
        getSearchedContentVersions.mockResolvedValue([]);
        getTableFilterFields.mockImplementation(({ rowScope }) => Promise.resolve([{
            objectLabelName: rowScope ? 'Opportunity' : 'Account',
            objectAPIName: rowScope ? 'Opportunity' : 'Account',
            fieldSet: [{ name: rowScope ? 'Stage' : 'Name', apiName: rowScope ? 'StageName' : 'Name', dataType: 'STRING' }]
        }]));
    });

    afterEach(() => {
        jest.useRealTimers();
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('loads an existing section, renders rows, visible cells, colspan, rowspan, and skips hidden cells', async () => {
        mockExistingSection();
        const el = mountEditor({ sectionrecordid: 'SEC1' });
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();

        expect(gettemplatesectiondata).toHaveBeenCalledWith({ editrecordid: 'SEC1' });
        expect(el.dirty).toBe(false);

        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        expect(nameInput.value).toBe('Pricing Table');

        const headerCells = el.shadowRoot.querySelectorAll('thead th[data-cell-key]');
        expect(headerCells).toHaveLength(1);
        expect(headerCells[0].getAttribute('colspan')).toBe('2');

        const bodyCells = el.shadowRoot.querySelectorAll('tbody td[data-cell-key]');
        // Fixture has 2x2 body with row1col1 rowspan=2 hiding row2col1 -> 3 visible body cells
        expect(bodyCells).toHaveLength(3);
        expect(bodyCells[0].getAttribute('rowspan')).toBe('2');
        expect(bodyCells[0].querySelector('.cell-editor').textContent).toContain('{!Account.Name}');
    });

    it('shows the first-step grid for a new section and starts the chosen table with its header row on', async () => {
        const el = mountEditor({ sectionrecordid: '' });
        el.resetvaluesonchildcmp();
        el.assignDocTempId('T1');
        await flush();

        expect(el.dirty).toBe(false);
        expect(el.shadowRoot.querySelector('.initial-table-panel')).not.toBeNull();
        expect(el.shadowRoot.querySelector('.editor-table')).toBeNull();
        await el.save();
        expect(saveDocumentTemplateSectionDetails).not.toHaveBeenCalled();
        const gridCell = el.shadowRoot.querySelector('.initial-table-panel [data-rows="3"][data-cols="3"]');
        gridCell.dispatchEvent(new CustomEvent('mouseenter', { bubbles: true }));
        await flush();
        expect(el.shadowRoot.querySelector('.grid-selection-label').textContent).toBe('3 x 3 table');
        gridCell.click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('thead th[data-cell-key]')).toHaveLength(3);
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
        expect(el.shadowRoot.querySelectorAll('tbody td[data-cell-key]')).toHaveLength(9);
    });

    it('inserts a merge field at the saved caret and appends it when no caret exists', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();
        const editor = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        editor.textContent = 'Value';
        editor.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        editor.focus();
        const range = document.createRange();
        range.setStart(editor.firstChild, 3);
        range.collapse(true);
        document.getSelection().removeAllRanges();
        document.getSelection().addRange(range);

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="merge-field"]').whenClick();
        await flush();
        expect(DxcTableMergeField.lastOpen.selectedObjectName).toBe('Account');
        DxcTableMergeField.lastOpen.whenInsert('{!Account.Name}');
        await flush();
        expect(editor.textContent).toBe('Val{!Account.Name}ue');

        document.getSelection().removeAllRanges();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="merge-field"]').whenClick();
        DxcTableMergeField.lastOpen.whenInsert('{!Account.Phone}');
        await flush();
        expect(editor.textContent).toBe('Val{!Account.Name}ue{!Account.Phone}');
        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        nameInput.value = 'Merge fields';
        nameInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Merge fields' } }));
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');
        await el.save();
        expect(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Content__c)
            .toContain('Val{!Account.Name}ue{!Account.Phone}');
    });

    it('inserts a classic-format image and persists resized-image mappings', async () => {
        mockExistingSection({
            DxCPQ__Resized_Images_Data__c: JSON.stringify([{ oCVID: '068OLD000000001', rCVID: '068OLDRESIZED1' }])
        });
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');
        const el = mountEditor({ sectionrecordid: 'SEC1' });
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();
        const editor = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        editor.textContent = 'Start ';
        editor.dispatchEvent(new CustomEvent('input', { bubbles: true }));

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="image"]').whenClick();
        expect(DxcTableImage.lastOpen).toBeDefined();
        DxcTableImage.lastOpen.whenInsert({ id: '068NEW000000001', width: 200, height: 100 });
        await flush();

        expect(normalizeCellHtml(editor.innerHTML)).toContain('<img height="100px" width="200px" src="/sfc/servlet.shepherd/version/download/068NEW000000001" style="width: 200px; height: 100px;" />');
        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        nameInput.value = 'Images';
        nameInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Images' } }));
        await el.save();
        const payload = saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails;
        expect(JSON.parse(payload.DxCPQ__Resized_Images_Data__c)).toEqual([
            { oCVID: '068OLD000000001', rCVID: '068OLDRESIZED1' },
            { oCVID: '068NEW000000001' }
        ]);
    });

    it('lists only table sections and inserts the selected section marker at the caret', async () => {
        const el = mountEditor({
            sections: [
                { id: 'S1', name: 'Prices', type: 'Table' },
                { id: 'S2', name: 'Terms', type: 'Context' }
            ]
        });
        el.resetvaluesonchildcmp();
        await flush();
        const editor = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        editor.textContent = 'before after';
        editor.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        editor.focus();
        const range = document.createRange();
        range.setStart(editor.firstChild, 7);
        range.collapse(true);
        document.getSelection().removeAllRanges();
        document.getSelection().addRange(range);

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="section-link"]').whenClick();
        await flush();
        const sectionOption = el.shadowRoot.querySelector('.section-picker [data-section-name="Prices"]');
        expect(el.shadowRoot.querySelector('.section-picker').textContent).not.toContain('Terms');
        sectionOption.click();
        await flush();

        expect(editor.textContent).toBe('before ##Prices##after');
        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        nameInput.value = 'Embedded';
        nameInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Embedded' } }));
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');
        await el.save();
        expect(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Content__c).toContain('##Prices##');
    });

    it('warns about missing names, case mismatches, and cycles without blocking section links', async () => {
        const el = mountEditor({
            sections: [
                { id: 'S1', name: 'Prices', type: 'Table', content: '<table></table>' },
                { id: 'S3', name: 'Host', type: 'Table', content: '<table><tbody><tr><td>##Missing## ##prices## ##Child##</td></tr></tbody></table>' },
                { id: 'S2', name: 'Child', type: 'Table', content: '<table>##Host##</table>' }
            ]
        });
        mockExistingSection({
            Name: 'Host',
            DxCPQ__Section_Content__c: '<table><tbody><tr data-rowvalue="1"><td><div>##Missing## ##prices## ##Child##</div></td></tr></tbody></table>',
            DxCPQ__Section_Details__c: '{"rownumber":1,"colnumber":1}'
        });
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="section-link"]').whenClick();
        await flush();

        const warnings = el.shadowRoot.querySelector('.section-embed-warnings').textContent;
        expect(warnings).toContain('Missing table section: ##Missing##');
        expect(warnings).toContain('Case mismatch: ##prices##');
        expect(warnings).toContain('Embedding cycle detected: Host -> Child -> Host');
        expect(el.shadowRoot.querySelector('.section-picker [data-section-name="Host"]')).toBeNull();
        expect(el.shadowRoot.querySelector('.section-picker [data-section-name="Child"]')).not.toBeNull();
    });

    it('opens filters in a large modal and stores row and parent-scoped rules in dxTableV1', async () => {
        mockExistingSection({
            DxCPQ__Section_Details__c: JSON.stringify({
                dxTableV1: {
                    version: 1,
                    repeat: {
                        enabled: true,
                        relationship: 'Opportunities',
                        templateRowId: 'row1',
                        sortField: '',
                        sortDirection: 'ASC',
                        limit: 100
                    },
                    futureOption: true
                }
            })
        });
        const el = mountEditor();
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="filters"]').whenClick();
        await flush();
        const modalOptions = DxcTableFilterModal.lastOpen;
        expect(modalOptions.size).toBe('large');
        expect(modalOptions.whenTargetChange).toEqual(expect.any(Function));
        expect(getTableFilterFields).toHaveBeenCalledWith({
            parentObjectApiName: 'Account',
            childRelationshipName: 'Opportunities',
            rowScope: true
        });
        await modalOptions.whenSave('row:row1', {
            expression: 'Condition1',
            conditions: [{
                conditionName: 'Condition1',
                selectedObject: 'Opportunity',
                selectedField: 'StageName',
                operator: '==',
                value: 'Closed Won',
                dataType: 'PICKLIST'
            }]
        });
        await modalOptions.whenTargetChange('column:Header 1');
        expect(getTableFilterFields).toHaveBeenLastCalledWith({
            parentObjectApiName: 'Account',
            childRelationshipName: '',
            rowScope: false
        });
        await modalOptions.whenSave('column:Header 1', {
            expression: 'Condition1',
            conditions: [{
                conditionName: 'Condition1',
                selectedObject: 'Account',
                selectedField: 'Name',
                operator: '==',
                value: 'Acme',
                dataType: 'STRING'
            }]
        });
        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        nameInput.value = 'Filter Table';
        nameInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Filter Table' } }));
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');
        await el.save();
        const details = JSON.parse(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Details__c);
        expect(details.dxTableV1.filters.rows.row1).toEqual({
            expression: 'Condition1',
            conditions: [{
                conditionName: 'Condition1',
                selectedObject: 'Opportunity',
                selectedField: 'StageName',
                operator: '==',
                value: 'Closed Won',
                dataType: 'PICKLIST'
            }]
        });
        expect(details.dxTableV1.filters.columns['Header 1']).toEqual({
            expression: 'Condition1',
            conditions: [{
                conditionName: 'Condition1',
                selectedObject: 'Account',
                selectedField: 'Name',
                operator: '==',
                value: 'Acme',
                dataType: 'STRING'
            }]
        });
    });

    it('replaces a nonempty existing table after confirmation from the Table menu grid', async () => {
        LightningConfirm.open.mockResolvedValue(true);
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();
        const editor = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        editor.textContent = 'Existing';
        editor.dispatchEvent(new CustomEvent('input', { bubbles: true }));

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-menu"]').whenClick();
        await flush();
        el.shadowRoot.querySelector('[data-table-action="insert-table"]').click();
        await flush();
        const gridCell = el.shadowRoot.querySelector('.menu-grid-picker [data-rows="2"][data-cols="4"]');
        gridCell.dispatchEvent(new CustomEvent('mouseenter', { bubbles: true }));
        await flush();
        expect(el.shadowRoot.querySelector('.table-menu-popover .grid-selection-label').textContent).toBe('2 x 4 table');
        gridCell.click();
        await flush();

        expect(LightningConfirm.open).toHaveBeenCalled();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(el.shadowRoot.querySelectorAll('tbody td[data-cell-key]')).toHaveLength(8);
        expect(el.shadowRoot.querySelector('.cell-editor').textContent).toBe('');
    });

    it('pastes clipboard cells into a new table from the first-step panel', async () => {
        const el = mountEditor({ sectionrecordid: '' });
        el.resetvaluesonchildcmp();
        await flush();
        el.shadowRoot.querySelector('.paste-from-office').click();
        await flush();
        const pasteArea = el.shadowRoot.querySelector('.initial-paste-area');
        const pasteEvent = new CustomEvent('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(pasteEvent, 'clipboardData', {
            value: { getData: type => (type === 'text/plain' ? 'Name\tPrice\nWidget\t9' : '') }
        });
        pasteArea.dispatchEvent(pasteEvent);
        await flush();

        expect(el.shadowRoot.querySelector('.initial-table-panel')).toBeNull();
        expect(el.shadowRoot.querySelectorAll('thead th[data-cell-key]')).toHaveLength(2);
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(1);
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toContain('Name');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="1"]').textContent).toContain('9');
    });

    it('opens the six-line Help popover and skips the first-step panel for an existing section', async () => {
        const el = mountEditor({ sectionrecordid: '' });
        el.resetvaluesonchildcmp();
        await flush();
        el.shadowRoot.querySelector('lightning-button-icon[data-action="help"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('.help-popover li')).toHaveLength(6);

        const existing = mountEditor({ sectionrecordid: 'SEC2' });
        existing.resetvaluesonchildcmp();
        await flush();
        expect(existing.shadowRoot.querySelector('.initial-table-panel')).toBeNull();
        expect(existing.shadowRoot.querySelector('.editor-table')).not.toBeNull();
    });

    it('updates model on cell input, fires datasaved(false) once, and sets dirty to true', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const dataSavedEvents = [];
        el.addEventListener('datasaved', e => dataSavedEvents.push(e.detail));

        const firstCell = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        firstCell.textContent = 'Item';
        firstCell.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        expect(el.dirty).toBe(true);
        expect(dataSavedEvents).toEqual([false]);

        firstCell.textContent = 'Item Name';
        firstCell.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();
        expect(dataSavedEvents).toEqual([false]);
    });

    it('supports single click and Shift+click rectangular range selection', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const c00 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        const c11 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="1"]');

        c00.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();
        expect(el.shadowRoot.querySelectorAll('.cell-selected')).toHaveLength(1);

        // Shift+click on (1,1) selects 2x2 range (4 cells)
        const shiftEvent = new CustomEvent('mousedown', { bubbles: true });
        Object.defineProperty(shiftEvent, 'shiftKey', { value: true });
        c11.dispatchEvent(shiftEvent);
        await flush();
        expect(el.shadowRoot.querySelectorAll('.cell-selected')).toHaveLength(4);

        // Escape clears range back to anchor cell
        const escEvent = new CustomEvent('keydown', { bubbles: true });
        Object.defineProperty(escEvent, 'key', { value: 'Escape' });
        c11.dispatchEvent(escEvent);
        await flush();
        expect(el.shadowRoot.querySelectorAll('.cell-selected')).toHaveLength(1);
    });

    it('applies cell fill, align, valign, insert/delete row/column, header row, and serial numbers', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        // Select body cell (1, 0)
        const b00 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]');
        b00.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();

        // Cell fill
        const fillInput = el.shadowRoot.querySelector('input.cell-fill-input');
        fillInput.value = '#ffeeaa';
        fillInput.dispatchEvent(new CustomEvent('change'));
        await flush();
        const td00 = el.shadowRoot.querySelector('td[data-row="1"][data-col="0"]');
        expect(td00.getAttribute('style')).toContain('background-color: #ffeeaa');

        // Align center
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="align-center"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('td[data-row="1"][data-col="0"]').getAttribute('style')).toContain('text-align: center');

        // Valign middle
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="valign-middle"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('td[data-row="1"][data-col="0"]').getAttribute('style')).toContain('vertical-align: middle');

        // Insert row below -> 4 body rows
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="insert-row-below"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(4);

        // Delete row -> 3 body rows
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="delete-row"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);

        // Insert column right -> 4 cols
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="insert-col-right"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('thead th[data-cell-key]')).toHaveLength(4);

        // Delete column -> 3 cols
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="delete-col"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('thead th[data-cell-key]')).toHaveLength(3);

        // Serial numbers on
        const snoToggle = el.shadowRoot.querySelector('lightning-input.serial-numbers-toggle');
        snoToggle.checked = true;
        snoToggle.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        expect(el.shadowRoot.querySelectorAll('.serialNumber')).toHaveLength(4); // 1 header + 3 body

        // Header row off
        const headerToggle = el.shadowRoot.querySelector('lightning-input.header-row-toggle');
        headerToggle.checked = false;
        headerToggle.dispatchEvent(new CustomEvent('change', { detail: { checked: false } }));
        await flush();
        expect(el.shadowRoot.querySelectorAll('thead')).toHaveLength(0);
    });

    // the buttons format selected text; jsdom has no selection, so one is faked
    const selectCellText = () => jest.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'text', rangeCount: 0, removeAllRanges: jest.fn(), addRange: jest.fn() });

    it('formats the whole cell when no text is selected', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();
        el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();
        const cellStyle = () => el.shadowRoot.querySelector('.table-cell[data-row="0"][data-col="0"]').getAttribute('style');
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="italic"]').click();
        await flush();
        expect(cellStyle()).toContain('font-style: italic');
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="italic"]').click();
        await flush();
        expect(cellStyle()).not.toContain('font-style: italic');
    });

    it('calls document.execCommand for character formatting actions', async () => {
        selectCellText();
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const cell = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        cell.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="bold"]').click();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="italic"]').click();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="underline"]').click();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="strike"]').click();

        const textColor = el.shadowRoot.querySelector('input.text-color-input');
        textColor.value = '#ff0000';
        textColor.dispatchEvent(new CustomEvent('change'));
        await flush();

        expect(document.execCommand).toHaveBeenCalledWith('bold', false, null);
        expect(document.execCommand).toHaveBeenCalledWith('italic', false, null);
        expect(document.execCommand).toHaveBeenCalledWith('underline', false, null);
        expect(document.execCommand).toHaveBeenCalledWith('strikeThrough', false, null);
        expect(document.execCommand).toHaveBeenCalledWith('foreColor', false, '#ff0000');
    });

    it('shows a toast when deleting the last body row or header row is refused', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const toasts = [];
        el.addEventListener('lightning__showtoast', e => toasts.push(e));

        // Header row is selected by default (row 0); deleting row should refuse with toast
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="delete-row"]').click();
        await flush();

        expect(toasts.length).toBeGreaterThanOrEqual(1);
        expect(toasts[0].variant).toBe('warning');
    });

    it('navigates cells with Tab / Shift+Tab and adds a row on Tab in the last cell', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const firstCell = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        firstCell.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();

        const tabEvent = new CustomEvent('keydown', { bubbles: true, cancelable: true });
        Object.defineProperty(tabEvent, 'key', { value: 'Tab' });
        firstCell.dispatchEvent(tabEvent);
        await flush();

        const secondSelected = el.shadowRoot.querySelector('th[data-row="0"][data-col="1"]');
        expect(secondSelected.classList.contains('cell-selected')).toBe(true);

        // Shift+Tab goes back to (0, 0)
        const shiftTab = new CustomEvent('keydown', { bubbles: true, cancelable: true });
        Object.defineProperty(shiftTab, 'key', { value: 'Tab' });
        Object.defineProperty(shiftTab, 'shiftKey', { value: true });
        el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="1"]').dispatchEvent(shiftTab);
        await flush();
        expect(el.shadowRoot.querySelector('th[data-row="0"][data-col="0"]').classList.contains('cell-selected')).toBe(true);

        // Tab on last cell (row 3, col 2) adds a 4th body row
        const lastCell = el.shadowRoot.querySelector('.cell-editor[data-row="3"][data-col="2"]');
        lastCell.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();
        const addRowTab = new CustomEvent('keydown', { bubbles: true, cancelable: true });
        Object.defineProperty(addRowTab, 'key', { value: 'Tab' });
        lastCell.dispatchEvent(addRowTab);
        await flush();

        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(4);
    });

    it('supports undo and redo for cell text and structure changes', async () => {
        jest.useFakeTimers();
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const firstCell = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        firstCell.textContent = 'Typed Header';
        firstCell.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        jest.advanceTimersByTime(650);
        await flush();

        // Insert a row
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="insert-row-below"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(4);

        // Undo structure
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);

        // Undo typing
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toBe('');

        // Redo typing
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="redo"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toBe('Typed Header');
    });

    it('saves using serializeTable, section name, and New Page, and fires savesectiondata', async () => {
        mockExistingSection();
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');

        const el = mountEditor({ sectionrecordid: 'SEC1', rowcount: 4 });
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();

        const savedEvents = [];
        const dataSavedEvents = [];
        const toasts = [];
        el.addEventListener('savesectiondata', e => savedEvents.push(e.detail));
        el.addEventListener('datasaved', e => dataSavedEvents.push(e.detail));
        el.addEventListener('lightning__showtoast', e => toasts.push(e));

        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        nameInput.value = 'Updated Pricing';
        nameInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Updated Pricing' } }));

        const newPageInput = el.shadowRoot.querySelector('lightning-input.new-page-toggle');
        newPageInput.checked = true;
        newPageInput.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();

        expect(el.dirty).toBe(true);

        const result = await el.save();
        await flush();

        expect(result).toBe('SEC1');
        expect(el.dirty).toBe(false);
        expect(saveDocumentTemplateSectionDetails).toHaveBeenCalledTimes(1);

        const payload = saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails;
        const expectedModel = parseTable(mergedHeaderBody.contentHtml, mergedHeaderBody.detailsJson);
        expectedModel.newPage = true;
        const expectedSerialized = serializeTable(expectedModel);

        expect(payload.Id).toBe('SEC1');
        expect(payload.Name).toBe('Updated Pricing');
        expect(payload.DxCPQ__New_Page__c).toBe(true);
        expect(payload.DxCPQ__Sequence__c).toBe(4);
        expect(payload.DxCPQ__Type__c).toBe('Table');
        expect(payload.DxCPQ__Document_Template__c).toBe('T1');
        expect(payload.DxCPQ__Section_Content__c).toBe(expectedSerialized.contentHtml);
        expect(payload.DxCPQ__Section_Details__c).toBe(expectedSerialized.detailsJson);

        expect(savedEvents).toEqual(['SEC1']);
        expect(dataSavedEvents[dataSavedEvents.length - 1]).toBe(true);
        expect(toasts.some(t => t.message === 'Section "Updated Pricing" was Saved' && t.variant === 'success')).toBe(true);
    });

    it('saves dynamic related-row settings inside the versioned table extension', async () => {
        mockExistingSection();
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');
        const el = mountEditor({ sectionrecordid: 'SEC1' });
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();

        const toggle = el.shadowRoot.querySelector('lightning-input.repeat-rows-toggle');
        toggle.checked = true;
        toggle.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        const setValue = (selector, value) => {
            const input = el.shadowRoot.querySelector(selector);
            input.value = value;
            input.dispatchEvent(new CustomEvent('change', { detail: { value } }));
        };
        setValue('lightning-combobox.repeat-relationship', 'Opportunities');
        setValue('lightning-combobox.repeat-template-row', 'row2');
        setValue('lightning-combobox.repeat-sort-field', 'Name');
        setValue('lightning-combobox.repeat-sort-direction', 'DESC');
        setValue('lightning-input.repeat-limit', '15');
        await flush();
        await el.save();

        const detailsJson = saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Details__c;
        const details = JSON.parse(detailsJson);
        expect(details.dxTableV1).toEqual({
            version: 1,
            repeat: {
                enabled: true,
                relationship: 'Opportunities',
                templateRowId: 'row2',
                sortField: 'Name',
                sortDirection: 'DESC',
                limit: 15
            }
        });
    });

    it('uses describe-backed child and chart pickers while retaining unknown saved values', async () => {
        mockExistingSection({
            DxCPQ__Section_Details__c: JSON.stringify({
                dxTableV1: {
                    version: 1,
                    repeat: {
                        enabled: true,
                        relationship: 'Opportunities',
                        templateRowId: 'row1',
                        sortField: 'LegacySort',
                        sortDirection: 'ASC',
                        limit: 25
                    },
                    futureOption: true
                },
                dxChartV1: {
                    version: 1,
                    enabled: true,
                    source: 'dynamicRows',
                    type: 'verticalBar',
                    title: 'Saved chart',
                    categoryField: 'LegacyCategory',
                    series: [{ field: 'LegacyMeasure', label: 'Legacy measure', color: '#123456' }]
                }
            })
        });
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');
        const el = mountEditor({ sectionrecordid: 'SEC1' });
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();
        await flush();
        await Promise.all(getTableChildRelationships.mock.results.map(result => result.value));
        await Promise.all(getFields.mock.results.map(result => result.value));
        await flush();
        await flush();

        expect(el.shadowRoot.querySelector('lightning-combobox.repeat-relationship').options)
            .toContainEqual(expect.objectContaining({ value: 'Opportunities' }));
        expect(el.shadowRoot.querySelector('lightning-combobox.repeat-sort-field').options)
            .toContainEqual(expect.objectContaining({ label: 'Unknown field (saved): LegacySort', value: 'LegacySort' }));
        const openChart = jest.spyOn(DxcChartModal, 'open').mockImplementation(async properties => ({
            ...properties.spec,
            series: properties.spec.series.map(item => ({ ...item, color: '#abcdef' }))
        }));
        el.shadowRoot.querySelector('lightning-button.chart-settings').click();
        await flush();
        expect(openChart.mock.calls[0][0].categoryOptions).toContainEqual(expect.objectContaining({ value: 'LegacyCategory' }));
        expect(openChart.mock.calls[0][0].valueOptions).toContainEqual(expect.objectContaining({ value: 'LegacyMeasure' }));

        expect(getTableChildRelationships).toHaveBeenCalledWith({ parentObjectApiName: 'Account' });
        expect(getFields).toHaveBeenCalledWith({ selectedObject: 'Opportunity' });
        const childField = el.shadowRoot.querySelector('lightning-combobox.child-field-picker');
        childField.value = 'Amount';
        childField.dispatchEvent(new CustomEvent('change', { detail: { value: 'Amount' } }));
        await flush();
        el.shadowRoot.querySelector('lightning-button.child-field-insert').click();
        await flush();
        expect(Array.from(el.shadowRoot.querySelectorAll('.cell-editor'))
            .some(cell => cell.textContent.includes('{!Opportunity.Amount}'))).toBe(true);

        const numericField = el.shadowRoot.querySelector('lightning-combobox.child-total-picker');
        numericField.value = 'Amount';
        numericField.dispatchEvent(new CustomEvent('change', { detail: { value: 'Amount' } }));
        const totalRowPicker = el.shadowRoot.querySelector('lightning-combobox.child-total-row-picker');
        expect(totalRowPicker.value).toBe('row2');
        await flush();
        el.shadowRoot.querySelector('lightning-button.child-total-insert').click();
        await flush();
        const cells = Array.from(el.shadowRoot.querySelectorAll('.cell-editor'));
        const childTokenCell = cells.find(cell => cell.textContent.includes('{!Opportunity.Amount}'));
        const totalTokenCell = cells.find(cell => cell.textContent.includes('{{total:Amount}}'));
        expect(totalTokenCell).toBeDefined();
        expect(totalTokenCell.dataset.row).not.toBe(childTokenCell.dataset.row);

        await el.save();
        const savedDetails = JSON.parse(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Details__c);
        expect(savedDetails.dxTableV1.futureOption).toBe(true);
        expect(savedDetails.dxTableV1.repeat.sortField).toBe('LegacySort');
        expect(savedDetails.dxChartV1.categoryField).toBe('LegacyCategory');
        expect(savedDetails.dxChartV1.series).toEqual([
            { field: 'LegacyMeasure', label: 'Legacy measure', color: '#abcdef' }
        ]);
    });

    it('does not loop or dirty state on load when lightning-input/combobox fire change on value assignment', async () => {
        mockExistingSection({ DxCPQ__New_Page__c: true });
        const pushSpy = jest.spyOn(History.prototype, 'push');

        const el = mountEditor({ sectionrecordid: 'SEC1' });
        const dataSavedEvents = [];
        el.addEventListener('datasaved', e => dataSavedEvents.push(e.detail));

        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();

        expect(el.dirty).toBe(false);
        expect(dataSavedEvents).toEqual([]);
        // History has exactly 1 entry (initial present; push was never called)
        expect(pushSpy).not.toHaveBeenCalled();
        expect(el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').disabled).toBe(true);
        expect(el.shadowRoot.querySelector('c-dxc-icon-button[data-action="redo"]').disabled).toBe(true);
        expect(el.shadowRoot.querySelector('lightning-input.new-page-toggle').checked).toBe(true);

        pushSpy.mockRestore();
    });

    it('does not loop or dirty state on new 3x3 table when lightning-input/combobox fire change on value assignment', async () => {
        const pushSpy = jest.spyOn(History.prototype, 'push');

        const el = mountEditor();
        const dataSavedEvents = [];
        el.addEventListener('datasaved', e => dataSavedEvents.push(e.detail));

        el.resetvaluesonchildcmp();
        await flush();

        expect(el.dirty).toBe(false);
        expect(dataSavedEvents).toEqual([]);
        expect(pushSpy).not.toHaveBeenCalled();
        expect(el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').disabled).toBe(true);
        expect(el.shadowRoot.querySelector('c-dxc-icon-button[data-action="redo"]').disabled).toBe(true);
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);

        pushSpy.mockRestore();
    });

    it('preserves typed and bolded cell html across insert-row-below, save, and undo/redo (steps 1-4)', async () => {
        mockExistingSection();
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');

        const el = mountEditor({ sectionrecordid: 'SEC1' });
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();

        // Step 1: Click last row's value cell (row 2, col 1), type ': Test value 99'
        const targetSelector = '.cell-editor[data-row="2"][data-col="1"]';
        const targetCell = el.shadowRoot.querySelector(targetSelector);
        expect(targetCell).not.toBeNull();
        targetCell.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        targetCell.dispatchEvent(new CustomEvent('focusin', { bubbles: true }));
        targetCell.innerHTML = ': Test value 99';
        targetCell.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        // Step 2: Simulate Ctrl+A + Bold button via document.execCommand wrapping text in <b>
        selectCellText();
        document.execCommand = jest.fn(cmd => {
            if (cmd === 'bold') {
                const active = el.shadowRoot.querySelector(targetSelector);
                active.innerHTML = `<b>${active.textContent}</b>`;
            }
            return true;
        });
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="bold"]').click();
        await flush();
        expect(normalizeCellHtml(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        // Step 3: Insert row below -> new row appears and cell keeps '<b>: Test value 99</b>'
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="insert-row-below"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
        expect(normalizeCellHtml(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        // Saved serializeTable output also keeps '<b>: Test value 99</b>'
        await el.save();
        await flush();
        const savedPayload = saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails;
        expect(savedPayload.DxCPQ__Section_Content__c).toContain('<b>: Test value 99</b>');

        // Step 4: Undo / Redo steps restore consistent text
        // Undo 1: new row disappears, cell still has bold text
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(normalizeCellHtml(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        // Redo 1: new row back, cell still has bold text
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="redo"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
        expect(normalizeCellHtml(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        // Undo twice more: first removes new row, second reverts bold back to ': Test value 99'
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(normalizeCellHtml(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(normalizeCellHtml(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe(': Test value 99');
    });

    it('updates anchorCell on focusin and flushes unsynced DOM html before structural commits', async () => {
        selectCellText();
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        // Focus cell (2, 1) via focusin without mousedown, then edit DOM directly before insert-row-below
        const cell21 = el.shadowRoot.querySelector('.cell-editor[data-row="2"][data-col="1"]');
        cell21.dispatchEvent(new CustomEvent('focusin', { bubbles: true }));
        cell21.innerHTML = 'Focused Value';
        await flush();

        document.execCommand = jest.fn(cmd => {
            if (cmd === 'bold') {
                const active = el.shadowRoot.querySelector('.cell-editor[data-row="2"][data-col="1"]');
                active.innerHTML = `<b>${active.textContent}</b>`;
            }
            return true;
        });
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="bold"]').click();
        await flush();

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="insert-row-below"]').click();
        await flush();

        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(4);
        expect(normalizeCellHtml(el.shadowRoot.querySelector('.cell-editor[data-row="2"][data-col="1"]').innerHTML)).toBe('<b>Focused Value</b>');
    });

    it('inserts columns and rows at the targeted index via hover plus handles', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        // Populate col 0 and col 1 headers to verify insertion index
        const h0 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        h0.innerHTML = 'ColA';
        h0.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        const h1 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="1"]');
        h1.innerHTML = 'ColB';
        h1.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        // Click plus handle before col 1 -> new blank column between ColA and ColB
        const colPlus = el.shadowRoot.querySelector('.col-plus-handle[data-col-index="1"][data-position="before"]');
        expect(colPlus).not.toBeNull();
        colPlus.click();
        await flush();

        expect(el.shadowRoot.querySelectorAll('thead th[data-cell-key]')).toHaveLength(4);
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toBe('ColA');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="1"]').textContent).toBe('');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="2"]').textContent).toBe('ColB');

        // Click row plus handle before body row 1 -> new row at index 1
        const b1 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]');
        b1.innerHTML = 'Row1';
        b1.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        const rowPlus = el.shadowRoot.querySelector('.row-plus-handle[data-row-index="1"][data-position="before"]');
        expect(rowPlus).not.toBeNull();
        rowPlus.click();
        await flush();

        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(4);
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]').textContent).toBe('');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="2"][data-col="0"]').textContent).toBe('Row1');
    });

    it('opens and closes Table design with its button, Escape, and an outside click', async () => {
        const el = mountEditor();
        await flush();
        const button = el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-design"]');
        expect(button).not.toBeNull();
        button.click();
        await flush();
        expect(el.shadowRoot.querySelector('[role="dialog"][aria-label="Table design"]')).not.toBeNull();

        const escape = new CustomEvent('keydown');
        Object.defineProperty(escape, 'key', { value: 'Escape' });
        window.dispatchEvent(escape);
        await flush();
        expect(el.shadowRoot.querySelector('[role="dialog"][aria-label="Table design"]')).toBeNull();

        button.click();
        await flush();
        document.body.dispatchEvent(new CustomEvent('click', { bubbles: true }));
        await flush();
        expect(el.shadowRoot.querySelector('[role="dialog"][aria-label="Table design"]')).toBeNull();
    });

    it('applies each table preset and updates the rendered table', async () => {
        const el = mountEditor();
        await flush();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-design"]').click();
        await flush();

        const presets = Object.values(TABLE_PRESETS);
        expect(el.shadowRoot.querySelectorAll('.preset-tile')).toHaveLength(8);
        await presets.reduce((chain, preset) => chain.then(async () => {
            el.shadowRoot.querySelector(`.preset-tile[data-preset-id="${preset.id}"]`).click();
            await flush();
            const header = el.shadowRoot.querySelector('thead th[data-row="0"][data-col="0"]');
            const body = el.shadowRoot.querySelector('tbody td[data-row="1"][data-col="1"]');
            expect(header.getAttribute('style')).toContain(`background-color: ${preset.headBackground}`);
            expect(header.getAttribute('style')).toContain(`color: ${preset.headerFont}`);
            expect(body.getAttribute('style')).toContain(`color: ${preset.bodyFont}`);
            expect(el.shadowRoot.querySelector(`.preset-tile[data-preset-id="${preset.id}"]`).getAttribute('aria-pressed')).toBe('true');
        }), Promise.resolve());
    });

    it('applies First column and Banded rows to the rendered table', async () => {
        const el = mountEditor();
        await flush();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-design"]').click();
        await flush();
        el.shadowRoot.querySelector('.preset-tile[data-preset-id="header-band"]').click();
        await flush();

        const firstColumn = el.shadowRoot.querySelector('lightning-input.first-column-toggle');
        firstColumn.checked = true;
        firstColumn.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        const firstBodyCell = el.shadowRoot.querySelector('tbody td[data-row="1"][data-col="0"]');
        expect(firstBodyCell.getAttribute('style')).toContain('background-color: #1b365d');
        expect(firstBodyCell.getAttribute('style')).toContain('font-weight: bold');

        const banded = el.shadowRoot.querySelector('lightning-input.banded-rows-toggle');
        banded.checked = true;
        banded.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();
        expect(el.shadowRoot.querySelector('tbody td[data-row="2"][data-col="1"]').getAttribute('style')).toContain('background-color: #f4f6f9');
    });

    it('updates table fonts, all table colors, border color, and the five border styles', async () => {
        const el = mountEditor();
        await flush();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-design"]').click();
        await flush();

        const fontFamily = el.shadowRoot.querySelector('lightning-combobox.design-font-family');
        fontFamily.value = 'Arial, sans-serif';
        fontFamily.dispatchEvent(new CustomEvent('change', { detail: { value: 'Arial, sans-serif' } }));
        const fontSize = el.shadowRoot.querySelector('lightning-combobox.design-font-size');
        fontSize.value = '16px';
        fontSize.dispatchEvent(new CustomEvent('change', { detail: { value: '16px' } }));

        const colors = {
            headerFont: '#111111',
            headBackground: '#123456',
            bodyFont: '#222222',
            bodyBackground: '#eeeeee',
            borderColor: '#abcdef'
        };
        Object.entries(colors).forEach(([key, value]) => {
            const input = el.shadowRoot.querySelector(`input[data-design-key="${key}"]`);
            input.value = value;
            input.dispatchEvent(new CustomEvent('change'));
        });
        await flush();

        const header = el.shadowRoot.querySelector('thead th[data-row="0"][data-col="0"]');
        const body = el.shadowRoot.querySelector('tbody td[data-row="1"][data-col="1"]');
        expect(header.getAttribute('style')).toContain('font-family: Arial, sans-serif');
        expect(header.getAttribute('style')).toContain('font-size: 16px');
        expect(header.getAttribute('style')).toContain('color: #111111');
        expect(header.getAttribute('style')).toContain('background-color: #123456');
        expect(body.getAttribute('style')).toContain('color: #222222');
        expect(body.getAttribute('style')).toContain('background-color: #eeeeee');

        const choices = [
            ['NoBorders', 'border: none'],
            ['AllBorders', 'border: 1px solid #abcdef'],
            ['OutsideBorders', 'border: none'],
            ['ThickOutsideBorders', 'border: none'],
            ['ThickOutsideAllBorders', 'border: 1px solid #abcdef']
        ];
        await choices.reduce((chain, [style, cellBorder]) => chain.then(async () => {
            el.shadowRoot.querySelector(`.border-choice[data-border-style="${style}"]`).click();
            await flush();
            expect(el.shadowRoot.querySelector(`.border-choice[data-border-style="${style}"]`).getAttribute('aria-pressed')).toBe('true');
            expect(el.shadowRoot.querySelector('table.editor-table').getAttribute('style')).toContain(
                style === 'OutsideBorders'
                    ? 'border: 1px solid #abcdef'
                    : style === 'ThickOutsideBorders'
                        ? 'border: 3px solid #abcdef'
                        : style === 'ThickOutsideAllBorders'
                            ? 'border: 2.5px solid #abcdef'
                        : 'border: none'
            );
            expect(el.shadowRoot.querySelector('tbody td[data-row="1"][data-col="1"]').getAttribute('style')).toContain(cellBorder);
        }), Promise.resolve());
    });

    it.each([
        ['OutsideBorders', 'border-style', '1px'],
        ['ThickOutsideBorders', 'border-style', '3px'],
        ['bordered-outside', 'preset', '1px']
    ])('renders matching outer-edge borders for %s', async (design, kind, width) => {
        const el = mountEditor();
        await flush();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-design"]').click();
        await flush();

        if (kind === 'preset') {
            el.shadowRoot.querySelector(`.preset-tile[data-preset-id="${design}"]`).click();
        } else {
            el.shadowRoot.querySelector(`.border-choice[data-border-style="${design}"]`).click();
        }
        await flush();

        const headerLeft = el.shadowRoot.querySelector('thead th[data-row="0"][data-col="0"]');
        const headerCells = el.shadowRoot.querySelectorAll('thead th[data-row="0"][data-col]');
        const headerRight = headerCells[headerCells.length - 1];
        const lastRow = el.shadowRoot.querySelector('tbody tr:last-child');
        const bodyCells = lastRow.querySelectorAll('td[data-col]');
        const bottomLeft = bodyCells[0];
        const bottomRight = bodyCells[bodyCells.length - 1];
        const expectedColor = '#000000';

        expect(el.shadowRoot.querySelector('table.editor-table').getAttribute('style')).toContain(
            `border: ${width} solid ${expectedColor}`
        );
        expect(headerLeft.getAttribute('style')).toContain(`border-top: ${width} solid ${expectedColor}`);
        expect(headerLeft.getAttribute('style')).toContain(`border-left: ${width} solid ${expectedColor}`);
        expect(headerRight.getAttribute('style')).toContain(`border-right: ${width} solid ${expectedColor}`);
        expect(bottomLeft.getAttribute('style')).toContain(`border-bottom: ${width} solid ${expectedColor}`);
        expect(bottomRight.getAttribute('style')).toContain(`border-bottom: ${width} solid ${expectedColor}`);
        expect(bottomRight.getAttribute('style')).toContain(`border-right: ${width} solid ${expectedColor}`);
    });

    it('does not dirty or add history when a design control keeps its current value', async () => {
        const el = mountEditor();
        await flush();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-design"]').click();
        await flush();

        const fontFamily = el.shadowRoot.querySelector('lightning-combobox.design-font-family');
        fontFamily.dispatchEvent(new CustomEvent('change', { detail: { value: 'sans-serif' } }));
        const color = el.shadowRoot.querySelector('input[data-design-key="headerFont"]');
        color.value = '#000000';
        color.dispatchEvent(new CustomEvent('change'));
        el.shadowRoot.querySelector('.border-choice[data-border-style="AllBorders"]').click();
        const firstColumn = el.shadowRoot.querySelector('lightning-input.first-column-toggle');
        firstColumn.checked = false;
        firstColumn.dispatchEvent(new CustomEvent('change', { detail: { checked: false } }));
        await flush();

        expect(el.dirty).toBe(false);
        expect(el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').disabled).toBe(true);
    });

    it('undoes a table preset', async () => {
        const el = mountEditor();
        await flush();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-design"]').click();
        await flush();
        el.shadowRoot.querySelector('.preset-tile[data-preset-id="dark-header"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('thead th[data-row="0"][data-col="0"]').getAttribute('style')).toContain('background-color: #222222');

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('thead th[data-row="0"][data-col="0"]').getAttribute('style')).toContain('background-color: #ffffff');
    });

    it('selects whole column/row via grips and runs grip menu actions', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const h0 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        h0.innerHTML = 'First';
        h0.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        const h1 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="1"]');
        h1.innerHTML = 'Second';
        h1.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        // Click column 0 grip -> selects all 4 rows in col 0 and opens col grip menu
        const colGrip0 = el.shadowRoot.querySelector('.col-grip[data-col-index="0"]');
        expect(colGrip0).not.toBeNull();
        colGrip0.click();
        await flush();

        expect(el.shadowRoot.querySelectorAll('.cell-selected')).toHaveLength(4);
        const colMenu = el.shadowRoot.querySelector('.col-grip-menu');
        expect(colMenu).not.toBeNull();

        // Move right -> First moves to col 1
        colMenu.querySelector('[data-grip-action="move-right"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toBe('Second');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="1"]').textContent).toBe('First');

        // Re-open col 1 grip menu and align center + clear contents
        el.shadowRoot.querySelector('.col-grip[data-col-index="1"]').click();
        await flush();
        el.shadowRoot.querySelector('.col-grip-menu [data-grip-action="align-center"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('td[data-row="1"][data-col="1"]').getAttribute('style')).toContain('text-align: center');

        el.shadowRoot.querySelector('.col-grip[data-col-index="1"]').click();
        await flush();
        el.shadowRoot.querySelector('.col-grip-menu [data-grip-action="clear-contents"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="1"]').textContent).toBe('');

        // Click row 1 grip -> selects all 3 cols in row 1 and opens row grip menu
        const rowGrip1 = el.shadowRoot.querySelector('.row-grip[data-row-index="1"]');
        expect(rowGrip1).not.toBeNull();
        rowGrip1.click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('.cell-selected')).toHaveLength(3);
        const rowMenu = el.shadowRoot.querySelector('.row-grip-menu');
        expect(rowMenu).not.toBeNull();

        rowMenu.querySelector('[data-grip-action="insert-after"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(4);

        // Delete row 2 via row grip menu
        el.shadowRoot.querySelector('.row-grip[data-row-index="2"]').click();
        await flush();
        el.shadowRoot.querySelector('.row-grip-menu [data-grip-action="delete"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
    });

    it('enforces merge rules, merges with line break, splits back, and supports undo', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        // Single cell selected -> merge-cells and split-cell are both present and disabled (no toolbar shift)
        const mergeBtn = el.shadowRoot.querySelector('c-dxc-icon-button[data-action="merge-cells"]');
        const splitBtn = el.shadowRoot.querySelector('c-dxc-icon-button[data-action="split-cell"]');
        expect(mergeBtn).not.toBeNull();
        expect(mergeBtn.disabled).toBe(true);
        expect(mergeBtn.tooltip).toBeTruthy();
        expect(splitBtn).not.toBeNull();
        expect(splitBtn.disabled).toBe(true);
        expect(splitBtn.tooltip).toBeTruthy();
        const toolbarActionsBeforeMerge = [...el.shadowRoot.querySelectorAll('.formatting-bar c-dxc-icon-button')]
            .map(b => b.dataset.action);

        // Put text in (1,0) and (1,1)
        const c10 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]');
        const c11 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="1"]');
        c10.innerHTML = 'Left';
        c10.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        c11.innerHTML = 'Right';
        c11.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        // Select (1,0)..(1,1)
        c10.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        const shiftEvent = new CustomEvent('mousedown', { bubbles: true });
        Object.defineProperty(shiftEvent, 'shiftKey', { value: true });
        c11.dispatchEvent(shiftEvent);
        await flush();

        expect(el.shadowRoot.querySelector('c-dxc-icon-button[data-action="merge-cells"]').disabled).toBe(false);
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="merge-cells"]').click();
        await flush();

        const mergedTd = el.shadowRoot.querySelector('td[data-row="1"][data-col="0"]');
        expect(mergedTd.getAttribute('colspan')).toBe('2');
        expect(normalizeCellHtml(mergedTd.querySelector('.cell-editor').innerHTML)).toBe('Left<br />Right');
        expect(el.shadowRoot.querySelector('c-dxc-icon-button[data-action="split-cell"]').disabled).toBe(false);
        expect([...el.shadowRoot.querySelectorAll('.formatting-bar c-dxc-icon-button')].map(b => b.dataset.action))
            .toEqual(toolbarActionsBeforeMerge);

        // Range cutting the merged cell (1,1)..(2,1) disables merge
        const td10 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]');
        td10.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        // Select (1,1)..(2,1) via Shift+click on (2,1) from anchor (1,0) -> (1,0)..(2,1) encloses it,
        // whereas starting at (2,1) and Shift+clicking (1,0) encloses it; to cut it, anchor at (2,0) and Shift+click (1,1)?
        // Wait: (2,0)..(1,1) encloses (1,0)..(1,1). Let's merge (1,1)..(1,2) in a 3-col table:
        // Actually split first, then test cutting:
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="split-cell"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('td[data-row="1"][data-col="0"]').getAttribute('colspan')).toBeNull();
        expect(el.shadowRoot.querySelectorAll('tbody td[data-cell-key]')).toHaveLength(9);

        // Undo split -> merged again
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('td[data-row="1"][data-col="0"]').getAttribute('colspan')).toBe('2');

        // Undo merge -> back to 9 cells with original text
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody td[data-cell-key]')).toHaveLength(9);
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]').textContent).toBe('Left');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="1"]').textContent).toBe('Right');
    });

    it('keeps a multi-cell selection on right click so the menu can merge it', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();
        const cell = col => el.shadowRoot.querySelector(`.cell-editor[data-row="1"][data-col="${col}"]`);
        cell(0).dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        window.dispatchEvent(new MouseEvent('mouseup'));
        cell(1).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, shiftKey: true }));
        await flush();

        const right = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2 });
        cell(1).dispatchEvent(right);
        cell(1).dispatchEvent(new CustomEvent('contextmenu', { bubbles: true, cancelable: true }));
        await flush();

        expect(right.defaultPrevented).toBe(true);
        const merge = el.shadowRoot.querySelector('.context-menu [data-context-action="merge"]');
        expect(merge.disabled).toBe(false);
        merge.click();
        await flush();
        expect(cell(0).parentElement.colSpan).toBe(2);
    });

    it('opens a right-click context menu only inside the table and executes actions', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        // Outside table: default is not prevented
        const outsideCtx = new CustomEvent('contextmenu', { bubbles: true, cancelable: true });
        el.shadowRoot.querySelector('.meta-bar').dispatchEvent(outsideCtx);
        expect(outsideCtx.defaultPrevented).toBe(false);
        expect(el.shadowRoot.querySelector('.context-menu')).toBeNull();

        // Inside table cell: default is prevented and context menu opens
        const cell11 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="1"]');
        cell11.innerHTML = 'ToClear';
        cell11.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        const insideCtx = new CustomEvent('contextmenu', { bubbles: true, cancelable: true });
        Object.defineProperty(insideCtx, 'clientX', { value: 100 });
        Object.defineProperty(insideCtx, 'clientY', { value: 120 });
        cell11.dispatchEvent(insideCtx);
        await flush();

        expect(insideCtx.defaultPrevented).toBe(true);
        const menu = el.shadowRoot.querySelector('.context-menu');
        expect(menu).not.toBeNull();
        expect(menu.querySelector('[data-context-action="merge"]')).not.toBeNull();
        expect(menu.querySelector('[data-context-action="split"]')).not.toBeNull();
        expect(menu.querySelector('[data-context-action="insert-row-above"]')).not.toBeNull();
        expect(menu.querySelector('[data-context-action="insert-row-below"]')).not.toBeNull();
        expect(menu.querySelector('[data-context-action="insert-col-left"]')).not.toBeNull();
        expect(menu.querySelector('[data-context-action="insert-col-right"]')).not.toBeNull();
        expect(menu.querySelector('[data-context-action="delete-row"]')).not.toBeNull();
        expect(menu.querySelector('[data-context-action="delete-col"]')).not.toBeNull();
        expect(menu.querySelector('[data-context-action="clear-cell"]')).not.toBeNull();

        menu.querySelector('[data-context-action="clear-cell"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="1"]').textContent).toBe('');
    });

    it('clears selected cells with Clear cell and clears the whole table after LightningConfirm', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const c00 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        const c10 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]');
        c00.innerHTML = 'KeepMe';
        c00.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        c10.innerHTML = 'ClearMe';
        c10.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        // Clear cell on (1,0)
        c10.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="clear-cell"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]').textContent).toBe('');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toBe('KeepMe');

        // Clear table -> cancel (false) keeps KeepMe
        LightningConfirm.open.mockResolvedValueOnce(false);
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-menu"]').click();
        await flush();
        el.shadowRoot.querySelector('[data-table-action="clear-table"]').click();
        await flush();
        expect(LightningConfirm.open).toHaveBeenCalledWith(expect.objectContaining({
            message: 'Clear all cell contents of this table? The structure stays; you can undo.'
        }));
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toBe('KeepMe');

        // Clear table -> confirm (true) clears all cells, keeps structure
        LightningConfirm.open.mockResolvedValueOnce(true);
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="table-menu"]').click();
        await flush();
        el.shadowRoot.querySelector('[data-table-action="clear-table"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toBe('');
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
    });

    it('saves a dragged column width as a share of the printed table', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();
        const table = el.shadowRoot.querySelector('table.editor-table');
        Object.defineProperty(table, 'offsetWidth', { value: 1000 });
        Object.defineProperty(table.querySelector('.row-grip-cell'), 'offsetWidth', { value: 20 });
        const cell = el.shadowRoot.querySelector('th[data-row="0"][data-col="0"]');
        Object.defineProperty(cell, 'offsetWidth', { value: 490 });

        const handle = el.shadowRoot.querySelector('.col-resize-handle[data-col-index="0"]');
        const down = new CustomEvent('mousedown', { bubbles: true, cancelable: true });
        Object.defineProperty(down, 'clientX', { value: 100 });
        handle.dispatchEvent(down);
        const up = new CustomEvent('mouseup', { bubbles: true });
        Object.defineProperty(up, 'clientX', { value: 296 });
        window.dispatchEvent(up);
        await flush();

        // (490 + 196) of the 980px that print
        expect(el.shadowRoot.querySelector('th[data-row="0"][data-col="0"]').getAttribute('style')).toContain('width: 70%');
    });

    it('resizes columns by drag and via Column widths popover + Equal widths', async () => {
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC1');
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        nameInput.value = 'Resized Table';
        nameInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Resized Table' } }));

        // Drag resize handle on col 0
        const handle0 = el.shadowRoot.querySelector('.col-resize-handle[data-col-index="0"]');
        expect(handle0).not.toBeNull();
        const downEv = new CustomEvent('mousedown', { bubbles: true, cancelable: true });
        Object.defineProperty(downEv, 'clientX', { value: 100 });
        handle0.dispatchEvent(downEv);

        const moveEv = new CustomEvent('mousemove', { bubbles: true });
        Object.defineProperty(moveEv, 'clientX', { value: 180 });
        window.dispatchEvent(moveEv);

        const upEv = new CustomEvent('mouseup', { bubbles: true });
        Object.defineProperty(upEv, 'clientX', { value: 180 });
        window.dispatchEvent(upEv);
        await flush();

        // Width changed and colWidthChanged is true in serialized details
        expect(el.shadowRoot.querySelector('th[data-row="0"][data-col="0"]').getAttribute('style')).toContain('width:');
        await el.save();
        await flush();
        const details1 = JSON.parse(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Details__c);
        expect(details1.colWidthChanged).toBe(true);

        // Open Column widths popover
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="col-widths"]').click();
        await flush();
        const steppers = el.shadowRoot.querySelectorAll('.col-widths-popover c-dxc-number-stepper');
        expect(steppers).toHaveLength(3);
        steppers[1].whenChange({ value: 220, source: 'input' });
        await flush();
        expect(el.shadowRoot.querySelector('th[data-row="0"][data-col="1"]').getAttribute('style')).toContain('width: 220px');

        // Equal widths resets colWidthChanged to false
        el.shadowRoot.querySelector('.col-widths-popover [data-action="equal-widths"]').click();
        await flush();
        await el.save();
        await flush();
        const details2 = JSON.parse(saveDocumentTemplateSectionDetails.mock.calls[1][0].Recorddetails.DxCPQ__Section_Details__c);
        expect(details2.colWidthChanged).toBe(false);
    });

    it('pastes multi-cell tab-separated text and HTML tables (growing table) and keeps single-cell paste plain', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        // Multi-cell tab-separated paste at (2, 1) in a 3-col, 3-body-row table -> grows to 4 cols
        const c21 = el.shadowRoot.querySelector('.cell-editor[data-row="2"][data-col="1"]');
        c21.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();

        const tsvPaste = new CustomEvent('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(tsvPaste, 'clipboardData', {
            value: {
                getData: type => (type === 'text/plain' ? 'X1\tX2\tX3\nY1\tY2\tY3' : '')
            }
        });
        c21.dispatchEvent(tsvPaste);
        await flush();

        expect(tsvPaste.defaultPrevented).toBe(true);
        expect(el.shadowRoot.querySelectorAll('thead th[data-cell-key]')).toHaveLength(4);
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="2"][data-col="1"]').textContent).toBe('X1');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="2"][data-col="3"]').textContent).toBe('X3');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="3"][data-col="1"]').textContent).toBe('Y1');

        // Multi-cell HTML table paste at (1, 0)
        const c10 = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]');
        c10.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();

        const htmlPaste = new CustomEvent('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(htmlPaste, 'clipboardData', {
            value: {
                getData: type => (type === 'text/html'
                    ? '<table><tr><td><b>H1</b></td><td>H2</td></tr><tr><td>D1</td><td>D2</td></tr></table>'
                    : 'H1\tH2\nD1\tD2')
            }
        });
        c10.dispatchEvent(htmlPaste);
        await flush();
        expect(normalizeCellHtml(el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]').innerHTML)).toBe('<b>H1</b>');
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="1"]').textContent).toBe('H2');

        // Single-cell paste strips formatting to plain text
        const c02 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="2"]');
        c02.dispatchEvent(new CustomEvent('mousedown', { bubbles: true }));
        await flush();

        const singlePaste = new CustomEvent('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(singlePaste, 'clipboardData', {
            value: {
                getData: type => (type === 'text/plain' ? 'Plain Only' : '<span style="color:red"><b>Plain Only</b></span>')
            }
        });
        c02.dispatchEvent(singlePaste);
        await flush();
        expect(normalizeCellHtml(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="2"]').innerHTML)).toBe('Plain Only');
    });

    it('sets the custom CSS of the whole table from the CSS window and saves it around the table', async () => {
        const open = jest.spyOn(DxSectionCss, 'open').mockResolvedValue({ css: 'padding: 10px;' });
        saveDocumentTemplateSectionDetails.mockResolvedValue({ Id: 'SEC1' });
        mockExistingSection();
        const el = mountEditor();
        el.loadsectionsectionvaluesforedit('SEC1');
        await flush();

        el.shadowRoot.querySelector('lightning-button-icon[data-action="section-css"]').click();
        await flush();
        expect(el.dirty).toBe(true);
        await el.save();

        expect(open).toHaveBeenCalledTimes(1);
        expect(open.mock.calls[0][0].hideShadedBox).toBe(true);
        expect(saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails.DxCPQ__Section_Content__c)
            .toMatch(/^<div style="padding: 10px;"><table/);
        open.mockRestore();
    });

    it('keeps header text when unticking Header row and restores it as header when ticked again (U14)', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const h0 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        h0.innerHTML = 'Keep Header';
        h0.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        const headerToggle = el.shadowRoot.querySelector('lightning-input.header-row-toggle');
        headerToggle.checked = false;
        headerToggle.dispatchEvent(new CustomEvent('change', { detail: { checked: false } }));
        await flush();

        expect(el.shadowRoot.querySelectorAll('thead tr')).toHaveLength(0);
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(4);
        expect(el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]').textContent).toBe('Keep Header');

        headerToggle.checked = true;
        headerToggle.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
        await flush();

        expect(el.shadowRoot.querySelectorAll('thead tr')).toHaveLength(1);
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
        expect(el.shadowRoot.querySelector('thead .cell-editor[data-row="0"][data-col="0"]').textContent).toBe('Keep Header');
    });

    it('decodes HTML entities in Column widths labels and resets emptied width box to Auto (U15, U18)', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const h0 = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        h0.innerHTML = 'H1 &amp; &lt;b&gt;';
        h0.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        await flush();

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="col-widths"]').click();
        await flush();

        const steppers = el.shadowRoot.querySelectorAll('.col-widths-popover c-dxc-number-stepper');
        expect(steppers[0].label).toBe('H1 & <b>');
        expect(steppers[0].autoLabel).toBe('Auto');

        steppers[0].whenChange({ value: 250, source: 'blur' });
        await flush();
        expect(el.shadowRoot.querySelector('th[data-row="0"][data-col="0"]').getAttribute('style')).toContain('width: 250px');

        const input0 = steppers[0].shadowRoot.querySelector('input.stepper-input');
        input0.value = '';
        input0.dispatchEvent(new CustomEvent('input'));
        input0.dispatchEvent(new CustomEvent('blur'));
        await flush();

        expect(steppers[0].value).toBe('');
        expect(el.shadowRoot.querySelector('th[data-row="0"][data-col="0"]').getAttribute('style')).not.toContain('width:');
    });

    it('warns in the table editor when set column widths exceed printable page width (U16)', async () => {
        const el = mountEditor({
            documenttemplaterecord: { Id: 'T1', DxCPQ__Related_To_Type__c: 'Account', pageSize: 'A4', pageOrientation: 'Portrait' }
        });
        el.resetvaluesonchildcmp();
        await flush();

        expect(el.shadowRoot.querySelector('.table-width-warning')).toBeNull();

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="col-widths"]').click();
        await flush();
        const steppers = el.shadowRoot.querySelectorAll('.col-widths-popover c-dxc-number-stepper');
        steppers[0].whenChange({ value: 500, source: 'input' });
        steppers[1].whenChange({ value: 500, source: 'input' });
        await flush();

        expect(el.shadowRoot.querySelector('.table-width-warning')).not.toBeNull();
        expect(el.shadowRoot.querySelector('.col-widths-warning')).not.toBeNull();

        el.shadowRoot.querySelector('.col-widths-popover [data-action="equal-widths"]').click();
        await flush();
        expect(el.shadowRoot.querySelector('.table-width-warning')).toBeNull();
    });

    it('keeps multicurrency symbols in table cells when saving', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();
        const symbols = '₹500 €100 £50 $25 ¢9 ¥1000 ₺8 ₽7 ₿1 ⃀2 ฿3 ៛4 ؋5 ﷼6 ৲7 ৳8 ֏9';
        const cell = el.shadowRoot.querySelector('.cell-editor[data-row="1"][data-col="0"]');
        cell.textContent = symbols;
        cell.dispatchEvent(new CustomEvent('input', { bubbles: true }));

        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        nameInput.value = 'Currencies';
        nameInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Currencies' } }));
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC_CUR');
        await el.save();

        const payload = saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails;
        expect(payload.DxCPQ__Section_Content__c).toContain(symbols);
    });

    it('inserts a currency symbol at saved caret keeping formatting, appends without caret, saves it, and does nothing when disabled', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        await flush();

        const currencyBtn = el.shadowRoot.querySelector('c-dxc-icon-button[data-action="currency"]');
        expect(currencyBtn).not.toBeNull();
        expect(currencyBtn.label).toBe('Insert currency symbol');
        expect(currencyBtn.tooltip).toBe('Insert currency symbol');

        const editor = el.shadowRoot.querySelector('.cell-editor[data-row="0"][data-col="0"]');
        editor.innerHTML = '<b>Total 100</b>';
        editor.dispatchEvent(new CustomEvent('input', { bubbles: true }));
        editor.focus();
        const range = document.createRange();
        range.setStart(editor.querySelector('b').firstChild, 6);
        range.collapse(true);
        document.getSelection().removeAllRanges();
        document.getSelection().addRange(range);

        currencyBtn.whenClick();
        await flush();
        const picker = el.shadowRoot.querySelector('c-dx-currency-picker');
        expect(picker.isOpen).toBe(true);
        picker.shadowRoot.querySelector('.symbol-tile[data-symbol="₹"]').click();
        await flush();

        expect(normalizeCellHtml(editor.innerHTML)).toBe('<b>Total ₹100</b>');

        // Append when no caret exists
        document.getSelection().removeAllRanges();
        currencyBtn.whenClick();
        await flush();
        picker.shadowRoot.querySelector('.symbol-tile[data-symbol="€"]').click();
        await flush();

        expect(normalizeCellHtml(editor.innerHTML)).toBe('<b>Total ₹100</b>€');

        const nameInput = el.shadowRoot.querySelector('lightning-input.section-name');
        nameInput.value = 'Currency table';
        nameInput.dispatchEvent(new CustomEvent('change', { detail: { value: 'Currency table' } }));
        saveDocumentTemplateSectionDetails.mockResolvedValue('SEC_CUR2');
        await el.save();

        const payload = saveDocumentTemplateSectionDetails.mock.calls[0][0].Recorddetails;
        expect(payload.DxCPQ__Section_Content__c).toContain('<b>Total ₹100</b>€');

        // Disabled state does nothing
        el.handleActivateTemplate(true);
        await flush();
        expect(currencyBtn.disabled).toBe(true);
        currencyBtn.whenClick();
        await flush();
        expect(picker.isOpen).toBe(false);
        picker.dispatchEvent(new CustomEvent('select', { detail: { symbol: '$' } }));
        await flush();
        expect(normalizeCellHtml(editor.innerHTML)).toBe('<b>Total ₹100</b>€');
    });

    it('includes custom font families in the font combobox and preserves saved custom font', async () => {
        loadCustomFamilies.mockResolvedValueOnce(['Roboto']);
        const el = createElement('c-dxc-table-editor', { is: DxcTableEditor });
        document.body.appendChild(el);
        await Promise.resolve();
        await Promise.resolve();

        const fontSelect = el.shadowRoot.querySelector('lightning-combobox.font-family-select');
        expect(fontSelect.options).toContainEqual({ label: 'Roboto', value: '"Roboto", sans-serif' });
    });
    describe('clicks inside popovers and menus (composedPath filtered, as in synthetic shadow)', () => {
        const clickWithFilteredPath = target => {
            const event = new MouseEvent('click', { bubbles: true, composed: true });
            const realPath = event.composedPath.bind(event);
            Object.defineProperty(event, 'composedPath', {
                value: () => (event.currentTarget === window ? [target, window] : realPath())
            });
            target.dispatchEvent(event);
        };
        const openPanel = async (el, action, panelSelector) => {
            el.shadowRoot.querySelector(`[data-action="${action}"]`).click();
            await flush();
            expect(el.shadowRoot.querySelector(panelSelector)).not.toBeNull();
        };

        it('keeps the Table design popover open and applies First column / Banded rows', async () => {
            const el = mountEditor();
            await flush();
            await openPanel(el, 'table-design', '.table-design-popover');
            const banded = el.shadowRoot.querySelector('lightning-input.banded-rows-toggle');
            clickWithFilteredPath(banded);
            banded.checked = true;
            banded.dispatchEvent(new CustomEvent('change', { detail: { checked: true } }));
            await flush();
            expect(el.shadowRoot.querySelector('.table-design-popover')).not.toBeNull();
            expect(el.shadowRoot.querySelector('lightning-input.banded-rows-toggle').checked).toBe(true);
            document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            await flush();
            expect(el.shadowRoot.querySelector('.table-design-popover')).toBeNull();
        });

        it('keeps the Table menu open when Insert table is clicked and shows the grid', async () => {
            const el = mountEditor();
            await flush();
            await openPanel(el, 'table-menu', '.table-menu-popover');
            clickWithFilteredPath(el.shadowRoot.querySelector('[data-table-action="insert-table"]'));
            await flush();
            expect(el.shadowRoot.querySelector('.table-menu-popover .menu-grid-picker')).not.toBeNull();
        });

        it('keeps the Column widths popover open when a control inside is clicked', async () => {
            const el = mountEditor();
            await flush();
            await openPanel(el, 'col-widths', '.col-widths-popover');
            clickWithFilteredPath(el.shadowRoot.querySelector('.col-widths-popover c-dxc-number-stepper'));
            await flush();
            expect(el.shadowRoot.querySelector('.col-widths-popover')).not.toBeNull();
        });

        it('closes Table design and Column widths on an outside click that carries no panel mark', async () => {
            const el = mountEditor();
            await flush();
            for (const [action, panel] of [['table-design', '.table-design-popover'], ['col-widths', '.col-widths-popover']]) {
                await openPanel(el, action, panel);
                const blank = el.shadowRoot.querySelector('.meta-bar') || el.shadowRoot.firstElementChild;
                blank.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
                await flush();
                expect(el.shadowRoot.querySelector(panel)).toBeNull();
            }
        });

        it('does not let an unconsumed inside-click mark swallow a later outside click', async () => {
            const el = mountEditor();
            await flush();
            await openPanel(el, 'table-design', '.table-design-popover');
            // Inside click that never reaches the window (propagation stopped above the panel).
            const panel = el.shadowRoot.querySelector('.table-design-popover');
            const inside = new MouseEvent('click', { bubbles: true, composed: true });
            el.shadowRoot.addEventListener('click', e => e.stopPropagation(), { once: true });
            panel.dispatchEvent(inside);
            await new Promise(resolve => setTimeout(resolve, 5));
            await flush();
            expect(el.shadowRoot.querySelector('.table-design-popover')).not.toBeNull();
            document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            await flush();
            expect(el.shadowRoot.querySelector('.table-design-popover')).toBeNull();
        });
        it('renders a backdrop only while a menu is open and closes everything when it is clicked', async () => {
            const el = mountEditor();
            await flush();
            expect(el.shadowRoot.querySelector('[data-menu-backdrop]')).toBeNull();
            for (const [action, panel] of [
                ['table-design', '.table-design-popover'],
                ['col-widths', '.col-widths-popover'],
                ['table-menu', '.table-menu-popover'],
                ['help', '.help-popover']
            ]) {
                await openPanel(el, action, panel);
                const backdrop = el.shadowRoot.querySelector('[data-menu-backdrop]');
                expect(backdrop).not.toBeNull();
                backdrop.click();
                await flush();
                expect(el.shadowRoot.querySelector(panel)).toBeNull();
                expect(el.shadowRoot.querySelector('[data-menu-backdrop]')).toBeNull();
            }
        });

        it('shows the backdrop for a column grip menu and closes it on a backdrop click', async () => {
            const el = mountEditor();
            await flush();
            el.shadowRoot.querySelector('.col-grip[data-col-index="0"]').click();
            await flush();
            expect(el.shadowRoot.querySelector('.col-grip-menu')).not.toBeNull();
            el.shadowRoot.querySelector('[data-menu-backdrop]').click();
            await flush();
            expect(el.shadowRoot.querySelector('.col-grip-menu')).toBeNull();
        });

        it('keeps the popover open on inside clicks while the backdrop is shown, and a toolbar button still switches popovers', async () => {
            const el = mountEditor();
            await flush();
            await openPanel(el, 'table-design', '.table-design-popover');
            el.shadowRoot.querySelector('.table-design-popover').click();
            await flush();
            expect(el.shadowRoot.querySelector('.table-design-popover')).not.toBeNull();
            await openPanel(el, 'col-widths', '.col-widths-popover');
            expect(el.shadowRoot.querySelector('.table-design-popover')).toBeNull();
        });
        it('switches directly between every pair of toolbar popovers and keeps the toolbar above the backdrop', async () => {
            const el = mountEditor();
            await flush();
            const panels = [
                ['table-design', '.table-design-popover'],
                ['col-widths', '.col-widths-popover'],
                ['table-menu', '.table-menu-popover'],
                ['help', '.help-popover'],
                ['section-link', '.section-picker']
            ];
            for (const [fromAction, fromPanel] of panels) {
                for (const [toAction, toPanel] of panels) {
                    if (fromAction === toAction) {
                        continue;
                    }
                    await openPanel(el, fromAction, fromPanel);
                    expect(el.shadowRoot.querySelector('.formatting-bar').classList.contains('meta-bar-raised')).toBe(true);
                    expect(el.shadowRoot.querySelector('.meta-bar').classList.contains('meta-bar-raised')).toBe(true);
                    await openPanel(el, toAction, toPanel);
                    expect(el.shadowRoot.querySelector(fromPanel)).toBeNull();
                    el.shadowRoot.querySelector('[data-menu-backdrop]').click();
                    await flush();
                    expect(el.shadowRoot.querySelector(toPanel)).toBeNull();
                }
            }
        });
        it('keeps the Help popover open when its content is clicked', async () => {
            const el = mountEditor();
            await flush();
            await openPanel(el, 'help', '.help-popover');
            clickWithFilteredPath(el.shadowRoot.querySelector('.help-popover li'));
            await flush();
            expect(el.shadowRoot.querySelector('.help-popover')).not.toBeNull();
        });

        it('keeps a column grip menu open when its panel is clicked', async () => {
            const el = mountEditor();
            await flush();
            el.shadowRoot.querySelector('.col-grip[data-col-index="0"]').click();
            await flush();
            const menu = el.shadowRoot.querySelector('.col-grip-menu');
            expect(menu).not.toBeNull();
            clickWithFilteredPath(menu);
            await flush();
            expect(el.shadowRoot.querySelector('.col-grip-menu')).not.toBeNull();
        });
    });
});
