import mergedHeaderBody from './fixtures/merged-header-body.json';
import serialResizedSwapped from './fixtures/serial-resized-swapped.json';
import noHeadersAuto from './fixtures/no-headers-auto.json';
import {
    TABLE_PRESETS,
    History,
    parseTable,
    serializeTable,
    newTable,
    insertRow,
    insertColumn,
    deleteRow,
    deleteColumn,
    moveRow,
    moveColumn,
    mergeCells,
    splitCell,
    setCellStyle,
    setCellHtml,
    resizeColumn,
    equalWidths,
    setHeaderRow,
    setSerialNumbers,
    setFirstColumn,
    setBanded,
    setTableDesign,
    applyPreset,
    clearCell,
    clearTable,
    fromClipboard,
    canMergeRange,
    pasteCellsAt,
    stripScopeAttributes,
    normalizeCellHtml
} from '../tableModel';

const FIXTURES = [mergedHeaderBody, serialResizedSwapped, noHeadersAuto];

// Normalizes HTML for round-trip comparison: attribute order and CSS declaration order may differ,
// while every element, attribute, class, data-*, colspan, rowspan, style property and inner text must match.
function normalizeStyle(styleText) {
    return String(styleText || '')
        .split(';')
        .map(part => part.trim())
        .filter(Boolean)
        .map(part => {
            const colon = part.indexOf(':');
            if (colon < 0) {
                return part.toLowerCase();
            }
            const prop = part.slice(0, colon).trim().toLowerCase();
            const val = part.slice(colon + 1).trim().toLowerCase().replace(/\s+/g, ' ');
            return `${prop}: ${val}`;
        })
        .sort()
        .join('; ');
}

