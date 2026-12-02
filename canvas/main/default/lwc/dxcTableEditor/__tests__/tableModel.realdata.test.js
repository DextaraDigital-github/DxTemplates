import fs from 'fs';
import path from 'path';
import {
    parseTable,
    serializeTable,
    insertRow,
    insertColumn,
    deleteRow,
    deleteColumn,
    mergeCells,
    splitCell,
    setHeaderRow
} from '../tableModel';

/**
 * Documented known differences between legacy templateTableDetails stored format
 * and tableModel.js normalized output. Each constant below names one class of
 * difference that cannot round-trip identically because the legacy format either
 * omits defaults, stores redundant/inconsistent metadata, or emits legacy markup.
 */

// 1. Legacy org records have no outer <div> wrapper when newPage is false; serializeTable always wraps in <div style="...">.
const IGNORE_MISSING_OUTER_DIV_WRAPPER = true;

// 2. Legacy <table> includes xmlns="http://www.w3.org/1999/xhtml" and <colgroup><col /></colgroup>; serializeTable omits both.
const IGNORE_XHTML_NS_AND_COLGROUP = true;

// 3. Legacy <div class="hiddencells"> sometimes carries style="overflow-wrap: break-word;"; tableModel does not store per-div styles.
const IGNORE_CELL_DIV_OVERFLOW_WRAP = true;

// 4. Legacy HTML omits default color/background-color on <th>/<td> and omits color in "border: 1px solid;" when detailsJson has "";
//    parseTable normalizes "" to #000000 / #ffffff so CSS 2.1 PDF rendering always has explicit values.
const IGNORE_DEFAULT_COLOR_MATERIALIZATION = true;

// 5. Legacy org records sometimes omit "vertical-align: top;" on <td>; serializeTable always emits it (matching getCleanedHTMLString).
const IGNORE_DEFAULT_TD_VERTICAL_ALIGN = true;

// 6. Legacy HTML uses rgb(r, g, b) inline styles while serialized defaults use #rrggbb; both represent the same CSS colour.
const IGNORE_COLOR_NOTATION_RGB_VS_HEX = true;

// 7. Legacy HTML sometimes emits colspan="1" on unmerged cells; serializeTable omits colspan="1".
const IGNORE_EXPLICIT_COLSPAN_1 = true;

// 8. Legacy detailsJson stores "fontfamily": "Verdana" (mapped to "Verdana, sans-serif") or inconsistent table style="font-family: Verdana"
//    when detailsJson says "sans-serif" (EMPLOYMENT CONTRACT); serializeTable uses model.table.fontFamily consistently.
const IGNORE_LEGACY_FONT_FAMILY_NORMALIZATION = true;

// 9. Legacy detailsJson omits "columnOrder"; serializeTable always synthesizes it from cols.
const IGNORE_SYNTHESIZED_COLUMN_ORDER = true;

// 10. Legacy detailsJson sometimes stores rownumber/colnumber as numeric strings (e.g. "6"); serializeTable emits numbers.
const IGNORE_STRING_NUMERIC_COUNTS = true;

// 11. Legacy sectionInfo can have stale Content (e.g. missing merge fields present in HTML), cellColspan: 1,
//     &nbsp; vs \u00A0, <br> vs <br />, or omitted/included empty <br /><br /><br /> cells.
const IGNORE_LEGACY_SECTION_INFO_QUIRKS = true;

function loadFixtureRecords(filename) {
    const filePath = path.join(__dirname, 'fixtures', filename);
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    return (parsed.result && parsed.result.records) || [];
}

const ALL_RECORDS = [
    ...loadFixtureRecords('all-org-tables.json').map((rec, i) => ({
        label: `all-org[${i}] ${rec.DxCPQ__Document_Template__r ? rec.DxCPQ__Document_Template__r.Name : ''} / ${rec.Name} (${rec.Id})`,
        record: rec
    })),
    ...loadFixtureRecords('zz-canvas-edit-test.json').map((rec, i) => ({
        label: `zz-edit[${i}] ${rec.Name} (${rec.Id})`,
        record: rec
    }))
];

