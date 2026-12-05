import fs from 'node:fs';
import path from 'node:path';

const templateId = process.argv[2];
if (!templateId) throw new Error('Usage: node build-section-csv.mjs <template-id>');
const cases = JSON.parse(fs.readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const quote = value => `"${String(value).replaceAll('"', '""')}"`;
const rows = [
    ['Name', 'DxCPQ__Document_Template__c', 'DxCPQ__Type__c', 'DxCPQ__Sequence__c', 'DxCPQ__Section_Content__c', 'DxCPQ__Section_Details__c'],
    ...cases.map((item, index) => [
        `ZZ Parity ${item.id}`, templateId, 'Table', index + 1, item.contentHtml, item.detailsJson
    ])
];
const csv = rows.map(row => row.map(quote).join(',')).join('\r\n') + '\r\n';
const outPath = path.join(import.meta.dirname, 'sections.csv');
fs.writeFileSync(outPath, csv, 'utf8');
console.log(`Wrote ${cases.length} table sections (${csv.length} CSV characters)`);
