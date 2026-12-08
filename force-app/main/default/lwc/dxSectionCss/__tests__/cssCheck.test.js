import { addExample, asLines, asStyle, checkCss } from '../cssCheck';

// stands in for the browser: a few known style names and values
const KNOWN = ['color', 'background-color', 'border', 'padding', 'box-shadow', 'font-family', 'display'];
const supports = (property, value) => KNOWN.includes(property) && value !== 'reddish';
const check = text => checkCss(text, supports);

describe('custom CSS check', () => {
    it('accepts ordinary styles, with or without the last semicolon', () => {
        expect(check('color: red;\nborder: 1px solid #666;\npadding: 10px')).toEqual({ errors: [], warnings: [] });
        expect(check('')).toEqual({ errors: [], warnings: [] });
    });

    it.each([
        ['border 2px solid red;', 'a ":" is missing'],
        ['color: red\nbackground-color: blue;', 'a ";" is missing after "color"'],
        ['colr: red;', '"colr" is not a style name'],
        ['color: reddish;', 'not a valid value'],
        ['.box { color: red; }', 'without { }'],
        ['color: red; <b>', '< and >'],
        ['color: ;', 'has no value'],
        ["font-family: 'Arial;", 'not closed'],
        ['page-break-before: always;', 'New Page']
    ])('refuses %s', (text, message) => {
        expect(check(text).errors.join(' ')).toContain(message);
    });

    it('names the line of the mistake', () => {
        expect(check('color: red;\n\nborder 1px;').errors).toEqual(['Line 3: a ":" is missing in "border 1px"']);
    });

    it('warns about styles the PDF leaves out, without refusing them', () => {
        const result = check('box-shadow: 2px 2px #999;\ncolor: rgba(0,0,0,0.5);\nfont-family: Verdana;\ndisplay: flex;');
        expect(result.errors).toEqual([]);
        expect(result.warnings).toHaveLength(4);
        expect(check('font-family: Verdana, sans-serif;').warnings).toEqual([]);
    });

    it('stores one line without double quotes and shows it one per line again', () => {
        const stored = asStyle('color: red;\nfont-family: "Times New Roman", serif');
        expect(stored).toBe("color: red; font-family: 'Times New Roman', serif;");
        expect(asLines(stored)).toBe("color: red;\nfont-family: 'Times New Roman', serif;");
    });

    it('adds an example once, replacing an earlier value of the same property', () => {
        const once = addExample('color: red;', 'padding: 10px;');
        expect(once).toBe('color: red;\npadding: 10px;');
        expect(addExample(once, 'padding: 10px;')).toBe(once);
        expect(addExample(once, 'color: #1f4e79;')).toBe('padding: 10px;\ncolor: #1f4e79;');
    });
});
