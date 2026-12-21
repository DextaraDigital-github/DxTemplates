// Loads a font into the page for a preview, under a made-up family name, so that a font installed on the
// computer with the same name can never stand in for a font that failed to load.
import getFontData from '@salesforce/apex/DxFontController.getFontData';

const loadedByKey = new Map();
let serial = 0;

export const descriptorsOf = face => ({
    weight: /bold/i.test(face) ? 'bold' : 'normal',
    style: /italic/i.test(face) ? 'italic' : 'normal'
});

/** A new internal family name; familyKey-based names are reused so one file is fetched once per page. */
export function internalFamily(familyKey) {
    serial += 1;
    return `dx-preview-${serial}-${String(familyKey || 'font').replace(/[^a-z0-9]+/gi, '-')}`;
}

async function addFace(family, face, source) {
    // eslint-disable-next-line no-undef
    const font = new FontFace(family, source, descriptorsOf(face));
    await font.load();
    document.fonts.add(font);
    return font;
}

// one uploaded file at a time: each can be megabytes
let lastFetch = Promise.resolve();

function fetchBytes(fontId) {
    const result = lastFetch.then(async () => {
        const base64 = await getFontData({ fontId });
        if (!base64) {
            throw new Error('This file is too large to preview.');
        }
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes.buffer;
    });
    lastFetch = result.catch(() => {});
    return result;
}

/** Loads one face: a same-origin URL or an uploaded font (both cached), or the bytes of a chosen file (not cached). */
export function loadFace(family, { face, url, fontId, buffer }) {
    if (buffer) {
        return addFace(family, face, buffer);
    }
    if (!url && !fontId) {
        return Promise.reject(new Error('This face has no file.'));
    }
    const key = `${family}|${face}|${url || fontId}`;
    let pending = loadedByKey.get(key);
    if (!pending) {
        pending = url ? addFace(family, face, `url("${url}")`) : fetchBytes(fontId).then(bytes => addFace(family, face, bytes));
        loadedByKey.set(key, pending);
        // a failed load may be tried again later
        pending.catch(() => loadedByKey.delete(key));
    }
    return pending;
}

export function removeFace(font) {
    if (font && document.fonts && typeof document.fonts.delete === 'function') {
        document.fonts.delete(font);
    }
}

const familyNames = new Map();

/** The same internal name for the same set of files. */
export function familyFor(familyName, faces) {
    if (faces.some(item => item.buffer)) {
        return internalFamily(familyName);
    }
    const key = `${familyName}|${faces.map(item => `${item.face}=${item.url || item.fontId}`).join('|')}`;
    if (!familyNames.has(key)) {
        familyNames.set(key, internalFamily(familyName));
    }
    return familyNames.get(key);
}
