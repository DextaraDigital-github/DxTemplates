import listFonts from '@salesforce/apex/DxFontController.listFonts';

let cachedFamiliesPromise = null;

/** Clears the cached font-family promise (used by tests). */
export function resetFontCache() {
    cachedFamiliesPromise = null;
}

/**
 * Loads custom font family names that have at least one face, sorted alphabetically.
 * Caches the promise in module scope and returns [] on any error.
 */
export function loadCustomFamilies() {
    if (!cachedFamiliesPromise) {
        cachedFamiliesPromise = Promise.resolve()
            .then(() => listFonts())
            .then(families => {
                if (!Array.isArray(families)) {
                    return [];
                }
                const names = families
                    .filter(f => f && typeof f.familyName === 'string' && f.familyName.trim() && Array.isArray(f.faces) && f.faces.length > 0)
                    .map(f => f.familyName.trim());
                return [...new Set(names)].sort((a, b) => a.localeCompare(b));
            })
            .catch(() => []);
    }
    return cachedFamiliesPromise;
}
