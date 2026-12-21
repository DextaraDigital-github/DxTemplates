// Builds docs/product/word/09-Test-Runbook.xlsx from the runbook CSV files and docs/testing/runbook/results.json.
// Run from the repository root:  node docs/testing/tools/build-runbook.js
// No libraries needed: the workbook is written as plain OOXML parts in a stored (uncompressed) zip.
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const root = process.cwd();
const dir = path.join(root, 'docs/testing/runbook');

function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.length > 1);
}
const header = ['ID','Area','Feature','SubFeature','Test case','Type','Role','Preconditions','Steps','Expected','Priority','Orgs'];
let cases = [];
for (const f of fs.readdirSync(dir).filter(n => /^[A-Z]-.*\.csv$/.test(n)).sort()) {
  const rows = parseCsv(fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\uFEFF/, ''));
  for (const r of rows.slice(1)) cases.push(r.slice(0, 12));
}
const results = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'));
const byId = new Map(results.map(r => [r.id, r]));
const extra = results.filter(r => r.case).map(r => r.case);   // cases that exist only in results.json (combination series)
cases = cases.concat(extra);
cases.sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));

const cols = header.concat(['Status', 'Date', 'Tested in', 'Build', 'Result / notes', 'Defect or finding']);
const data = cases.map(c => {
  const r = byId.get(c[0]) || {};
  return c.concat([r.status || 'Not run', r.date || '', r.org || '', r.build || '', r.notes || '', r.finding || '']);
});

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const col = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const cell = (v, r, c, style) => v === '' || v == null ? '' : `<c r="${col(c)}${r}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
const numCell = (v, r, c) => `<c r="${col(c)}${r}"><v>${v}</v></c>`;
const widths = [9, 16, 22, 22, 46, 11, 14, 36, 60, 46, 9, 22, 12, 12, 20, 14, 50, 20];
const statuses = ['Passed', 'Failed', 'Fixed and passed', 'Blocked', 'Not run', 'Not applicable'];

function sheet(rows, widthsArr, opts = {}) {
  let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"' + (opts.tab ? ' tabSelected="1"' : '') + '>' + (opts.freeze ? '<pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/>' : '') + '</sheetView></sheetViews><cols>' + widthsArr.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols><sheetData>';
  rows.forEach((row, ri) => { xml += `<row r="${ri + 1}">` + row.map((v, ci) => (typeof v === 'object' && v && v.f) ? `<c r="${col(ci)}${ri + 1}"><f>${esc(v.f)}</f></c>` : (typeof v === 'number' ? numCell(v, ri + 1, ci) : cell(v, ri + 1, ci, ri === 0 && opts.header ? 1 : (opts.wrap ? 2 : 0)))).join('') + '</row>'; });
  xml += '</sheetData>';
  if (opts.filter) xml += `<autoFilter ref="A1:${col(widthsArr.length - 1)}${rows.length}"/>`;
  if (opts.validation) xml += `<dataValidations count="1"><dataValidation type="list" allowBlank="1" sqref="M2:M${rows.length}"><formula1>"${statuses.join(',')}"</formula1></dataValidation></dataValidations>`;
  return xml + '</worksheet>';
}

const n = data.length;
const areas = [...new Set(data.map(r => r[1]))];
const summary = [['Area', 'Cases', 'Passed', 'Fixed and passed', 'Failed', 'Blocked', 'Not run']];
areas.forEach((a, i) => {
  const r = i + 2, rng = c => `'Test cases'!${c}2:${c}${n + 1}`;
  summary.push([a, { f: `COUNTIF(${rng('B')},A${r})` }, ...['Passed', 'Fixed and passed', 'Failed', 'Blocked', 'Not run'].map(s => ({ f: `COUNTIFS(${rng('B')},A${r},${rng('M')},"${s}")` }))]);
});
const t = summary.length + 1;
summary.push(['Total', ...[1, 2, 3, 4, 5, 6].map(i => ({ f: `SUM(${col(i)}2:${col(i)}${t - 1})` }))]);

const readme = [
  ['DxTemplates test runbook'],
  [''],
  ['Purpose', 'Every feature and sub-feature of DxTemplates, with the test cases to prove it. Used for every release.'],
  ['Rule', 'When a feature is added, changed or removed, update this runbook in the same change: add the cases, edit them, or set the Status to "Not applicable" with a note.'],
  ['Status values', statuses.join(' | ') + '.  "Not run" is never "Passed".'],
  ['Types', 'Happy, Negative, Boundary, Combination, Security, Performance, Regression.'],
  ['Roles', 'Functional, Business UAT, UI, Technical QA (who should run the case).'],
  ['Orgs', 'Raw = scratch org with the source code. Install = fresh install of the package version. Upgrade = upgrade of an org that holds data from an older version. Community = customer/partner portal user.'],
  ['Where to record', 'Columns M to R of the sheet "Test cases". Source files: docs/testing/runbook/*.csv and results.json. Rebuild with: node docs/testing/tools/build-runbook.js'],
  ['Series', 'A: classic builder, switch, admin. B: new builder. C: generation, runtime, packaging. D: combinations, stress and bulk (added 2026-12-22).'],
  ['Known limits', 'Combined or separate PDFs of several records are limited by 100 database queries per transaction; the product now refuses the work up front and says how many records fit (see the findings list).'],
];

const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`;

