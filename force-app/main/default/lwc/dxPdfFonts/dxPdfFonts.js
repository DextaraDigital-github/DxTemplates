/**
 * Font families that the PDF engine (iText / Flying Saucer behind the Visualforce page) can render.
 * It only knows generic names: a lone `Verdana` or lowercase `courier` is printed in Times, while a stack that
 * ends in a generic name works (`Verdana, sans-serif` gives Helvetica, `courier, monospace` gives Courier).
 * Measured on the Table section (docs/testing/table-ui-test-log.md, D11).
 */
export const DEFAULT_FONT_FAMILY = 'Verdana, sans-serif';
export const COURIER_FONT_FAMILY = 'courier, monospace';

const LEGACY_FONT_FAMILIES = { Verdana: DEFAULT_FONT_FAMILY, courier: COURIER_FONT_FAMILY };

/**
 * The rich text editor (lightning-input-rich-text) only accepts its own font names (serif, sans-serif, courier, verdana,
 * tahoma, garamond); setFormat silently ignores anything else, e.g. "courier, monospace" (measured on the Header editor,
 * docs/testing/header-ui-test-log.md). The dropdowns therefore apply the editor's name, and the text is converted to a
 * printable stack when it is saved.
 */
const EDITOR_FONT_NAMES = { courier: COURIER_FONT_FAMILY, verdana: DEFAULT_FONT_FAMILY };

/**
 * The one font list of the text editors: only fonts that look different in the PDF (Arial prints as Helvetica,
 * Times New Roman as Times, Courier as Courier). The values are the names the rich text editor accepts.
 */
export const EDITOR_FONT_OPTIONS = [
    { label: 'Arial', value: 'sans-serif' },
    { label: 'Times New Roman', value: 'serif' },
    { label: 'Courier', value: 'courier' }
];

export const EDITOR_SIZE_OPTIONS = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72].map(size => ({ label: String(size), value: String(size) }));

/** Applies the choice of a toolbar dropdown to the selected text. */
export function applyEditorFormat(editor, name, value) {
    if (editor && value) {
        editor.setFormat({ [name]: name === 'size' ? Number(value) : value });
    }
}

/** The font and size at the cursor, as values of the two dropdowns ('' when the list does not have them). */
export function editorFormatAtCursor(editor) {
    const format = (editor && editor.getFormat && editor.getFormat()) || {};
    const font = String(format.font || '').toLowerCase();
    let fontValue = '';
    if (font.startsWith('courier')) {
        fontValue = 'courier';
    } else if (font === 'serif' || font.startsWith('times')) {
        fontValue = 'serif';
    } else if (font === 'sans-serif' || font.startsWith('arial') || font.startsWith('verdana')) {
        fontValue = 'sans-serif';
    }
    const size = String(format.size || '').replace(/(px|pt)$/, '');
    return { font: fontValue, size: EDITOR_SIZE_OPTIONS.some(option => option.value === size) ? size : '' };
}

/** Turns `font-family: courier` and `font-family: verdana` written by the rich text editor into stacks the PDF can print. */
export function upgradeEditorFonts(html) {
    if (typeof html !== 'string') {
        return html;
    }
    return html.replace(/font-family:\s*(courier|verdana)\s*(?=[;"'])/gi, (match, name) => 'font-family:' + (/font-family:\s/i.test(match) ? ' ' : '') + EDITOR_FONT_NAMES[name.toLowerCase()]);
}

/** Upgrades a font family saved by an older version to the stack the PDF can render; anything else is unchanged. */
export function upgradeLegacyFontFamily(value) {
    if (typeof value !== 'string') {
        return value;
    }
    return LEGACY_FONT_FAMILIES[value.trim()] || value;
}
