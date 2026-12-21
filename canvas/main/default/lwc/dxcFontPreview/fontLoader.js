// Loads a font into the page for a preview, under a made-up family name, so that a font installed on the
// computer with the same name can never stand in for a font that failed to load.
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

/** Loads one face. source is a same-origin URL (cached) or the bytes of a chosen file (not cached). */
export function loadFace(family, { face, url, buffer }) {
    if (buffer) {
        return addFace(family, face, buffer);
    }
    if (!url) {
        return Promise.reject(new Error('This face has no file.'));
    }
    const key = `${family}|${face}|${url}`;
    let pending = loadedByKey.get(key);
    if (!pending) {
        pending = addFace(family, face, `url("${url}")`);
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
    const key = `${familyName}|${faces.map(item => `${item.face}=${item.url}`).join('|')}`;
    if (!familyNames.has(key)) {
        familyNames.set(key, internalFamily(familyName));
    }
    return familyNames.get(key);
}
