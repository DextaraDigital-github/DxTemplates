// Pure data model for dxcTableEditor (no DOM or LWC dependency).
// Reads and writes the exact DxCPQ__Section_Content__c HTML and DxCPQ__Section_Details__c JSON
// used by the classic templateTableDetails editor and the PDF engine (CSS 2.1 only).

const MAX_ROWS = 20;
const MAX_COLS = 10;
const LEGACY_DETAIL_KEYS = new Set([
    'rownumber', 'colnumber', 'serialNumberColumn', 'headersIncluded', 'colWidthChanged',
    'headerFont', 'bodyFont', 'headbackground', 'bodybackground', 'fontsize', 'fontfamily',
    'borderstyle', 'bordercolor', 'newPage', 'columnOrder', 'sectionInfo', 'firstColumn',
    'banded', 'presetId'
]);

const LEGACY_FONT_FAMILIES = {
    Verdana: 'Verdana, sans-serif',
    courier: 'courier, monospace'
};

// Eight CSS 2.1-safe table design presets (solid colours and plain borders only).
// What the PDF stylesheet (rte_tbl1.css) prints for a table that stores no colours of its own.
export const PRINT_DEFAULTS = Object.freeze({
    headBackground: '#efefef',
    bodyBackground: '#f8f8f8',
    headerFont: '#333333',
    bodyFont: '#000000'
});

export const TABLE_PRESETS = {
    plain: {
        id: 'plain',
        label: 'Plain',
        headBackground: '#ffffff',
        bodyBackground: '#ffffff',
        headerFont: '#000000',
        bodyFont: '#000000',
        borders: 'NoBorders',
        borderColor: '#000000',
        banded: false
    },
    grid: {
        id: 'grid',
        label: 'Grid',
        headBackground: '#ffffff',
        bodyBackground: '#ffffff',
        headerFont: '#000000',
        bodyFont: '#000000',
        borders: 'AllBorders',
        borderColor: '#000000',
        banded: false
    },
    'header-band': {
        id: 'header-band',
        label: 'Header Band',
        headBackground: '#1b365d',
        bodyBackground: '#ffffff',
        headerFont: '#ffffff',
        bodyFont: '#000000',
        borders: 'AllBorders',
        borderColor: '#d0d7de',
        banded: false
    },
    'banded-rows': {
        id: 'banded-rows',
        label: 'Banded Rows',
        headBackground: '#2b579a',
        bodyBackground: '#ffffff',
        headerFont: '#ffffff',
        bodyFont: '#000000',
        borders: 'AllBorders',
        borderColor: '#d0d7de',
        banded: true,
        bandColor: '#f4f6f9'
    },
    'minimal-lines': {
        id: 'minimal-lines',
        label: 'Minimal Lines',
        headBackground: '#f8f9fa',
        bodyBackground: '#ffffff',
        headerFont: '#222222',
        bodyFont: '#222222',
        borders: 'AllBorders',
        borderColor: '#cccccc',
        banded: false
    },
    'dark-header': {
        id: 'dark-header',
        label: 'Dark Header',
        headBackground: '#222222',
        bodyBackground: '#ffffff',
        headerFont: '#ffffff',
        bodyFont: '#000000',
        borders: 'AllBorders',
        borderColor: '#444444',
        banded: false
    },
    'soft-colours': {
        id: 'soft-colours',
        label: 'Soft Colours',
        headBackground: '#e8f0fe',
        bodyBackground: '#f8fafd',
        headerFont: '#1a3b5d',
        bodyFont: '#1a3b5d',
        borders: 'AllBorders',
        borderColor: '#c5d4e8',
        banded: false
    },
    'bordered-outside': {
        id: 'bordered-outside',
        label: 'Bordered Outside',
        headBackground: '#efefef',
        bodyBackground: '#ffffff',
        headerFont: '#000000',
        bodyFont: '#000000',
        borders: 'OutsideBorders',
        borderColor: '#000000',
        banded: false
    }
};

const defaultCellStyle = isHeader => ({
    fill: '',
    fontFamily: '',
    fontSize: '',
    color: '',
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    align: '',
    valign: isHeader ? '' : 'top',
    borders: ''
});

const cloneCell = cell => ({
    ...cell,
    style: { ...cell.style }
});

const cloneModel = model => ({
    rows: model.rows.map(row => ({
        ...row,
        cells: row.cells.map(cloneCell)
    })),
    cols: model.cols.map(col => ({ ...col })),
    table: { ...model.table },
    newPage: Boolean(model.newPage),
    wrapperStyle: model.wrapperStyle || '',
    detailsExtensions: { ...(model.detailsExtensions || {}) },
    repeatRows: { ...(model.repeatRows || {}) }
});

function parseJsonSafe(text) {
    if (!text) {
        return {};
    }
    try {
        return JSON.parse(text) || {};
    } catch (e) {
        return {};
    }
}

function parseStyleMap(styleText) {
    const map = {};
    String(styleText || '')
        .split(';')
        .forEach(decl => {
            const idx = decl.indexOf(':');
            if (idx > 0) {
                const prop = decl.slice(0, idx).trim().toLowerCase();
                const val = decl.slice(idx + 1).trim();
                if (prop) {
                    map[prop] = val;
                }
            }
        });
    return map;
}

