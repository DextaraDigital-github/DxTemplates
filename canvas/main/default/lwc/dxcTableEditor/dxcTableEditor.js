import { LightningElement, api } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import saveDocumentTemplateSectionDetails from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails';
import {
    History,
    parseTable,
    serializeTable,
    newTable,
    setCellHtml,
    setCellStyle,
    insertRow,
    insertColumn,
    deleteRow,
    deleteColumn,
    setHeaderRow,
    setSerialNumbers,
    normalizeCellHtml
} from './tableModel';

const TYPING_BURST_MS = 600;
const COMMIT_WINDOW_MS = 200;
const MAX_COMMITS_PER_WINDOW = 20;

function normalizeHexColor(color, fallback = '') {
    const raw = String(color || '').trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(raw)) {
        return raw;
    }
    const shortHex = raw.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
    if (shortHex) {
        return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`;
    }
    const rgb = raw.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
    if (rgb) {
        const hex = [rgb[1], rgb[2], rgb[3]]
            .map(n => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0'))
            .join('');
        return `#${hex}`;
    }
    return fallback;
}

const FONT_FAMILY_OPTIONS = [
    { label: 'Verdana', value: 'Verdana, sans-serif' },
    { label: 'Sans-serif', value: 'sans-serif' },
    { label: 'Serif', value: 'serif' },
    { label: 'Courier', value: 'courier, monospace' },
    { label: 'Arial', value: 'Arial, sans-serif' },
    { label: 'Georgia', value: 'Georgia, serif' }
];

const FONT_SIZE_OPTIONS = [
    { label: '10px', value: '10px' },
    { label: '12px', value: '12px' },
    { label: '14px', value: '14px' },
    { label: '16px', value: '16px' },
    { label: '18px', value: '18px' },
    { label: '20px', value: '20px' },
    { label: '24px', value: '24px' }
];

function computeSerialNumberWidth(fontSize) {
    return `${Math.ceil((parseFloat(fontSize) || 12) * 0.62 * 4) + 12}px`;
}

function buildCellStyle(cell, row, model, colWidth) {
    const t = model.table;
    const s = cell.style || {};
    const parts = [];
    const fontFamily = s.fontFamily || t.fontFamily;
    if (fontFamily) {
        parts.push(`font-family: ${fontFamily}`);
    }
    const fontSize = s.fontSize || t.fontSize || '12px';
    parts.push(`font-size: ${fontSize}`);
    const color = s.color || (row.header ? t.headerFont : t.bodyFont) || '#000000';
    parts.push(`color: ${color}`);
    const bg = s.fill || (row.header ? t.headBackground : t.bodyBackground) || '#ffffff';
    parts.push(`background-color: ${bg}`);

    const borderColor = t.borderColor || '#000000';
    if (t.borders === 'AllBorders' || t.borders === 'ThickOutsideAllBorders') {
        parts.push(`border: 1px solid ${borderColor}`);
    } else if (t.borders === 'NoBorders' || t.borders === 'OutsideBorders' || t.borders === 'ThickOutsideBorders') {
        parts.push('border: none');
    }

    if (s.align) {
        parts.push(`text-align: ${s.align}`);
    }
    const valign = s.valign || (row.header ? 'middle' : 'top');
    parts.push(`vertical-align: ${valign}`);
    if (s.bold) {
        parts.push('font-weight: bold');
    }
    if (s.italic) {
        parts.push('font-style: italic');
    }
    if (s.underline && s.strike) {
        parts.push('text-decoration: underline line-through');
    } else if (s.underline) {
        parts.push('text-decoration: underline');
    } else if (s.strike) {
        parts.push('text-decoration: line-through');
    }
    if (colWidth && (cell.colspan || 1) === 1) {
        parts.push(`width: ${colWidth}`);
    }
    return `${parts.join('; ')};`;
}