function normalizeCssColor(val) {
    const s = String(val || '').trim().toLowerCase();
    if (!IGNORE_COLOR_NOTATION_RGB_VS_HEX) {
        return s;
    }
    const rgb = s.match(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g);
    if (!rgb) {
        return s;
    }
    return s.replace(/rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g, (_, r, g, b) => {
        const hex = [r, g, b]
            .map(n => Math.max(0, Math.min(255, parseInt(n, 10))).toString(16).padStart(2, '0'))
            .join('');
        return `#${hex}`;
    });
}

function normalizeStyle(styleText, tagName, isInput, tableFontFamily) {
    const map = {};
    String(styleText || '')
        .split(';')
        .map(part => part.trim())
        .filter(Boolean)
        .forEach(part => {
            const colon = part.indexOf(':');
            if (colon < 0) {
                return;
            }
            const prop = part.slice(0, colon).trim().toLowerCase();
            let val = part.slice(colon + 1).trim().toLowerCase().replace(/\s+/g, ' ');
            val = normalizeCssColor(val);
            if (IGNORE_DEFAULT_COLOR_MATERIALIZATION && prop === 'border' && val === '1px solid') {
                val = '1px solid #000000';
            }
            map[prop] = val;
        });

    if (IGNORE_CELL_DIV_OVERFLOW_WRAP && tagName === 'div') {
        delete map['overflow-wrap'];
    }
    if (IGNORE_DEFAULT_COLOR_MATERIALIZATION && (tagName === 'th' || tagName === 'td')) {
        if (!map.color) {
            map.color = '#000000';
        }
        if (!map['background-color']) {
            map['background-color'] = '#ffffff';
        }
    }
    if (IGNORE_DEFAULT_TD_VERTICAL_ALIGN && tagName === 'td' && !map['vertical-align']) {
        map['vertical-align'] = 'top';
    }
    if (IGNORE_LEGACY_FONT_FAMILY_NORMALIZATION && tagName === 'table' && isInput && tableFontFamily) {
        map['font-family'] = tableFontFamily.toLowerCase().replace(/\s+/g, ' ');
    }

    return Object.keys(map)
        .sort()
        .map(k => `${k}: ${map[k]}`)
        .join('; ');
}

function normalizeNode(node, isInput, tableFontFamily) {
    if (node.nodeType === 3) {
        return node.textContent.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
    }
    if (node.nodeType !== 1) {
        return '';
    }
    const tag = node.tagName.toLowerCase();
    if (IGNORE_XHTML_NS_AND_COLGROUP && tag === 'colgroup') {
        return '';
    }

    const attrs = [...node.attributes]
        .map(attr => {
            const name = attr.name.toLowerCase();
            let value = attr.value;
            if (IGNORE_XHTML_NS_AND_COLGROUP && tag === 'table' && name === 'xmlns') {
                return null;
            }
            if (IGNORE_EXPLICIT_COLSPAN_1 && (tag === 'th' || tag === 'td') && name === 'colspan' && value === '1') {
                return null;
            }
            if (name === 'style') {
                value = normalizeStyle(value, tag, isInput, tableFontFamily);
                if (!value) {
                    return null;
                }
            } else if (name === 'class') {
                value = value.trim().split(/\s+/).sort().join(' ');
            }
            return `${name}="${value}"`;
        })
        .filter(Boolean)
        .sort();

    if (tag === 'img' || tag === 'br') {
        return `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''} />`;
    }
    const children = [...node.childNodes].map(c => normalizeNode(c, isInput, tableFontFamily)).join('');
    const open = attrs.length ? `<${tag} ${attrs.join(' ')}>` : `<${tag}>`;
    return `${open}${children}</${tag}>`;
}

function normalizeTableHtml(html, { isInput = false, tableFontFamily = '' } = {}) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    let nodes = [...doc.body.childNodes];
    if (IGNORE_MISSING_OUTER_DIV_WRAPPER && nodes.length === 1 && nodes[0].nodeType === 1 && nodes[0].tagName.toLowerCase() === 'div') {
        const div = nodes[0];
        const styleVal = (div.getAttribute('style') || '').trim();
        if (!styleVal && div.children.length === 1 && div.children[0].tagName.toLowerCase() === 'table') {
            nodes = [div.children[0]];
        }
    }
    return nodes.map(n => normalizeNode(n, isInput, tableFontFamily)).join('').trim();
}

