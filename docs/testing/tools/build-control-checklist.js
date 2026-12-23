// Builds docs/product/word/11-Control-Checklist.xlsx from docs/testing/runbook/control-checklist.json.
// Run from the repository root:  node docs/testing/tools/build-control-checklist.js
// Same plain-OOXML approach as build-runbook.js (stored zip, no libraries).
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const root = process.cwd();
const rows = JSON.parse(fs.readFileSync(path.join(root, 'docs/testing/runbook/control-checklist.json'), 'utf8'));
const keys = ['id','component','area','control','hover','precondition','action','expected','evidence','status','notes'];
const heads = ['ID','Component','Area','Control','Hover text','Precondition / state','Action','Expected result','Evidence needed','Status','Result notes'];
const widths = [13, 20, 20, 26, 24, 30, 44, 54, 24, 11, 36];
const statuses = ['Passed', 'Failed', 'Fixed and passed', 'Blocked', 'Not run', 'Not applicable'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const col = n => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const cell = (v, r, c, style) => v === '' || v == null ? '' : `<c r="${col(c)}${r}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
function sheet(data, w, o = {}) {
  let xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"' + (o.tab ? ' tabSelected="1"' : '') + '>' + (o.freeze ? '<pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/>' : '') + '</sheetView></sheetViews><cols>' + w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join('') + '</cols><sheetData>';
  data.forEach((row, ri) => { xml += `<row r="${ri + 1}">` + row.map((v, ci) => (v && typeof v === 'object' && v.f) ? `<c r="${col(ci)}${ri + 1}"><f>${esc(v.f)}</f></c>` : (typeof v === 'number' ? `<c r="${col(ci)}${ri + 1}"><v>${v}</v></c>` : cell(v, ri + 1, ci, ri === 0 && o.header ? 1 : (o.wrap ? 2 : 0)))).join('') + '</row>'; });
  xml += '</sheetData>';
  if (o.filter) xml += `<autoFilter ref="A1:${col(w.length - 1)}${data.length}"/>`;
  if (o.validation) xml += `<dataValidations count="1"><dataValidation type="list" allowBlank="1" sqref="J2:J${data.length}"><formula1>"${statuses.join(',')}"</formula1></dataValidation></dataValidations>`;
  return xml + '</worksheet>';
}
const comps = [...new Set(rows.map(r => r.component))];
const used = new Set(); const names = comps.map(c => { let n = c.replace(/[\\\/?*\[\]:]/g, '').slice(0, 28); let k = n, i = 2; while (used.has(k)) k = n.slice(0, 25) + '_' + i++; used.add(k); return k; });
const summary = [['Component', 'Controls', 'Passed', 'Fixed and passed', 'Failed', 'Blocked', 'Not run', 'Hover MISSING']];
comps.forEach((c, i) => {
  const r = i + 2, q = `'${names[i]}'!`, n = rows.filter(x => x.component === c).length + 1;
  summary.push([c, { f: `COUNTA(${q}A2:A${n})` }, ...['Passed', 'Fixed and passed', 'Failed', 'Blocked', 'Not run'].map(s => ({ f: `COUNTIF(${q}J2:J${n},"${s}")` })), { f: `COUNTIF(${q}E2:E${n},"MISSING")` }]);
});
const t = summary.length + 1;
summary.push(['Total', ...[1, 2, 3, 4, 5, 6, 7].map(i => ({ f: `SUM(${col(i)}2:${col(i)}${t - 1})` }))]);
const sheets = [{ name: 'Summary', xml: sheet(summary, [30, 10, 10, 16, 10, 10, 10, 14], { header: true, tab: true }) }];
comps.forEach((c, i) => { const d = [heads].concat(rows.filter(x => x.component === c).map(x => keys.map(k => x[k] == null ? '' : x[k]))); sheets.push({ name: names[i], xml: sheet(d, widths, { header: true, wrap: true, freeze: true, filter: true, validation: true }) }); });
const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`;
const N = sheets.length;
const parts = {
  '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets><calcPr fullCalcOnLoad="1"/></workbook>',
  'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${N + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml': styles,
};
sheets.forEach((s, i) => { parts[`xl/worksheets/sheet${i + 1}.xml`] = s.xml; });
function crc(buf) { return zlib.crc32 ? zlib.crc32(buf) >>> 0 : (() => { let c, v = 0xFFFFFFFF; for (const b of buf) { c = (v ^ b) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; v = (v >>> 8) ^ c; } return (v ^ 0xFFFFFFFF) >>> 0; })(); }
const files = Object.entries(parts).map(([name, text]) => ({ name, data: Buffer.from(text, 'utf8') }));
const out = [], central = []; let offset = 0;
for (const f of files) {
  const nb = Buffer.from(f.name), c = crc(f.data);
  const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(0x0800, 6); l.writeUInt16LE(0, 8); l.writeUInt16LE(0, 10); l.writeUInt16LE(0x21, 12); l.writeUInt32LE(c, 14); l.writeUInt32LE(f.data.length, 18); l.writeUInt32LE(f.data.length, 22); l.writeUInt16LE(nb.length, 26);
  out.push(l, nb, f.data);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(0x0800, 8); cd.writeUInt16LE(0x21, 14); cd.writeUInt32LE(c, 16); cd.writeUInt32LE(f.data.length, 20); cd.writeUInt32LE(f.data.length, 24); cd.writeUInt16LE(nb.length, 28); cd.writeUInt32LE(offset, 42);
  central.push(cd, nb); offset += 30 + nb.length + f.data.length;
}
const cdb = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(offset, 16);
const target = path.join(root, 'docs/product/word/11-Control-Checklist.xlsx');
fs.writeFileSync(target, Buffer.concat([...out, cdb, end]));
console.log('wrote', target, rows.length, 'rows,', comps.length, 'component sheets');
