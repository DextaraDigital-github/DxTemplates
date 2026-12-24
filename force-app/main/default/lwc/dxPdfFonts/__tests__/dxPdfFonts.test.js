import { DEFAULT_FONT_FAMILY, COURIER_FONT_FAMILY, upgradeLegacyFontFamily, upgradeEditorFonts } from '../dxPdfFonts';

describe('dxPdfFonts', () => {
    it('uses font stacks that end in a generic name, which is what the PDF engine can render', () => {
        expect(DEFAULT_FONT_FAMILY).toBe('Verdana, sans-serif');
        expect(COURIER_FONT_FAMILY).toBe('courier, monospace');
    });

    it.each([
        ['Verdana', 'Verdana, sans-serif'],
        ['courier', 'courier, monospace'],
        [' Verdana ', 'Verdana, sans-serif']
    ])('upgrades the old single name %p to %p', (saved, expected) => {
        expect(upgradeLegacyFontFamily(saved)).toBe(expected);
    });

    it.each(['sans-serif', 'serif', 'Verdana, sans-serif', 'courier, monospace', 'Arial'])('leaves %p as it is', saved => {
        expect(upgradeLegacyFontFamily(saved)).toBe(saved);
    });

    it('returns an empty value unchanged', () => {
        expect(upgradeLegacyFontFamily('')).toBe('');
        expect(upgradeLegacyFontFamily(undefined)).toBeUndefined();
    });

    // The rich text editor only accepts its own font names (courier, verdana, serif, sans-serif ...) and silently ignores
    // a stack such as "courier, monospace", so the text is written with the editor's name and converted when it is saved.
    describe('upgradeEditorFonts (rich text written by the editor, made printable for the PDF)', () => {
        it.each([
            ['<p><span style="font-family: courier;">A</span></p>', '<p><span style="font-family: courier, monospace;">A</span></p>'],
            ['<span style="font-family: verdana;">A</span>', '<span style="font-family: Verdana, sans-serif;">A</span>'],
            ['<span style="font-family:Courier">A</span>', '<span style="font-family:courier, monospace">A</span>'],
            ['<span style="color: red; font-family: courier; font-size: 10px;">A</span>', '<span style="color: red; font-family: courier, monospace; font-size: 10px;">A</span>']
        ])('converts %p', (saved, expected) => {
            expect(upgradeEditorFonts(saved)).toBe(expected);
        });

        it('leaves other fonts, stacks that are already printable and plain text alone', () => {
            const html = '<span style="font-family: serif;">A</span><span style="font-family: sans-serif;">B</span><span style="font-family: courier, monospace;">C</span> courier text';
            expect(upgradeEditorFonts(html)).toBe(html);
        });

        it('returns an empty value unchanged', () => {
            expect(upgradeEditorFonts('')).toBe('');
            expect(upgradeEditorFonts(undefined)).toBeUndefined();
        });
    });
});

describe('insert at the cursor', () => {
    const { insertAtCursor } = require('c/dxPdfFonts');
    let range;
    beforeEach(() => {
        range = {};
        window.getSelection = jest.fn(() => ({ removeAllRanges: jest.fn(), addRange: jest.fn() }));
    });

    it('puts the html where the editor placed the mark', async () => {
        const editor = { value: '<p>ab</p>', focus: jest.fn(), insertTextAtCursor: jest.fn(mark => { editor.value = `<p>a${mark}b</p>`; }) };
        expect(await insertAtCursor(editor, range, '<img src="x"/>', '<p>ab</p>')).toBe('<p>a<img src="x"/>b</p>');
    });

    it('adds at the end when there was no cursor or the mark did not arrive', async () => {
        const editor = { value: '<p>ab</p>', focus: jest.fn(), insertTextAtCursor: jest.fn() };
        expect(await insertAtCursor(editor, null, '$&', '<p>ab</p>')).toBe('<p>ab</p>$&');
        expect(await insertAtCursor(editor, range, 'x', '<p>ab</p>')).toBe('<p>ab</p>x');
    });
});

