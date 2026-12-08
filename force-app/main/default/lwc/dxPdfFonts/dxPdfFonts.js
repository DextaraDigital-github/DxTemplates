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

/**
 * The browser's current selection as a range, or null. The editor forgets its selection when the focus moves to a
 * toolbar box or a dialog (it then formats another line), so the toolbar remembers it before that happens.
 * Lightning's security sandbox does not give the nodes of the range, so callers must know it is in the text.
 */
export function currentSelection() {
    const selection = window.getSelection();
    return selection && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
}

const pause = () => new Promise(resolve => {
    setTimeout(resolve, 50); // eslint-disable-line @lwc/lwc/no-async-operation
});

/** Formats the remembered selection: focus back to the editor, select the text again, then apply. */
export async function formatSelection(editor, range, formats) {
    editor.focus();
    if (range) {
        await pause();
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        await pause();
    }
    editor.setFormat(formats);
}

/** Applies the choice of a toolbar dropdown to the remembered selection. */
export async function applyEditorFormat(editor, name, value, range) {
    if (editor && value) {
        await formatSelection(editor, range, { [name]: name === 'size' ? Number(value) : value });
    }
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

const INSERT_MARK = '[[dx-insert]]';

/**
 * Puts html (a picture or a merge field) where the cursor was and gives back the new text; the end of the text when
 * there was no cursor. The editor can only insert plain text, so a mark goes in at the cursor and is then replaced.
 */
export async function insertAtCursor(editor, range, html, current) {
    const atEnd = (current || '') + html;
    if (!editor || !range || !editor.insertTextAtCursor) {
        return atEnd;
    }
    // A closing dialog gives the focus back to the button that opened it: wait for that before returning to the text.
    await new Promise(resolve => { setTimeout(resolve, 400); }); // eslint-disable-line @lwc/lwc/no-async-operation
    editor.focus();
    await pause();
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    await pause();
    editor.insertTextAtCursor(INSERT_MARK);
    await pause();
    const value = String(editor.value || '');
    return value.includes(INSERT_MARK) ? value.replace(INSERT_MARK, () => html) : atEnd;
}