function normalizeNode(node) {
    if (node.nodeType === 3) {
        return node.textContent.replace(/\s+/g, ' ');
    }
    if (node.nodeType !== 1) {
        return '';
    }
    const tag = node.tagName.toLowerCase();
    const attrs = [...node.attributes]
        .map(attr => {
            const name = attr.name.toLowerCase();
            let value = attr.value;
            if (name === 'style') {
                value = normalizeStyle(value);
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
    const open = attrs.length ? `<${tag} ${attrs.join(' ')}>` : `<${tag}>`;
    if (tag === 'img' || tag === 'br') {
        return `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''} />`;
    }
    const children = [...node.childNodes].map(normalizeNode).join('');
    return `${open}${children}</${tag}>`;
}

function normalizeHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return [...doc.body.childNodes].map(normalizeNode).join('').trim();
}

// Verifies structural invariants on any model returned by tableModel operations.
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

describe('golden fixtures round-trip', () => {
    it.each(FIXTURES)('round-trips $name through parseTable -> serializeTable without losing structure or styles', fixture => {
        const model = parseTable(fixture.contentHtml, fixture.detailsJson);
        assertInvariants(model);

        const out = serializeTable(model);
        expect(normalizeHtml(out.contentHtml)).toBe(normalizeHtml(fixture.contentHtml));

        const expectedDetails = JSON.parse(fixture.detailsJson);
        const actualDetails = JSON.parse(out.detailsJson);
        expect(actualDetails.rownumber).toBe(expectedDetails.rownumber);
        expect(actualDetails.colnumber).toBe(expectedDetails.colnumber);
        expect(actualDetails.serialNumberColumn).toBe(expectedDetails.serialNumberColumn);
        expect(actualDetails.headersIncluded).toBe(expectedDetails.headersIncluded);
        expect(actualDetails.borderstyle).toBe(expectedDetails.borderstyle);
        expect(actualDetails.bordercolor.toLowerCase()).toBe(expectedDetails.bordercolor.toLowerCase());
        expect(actualDetails.newPage).toBe(expectedDetails.newPage);
        expect(actualDetails.columnOrder).toEqual(expectedDetails.columnOrder);
        expect(actualDetails.sectionInfo).toHaveLength(expectedDetails.sectionInfo.length);
    });

    it('preserves versioned and unknown detail keys without changing static table output', () => {
        const fixture = mergedHeaderBody;
        const details = {
            ...JSON.parse(fixture.detailsJson),
            customClientKey: { retained: true },
            dxTableV1: {
                version: 1,
                repeat: {
                    enabled: true,
                    relationship: 'Opportunities',
                    templateRowId: 'row1',
                    sortField: 'Name',
                    sortDirection: 'DESC',
                    limit: 25
                },
                filters: {
                    rows: {
                        row1: {
                            expression: 'Condition1',
                            conditions: [{ conditionName: 'Condition1', selectedField: 'StageName', operator: '==', value: 'Closed Won' }]
                        }
                    },
                    columns: {
                        'Header 1': {
                            expression: 'Condition1',
                            conditions: [{ conditionName: 'Condition1', selectedField: 'Name', operator: '!=', value: '' }]
                        }
                    }
                },
                futureOption: 'preserved'
            },
            dxChartV1: {
                version: 1,
                enabled: true,
                type: 'stackedBar',
                categoryField: 'StageName',
                series: [{ field: 'Amount', label: 'Amount', color: '#123456' }],
                futureChartOption: { retained: true }
            }
        };
        const model = parseTable(fixture.contentHtml, JSON.stringify(details));
        const serialized = serializeTable(model);

        expect(normalizeHtml(serialized.contentHtml)).toBe(normalizeHtml(fixture.contentHtml));
        const outputDetails = JSON.parse(serialized.detailsJson);
        expect(outputDetails.dxTableV1).toEqual(details.dxTableV1);
        expect(outputDetails.dxChartV1).toEqual(details.dxChartV1);
        expect(outputDetails.customClientKey).toEqual({ retained: true });

        const staticModel = parseTable(fixture.contentHtml, fixture.detailsJson);
        const staticOutput = serializeTable(staticModel);
        expect(normalizeHtml(staticOutput.contentHtml)).toBe(normalizeHtml(fixture.contentHtml));
        expect(JSON.parse(staticOutput.detailsJson)).not.toHaveProperty('dxTableV1');
    });

    it('round-trips an unimplemented chart type without changing table markup', () => {
        const fixture = mergedHeaderBody;
        const chartSpec = {
            version: 1,
            enabled: true,
            type: 'line',
            categoryField: 'StageName',
            series: [{ field: 'Amount', label: 'Amount', color: '#123456' }]
        };
        const details = { ...JSON.parse(fixture.detailsJson), dxChartV1: chartSpec };
        const serialized = serializeTable(parseTable(fixture.contentHtml, JSON.stringify(details)));

        expect(normalizeHtml(serialized.contentHtml)).toBe(normalizeHtml(fixture.contentHtml));
        expect(JSON.parse(serialized.detailsJson).dxChartV1).toEqual(chartSpec);
    });
});

describe('newTable & parseTable', () => {
    it('creates a new table with header row, equal widths, and default styles', () => {
        const m = newTable(3, 4);
        assertInvariants(m);
        expect(m.rows).toHaveLength(4); // 1 header + 3 body
        expect(m.rows[0].header).toBe(true);
        expect(m.cols).toHaveLength(4);
        expect(m.table.headerRow).toBe(true);
        expect(m.table.tableLayout).toBe('auto');
        expect(m.table.tableWidth).toBe('100%');
    });

    it('maps legacy fontfamily names when parsing', () => {
        const m = parseTable(noHeadersAuto.contentHtml, noHeadersAuto.detailsJson);
        expect(m.table.fontFamily).toBe('Verdana, sans-serif');
    });
});

describe('row and column operations', () => {
    it('keeps the repeated row when a row is inserted above it', () => {
        const base = newTable(3, 2); // header, row1, row2, row3
        base.repeatRows = { ...base.repeatRows, enabled: true, templateRowId: 'row2' };
        const added = insertRow(base, 1, 'before'); // a new row1 above the old row1
        expect(added.repeatRows.templateRowId).toBe('row3');
        expect(added.rows.find(r => r.id === 'row3').cells[0].html).toBe(base.rows.find(r => r.id === 'row2').cells[0].html);
    });

    it('inserts and deletes rows while preserving invariants', () => {
        const base = newTable(2, 3);
        const added = insertRow(base, 1, 'after');
        assertInvariants(added);
        expect(added.rows).toHaveLength(4);
        expect(base.rows).toHaveLength(3); // pure

        const deleted = deleteRow(added, 2);
        assertInvariants(deleted);
        expect(deleted.rows).toHaveLength(3);

        // Refuses to delete the last remaining body row
        const oneBody = deleteRow(deleteRow(deleted, 1), 1);
        assertInvariants(oneBody);
        expect(oneBody.rows.filter(r => !r.header)).toHaveLength(1);
    });

    it('inserts and deletes columns while updating every row and cols', () => {
        const base = newTable(2, 2);
        const added = insertColumn(base, 0, 'before');
        assertInvariants(added);
        expect(added.cols).toHaveLength(3);
        expect(added.rows[0].cells).toHaveLength(3);

        const deleted = deleteColumn(added, 1);
        assertInvariants(deleted);
        expect(deleted.cols).toHaveLength(2);

        const oneCol = deleteColumn(deleteColumn(deleted, 0), 0);
        assertInvariants(oneCol);
        expect(oneCol.cols).toHaveLength(1);
    });

    it('moves rows and columns cleanly', () => {
        let m = newTable(2, 3);
        m = setCellHtml(m, 1, 0, '<p>R1</p>');
        m = setCellHtml(m, 2, 0, '<p>R2</p>');
        m = setCellHtml(m, 0, 2, '<p>H3</p>');

        const movedRow = moveRow(m, 1, 2);
        assertInvariants(movedRow);
        expect(movedRow.rows[1].cells[0].html).toBe('<p>R2</p>');
        expect(movedRow.rows[2].cells[0].html).toBe('<p>R1</p>');

        const movedCol = moveColumn(movedRow, 2, 0);
        assertInvariants(movedCol);
        expect(movedCol.rows[0].cells[0].html).toBe('<p>H3</p>');
    });
});

describe('mergeCells & splitCell', () => {
    it('merges a range into top-left cell, joins content with <br/>, and splits back', () => {
        let m = newTable(2, 3);
        m = setCellHtml(m, 1, 0, '<p>A1</p>');
        m = setCellHtml(m, 1, 1, '<p>B1</p>');
        m = setCellHtml(m, 2, 0, '<p>A2</p>');

        const merged = mergeCells(m, { startRow: 1, startCol: 0, endRow: 2, endCol: 1 });
        assertInvariants(merged);
        expect(merged.rows[1].cells[0].colspan).toBe(2);
        expect(merged.rows[1].cells[0].rowspan).toBe(2);
        expect(merged.rows[1].cells[0].html).toBe('<p>A1</p><br/><p>B1</p><br/><p>A2</p>');
        expect(merged.rows[1].cells[1].hidden).toBe(true);
        expect(merged.rows[2].cells[0].hidden).toBe(true);
        expect(merged.rows[2].cells[1].hidden).toBe(true);

        const split = splitCell(merged, 2, 1); // splitting from a covered cell still finds anchor
        assertInvariants(split);
        expect(split.rows[1].cells[0].colspan).toBe(1);
        expect(split.rows[1].cells[0].rowspan).toBe(1);
        expect(split.rows[1].cells[1].hidden).toBe(false);
        expect(split.rows[2].cells[0].hidden).toBe(false);
    });

    it('does not merge across the header/body boundary', () => {
        const m = newTable(2, 2);
        const after = mergeCells(m, { startRow: 0, startCol: 0, endRow: 1, endCol: 0 });
        assertInvariants(after);
        expect(after.rows[0].cells[0].rowspan).toBe(1);
    });
});

describe('styling, widths, headers, serial numbers, presets, clear', () => {
    it('sets cell style, resizes column, and resets equalWidths', () => {
        let m = newTable(2, 2);
        m = setCellStyle(m, { startRow: 1, startCol: 0, endRow: 1, endCol: 1 }, { fill: '#ffeeaa', bold: true, align: 'center' });
        expect(m.rows[1].cells[0].style.fill).toBe('#ffeeaa');
        expect(m.rows[1].cells[1].style.bold).toBe(true);
        expect(m.rows[1].cells[0].style.align).toBe('center');

        m = resizeColumn(m, 0, '150px');
        expect(m.cols[0].width).toBe('150px');
        expect(m.table.tableLayout).toBe('fixed');
        expect(m.table.colWidthChanged).toBe(true);

        m = equalWidths(m);
        expect(m.cols[0].width).toBe('');
        expect(m.table.tableLayout).toBe('auto');
        expect(m.table.tableWidth).toBe('100%');
    });

    it('toggles header row without deleting text and toggles serial numbers', () => {
        let m = newTable(2, 2);
        m = setCellHtml(m, 0, 0, '<p>H1</p>');
        m = setCellHtml(m, 1, 0, '<p>B1</p>');

        m = setHeaderRow(m, false);
        assertInvariants(m);
        expect(m.rows).toHaveLength(3);
        expect(m.rows[0].header).toBe(false);
        expect(m.rows[0].cells[0].html).toBe('<p>H1</p>');
        expect(m.rows[1].cells[0].html).toBe('<p>B1</p>');

        m = setHeaderRow(m, true);
        assertInvariants(m);
        expect(m.rows).toHaveLength(3);
        expect(m.rows[0].header).toBe(true);
        expect(m.rows[0].cells[0].html).toBe('<p>H1</p>');
        expect(m.rows[1].cells[0].html).toBe('<p>B1</p>');

        // Turning header row on for a 1-row no-header table promotes its text to header and keeps 1 body row
        let single = newTable(1, 2, { headerRow: false });
        single = setCellHtml(single, 0, 0, '<p>Only</p>');
        single = setHeaderRow(single, true);
        assertInvariants(single);
        expect(single.rows).toHaveLength(2);
        expect(single.rows[0].header).toBe(true);
        expect(single.rows[0].cells[0].html).toBe('<p>Only</p>');

        m = setSerialNumbers(m, true);
        const { contentHtml } = serializeTable(m);
        expect(contentHtml).toContain('class="serialNumber"');
        expect(contentHtml).toContain('S.No');
    });

    it('clears a single column width back to auto without collapsing it and preserves widths without header row', () => {
        let m = newTable(2, 2);
        m = resizeColumn(m, 0, '180px');
        m = resizeColumn(m, 1, '220px');
        m = setHeaderRow(m, false);
        const reparsed = parseTable(serializeTable(m).contentHtml, serializeTable(m).detailsJson);
        expect(reparsed.cols.map(c => c.width)).toEqual(['180px', '220px']);

        m = resizeColumn(m, 0, '');
        expect(m.cols[0].width).toBe('');
        expect(m.cols[1].width).toBe('220px');
        expect(m.table.tableLayout).toBe('fixed');

        m = resizeColumn(m, 1, '');
        expect(m.cols[1].width).toBe('');
        expect(m.table.tableLayout).toBe('auto');
        expect(m.table.tableWidth).toBe('100%');
        expect(m.table.colWidthChanged).toBe(false);
    });

    it('defines 8 CSS 2.1 presets and applies them', () => {
        expect(Object.keys(TABLE_PRESETS)).toHaveLength(8);
        const base = newTable(2, 2);
        Object.keys(TABLE_PRESETS).forEach(id => {
            const styled = applyPreset(base, id);
            assertInvariants(styled);
            expect(styled.table.presetId).toBe(id);
            const { contentHtml } = serializeTable(styled);
            expect(contentHtml).not.toMatch(/rgba\s*\(/i);
            expect(contentHtml).not.toMatch(/gradient\s*\(/i);
        });
    });

    it('sets table-wide design options, first column and banding, and serializes them for print', () => {
        let model = newTable(3, 2);
        model = setFirstColumn(model, true);
        model = setBanded(model, true);
        model = setTableDesign(model, {
            fontFamily: 'Arial, sans-serif',
            fontSize: '16px',
            headerFont: '#ffffff',
            headBackground: '#123456',
            bodyFont: '#222222',
            bodyBackground: '#eeeeee',
            borderColor: '#abcdef',
            borders: 'ThickOutsideAllBorders'
        });

        const serialized = serializeTable(model);
        const details = JSON.parse(serialized.detailsJson);
        expect(details.firstColumn).toBe(true);
        expect(details.banded).toBe(true);
        expect(serialized.contentHtml).toContain('font-family: Arial, sans-serif');
        expect(serialized.contentHtml).toContain('font-size: 16px');
        expect(serialized.contentHtml).toContain('background-color: #123456');
        expect(serialized.contentHtml).toContain('background-color: #f4f6f9');
        expect(serialized.contentHtml).toContain('font-weight: bold');
        expect(serialized.contentHtml).toContain('border: 2.5px solid #abcdef');
        expect(serialized.contentHtml).toContain('border: 1px solid #abcdef');

        const reparsed = parseTable(serialized.contentHtml, serialized.detailsJson);
        expect(reparsed.table.firstColumn).toBe(true);
        expect(reparsed.table.banded).toBe(true);
        expect(reparsed.table.fontFamily).toBe('Arial, sans-serif');
        expect(reparsed.table.fontSize).toBe('16px');
        expect(reparsed.rows[1].cells[0].style.fill).toBe('');
        expect(reparsed.rows[2].cells[1].style.fill).toBe('');

        const designOff = serializeTable(setBanded(setFirstColumn(reparsed, false), false));
        expect(designOff.contentHtml).toContain('background-color: #eeeeee');
        expect(designOff.contentHtml).not.toContain('background-color: #f4f6f9');
    });

    it.each([
        ['OutsideBorders', 'outside', '1px'],
        ['ThickOutsideBorders', 'outside', '3px'],
        ['bordered-outside', 'preset', '1px']
    ])('serializes visible outside edges for %s while preserving the classic borderstyle', (design, kind, width) => {
        let model = newTable(3, 3);
        if (kind === 'preset') {
            model = applyPreset(model, design);
        } else {
            model = setTableDesign(model, { borders: design, borderColor: '#7040a0' });
        }

        const { contentHtml, detailsJson } = serializeTable(model);
        const getStyle = (tag, attribute, id) => {
            const match = contentHtml.match(new RegExp(`<${tag}\\b[^>]*\\b${attribute}="${id}"[^>]*\\bstyle="([^"]*)"`, 'i'));
            return match ? match[1] : '';
        };
        const table = contentHtml.match(/<table\b[^>]*\bstyle="([^"]*)"/i);
        const headerLeft = getStyle('th', 'data-headercell', 'Header 1');
        const headerRight = getStyle('th', 'data-headercell', 'Header 3');
        const bottomLeft = getStyle('td', 'data-bodycell', 'row3col1');
        const bottomRight = getStyle('td', 'data-bodycell', 'row3col3');
        const interior = getStyle('td', 'data-bodycell', 'row2col2');
        const details = JSON.parse(detailsJson);

        expect(table ? table[1] : '').toContain(`border: ${width} solid #${kind === 'preset' ? '000000' : '7040a0'}`);
        expect(details.borderstyle).toBe(kind === 'preset' ? 'OutsideBorders' : design);
        expect(headerLeft).toContain(`border-top: ${width} solid`);
        expect(headerLeft).toContain(`border-left: ${width} solid`);
        expect(headerRight).toContain(`border-top: ${width} solid`);
        expect(headerRight).toContain(`border-right: ${width} solid`);
        expect(bottomLeft).toContain(`border-bottom: ${width} solid`);
        expect(bottomRight).toContain(`border-bottom: ${width} solid`);
        expect(bottomRight).toContain(`border-right: ${width} solid`);
        expect(interior).toContain('border: none');
        expect(interior).not.toMatch(/border-(?:top|right|bottom|left):/);
    });

    it('returns the original model for unchanged table design toggles and values', () => {
        const model = newTable(2, 2);
        expect(setFirstColumn(model, false)).toBe(model);
        expect(setBanded(model, false)).toBe(model);
        expect(setSerialNumbers(model, false)).toBe(model);
        expect(setTableDesign(model, {
            fontFamily: model.table.fontFamily,
            borders: model.table.borders
        })).toBe(model);
    });

    it('clear cell also clears the text style', () => {
        let m = newTable(2, 2);
        const range = { startRow: 1, startCol: 1, endRow: 1, endCol: 1 };
        m = setCellStyle(m, range, { bold: true, italic: true, underline: true, align: 'center', color: '#ff0000' });
        m = clearCell(m, 1, 1);
        const s = m.rows[1].cells[1].style;
        expect([s.bold, s.italic, s.underline, s.align, s.color]).toEqual([false, false, false, '', '']);
    });

    it('clears a single cell and clears the entire table', () => {
        let m = newTable(2, 2);
        m = setCellHtml(m, 1, 0, '<p>Keep</p>');
        m = setCellHtml(m, 1, 1, '<p>Clear</p>');
        m = setCellStyle(m, { startRow: 1, startCol: 1, endRow: 1, endCol: 1 }, { fill: '#ff0000' });

        m = clearCell(m, 1, 1);
        expect(m.rows[1].cells[1].html).toBe('');
        expect(m.rows[1].cells[1].style.fill).toBe('');
        expect(m.rows[1].cells[0].html).toBe('<p>Keep</p>');

        m = clearTable(m);
        expect(m.rows[1].cells[0].html).toBe('');
    });
});

describe('fromClipboard', () => {
    it('parses tab-separated text into a table model', () => {
        const m = fromClipboard('Name\tQty\tPrice\nWidget\t2\t$10\nGadget\t1\t$20', '');
        assertInvariants(m);
        expect(m.rows).toHaveLength(3);
        expect(m.cols).toHaveLength(3);
        expect(m.rows[0].cells[0].html).toContain('Name');
        expect(m.rows[2].cells[2].html).toContain('$20');
    });

    it('parses Excel/Word HTML tables, strips mso noise, and keeps basic formatting', () => {
        const html = `
            <html xmlns:o="urn:schemas-microsoft-com:office:office">
            <head><style>.xl65 { mso-number-format: General; }</style></head>
            <body>
                <table class="MsoNormalTable" style="mso-table-lspace:0pt">
                    <tr>
                        <td class="xl65" style="mso-ignore:padding; background-color: #efefef;"><p class="MsoNormal"><b>Item</b><o:p></o:p></p></td>
                        <td style="color: #cc0000;"><i>Amount</i></td>
                    </tr>
                    <tr>
                        <td>Widget</td>
                        <td><u>100</u></td>
                    </tr>
                </table>
            </body>
            </html>
        `;
        const m = fromClipboard('', html);
        assertInvariants(m);
        expect(m.rows).toHaveLength(2);
        expect(m.cols).toHaveLength(2);
        expect(m.rows[0].cells[0].html).toContain('<b>Item</b>');
        expect(m.rows[0].cells[0].html).not.toContain('o:p');
        expect(m.rows[0].cells[0].style.fill).toBe('#efefef');
        expect(m.rows[0].cells[1].html).toContain('<i>Amount</i>');
        expect(m.rows[1].cells[1].html).toContain('<u>100</u>');
    });
});

describe('History', () => {
    it('tracks up to 100 undo/redo steps and clears redo on new push', () => {
        const m0 = newTable(1, 1);
        const h = new History(m0, 100);
        expect(h.canUndo).toBe(false);
        expect(h.canRedo).toBe(false);

        const m1 = setCellHtml(m0, 1, 0, '<p>1</p>');
        const m2 = setCellHtml(m1, 1, 0, '<p>2</p>');
        h.push(m1);
        h.push(m2);
        expect(h.canUndo).toBe(true);
        expect(h.undo().rows[1].cells[0].html).toBe('<p>1</p>');
        expect(h.canRedo).toBe(true);
        expect(h.redo().rows[1].cells[0].html).toBe('<p>2</p>');

        h.undo();
        h.push(setCellHtml(m1, 1, 0, '<p>branch</p>'));
        expect(h.canRedo).toBe(false);

        for (let i = 0; i < 120; i++) {
            h.push(setCellHtml(m0, 1, 0, `<p>${i}</p>`));
        }
        let undoCount = 0;
        while (h.canUndo) {
            h.undo();
            undoCount++;
        }
        expect(undoCount).toBe(100);
    });
});

describe('stripScopeAttributes', () => {
    it('removes x-* and lwc-* attributes with double quotes, single quotes, or no value', () => {
        expect(stripScopeAttributes('<b x-test_dxctableeditor="">: Test value 99</b>')).toBe('<b>: Test value 99</b>');
        expect(stripScopeAttributes("<i lwc-1oo5b13cep1=''>Italic</i>")).toBe('<i>Italic</i>');
        expect(stripScopeAttributes('<u lwc-1oo5b13cep1 x-scope>Under</u>')).toBe('<u>Under</u>');
    });

    it('preserves merge fields, img src, nested tags, and style attributes', () => {
        const input =
            '<span lwc-1oo5b13cep1="" style="color: #1b365d; font-weight: bold;">' +
            '<b x-test_dxctableeditor="">{!Account.Name}</b>' +
            '<img lwc-1oo5b13cep1="" src="https://example.com/logo.png" alt="x-logo lwc-img" x-foo="bar"/>' +
            '</span>';
        const expected =
            '<span style="color: #1b365d; font-weight: bold;">' +
            '<b>{!Account.Name}</b>' +
            '<img src="https://example.com/logo.png" alt="x-logo lwc-img"/>' +
            '</span>';
        expect(stripScopeAttributes(input)).toBe(expected);
    });

    it('does not touch text content or attribute values containing lwc- or x-', () => {
        const input = '<p lwc-1oo5b13cep1="" data-tag="lwc-keep x-keep">Hello lwc-x="" and x-y=\'1\' world</p>';
        expect(stripScopeAttributes(input)).toBe('<p data-tag="lwc-keep x-keep">Hello lwc-x="" and x-y=\'1\' world</p>');
    });

    it('is enforced by setCellHtml as a safety net', () => {
        const m0 = newTable(1, 1);
        const m1 = setCellHtml(m0, 1, 0, '<b lwc-1oo5b13cep1="" x-test_dxctableeditor="">Bold</b>');
        expect(m1.rows[1].cells[0].html).toBe('<b>Bold</b>');
    });
});

describe('normalizeCellHtml', () => {
    it('self-closes HTML5 void elements with " />" while preserving existing self-closing spacing', () => {
        expect(normalizeCellHtml('<br>')).toBe('<br />');
        expect(normalizeCellHtml('<img src="a">')).toBe('<img src="a" />');
        expect(normalizeCellHtml('<img src="a"  >')).toBe('<img src="a" />');
        expect(normalizeCellHtml('<img src="a"/>')).toBe('<img src="a"/>');
        expect(normalizeCellHtml('<img src="a" />')).toBe('<img src="a" />');
        expect(normalizeCellHtml('<br/>')).toBe('<br/>');
        expect(normalizeCellHtml('<br />')).toBe('<br />');
        expect(normalizeCellHtml('<hr><input type="text">')).toBe('<hr /><input type="text" />');
    });

    it('preserves attribute values containing > and leaves merge fields and text untouched', () => {
        expect(normalizeCellHtml('<img src="a" alt="a > b">')).toBe('<img src="a" alt="a > b" />');
        expect(normalizeCellHtml('<span title="1 > 0"><br></span> {!Account.Name}')).toBe(
            '<span title="1 > 0"><br /></span> {!Account.Name}'
        );
    });

    it('handles nested tags while stripping scope attributes and leaves normal tags unchanged', () => {
        const nested =
            '<div x-test_dxctableeditor=""><p lwc-1oo5b13cep1=""><b>Hi</b><br><img lwc-1oo5b13cep1="" src="a"></p><hr></div>';
        expect(normalizeCellHtml(nested)).toBe('<div><p><b>Hi</b><br /><img src="a" /></p><hr /></div>');
        expect(normalizeCellHtml('<p><b>Hello</b> <i>World</i></p>')).toBe('<p><b>Hello</b> <i>World</i></p>');
    });

    it('is enforced by setCellHtml for void elements and scope attributes', () => {
        const m0 = newTable(1, 1);
        const m1 = setCellHtml(m0, 1, 0, '<p x-test_dxctableeditor=""><img src="a"><br></p>');
        expect(m1.rows[1].cells[0].html).toBe('<p><img src="a" /><br /></p>');
    });
});

describe('canMergeRange', () => {
    it('disallows merging a single cell or crossing header/body boundary', () => {
        const m = newTable(2, 2);
        expect(canMergeRange(m, { startRow: 1, startCol: 0, endRow: 1, endCol: 0 }).canMerge).toBe(false);
        expect(canMergeRange(m, { startRow: 0, startCol: 0, endRow: 1, endCol: 0 }).canMerge).toBe(false);
    });

    it('disallows a range that partially cuts an existing merged cell', () => {
        const m0 = newTable(3, 3);
        const m1 = mergeCells(m0, { startRow: 1, startCol: 0, endRow: 1, endCol: 1 });
        // Range (1,1)..(2,1) cuts the horizontal merge (1,0)..(1,1)
        const check = canMergeRange(m1, { startRow: 1, startCol: 1, endRow: 2, endCol: 1 });
        expect(check.canMerge).toBe(false);
        expect(check.reason).toBeTruthy();
    });

    it('allows a valid multi-cell range within body or header', () => {
        const m = newTable(2, 2);
        expect(canMergeRange(m, { startRow: 1, startCol: 0, endRow: 2, endCol: 1 }).canMerge).toBe(true);
    });
});

describe('pasteCellsAt', () => {
    it('places pasted cells at the target coordinate and grows rows/cols within limits', () => {
        const base = newTable(2, 2);
        const pasted = fromClipboard('A\tB\tC\n1\t2\t3', '');
        const { model: next, truncated } = pasteCellsAt(base, 1, 1, pasted);
        expect(truncated).toBe(false);
        expect(next.cols.length).toBe(4);
        expect(next.rows.length).toBe(3); // 1 header + 2 body
        expect(next.rows[1].cells[1].html).toBe('A');
        expect(next.rows[1].cells[3].html).toBe('C');
        expect(next.rows[2].cells[1].html).toBe('1');
        expect(next.rows[2].cells[3].html).toBe('3');
    });

    it('truncates and flags when paste exceeds MAX_COLS (10)', () => {
        const base = newTable(1, 2);
        const pasted = fromClipboard('1\t2\t3\t4', '');
        const { model: next, truncated } = pasteCellsAt(base, 1, 8, pasted);
        expect(truncated).toBe(true);
        expect(next.cols.length).toBe(10);
        expect(next.rows[1].cells[8].html).toBe('1');
        expect(next.rows[1].cells[9].html).toBe('2');
    });
});

describe('colours a table never stored', () => {
    const html = '<table class="mytable"><thead><tr class="myclass1"><th data-headercell="Header 1" style="font-size: 12px; border: 1px solid;"><div data-id="Header 1" class="hiddencells"><p>Item</p></div></th></tr></thead>'
        + '<tbody><tr data-rowvalue="1"><td data-bodycell="row1col1" style="font-size: 12px; border: 1px solid;"><div data-id="row1col1div" class="hiddencells"><p>Laptops</p></div></td></tr></tbody></table>';
    const details = JSON.stringify({ headersIncluded: true, headbackground: '', bodybackground: '', headerFont: '', bodyFont: '', borderstyle: 'AllBorders' });

    it('are not written on save, so the PDF keeps its grey header and rows', () => {
        const saved = serializeTable(parseTable(html, details));
        expect(saved.contentHtml).not.toContain('background-color');
        expect(saved.contentHtml).not.toMatch(/[; "]color:/);
        expect(JSON.parse(saved.detailsJson).headbackground).toBe('');
    });
});