const parts = {
  '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Read me" sheetId="1" r:id="rId1"/><sheet name="Summary" sheetId="2" r:id="rId2"/><sheet name="Test cases" sheetId="3" r:id="rId3"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>',
  'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
  'xl/styles.xml': styles,
  'xl/worksheets/sheet1.xml': sheet(readme, [18, 120], { wrap: true, tab: true }),
  'xl/worksheets/sheet2.xml': sheet(summary, [28, 10, 10, 16, 10, 10, 10], { header: true }),
  'xl/worksheets/sheet3.xml': sheet([cols].concat(data), widths, { header: true, wrap: true, freeze: true, filter: true, validation: true }),
};
// the workbook relationships need the styles part to be listed in rels: already rId4
function crc(buf) { return zlib.crc32 ? zlib.crc32(buf) >>> 0 : (() => { let c, crcv = 0xFFFFFFFF; for (const b of buf) { c = (crcv ^ b) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcv = (crcv >>> 8) ^ c; } return (crcv ^ 0xFFFFFFFF) >>> 0; })(); }
const files = Object.entries(parts).map(([name, text]) => ({ name, data: Buffer.from(text, 'utf8') }));
const out = []; const central = []; let offset = 0;
for (const f of files) {
  const nameBuf = Buffer.from(f.name), c = crc(f.data);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(0, 8); local.writeUInt16LE(0, 10); local.writeUInt16LE(0x21, 12); local.writeUInt32LE(c, 14); local.writeUInt32LE(f.data.length, 18); local.writeUInt32LE(f.data.length, 22); local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
  out.push(local, nameBuf, f.data);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(0x0800, 8); cd.writeUInt16LE(0, 10); cd.writeUInt16LE(0, 12); cd.writeUInt16LE(0x21, 14); cd.writeUInt32LE(c, 16); cd.writeUInt32LE(f.data.length, 20); cd.writeUInt32LE(f.data.length, 24); cd.writeUInt16LE(nameBuf.length, 28); cd.writeUInt32LE(offset, 42);
  central.push(cd, nameBuf); offset += 30 + nameBuf.length + f.data.length;
}
const cdBuf = Buffer.concat(central); const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16);
const target = path.join(root, 'docs/product/word/09-Test-Runbook.xlsx');
fs.writeFileSync(target, Buffer.concat([...out, cdBuf, end]));
console.log('wrote', target, n, 'cases');