describe('selection helpers and formatting', () => {
    const { captureSelection, hasTextSelection, formatLinkUrl, formatSelection } = require('c/dxPdfFonts');

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('detects whether a range selects text rather than a collapsed cursor', () => {
        expect(hasTextSelection(null)).toBe(false);
        expect(hasTextSelection({ collapsed: true, toString: () => '' })).toBe(false);
        expect(hasTextSelection({ collapsed: false, toString: () => '' })).toBe(false);
        expect(hasTextSelection({ collapsed: false, toString: () => 'Hello' })).toBe(true);
    });

    it('hasSelectedText falls back to the browser selection when the range cannot report text (NB-CTD-013)', () => {
        const { hasSelectedText } = require('c/dxPdfFonts');
        const original = window.getSelection;
        window.getSelection = () => ({ isCollapsed: false, toString: () => 'Hello {!Account.Name}' });
        expect(hasSelectedText({ collapsed: false, toString: () => '' })).toBe(true);
        expect(hasSelectedText({ collapsed: true, toString: () => '' })).toBe(false);
        expect(hasSelectedText(null)).toBe(false);
        window.getSelection = () => ({ isCollapsed: true, toString: () => '' });
        expect(hasSelectedText({ collapsed: false, toString: () => '' })).toBe(false);
        window.getSelection = original;
    });

    it('ignores selection capture when an editor event bubbled from the toolbar slot', () => {
        const prev = { marker: 'old' };
        const fresh = { marker: 'new' };
        const cloned = { cloneRange: () => fresh };
        window.getSelection = jest.fn(() => ({ rangeCount: 1, getRangeAt: () => cloned }));

        const toolbarTarget = { closest: sel => (sel === '[slot="toolbar"]' ? toolbarTarget : null) };
        const editorTarget = { closest: () => null };
        expect(captureSelection(prev, { currentTarget: editorTarget, target: toolbarTarget })).toBe(prev);
        expect(captureSelection(prev, { currentTarget: editorTarget, target: editorTarget })).toBe(fresh);
    });

    it('restores a connected collapsed range after letting a closing select settle before calling setFormat', async () => {
        jest.useFakeTimers();
        const addRange = jest.fn();
        const removeAllRanges = jest.fn();
        window.getSelection = jest.fn(() => ({ removeAllRanges, addRange }));
        const editor = { focus: jest.fn(), setFormat: jest.fn() };
        const collapsedRange = { collapsed: true, startContainer: { isConnected: true } };

        const pending = formatSelection(editor, collapsedRange, { font: 'courier' });
        expect(editor.focus).not.toHaveBeenCalled();

        jest.advanceTimersByTime(50);
        await Promise.resolve();
        expect(editor.focus).toHaveBeenCalledTimes(1);

        jest.advanceTimersByTime(50);
        await Promise.resolve();
        expect(removeAllRanges).toHaveBeenCalledTimes(1);
        expect(addRange).toHaveBeenCalledWith(collapsedRange);

        jest.advanceTimersByTime(50);
        await pending;
        expect(editor.setFormat).toHaveBeenCalledWith({ font: 'courier' });
    });

    it('normalizes link URLs consistently', () => {
        expect(formatLinkUrl(' example.com/docs ')).toBe('https://example.com/docs');
        expect(formatLinkUrl('mailto:a@b.com')).toBe('mailto:a@b.com');
        expect(formatLinkUrl('   ')).toBe('');
    });
});

describe('band height estimation', () => {
    const { estimateBandContentHeightPx, findTallBandCells } = require('c/dxPdfFonts');

    it('detects when multi-line content exceeds the default 100px header or configured footer height', () => {
        const fourLines = '<p>1</p><p>2</p><p>3</p><p>4</p>';
        const eightLines = '<p>1</p><p>2</p><p>3</p><p>4</p><p>5</p><p>6</p><p>7</p><p>8</p>';
        expect(estimateBandContentHeightPx('<p><br></p>')).toBe(0);
        expect(findTallBandCells([{ value: fourLines }], null, 'normalHeader')).toBeNull();
        expect(findTallBandCells([{ value: eightLines }], null, 'normalHeader')).toMatchObject({ configuredPx: 100 });
        expect(findTallBandCells([{ value: '<p><img src="/x" style="height:120px"></p>' }], null, 'footer')).toMatchObject({ configuredPx: 80 });
    });
});

describe('watermark fitting', () => {
    const { fitWatermarkFont } = require('c/dxPdfFonts');

    it('shrinks the font size so long watermark text fits within the 600px canvas', () => {
        const context = {
            font: '',
            measureText(text) {
                const size = parseFloat(this.font) || 22;
                return { width: (text || '').length * size * 0.6 };
            }
        };
        const longText = 'CONFIDENTIAL — please do not distribute outside the company';
        const fitted = fitWatermarkFont(context, longText, 24, 600, 600, 0);

        expect(fitted.fontSize).toBeLessThan(24);
        expect(fitted.textWidth).toBeLessThanOrEqual(fitted.maxWidth);
    });
});

