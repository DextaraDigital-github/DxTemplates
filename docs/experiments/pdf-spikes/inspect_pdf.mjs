// Inspect a Blob.toPdf output: number of embedded font programs (FontFile2), BaseFont names, ItalicAngle, and whether the page content uses a skewed text matrix (faux italic).
// Usage: node inspect_pdf.mjs file.pdf
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
const b = readFileSync(process.argv[2]); const s = b.toString('latin1');
const count = (re) => (s.match(re) || []).length;
const uniq = (re) => [...new Set([...s.matchAll(re)].map((m) => m[1]))].join(', ');
console.log('bytes', b.length, '| FontFile2 (TrueType programs)', count(/\/FontFile2/g), '| FontFile3 (CFF)', count(/\/FontFile3/g));
console.log('BaseFont:', uniq(/\/BaseFont\s*\/([^\s\/\]>]+)/g) || '-');
console.log('ItalicAngle:', uniq(/\/ItalicAngle\s*(-?[\d.]+)/g) || '-');
// decompress every stream and look for a text matrix with a non-zero skew term: "a b c d e f Tm" with c != 0 or b != 0
let skew = 0, tm = 0;
for (const m of s.matchAll(/stream\r?\n/g)) {
  const start = m.index + m[0].length, end = s.indexOf('endstream', start);
  try { const t = inflateSync(b.subarray(start, end)).toString('latin1');
    for (const x of t.matchAll(/(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+Tm/g)) { tm++; if (Number(x[2]) !== 0 || Number(x[3]) !== 0) skew++; } } catch { /* not a flate stream */ }
}
console.log('text matrices', tm, '| with skew (faux italic)', skew);