function assertInvariants(model) {
    expect(model.cols.length).toBeGreaterThanOrEqual(1);
    const bodyRows = model.rows.filter(r => !r.header);
    expect(bodyRows.length).toBeGreaterThanOrEqual(1);

    const headerRows = model.rows.filter(r => r.header);
    expect(headerRows.length).toBe(model.table.headerRow ? 1 : 0);
    if (headerRows.length === 1) {
        expect(model.rows[0].header).toBe(true);
    }

    const rowCount = model.rows.length;
    const colCount = model.cols.length;
    const covered = Array.from({ length: rowCount }, () => Array(colCount).fill(false));

    model.rows.forEach((row, r) => {
        expect(row.cells).toHaveLength(colCount);
        row.cells.forEach((cell, c) => {
            expect(cell.header).toBe(row.header);
            if (!cell.hidden) {
                const cs = cell.colspan || 1;
                const rs = cell.rowspan || 1;
                expect(r + rs).toBeLessThanOrEqual(rowCount);
                expect(c + cs).toBeLessThanOrEqual(colCount);
                for (let rr = r; rr < r + rs; rr++) {
                    for (let cc = c; cc < c + cs; cc++) {
                        expect(covered[rr][cc]).toBe(false);
                        covered[rr][cc] = true;
                        if (rr !== r || cc !== c) {
                            expect(model.rows[rr].cells[cc].hidden).toBe(true);
                        }
                    }
                }
            }
        });
    });

    for (let r = 0; r < rowCount; r++) {
        for (let c = 0; c < colCount; c++) {
            expect(covered[r][c]).toBe(true);
        }
    }
}

function assertDetailsMatch(expected, actual, model) {
    const expectedKeys = Object.keys(expected);
    const actualKeys = Object.keys(actual);

    // Every key present in input must be present in output.
    expectedKeys.forEach(k => {
        expect(actualKeys).toContain(k);
    });

    // Only synthesized columnOrder may be added to output when absent from input.
    actualKeys.forEach(k => {
        if (!expectedKeys.includes(k)) {
            expect(IGNORE_SYNTHESIZED_COLUMN_ORDER && k === 'columnOrder').toBe(true);
        }
    });

    expectedKeys.forEach(k => {
        if (k === 'sectionInfo') {
            return;
        }
        if (IGNORE_STRING_NUMERIC_COUNTS && (k === 'rownumber' || k === 'colnumber')) {
            expect(Number(actual[k])).toBe(Number(expected[k]));
            return;
        }
        if (IGNORE_DEFAULT_COLOR_MATERIALIZATION && (k === 'headerFont' || k === 'bodyFont' || k === 'bordercolor')) {
            const exp = expected[k] === '' ? '#000000' : expected[k].toLowerCase();
            expect(actual[k].toLowerCase()).toBe(exp);
            return;
        }
        if (IGNORE_DEFAULT_COLOR_MATERIALIZATION && (k === 'headbackground' || k === 'bodybackground')) {
            const exp = expected[k] === '' ? '#ffffff' : expected[k].toLowerCase();
            expect(actual[k].toLowerCase()).toBe(exp);
            return;
        }
        if (IGNORE_LEGACY_FONT_FAMILY_NORMALIZATION && k === 'fontfamily') {
            expect(actual[k]).toBe(model.table.fontFamily);
            return;
        }
        expect(actual[k]).toEqual(expected[k]);
    });

    if (IGNORE_LEGACY_SECTION_INFO_QUIRKS) {
        // Verify every visible cell with content, fill, or merge is represented in actual.sectionInfo
        // with matching span and HTML-derived content.
        const actualById = new Map(actual.sectionInfo.map(item => [item['data-id'], item]));
        model.rows.forEach(row => {
            row.cells.forEach(cell => {
                if (!cell.hidden && (cell.html || cell.style.fill || cell.colspan > 1 || cell.rowspan > 1)) {
                    const entry = actualById.get(cell.divId);
                    expect(entry).toBeDefined();
                    expect(entry.Content).toBe(cell.html);
                    if (cell.colspan > 1) {
                        expect(entry.cellColspan).toBe(cell.colspan);
                    }
                    if (cell.rowspan > 1) {
                        expect(entry.cellRowspan).toBe(cell.rowspan);
                    }
                }
            });
        });
    } else {
        expect(actual.sectionInfo).toEqual(expected.sectionInfo);
    }
}