export default class DxcTableEditor extends LightningElement {
    @api sectionrecordid;
    @api documenttemplaterecordid;
    @api documenttemplaterecord;
    @api selectedObjectName;
    @api rowcount;
    @api sectiontype = 'Table';
    @api hideVisibilityFilter = false;
    @api hideActionButtons = false;

    sectionName = '';
    model = newTable(3, 3);
    history = new History(this.model);
    loading = false;
    isDisabled = false;
    _dirty = false;
    _currentRecordId = '';
    _templateId = '';
    _visibilityRuleId = '';
    _resizedImagesData = '';

    anchorCell = { row: 0, col: 0 };
    selectedRange = { startRow: 0, startCol: 0, endRow: 0, endCol: 0 };
    _isDragging = false;
    _suppressNextFocusIn = false;
    _writtenHtml = new WeakMap();
    _forceSyncCellHtml = false;
    _typingTimer;
    _pendingFocusCell = null;
    _commitWindowStart = 0;
    _commitWindowCount = 0;
    _commitLoopHalted = false;

    fontFamilyOptions = FONT_FAMILY_OPTIONS;
    fontSizeOptions = FONT_SIZE_OPTIONS;

    connectedCallback() {
        this._onWindowMouseUp = () => {
            this._isDragging = false;
            this._suppressNextFocusIn = false;
        };
        window.addEventListener('mouseup', this._onWindowMouseUp);
    }

    disconnectedCallback() {
        if (this._onWindowMouseUp) {
            window.removeEventListener('mouseup', this._onWindowMouseUp);
        }
        this.clearTypingTimer();
    }

    renderedCallback() {
        const htmlByKey = new Map();
        this.model.rows.forEach((row, rIdx) => {
            row.cells.forEach((cell, cIdx) => {
                if (!cell.hidden) {
                    htmlByKey.set(`${rIdx}:${cIdx}`, cell.html || '');
                }
            });
        });

        this.template.querySelectorAll('.cell-editor').forEach(el => {
            const key = el.dataset.cellKey;
            const cellHtml = htmlByKey.get(key);
            if (cellHtml === undefined) {
                return;
            }
            const isFocused = this.template.activeElement === el;
            if (this._forceSyncCellHtml || (!isFocused && this._writtenHtml.get(el) !== cellHtml)) {
                // The HTML is the author's cell content (formatting, merge fields, images); Lightning Web Security sanitises it.
                // eslint-disable-next-line @lwc/lwc/no-inner-html
                if (normalizeCellHtml(el.innerHTML) !== normalizeCellHtml(cellHtml)) {
                    // eslint-disable-next-line @lwc/lwc/no-inner-html
                    el.innerHTML = cellHtml;
                }
                this._writtenHtml.set(el, cellHtml);
            }
        });
        this._forceSyncCellHtml = false;

        if (this._pendingFocusCell) {
            const { row, col } = this._pendingFocusCell;
            this._pendingFocusCell = null;
            const target = this.template.querySelector(`.cell-editor[data-row="${row}"][data-col="${col}"]`);
            if (target && typeof target.focus === 'function') {
                target.focus();
            }
        }
    }

    @api
    get dirty() {
        return this._dirty;
    }

    @api
    assignDocTempId(recordId) {
        this._templateId = recordId;
    }

    @api
    handleActivateTemplate(isActive) {
        this.isDisabled = Boolean(isActive);
    }

    @api
    resetvaluesonchildcmp() {
        this.clearTypingTimer();
        this.resetCommitGuard();
        this._dirty = false;
        this._currentRecordId = '';
        this._visibilityRuleId = '';
        this._resizedImagesData = '';
        this.sectionName = '';
        this.model = newTable(3, 3);
        this.history = new History(this.model);
        this.resetSelection();
        this._forceSyncCellHtml = true;
    }

