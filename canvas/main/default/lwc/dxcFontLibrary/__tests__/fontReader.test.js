import { readFontInfo } from '../fontReader';

function encodeUtf16Be(str) {
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        bytes.push((code >> 8) & 0xff, code & 0xff);
    }
    return bytes;
}

function encodeAscii(str) {
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
        bytes.push(str.charCodeAt(i) & 0xff);
    }
    return bytes;
}

function writeTag(view, offset, tag) {
    for (let i = 0; i < 4; i++) {
        view.setUint8(offset + i, tag.charCodeAt(i));
    }
}

function buildSyntheticTtf({
    family = 'Acme Sans',
    subfamily = 'Regular',
    typographicFamily = '',
    weight = 400,
    fsType = 0,
    fsSelection = 0,
    macStyle = 0,
    platform = 3
} = {}) {
    const entries = [
        { nameId: 1, text: family },
        { nameId: 2, text: subfamily }
    ];
    if (typographicFamily) {
        entries.push({ nameId: 16, text: typographicFamily });
    }

    const encodedStrings = entries.map(e => (platform === 3 ? encodeUtf16Be(e.text) : encodeAscii(e.text)));
    const stringBytesLen = encodedStrings.reduce((sum, arr) => sum + arr.length, 0);

    const headLen = 46;
    const os2Len = 64;
    const glyfLen = 4;
    const nameHeaderLen = 6 + entries.length * 12;
    const nameLen = nameHeaderLen + stringBytesLen;

    const dirStart = 12;
    const numTables = 4;
    const dataStart = dirStart + numTables * 16;

    const headOff = dataStart;
    const os2Off = headOff + headLen;
    const glyfOff = os2Off + os2Len;
    const nameOff = glyfOff + glyfLen;
    const totalLen = nameOff + nameLen;

    const buffer = new ArrayBuffer(totalLen);
    const view = new DataView(buffer);

    view.setUint32(0, 0x00010000, false);
    view.setUint16(4, numTables, false);

    const tableDefs = [
        { tag: 'OS/2', offset: os2Off, length: os2Len },
        { tag: 'glyf', offset: glyfOff, length: glyfLen },
        { tag: 'head', offset: headOff, length: headLen },
        { tag: 'name', offset: nameOff, length: nameLen }
    ];
    tableDefs.forEach((tbl, idx) => {
        const o = dirStart + idx * 16;
        writeTag(view, o, tbl.tag);
        view.setUint32(o + 8, tbl.offset, false);
        view.setUint32(o + 12, tbl.length, false);
    });

    view.setUint16(headOff + 44, macStyle, false);

    view.setUint16(os2Off + 4, weight, false);
    view.setUint16(os2Off + 8, fsType, false);
    view.setUint16(os2Off + 62, fsSelection, false);

    view.setUint16(nameOff + 2, entries.length, false);
    view.setUint16(nameOff + 4, nameHeaderLen, false);

    let strCursor = 0;
    entries.forEach((entry, idx) => {
        const rec = nameOff + 6 + idx * 12;
        const bytes = encodedStrings[idx];
        view.setUint16(rec, platform, false);
        view.setUint16(rec + 2, platform === 3 ? 1 : 0, false);
        view.setUint16(rec + 4, platform === 3 ? 0x0409 : 0, false);
        view.setUint16(rec + 6, entry.nameId, false);
        view.setUint16(rec + 8, bytes.length, false);
        view.setUint16(rec + 10, strCursor, false);

        for (let b = 0; b < bytes.length; b++) {
            view.setUint8(nameOff + nameHeaderLen + strCursor + b, bytes[b]);
        }
        strCursor += bytes.length;
    });

    return buffer;
}

function bufferWithHeader(tag) {
    const buffer = new ArrayBuffer(16);
    const view = new DataView(buffer);
    writeTag(view, 0, tag);
    return buffer;
}

describe('fontReader', () => {
    it('reads Regular, Bold, Italic and Bold Italic faces from OS/2 and head tables', () => {
        const reg = readFontInfo(buildSyntheticTtf({ family: 'Acme Sans', typographicFamily: 'Acme', weight: 400 }));
        expect(reg).toEqual({
            ok: true,
            cssFamily: 'Acme Sans',
            typographicFamily: 'Acme',
            subfamily: 'Regular',
            face: 'Regular',
            weight: 400,
            isBold: false,
            isItalic: false,
            embeddingAllowed: true
        });

        const bold = readFontInfo(buildSyntheticTtf({ subfamily: 'Bold', weight: 700, fsSelection: 32 }));
        expect(bold.face).toBe('Bold');
        expect(bold.isBold).toBe(true);
        expect(bold.isItalic).toBe(false);

        const italic = readFontInfo(buildSyntheticTtf({ subfamily: 'Italic', fsSelection: 1 }));
        expect(italic.face).toBe('Italic');
        expect(italic.isBold).toBe(false);
        expect(italic.isItalic).toBe(true);

        const boldItalic = readFontInfo(buildSyntheticTtf({ subfamily: 'Bold Italic', macStyle: 3 }));
        expect(boldItalic.face).toBe('Bold Italic');
        expect(boldItalic.isBold).toBe(true);
        expect(boldItalic.isItalic).toBe(true);
    });

    it('reads Mac Roman fallback names and fsType embedding flags', () => {
        const macFont = readFontInfo(buildSyntheticTtf({ family: 'MacFont', platform: 1, fsType: 0x0002 }));
        expect(macFont.ok).toBe(true);
        expect(macFont.cssFamily).toBe('MacFont');
        expect(macFont.embeddingAllowed).toBe(false);

        expect(readFontInfo(buildSyntheticTtf({ fsType: 0x0004 })).embeddingAllowed).toBe(true);
        expect(readFontInfo(buildSyntheticTtf({ fsType: 0x0008 })).embeddingAllowed).toBe(true);
    });

    it('rejects OTF, TTC, WOFF, non-font headers, and truncated files', () => {
        expect(readFontInfo(bufferWithHeader('OTTO'))).toEqual({
            ok: false,
            message: 'This is an OpenType (CFF) font. Only TrueType (.ttf) fonts can be used in PDF documents.'
        });
        expect(readFontInfo(bufferWithHeader('ttcf'))).toEqual({
            ok: false,
            message: 'Font collections (.ttc) are not supported. Upload a single .ttf file.'
        });
        expect(readFontInfo(bufferWithHeader('wOFF'))).toEqual({
            ok: false,
            message: 'Web fonts (.woff) are not supported. Upload the .ttf file.'
        });
        expect(readFontInfo(bufferWithHeader('wOF2'))).toEqual({
            ok: false,
            message: 'Web fonts (.woff) are not supported. Upload the .ttf file.'
        });
        expect(readFontInfo(bufferWithHeader('NOPE'))).toEqual({
            ok: false,
            message: 'This file is not a TrueType font.'
        });

        const full = buildSyntheticTtf();
        const truncated = full.slice(0, 20);
        expect(readFontInfo(truncated)).toEqual({
            ok: false,
            message: 'This file is not a TrueType font.'
        });
        expect(readFontInfo(new ArrayBuffer(4))).toEqual({
            ok: false,
            message: 'This file is not a TrueType font.'
        });
    });
});