function parseAttributes(attrText) {
    const attrs = {};
    const regex = /([a-zA-Z0-9_:-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let match = regex.exec(attrText);
    while (match) {
        const name = match[1].toLowerCase();
        const value = match[2] !== undefined ? match[2] : (match[3] !== undefined ? match[3] : (match[4] !== undefined ? match[4] : ''));
        attrs[name] = value;
        match = regex.exec(attrText);
    }
    return attrs;
}

// Finds all top-level <tagName ...>...</tagName> blocks within `html`, respecting nested tags of the same name.
function extractElements(html, tagName) {
    const results = [];
    const low = html.toLowerCase();
    const openPrefix = `<${tagName}`;
    const closeTag = `</${tagName}>`;
    let pos = 0;
    while (pos < low.length) {
        const start = low.indexOf(openPrefix, pos);
        if (start < 0) {
            break;
        }
        const afterName = low[start + openPrefix.length];
        if (afterName && afterName !== '>' && afterName !== '/' && !/\s/.test(afterName)) {
            pos = start + openPrefix.length;
            continue;
        }
        const openEnd = low.indexOf('>', start);
        if (openEnd < 0) {
            break;
        }
        const attrText = html.slice(start + openPrefix.length, openEnd);
        if (html[openEnd - 1] === '/') {
            results.push({ attrs: parseAttributes(attrText), innerHtml: '' });
            pos = openEnd + 1;
            continue;
        }
        let depth = 1;
        let scan = openEnd + 1;
        while (depth > 0 && scan < low.length) {
            const nextOpen = low.indexOf(openPrefix, scan);
            const nextClose = low.indexOf(closeTag, scan);
            if (nextClose < 0) {
                scan = low.length;
                break;
            }
            if (nextOpen >= 0 && nextOpen < nextClose) {
                const ch = low[nextOpen + openPrefix.length];
                if (!ch || ch === '>' || ch === '/' || /\s/.test(ch)) {
                    depth++;
                }
                scan = nextOpen + openPrefix.length;
            } else {
                depth--;
                if (depth === 0) {
                    results.push({
                        attrs: parseAttributes(attrText),
                        innerHtml: html.slice(openEnd + 1, nextClose)
                    });
                    pos = nextClose + closeTag.length;
                    break;
                }
                scan = nextClose + closeTag.length;
            }
        }
        if (depth > 0) {
            break;
        }
    }
    return results;
}

function normalizeColor(c) {
    const s = String(c || '').trim().toLowerCase();
    const rgb = s.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
    if (rgb) {
        const hex = [rgb[1], rgb[2], rgb[3]]
            .map(n => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0'))
            .join('');
        return `#${hex}`;
    }
    const shortHex = s.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
    if (shortHex) {
        return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`;
    }
    return s;
}

function sameColor(a, b) {
    return normalizeColor(a) === normalizeColor(b);
}

function defaultTableConfig(overrides = {}) {
    return {
        fontFamily: 'Verdana, sans-serif',
        fontSize: '12px',
        headerRow: true,
        firstColumn: false,
        banded: false,
        serialNumbers: false,
        borders: 'AllBorders',
        borderColor: '#000000',
        headerFont: '#000000',
        bodyFont: '#000000',
        headBackground: '#ffffff',
        bodyBackground: '#ffffff',
        colWidthChanged: false,
        tableLayout: 'auto',
        tableWidth: '100%',
        presetId: '',
        ...overrides
    };
}

function makeCell(rowIdx, colIdx, isHeader, colId) {
    const id = isHeader ? (colId || `Header ${colIdx + 1}`) : `row${rowIdx}col${colIdx + 1}`;
    return {
        id,
        divId: isHeader ? id : `${id}div`,
        html: '',
        colspan: 1,
        rowspan: 1,
        hidden: false,
        header: isHeader,
        style: defaultCellStyle(isHeader)
    };
}

// Re-assigns canonical row ids and body cell ids while keeping header column ids intact.
function reindexModel(model) {
    const colNumbers = model.cols.map((col, idx) => {
        const m = String(col.id || '').match(/(\d+)$/);
        return m ? m[1] : String(idx + 1);
    });
    let bodyIndex = 0;
    const oldRowIds = model.rows.map(row => row.id);
    model.rows.forEach(row => {
        if (row.header) {
            row.id = 'Header';
            row.cells.forEach((cell, c) => {
                const cid = model.cols[c].id || `Header ${c + 1}`;
                cell.id = cid;
                cell.divId = cid;
                cell.header = true;
            });
        } else {
            bodyIndex++;
            row.id = `row${bodyIndex}`;
            row.cells.forEach((cell, c) => {
                const cid = `row${bodyIndex}col${colNumbers[c]}`;
                cell.id = cid;
                cell.divId = `${cid}div`;
                cell.header = false;
            });
        }
    });
    // the repeated row follows its row when rows are inserted or moved above it
    if (model.repeatRows && model.repeatRows.templateRowId) {
        const at = oldRowIds.indexOf(model.repeatRows.templateRowId);
        if (at >= 0 && !model.rows[at].header) {
            model.repeatRows.templateRowId = model.rows[at].id;
        }
    }
    return model;
}

/**
 * Parses stored DxCPQ__Section_Content__c HTML and DxCPQ__Section_Details__c JSON into a pure table model.
 */
export function parseTable(contentHtml, detailsJson) {
    const details = parseJsonSafe(detailsJson);
    const detailsExtensions = Object.fromEntries(
        Object.entries(details).filter(([key]) => !LEGACY_DETAIL_KEYS.has(key))
    );
    const dxTableV1 = detailsExtensions.dxTableV1 || {};
    const repeat = dxTableV1.repeat || {};
    const html = String(contentHtml || '');

    const tableIdx = html.toLowerCase().indexOf('<table');
    const preTableHtml = tableIdx >= 0 ? html.slice(0, tableIdx) : html;
    const hasOuterWrapper = /<div[\s>]/i.test(preTableHtml);
    const wrapperEls = hasOuterWrapper ? extractElements(html, 'div') : [];
    const wrapperAttrs = wrapperEls.length > 0 ? wrapperEls[0].attrs : {};
    const wrapperStyleMap = parseStyleMap(wrapperAttrs.style);
    const newPage = Boolean(details.newPage) || /always/i.test(wrapperStyleMap['page-break-before'] || '');
    delete wrapperStyleMap['page-break-before'];
    const wrapperStyle = Object.entries(wrapperStyleMap)
        .map(([k, v]) => `${k}: ${v};`)
        .join(' ');

    const tableEls = extractElements(html, 'table');
    const tableEl = tableEls[0] || { attrs: {}, innerHtml: '' };
    const tableStyle = parseStyleMap(tableEl.attrs.style);

    const rawFontFamily = details.fontfamily || tableStyle['font-family'] || 'Verdana, sans-serif';
    const fontFamily = LEGACY_FONT_FAMILIES[rawFontFamily] || rawFontFamily;

    const table = defaultTableConfig({
        fontFamily,
        fontSize: details.fontsize || '12px',
        headerRow: details.headersIncluded !== undefined ? Boolean(details.headersIncluded) : extractElements(tableEl.innerHtml, 'thead').length > 0,
        firstColumn: Boolean(details.firstColumn),
        banded: Boolean(details.banded),
        serialNumbers: Boolean(details.serialNumberColumn),
        borders: details.borderstyle !== undefined ? details.borderstyle : 'AllBorders',
        borderColor: details.bordercolor || '#000000',
        // a colour that was never chosen stays empty, so saving does not paint over the stylesheet the PDF prints with
        headerFont: details.headerFont || '',
        bodyFont: details.bodyFont || '',
        headBackground: details.headbackground || '',
        bodyBackground: details.bodybackground || '',
        colWidthChanged: Boolean(details.colWidthChanged),
        tableLayout: tableStyle['table-layout'] || 'fixed',
        tableWidth: tableStyle.width || '',
        presetId: details.presetId || ''
    });

    const sectionInfoById = {};
    if (Array.isArray(details.sectionInfo)) {
        details.sectionInfo.forEach(item => {
            if (item && item['data-id']) {
                sectionInfoById[item['data-id']] = item;
            }
        });
    }

    const theadEls = extractElements(tableEl.innerHtml, 'thead');
    const tbodyEls = extractElements(tableEl.innerHtml, 'tbody');
    const rows = [];
    const cols = [];

    const parseCellEl = (cellEl, isHeader, bodyRowIdx = 0, colIdx = 0) => {
        const cellStyleMap = parseStyleMap(cellEl.attrs.style);
        const innerDivs = extractElements(cellEl.innerHtml, 'div');
        const contentDiv = innerDivs.find(d => (d.attrs.class || '').includes('hiddencells'))
            || innerDivs.find(d => Boolean(d.attrs['data-id']));
        const cellId = isHeader
            ? (cellEl.attrs['data-headercell'] || (contentDiv && contentDiv.attrs['data-id']) || '')
            : (cellEl.attrs['data-bodycell'] || '');
        const divId = (contentDiv && contentDiv.attrs['data-id']) || (isHeader ? cellId : `${cellId}div`);
        const info = sectionInfoById[divId] || sectionInfoById[cellId];
        const innerHtml = contentDiv ? contentDiv.innerHtml : cellEl.innerHtml;

        const sectionBg = isHeader ? table.headBackground : table.bodyBackground;
        const rawBg = cellStyleMap['background-color'] || (info && info.backgroundColor) || '';
        const designFill = !isHeader && (
            (table.firstColumn && colIdx === 0 && sameColor(rawBg, table.headBackground)) ||
            (table.banded && bodyRowIdx % 2 === 1 && sameColor(rawBg, '#f4f6f9'))
        );
        const fill = rawBg && !sameColor(rawBg, sectionBg) && !designFill ? rawBg : '';

        const sectionFontColor = isHeader ? table.headerFont : table.bodyFont;
        const rawColor = cellStyleMap.color || '';
        const color = rawColor && !sameColor(rawColor, sectionFontColor) ? rawColor : '';

        const rawFontSize = cellStyleMap['font-size'] || '';
        const fontSize = rawFontSize && rawFontSize !== table.fontSize ? rawFontSize : '';

        const hidden = (cellStyleMap.display || '').toLowerCase() === 'none';
        const colspan = parseInt(cellEl.attrs.colspan, 10) || (info && info.cellColspan) || 1;
        const rowspan = parseInt(cellEl.attrs.rowspan, 10) || (info && info.cellRowspan) || 1;

        return {
            id: cellId,
            divId,
            html: innerHtml,
            colspan,
            rowspan,
            hidden,
            header: isHeader,
            width: cellStyleMap.width || '',
            style: {
                fill,
                fontFamily: cellStyleMap['font-family'] || '',
                fontSize,
                color,
                bold: cellStyleMap['font-weight'] === 'bold' || cellStyleMap['font-weight'] === '700',
                italic: cellStyleMap['font-style'] === 'italic',
                underline: (cellStyleMap['text-decoration'] || '').includes('underline'),
                strike: (cellStyleMap['text-decoration'] || '').includes('line-through'),
                align: cellStyleMap['text-align'] || '',
                valign: cellStyleMap['vertical-align'] || (isHeader ? '' : 'top'),
                borders: ''
            }
        };
    };

    if (table.headerRow && theadEls.length > 0) {
        const trEls = extractElements(theadEls[0].innerHtml, 'tr');
        const headerTr = trEls.find(tr => !(tr.attrs.class || '').includes('colswap') && !(tr.attrs.class || '').includes('colwidthupdaterow'));
        if (headerTr) {
            const thEls = extractElements(headerTr.innerHtml, 'th').filter(th => !(th.attrs.class || '').includes('serialNumber'));
            const cells = thEls.map((th, idx) => {
                const parsed = parseCellEl(th, true);
                cols.push({ id: parsed.id || `Header ${idx + 1}`, width: parsed.width || '' });
                delete parsed.width;
                return parsed;
            });
            rows.push({ id: 'Header', header: true, cells });
        }
    }

    const bodyContainer = tbodyEls.length > 0 ? tbodyEls[0].innerHtml : tableEl.innerHtml;
    const bodyTrs = extractElements(bodyContainer, 'tr');
    bodyTrs.forEach((tr, rIdx) => {
        const tdEls = extractElements(tr.innerHtml, 'td').filter(td => !(td.attrs.class || '').includes('serialNumber'));
        const cells = tdEls.map((td, cIdx) => {
            const parsed = parseCellEl(td, false, rIdx, cIdx);
            const parsedWidth = parsed.width || '';
            delete parsed.width;
            if (!cols[cIdx]) {
                const orderId = Array.isArray(details.columnOrder) && details.columnOrder[cIdx];
                cols[cIdx] = { id: orderId || `Header ${cIdx + 1}`, width: (!table.headerRow && rIdx === 0) ? parsedWidth : '' };
            }
            return parsed;
        });
        rows.push({ id: `row${rIdx + 1}`, header: false, cells });
    });

    if (cols.length === 0) {
        const count = Number(details.colnumber) || 1;
        for (let c = 0; c < count; c++) {
            cols.push({ id: (details.columnOrder && details.columnOrder[c]) || `Header ${c + 1}`, width: '' });
        }
    }
    if (rows.filter(r => !r.header).length === 0) {
        rows.push({
            id: 'row1',
            header: false,
            cells: cols.map((col, c) => makeCell(1, c, false, col.id))
        });
    }

    return {
        rows,
        cols,
        table,
        newPage,
        wrapperStyle,
        detailsExtensions,
        repeatRows: {
            enabled: Boolean(repeat.enabled),
            relationship: repeat.relationship || '',
            templateRowId: repeat.templateRowId || 'row1',
            sortField: repeat.sortField || '',
            sortDirection: repeat.sortDirection || 'ASC',
            limit: repeat.limit || 100
        }
    };
}

function borderRules(borders, borderColor) {
    const color = borderColor || '#000000';
    switch (borders) {
        case 'NoBorders':
            return { tableBorder: 'none', cellBorder: 'none' };
        case 'AllBorders':
            return { tableBorder: 'none', cellBorder: `1px solid ${color}` };
        case 'OutsideBorders':
            return { tableBorder: `1px solid ${color}`, cellBorder: 'none' };
        case 'ThickOutsideBorders':
            return { tableBorder: `3px solid ${color}`, cellBorder: 'none' };
        case 'ThickOutsideAllBorders':
            return { tableBorder: `2.5px solid ${color}`, cellBorder: `1px solid ${color}` };
        default:
            return { tableBorder: '', cellBorder: '' };
    }
}

function outsideCellBorders(table, rowIndex, rowCount, colIndex, colCount, rowspan = 1, colspan = 1) {
    if (!['OutsideBorders', 'ThickOutsideBorders'].includes(table.borders)) {
        return [];
    }
    const width = table.borders === 'OutsideBorders' ? '1px' : '3px';
    const color = table.borderColor || '#000000';
    const border = `${width} solid ${color}`;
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

function buildSerialNumberStyle(table, border, width, rowIndex, rowCount, colCount) {
    const parts = [`width: ${width}`];
    if (border) {
        parts.push(`border: ${border}`);
    }
    parts.push(...outsideCellBorders(table, rowIndex, rowCount, 0, colCount + 1));
    return parts.join('; ') + ';';
}

function serialNumberWidth(fontSize) {
    const size = parseFloat(fontSize) || 12;
    return `${Math.ceil(size * 0.62 * 4) + 12}px`;
}

function buildCellStyle(cell, col, table, defaultCellBorder, bodyRowIdx, colIdx, rowIdx, rowCount, colCount) {
    const parts = [];
    if ((cell.header || (!table.headerRow && rowIdx === 0)) && col && col.width) {
        parts.push(`width: ${col.width}`);
    }
    if (cell.style.fontFamily) {
        parts.push(`font-family: ${cell.style.fontFamily}`);
    }
    parts.push(`font-size: ${cell.style.fontSize || table.fontSize || '12px'}`);
    const fontColor = cell.style.color || (cell.header ? table.headerFont : table.bodyFont);
    if (fontColor) {
        parts.push(`color: ${fontColor}`);
    }
    let bg = cell.style.fill;
    if (!bg) {
        if (!cell.header && table.firstColumn && colIdx === 0) {
            bg = table.headBackground;
        } else if (cell.header) {
            bg = table.headBackground;
        } else if (table.banded && bodyRowIdx % 2 === 0) {
            bg = '#f4f6f9';
        } else {
            bg = table.bodyBackground;
        }
    }
    if (bg) {
        parts.push(`background-color: ${bg}`);
    }
    const border = cell.style.borders || defaultCellBorder;
    if (border) {
        parts.push(`border: ${border}`);
    }
    parts.push(...outsideCellBorders(
        table,
        rowIdx,
        rowCount,
        colIdx + (table.serialNumbers ? 1 : 0),
        colCount + (table.serialNumbers ? 1 : 0),
        cell.rowspan || 1,
        cell.colspan || 1
    ));
    if (cell.style.bold || (!cell.header && table.firstColumn && colIdx === 0)) {
        parts.push('font-weight: bold');
    }
    if (cell.style.italic) {
        parts.push('font-style: italic');
    }
    const decorations = [];
    if (cell.style.underline) {
        decorations.push('underline');
    }
    if (cell.style.strike) {
        decorations.push('line-through');
    }
    if (decorations.length > 0) {
        parts.push(`text-decoration: ${decorations.join(' ')}`);
    }
    if (cell.style.align) {
        parts.push(`text-align: ${cell.style.align}`);
    }
    const valign = cell.style.valign || (cell.header ? '' : 'top');
    if (valign) {
        parts.push(`vertical-align: ${valign}`);
    }
    if (cell.hidden) {
        parts.push('display: none');
    }
    return parts.join('; ') + ';';
}

/**
 * Serializes a table model back to { contentHtml, detailsJson } in the exact stored format.
 */
export function serializeTable(model) {
    const { rows, cols, table, newPage, wrapperStyle } = model;
    const { tableBorder, cellBorder } = borderRules(table.borders, table.borderColor);
    const snoWidth = serialNumberWidth(table.fontSize);

    const tableStyleParts = [
        `font-family: ${table.fontFamily || 'Verdana, sans-serif'}`,
        'font-size: large',
        `table-layout: ${table.tableLayout || 'fixed'}`
    ];
    if (table.tableWidth) {
        tableStyleParts.push(`width: ${table.tableWidth}`);
    }
    if (tableBorder) {
        tableStyleParts.push(`border: ${tableBorder}`);
    }

    let theadHtml = '';
    const headerRow = table.headerRow ? rows.find(r => r.header) : null;
    if (headerRow) {
        let ths = '';
        if (table.serialNumbers) {
            const style = buildSerialNumberStyle(table, cellBorder, snoWidth, rows.indexOf(headerRow), rows.length, cols.length);
            ths += `<th scope="col" class="serialNumber" style="${style}"><div class="slds-align_absolute-center">S.No</div></th>`;
        }
        headerRow.cells.forEach((cell, c) => {
            const colspanAttr = cell.colspan > 1 ? ` colspan="${cell.colspan}"` : '';
            const style = buildCellStyle(cell, cols[c], table, cellBorder, 0, c, rows.indexOf(headerRow), rows.length, cols.length);
            ths += `<th scope="col" data-headercell="${cell.id}"${colspanAttr} style="${style}"><div data-id="${cell.divId}" class="hiddencells">${cell.html}</div></th>`;
        });
        theadHtml = `<thead><tr class="myclass1" style="font-size:14px;">${ths}</tr></thead>`;
    }

    let tbodyRowsHtml = '';
    let bodyRowCount = 0;
    rows.forEach((row, rowIdx) => {
        if (row.header) {
            return;
        }
        bodyRowCount++;
        let tds = '';
        if (table.serialNumbers) {
            const style = `${buildSerialNumberStyle(table, cellBorder, snoWidth, rowIdx, rows.length, cols.length)} vertical-align: top;`;
            tds += `<td scope="col" class="serialNumber" style="${style}"><div class="slds-align_absolute-center">${bodyRowCount}</div></td>`;
        }
        row.cells.forEach((cell, c) => {
            const colspanAttr = cell.colspan > 1 ? ` colspan="${cell.colspan}"` : '';
            const rowspanAttr = cell.rowspan > 1 ? ` rowspan="${cell.rowspan}"` : '';
            const style = buildCellStyle(cell, cols[c], table, cellBorder, bodyRowCount, c, rowIdx, rows.length, cols.length);
            tds += `<td scope="col" data-bodycell="${cell.id}"${colspanAttr}${rowspanAttr} style="${style}"><div data-id="${cell.divId}" class="hiddencells">${cell.html}</div></td>`;
        });
        tbodyRowsHtml += `<tr data-rowvalue="${bodyRowCount}">${tds}</tr>`;
    });

    const tableHtml = `<table class="mytable" data-id="mytab" style="${tableStyleParts.join('; ')};">${theadHtml}<tbody>${tbodyRowsHtml}</tbody></table>`;
    const wrapPrefix = newPage ? 'page-break-before: always;' : '';
    const fullWrapperStyle = `${wrapPrefix}${wrapperStyle || ''}`;
    const contentHtml = `<div style="${fullWrapperStyle}">${tableHtml}</div>`;

    const sectionInfo = [];
    rows.forEach(row => {
        row.cells.forEach(cell => {
            const hasMerge = cell.colspan > 1 || cell.rowspan > 1;
            const hasContent = Boolean(cell.html);
            const hasFill = Boolean(cell.style.fill);
            if (!cell.hidden && (hasContent || hasFill || hasMerge)) {
                const entry = {
                    'data-id': cell.divId,
                    Content: cell.html,
                    backgroundColor: cell.style.fill || ''
                };
                if (cell.colspan > 1) {
                    entry.cellColspan = cell.colspan;
                }
                if (cell.rowspan > 1) {
                    entry.cellRowspan = cell.rowspan;
                }
                sectionInfo.push(entry);
            }
        });
    });

    const detailsObj = {
        ...(model.detailsExtensions || {}),
        rownumber: bodyRowCount,
        colnumber: cols.length,
        serialNumberColumn: Boolean(table.serialNumbers),
        headersIncluded: Boolean(table.headerRow),
        colWidthChanged: Boolean(table.colWidthChanged),
        headerFont: table.headerFont,
        bodyFont: table.bodyFont,
        headbackground: table.headBackground,
        bodybackground: table.bodyBackground,
        fontsize: table.fontSize,
        fontfamily: table.fontFamily,
        borderstyle: table.borders,
        bordercolor: table.borderColor,
        newPage: Boolean(newPage),
        columnOrder: cols.map(c => c.id),
        sectionInfo
    };
    const repeatRows = model.repeatRows || {};
    const previousDxTableV1 = detailsObj.dxTableV1 || {};
    if (repeatRows.enabled || Object.prototype.hasOwnProperty.call(model.detailsExtensions || {}, 'dxTableV1')) {
        detailsObj.dxTableV1 = {
            ...previousDxTableV1,
            version: previousDxTableV1.version || 1,
            repeat: {
                ...(previousDxTableV1.repeat || {}),
                enabled: Boolean(repeatRows.enabled),
                relationship: repeatRows.relationship || '',
                templateRowId: repeatRows.templateRowId || 'row1',
                sortField: repeatRows.sortField || '',
                sortDirection: repeatRows.sortDirection || 'ASC',
                limit: Number(repeatRows.limit) || 100
            }
        };
    }
    if (table.firstColumn) {
        detailsObj.firstColumn = true;
    }
    if (table.banded) {
        detailsObj.banded = true;
    }
    if (table.presetId) {
        detailsObj.presetId = table.presetId;
    }

    return {
        contentHtml,
        detailsJson: JSON.stringify(detailsObj)
    };
}

/**
 * Creates a new table model with `bodyRows` body rows, `colCount` columns, header row on, and equal widths.
 */
export function newTable(bodyRows = 2, colCount = 2, options = {}) {
    const rCount = Math.max(1, Math.min(MAX_ROWS, Number(bodyRows) || 1));
    const cCount = Math.max(1, Math.min(MAX_COLS, Number(colCount) || 1));
    const headerRow = options.headerRow !== undefined ? Boolean(options.headerRow) : true;
    const table = defaultTableConfig({
        headerRow,
        tableLayout: 'auto',
        tableWidth: '100%',
        fontFamily: 'sans-serif',
        ...options
    });
    const cols = Array.from({ length: cCount }, (_, c) => ({ id: `Header ${c + 1}`, width: '' }));
    const rows = [];
    if (headerRow) {
        rows.push({
            id: 'Header',
            header: true,
            cells: cols.map((col, c) => makeCell(0, c, true, col.id))
        });
    }
    for (let r = 1; r <= rCount; r++) {
        rows.push({
            id: `row${r}`,
            header: false,
            cells: cols.map((col, c) => makeCell(r, c, false, col.id))
        });
    }
    return {
        rows,
        cols,
        table,
        newPage: Boolean(options.newPage),
        wrapperStyle: ''
    };
}

function findAnchor(model, row, col) {
    if (row < 0 || row >= model.rows.length || col < 0 || col >= model.cols.length) {
        return null;
    }
    const target = model.rows[row].cells[col];
    if (!target.hidden) {
        return { row, col, cell: target };
    }
    for (let r = 0; r <= row; r++) {
        for (let c = 0; c <= col; c++) {
            const candidate = model.rows[r].cells[c];
            if (!candidate.hidden) {
                const cs = candidate.colspan || 1;
                const rs = candidate.rowspan || 1;
                if (r + rs > row && c + cs > col) {
                    return { row: r, col: c, cell: candidate };
                }
            }
        }
    }
    return null;
}

/**
 * Inserts a body row before or after `index` (never before the header row).
 */
export function insertRow(model, index, where = 'after') {
    const bodyCount = model.rows.filter(r => !r.header).length;
    if (bodyCount >= MAX_ROWS) {
        return model;
    }
    const next = cloneModel(model);
    const hasHeader = next.rows[0] && next.rows[0].header;
    const minIdx = hasHeader ? 1 : 0;
    let insertAt = where === 'before' ? index : index + 1;
    insertAt = Math.max(minIdx, Math.min(next.rows.length, insertAt));

    const newCells = next.cols.map((col, c) => makeCell(1, c, false, col.id));
    // If inserting inside a vertical merge spanning across `insertAt`, extend the anchor's rowspan and mark new slot hidden.
    if (insertAt > minIdx && insertAt < next.rows.length) {
        for (let c = 0; c < next.cols.length; c++) {
            const anchor = findAnchor(next, insertAt - 1, c);
            if (anchor && anchor.row + (anchor.cell.rowspan || 1) > insertAt) {
                if (anchor.col === c) {
                    anchor.cell.rowspan = (anchor.cell.rowspan || 1) + 1;
                }
                newCells[c].hidden = true;
            }
        }
    }

    next.rows.splice(insertAt, 0, { id: 'row', header: false, cells: newCells });
    return reindexModel(next);
}

/**
 * Inserts a column before or after `index`.
 */
export function insertColumn(model, index, where = 'after') {
    if (model.cols.length >= MAX_COLS) {
        return model;
    }
    const next = cloneModel(model);
    let insertAt = where === 'before' ? index : index + 1;
    insertAt = Math.max(0, Math.min(next.cols.length, insertAt));

    const maxNum = next.cols.reduce((max, col) => {
        const m = String(col.id || '').match(/(\d+)$/);
        return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    const newColId = `Header ${maxNum + 1}`;
    next.cols.splice(insertAt, 0, { id: newColId, width: '' });

    for (let r = 0; r < next.rows.length; r++) {
        const row = next.rows[r];
        const cell = makeCell(r, insertAt, row.header, newColId);
        if (insertAt > 0 && insertAt < row.cells.length) {
            const anchor = findAnchor(next, r, insertAt - 1);
            if (anchor && anchor.col + (anchor.cell.colspan || 1) > insertAt) {
                if (anchor.row === r) {
                    anchor.cell.colspan = (anchor.cell.colspan || 1) + 1;
                }
                cell.hidden = true;
            }
        }
        row.cells.splice(insertAt, 0, cell);
    }
    return reindexModel(next);
}

/**
 * Deletes a body row at `index` (keeps at least 1 body row; never deletes the header row).
 */
export function deleteRow(model, index) {
    const bodyCount = model.rows.filter(r => !r.header).length;
    if (bodyCount <= 1 || index < 0 || index >= model.rows.length || model.rows[index].header) {
        return model;
    }
    const next = cloneModel(model);
    const row = next.rows[index];

    for (let c = 0; c < next.cols.length; c++) {
        const cell = row.cells[c];
        if (!cell.hidden && (cell.rowspan || 1) > 1) {
            // Promote the cell directly below to become the new anchor of the remaining rowspan.
            const below = next.rows[index + 1].cells[c];
            below.hidden = false;
            below.colspan = cell.colspan;
            below.rowspan = cell.rowspan - 1;
            below.html = cell.html;
            below.style = { ...cell.style };
        } else if (cell.hidden) {
            const anchor = findAnchor(next, index, c);
            if (anchor && anchor.row < index && anchor.col === c) {
                anchor.cell.rowspan = Math.max(1, (anchor.cell.rowspan || 1) - 1);
            }
        }
    }

    next.rows.splice(index, 1);
    return reindexModel(next);
}

/**
 * Deletes a column at `index` (keeps at least 1 column).
 */
export function deleteColumn(model, index) {
    if (model.cols.length <= 1 || index < 0 || index >= model.cols.length) {
        return model;
    }
    const next = cloneModel(model);

    for (let r = 0; r < next.rows.length; r++) {
        const cell = next.rows[r].cells[index];
        if (!cell.hidden && (cell.colspan || 1) > 1) {
            const right = next.rows[r].cells[index + 1];
            right.hidden = false;
            right.colspan = cell.colspan - 1;
            right.rowspan = cell.rowspan;
            right.html = cell.html;
            right.style = { ...cell.style };
        } else if (cell.hidden) {
            const anchor = findAnchor(next, r, index);
            if (anchor && anchor.col < index && anchor.row === r) {
                anchor.cell.colspan = Math.max(1, (anchor.cell.colspan || 1) - 1);
            }
        }
        next.rows[r].cells.splice(index, 1);
    }

    next.cols.splice(index, 1);
    return reindexModel(next);
}

/**
 * Moves a body row from `fromIndex` to `toIndex`.
 */
export function moveRow(model, fromIndex, toIndex) {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= model.rows.length || toIndex >= model.rows.length) {
        return model;
    }
    if (model.rows[fromIndex].header || model.rows[toIndex].header) {
        return model;
    }
    // Refuse to move a row that participates in a multi-row merge.
    const hasVerticalMerge = r => r.cells.some(c => (c.rowspan || 1) > 1 || c.hidden);
    if (hasVerticalMerge(model.rows[fromIndex]) || hasVerticalMerge(model.rows[toIndex])) {
        return model;
    }
    const next = cloneModel(model);
    const [moved] = next.rows.splice(fromIndex, 1);
    next.rows.splice(toIndex, 0, moved);
    return reindexModel(next);
}

/**
 * Moves a column from `fromIndex` to `toIndex`.
 */
export function moveColumn(model, fromIndex, toIndex) {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= model.cols.length || toIndex >= model.cols.length) {
        return model;
    }
    const next = cloneModel(model);
    const [movedCol] = next.cols.splice(fromIndex, 1);
    next.cols.splice(toIndex, 0, movedCol);
    next.rows.forEach(row => {
        const [movedCell] = row.cells.splice(fromIndex, 1);
        row.cells.splice(toIndex, 0, movedCell);
    });
    return reindexModel(next);
}

/**
 * Merges a rectangular range of cells into the top-left cell, joining non-empty HTML with `<br/>`.
 */
export function mergeCells(model, range) {
    let r1 = Math.max(0, Math.min(range.startRow, range.endRow));
    let r2 = Math.min(model.rows.length - 1, Math.max(range.startRow, range.endRow));
    let c1 = Math.max(0, Math.min(range.startCol, range.endCol));
    let c2 = Math.min(model.cols.length - 1, Math.max(range.startCol, range.endCol));

    // Do not merge across header and body boundary.
    if (model.rows[r1].header !== model.rows[r2].header) {
        return model;
    }

    // Expand range to fully enclose any partially overlapping merges.
    let expanded = true;
    while (expanded) {
        expanded = false;
        for (let r = r1; r <= r2; r++) {
            for (let c = c1; c <= c2; c++) {
                const anchor = findAnchor(model, r, c);
                if (anchor) {
                    const ar2 = anchor.row + (anchor.cell.rowspan || 1) - 1;
                    const ac2 = anchor.col + (anchor.cell.colspan || 1) - 1;
                    if (anchor.row < r1) { r1 = anchor.row; expanded = true; }
                    if (anchor.col < c1) { c1 = anchor.col; expanded = true; }
                    if (ar2 > r2) { r2 = ar2; expanded = true; }
                    if (ac2 > c2) { c2 = ac2; expanded = true; }
                }
            }
        }
    }

    if (r1 === r2 && c1 === c2) {
        return model;
    }

    const next = cloneModel(model);
    const parts = [];
    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
            const cell = next.rows[r].cells[c];
            if (!cell.hidden && cell.html && cell.html.trim()) {
                parts.push(cell.html.trim());
            }
            if (r !== r1 || c !== c1) {
                cell.html = '';
                cell.colspan = 1;
                cell.rowspan = 1;
                cell.hidden = true;
            }
        }
    }

    const topLeft = next.rows[r1].cells[c1];
    topLeft.hidden = false;
    topLeft.colspan = c2 - c1 + 1;
    topLeft.rowspan = r2 - r1 + 1;
    topLeft.html = parts.join('<br/>');
    return next;
}

/**
 * Checks whether `range` can be merged without crossing header/body or cutting an existing merged cell.
 */
export function canMergeRange(model, range) {
    const r1 = Math.max(0, Math.min(range.startRow, range.endRow));
    const r2 = Math.min(model.rows.length - 1, Math.max(range.startRow, range.endRow));
    const c1 = Math.max(0, Math.min(range.startCol, range.endCol));
    const c2 = Math.min(model.cols.length - 1, Math.max(range.startCol, range.endCol));

    if (model.rows[r1].header !== model.rows[r2].header) {
        return { canMerge: false, reason: 'Cannot merge header and body cells.' };
    }

    const anchors = new Set();
    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
            const anchor = findAnchor(model, r, c);
            if (anchor) {
                const ar2 = anchor.row + (anchor.cell.rowspan || 1) - 1;
                const ac2 = anchor.col + (anchor.cell.colspan || 1) - 1;
                if (anchor.row < r1 || ar2 > r2 || anchor.col < c1 || ac2 > c2) {
                    return { canMerge: false, reason: 'Selection cannot partially cut a merged cell.' };
                }
                anchors.add(`${anchor.row}:${anchor.col}`);
            }
        }
    }

    if (anchors.size <= 1) {
        return { canMerge: false, reason: 'Select at least two cells to merge.' };
    }
    return { canMerge: true, reason: 'Merge selected cells' };
}

/**
 * Splits a merged cell (given the anchor or any covered coordinate) back into individual 1x1 cells.
 */
export function splitCell(model, row, col) {
    const anchor = findAnchor(model, row, col);
    if (!anchor) {
        return model;
    }
    const { row: ar, col: ac, cell: anchorCell } = anchor;
    const cs = anchorCell.colspan || 1;
    const rs = anchorCell.rowspan || 1;
    if (cs === 1 && rs === 1) {
        return model;
    }
    const next = cloneModel(model);
    for (let r = ar; r < ar + rs; r++) {
        for (let c = ac; c < ac + cs; c++) {
            const cell = next.rows[r].cells[c];
            cell.colspan = 1;
            cell.rowspan = 1;
            cell.hidden = false;
        }
    }
    return next;
}

/**
 * Applies `changes` to `cell.style` for every visible cell in `range`.
 */
export function setCellStyle(model, range, changes) {
    const r1 = Math.max(0, Math.min(range.startRow, range.endRow));
    const r2 = Math.min(model.rows.length - 1, Math.max(range.startRow, range.endRow));
    const c1 = Math.max(0, Math.min(range.startCol, range.endCol));
    const c2 = Math.min(model.cols.length - 1, Math.max(range.startCol, range.endCol));

    const next = cloneModel(model);
    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
            const cell = next.rows[r].cells[c];
            if (!cell.hidden) {
                cell.style = { ...cell.style, ...changes };
            }
        }
    }
    return next;
}

const VOID_ELEMENTS = new Set([
    'img', 'br', 'hr', 'input', 'meta', 'link', 'col',
    'wbr', 'area', 'base', 'embed', 'source', 'track', 'param'
]);

function transformCellHtml(html, { stripScope = false, selfCloseVoid = false } = {}) {
    const str = String(html || '');
    if (!str || str.indexOf('<') === -1) {
        return str;
    }

    let out = '';
    let i = 0;
    const len = str.length;

    while (i < len) {
        const lt = str.indexOf('<', i);
        if (lt === -1) {
            out += str.slice(i);
            break;
        }
        if (lt > i) {
            out += str.slice(i, lt);
        }

        if (str.startsWith('<!--', lt)) {
            const endComment = str.indexOf('-->', lt + 4);
            if (endComment === -1) {
                out += str.slice(lt);
                break;
            }
            out += str.slice(lt, endComment + 3);
            i = endComment + 3;
            continue;
        }

        const nextChar = str[lt + 1];
        if (!nextChar || !/[a-zA-Z]/.test(nextChar)) {
            out += '<';
            i = lt + 1;
            continue;
        }

        let pos = lt + 1;
        while (pos < len && !/[\s/>]/.test(str[pos])) {
            pos++;
        }
        const tagName = str.slice(lt + 1, pos).toLowerCase();
        const isVoid = selfCloseVoid && VOID_ELEMENTS.has(tagName);
        let tagOut = str.slice(lt, pos);

        while (pos < len) {
            const wsStart = pos;
            while (pos < len && /\s/.test(str[pos])) {
                pos++;
            }
            const ws = str.slice(wsStart, pos);

            if (pos >= len) {
                tagOut += ws;
                break;
            }
            if (str[pos] === '>') {
                tagOut += isVoid ? ' />' : `${ws}>`;
                pos++;
                break;
            }
            if (str[pos] === '/' && str[pos + 1] === '>') {
                tagOut += `${ws}/>`;
                pos += 2;
                break;
            }

            const nameStart = pos;
            while (pos < len && !/[\s=/>]/.test(str[pos])) {
                pos++;
            }
            const attrName = str.slice(nameStart, pos);
            if (!attrName) {
                tagOut += ws + str[pos];
                pos++;
                continue;
            }

            let afterNamePos = pos;
            while (afterNamePos < len && /\s/.test(str[afterNamePos])) {
                afterNamePos++;
            }

            let attrEnd = pos;
            if (str[afterNamePos] === '=') {
                let valPos = afterNamePos + 1;
                while (valPos < len && /\s/.test(str[valPos])) {
                    valPos++;
                }
                const quote = str[valPos];
                if (quote === '"' || quote === "'") {
                    const closeQuote = str.indexOf(quote, valPos + 1);
                    attrEnd = closeQuote === -1 ? len : closeQuote + 1;
                } else {
                    while (
                        valPos < len &&
                        !/[\s>]/.test(str[valPos]) &&
                        !(str[valPos] === '/' && str[valPos + 1] === '>')
                    ) {
                        valPos++;
                    }
                    attrEnd = valPos;
                }
            }

            const lowerName = attrName.toLowerCase();
            if (!stripScope || !(lowerName.startsWith('x-') || lowerName.startsWith('lwc-'))) {
                tagOut += ws + str.slice(nameStart, attrEnd);
            }
            pos = attrEnd;
        }

        out += tagOut;
        i = pos;
    }

    return out;
}

/**
 * Strips LWC synthetic-shadow scope attributes (`x-*` and `lwc-*`) from HTML tags
 * while leaving tag structure, other attributes, attribute values, and text content intact.
 */
export function stripScopeAttributes(html) {
    return transformCellHtml(html, { stripScope: true, selfCloseVoid: false });
}

/**
 * Normalizes cell HTML read from the DOM by stripping LWC scope attributes and
 * converting HTML5 void element start tags (`<br>`, `<img ...>`) to XHTML self-closing
 * form (`<br />`, `<img ... />`) matching the classic editor's output.
 */
export function normalizeCellHtml(html) {
    return transformCellHtml(html, { stripScope: true, selfCloseVoid: true });
}

/**
 * Sets the inner HTML of a single cell.
 */
export function setCellHtml(model, row, col, html) {
    if (row < 0 || row >= model.rows.length || col < 0 || col >= model.cols.length) {
        return model;
    }
    const next = cloneModel(model);
    next.rows[row].cells[col].html = normalizeCellHtml(html);
    return next;
}

/**
 * Sets a specific column width (e.g. `'120px'`) and switches the table to fixed layout,
 * or clears it back to auto layout when no column has a custom width remaining.
 */
export function resizeColumn(model, col, width) {
    if (col < 0 || col >= model.cols.length) {
        return model;
    }
    const next = cloneModel(model);
    next.cols[col].width = width;
    const hasAnyWidth = next.cols.some(c => Boolean(String(c.width || '').trim()));
    if (hasAnyWidth) {
        next.table.tableLayout = 'fixed';
        next.table.tableWidth = '';
        next.table.colWidthChanged = true;
    } else {
        next.table.tableLayout = 'auto';
        next.table.tableWidth = '100%';
        next.table.colWidthChanged = false;
    }
    return next;
}

/**
 * Clears all custom column widths and restores automatic full-width layout.
 */
export function equalWidths(model) {
    const next = cloneModel(model);
    next.cols.forEach(col => {
        col.width = '';
    });
    next.table.tableLayout = 'auto';
    next.table.tableWidth = '100%';
    next.table.colWidthChanged = false;
    return next;
}

/**
 * Turns the header row on or off without deleting any cell text:
 * unticking converts the header row into the first normal row, and ticking promotes the first row to header.
 */
export function setHeaderRow(model, on) {
    const want = Boolean(on);
    if (model.table.headerRow === want) {
        return model;
    }
    const next = cloneModel(model);
    next.table.headerRow = want;
    if (want) {
        if (next.rows.length === 1) {
            next.rows.push({
                id: 'row1',
                header: false,
                cells: next.cols.map((col, c) => makeCell(1, c, false, col.id))
            });
        }
        const firstRow = next.rows[0];
        if (firstRow) {
            firstRow.cells.forEach((cell, c) => {
                if (!cell.hidden && (cell.rowspan || 1) > 1 && next.rows[1]) {
                    const below = next.rows[1].cells[c];
                    below.hidden = false;
                    below.colspan = cell.colspan;
                    below.rowspan = cell.rowspan - 1;
                    below.style = { ...cell.style };
                    cell.rowspan = 1;
                }
            });
            firstRow.header = true;
            firstRow.cells.forEach(cell => {
                cell.header = true;
            });
        }
    } else {
        const headerRow = next.rows.find(r => r.header);
        if (headerRow) {
            headerRow.header = false;
            headerRow.cells.forEach(cell => {
                cell.header = false;
            });
        }
    }
    return reindexModel(next);
}

/**
 * Turns the S.No column on or off.
 */
export function setSerialNumbers(model, on) {
    const want = Boolean(on);
    if (model.table.serialNumbers === want) {
        return model;
    }
    const next = cloneModel(model);
    next.table.serialNumbers = want;
    return next;
}

export function setFirstColumn(model, on) {
    const want = Boolean(on);
    if (model.table.firstColumn === want) {
        return model;
    }
    const next = cloneModel(model);
    next.table.firstColumn = want;
    if (want && !next.table.headBackground) {
        next.table.headBackground = PRINT_DEFAULTS.headBackground;
    }
    return next;
}

export function setBanded(model, on) {
    const want = Boolean(on);
    if (model.table.banded === want) {
        return model;
    }
    const next = cloneModel(model);
    next.table.banded = want;
    if (want && !next.table.bodyBackground) {
        next.table.bodyBackground = '#ffffff';
    }
    return next;
}

const TABLE_DESIGN_KEYS = new Set([
    'fontFamily',
    'fontSize',
    'headerFont',
    'headBackground',
    'bodyFont',
    'bodyBackground',
    'borderColor',
    'borders'
]);

export function setTableDesign(model, changes) {
    const entries = Object.entries(changes || {}).filter(([key, value]) => (
        TABLE_DESIGN_KEYS.has(key) && model.table[key] !== value
    ));
    if (entries.length === 0) {
        return model;
    }
    const next = cloneModel(model);
    entries.forEach(([key, value]) => {
        next.table[key] = value;
    });
    next.table.presetId = '';
    return next;
}

/**
 * Applies one of the 8 TABLE_PRESETS to the model.
 */
export function applyPreset(model, presetId) {
    const preset = TABLE_PRESETS[presetId];
    if (!preset) {
        return model;
    }
    const next = cloneModel(model);
    next.table.presetId = preset.id;
    next.table.headBackground = preset.headBackground;
    next.table.bodyBackground = preset.bodyBackground;
    next.table.headerFont = preset.headerFont;
    next.table.bodyFont = preset.bodyFont;
    next.table.borders = preset.borders;
    next.table.borderColor = preset.borderColor;
    next.table.banded = Boolean(preset.banded);
    // Clear per-cell fill overrides so the preset takes effect uniformly.
    next.rows.forEach(row => {
        row.cells.forEach(cell => {
            cell.style.fill = '';
            cell.style.color = '';
        });
    });
    return JSON.stringify(next) === JSON.stringify(model) ? model : next;
}

/**
 * Clears the content and custom fill of a single cell.
 */
export function clearCell(model, row, col) {
    if (row < 0 || row >= model.rows.length || col < 0 || col >= model.cols.length) {
        return model;
    }
    const next = cloneModel(model);
    const cell = next.rows[row].cells[col];
    cell.html = '';
    // the text style goes too, or the old bold/italic/colour/alignment returns on the next insert
    const blank = defaultCellStyle(!!cell.header);
    ['fill', 'fontFamily', 'fontSize', 'color', 'bold', 'italic', 'underline', 'strike', 'align'].forEach(key => {
        cell.style[key] = blank[key];
    });
    return next;
}

/**
 * Clears the content and custom fill of every cell in the table.
 */
export function clearTable(model) {
    const next = cloneModel(model);
    next.rows.forEach(row => {
        row.cells.forEach(cell => {
            cell.html = '';
            cell.style.fill = '';
        });
    });
    return next;
}

function escapeHtml(text) {
    return String(text || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// Strips Word/Excel noise while keeping basic inline formatting tags (b, strong, i, em, u, s, strike, br).
function sanitizeClipboardHtml(raw) {
    let cleaned = String(raw || '')
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<o:p>[\s\S]*?<\/o:p>/gi, '')
        .replace(/<\/?o:[^>]*>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '');

    cleaned = cleaned.replace(/<\/?([a-zA-Z0-9:-]+)([^>]*)>/g, (full, tagName) => {
        const tag = tagName.toLowerCase();
        if (['b', 'strong', 'i', 'em', 'u', 's', 'strike'].includes(tag)) {
            return full.startsWith('</') ? `</${tag}>` : `<${tag}>`;
        }
        if (tag === 'br') {
            return '<br/>';
        }
        if (tag === 'p' || tag === 'div') {
            return full.startsWith('</') ? '<br/>' : '';
        }
        return '';
    });

    return cleaned.replace(/(<br\/>)+$/i, '').trim();
}

/**
 * Builds a table model from clipboard plain text (tab-separated) or HTML (Excel / Word table).
 */
export function fromClipboard(text, html) {
    const htmlStr = String(html || '');
    const tables = extractElements(htmlStr, 'table');
    if (tables.length > 0) {
        const trEls = extractElements(tables[0].innerHtml, 'tr').slice(0, MAX_ROWS + 1);
        if (trEls.length > 0) {
            const parsedRows = trEls.map(tr => {
                const cells = [...extractElements(tr.innerHtml, 'th'), ...extractElements(tr.innerHtml, 'td')]
                    .slice(0, MAX_COLS);
                return cells.map(cell => {
                    const styleMap = parseStyleMap(cell.attrs.style);
                    return {
                        html: sanitizeClipboardHtml(cell.innerHtml),
                        fill: styleMap['background-color'] || styleMap.background || '',
                        color: styleMap.color || ''
                    };
                });
            });
            const colCount = Math.max(1, ...parsedRows.map(r => r.length));
            const bodyRowCount = Math.max(1, parsedRows.length - 1);
            const hasHeader = parsedRows.length > 1;
            const model = newTable(bodyRowCount, colCount, { headerRow: hasHeader });
            parsedRows.forEach((rowCells, rIdx) => {
                if (rIdx < model.rows.length) {
                    rowCells.forEach((cData, cIdx) => {
                        if (cIdx < colCount) {
                            model.rows[rIdx].cells[cIdx].html = cData.html;
                            model.rows[rIdx].cells[cIdx].style.fill = cData.fill;
                            model.rows[rIdx].cells[cIdx].style.color = cData.color;
                        }
                    });
                }
            });
            return model;
        }
    }

    const lines = String(text || '')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .filter((line, idx, arr) => idx < arr.length - 1 || line !== '')
        .slice(0, MAX_ROWS + 1);

    if (lines.length === 0) {
        return newTable(1, 1);
    }

    const grid = lines.map(line => line.split('\t').slice(0, MAX_COLS));
    const colCount = Math.max(1, ...grid.map(r => r.length));
    const hasHeader = grid.length > 1;
    const bodyRowCount = hasHeader ? grid.length - 1 : 1;
    const model = newTable(bodyRowCount, colCount, { headerRow: hasHeader });

    grid.forEach((rowVals, rIdx) => {
        if (rIdx < model.rows.length) {
            rowVals.forEach((val, cIdx) => {
                model.rows[rIdx].cells[cIdx].html = escapeHtml(val);
            });
        }
    });
    return model;
}

/**
 * Places cells from `pastedModel` into `model` starting at `(startRow, startCol)`, growing within limits.
 */
export function pasteCellsAt(model, startRow, startCol, pastedModel) {
    const pRows = pastedModel.rows.length;
    const pCols = pastedModel.cols.length;
    let next = model;
    let truncated = false;

    while (next.cols.length < startCol + pCols) {
        const added = insertColumn(next, next.cols.length - 1, 'after');
        if (added === next) {
            truncated = true;
            break;
        }
        next = added;
    }

    while (next.rows.length < startRow + pRows) {
        const added = insertRow(next, next.rows.length - 1, 'after');
        if (added === next) {
            truncated = true;
            break;
        }
        next = added;
    }

    next = cloneModel(next);
    for (let r = 0; r < pRows; r++) {
        const tr = startRow + r;
        if (tr >= next.rows.length) {
            truncated = true;
            continue;
        }
        for (let c = 0; c < pCols; c++) {
            const tc = startCol + c;
            if (tc >= next.cols.length) {
                truncated = true;
                continue;
            }
            const src = pastedModel.rows[r].cells[c];
            const dst = next.rows[tr].cells[tc];
            if (!dst.hidden) {
                dst.html = normalizeCellHtml(src.html || '');
                if (src.style && src.style.fill) {
                    dst.style.fill = src.style.fill;
                }
                if (src.style && src.style.color) {
                    dst.style.color = src.style.color;
                }
            }
        }
    }
    return { model: next, truncated };
}

/**
 * Bounded undo/redo stack for immutable table models (default max 100 steps).
 */
export class History {
    constructor(initialModel, maxSteps = 100) {
        this.maxSteps = maxSteps;
        this.past = [];
        this.present = initialModel;
        this.future = [];
    }

    get current() {
        return this.present;
    }

    get canUndo() {
        return this.past.length > 0;
    }

    get canRedo() {
        return this.future.length > 0;
    }

    push(model) {
        this.past.push(this.present);
        if (this.past.length > this.maxSteps) {
            this.past.shift();
        }
        this.present = model;
        this.future = [];
        return this.present;
    }

    undo() {
        if (!this.canUndo) {
            return this.present;
        }
        this.future.unshift(this.present);
        this.present = this.past.pop();
        return this.present;
    }

    redo() {
        if (!this.canRedo) {
            return this.present;
        }
        this.past.push(this.present);
        this.present = this.future.shift();
        return this.present;
    }
}