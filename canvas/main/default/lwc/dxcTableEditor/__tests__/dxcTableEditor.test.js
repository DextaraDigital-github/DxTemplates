/* eslint-disable @lwc/lwc/no-inner-html -- the tests must read and write the editable cells' HTML, which is the data this editor stores */
import { createElement } from 'lwc';
import DxcTableEditor from 'c/dxcTableEditor';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import saveDocumentTemplateSectionDetails from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails';
import mergedHeaderBody from './fixtures/merged-header-body.json';
import { parseTable, serializeTable, History, stripScopeAttributes } from '../tableModel';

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

const flush = () => Promise.resolve().then(() => Promise.resolve());

function mountEditor(props = {}) {
    const el = createElement('c-dxc-table-editor', { is: DxcTableEditor });
    Object.assign(el, {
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

    it('starts a new section from a 3x3 table with header row on', async () => {
        const el = mountEditor();
        el.resetvaluesonchildcmp();
        el.assignDocTempId('T1');
        await flush();

        expect(el.dirty).toBe(false);
        expect(el.shadowRoot.querySelectorAll('thead th[data-cell-key]')).toHaveLength(3);
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
        expect(el.shadowRoot.querySelectorAll('tbody td[data-cell-key]')).toHaveLength(9);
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

    it('calls document.execCommand for character formatting actions', async () => {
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
        document.execCommand = jest.fn(cmd => {
            if (cmd === 'bold') {
                const active = el.shadowRoot.querySelector(targetSelector);
                active.innerHTML = `<b>${active.textContent}</b>`;
            }
            return true;
        });
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="bold"]').click();
        await flush();
        expect(stripScopeAttributes(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        // Step 3: Insert row below -> new row appears and cell keeps '<b>: Test value 99</b>'
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="insert-row-below"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
        expect(stripScopeAttributes(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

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
        expect(stripScopeAttributes(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        // Redo 1: new row back, cell still has bold text
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="redo"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(3);
        expect(stripScopeAttributes(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        // Undo twice more: first removes new row, second reverts bold back to ': Test value 99'
        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(el.shadowRoot.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(stripScopeAttributes(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe('<b>: Test value 99</b>');

        el.shadowRoot.querySelector('c-dxc-icon-button[data-action="undo"]').click();
        await flush();
        expect(stripScopeAttributes(el.shadowRoot.querySelector(targetSelector).innerHTML)).toBe(': Test value 99');
    });

    it('updates anchorCell on focusin and flushes unsynced DOM html before structural commits', async () => {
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
        expect(stripScopeAttributes(el.shadowRoot.querySelector('.cell-editor[data-row="2"][data-col="1"]').innerHTML)).toBe('<b>Focused Value</b>');
    });
});
