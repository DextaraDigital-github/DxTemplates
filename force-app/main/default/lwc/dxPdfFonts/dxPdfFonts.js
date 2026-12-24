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
export const CUSTOM_PREFIX = 'custom:';

export const EDITOR_FONT_OPTIONS = [
    { label: 'Arial', value: 'sans-serif' },
    { label: 'Times New Roman', value: 'serif' },
    { label: 'Courier', value: 'courier' }
];

export const EDITOR_SIZE_OPTIONS = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72].map(size => ({ label: String(size), value: String(size) }));

/** Returns built-in editor font options followed by custom families prefixed with CUSTOM_PREFIX. */
export function fontOptionsWith(customFamilies) {
    if (!Array.isArray(customFamilies) || customFamilies.length === 0) {
        return EDITOR_FONT_OPTIONS;
    }
    return [
        ...EDITOR_FONT_OPTIONS,
        ...customFamilies.map(family => ({ label: family, value: CUSTOM_PREFIX + family }))
    ];
}

/** Builds a CSS font-family stack for a custom family with an appropriate generic fallback. */
export function fontStack(family) {
    const raw = String(family || '');
    const safe = raw.replace(/"/g, '\\"');
    let fallback = 'sans-serif';
    if (/mono|code/i.test(raw)) {
        fallback = 'monospace';
    } else if (!/sans[\s-]?serif/i.test(raw) && /serif|merriweather|playfair|garamond/i.test(raw)) {
        fallback = 'serif';
    }
    return `"${safe}", ${fallback}`;
}

/** Replaces every garamond carrier in editor HTML with the custom font stack. */
export function applyCustomFontToHtml(html, family) {
    if (typeof html !== 'string' || !family) {
        return html;
    }
    const attrStack = fontStack(family).replace(/"/g, '&quot;');
    return html.replace(
        /font-family:\s*(?:&quot;|["'])?\s*garamond\s*(?:&quot;|["'])?\s*(?=[;"']|$)/gi,
        match => 'font-family:' + (/font-family:\s/i.test(match) ? ' ' : '') + attrStack
    );
}

/**
 * The browser's current selection as a range, or null. The editor forgets its selection when the focus moves to a
 * toolbar box or a dialog (it then formats another line), so the toolbar remembers it before that happens.
 * Lightning's security sandbox does not give the nodes of the range, so callers must know it is in the text.
 */
export function currentSelection() {
    const selection = window.getSelection();
    return selection && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
}

/** Captures the current editor selection, ignoring events that bubbled from slotted toolbar controls. */
export function captureSelection(savedRange, event) {
    const target = event && event.target;
    if (target && typeof target.closest === 'function' && event.currentTarget !== target && target.closest('[slot="toolbar"]')) {
        return savedRange;
    }
    return currentSelection() || savedRange;
}

/** True when a remembered Range spans non-empty selected text (not just a collapsed cursor). */
export function hasTextSelection(range) {
    return Boolean(range && !range.collapsed && String(range).length > 0);
}

/**
 * True when text is selected: the remembered Range holds text, or (when a Range cannot report its text, as after
 * Ctrl+A over text that includes a merge token) the browser's own selection does.
 */
export function hasSelectedText(range) {
    if (hasTextSelection(range)) {
        return true;
    }
    if (!range || range.collapsed) {
        return false;
    }
    const selection = window.getSelection();
    return Boolean(selection && !selection.isCollapsed && String(selection).trim().length > 0);
}

/** Normalizes a typed link address, prepending https:// when no scheme or merge token is present. */
export function formatLinkUrl(address) {
    const link = (address || '').trim();
    if (!link) {
        return '';
    }
    return /^(https?:|mailto:|tel:|[/]|[{]!)/i.test(link) ? link : 'https://' + link;
}

const pause = () => new Promise(resolve => {
    setTimeout(resolve, 50); // eslint-disable-line @lwc/lwc/no-async-operation
});

/** Formats the remembered selection: focus back to the editor, select the text or cursor again, then apply. */
export async function formatSelection(editor, range, formats) {
    if (!editor) {
        return;
    }
    if (!range) {
        editor.focus();
        editor.setFormat(formats);
        return;
    }
    // Wait a moment so a closing toolbar <select> or dialog finishes its focus cycle before returning to the editor.
    await pause();
    editor.focus();
    await pause();
    const selection = window.getSelection();
    if (selection && (!range.startContainer || range.startContainer.isConnected !== false)) {
        selection.removeAllRanges();
        selection.addRange(range);
    }
    await pause();
    editor.setFormat(formats);
}

/** Applies the choice of a toolbar dropdown to the remembered selection. */
export async function applyEditorFormat(editor, name, value, range) {
    if (!editor || !value) {
        return;
    }
    if (name === 'font' && String(value).startsWith(CUSTOM_PREFIX)) {
        const family = String(value).slice(CUSTOM_PREFIX.length);
        // lightning-input-rich-text only accepts built-in font names, so apply garamond as a carrier and swap it in HTML.
        await formatSelection(editor, range, { font: 'garamond' });
        const current = String(editor.value || '');
        const newHtml = applyCustomFontToHtml(current, family);
        if (newHtml !== current) {
            editor.value = newHtml;
            if (typeof editor.dispatchEvent === 'function') {
                editor.dispatchEvent(new CustomEvent('change', { detail: { value: newHtml }, bubbles: true }));
            }
        }
        return;
    }
    await formatSelection(editor, range, { [name]: name === 'size' ? Number(value) : value });
}

/*

    }
}


*/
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

const SKIP_FONT_FAMILIES = new Set([
    'serif',
    'sans-serif',
    'monospace',
    'courier',
    'verdana',
    'arial',
    'helvetica',
    'times',
    'times new roman',
    'arial unicode ms',
    'garamond',
    'tahoma'
]);

/** Returns unique custom-looking font family names found in `font-family:` declarations in HTML. */
export function usedFamilies(html) {
    if (typeof html !== 'string' || !html) {
        return [];
    }
    const found = new Set();
    const regex = /font-family\s*:\s*((?:&[a-z0-9#]+;|[^;"<}])+)/gi;
    let match;
    while ((match = regex.exec(html)) !== null) {
        const decoded = match[1].replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'");
        for (const part of decoded.split(',')) {
            const cleaned = part.trim().replace(/^["']|["']$/g, '').replace(/\\"/g, '"').trim();
            const lower = cleaned.toLowerCase();
            if (cleaned && !SKIP_FONT_FAMILIES.has(lower) && !lower.startsWith('noto sans')) {
                found.add(cleaned);
            }
        }
    }
    return Array.from(found);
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

/**
 * Types plain text (a currency symbol) at the cursor and gives back the new text. Unlike insertAtCursor the text is not
 * replaced afterwards, so the cursor stays behind what was typed and the next symbol follows it.
 */
export async function insertPlainText(editor, range, text, current) {
    const atEnd = (current || '') + text;
    if (!editor || !range || !editor.insertTextAtCursor) {
        return atEnd;
    }
    editor.focus();
    await pause();
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    await pause();
    const before = String(editor.value || '');
    editor.insertTextAtCursor(text);
    await pause();
    const value = String(editor.value || '');
    return value === before ? atEnd : value;
}

const DEFAULT_BAND_HEIGHT = { normalHeader: 100, firstHeader: 100, footer: 80 };
const LINE_HEIGHT_PX = 22;

function parsePxNumber(raw, fallback) {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
        return raw;
    }
    if (typeof raw === 'string') {
        const match = raw.match(/-?\d+(?:\.\d+)?/);
        if (match) {
            return Number(match[0]);
        }
    }
    return fallback;
}

/**
 * Estimates the rendered pixel height of rich-text HTML inside a header or footer column so the editor can warn
 * when content is taller than the configured band height.
 */
export function estimateBandContentHeightPx(html) {
    if (!html || typeof html !== 'string') {
        return 0;
    }
    const imgHeights = [];
    const imgRegex = /<img\b[^>]*>/gi;
    let imgMatch;
    while ((imgMatch = imgRegex.exec(html)) !== null) {
        const styleH = /height:\s*(\d+(?:\.\d+)?)\s*px/i.exec(imgMatch[0]);
        const attrH = /\bheight=["']?(\d+(?:\.\d+)?)/i.exec(imgMatch[0]);
        imgHeights.push(styleH ? Number(styleH[1]) : (attrH ? Number(attrH[1]) : 50));
    }
    const stripped = html.replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').trim();
    if (!stripped && imgHeights.length === 0) {
        return 0;
    }
    const normalized = html
        .replace(/<(p|div)\b[^>]*>\s*<br\s*\/?>\s*<\/\1>/gi, '<br/>')
        .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '<br/>');
    const lines = normalized.split(/<br\s*\/?>/gi);
    if (lines.length > 1 && lines[lines.length - 1].replace(/<[^>]+>/g, '').trim() === '') {
        lines.pop();
    }
    let totalHeight = 0;
    for (const line of lines) {
        let lineH = LINE_HEIGHT_PX;
        const sizeMatch = /font-size:\s*(\d+(?:\.\d+)?)\s*(px|pt)/i.exec(line);
        if (sizeMatch) {
            const px = sizeMatch[2].toLowerCase() === 'pt' ? Number(sizeMatch[1]) * 1.333 : Number(sizeMatch[1]);
            lineH = Math.max(lineH, Math.ceil(px * 1.4));
        } else if (/<h1\b/i.test(line)) {
            lineH = Math.max(lineH, 34);
        } else if (/<h2\b/i.test(line)) {
            lineH = Math.max(lineH, 28);
        } else if (/<h3\b/i.test(line)) {
            lineH = Math.max(lineH, 24);
        }
        if (/<img\b/i.test(line)) {
            const hMatch = /height:\s*(\d+(?:\.\d+)?)\s*px/i.exec(line) || /\bheight=["']?(\d+(?:\.\d+)?)/i.exec(line);
            lineH = Math.max(lineH, hMatch ? Number(hMatch[1]) : 50);
        }
        totalHeight += lineH;
    }
    return totalHeight;
}

/** Returns the configured band height and usable height (minus top/bottom padding) in pixels. */
export function bandAvailableHeightPx(pagePropertiesJson, band) {
    let props = {};
    if (typeof pagePropertiesJson === 'string' && pagePropertiesJson.trim()) {
        try {
            props = JSON.parse(pagePropertiesJson) || {};
        } catch (e) {
            props = {};
        }
    } else if (pagePropertiesJson && typeof pagePropertiesJson === 'object') {
        props = pagePropertiesJson;
    }
    let box;
    if (band === 'footer') {
        box = props.footerProperties;
    } else if (band === 'firstHeader') {
        box = props.headerProperties && props.headerProperties.firstPageHeaders;
    } else {
        box = props.headerProperties && props.headerProperties.normalHeaders;
    }
    const height = parsePxNumber(box && box.height, DEFAULT_BAND_HEIGHT[band] || 100);
    const padTop = parsePxNumber(box && box.paddingtop, 0);
    const padBottom = parsePxNumber(box && box.paddingbottom, 0);
    return {
        configuredPx: Math.max(0, height),
        availablePx: Math.max(10, height - Math.max(0, padTop) - Math.max(0, padBottom))
    };
}

/** Returns overflow measurements if any cell's estimated content height exceeds the configured band height. */
export function findTallBandCells(cells, pagePropertiesJson, band) {
    if (!Array.isArray(cells) || cells.length === 0) {
        return null;
    }
    const { configuredPx, availablePx } = bandAvailableHeightPx(pagePropertiesJson, band);
    let maxEstimated = 0;
    for (const cell of cells) {
        const estimated = estimateBandContentHeightPx(cell && cell.value);
        if (estimated > maxEstimated) {
            maxEstimated = estimated;
        }
    }
    return maxEstimated > availablePx ? { configuredPx, availablePx, estimatedPx: maxEstimated } : null;
}

/**
 * Shrinks watermark text font size so the rendered string stays inside the canvas bounds even when rotated.
 * Returns { fontSize, textWidth, maxWidth } after setting context.font to the fitted size.
 */
export function fitWatermarkFont(context, text, fontSize, canvasWidth, canvasHeight, rotationDeg = 0) {
    const startSize = Math.max(6, Number(fontSize) || 22);
    const pad = 24;
    const width = Number(canvasWidth) || 600;
    const height = Number(canvasHeight) || 600;
    const halfX = Math.max(20, (width / 2) - pad);
    const halfY = Math.max(20, (height / 2) - pad);
    const rad = ((Number(rotationDeg) || 0) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));

    const maxWidthFor = sz => {
        const spanX = cos > 0.01 ? (halfX - (sz * 0.5 * sin)) / cos : width * 2;
        const spanY = sin > 0.01 ? (halfY - (sz * 0.5 * cos)) / sin : height * 2;
        return Math.max(80, Math.floor(2 * Math.min(spanX, spanY)));
    };

    let size = startSize;
    context.font = `${size}px Arial`;
    let textWidth = context.measureText(text || '').width;
    let maxWidth = maxWidthFor(size);
    if (textWidth > maxWidth && size > 6) {
        size = Math.max(6, Math.floor(size * (maxWidth / textWidth)));
        context.font = `${size}px Arial`;
        textWidth = context.measureText(text || '').width;
        maxWidth = maxWidthFor(size);
        while (textWidth > maxWidth && size > 6) {
            size -= 1;
            context.font = `${size}px Arial`;
            textWidth = context.measureText(text || '').width;
            maxWidth = maxWidthFor(size);
        }
    }
    return { fontSize: size, textWidth, maxWidth };
}