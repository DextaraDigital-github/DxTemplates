// PDF regression run: generates real PDFs through every headless route and checks what they print.
// Usage (repo root):  node docs/tools/pdf-regression/run.mjs <org alias>
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspect } from './inspect.mjs';

const org = process.argv[2];
if (!org || !/^[\w.@-]+$/.test(org)) throw new Error('Pass the org alias.');
const here = fileURLToPath(new URL('.', import.meta.url));
const work = join(tmpdir(), `dx-pdf-regression-${Date.now()}`);
mkdirSync(work);
const sf = command => execSync(`sf ${command}`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1e8, cwd: work });
const query = soql => JSON.parse(sf(`data query -o ${org} --json -q "${soql}"`)).result.records;
const apex = (name, code) => {
    writeFileSync(join(work, name), code);
    return sf(`apex run -o ${org} --file ${name}`).split('&#124;').join('|');
};

const log = apex('setup.apex', readFileSync(join(here, 'setup.apex'), 'utf8'));
const ids = log.match(/\|ZZREG,([^\n]+),/);
if (!ids) throw new Error('Setup failed:\n' + log.slice(-2000));
const [template, accountA, accountB] = ids[1].split(',');

const stamp = Date.now().toString().slice(-8);
const started = new Date(Date.now() - 60000).toISOString().replace(/\.\d+Z$/, 'Z');
const flowAction = (name, recordId, orientation, size, multiplePdf) => {
    writeFileSync(join(work, `${name}.json`), JSON.stringify({ inputs: [{ recordId, templateId: template, documentName: name,
        docOrientation: orientation, docSize: size, multiplePdf }] }));
    const answer = sf(`api request rest -o ${org} --method POST /services/data/v61.0/actions/custom/apex/DxCPQ__documentAutomationController --body @${name}.json`);
    if (!/"isSuccess"\s*:\s*true/.test(answer)) throw new Error(`${name}: the action failed: ${answer}`);
};

const both = ['A', 'B'];
const routes = [
    { route: 'Flow action, one record', name: `ZZREG-one-${stamp}`, page: [595, 842], copies: [['A']],
        start: n => flowAction(n, accountA, 'Portrait', 'A4', false) },
    { route: 'Flow action, one PDF per record', name: `ZZREG-each-${stamp}`, page: [612, 792], copies: [['A'], ['B']],
        start: n => flowAction(n, `${accountA},${accountB}`, 'Portrait', 'Letter', true) },
    { route: 'Flow action, one combined PDF', name: `ZZREG-all-${stamp}`, page: [842, 595], copies: [both], file: true,
        start: n => flowAction(n, `${accountA},${accountB}`, 'Landscape', 'A4', false) },
    { route: 'Apex API, one combined file', name: `ZZREG-apex-${stamp}`, page: [595, 842], copies: [['B']], file: true,
        start: n => apex(`${n}.apex`, `DxCPQ.documentAutomationController.generateDocument('', new Map<String, Object>{ 'templateId' => (Id) '${template}', `
            + `'recordIds' => new List<String>{ '${accountB}' }, 'documentNameAfterGeneration' => '${n}', 'emailStructure' => 'MultiRecordPDF', 'isSpecificToFox' => true });`) }
];

for (const item of routes) item.start(item.name);

const saved = item => (item.file
    ? query(`SELECT Id FROM ContentVersion WHERE PathOnClient LIKE '${item.name}%'`).map(r => ({ id: r.Id, path: `ContentVersion/${r.Id}/VersionData` }))
    : query(`SELECT Id FROM Attachment WHERE Name LIKE '${item.name}%'`).map(r => ({ id: r.Id, path: `Attachment/${r.Id}/Body` })));

const deadline = Date.now() + 240000;
let waiting = [...routes];
while (waiting.length && Date.now() < deadline) {
    waiting = waiting.filter(item => (item.found = saved(item)).length < item.copies.length);
    if (waiting.length) await new Promise(resolve => setTimeout(resolve, 10000));
}

let failures = 0;
for (const item of routes) {
    const problems = [];
    const found = item.found || [];
    if (found.length < item.copies.length) problems.push(`${found.length} of ${item.copies.length} PDF(s) were saved`);
    const seen = new Set();
    for (const [index, file] of found.entries()) {
        const local = `${item.name}-${index}.pdf`;
        sf(`api request rest -o ${org} /services/data/v61.0/sobjects/${file.path} --stream-to-file ${local}`);
        const pdf = inspect(readFileSync(join(work, local)));
        const text = pdf.text.replace(/\s+/g, '');
        const letters = item.copies.length > 1 ? both.filter(l => text.includes(`ZZRegressionAccount${l}`)) : item.copies[0];
        letters.forEach(l => seen.add(l));
        const expected = ['ZZREGtranslatedgreeting', '1,250,000', 'ZZREGChart', 'ZZREGfooter',
            ...letters.flatMap(l => [`ZZRegressionAccount${l}`, `ZZREGOpp${l}1`, `ZZREGOpp${l}2`])];
        expected.filter(part => !text.includes(part)).forEach(part => problems.push(`missing "${part}"`));
        const raw = text.match(/\{![^}]*\}|<<[^>]*>>|%%\w+%%|##[^#]+##|Chartunavailable/);
        if (raw) problems.push(`prints "${raw[0]}"`);
        const ruled = text.split('ZZREGonlyforA').length - 1;
        const wanted = letters.includes('A') ? 1 : 0;
        if (ruled !== wanted) problems.push(`the account A only section prints ${ruled} time(s), expected ${wanted}`);
        if (pdf.images < 2) problems.push(`${pdf.images} image(s), expected the picture and the chart`);
        if (item.page && !pdf.boxes.every(([w, h]) => Math.abs(w - item.page[0]) < 2 && Math.abs(h - item.page[1]) < 2)) {
            problems.push(`page size ${JSON.stringify(pdf.boxes[0])}, expected ${JSON.stringify(item.page)}`);
        }
    }
    if (item.copies.length > 1 && seen.size < 2) problems.push('the two records were not each printed');
    failures += problems.length ? 1 : 0;
    console.log(`${problems.length ? 'FAIL' : 'PASS'}  ${item.route}${problems.length ? ': ' + [...new Set(problems)].join('; ') : ''}`);
}
const errors = query(`SELECT DxCPQ__LogMessage__c FROM DxCPQ__TransactionLog__c WHERE CreatedDate > ${started} AND DxCPQ__LogType__c = 'Exception' LIMIT 5`);
errors.forEach(e => console.log('App log:', String(e.DxCPQ__LogMessage__c).slice(0, 200)));
console.log(`${routes.length - failures} of ${routes.length} routes passed. PDFs: ${work}`);
process.exitCode = failures ? 1 : 0;
