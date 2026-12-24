import { LightningElement, api } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import LightningConfirm from 'lightning/confirm';
import DxcTableMergeField from 'c/dxcTableMergeField';
import DxcTableFilterModal from 'c/dxcTableFilterModal';
import DxcChartModal from 'c/dxcChartModal';
import DxcTableImage from 'c/dxcTableImage';
import DxSectionCss from 'c/dxSectionCss';
import gettemplatesectiondata from '@salesforce/apex/SaveDocumentTemplatesection.gettemplatesectiondata';
import saveDocumentTemplateSectionDetails from '@salesforce/apex/SaveDocumentTemplatesection.saveDocumentTemplateSectionDetails';
import getTableFilterFields from '@salesforce/apex/RelatedObjectsClass.getTableFilterFields';
import getFields from '@salesforce/apex/MergeFieldsClass.getFields';
import getTableChildRelationships from '@salesforce/apex/DxcCanvasController.getTableChildRelationships';
import { createRuleConditionHierarcy } from 'c/conditionUtil';
import { placeMenu } from './menuPlacement';
import { loadCustomFamilies } from 'c/dxFontList';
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
    moveRow,
    moveColumn,
    mergeCells,
    splitCell,
    canMergeRange,
    resizeColumn,
    PRINT_DEFAULTS,
    equalWidths,
    setHeaderRow,
    setSerialNumbers,
    setFirstColumn,
    setBanded,
    setTableDesign,
    applyPreset,
    TABLE_PRESETS,
    clearCell,
    clearTable,
    fromClipboard,
    pasteCellsAt,
    normalizeCellHtml
} from './tableModel';

const TYPING_BURST_MS = 600;
const COMMIT_WINDOW_MS = 200;
const MAX_COMMITS_PER_WINDOW = 20;
const NUMERIC_FIELD_TYPES = new Set(['CURRENCY', 'DECIMAL', 'DOUBLE', 'INTEGER', 'LONG', 'PERCENT']);
const PAGE_INSET_HORIZONTAL_PX = 76;
const MIN_AUTO_COL_PX = 36;
const SHEET_MM_BY_SIZE = {
    A3: { widthMm: 297, heightMm: 420 },
    A4: { widthMm: 210, heightMm: 297 },
    A5: { widthMm: 148, heightMm: 210 },
    B4: { widthMm: 250, heightMm: 353 },
    B5: { widthMm: 176, heightMm: 250 },
    Letter: { widthMm: 215.9, heightMm: 279.4 },
    Legal: { widthMm: 215.9, heightMm: 355.6 },
    Ledger: { widthMm: 279.4, heightMm: 431.8 }
};
const NAMED_HTML_ENTITIES = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' '
};

function decodeHtmlEntities(text) {
    return String(text || '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (match, code) => {
        const lower = code.toLowerCase();
        if (NAMED_HTML_ENTITIES[lower] !== undefined) {
            return NAMED_HTML_ENTITIES[lower];
        }
        if (lower.startsWith('#x')) {
            const num = parseInt(lower.slice(2), 16);
            return Number.isFinite(num) ? String.fromCodePoint(num) : match;
        }
        if (lower.startsWith('#')) {
            const num = parseInt(lower.slice(1), 10);
            return Number.isFinite(num) ? String.fromCodePoint(num) : match;
        }
        return match;
    });
}

function parseCssLengthPx(raw, percentBasePx) {
    const match = String(raw || '').trim().match(/^(-?\d+(?:\.\d+)?)\s*(px|mm|cm|inch|in|%)?$/i);
    if (!match) {
        return 0;
    }
    const num = parseFloat(match[1]);
    if (!Number.isFinite(num)) {
        return 0;
    }
    const unit = (match[2] || 'px').toLowerCase();
    switch (unit) {
        case 'mm':
            return num * (96 / 25.4);
        case 'cm':
            return num * (960 / 25.4);
        case 'in':
        case 'inch':
            return num * 96;
        case '%':
            return (num / 100) * percentBasePx;
        default:
            return num;
    }
}

function printableWidthFromTemplate(templateRecord) {
    let props = {};
    const rawProps = templateRecord && (templateRecord.DxCPQ__PDF_Page_Properties__c || templateRecord.pageProperties);
    if (typeof rawProps === 'string' && rawProps.trim()) {
        try {
            props = JSON.parse(rawProps) || {};
        } catch (e) {
            props = {};
        }
    } else if (rawProps && typeof rawProps === 'object') {
        props = rawProps;
    }
    const setup = props.pageSetup || {};
    const size = SHEET_MM_BY_SIZE[setup.size]
        ? setup.size
        : (SHEET_MM_BY_SIZE[templateRecord && templateRecord.pageSize] ? templateRecord.pageSize : 'A4');
    const rawOrientation = setup.orientation || (templateRecord && templateRecord.pageOrientation) || 'Portrait';
    const dims = SHEET_MM_BY_SIZE[size];
    const widthMm = rawOrientation === 'Landscape' ? dims.heightMm : dims.widthMm;
    const sheetWidthPx = Math.round(widthMm * (96 / 25.4));
    const margins = props.pageMargins || {};
    const leftPx = Math.max(0, parseCssLengthPx(margins['margin-left'], sheetWidthPx));
    const rightPx = Math.max(0, parseCssLengthPx(margins['margin-right'], sheetWidthPx));
    return Math.max(100, Math.round(sheetWidthPx - leftPx - rightPx - PAGE_INSET_HORIZONTAL_PX));
}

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

// the same three fonts as the text editors: only these look different in the PDF
const FONT_FAMILY_OPTIONS = [
    { label: 'Arial', value: 'sans-serif' },
    { label: 'Times New Roman', value: 'serif' },
    { label: 'Courier', value: 'courier, monospace' }
];

function fontStack(family) {
    const raw = String(family || '');
    const safe = raw.replace(/"/g, '\\"');
    let fallback = 'sans-serif';
    if (/mono|code/i.test(raw)) {
        fallback = 'monospace';
    } else if (!/sans[\s-]?serif/i.test(raw) && /serif|merriweather|playfair|garamond/i.test(raw)) {
        fallback = 'serif';
    }
    return `"${safe}", ${fallback}`;
}

// tables saved earlier name other fonts (Verdana, Georgia): the box shows what the PDF prints for them
function printedFont(family) {
    const raw = String(family || '').trim();
    if (FONT_FAMILY_OPTIONS.some(option => option.value === raw) || /^"[^"]+"/.test(raw)) {
        return raw;
    }
    const name = raw.toLowerCase();
    if (/courier|monospace/.test(name)) {
        return 'courier, monospace';
    }
    return /sans-serif|verdana|arial/.test(name) || !/serif|times|georgia/.test(name) ? 'sans-serif' : 'serif';
}

const FONT_SIZE_OPTIONS = [
    { label: '10px', value: '10px' },
    { label: '12px', value: '12px' },
    { label: '14px', value: '14px' },
    { label: '16px', value: '16px' },
    { label: '18px', value: '18px' },
    { label: '20px', value: '20px' },
    { label: '24px', value: '24px' }
];

const COL_WIDTH_UNIT_OPTIONS = [
    { label: 'px', value: 'px' },
    { label: '%', value: '%' }
];

const MIN_COL_WIDTH_PX = 40;

function computeSerialNumberWidth(fontSize) {
    return `${Math.ceil((parseFloat(fontSize) || 12) * 0.62 * 4) + 12}px`;
}

// The characters of the cell before the cursor. Counted here: Range.toString() answers "[object Object]" inside Lightning's
// security wrapper, which put every insert at the end of the cell.
function getTextOffset(root, container, offset) {
    let total = 0;
    const visit = node => {
        if (node === container) {
            if (node.nodeType === 3) {
                total += offset;
            } else {
                Array.from(node.childNodes).slice(0, offset).forEach(child => { total += (child.textContent || '').length; });
            }
            return true;
        }
        if (node.nodeType === 3) {
            total += (node.textContent || '').length;
            return false;
        }
        return Array.from(node.childNodes || []).some(visit);
    };
    visit(root);
    return total;
}

function getCellEditorForNode(node) {
    let element = node && node.nodeType === 1 ? node : (node && node.parentElement);
    while (element && !(element.classList && element.classList.contains('cell-editor'))) {
        element = element.parentElement;
    }
    return element;
}

function getOutsideCellBorders(table, rowIndex, rowCount, colIndex, colCount, rowspan = 1, colspan = 1) {
    if (!['OutsideBorders', 'ThickOutsideBorders'].includes(table.borders)) {
        return [];
    }
    const width = table.borders === 'OutsideBorders' ? '1px' : '3px';
    const border = `${width} solid ${table.borderColor || '#000000'}`;
    const edges = [];
    if (rowIndex === 0) {
        edges.push(`border-top: ${border}`);
    }
    if (rowIndex + rowspan >= rowCount) {
        edges.push(`border-bottom: ${border}`);
    }
    if (colIndex === 0) {
        edges.push(`border-left: ${border}`);
    }
    if (colIndex + colspan >= colCount) {
        edges.push(`border-right: ${border}`);
    }
    return edges;
}

function buildSerialNumberStyle(table, isHeader, rowIndex, rowCount, colCount) {
    const parts = [`width: ${computeSerialNumberWidth(table.fontSize)}`];
    if (table.borders === 'AllBorders' || table.borders === 'ThickOutsideAllBorders') {
        parts.push(`border: 1px solid ${table.borderColor || '#000000'}`);
    } else if (table.borders === 'NoBorders' || table.borders === 'OutsideBorders' || table.borders === 'ThickOutsideBorders') {
        parts.push('border: none');
    }
    parts.push(...getOutsideCellBorders(table, rowIndex, rowCount, 0, colCount + 1));
    if (!isHeader) {
        parts.push('vertical-align: top');
    }
    return parts.join('; ') + ';';
}