    @api
    loadsectionsectionvaluesforedit(recordID) {
        this.clearTypingTimer();
        this.resetCommitGuard();
        this._dirty = false;
        this._currentRecordId = recordID;
        this.loading = true;
        return gettemplatesectiondata({ editrecordid: recordID })
            .then(result => {
                if (result) {
                    this.sectionName = result.Name || '';
                    this._visibilityRuleId = result.DxCPQ__Section_Visibility_Rule__c || '';
                    this._resizedImagesData = result.DxCPQ__Resized_Images_Data__c || '';
                    const parsed = parseTable(result.DxCPQ__Section_Content__c || '', result.DxCPQ__Section_Details__c || '');
                    if (result.DxCPQ__New_Page__c !== undefined) {
                        parsed.newPage = Boolean(result.DxCPQ__New_Page__c);
                    }
                    this.model = parsed;
                    this.history = new History(this.model);
                    this.resetSelection();
                    this._forceSyncCellHtml = true;
                }
            })
            .catch(() => {
                this.showToast('Error', 'Failed to load table section.', 'error');
            })
            .finally(() => {
                this.loading = false;
            });
    }

    @api
    save() {
        this.syncActiveCellsToModel();
        this.flushTypingBurst();
        const trimmedName = String(this.sectionName || '').trim();
        if (!trimmedName) {
            this.showToast('Error', 'Please Enter Section Name', 'error');
            return Promise.resolve(undefined);
        }

        const { contentHtml, detailsJson } = serializeTable(this.model);
        const recordDetails = {
            Name: this.sectionName,
            DxCPQ__Section_Content__c: contentHtml,
            DxCPQ__Section_Details__c: detailsJson,
            DxCPQ__New_Page__c: Boolean(this.model.newPage),
            DxCPQ__Document_Template__c: this._templateId || this.documenttemplaterecordid,
            DxCPQ__Sequence__c: this.rowcount,
            DxCPQ__Type__c: this.sectiontype || 'Table',
            DxCPQ__Section_Visibility_Rule__c: this._visibilityRuleId || null,
            DxCPQ__Resized_Images_Data__c: this._resizedImagesData || ''
        };
        const curId = this._currentRecordId || this.sectionrecordid;
        if (curId && String(curId).indexOf('TableNotSaved') === -1) {
            recordDetails.Id = curId;
        }

        return saveDocumentTemplateSectionDetails({ Recorddetails: recordDetails })
            .then(result => {
                if (result != null) {
                    this._currentRecordId = result;
                    this._dirty = false;
                    this.dispatchEvent(new CustomEvent('datasaved', { detail: true }));
                    this.showToast('Success', `Section "${this.sectionName}" was Saved`, 'success');
                    this.dispatchEvent(new CustomEvent('savesectiondata', { detail: result }));
                    return result;
                }
                this.showToast('Error', 'Error Occured. Please Check the Latest Transaction Log', 'error');
                return undefined;
            })
            .catch(error => {
                this.showToast('Error', (error && error.body && error.body.message) || 'Failed to save table section.', 'error');
                return undefined;
            });
    }

    // ----- Computed view state -----

    get isEditable() {
        return !this.isDisabled;
    }

    get undoDisabled() {
        return this.isDisabled || !this.history.canUndo;
    }

    get redoDisabled() {
        return this.isDisabled || !this.history.canRedo;
    }

    get headerRowChecked() {
        return Boolean(this.model.table.headerRow);
    }

    get serialNumbersChecked() {
        return Boolean(this.model.table.serialNumbers);
    }

    get newPageChecked() {
        return Boolean(this.model.newPage);
    }

    get currentFontFamily() {
        const cell = this.anchorModelCell;
        return (cell && cell.style.fontFamily) || this.model.table.fontFamily || 'Verdana, sans-serif';
    }

    get currentFontSize() {
        const cell = this.anchorModelCell;
        return (cell && cell.style.fontSize) || this.model.table.fontSize || '12px';
    }

    get currentTextColor() {
        const cell = this.anchorModelCell;
        const row = this.model.rows[this.anchorCell.row];
        const raw = (cell && cell.style.color) || (row && row.header ? this.model.table.headerFont : this.model.table.bodyFont);
        return normalizeHexColor(raw, '#000000');
    }

