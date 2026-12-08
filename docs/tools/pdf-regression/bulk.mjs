// Bulk generation run: how many records each headless route handles, and what happens beyond that.
// Usage (repo root):  node docs/tools/pdf-regression/bulk.mjs <org alias> <each|combined|requests> <count> [count...]
//   each      one Flow action request with <count> record ids and "Multiple PDFs"
//   combined  one Flow action request with <count> record ids in one PDF
//   requests  <count> separate requests in one call, as a record-triggered flow sends them
// Needs the template of run.mjs (run that once) and accounts named "ZZ Bulk Account ...".
import { execSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [org, mode, ...counts] = process.argv.slice(2);
if (!org || !/^[\w.@-]+$/.test(org) || !['each', 'combined', 'requests'].includes(mode)) throw new Error('Usage: bulk.mjs <org> <each|combined|requests> <count>...');
const work = mkdtempSync(join(tmpdir(), 'dx-bulk-'));
const sf = command => execSync(`sf ${command}`, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1e8, cwd: work });
const query = soql => JSON.parse(sf(`data query -o ${org} --json -q "${soql}"`)).result.records;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const template = query("SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Regression v2' LIMIT 1")[0].Id;
const accounts = query("SELECT Id FROM Account WHERE Name LIKE 'ZZ Bulk Account %' ORDER BY Name LIMIT 200").map(r => r.Id);

for (const count of counts.map(Number)) {
    const ids = accounts.slice(0, count);
    const name = `ZZBULK-${mode}-${count}-${Date.now().toString().slice(-7)}`;
    const started = new Date(Date.now() - 5000).toISOString().replace(/\.\d+Z$/, 'Z');
    const one = recordId => ({ recordId, templateId: template, documentName: name, docOrientation: 'Portrait', docSize: 'A4', multiplePdf: mode === 'each' });
    writeFileSync(join(work, 'body.json'), JSON.stringify({ inputs: mode === 'requests' ? ids.map(one) : [one(ids.join(','))] }));
    let answer;
    try {
        answer = sf(`api request rest -o ${org} --method POST /services/data/v61.0/actions/custom/apex/DxCPQ__documentAutomationController --body @body.json`);
    } catch (error) {
        answer = String(error.stdout || error.message);
    }
    const accepted = /"isSuccess"\s*:\s*true/.test(answer) && !/"isSuccess"\s*:\s*false/.test(answer);
    const wanted = mode === 'combined' ? 1 : count;
    const saved = () => query(mode === 'combined'
        ? `SELECT COUNT(Id) total FROM ContentVersion WHERE PathOnClient LIKE '${name}%'`
        : `SELECT COUNT(Id) total FROM Attachment WHERE Name LIKE '${name}%'`)[0].total;
    const begin = Date.now();
    let done = 0;
    let unchanged = 0;
    while (done < wanted && unchanged < 6 && Date.now() - begin < 480000) {
        await sleep(10000);
        const now = saved();
        unchanged = now === done ? unchanged + 1 : 0;
        done = now;
    }
    console.log(`${mode} ${count}: call ${accepted ? 'accepted' : 'REFUSED'}, ${done} of ${wanted} PDF(s) saved after ${Math.round((Date.now() - begin) / 1000)}s`);
    if (!accepted) console.log('  answer:', answer.replace(/\s+/g, ' ').slice(0, 300));
    query(`SELECT DxCPQ__LogType__c, DxCPQ__LogMessage__c FROM DxCPQ__TransactionLog__c WHERE CreatedDate > ${started} AND DxCPQ__LogType__c IN ('Exception', 'Information') LIMIT 3`)
        .forEach(e => console.log(`  app log (${e.DxCPQ__LogType__c}):`, String(e.DxCPQ__LogMessage__c).replace(/\s+/g, ' ').slice(0, 200)));
}