function buildCellStyle(cell, row, model, colWidth, rowIndex, colIndex) {
    const t = model.table;
    const s = cell.style || {};
    const parts = [];
    const fontFamily = s.fontFamily || t.fontFamily;
    if (fontFamily) {
        parts.push(`font-family: ${fontFamily}`);
    }
    const fontSize = s.fontSize || t.fontSize || '12px';
    parts.push(`font-size: ${fontSize}`);
    const color = s.color || (row.header ? t.headerFont || PRINT_DEFAULTS.headerFont : t.bodyFont || PRINT_DEFAULTS.bodyFont);
    parts.push(`color: ${color}`);
    const bodyRowIndex = row.header ? 0 : rowIndex - (t.headerRow ? 1 : 0) + 1;
    let bg = s.fill;
    if (!bg) {
        if (!row.header && t.firstColumn && colIndex === 0) {
            bg = t.headBackground;
        } else if (row.header) {
            bg = t.headBackground;
        } else if (t.banded && bodyRowIndex % 2 === 0) {
            bg = '#f4f6f9';
        } else {
            bg = t.bodyBackground;
        }
    }
    bg = bg || (row.header ? PRINT_DEFAULTS.headBackground : PRINT_DEFAULTS.bodyBackground);
    parts.push(`background-color: ${bg}`);

    const borderColor = t.borderColor || '#000000';
    if (t.borders === 'AllBorders' || t.borders === 'ThickOutsideAllBorders') {
        parts.push(`border: 1px solid ${borderColor}`);
    } else if (t.borders === 'NoBorders' || t.borders === 'OutsideBorders' || t.borders === 'ThickOutsideBorders') {
        parts.push('border: none');
    }
    parts.push(...getOutsideCellBorders(
        t,
        rowIndex,
        model.rows.length,
        colIndex + (t.serialNumbers ? 1 : 0),
        model.cols.length + (t.serialNumbers ? 1 : 0),
        cell.rowspan || 1,
        cell.colspan || 1
    ));

    if (s.align) {
        parts.push(`text-align: ${s.align}`);
    }
    const valign = s.valign || (row.header ? 'middle' : 'top');
    parts.push(`vertical-align: ${valign}`);
    if (s.bold || (!row.header && t.firstColumn && colIndex === 0)) {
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
    @api sections = [];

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
    _needsInitialTable = false;
    _savedSelectionRange = null;
    _savedSelectionOffsets = null;
    _savedCell = null;
    _selectionCapturePending = false;
    _childFieldsRequest = 0;

    anchorCell = { row: 0, col: 0 };
    selectedRange = { startRow: 0, startCol: 0, endRow: 0, endCol: 0 };
    selectionMode = 'cell';
    selectedColIndex = null;
    selectedRowIndex = null;
    openColMenuIndex = null;
    openRowMenuIndex = null;
    showColWidthsPopover = false;
    showTableDesignPopover = false;
    colWidthUnit = 'px';
    showTableMenu = false;
    contextMenuOpen = false;
    contextMenuX = 0;
    contextMenuY = 0;
    showInsertTableGrid = false;
    showSectionsPopover = false;
    showHelpPopover = false;
    selectedFilterTarget = '';
    filterFieldWrapper = [];
    filterConditions = [];
    filterExpression = '';
    filterGlobalValue = 'allConditionsAreMet';
    filterReady = false;
    filterError = '';
    childRelationshipOptions = [];
    childFieldOptions = [];
    childObjectApiName = '';
    fieldPickerError = '';
    childFieldForInsert = '';
    childNumericFieldForInsert = '';
    selectedTotalRowId = '';
    showInitialPasteArea = false;
    gridHoverRows = 1;
    gridHoverCols = 1;

    _isDragging = false;
    _resizingCol = null;
    _ignoreNextWindowClick = false;
    _insideClickEvent = null;
    _insideClickStamp = null;
    _suppressNextFocusIn = false;
    _writtenHtml = new WeakMap();
    _forceSyncCellHtml = false;
    _typingTimer;
    _pendingFocusCell = null;
    _commitWindowStart = 0;
    _commitWindowCount = 0;
    _commitLoopHalted = false;

    customFamilies = [];

    get fontFamilyOptions() {
        const options = [
            ...FONT_FAMILY_OPTIONS,
            ...this.customFamilies.map(family => ({ label: family, value: fontStack(family) }))
        ];
        const current = this.currentFontFamily;
        if (current && !options.some(option => option.value === current)) {
            options.push({ label: current.replace(/["']/g, '').split(',')[0].trim() || current, value: current });
        }
        return options;
    }
    fontSizeOptions = FONT_SIZE_OPTIONS;
    colWidthUnitOptions = COL_WIDTH_UNIT_OPTIONS;

    connectedCallback() {
        this.loadChildRelationshipOptions();
        loadCustomFamilies().then(list => { this.customFamilies = list; });
        this._onWindowMouseMove = event => {
            if (this._resizingCol) {
                const delta = (event.clientX || 0) - this._resizingCol.startX;
                this._resizingCol.lastWidth = Math.max(MIN_COL_WIDTH_PX, Math.round(this._resizingCol.startWidth + delta));
            }
        };
        this._onWindowMouseUp = event => {
            this._isDragging = false;
            this._suppressNextFocusIn = false;
            if (this._resizingCol) {
                this.finishColResize(event);
            }
        };
        this._onWindowClick = event => {
            if (this._ignoreNextWindowClick) {
                this._ignoreNextWindowClick = false;
                return;
            }
            // A click that already passed through a popover/menu panel is an inside click (composedPath can be filtered by synthetic shadow).
            if (this._insideClickEvent === event || (this._insideClickStamp !== null && this._insideClickStamp === event.timeStamp)) {
                this._insideClickEvent = null;
                this._insideClickStamp = null;
                return;
            }
            const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
            const insidePopover = path.some(node => node && node.classList && (
                node.classList.contains('popover-anchor') ||
                node.classList.contains('grip-menu') ||
                node.classList.contains('col-grip') ||
                node.classList.contains('row-grip') ||
                node.classList.contains('context-menu')
            ));
            if (!insidePopover) {
                this.closeAllMenus();
            }
        };
        this._onWindowKeyDown = event => {
            if (event.key === 'Escape' && (
                this.showTableDesignPopover || this.showSectionsPopover || this.showHelpPopover || this.showColWidthsPopover
            )) {
                this.closeAllMenus();
            }
        };
        window.addEventListener('mousemove', this._onWindowMouseMove);
        window.addEventListener('mouseup', this._onWindowMouseUp);
        window.addEventListener('click', this._onWindowClick);
        window.addEventListener('keydown', this._onWindowKeyDown);
    }

    disconnectedCallback() {
        if (this._onWindowMouseMove) {
            window.removeEventListener('mousemove', this._onWindowMouseMove);
        }
        if (this._onWindowMouseUp) {
            window.removeEventListener('mouseup', this._onWindowMouseUp);
        }
        if (this._onWindowClick) {
            window.removeEventListener('click', this._onWindowClick);
        }
        if (this._onWindowKeyDown) {
            window.removeEventListener('keydown', this._onWindowKeyDown);
        }
        this.clearTypingTimer();
    }

    // The handles above the table are not part of it, so they take their widths from the columns as drawn.
    alignColumnGrips() {
        const slots = this.template.querySelectorAll('.col-grip-slot');
        const corner = this.template.querySelector('.col-grip-corner');
        const cells = [...this.template.querySelectorAll('.table-cell')];
        const widths = [...slots].map((slot, col) => {
            const cell = cells.find(el => Number(el.dataset.col) === col && !(el.colSpan > 1));
            return cell ? cell.offsetWidth : 0;
        });
        // a column that exists only inside merged cells has no width of its own: keep the even spacing
        const measured = widths.every(width => width > 0);
        slots.forEach((slot, col) => {
            slot.style.flex = measured ? `0 0 ${widths[col]}px` : '';
        });
        const first = cells.find(el => Number(el.dataset.col) === 0);
        if (corner) {
            const lead = measured && first ? first.getBoundingClientRect().left - corner.getBoundingClientRect().left : 0;
            corner.style.width = lead > 0 ? `${lead}px` : '';
        }
    }

    // Grip menus are fixed-positioned so no scroll container clips them; they flip up or clamp inside the window.
    placeGripMenus() {
        const menus = this.template.querySelectorAll('.grip-menu');
        menus.forEach(menu => {
            const anchorEl = menu.parentElement;
            if (!anchorEl || typeof anchorEl.getBoundingClientRect !== 'function') {
                return;
            }
            const anchor = anchorEl.getBoundingClientRect();
            const mode = menu.classList.contains('row-grip-menu') ? 'right' : 'below';
            menu.style.position = 'fixed';
            menu.style.transform = 'none';
            menu.style.overflowY = 'auto';
            menu.style.maxHeight = 'none';
            const width = menu.offsetWidth || 170;
            const height = menu.offsetHeight || 0;
            const spot = placeMenu(anchor, width, height, window.innerWidth, window.innerHeight, mode);
            menu.style.maxHeight = `${spot.maxHeight}px`;
            menu.style.top = `${spot.top}px`;
            menu.style.left = `${spot.left}px`;
        });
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
        this.alignColumnGrips();
        this.placeGripMenus();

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
        this.selectedFilterTarget = '';
        this.filterReady = false;
        this.filterError = '';
        this.childFieldForInsert = '';
        this.childNumericFieldForInsert = '';
        this.selectedTotalRowId = '';
        this.loadChildFields('');
        this.model = newTable(3, 3);
        this.history = new History(this.model);
        this._needsInitialTable = !this.sectionrecordid || String(this.sectionrecordid).includes('NotSaved');
        this.showInitialPasteArea = false;
        this.resetSelection();
        this._forceSyncCellHtml = true;
    }

    @api
    loadsectionsectionvaluesforedit(recordID) {
        this.clearTypingTimer();
        this.resetCommitGuard();
        this._dirty = false;
        this._currentRecordId = recordID;
        this._needsInitialTable = false;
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
                    this.loadChildFields(this.repeatRowsRelationship);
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
        if (this._needsInitialTable) {
            this.showToast('Choose table size', 'Select a table size or paste cells before saving.', 'error');
            return Promise.resolve(undefined);
        }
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

    get isInitialTableStep() {
        return this._needsInitialTable;
    }

    get gridSelectionLabel() {
        return `${this.gridHoverRows} x ${this.gridHoverCols} table`;
    }

    get tableGridCells() {
        return Array.from({ length: 100 }, (_, index) => ({
            key: `grid-${index + 1}`,
            rows: Math.floor(index / 10) + 1,
            cols: (index % 10) + 1,
            selected: Math.floor(index / 10) + 1 <= this.gridHoverRows && (index % 10) + 1 <= this.gridHoverCols,
            className: Math.floor(index / 10) + 1 <= this.gridHoverRows && (index % 10) + 1 <= this.gridHoverCols
                ? 'grid-cell is-selected'
                : 'grid-cell',
            title: `${Math.floor(index / 10) + 1} x ${(index % 10) + 1} table`,
            ariaLabel: `Insert ${Math.floor(index / 10) + 1} by ${(index % 10) + 1} table`
        }));
    }

    get allTableSections() {
        return (Array.isArray(this.sections) ? this.sections : [])
            .filter(section => section && section.type === 'Table' && section.name)
            .map(section => ({ ...section, key: section.id || section.name }));
    }

    get tableSections() {
        const editingId = this._currentRecordId || this.sectionrecordid;
        const editingName = String(this.sectionName || '').trim();
        return this.allTableSections.filter(section => {
            const sectionId = section.id || section.Id;
            const isCurrentId = Boolean(editingId && sectionId && String(sectionId) === String(editingId));
            const isCurrentName = Boolean(editingName && section.name === editingName);
            return !isCurrentId && !isCurrentName;
        });
    }

    get sectionEmbedWarnings() {
        const allTables = this.allTableSections.map(section => ({
            name: section.name,
            content: String(section.content || '')
        }));
        const currentName = String(this.sectionName || '').trim();
        const currentHtml = this.model.rows
            .flatMap(row => row.cells || [])
            .map(cell => String(cell.html || ''))
            .join(' ');
        if (currentName) {
            const current = allTables.find(section => section.name === currentName);
            if (current) {
                current.content = `${current.content} ${currentHtml}`;
            } else {
                allTables.push({ name: currentName, content: currentHtml });
            }
        }
        const exactNames = new Set(allTables.map(section => section.name));
        const allNames = allTables.map(section => section.name);
        const warnings = [];
        const references = allTables.flatMap(section =>
            [...section.content.matchAll(/##([^#]+)##/g)].map(match => match[1])
        );
        references.forEach(name => {
            if (!exactNames.has(name)) {
                const caseMatch = allNames.find(candidate => candidate.toLowerCase() === name.toLowerCase());
                const message = caseMatch
                    ? `Case mismatch: ##${name}## must match "${caseMatch}" exactly.`
                    : `Missing table section: ##${name}##.`;
                if (!warnings.some(warning => warning.text === message)) {
                    warnings.push({ key: `reference-${name}`, text: message });
                }
            }
        });
        const tableByName = new Map(allTables.map(section => [section.name, section]));
        const visit = (name, path, visited) => {
            if (path.includes(name)) {
                return path.slice(path.indexOf(name)).concat(name);
            }
            if (visited.has(name)) {
                return null;
            }
            const section = tableByName.get(name);
            if (!section) {
                return null;
            }
            const nextVisited = new Set(visited);
            nextVisited.add(name);
            const nested = [...section.content.matchAll(/##([^#]+)##/g)].map(match => match[1]);
            for (const reference of nested) {
                if (tableByName.has(reference)) {
                    const cycle = visit(reference, path.concat(name), nextVisited);
                    if (cycle) {
                        return cycle;
                    }
                }
            }
            return null;
        };
        const cycle = currentName ? visit(currentName, [], new Set()) : null;
        if (cycle) {
            warnings.push({ key: 'cycle', text: `Embedding cycle detected: ${cycle.join(' -> ')}.` });
        }
        return warnings;
    }

    get filterTargetOptions() {
        const options = [];
        const repeat = this.model.repeatRows || {};
        if (repeat.enabled && repeat.relationship && repeat.templateRowId) {
            options.push({
                label: `Repeated row ${repeat.templateRowId} (child record)`,
                value: `row:${repeat.templateRowId}`
            });
        }
        this.model.cols.forEach((column, index) => {
            const columnId = column.id || `Header ${index + 1}`;
            options.push({ label: `Column ${index + 1} (parent record)`, value: `column:${columnId}` });
        });
        return options;
    }

    get filterScopeHelp() {
        return this.selectedFilterTarget.startsWith('row:')
            ? 'The rule is evaluated against each related child record. Rows that fail are omitted.'
            : 'The rule is evaluated once against the parent record. A false result hides this column for the entire table.';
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

    get firstColumnChecked() {
        return Boolean(this.model.table.firstColumn);
    }

    get bandedRowsChecked() {
        return Boolean(this.model.table.banded);
    }

    get tableFontFamily() {
        return printedFont(this.model.table.fontFamily);
    }

    get tableFontSize() {
        return this.model.table.fontSize || '12px';
    }

    get headerFontColor() {
        return normalizeHexColor(this.model.table.headerFont, PRINT_DEFAULTS.headerFont);
    }

    get headerBackgroundColor() {
        return normalizeHexColor(this.model.table.headBackground, PRINT_DEFAULTS.headBackground);
    }

    get bodyFontColor() {
        return normalizeHexColor(this.model.table.bodyFont, '#000000');
    }

    get bodyBackgroundColor() {
        return normalizeHexColor(this.model.table.bodyBackground, PRINT_DEFAULTS.bodyBackground);
    }

    get borderColorValue() {
        return normalizeHexColor(this.model.table.borderColor, '#000000');
    }

    get tableDesignPresets() {
        return Object.values(TABLE_PRESETS).map(preset => ({
            ...preset,
            selected: this.model.table.presetId === preset.id,
            selectedClass: this.model.table.presetId === preset.id ? 'preset-tile is-selected' : 'preset-tile',
            previewCells: Array.from({ length: 9 }, (_, index) => {
                const row = Math.floor(index / 3);
                const col = index % 3;
                let background = row === 0 ? preset.headBackground : preset.bodyBackground;
                if (row > 0 && preset.banded && row === 2) {
                    background = preset.bandColor || '#f4f6f9';
                }
                if (row > 0 && preset.firstColumn && col === 0) {
                    background = preset.headBackground;
                }
                const color = row === 0 ? preset.headerFont : preset.bodyFont;
                const border = preset.borders === 'NoBorders'
                    ? 'border: none;'
                    : preset.borders === 'OutsideBorders'
                        ? [
                            row === 0 ? `border-top: 1px solid ${preset.borderColor};` : '',
                            row === 2 ? `border-bottom: 1px solid ${preset.borderColor};` : '',
                            col === 0 ? `border-left: 1px solid ${preset.borderColor};` : '',
                            col === 2 ? `border-right: 1px solid ${preset.borderColor};` : ''
                        ].join(' ')
                        : `border: 1px solid ${preset.borderColor};`;
                return {
                    key: `${preset.id}-${index}`,
                    style: `background-color: ${background}; color: ${color}; ${border}`
                };
            })
        }));
    }

    get tableDesignPreviewCells() {
        return Array.from({ length: 9 }, (_, index) => ({ key: `border-preview-${index}` }));
    }

    get borderStyleChoices() {
        return [
            { value: 'NoBorders', label: 'No Borders', previewClass: 'border-preview no-borders' },
            { value: 'AllBorders', label: 'All Borders', previewClass: 'border-preview all-borders' },
            { value: 'OutsideBorders', label: 'Outside Borders', previewClass: 'border-preview outside-borders' },
            { value: 'ThickOutsideBorders', label: 'Thick Outside Borders', previewClass: 'border-preview thick-outside-borders' },
            { value: 'ThickOutsideAllBorders', label: 'Thick Outside All Borders', previewClass: 'border-preview thick-outside-all-borders' }
        ].map(choice => ({
            ...choice,
            selected: this.model.table.borders === choice.value,
            selectedClass: this.model.table.borders === choice.value ? 'border-choice is-selected' : 'border-choice'
        }));
    }

    get newPageChecked() {
        return Boolean(this.model.newPage);
    }

    get repeatRowsEnabled() {
        return Boolean(this.model.repeatRows && this.model.repeatRows.enabled);
    }

    get repeatRowsRelationship() {
        return (this.model.repeatRows && this.model.repeatRows.relationship) || '';
    }

    get repeatRowsRelationshipOptions() {
        const options = this.childRelationshipOptions.map(option => ({ ...option }));
        const relationship = this.repeatRowsRelationship;
        if (relationship && !options.some(option => option.value === relationship)) {
            options.unshift({ label: `Unknown relationship (saved): ${relationship}`, value: relationship });
        }
        return options;
    }

    get repeatRowsTemplateId() {
        return (this.model.repeatRows && this.model.repeatRows.templateRowId) || 'row1';
    }

    get repeatRowsSortField() {
        return (this.model.repeatRows && this.model.repeatRows.sortField) || '';
    }

    get repeatRowsSortDirection() {
        return (this.model.repeatRows && this.model.repeatRows.sortDirection) || 'ASC';
    }

    get repeatRowsSortFieldOptions() {
        return this.optionsWithUnknown(
            [{ label: 'None', value: '' }, ...this.fieldOptions(this.childFieldOptions)],
            [this.repeatRowsSortField]
        );
    }

    get repeatChildFieldOptions() {
        return this.optionsWithUnknown(
            this.fieldOptions(this.childFieldOptions.filter(field => field.dataType !== 'REFERENCE')),
            [this.childFieldForInsert]
        );
    }

    get repeatChildNumericFieldOptions() {
        return this.optionsWithUnknown(
            this.fieldOptions(this.childFieldOptions.filter(field => NUMERIC_FIELD_TYPES.has(field.dataType))),
            [this.childNumericFieldForInsert]
        );
    }

    get repeatRowsLimit() {
        return (this.model.repeatRows && this.model.repeatRows.limit) || 100;
    }

    get childFieldInsertDisabled() {
        return this.isDisabled || !this.childObjectApiName || !this.childFieldForInsert;
    }

    get childTotalInsertDisabled() {
        return this.isDisabled || !this.childObjectApiName || !this.childNumericFieldForInsert || !this.repeatRowsTotalRowId;
    }

    get repeatRowsTemplateOptions() {
        return this.model.rows
            .filter(row => !row.header)
            .map((row, index) => ({ label: `Row ${index + 1}`, value: row.id }));
    }

    get repeatRowsTotalRowOptions() {
        return this.repeatRowsTemplateOptions.filter(option => option.value !== this.repeatRowsTemplateId);
    }

    get repeatRowsTotalRowId() {
        const options = this.repeatRowsTotalRowOptions;
        if (options.some(option => option.value === this.selectedTotalRowId)) {
            return this.selectedTotalRowId;
        }
        return options.length ? options[0].value : '';
    }

    get repeatRowsSortOptions() {
        return [
            { label: 'Ascending', value: 'ASC' },
            { label: 'Descending', value: 'DESC' }
        ];
    }

    get chartCategoryFieldOptions() {
        const savedField = this.chartSpec.categoryField || '';
        return this.optionsWithUnknown(
            [{ label: 'Choose a category field', value: '' }, ...this.fieldOptions(this.childFieldOptions.filter(field => field.dataType !== 'REFERENCE'))],
            [savedField]
        );
    }

    get chartNumericFieldOptions() {
        const savedFields = (Array.isArray(this.chartSpec.series) ? this.chartSpec.series : [])
            .map(series => series && series.field)
            .filter(Boolean);
        return this.optionsWithUnknown(
            this.fieldOptions(this.childFieldOptions.filter(field => NUMERIC_FIELD_TYPES.has(field.dataType))),
            savedFields
        );
    }

    fieldOptions(fields) {
        return (fields || [])
            .filter(field => field && field.apiName)
            .map(field => ({
                label: field.name && field.name !== field.apiName
                    ? `${field.name} (${field.apiName})`
                    : field.apiName,
                value: field.apiName
            }));
    }

    optionsWithUnknown(options, values) {
        const result = [...options];
        (values || []).filter(Boolean).forEach(value => {
            if (!result.some(option => option.value === value)) {
                result.push({ label: `Unknown field (saved): ${value}`, value });
            }
        });
        return result;
    }

    async loadChildRelationshipOptions() {
        if (!this.selectedObjectName) {
            return;
        }
        try {
            const relationships = await getTableChildRelationships({
                parentObjectApiName: this.selectedObjectName
            });
            this.childRelationshipOptions = (relationships || [])
                .filter(relationship => relationship && relationship.value && relationship.childObjectApiName)
                .map(relationship => ({
                    label: relationship.label || relationship.value,
                    value: relationship.value,
                    childObjectApiName: relationship.childObjectApiName
                }))
                .sort((left, right) => left.label.localeCompare(right.label));
            if (this.repeatRowsRelationship) {
                await this.loadChildFields(this.repeatRowsRelationship);
            }
        } catch (error) {
            this.fieldPickerError = (error && error.body && error.body.message) ||
                (error && error.message) || 'Unable to load child relationships.';
        }
    }

    async loadChildFields(relationshipName) {
        const request = ++this._childFieldsRequest;
        const relationship = this.childRelationshipOptions.find(option => option.value === relationshipName);
        this.childFieldOptions = [];
        this.childObjectApiName = relationship ? relationship.childObjectApiName : '';
        this.fieldPickerError = '';
        if (!relationship) {
            return;
        }
        try {
            const fields = await getFields({ selectedObject: relationship.childObjectApiName });
            if (request === this._childFieldsRequest) {
                this.childFieldOptions = (fields || []).filter(field => field && field.apiName);
            }
        } catch (error) {
            if (request === this._childFieldsRequest) {
                this.fieldPickerError = (error && error.body && error.body.message) ||
                    (error && error.message) || 'Unable to load fields for the selected child relationship.';
            }
        }
    }

    get chartSpec() {
        const spec = this.model.detailsExtensions && this.model.detailsExtensions.dxChartV1;
        return spec && typeof spec === 'object' && !Array.isArray(spec) ? spec : {};
    }

    get chartEnabled() {
        return Boolean(this.chartSpec.enabled);
    }

    get chartSummary() {
        const spec = this.chartSpec;
        const type = {
            horizontalBar: 'Bar', verticalBar: 'Column', stackedBar: 'Stacked column', donut: 'Donut', pie: 'Pie', line: 'Line', gauge: 'Gauge'
        }[spec.type || 'verticalBar'] || spec.type;
        const grouping = spec.type === 'gauge' ? Number(spec.target) > 0 : spec.categoryField;
        const ready = grouping && Array.isArray(spec.series) && spec.series.length;
        return `${type} chart: ${spec.title || 'Chart'}${ready ? '' : ' (choose the data in Chart settings)'}`;
    }

    handleChartSpecChange(event) {
        const target = event.target;
        const enabled = Boolean(event.detail && event.detail.checked !== undefined ? event.detail.checked : target.checked);
        this.commitChartSpec({ ...this.chartSpec, version: 1, source: 'dynamicRows', enabled });
    }

    handleChartSettings = async () => {
        const next = await DxcChartModal.open({
            size: 'large',
            description: 'Chart settings for this table',
            spec: JSON.parse(JSON.stringify(this.chartSpec)),
            categoryOptions: this.chartCategoryFieldOptions,
            valueOptions: this.chartNumericFieldOptions,
            readOnly: this.isDisabled
        });
        if (next) {
            this.commitChartSpec(next);
        }
    };

    commitChartSpec(spec) {
        const detailsExtensions = { ...(this.model.detailsExtensions || {}) };
        detailsExtensions.dxChartV1 = spec;
        this.commitTransform(model => ({ ...model, detailsExtensions }));
    }

    get currentFontFamily() {
        const cell = this.anchorModelCell;
        return printedFont((cell && cell.style.fontFamily) || this.model.table.fontFamily);
    }

    get currentFontSize() {
        const cell = this.anchorModelCell;
        return (cell && cell.style.fontSize) || this.model.table.fontSize || '12px';
    }

    pickedTextColor = null;

    get currentTextColor() {
        const picked = this.pickedTextColor;
        if (picked && picked.row === this.anchorCell.row && picked.col === this.anchorCell.col) {
            return picked.value;
        }
        const cell = this.anchorModelCell;
        const row = this.model.rows[this.anchorCell.row];
        const raw = (cell && cell.style.color) || (row && row.header ? this.model.table.headerFont : this.model.table.bodyFont);
        return normalizeHexColor(raw, row && row.header ? PRINT_DEFAULTS.headerFont : PRINT_DEFAULTS.bodyFont);
    }

    get currentFillColor() {
        const cell = this.anchorModelCell;
        const row = this.model.rows[this.anchorCell.row];
        const raw = (cell && cell.style.fill) || (row && row.header ? this.model.table.headBackground : this.model.table.bodyBackground);
        return normalizeHexColor(raw, row && row.header ? PRINT_DEFAULTS.headBackground : PRINT_DEFAULTS.bodyBackground);
    }

    get anchorModelCell() {
        const row = this.model.rows[this.anchorCell.row];
        return row ? row.cells[this.anchorCell.col] : null;
    }

    get tableClass() {
        const everyCellBordered = ['AllBorders', 'ThickOutsideAllBorders'].includes(this.model.table.borders);
        return everyCellBordered ? 'mytable editor-table' : 'mytable editor-table cell-guides';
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
        } else if (t.borders === 'ThickOutsideBorders') {
            parts.push(`border: 3px solid ${borderColor}`);
        } else if (t.borders === 'ThickOutsideAllBorders') {
            parts.push(`border: 2.5px solid ${borderColor}`);
        } else {
            parts.push('border: none');
        }
        return `${parts.join('; ')};`;
    }

    get headerRows() {
        return this.buildDisplayRows().filter(r => r.header);
    }

    get bodyRows() {
        return this.buildDisplayRows().filter(r => !r.header);
    }

    get mergeStatus() {
        return canMergeRange(this.model, this.selectedRange);
    }

    get mergeDisabled() {
        return this.isDisabled || !this.mergeStatus.canMerge;
    }

    get mergeTooltip() {
        return this.mergeStatus.reason;
    }

    get canSplitCell() {
        const cell = this.anchorModelCell;
        return Boolean(cell && ((cell.colspan || 1) > 1 || (cell.rowspan || 1) > 1));
    }

    get splitDisabled() {
        return this.isDisabled || !this.canSplitCell;
    }

    get splitTooltip() {
        return this.canSplitCell ? 'Split merged cell' : 'Select a merged cell to split';
    }

    get printablePageWidthPx() {
        return printableWidthFromTemplate(this.documenttemplaterecord);
    }

    get widthOverflowWarning() {
        if (!this.model || !Array.isArray(this.model.cols) || this.model.cols.length === 0) {
            return '';
        }
        const printablePx = this.printablePageWidthPx;
        let pxSum = 0;
        let pctSum = 0;
        let autoCount = 0;
        let explicitCount = 0;
        this.model.cols.forEach(col => {
            const raw = String(col.width || '').trim();
            if (!raw) {
                autoCount += 1;
                return;
            }
            const parsed = parseFloat(raw);
            if (!Number.isFinite(parsed) || parsed <= 0) {
                autoCount += 1;
                return;
            }
            explicitCount += 1;
            if (/%$/.test(raw)) {
                pctSum += parsed;
            } else {
                pxSum += parseCssLengthPx(raw, printablePx);
            }
        });
        if (explicitCount === 0) {
            return '';
        }
        const snoPx = this.model.table && this.model.table.serialNumbers
            ? parseFloat(computeSerialNumberWidth(this.model.table.fontSize)) || 0
            : 0;
        const pctAsPx = (pctSum / 100) * printablePx;
        const totalPx = snoPx + pxSum + pctAsPx + (autoCount * MIN_AUTO_COL_PX);
        if (pctSum > 100 && pxSum === 0) {
            return `Column widths add up to ${Math.round(pctSum)}%, which is wider than the page (100%). Columns will shrink to fit in the PDF and on the canvas.`;
        }
        if (totalPx > printablePx || pctSum > 100) {
            return `Set column widths (${Math.round(totalPx)} px) are wider than the printable page (${printablePx} px). Columns will shrink to fit in the PDF and on the canvas.`;
        }
        return '';
    }

    get colWidthMax() {
        return this.colWidthUnit === '%' ? 100 : 1200;
    }

    get colWidthStep() {
        return this.colWidthUnit === '%' ? 5 : 10;
    }

    // Width an Auto column has now, in the unit shown, so the stepper moves from it and not from 1.
    autoWidthFor(colIdx) {
        const isPercent = this.colWidthUnit === '%';
        const cells = [...this.template.querySelectorAll('.table-cell')];
        const cell = cells.find(el => Number(el.dataset.col) === colIdx && !(el.colSpan > 1));
        const table = this.template.querySelector('.editor-table');
        const px = cell ? cell.offsetWidth : 0;
        const tablePx = table ? table.offsetWidth : 0;
        if (isPercent) {
            if (px > 0 && tablePx > 0) {
                return Math.max(1, Math.round((px / tablePx) * 100));
            }
            return Math.max(1, Math.round(100 / Math.max(1, this.model.cols.length)));
        }
        return px > 0 ? Math.round(px) : 100;
    }

    get colWidthItems() {
        const headerRow = this.model.rows[0] && this.model.rows[0].header ? this.model.rows[0] : null;
        return this.model.cols.map((col, idx) => {
            const rawWidth = String(col.width || '').trim();
            const parsed = parseFloat(rawWidth);
            const numericValue = Number.isFinite(parsed) && parsed > 0 ? parsed : '';
            const rawHeader = headerRow && headerRow.cells[idx] ? headerRow.cells[idx].html : '';
            const plainHeader = decodeHtmlEntities(String(rawHeader || '').replace(/<[^>]*>/g, '')).trim();
            return {
                key: col.id || `col-${idx}`,
                index: idx,
                label: plainHeader || `Column ${idx + 1}`,
                numericValue,
                autoValue: numericValue === '' ? this.autoWidthFor(idx) : undefined,
                onChange: ({ value, source }) => this.applyColWidthFromStepper(idx, value, source)
            };
        });
    }

    get colGripItems() {
        const lastIdx = this.model.cols.length - 1;
        return this.model.cols.map((col, idx) => {
            const isSelected = this.selectionMode === 'col' && this.selectedColIndex === idx;
            return {
                key: col.id || `col-grip-${idx}`,
                index: idx,
                isLast: idx === lastIdx,
                title: `Select column ${idx + 1}`,
                gripClass: isSelected ? 'col-grip is-selected' : 'col-grip',
                menuOpen: this.openColMenuIndex === idx,
                moveLeftDisabled: this.isDisabled || idx === 0,
                moveRightDisabled: this.isDisabled || idx === lastIdx
            };
        });
    }

    get contextMenuStyle() {
        return `left: ${this.contextMenuX}px; top: ${this.contextMenuY}px;`;
    }

    buildDisplayRows() {
        const hasSerial = Boolean(this.model.table.serialNumbers);
        const { startRow, endRow, startCol, endCol } = this.selectedRange;
        const lastRowIdx = this.model.rows.length - 1;
        const firstBodyIdx = this.model.rows.findIndex(r => !r.header);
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
                    inlineStyle: buildCellStyle(cell, row, this.model, colWidth, rIdx, cIdx),
                    cellClass: classes.join(' ')
                });
            });
            const isRowSelected = this.selectionMode === 'row' && this.selectedRowIndex === rIdx;
            return {
                key: row.id || `row-${rIdx}`,
                rowIndex: rIdx,
                isLast: rIdx === lastRowIdx,
                header: row.header,
                hasSerial,
                serialLabel: row.header ? 'S.No' : String(bodyIndex),
                serialNumberStyle: buildSerialNumberStyle(
                    this.model.table,
                    row.header,
                    rIdx,
                    this.model.rows.length,
                    this.model.cols.length
                ),
                gripClass: isRowSelected ? 'row-grip is-selected' : 'row-grip',
                gripTitle: row.header ? 'Select header row' : `Select row ${bodyIndex}`,
                menuOpen: this.openRowMenuIndex === rIdx,
                moveUpDisabled: this.isDisabled || row.header || rIdx <= firstBodyIdx,
                moveDownDisabled: this.isDisabled || row.header || rIdx >= lastRowIdx,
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
            // Compare without the spelling of self-closing tags: the model may hold <br/> (merge) while the DOM gives <br />.
            const sameSpelling = html => html.replace(/\s*\/>/g, ' />');
            if (sameSpelling(domHtml) !== sameSpelling(normalizeCellHtml(cell.html || ''))) {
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

    // Both marks only matter for the window click handler of the SAME click dispatch, so they are cleared right after it.
    // Otherwise a mark the window handler never consumed would swallow a later, genuine outside click.
    ignoreOpeningClick(value) {
        this._ignoreNextWindowClick = value;
        if (value) {
            // eslint-disable-next-line @lwc/lwc/no-async-operation
            setTimeout(() => {
                this._ignoreNextWindowClick = false;
            }, 0);
        }
    }

    // Outside-click close: a transparent backdrop (window click listeners do not fire under Lightning Web Security).
    get isAnyMenuOpen() {
        return this.openColMenuIndex !== null || this.openRowMenuIndex !== null ||
            this.showColWidthsPopover || this.showTableDesignPopover || this.showTableMenu ||
            this.showSectionsPopover || this.showHelpPopover || this.contextMenuOpen;
    }

    get metaBarClass() {
        return this.isAnyMenuOpen ? 'meta-bar meta-bar-raised' : 'meta-bar';
    }

    get formattingBarClass() {
        return this.isAnyMenuOpen ? 'formatting-bar meta-bar-raised' : 'formatting-bar';
    }

    handleBackdropClick = event => {
        if (event && event.type === 'contextmenu') {
            event.preventDefault();
        }
        this.closeAllMenus();
    };

    handleInsidePanelClick = event => {
        this._insideClickEvent = event;
        this._insideClickStamp = event.timeStamp;
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => {
            this._insideClickEvent = null;
            this._insideClickStamp = null;
        }, 0);
    };

    closeAllMenus() {
        this.openColMenuIndex = null;
        this.openRowMenuIndex = null;
        this.showColWidthsPopover = false;
        this.showTableDesignPopover = false;
        this.showTableMenu = false;
        this.showInsertTableGrid = false;
        this.showSectionsPopover = false;
        this.showHelpPopover = false;
        this.contextMenuOpen = false;
        const currencyPicker = this.template.querySelector('c-dx-currency-picker');
        if (currencyPicker && currencyPicker.isOpen) {
            currencyPicker.close();
        }
    }

    resetSelection() {
        this.anchorCell = { row: 0, col: 0 };
        this.selectedRange = { startRow: 0, startCol: 0, endRow: 0, endCol: 0 };
        this.selectionMode = 'cell';
        this.selectedColIndex = null;
        this.selectedRowIndex = null;
        this.closeAllMenus();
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

    handleSectionCss = async () => {
        const result = await DxSectionCss.open({
            size: 'small',
            css: this.model.wrapperStyle,
            readOnly: this.isDisabled,
            hideShadedBox: true
        });
        if (result && result.css !== (this.model.wrapperStyle || '')) {
            this.commitTransform(m => ({ ...m, wrapperStyle: result.css }));
        }
    };

    handleRepeatRowsChange(event) {
        const key = event.currentTarget.dataset.repeatKey;
        const target = event.target;
        let value = key === 'enabled'
            ? Boolean(event.detail && event.detail.checked !== undefined ? event.detail.checked : target.checked)
            : (event.detail && event.detail.value !== undefined ? event.detail.value : target.value);
        if (!key) {
            return;
        }
        if (key === 'limit') {
            const parsedLimit = parseInt(value, 10);
            value = Number.isFinite(parsedLimit) ? Math.min(200, Math.max(1, parsedLimit)) : 100;
            if (target && String(target.value) !== String(value)) {
                target.value = value; // show the limit that is kept
            }
        }
        const defaults = {
            enabled: false,
            relationship: '',
            templateRowId: 'row1',
            sortField: '',
            sortDirection: 'ASC',
            limit: 100
        };
        const current = this.model.repeatRows || {};
        const currentValue = current[key] !== undefined ? current[key] : defaults[key];
        if (String(currentValue) === String(value)) {
            return;
        }

        const repeatRows = { ...(this.model.repeatRows || {}), [key]: value };
        const detailsExtensions = { ...(this.model.detailsExtensions || {}) };
        const previousExtension = detailsExtensions.dxTableV1 || {};
        detailsExtensions.dxTableV1 = {
            ...previousExtension,
            version: 1,
            repeat: { ...(previousExtension.repeat || {}), ...repeatRows }
        };
        this.commitTransform(model => ({ ...model, repeatRows, detailsExtensions }));
        if (key === 'relationship') {
            this.childFieldForInsert = '';
            this.childNumericFieldForInsert = '';
            this.loadChildFields(value);
        }
    }

    handleChildFieldForInsertChange(event) {
        this.childFieldForInsert = event.detail.value;
    }

    handleChildNumericFieldForInsertChange(event) {
        this.childNumericFieldForInsert = event.detail.value;
    }

    handleTotalTokenRowChange(event) {
        this.selectedTotalRowId = event.detail.value;
    }

    handleInsertChildToken(event) {
        if (this.isDisabled || !this.childObjectApiName) {
            return;
        }
        const tokenKind = event.currentTarget.dataset.tokenKind;
        const field = tokenKind === 'total' ? this.childNumericFieldForInsert : this.childFieldForInsert;
        if (!field) {
            return;
        }
        const targetRowId = tokenKind === 'total' ? this.repeatRowsTotalRowId : this.repeatRowsTemplateId;
        const rowIndex = this.model.rows.findIndex(row => row.id === targetRowId);
        const row = this.model.rows[rowIndex];
        const colIndex = row ? row.cells.findIndex(cell => !cell.hidden) : -1;
        if (rowIndex < 0 || colIndex < 0) {
            this.showToast('Token not inserted', tokenKind === 'total'
                ? 'Add a fixed summary row to insert a total token.'
                : 'Choose a visible template row cell first.', 'error');
            return;
        }
        this.syncActiveCellsToModel();
        this._savedCell = { row: rowIndex, col: colIndex };
        this._savedSelectionRange = null;
        this._savedSelectionOffsets = null;
        this.handleMergeFieldInsert(tokenKind === 'total'
            ? `{{total:${field}}}`
            : `{!${this.childObjectApiName}.${field}}`);
    }

    // ----- Cell interaction & keyboard -----

    handleCellMouseDown(event) {
        this.closeAllMenus();
        if (event.button === 2) {
            // A right click must not collapse the selection (Merge cells needs it); the context menu selects a cell outside it.
            event.preventDefault();
            return;
        }
        this.selectionMode = 'cell';
        this.selectedColIndex = null;
        this.selectedRowIndex = null;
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
        if (this.anchorCell.row === row && this.anchorCell.col === col && this.selectionMode === 'cell') {
            return;
        }
        this.selectionMode = 'cell';
        this.selectedColIndex = null;
        this.selectedRowIndex = null;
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
        this.alignColumnGrips(); // automatic column widths follow the text while it is typed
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
            this.closeAllMenus();
            this.selectionMode = 'cell';
            this.selectedColIndex = null;
            this.selectedRowIndex = null;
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

    rememberCellSelection() {
        const activeCell = this.template.querySelector('.cell-editor:focus');
        const row = activeCell ? Number(activeCell.dataset.row) : this.anchorCell.row;
        const col = activeCell ? Number(activeCell.dataset.col) : this.anchorCell.col;
        this._savedCell = { row, col };
        this._savedSelectionRange = null;
        this._savedSelectionOffsets = null;
        const selection = document.getSelection();
        if (selection && selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const editor = this.template.querySelector(`.cell-editor[data-row="${row}"][data-col="${col}"]`);
            const startEditor = getCellEditorForNode(range.startContainer);
            const endEditor = getCellEditorForNode(range.endContainer);
            if (editor && startEditor && endEditor &&
                Number(startEditor.dataset.row) === row && Number(startEditor.dataset.col) === col &&
                Number(endEditor.dataset.row) === row && Number(endEditor.dataset.col) === col) {
                this._savedSelectionRange = range.cloneRange();
                this._savedSelectionOffsets = {
                    start: getTextOffset(editor, range.startContainer, range.startOffset),
                    end: getTextOffset(editor, range.endContainer, range.endOffset)
                };
            }
        }
    }

    getTextPositionAtOffset(root, characterOffset) {
        const walker = document.createTreeWalker(root, 4);
        let remaining = characterOffset;
        let textNode = walker.nextNode();
        while (textNode) {
            const length = (textNode.textContent || '').length;
            if (remaining <= length) {
                return { node: textNode, offset: remaining };
            }
            remaining -= length;
            textNode = walker.nextNode();
        }
        return { node: root, offset: root.childNodes.length };
    }

    handleToolbarMouseDown = () => {
        this.rememberCellSelection();
        this._selectionCapturePending = true;
    };

    insertAtSavedCell(createNode) {
        const point = this._savedCell || this.anchorCell;
        const row = Number(point.row);
        const col = Number(point.col);
        const editor = this.template.querySelector(`.cell-editor[data-row="${row}"][data-col="${col}"]`);
        if (!editor) {
            this._savedSelectionRange = null;
            this._savedCell = null;
            return;
        }

        this.syncActiveCellsToModel();
        editor.focus();
        const selection = document.getSelection();
        const range = this._savedSelectionRange;
        const rangeEditor = range ? getCellEditorForNode(range.startContainer) : null;
        let insertedNode;
        if (selection && this._savedSelectionOffsets) {
            const start = this.getTextPositionAtOffset(editor, this._savedSelectionOffsets.start);
            const end = this.getTextPositionAtOffset(editor, this._savedSelectionOffsets.end);
            selection.removeAllRanges();
            const restoredRange = document.createRange();
            restoredRange.setStart(start.node, start.offset);
            restoredRange.setEnd(end.node, end.offset);
            selection.addRange(restoredRange);
            restoredRange.deleteContents();
            insertedNode = createNode();
            restoredRange.insertNode(insertedNode);
            restoredRange.setStartAfter(insertedNode);
            restoredRange.collapse(true);
            selection.removeAllRanges();
            selection.addRange(restoredRange);
        } else if (selection && range && rangeEditor &&
            Number(rangeEditor.dataset.row) === row && Number(rangeEditor.dataset.col) === col) {
            selection.removeAllRanges();
            selection.addRange(range);
            range.deleteContents();
            insertedNode = createNode();
            range.insertNode(insertedNode);
            range.setStartAfter(insertedNode);
            range.collapse(true);
            selection.removeAllRanges();
            selection.addRange(range);
        } else {
            insertedNode = createNode();
            editor.appendChild(insertedNode);
        }

        // eslint-disable-next-line @lwc/lwc/no-inner-html
        const html = normalizeCellHtml(editor.innerHTML);
        this._writtenHtml.set(editor, html);
        this.commitModel(setCellHtml(this.model, row, col, html));
        this._savedSelectionRange = null;
        this._savedSelectionOffsets = null;
        this._savedCell = null;
        this._selectionCapturePending = false;
    }

    handleMergeFieldInsert = mergeFieldText => {
        this.insertAtSavedCell(() => document.createTextNode(mergeFieldText));
    };

    handleImageInsert = image => {
        if (!image || !image.id || !/^[a-zA-Z0-9]{15,18}$/.test(image.id)) {
            this.showToast('Image not inserted', 'The selected file has an invalid ID.', 'error');
            return;
        }
        let resizedImages;
        try {
            resizedImages = this._resizedImagesData ? JSON.parse(this._resizedImagesData) : [];
        } catch (error) {
            this.showToast('Image not inserted', 'The resized image data is invalid and could not be updated.', 'error');
            return;
        }
        if (resizedImages === null) {
            resizedImages = [];
        }
        if (!Array.isArray(resizedImages)) {
            this.showToast('Image not inserted', 'The resized image data is invalid and could not be updated.', 'error');
            return;
        }
        if (!resizedImages.some(item => item && item.oCVID === image.id)) {
            resizedImages.push({ oCVID: image.id });
            this._resizedImagesData = JSON.stringify(resizedImages);
        }
        this.insertAtSavedCell(() => {
            const img = document.createElement('img');
            img.setAttribute('height', `${image.height}px`);
            img.setAttribute('width', `${image.width}px`);
            img.setAttribute('src', `/sfc/servlet.shepherd/version/download/${image.id}`);
            // the screen otherwise keeps the picture's own proportions and shows another shape than the PDF prints
            img.setAttribute('style', `width: ${image.width}px; height: ${image.height}px;`);
            return img;
        });
    };

    handleAddMergeField = () => {
        if (this.isDisabled) {
            return;
        }
        if (!this._selectionCapturePending) {
            this.rememberCellSelection();
        }
        this._selectionCapturePending = false;
        DxcTableMergeField.open({
            size: 'medium',
            selectedObjectName: this.selectedObjectName,
            whenInsert: this.handleMergeFieldInsert
        });
    };

    handleToggleCurrencyPicker = event => {
        if (this.isDisabled) {
            return;
        }
        if (!this._selectionCapturePending) {
            this.rememberCellSelection();
        }
        this._selectionCapturePending = false;
        const picker = this.template.querySelector('c-dx-currency-picker');
        const wasOpen = picker && picker.isOpen;
        this.closeAllMenus();
        if (picker && !wasOpen) {
            picker.open(event && event.currentTarget);
            this.ignoreOpeningClick(true);
        }
    };

    handleCurrencySelect = event => {
        if (this.isDisabled) {
            return;
        }
        const symbol = event.detail && event.detail.symbol;
        if (!symbol) {
            return;
        }
        this.handleMergeFieldInsert(symbol);
    };

    handleCurrencyPickerClose = event => {
        if (event.detail && event.detail.reason === 'escape') {
            const point = this._savedCell || this.anchorCell;
            const editor = this.template.querySelector(`.cell-editor[data-row="${point.row}"][data-col="${point.col}"]`);
            if (editor && typeof editor.focus === 'function') {
                editor.focus();
            }
            const selection = document.getSelection();
            if (selection && this._savedSelectionOffsets && editor) {
                const start = this.getTextPositionAtOffset(editor, this._savedSelectionOffsets.start);
                const end = this.getTextPositionAtOffset(editor, this._savedSelectionOffsets.end);
                selection.removeAllRanges();
                const restored = document.createRange();
                restored.setStart(start.node, start.offset);
                restored.setEnd(end.node, end.offset);
                selection.addRange(restored);
            }
        }
    };

    handleAddImage = () => {
        if (this.isDisabled) {
            return;
        }
        if (!this._selectionCapturePending) {
            this.rememberCellSelection();
        }
        this._selectionCapturePending = false;
        DxcTableImage.open({
            size: 'large',
            whenInsert: this.handleImageInsert
        });
    };

    handleToggleSectionsPopover = () => {
        if (!this._selectionCapturePending) {
            this.rememberCellSelection();
        }
        this._selectionCapturePending = false;
        const nextOpen = !this.showSectionsPopover;
        this.closeAllMenus();
        this.showSectionsPopover = nextOpen;
        this.ignoreOpeningClick(nextOpen);
    };

    handleInsertSection = event => {
        const name = event.currentTarget.dataset.sectionName;
        if (!name || this.isDisabled) {
            return;
        }
        this.handleMergeFieldInsert(`##${name}##`);
        this.showSectionsPopover = false;
    };

    handleToggleFiltersPopover = async () => {
        if (this.isDisabled) {
            return;
        }
        this.closeAllMenus();
        const targetOptions = this.filterTargetOptions;
        const selectedTarget = targetOptions.some(option => option.value === this.selectedFilterTarget)
            ? this.selectedFilterTarget
            : (targetOptions.length ? targetOptions[0].value : '');
        const initialState = await this.loadTableFilterEditor(selectedTarget);
        DxcTableFilterModal.open({
            size: 'large',
            description: 'Configure row and column filters for this table',
            targetOptions,
            selectedFilterTarget: selectedTarget,
            initialState,
            readOnly: this.isDisabled,
            whenTargetChange: target => this.loadTableFilterEditor(target),
            whenSave: (target, definition) => this.updateTableFilter(target, definition),
            whenClear: target => this.updateTableFilter(target, null)
        });
    };

    getFilterDefinition(target) {
        const [scope, key] = String(target || '').split(':');
        const scopeName = scope === 'row' ? 'rows' : (scope === 'column' ? 'columns' : '');
        const extension = (this.model.detailsExtensions || {}).dxTableV1 || {};
        const filters = extension.filters || {};
        return scopeName && filters[scopeName] ? filters[scopeName][key] : undefined;
    }

    async loadTableFilterEditor(target = this.selectedFilterTarget) {
        this.selectedFilterTarget = target;
        this.filterReady = false;
        this.filterError = '';
        this.filterConditions = [];
        this.filterExpression = '';
        if (!this.selectedFilterTarget) {
            this.filterError = 'Select a filter target. For row rules, configure a related-record row first.';
            return { error: this.filterError };
        }
        const isRowScope = this.selectedFilterTarget.startsWith('row:');
        const repeat = this.model.repeatRows || {};
        try {
            const wrapper = await getTableFilterFields({
                parentObjectApiName: this.selectedObjectName,
                childRelationshipName: isRowScope ? repeat.relationship : '',
                rowScope: isRowScope
            });
            this.filterFieldWrapper = wrapper || [];
            const definition = this.getFilterDefinition(this.selectedFilterTarget);
            this.filterExpression = definition && definition.expression ? definition.expression : '';
            if (definition && Array.isArray(definition.conditions) && definition.conditions.length) {
                const conditions = definition.conditions.map(condition => ({
                    Name: String(condition.conditionName || '').trim(),
                    DxCPQ__Evaluation_Object__c: condition.selectedObject,
                    DxCPQ__Condition_Field__c: condition.selectedField,
                    DxCPQ__Operator__c: condition.operator,
                    DxCPQ__Value__c: condition.value,
                    DxCPQ__DataType__c: condition.dataType,
                    DxCPQ__ConditionIndex__c: condition.conditionIndex
                }));
                const conditionMap = new Map(conditions.map(condition => [condition.Name, condition]));
                const hierarchy = createRuleConditionHierarcy(this.filterExpression, conditionMap, this.filterFieldWrapper);
                this.filterConditions = hierarchy.listOfConditions || [];
                this.filterGlobalValue = hierarchy.selectedGlobalValue || 'allConditionsAreMet';
            } else {
                this.filterGlobalValue = 'allConditionsAreMet';
            }
            this.filterReady = true;
            return {
                fieldWrapper: this.filterFieldWrapper,
                conditions: this.filterConditions,
                expression: this.filterExpression,
                globalValue: this.filterGlobalValue,
                scopeHelp: this.filterScopeHelp
            };
        } catch (error) {
            this.filterError = (error && error.body && error.body.message) || (error && error.message) || 'Unable to load filter fields.';
            return { error: this.filterError };
        }
    }

    updateTableFilter(target, definition) {
        const [scope, key] = String(target || '').split(':');
        if (!key || !['row', 'column'].includes(scope)) {
            throw new Error('Choose a valid filter target before applying the filter.');
        }
        const scopeName = scope === 'row' ? 'rows' : 'columns';
        const detailsExtensions = { ...(this.model.detailsExtensions || {}) };
        const previousExtension = detailsExtensions.dxTableV1 || {};
        const previousFilters = previousExtension.filters || {};
        const scopedRules = { ...(previousFilters[scopeName] || {}) };
        if (definition) {
            scopedRules[key] = definition;
        } else {
            delete scopedRules[key];
        }
        const filters = { ...previousFilters, [scopeName]: scopedRules };
        detailsExtensions.dxTableV1 = { ...previousExtension, version: 1, filters };
        this.commitTransform(model => ({ ...model, detailsExtensions }));
    }

    handleToggleHelp = () => {
        const nextOpen = !this.showHelpPopover;
        this.closeAllMenus();
        this.showHelpPopover = nextOpen;
        this.ignoreOpeningClick(nextOpen);
    };

    handleGridHover = event => {
        const rows = Number(event.currentTarget.dataset.rows);
        const cols = Number(event.currentTarget.dataset.cols);
        if (rows !== this.gridHoverRows || cols !== this.gridHoverCols) {
            this.gridHoverRows = rows;
            this.gridHoverCols = cols;
        }
    };

    hasTableContent() {
        return this.model.rows.some(row => row.cells.some(cell => {
            if (!cell || cell.hidden) {
                return false;
            }
            return String(cell.html || '')
                .replace(/<[^>]*>/g, '')
                .replace(/&nbsp;|&#160;|&#xA0;/gi, '')
                .trim().length > 0 || /<(img|br)\b/i.test(cell.html || '');
        }));
    }

    createTableFromGrid(rows, cols) {
        this.flushTypingBurst();
        this.model = newTable(rows, cols);
        this.history = new History(this.model);
        this._needsInitialTable = false;
        this.showInitialPasteArea = false;
        this.showTableMenu = false;
        this.showInsertTableGrid = false;
        this.resetSelection();
        this._forceSyncCellHtml = true;
        this.markDirty();
    }

    handleGridChoice = async event => {
        if (this.isDisabled) {
            return;
        }
        const rows = Number(event.currentTarget.dataset.rows);
        const cols = Number(event.currentTarget.dataset.cols);
        if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 1 || rows > 10 || cols < 1 || cols > 10) {
            return;
        }
        if (!this._needsInitialTable && this.hasTableContent()) {
            const confirmed = await LightningConfirm.open({
                label: 'Insert table',
                message: 'Replace the current table and its contents?',
                variant: 'header'
            });
            if (!confirmed) {
                return;
            }
        }
        this.createTableFromGrid(rows, cols);
    };

    handleToggleInsertTableGrid = () => {
        this.showInsertTableGrid = !this.showInsertTableGrid;
    };

    handleShowInitialPasteArea = () => {
        this.showInitialPasteArea = true;
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => {
            const pasteArea = this.template.querySelector('.initial-paste-area');
            if (pasteArea) {
                pasteArea.focus();
            }
        }, 0);
    };

    handleInitialPaste = event => {
        if (this.isDisabled || !event.clipboardData) {
            return;
        }
        event.preventDefault();
        const pasted = fromClipboard(
            event.clipboardData.getData('text/plain') || '',
            event.clipboardData.getData('text/html') || ''
        );
        this.flushTypingBurst();
        this.model = pasted;
        this.history = new History(this.model);
        this._needsInitialTable = false;
        this.showInitialPasteArea = false;
        this.resetSelection();
        this._forceSyncCellHtml = true;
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

    // Selected text is formatted on its own; without a text selection the button works on the selected cell or cells.
    applyTextStyle(command, key) {
        if (this.isDisabled) {
            return;
        }
        const { startRow, startCol, endRow, endCol } = this.selectedRange;
        const selection = window.getSelection();
        // isCollapsed is not reliable inside a shadow tree, the selected text is
        if (startRow === endRow && startCol === endCol && selection && String(selection).length > 0) {
            this.applyExecCommand(command);
            return;
        }
        this.syncActiveCellsToModel();
        const cell = this.model.rows[this.anchorCell.row] && this.model.rows[this.anchorCell.row].cells[this.anchorCell.col];
        const on = !(cell && cell.style[key]);
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { [key]: on }));
    }

    get boldPressed() {
        return this.isStylePressed('bold');
    }

    get italicPressed() {
        return this.isStylePressed('italic');
    }

    get underlinePressed() {
        return this.isStylePressed('underline');
    }

    get strikePressed() {
        return this.isStylePressed('strike');
    }

    get boldVariant() {
        return this.boldPressed ? 'brand' : '';
    }

    get italicVariant() {
        return this.italicPressed ? 'brand' : '';
    }

    get underlineVariant() {
        return this.underlinePressed ? 'brand' : '';
    }

    get strikeVariant() {
        return this.strikePressed ? 'brand' : '';
    }

    isStylePressed(key) {
        const cell = this.anchorModelCell;
        return !!(cell && cell.style && cell.style[key]);
    }

    handleBoldClick = () => {
        this.applyTextStyle('bold', 'bold');
    };

    handleItalicClick = () => {
        this.applyTextStyle('italic', 'italic');
    };

    handleUnderlineClick = () => {
        this.applyTextStyle('underline', 'underline');
    };

    handleStrikeClick = () => {
        this.applyTextStyle('strikeThrough', 'strike');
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
        // the colour is written into the cell text, so the swatch has to be told or it keeps showing the old one
        this.pickedTextColor = { row: this.anchorCell.row, col: this.anchorCell.col, value };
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
        this.insertRowAt(this.anchorCell.row, 'before');
    };

    handleInsertRowBelow = () => {
        this.insertRowAt(this.anchorCell.row, 'after');
    };

    handleDeleteRow = () => {
        this.deleteRowAt(this.anchorCell.row);
    };

    handleInsertColLeft = () => {
        this.insertColAt(this.anchorCell.col, 'before');
    };

    handleInsertColRight = () => {
        this.insertColAt(this.anchorCell.col, 'after');
    };

    handleDeleteCol = () => {
        this.deleteColAt(this.anchorCell.col);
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

    handleFirstColumnToggle(event) {
        const on = Boolean(event.detail && event.detail.checked !== undefined
            ? event.detail.checked
            : (event.target && event.target.checked));
        if (on === this.firstColumnChecked) {
            return;
        }
        this.commitTransform(m => setFirstColumn(m, on));
    }

    handleBandedRowsToggle(event) {
        const on = Boolean(event.detail && event.detail.checked !== undefined
            ? event.detail.checked
            : (event.target && event.target.checked));
        if (on === this.bandedRowsChecked) {
            return;
        }
        this.commitTransform(m => setBanded(m, on));
    }

    handleToggleTableDesign = () => {
        if (this.isDisabled) {
            return;
        }
        const nextOpen = !this.showTableDesignPopover;
        this.closeAllMenus();
        this.showTableDesignPopover = nextOpen;
        this.ignoreOpeningClick(nextOpen);
    };

    handleApplyTablePreset = event => {
        const presetId = event.currentTarget.dataset.presetId;
        if (!presetId || this.isDisabled) {
            return;
        }
        this.commitTransform(m => applyPreset(m, presetId));
    };

    handleTableFontFamilyChange(event) {
        const value = event.detail && event.detail.value !== undefined
            ? event.detail.value
            : (event.target ? event.target.value : '');
        if (!value || value === this.tableFontFamily) {
            return;
        }
        this.commitTransform(m => setTableDesign(m, { fontFamily: value }));
    }

    handleTableFontSizeChange(event) {
        const value = event.detail && event.detail.value !== undefined
            ? event.detail.value
            : (event.target ? event.target.value : '');
        if (!value || value === this.tableFontSize) {
            return;
        }
        this.commitTransform(m => setTableDesign(m, { fontSize: value }));
    }

    handleTableColorChange(event) {
        const key = event.currentTarget.dataset.designKey;
        const value = normalizeHexColor(event.target && event.target.value);
        const currentValues = {
            headerFont: this.headerFontColor,
            headBackground: this.headerBackgroundColor,
            bodyFont: this.bodyFontColor,
            bodyBackground: this.bodyBackgroundColor,
            borderColor: this.borderColorValue
        };
        if (!key || !value || currentValues[key] === value) {
            return;
        }
        this.commitTransform(m => setTableDesign(m, { [key]: value }));
    }

    handleBorderChoice = event => {
        const value = event.currentTarget.dataset.borderStyle;
        if (!value || value === this.model.table.borders || this.isDisabled) {
            return;
        }
        this.commitTransform(m => setTableDesign(m, { borders: value }));
    };

    // ----- Shared structure helpers -----

    insertRowAt(rowIndex, position) {
        const prevRows = this.model.rows.length;
        const next = this.commitTransform(m => insertRow(m, rowIndex, position), { syncDom: true });
        if (next.rows.length === prevRows) {
            this.showToast('Row limit reached', 'Maximum of 20 body rows reached.', 'warning');
        }
    }

    insertColAt(colIndex, position) {
        const prevCols = this.model.cols.length;
        const next = this.commitTransform(m => insertColumn(m, colIndex, position), { syncDom: true });
        if (next.cols.length === prevCols) {
            this.showToast('Column limit reached', 'Maximum of 10 columns reached.', 'warning');
        }
    }

    deleteRowAt(rowIndex) {
        const row = this.model.rows[rowIndex];
        if (row && row.header) {
            this.showToast('Cannot delete row', 'Cannot delete the header row. Uncheck Header row instead.', 'warning');
            return;
        }
        const prevRows = this.model.rows.length;
        const next = this.commitTransform(m => deleteRow(m, rowIndex), { syncDom: true });
        if (next.rows.length === prevRows) {
            this.showToast('Cannot delete row', 'Table must have at least 1 body row.', 'warning');
        }
    }

    deleteColAt(colIndex) {
        const prevCols = this.model.cols.length;
        const next = this.commitTransform(m => deleteColumn(m, colIndex), { syncDom: true });
        if (next.cols.length === prevCols) {
            this.showToast('Cannot delete column', 'Table must have at least 1 column.', 'warning');
        }
    }

    clearRangeCells(range) {
        const r1 = Math.max(0, Math.min(range.startRow, range.endRow));
        const r2 = Math.min(this.model.rows.length - 1, Math.max(range.startRow, range.endRow));
        const c1 = Math.max(0, Math.min(range.startCol, range.endCol));
        const c2 = Math.min(this.model.cols.length - 1, Math.max(range.startCol, range.endCol));
        this.commitTransform(m => {
            let next = m;
            for (let r = r1; r <= r2; r++) {
                for (let c = c1; c <= c2; c++) {
                    if (!next.rows[r].cells[c].hidden) {
                        next = clearCell(next, r, c);
                    }
                }
            }
            return next;
        }, { syncDom: true });
    }

    // ----- T3: Merge, Split, Clear, Column Widths, Grips, Resize, Context Menu, Paste -----

    handleMergeCells = () => {
        if (this.mergeDisabled) {
            return;
        }
        const r1 = Math.min(this.selectedRange.startRow, this.selectedRange.endRow);
        const c1 = Math.min(this.selectedRange.startCol, this.selectedRange.endCol);
        this.commitTransform(m => mergeCells(m, this.selectedRange), { syncDom: true });
        this.anchorCell = { row: r1, col: c1 };
        this.selectedRange = { startRow: r1, endRow: r1, startCol: c1, endCol: c1 };
        this.selectionMode = 'cell';
    };

    handleSplitCell = () => {
        if (this.splitDisabled) {
            return;
        }
        this.commitTransform(m => splitCell(m, this.anchorCell.row, this.anchorCell.col), { syncDom: true });
    };

    handleClearCell = () => {
        if (this.isDisabled) {
            return;
        }
        this.pickedTextColor = null;
        this.clearRangeCells(this.selectedRange);
    };

    handleToggleTableMenu = () => {
        if (this.isDisabled) {
            return;
        }
        const nextOpen = !this.showTableMenu;
        this.closeAllMenus();
        this.showTableMenu = nextOpen;
        this.ignoreOpeningClick(nextOpen);
    };

    handleClearTable = async () => {
        this.showTableMenu = false;
        this.showInsertTableGrid = false;
        if (this.isDisabled) {
            return;
        }
        const confirmed = await LightningConfirm.open({
            message: 'Clear all cell contents of this table? The structure stays; you can undo.',
            label: 'Clear table',
            theme: 'warning'
        });
        if (!confirmed) {
            return;
        }
        this.commitTransform(m => clearTable(m), { syncDom: true });
    };

    handleToggleColWidthsPopover = () => {
        if (this.isDisabled) {
            return;
        }
        const nextOpen = !this.showColWidthsPopover;
        this.closeAllMenus();
        if (nextOpen) {
            const firstWithUnit = this.model.cols.find(c => /%$/.test(String(c.width || '').trim()));
            this.colWidthUnit = firstWithUnit ? '%' : 'px';
        }
        this.showColWidthsPopover = nextOpen;
        this.ignoreOpeningClick(nextOpen);
    };

    handleColWidthUnitChange(event) {
        const value = event.detail && event.detail.value !== undefined
            ? event.detail.value
            : (event.target ? event.target.value : '');
        if (!value || value === this.colWidthUnit) {
            return;
        }
        this.colWidthUnit = value;
        // widths in the other unit would read as wrong numbers (250 px as 250 %): the columns share the width again
        if (!this.isDisabled && this.model.cols.some(col => col.width)) {
            this.commitTransform(m => m.cols.reduce((model, col, index) => (col.width ? resizeColumn(model, index, '') : model), m));
        }
    }

    applyColWidthFromStepper(colIndex, rawValue, source) {
        if (this.isDisabled || colIndex < 0 || colIndex >= this.model.cols.length) {
            return;
        }
        if (rawValue === '' || rawValue === null || rawValue === undefined) {
            if ((source === 'blur' || source === undefined) && (this.model.cols[colIndex].width || '')) {
                this.commitTransform(m => resizeColumn(m, colIndex, ''));
            }
            return;
        }
        const num = Number(rawValue);
        if (!Number.isFinite(num) || num <= 0) {
            return;
        }
        const unit = this.colWidthUnit === '%' ? '%' : 'px';
        const formatted = `${Math.round(num)}${unit}`;
        if (formatted === (this.model.cols[colIndex].width || '')) {
            return;
        }
        this.commitTransform(m => resizeColumn(m, colIndex, formatted));
    }

    handleEqualWidths = () => {
        if (this.isDisabled) {
            return;
        }
        this.commitTransform(m => equalWidths(m));
    };

    handlePlusColClick(event) {
        event.stopPropagation();
        if (this.isDisabled) {
            return;
        }
        const colIndex = Number(event.currentTarget.dataset.colIndex);
        const position = event.currentTarget.dataset.position === 'after' ? 'after' : 'before';
        this.closeAllMenus();
        this.insertColAt(colIndex, position);
    }

    handlePlusRowClick(event) {
        event.stopPropagation();
        if (this.isDisabled) {
            return;
        }
        const rowIndex = Number(event.currentTarget.dataset.rowIndex);
        const position = event.currentTarget.dataset.position === 'after' ? 'after' : 'before';
        this.closeAllMenus();
        this.insertRowAt(rowIndex, position);
    }

    handleColGripClick(event) {
        event.stopPropagation();
        if (this.isDisabled) {
            return;
        }
        const colIndex = Number(event.currentTarget.dataset.colIndex);
        const alreadyOpen = this.openColMenuIndex === colIndex;
        this.closeAllMenus();
        this.selectionMode = 'col';
        this.selectedColIndex = colIndex;
        this.selectedRowIndex = null;
        this.anchorCell = { row: 0, col: colIndex };
        this.selectedRange = {
            startRow: 0,
            endRow: Math.max(0, this.model.rows.length - 1),
            startCol: colIndex,
            endCol: colIndex
        };
        this.openColMenuIndex = alreadyOpen ? null : colIndex;
    }

    handleRowGripClick(event) {
        event.stopPropagation();
        if (this.isDisabled) {
            return;
        }
        const rowIndex = Number(event.currentTarget.dataset.rowIndex);
        const alreadyOpen = this.openRowMenuIndex === rowIndex;
        this.closeAllMenus();
        this.selectionMode = 'row';
        this.selectedRowIndex = rowIndex;
        this.selectedColIndex = null;
        this.anchorCell = { row: rowIndex, col: 0 };
        this.selectedRange = {
            startRow: rowIndex,
            endRow: rowIndex,
            startCol: 0,
            endCol: Math.max(0, this.model.cols.length - 1)
        };
        this.openRowMenuIndex = alreadyOpen ? null : rowIndex;
    }

    handleColGripAction(event) {
        event.stopPropagation();
        const action = event.currentTarget.dataset.gripAction;
        const colIndex = this.selectedColIndex !== null ? this.selectedColIndex : this.anchorCell.col;
        this.openColMenuIndex = null;

        if (action === 'insert-before') {
            this.insertColAt(colIndex, 'before');
        } else if (action === 'insert-after') {
            this.insertColAt(colIndex, 'after');
        } else if (action === 'delete') {
            this.deleteColAt(colIndex);
        } else if (action === 'move-left') {
            this.commitTransform(m => moveColumn(m, colIndex, colIndex - 1), { syncDom: true });
            this.selectedColIndex = Math.max(0, colIndex - 1);
        } else if (action === 'move-right') {
            this.commitTransform(m => moveColumn(m, colIndex, colIndex + 1), { syncDom: true });
            this.selectedColIndex = Math.min(this.model.cols.length - 1, colIndex + 1);
        } else if (action === 'align-left') {
            this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'left' }));
        } else if (action === 'align-center') {
            this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'center' }));
        } else if (action === 'align-right') {
            this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'right' }));
        } else if (action === 'clear-contents') {
            this.clearRangeCells(this.selectedRange);
        }
    }

    handleRowGripAction(event) {
        event.stopPropagation();
        const action = event.currentTarget.dataset.gripAction;
        const rowIndex = this.selectedRowIndex !== null ? this.selectedRowIndex : this.anchorCell.row;
        this.openRowMenuIndex = null;

        if (action === 'insert-before') {
            this.insertRowAt(rowIndex, 'before');
        } else if (action === 'insert-after') {
            this.insertRowAt(rowIndex, 'after');
        } else if (action === 'delete') {
            this.deleteRowAt(rowIndex);
        } else if (action === 'move-up' || action === 'move-down') {
            const target = action === 'move-up' ? rowIndex - 1 : rowIndex + 1;
            const next = this.commitTransform(m => moveRow(m, rowIndex, target), { syncDom: true });
            if (next === this.model) {
                this.showToast('Cannot move row', 'Rows with vertically merged cells or header rows cannot be moved.', 'warning');
            } else {
                this.selectedRowIndex = target;
            }
        } else if (action === 'align-left') {
            this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'left' }));
        } else if (action === 'align-center') {
            this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'center' }));
        } else if (action === 'align-right') {
            this.commitTransform(m => setCellStyle(m, this.selectedRange, { align: 'right' }));
        } else if (action === 'clear-contents') {
            this.clearRangeCells(this.selectedRange);
        }
    }

    handleGripFillChange(event) {
        const raw = event.target && event.target.value !== undefined ? event.target.value : '';
        const value = normalizeHexColor(raw);
        if (!value || value === this.currentFillColor) {
            return;
        }
        this.commitTransform(m => setCellStyle(m, this.selectedRange, { fill: value }));
    }

    handleColResizeMouseDown(event) {
        event.stopPropagation();
        event.preventDefault();
        if (this.isDisabled) {
            return;
        }
        const colIndex = Number(event.currentTarget.dataset.colIndex);
        const cellEl = event.currentTarget.parentElement;
        const measured = cellEl ? (cellEl.offsetWidth || (cellEl.getBoundingClientRect && cellEl.getBoundingClientRect().width) || 120) : 120;
        const startWidth = Math.max(MIN_COL_WIDTH_PX, Math.round(measured));
        // the row handles are part of the editor's table but are not printed
        const tableEl = cellEl && cellEl.closest ? cellEl.closest('table') : null;
        const gripEl = tableEl ? tableEl.querySelector('.row-grip-cell') : null;
        const tableWidth = tableEl ? tableEl.offsetWidth - ((gripEl && gripEl.offsetWidth) || 0) : 0;
        this._resizingCol = {
            tableWidth,
            colIndex,
            startX: event.clientX || 0,
            startWidth,
            lastWidth: startWidth
        };
    }

    finishColResize(event) {
        const drag = this._resizingCol;
        this._resizingCol = null;
        if (!drag) {
            return;
        }
        const finalWidth = event && event.clientX !== undefined
            ? Math.max(MIN_COL_WIDTH_PX, Math.round(drag.startWidth + (event.clientX - drag.startX)))
            : drag.lastWidth;
        // saved as a share of the table, so the PDF keeps the proportion whatever the page width is
        const formatted = drag.tableWidth > 0
            ? `${Math.min(100, Math.round((finalWidth / drag.tableWidth) * 100))}%`
            : `${finalWidth}px`;
        if (formatted !== (this.model.cols[drag.colIndex] && this.model.cols[drag.colIndex].width)) {
            this.commitTransform(m => resizeColumn(m, drag.colIndex, formatted));
        }
    }

    handleTableContextMenu(event) {
        const cellEl = event.target && typeof event.target.closest === 'function'
            ? event.target.closest('th[data-cell-key], td[data-cell-key]')
            : null;
        if (!cellEl) {
            return;
        }
        event.preventDefault();
        if (this.isDisabled) {
            return;
        }
        const row = Number(cellEl.dataset.row);
        const col = Number(cellEl.dataset.col);
        const { startRow, endRow, startCol, endCol } = this.selectedRange;
        const insideSelection = row >= startRow && row <= endRow && col >= startCol && col <= endCol;
        if (!insideSelection) {
            this.anchorCell = { row, col };
            this.selectedRange = { startRow: row, startCol: col, endRow: row, endCol: col };
            this.selectionMode = 'cell';
            this.selectedColIndex = null;
            this.selectedRowIndex = null;
        }
        this.closeAllMenus();
        this.contextMenuX = event.clientX || 0;
        this.contextMenuY = event.clientY || 0;
        this.contextMenuOpen = true;
    }

    handleContextMenuAction(event) {
        event.stopPropagation();
        const action = event.currentTarget.dataset.contextAction;
        this.contextMenuOpen = false;
        if (action === 'merge') {
            this.handleMergeCells();
        } else if (action === 'split') {
            this.handleSplitCell();
        } else if (action === 'insert-row-above') {
            this.insertRowAt(this.anchorCell.row, 'before');
        } else if (action === 'insert-row-below') {
            this.insertRowAt(this.anchorCell.row, 'after');
        } else if (action === 'insert-col-left') {
            this.insertColAt(this.anchorCell.col, 'before');
        } else if (action === 'insert-col-right') {
            this.insertColAt(this.anchorCell.col, 'after');
        } else if (action === 'delete-row') {
            this.deleteRowAt(this.anchorCell.row);
        } else if (action === 'delete-col') {
            this.deleteColAt(this.anchorCell.col);
        } else if (action === 'clear-cell') {
            this.handleClearCell();
        }
    }

    handleTablePaste(event) {
        if (this.isDisabled || !event.clipboardData) {
            return;
        }
        const text = event.clipboardData.getData('text/plain') || '';
        const html = event.clipboardData.getData('text/html') || '';
        const hasHtmlTable = /<table[\s>]/i.test(html);
        const trimmedText = text.replace(/\r?\n$/, '');
        const hasMultiText = trimmedText.includes('\t') || trimmedText.includes('\n');

        if (hasHtmlTable || hasMultiText) {
            const pasted = fromClipboard(text, html);
            if (pasted.rows.length > 1 || pasted.cols.length > 1) {
                event.preventDefault();
                this.syncActiveCellsToModel();
                const { row, col } = this.anchorCell;
                const { model: next, truncated } = pasteCellsAt(this.model, row, col, pasted);
                this.commitModel(next, { syncDom: true });
                if (truncated) {
                    this.showToast(
                        'Paste truncated',
                        'Some pasted cells exceeded the maximum table size (20 body rows, 10 columns).',
                        'warning'
                    );
                }
                return;
            }
        }

        // Single-cell paste: plain text only (strip formatting)
        event.preventDefault();
        const plain = (text || html.replace(/<[^>]*>/g, '')).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const { row, col } = this.anchorCell;
        const editor = this.template.querySelector(`.cell-editor[data-row="${row}"][data-col="${col}"]`);
        if (editor) {
            // eslint-disable-next-line @lwc/lwc/no-inner-html
            const before = editor.innerHTML;
            if (typeof document.execCommand === 'function') {
                document.execCommand('insertText', false, plain);
            }
            // eslint-disable-next-line @lwc/lwc/no-inner-html
            if (editor.innerHTML === before && plain) {
                editor.textContent = (editor.textContent || '') + plain;
            }
            // eslint-disable-next-line @lwc/lwc/no-inner-html
            const normalized = normalizeCellHtml(editor.innerHTML);
            this._writtenHtml.set(editor, normalized);
            this.commitModel(setCellHtml(this.model, row, col, normalized));
        }
    }
}