    get currentFillColor() {
        const cell = this.anchorModelCell;
        const row = this.model.rows[this.anchorCell.row];
        const raw = (cell && cell.style.fill) || (row && row.header ? this.model.table.headBackground : this.model.table.bodyBackground);
        return normalizeHexColor(raw, '#ffffff');
    }

    get anchorModelCell() {
        const row = this.model.rows[this.anchorCell.row];
        return row ? row.cells[this.anchorCell.col] : null;
    }

    get tableStyle() {
        const t = this.model.table;
        const parts = [
            `font-family: ${t.fontFamily || 'Verdana, sans-serif'}`,
            'font-size: large',
            `table-layout: ${t.tableLayout || 'auto'}`
        ];
        if (t.tableWidth) {
            parts.push(`width: ${t.tableWidth}`);
        }
        const borderColor = t.borderColor || '#000000';
        if (t.borders === 'OutsideBorders') {
            parts.push(`border: 1px solid ${borderColor}`);
        } else if (t.borders === 'ThickOutsideBorders' || t.borders === 'ThickOutsideAllBorders') {
            parts.push(`border: 2.5px solid ${borderColor}`);
        } else {
            parts.push('border: none');
        }
        return `${parts.join('; ')};`;
    }

    get serialNumberHeaderStyle() {
        const t = this.model.table;
        const width = computeSerialNumberWidth(t.fontSize);
        const border = (t.borders === 'AllBorders' || t.borders === 'ThickOutsideAllBorders')
            ? `border: 1px solid ${t.borderColor || '#000000'};`
            : '';
        return `width: ${width}; ${border}`;
    }

    get serialNumberBodyStyle() {
        return `${this.serialNumberHeaderStyle} vertical-align: top;`;
    }

    get headerRows() {
        return this.buildDisplayRows().filter(r => r.header);
    }

    get bodyRows() {
        return this.buildDisplayRows().filter(r => !r.header);
    }

    buildDisplayRows() {
        const hasSerial = Boolean(this.model.table.serialNumbers);
        const { startRow, endRow, startCol, endCol } = this.selectedRange;
        let bodyIndex = 0;
        return this.model.rows.map((row, rIdx) => {
            if (!row.header) {
                bodyIndex += 1;
            }
            const visibleCells = [];
            row.cells.forEach((cell, cIdx) => {
                if (cell.hidden) {
                    return;
                }
                const selected = rIdx >= startRow && rIdx <= endRow && cIdx >= startCol && cIdx <= endCol;
                const isAnchor = rIdx === this.anchorCell.row && cIdx === this.anchorCell.col;
                const classes = ['table-cell'];
                if (selected) {
                    classes.push('cell-selected');
                }
                if (isAnchor) {
                    classes.push('cell-anchor');
                }
                const colWidth = this.model.cols[cIdx] ? this.model.cols[cIdx].width : '';
                visibleCells.push({
                    key: `${rIdx}:${cIdx}`,
                    rowIndex: rIdx,
                    colIndex: cIdx,
                    colspanAttr: (cell.colspan || 1) > 1 ? cell.colspan : undefined,
                    rowspanAttr: (cell.rowspan || 1) > 1 ? cell.rowspan : undefined,
                    inlineStyle: buildCellStyle(cell, row, this.model, colWidth),
                    cellClass: classes.join(' ')
                });
            });
            return {
                key: row.id || `row-${rIdx}`,
                header: row.header,
                hasSerial,
                serialLabel: row.header ? 'S.No' : String(bodyIndex),
                cells: visibleCells
            };
        });
    }

    // ----- State & history helpers -----

    markDirty() {
        if (!this._dirty) {
            this._dirty = true;
            this.dispatchEvent(new CustomEvent('datasaved', { detail: false }));
        }
    }

    resetCommitGuard() {
        this._commitWindowStart = 0;
        this._commitWindowCount = 0;
        this._commitLoopHalted = false;
    }