function assertModelsEquivalent(a, b) {
    expect(b.cols).toHaveLength(a.cols.length);
    expect(b.rows).toHaveLength(a.rows.length);
    expect(b.table).toEqual(a.table);
    expect(b.newPage).toBe(a.newPage);
    expect(b.wrapperStyle).toBe(a.wrapperStyle);

    a.rows.forEach((rowA, r) => {
        const rowB = b.rows[r];
        expect(rowB.header).toBe(rowA.header);
        rowA.cells.forEach((cellA, c) => {
            const cellB = rowB.cells[c];
            expect(cellB.colspan).toBe(cellA.colspan);
            expect(cellB.rowspan).toBe(cellA.rowspan);
            expect(cellB.hidden).toBe(cellA.hidden);
            expect(cellB.header).toBe(cellA.header);
            expect(cellB.html).toBe(cellA.html);
        });
    });
}

function assertOperationRoundTrips(nextModel) {
    assertInvariants(nextModel);
    const out = serializeTable(nextModel);
    const reparsed = parseTable(out.contentHtml, out.detailsJson);
    assertInvariants(reparsed);
    assertModelsEquivalent(nextModel, reparsed);
}

describe('real org table data round-trip and operations', () => {
    it('loaded all 25 org records and 3 zz-canvas-edit-test records', () => {
        expect(ALL_RECORDS).toHaveLength(28);
    });

    it.each(ALL_RECORDS)('round-trips $label without throwing or losing data', ({ record }) => {
        const content = record.DxCPQ__Section_Content__c;
        const details = record.DxCPQ__Section_Details__c;

        const model = parseTable(content, details);
        assertInvariants(model);

        const out = serializeTable(model);
        expect(normalizeTableHtml(out.contentHtml)).toBe(
            normalizeTableHtml(content, { isInput: true, tableFontFamily: model.table.fontFamily })
        );

        const expectedDetails = JSON.parse(details);
        const actualDetails = JSON.parse(out.detailsJson);
        assertDetailsMatch(expectedDetails, actualDetails, model);
    });

    it.each(ALL_RECORDS)('all model operations produce valid round-tripping models for $label', ({ record }) => {
        const base = parseTable(record.DxCPQ__Section_Content__c, record.DxCPQ__Section_Details__c);
        const firstBodyIdx = base.rows.findIndex(r => !r.header);
        expect(firstBodyIdx).toBeGreaterThanOrEqual(0);

        assertOperationRoundTrips(insertRow(base, firstBodyIdx, 'after'));
        assertOperationRoundTrips(insertColumn(base, 0, 'after'));
        assertOperationRoundTrips(deleteRow(base, firstBodyIdx));
        assertOperationRoundTrips(deleteColumn(base, 0));

        const endRow = Math.min(base.rows.length - 1, firstBodyIdx + 1);
        const endCol = Math.min(base.cols.length - 1, 1);
        const merged = mergeCells(base, {
            startRow: firstBodyIdx,
            startCol: 0,
            endRow,
            endCol
        });
        assertOperationRoundTrips(merged);
        assertOperationRoundTrips(splitCell(merged, firstBodyIdx, 0));

        // If the source table already has a merged cell, also test splitCell directly on it.
        for (let r = 0; r < base.rows.length; r++) {
            for (let c = 0; c < base.cols.length; c++) {
                const cell = base.rows[r].cells[c];
                if (!cell.hidden && (cell.colspan > 1 || cell.rowspan > 1)) {
                    assertOperationRoundTrips(splitCell(base, r, c));
                }
            }
        }

        const toggledOnce = setHeaderRow(base, !base.table.headerRow);
        assertOperationRoundTrips(toggledOnce);
        const toggledTwice = setHeaderRow(toggledOnce, base.table.headerRow);
        assertOperationRoundTrips(toggledTwice);
    });
});