describe('custom font helpers', () => {
    const {
        CUSTOM_PREFIX,
        EDITOR_FONT_OPTIONS,
        fontOptionsWith,
        fontStack,
        applyCustomFontToHtml,
        applyEditorFormat,
        usedFamilies
    } = require('c/dxPdfFonts');

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('appends custom families with custom: prefix and returns EDITOR_FONT_OPTIONS when empty', () => {
        expect(fontOptionsWith([])).toBe(EDITOR_FONT_OPTIONS);
        expect(fontOptionsWith(null)).toBe(EDITOR_FONT_OPTIONS);
        const combined = fontOptionsWith(['Roboto', 'Merriweather']);
        expect(combined).toHaveLength(EDITOR_FONT_OPTIONS.length + 2);
        expect(combined.slice(-2)).toEqual([
            { label: 'Roboto', value: `${CUSTOM_PREFIX}Roboto` },
            { label: 'Merriweather', value: `${CUSTOM_PREFIX}Merriweather` }
        ]);
    });

    it('builds font stacks with appropriate generic fallbacks and escapes double quotes', () => {
        expect(fontStack('Roboto')).toBe('"Roboto", sans-serif');
        expect(fontStack('Merriweather')).toBe('"Merriweather", serif');
        expect(fontStack('Playfair Display')).toBe('"Playfair Display", serif');
        expect(fontStack('EB Garamond')).toBe('"EB Garamond", serif');
        expect(fontStack('Acme Serif')).toBe('"Acme Serif", serif');
        expect(fontStack('Roboto Mono')).toBe('"Roboto Mono", monospace');
        expect(fontStack('Fira Code')).toBe('"Fira Code", monospace');
        expect(fontStack('Weird "Font"')).toBe('"Weird \\"Font\\"", sans-serif');
    });

    it('replaces garamond carrier variants in HTML and leaves HTML without carrier unchanged', () => {
        expect(applyCustomFontToHtml('<p><span style="font-family: garamond;">Hi</span></p>', 'Roboto'))
            .toBe('<p><span style="font-family: &quot;Roboto&quot;, sans-serif;">Hi</span></p>');
        expect(applyCustomFontToHtml('<span style="font-family:&quot;Garamond&quot;">Hi</span>', 'Roboto'))
            .toBe('<span style="font-family:&quot;Roboto&quot;, sans-serif">Hi</span>');
        expect(applyCustomFontToHtml("<span style=\"font-family: 'garamond'; color: red;\">Hi</span>", 'Fira Code'))
            .toBe('<span style="font-family: &quot;Fira Code&quot;, monospace; color: red;">Hi</span>');
        const untouched = '<p><span style="font-family: sans-serif;">Hi</span></p>';
        expect(applyCustomFontToHtml(untouched, 'Roboto')).toBe(untouched);
    });

    it('applies custom font via garamond carrier and dispatches change event', async () => {
        jest.useFakeTimers();
        const dispatchEvent = jest.fn();
        const editor = {
            value: '<p>Hello</p>',
            focus: jest.fn(),
            setFormat: jest.fn(() => {
                editor.value = '<p><span style="font-family: garamond;">Hello</span></p>';
            }),
            dispatchEvent
        };

        await applyEditorFormat(editor, 'font', `${CUSTOM_PREFIX}Roboto`, null);

        expect(editor.setFormat).toHaveBeenCalledWith({ font: 'garamond' });
        expect(editor.value).toBe('<p><span style="font-family: &quot;Roboto&quot;, sans-serif;">Hello</span></p>');
        expect(dispatchEvent).toHaveBeenCalledTimes(1);
        expect(dispatchEvent.mock.calls[0][0].type).toBe('change');
        expect(dispatchEvent.mock.calls[0][0].detail).toEqual({ value: editor.value });
    });

    it('extracts unique custom family names while skipping generic and system fonts', () => {
        const html = [
            '<p style="font-family: &quot;Roboto&quot;, sans-serif;">1</p>',
            '<span style="font-family: \'Merriweather\', serif;">2</span>',
            '<span style="font-family: &quot;Roboto&quot;, sans-serif;">3</span>',
            '<span style="font-family: courier, monospace;">4</span>',
            '<span style="font-family: Verdana, sans-serif;">5</span>',
            '<span style="font-family: \'Times New Roman\', serif;">6</span>',
            '<span style="font-family: \'Noto Sans Devanagari\', sans-serif;">7</span>',
            '<span style="font-family: garamond;">8</span>',
            '<span style="font-family: tahoma;">9</span>'
        ].join('');

        expect(usedFamilies(html)).toEqual(['Roboto', 'Merriweather']);
        expect(usedFamilies('')).toEqual([]);
        expect(usedFamilies(null)).toEqual([]);
    });
});