    isCommitLoopExceeded() {
        const now = Date.now();
        if (now - this._commitWindowStart > COMMIT_WINDOW_MS) {
            this._commitWindowStart = now;
            this._commitWindowCount = 0;
            this._commitLoopHalted = false;
        }
        this._commitWindowCount += 1;
        if (this._commitWindowCount > MAX_COMMITS_PER_WINDOW) {
            if (!this._commitLoopHalted) {
                this._commitLoopHalted = true;
                this.showToast(
                    'Editor Error',
                    'Stopped rapid repeated updates to prevent the editor from freezing.',
                    'error'
                );
            }
            return true;
        }
        return false;
    }

    syncActiveCellsToModel() {
        if (!this.model || !this.model.rows || this._forceSyncCellHtml || !this.template) {
            return false;
        }
        let updated = false;
        let nextModel = this.model;
        this.template.querySelectorAll('.cell-editor').forEach(el => {
            if (!this._writtenHtml.has(el)) {
                return;
            }
            const row = Number(el.dataset.row);
            const col = Number(el.dataset.col);
            if (Number.isNaN(row) || Number.isNaN(col)) {
                return;
            }
            const cell = nextModel.rows[row] && nextModel.rows[row].cells[col];
            if (!cell || cell.hidden) {
                return;
            }
            // eslint-disable-next-line @lwc/lwc/no-inner-html
            const domHtml = normalizeCellHtml(el.innerHTML);
            if (domHtml !== normalizeCellHtml(cell.html || '')) {
                this._writtenHtml.set(el, domHtml);
                nextModel = setCellHtml(nextModel, row, col, domHtml);
                updated = true;
            }
        });
        if (updated) {
            this.model = nextModel;
            this.markDirty();
        }
        return updated;
    }

    commitTransform(transformFn, options) {
        this.syncActiveCellsToModel();
        const next = transformFn(this.model);
        if (next && next !== this.model) {
            this.commitModel(next, options);
        }
        return next;
    }

    commitModel(nextModel, { syncDom = false } = {}) {
        if (!nextModel || nextModel === this.model) {
            return;
        }
        if (JSON.stringify(nextModel) === JSON.stringify(this.model)) {
            return;
        }
        if (this.isCommitLoopExceeded()) {
            return;
        }
        this.flushTypingBurst();
        this.model = nextModel;
        this.history.push(nextModel);
        if (syncDom) {
            this._forceSyncCellHtml = true;
        }
        this.clampSelection();
        this.markDirty();
    }

    resetSelection() {
        this.anchorCell = { row: 0, col: 0 };
        this.selectedRange = { startRow: 0, startCol: 0, endRow: 0, endCol: 0 };
        this.clampSelection();
    }

    clampSelection() {
        const maxRow = Math.max(0, this.model.rows.length - 1);
        const maxCol = Math.max(0, this.model.cols.length - 1);
        const r = Math.min(maxRow, Math.max(0, this.anchorCell.row));
        const c = Math.min(maxCol, Math.max(0, this.anchorCell.col));
        this.anchorCell = { row: r, col: c };
        this.selectedRange = {
            startRow: Math.min(maxRow, Math.max(0, this.selectedRange.startRow)),
            endRow: Math.min(maxRow, Math.max(0, this.selectedRange.endRow)),
            startCol: Math.min(maxCol, Math.max(0, this.selectedRange.startCol)),
            endCol: Math.min(maxCol, Math.max(0, this.selectedRange.endCol))
        };
    }

    clearTypingTimer() {
        if (this._typingTimer) {
            clearTimeout(this._typingTimer);
            this._typingTimer = undefined;
        }
    }

    scheduleTypingPush() {
        this.clearTypingTimer();
        // Debounce typing bursts into a single History step so Undo reverses whole edits instead of individual keystrokes.
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        this._typingTimer = setTimeout(() => {
            this._typingTimer = undefined;
            if (this.model !== this.history.current) {
                this.history.push(this.model);
            }
        }, TYPING_BURST_MS);
    }

