import fs from 'node:fs';
import path from 'node:path';
const repo = path.resolve(import.meta.dirname, '..', '..', '..');
const modelPath = path.join(repo, 'canvas', 'main', 'default', 'lwc', 'dxcTableEditor', 'tableModel.js');
const source = fs.readFileSync(modelPath, 'utf8');
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const model = await import(moduleUrl);
const {
    TABLE_PRESETS, applyPreset, mergeCells, newTable, serializeTable,
    setBanded, setCellHtml, setCellStyle, setFirstColumn, setTableDesign
} = model;
const outPath = path.join(import.meta.dirname, 'cases.json');

function base(id, initial) {
    let m = newTable(3, 2, { newPage: id !== 'PRESET_PLAIN' });
    if (initial) m = initial(m);
    m = setCellHtml(m, 0, 0, `<p>${id} HEADER</p>`);
    m = setCellHtml(m, 0, 1, `<p>${id} HEAD2</p>`);
    for (let r = 1; r < m.rows.length; r++) {
        m = setCellHtml(m, r, 0, `<p>${id} R${r}C1</p>`);
        m = setCellHtml(m, r, 1, `<p>${id} R${r}C2</p>`);
    }
    return m;
}

const cases = [];
function add(id, description, expected, makeModel) {
    const serialized = serializeTable(makeModel(base(id)));
    cases.push({
        id, description, expected, contentHtml: serialized.contentHtml,
        detailsJson: serialized.detailsJson
    });
}

for (const [id, preset] of Object.entries(TABLE_PRESETS)) {
    add(`PRESET_${id.replace(/-/g, '_').toUpperCase()}`, `Preset ${preset.label}`, {
        headBackground: preset.headBackground, bodyBackground: preset.bodyBackground,
        headerFont: preset.headerFont, bodyFont: preset.bodyFont,
        borders: preset.borders, borderColor: preset.borderColor,
        banded: Boolean(preset.banded),
        bandFill: preset.banded ? preset.bandColor : null
    }, m => applyPreset(m, id));
}

add('FIRST_COLUMN', 'First column enabled', {
    firstColumnFill: '#f2c94c', bold: true
}, m => setTableDesign(setFirstColumn(m, true), {
    headBackground: '#f2c94c', bodyBackground: '#ffffff'
}));

add('BANDED_ROWS', 'Banded rows enabled', {
    bodyBackground: '#ffffff', bandFill: '#f4f6f9', alternatingRows: true
}, m => setBanded(m, true));

for (const style of ['NoBorders', 'AllBorders', 'OutsideBorders', 'ThickOutsideBorders', 'ThickOutsideAllBorders']) {
    add(`BORDER_${style.toUpperCase()}`, `${style} with custom border color`, {
        borders: style, borderColor: '#7040a0',
        tableBorderWidth: style === 'ThickOutsideBorders' ? '3px' :
            style === 'ThickOutsideAllBorders' ? '2.5px' : '1px'
    }, m => setTableDesign(m, { borders: style, borderColor: '#7040a0' }));
}

add('CUSTOM_COLOURS', 'Custom header/body fills and text colours', {
    headBackground: '#123456', bodyBackground: '#e8f4d0',
    headerFont: '#ffffff', bodyFont: '#345678'
}, m => setTableDesign(m, {
    headBackground: '#123456', headerFont: '#ffffff',
    bodyBackground: '#e8f4d0', bodyFont: '#345678'
}));

add('MERGED_HEADER', 'Merged two-column header', {
    headerColspan: 2, headerFill: '#ddf0ff'
}, m => {
    m = setTableDesign(m, { headBackground: '#ddf0ff' });
    return mergeCells(m, { startRow: 0, startCol: 0, endRow: 0, endCol: 1 });
});

add('BOLD_MERGE_FIELD', 'Bold cell and Account.Name merge field', {
    boldText: 'ZZPARITY_BOLD', mergeField: '{!Account.Name}', mergedValue: 'Datamatics'
}, m => setCellHtml(m, 1, 0, '<p><strong>ZZPARITY_BOLD {!Account.Name}</strong></p>'));

fs.writeFileSync(outPath, `${JSON.stringify(cases, null, 2)}\n`);
console.log(`Built ${cases.length} table cases using ${path.relative(repo, modelPath)}`);
