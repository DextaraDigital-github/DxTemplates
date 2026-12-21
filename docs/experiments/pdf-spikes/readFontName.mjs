// Upload-time font reader (spike): family, subfamily, weight class and format of a TrueType file. No dependencies.
// Usage: node readFontName.mjs <font.ttf> ...
import { readFileSync } from 'node:fs';

export function readFontName(buf) {
  const tag = (o) => buf.toString('latin1', o, o + 4);
  const sig = tag(0);
  if (sig === 'OTTO') return { error: 'OpenType/CFF (OTTO) is not supported, use TrueType (.ttf)' };
  if (sig === 'ttcf') return { error: 'TrueType collection (.ttc) is not supported' };
  if (sig === 'wOFF' || sig === 'wOF2') return { error: 'WOFF is not supported, use TrueType (.ttf)' };
  if (buf.readUInt32BE(0) !== 0x00010000 && sig !== 'true') return { error: 'not a TrueType font' };
  const tables = {};
  const n = buf.readUInt16BE(4);
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    tables[tag(o)] = { offset: buf.readUInt32BE(o + 8), length: buf.readUInt32BE(o + 12) };
  }
  if (!tables.name || !tables.glyf) return { error: 'no name or glyf table (not a plain TrueType font)' };
  const t = tables.name.offset, count = buf.readUInt16BE(t + 2), strings = t + buf.readUInt16BE(t + 4);
  const names = {}; // nameID -> best string (Windows Unicode English preferred, else Mac Roman)
  for (let i = 0; i < count; i++) {
    const r = t + 6 + i * 12, platform = buf.readUInt16BE(r), lang = buf.readUInt16BE(r + 4), id = buf.readUInt16BE(r + 6);
    const len = buf.readUInt16BE(r + 8), off = strings + buf.readUInt16BE(r + 10);
    if (platform === 3 && (lang === 0x409 || !names[id])) {
      const b = Buffer.from(buf.subarray(off, off + len)); names[id] = b.swap16().toString('utf16le');
    } else if (platform === 1 && lang === 0 && !names[id]) names[id] = buf.toString('latin1', off, off + len);
  }
  const weight = tables['OS/2'] ? buf.readUInt16BE(tables['OS/2'].offset + 4) : null;
  const fsSelection = tables['OS/2'] ? buf.readUInt16BE(tables['OS/2'].offset + 62) : 0;
  const macStyle = buf.readUInt16BE(tables.head.offset + 44);
  return {
    cssFamily: names[1], // WHAT THE PDF ENGINE MATCHES: the legacy family (ID 1); the typographic family (ID 16) does not work in CSS (spike 5, test 7)
    family: names[16] || names[1], subfamily: names[17] || names[2], // nicer display names (typographic family/subfamily, IDs 16/17)
    legacySubfamily: names[2], fullName: names[4], postScript: names[6],
    weight, bold: !!(macStyle & 1) || !!(fsSelection & 32), italic: !!(macStyle & 2) || !!(fsSelection & 1),
    embeddingAllowed: tables['OS/2'] ? (buf.readUInt16BE(tables['OS/2'].offset + 8) & 0x0302) === 0 : null // fsType: 0 = installable embedding
  };
}

if (process.argv[1] && process.argv[1].endsWith('readFontName.mjs')) {
  for (const f of process.argv.slice(2)) console.log(f.split(/[\\/]/).pop(), JSON.stringify(readFontName(readFileSync(f))));
}