    flushTypingBurst() {
        this.clearTypingTimer();
        if (this.model !== this.history.current) {
            this.history.push(this.model);
        }
    }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }

    // ----- Section metadata handlers -----

    handleNameChange(event) {
        const value = event.detail && event.detail.value !== undefined
            ? event.detail.value
            : (event.target ? event.target.value : '');
        if (value === this.sectionName) {
            return;
        }
        this.sectionName = value;
        this.markDirty();
    }

    handleNewPageChange(event) {
        const checked = Boolean(
            event.detail && event.detail.checked !== undefined
                ? event.detail.checked
                : (event.target && event.target.checked)
        );
        if (checked === this.newPageChecked) {
            return;
        }
        this.commitTransform(m => ({ ...m, newPage: checked }));
    }

    // ----- Cell interaction & keyboard -----

    handleCellMouseDown(event) {
        const row = Number(event.currentTarget.dataset.row);
        const col = Number(event.currentTarget.dataset.col);
        if (event.shiftKey) {
            this._suppressNextFocusIn = true;
            this.selectedRange = {
                startRow: Math.min(this.anchorCell.row, row),
                endRow: Math.max(this.anchorCell.row, row),
                startCol: Math.min(this.anchorCell.col, col),
                endCol: Math.max(this.anchorCell.col, col)
            };
        } else {
            this._suppressNextFocusIn = false;
            this.anchorCell = { row, col };
            this.selectedRange = { startRow: row, startCol: col, endRow: row, endCol: col };
            this._isDragging = true;
        }
    }

    handleCellFocusIn(event) {
        if (this._suppressNextFocusIn) {
            this._suppressNextFocusIn = false;
            return;
        }
        const row = Number(event.currentTarget.dataset.row);
        const col = Number(event.currentTarget.dataset.col);
        if (Number.isNaN(row) || Number.isNaN(col)) {
            return;
        }
        if (this.anchorCell.row === row && this.anchorCell.col === col) {
            return;
        }
        this.anchorCell = { row, col };
        this.selectedRange = { startRow: row, startCol: col, endRow: row, endCol: col };
    }

    handleCellMouseEnter(event) {
        if (!this._isDragging) {
            return;
        }
        const row = Number(event.currentTarget.dataset.row);
        const col = Number(event.currentTarget.dataset.col);
        this.selectedRange = {
            startRow: Math.min(this.anchorCell.row, row),
            endRow: Math.max(this.anchorCell.row, row),
            startCol: Math.min(this.anchorCell.col, col),
            endCol: Math.max(this.anchorCell.col, col)
        };
    }

    handleCellInput(event) {
        const el = event.currentTarget;
        const row = Number(el.dataset.row);
        const col = Number(el.dataset.col);
        if (!Number.isNaN(row) && !Number.isNaN(col) && (this.anchorCell.row !== row || this.anchorCell.col !== col)) {
            this.anchorCell = { row, col };
            this.selectedRange = { startRow: row, startCol: col, endRow: row, endCol: col };
        }
        // eslint-disable-next-line @lwc/lwc/no-inner-html
        const html = normalizeCellHtml(el.innerHTML);
        this._writtenHtml.set(el, html);
        this.model = setCellHtml(this.model, row, col, html);
        this.markDirty();
        this.scheduleTypingPush();
    }

    handleCellBlur() {
        this.syncActiveCellsToModel();
        this.flushTypingBurst();
    }

    handleCellKeyDown(event) {
        const key = event.key;
        if (key === 'Escape') {
            const { row, col } = this.anchorCell;
            this.selectedRange = { startRow: row, startCol: col, endRow: row, endCol: col };
            return;
        }

        if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'z') {
            event.preventDefault();
            if (event.shiftKey) {
                this.handleRedoClick();
            } else {
                this.handleUndoClick();
            }
            return;
        }

        if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'y') {
            event.preventDefault();
            this.handleRedoClick();
            return;
        }

        if (key === 'Tab') {
            event.preventDefault();
            const row = Number(event.currentTarget.dataset.row);
            const col = Number(event.currentTarget.dataset.col);
            this.navigateByTab(row, col, Boolean(event.shiftKey));
        }
    }

    navigateByTab(row, col, backwards) {
        const visibleCoords = [];
        this.model.rows.forEach((r, rIdx) => {
            r.cells.forEach((c, cIdx) => {
                if (!c.hidden) {
                    visibleCoords.push({ row: rIdx, col: cIdx });
                }
            });
        });
        const idx = visibleCoords.findIndex(p => p.row === row && p.col === col);
        if (idx < 0) {
            return;
        }
        const nextIdx = backwards ? idx - 1 : idx + 1;
        if (nextIdx >= 0 && nextIdx < visibleCoords.length) {
            const target = visibleCoords[nextIdx];
            this.anchorCell = { ...target };
            this.selectedRange = { startRow: target.row, startCol: target.col, endRow: target.row, endCol: target.col };
            this._pendingFocusCell = target;
            return;
        }
        if (!backwards && nextIdx >= visibleCoords.length) {
            this.syncActiveCellsToModel();
            const added = insertRow(this.model, this.model.rows.length - 1, 'after');
            if (added === this.model) {
                this.showToast('Row limit reached', 'Maximum of 20 body rows reached.', 'warning');
                return;
            }
            const newRowIdx = added.rows.length - 1;
            this.commitModel(added);
            this.anchorCell = { row: newRowIdx, col: 0 };
            this.selectedRange = { startRow: newRowIdx, startCol: 0, endRow: newRowIdx, endCol: 0 };
            this._pendingFocusCell = { row: newRowIdx, col: 0 };
        }
    }

    // ----- Toolbar actions (arrow-function fields for c-dxc-icon-button whenClick) -----

    handleUndoClick = () => {
        if (this.undoDisabled) {
            return;
        }
        this.syncActiveCellsToModel();
        this.flushTypingBurst();
        this.model = this.history.undo();
        this._forceSyncCellHtml = true;
        this.clampSelection();
        this.markDirty();
    };

    handleRedoClick = () => {
        if (this.redoDisabled) {
            return;
        }
        this.model = this.history.redo();
        this._forceSyncCellHtml = true;
        this.clampSelection();
        this.markDirty();
    };

    applyExecCommand(command, value = null) {
        if (this.isDisabled) {
            return;
        }
        this.syncActiveCellsToModel();
        const { row, col } = this.anchorCell;
        const editor = this.template.querySelector(`.cell-editor[data-row="${row}"][data-col="${col}"]`);
        if (editor && this.template.activeElement !== editor && typeof editor.focus === 'function') {
            editor.focus();
        }
        if (typeof document.execCommand === 'function') {
            document.execCommand(command, false, value);
        }
        if (editor) {
            // eslint-disable-next-line @lwc/lwc/no-inner-html
            const html = normalizeCellHtml(editor.innerHTML);
            this._writtenHtml.set(editor, html);
            this.commitModel(setCellHtml(this.model, row, col, html));
        }
    }

    handleBoldClick = () => {
        this.applyExecCommand('bold');
    };

    handleItalicClick = () => {
        this.applyExecCommand('italic');
    };

    handleUnderlineClick = () => {
        this.applyExecCommand('underline');
    };

    handleStrikeClick = () => {
        this.applyExecCommand('strikeThrough');
    };

    handleFontFamilyChange(event) {
        const value = event.detail && event.detail.value !== undefined
            ? event.detail.value
            : (event.target ? event.target.value : '');
        if (!value || value === this.currentFontFamily) {
            return;
        }
        this.applyExecCommand('fontName', value);
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { fontFamily: value }));
    }

    handleFontSizeChange(event) {
        const value = event.detail && event.detail.value !== undefined
            ? event.detail.value
            : (event.target ? event.target.value : '');
        if (!value || value === this.currentFontSize) {
            return;
        }
        this.applyExecCommand('fontSize', value);
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { fontSize: value }));
    }

    handleTextColorChange(event) {
        const raw = event.target && event.target.value !== undefined
            ? event.target.value
            : (event.detail && event.detail.value);
        const value = normalizeHexColor(raw);
        if (!value || value === this.currentTextColor) {
            return;
        }
        this.applyExecCommand('foreColor', value);
    }

    handleCellFillChange(event) {
        const raw = event.target && event.target.value !== undefined
            ? event.target.value
            : (event.detail && event.detail.value);
        const value = normalizeHexColor(raw);
        if (!value || value === this.currentFillColor) {
            return;
        }
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { fill: value }));
    }

    handleAlignLeft = () => {
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'left' }));
    };

    handleAlignCenter = () => {
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'center' }));
    };

    handleAlignRight = () => {
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'right' }));
    };

    handleValignTop = () => {
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { valign: 'top' }));
    };

    handleValignMiddle = () => {
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { valign: 'middle' }));
    };

    handleValignBottom = () => {
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { valign: 'bottom' }));
    };

    handleInsertRowAbove = () => {
        const prevRows = this.model.rows.length;
        const next = this.commitTransform(m => insertRow(m, this.anchorCell.row, 'before'), { syncDom: true });
        if (next.rows.length === prevRows) {
            this.showToast('Row limit reached', 'Maximum of 20 body rows reached.', 'warning');
        }
    };

    handleInsertRowBelow = () => {
        const prevRows = this.model.rows.length;
        const next = this.commitTransform(m => insertRow(m, this.anchorCell.row, 'after'), { syncDom: true });
        if (next.rows.length === prevRows) {
            this.showToast('Row limit reached', 'Maximum of 20 body rows reached.', 'warning');
        }
    };

    handleDeleteRow = () => {
        const row = this.model.rows[this.anchorCell.row];
        if (row && row.header) {
            this.showToast('Cannot delete row', 'Cannot delete the header row. Uncheck Header row instead.', 'warning');
            return;
        }
        const prevRows = this.model.rows.length;
        const next = this.commitTransform(m => deleteRow(m, this.anchorCell.row), { syncDom: true });
        if (next.rows.length === prevRows) {
            this.showToast('Cannot delete row', 'Table must have at least 1 body row.', 'warning');
        }
    };

    handleInsertColLeft = () => {
        const prevCols = this.model.cols.length;
        const next = this.commitTransform(m => insertColumn(m, this.anchorCell.col, 'before'), { syncDom: true });
        if (next.cols.length === prevCols) {
            this.showToast('Column limit reached', 'Maximum of 10 columns reached.', 'warning');
        }
    };

    handleInsertColRight = () => {
        const prevCols = this.model.cols.length;
        const next = this.commitTransform(m => insertColumn(m, this.anchorCell.col, 'after'), { syncDom: true });
        if (next.cols.length === prevCols) {
            this.showToast('Column limit reached', 'Maximum of 10 columns reached.', 'warning');
        }
    };

    handleDeleteCol = () => {
        const prevCols = this.model.cols.length;
        const next = this.commitTransform(m => deleteColumn(m, this.anchorCell.col), { syncDom: true });
        if (next.cols.length === prevCols) {
            this.showToast('Cannot delete column', 'Table must have at least 1 column.', 'warning');
        }
    };

    handleHeaderRowToggle(event) {
        const on = Boolean(
            event.detail && event.detail.checked !== undefined
                ? event.detail.checked
                : (event.target && event.target.checked)
        );
        if (on === this.headerRowChecked) {
            return;
        }
        this.commitTransform(m => setHeaderRow(m, on), { syncDom: true });
    }

    handleSerialNumbersToggle(event) {
        const on = Boolean(
            event.detail && event.detail.checked !== undefined
                ? event.detail.checked
                : (event.target && event.target.checked)
        );
        if (on === this.serialNumbersChecked) {
            return;
        }
        this.commitTransform(m => setSerialNumbers(m, on));
    }
}
