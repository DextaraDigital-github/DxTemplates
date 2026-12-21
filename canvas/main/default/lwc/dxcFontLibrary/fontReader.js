// Browser-side TrueType (.ttf) metadata reader using DataView only (no Node APIs).
// Extracts the internal legacy family name (name ID 1) required by the PDF engine CSS, plus style and embedding flags.

const MSG_OTF = 'This is an OpenType (CFF) font. Only TrueType (.ttf) fonts can be used in PDF documents.';
const MSG_TTC = 'Font collections (.ttc) are not supported. Upload a single .ttf file.';
const MSG_WOFF = 'Web fonts (.woff) are not supported. Upload the .ttf file.';
const MSG_NOT_TTF = 'This file is not a TrueType font.';

function readAscii(view, offset, length) {
    if (offset < 0 || offset + length > view.byteLength) {
        return '';
    }
    let out = '';
    for (let i = 0; i < length; i++) {
        out += String.fromCharCode(view.getUint8(offset + i));
    }
    return out;
}

function readUtf16Be(view, offset, length) {
    if (offset < 0 || offset + length > view.byteLength) {
        return '';
    }
    let out = '';
    for (let i = 0; i + 1 < length; i += 2) {
        out += String.fromCharCode(view.getUint16(offset + i, false));
    }
    return out;
}

function deriveFace(isBold, isItalic) {
    if (isBold && isItalic) {
        return 'Bold Italic';
    }
    if (isBold) {
        return 'Bold';
    }
    if (isItalic) {
        return 'Italic';
    }
    return 'Regular';
}

export function readFontInfo(arrayBuffer) {
    if (!(arrayBuffer instanceof ArrayBuffer) || arrayBuffer.byteLength < 12) {
        return { ok: false, message: MSG_NOT_TTF };
    }

    const view = new DataView(arrayBuffer);
    const sig = readAscii(view, 0, 4);
    if (sig === 'OTTO') {
        return { ok: false, message: MSG_OTF };
    }
    if (sig === 'ttcf') {
        return { ok: false, message: MSG_TTC };
    }
    if (sig === 'wOFF' || sig === 'wOF2') {
        return { ok: false, message: MSG_WOFF };
    }
    if (view.getUint32(0, false) !== 0x00010000 && sig !== 'true') {
        return { ok: false, message: MSG_NOT_TTF };
    }

    const numTables = view.getUint16(4, false);
    if (12 + numTables * 16 > view.byteLength) {
        return { ok: false, message: MSG_NOT_TTF };
    }

    const tables = {};
    for (let i = 0; i < numTables; i++) {
        const entry = 12 + i * 16;
        const tag = readAscii(view, entry, 4);
        const offset = view.getUint32(entry + 8, false);
        const length = view.getUint32(entry + 12, false);
        if (offset + length > view.byteLength) {
            return { ok: false, message: MSG_NOT_TTF };
        }
        tables[tag] = { offset, length };
    }

    if (!tables.name || !tables.glyf || tables.name.length < 6) {
        return { ok: false, message: MSG_NOT_TTF };
    }

    const nameOffset = tables.name.offset;
    const count = view.getUint16(nameOffset + 2, false);
    const stringBase = nameOffset + view.getUint16(nameOffset + 4, false);
    if (nameOffset + 6 + count * 12 > view.byteLength || stringBase > view.byteLength) {
        return { ok: false, message: MSG_NOT_TTF };
    }

    const names = {};
    for (let i = 0; i < count; i++) {
        const rec = nameOffset + 6 + i * 12;
        const platform = view.getUint16(rec, false);
        const language = view.getUint16(rec + 4, false);
        const nameId = view.getUint16(rec + 6, false);
        const length = view.getUint16(rec + 8, false);
        const offset = stringBase + view.getUint16(rec + 10, false);
        if (offset + length > view.byteLength) {
            continue;
        }
        if (platform === 3 && (language === 0x0409 || !names[nameId])) {
            names[nameId] = readUtf16Be(view, offset, length);
        } else if (platform === 1 && (language === 0 || !names[nameId]) && !names[nameId]) {
            names[nameId] = readAscii(view, offset, length);
        }
    }

    const cssFamily = (names[1] || '').trim();
    if (!cssFamily) {
        return { ok: false, message: MSG_NOT_TTF };
    }

    let weight = 400;
    let fsSelection = 0;
    let embeddingAllowed = true;
    const os2 = tables['OS/2'];
    if (os2 && os2.length >= 10) {
        weight = view.getUint16(os2.offset + 4, false);
        const fsType = view.getUint16(os2.offset + 8, false);
        embeddingAllowed = (fsType & 0x0002) === 0;
        if (os2.length >= 64) {
            fsSelection = view.getUint16(os2.offset + 62, false);
        }
    }

    let macStyle = 0;
    if (tables.head && tables.head.length >= 46) {
        macStyle = view.getUint16(tables.head.offset + 44, false);
    }

    const isBold = Boolean((fsSelection & 32) || (macStyle & 1));
    const isItalic = Boolean((fsSelection & 1) || (macStyle & 2));

    return {
        ok: true,
        cssFamily,
        typographicFamily: (names[16] || '').trim(),
        subfamily: (names[2] || '').trim(),
        face: deriveFace(isBold, isItalic),
        weight,
        isBold,
        isItalic,
        embeddingAllowed
    };
}
