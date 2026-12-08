// Checks the custom CSS of a section while it is typed. It goes into one style attribute, so only "property: value;" lines make sense.

export const EXAMPLES = [
    { label: 'Shaded box', line: 'background-color: #f2f2f2;' },
    { label: 'Border', line: 'border: 1px solid #666666;' },
    { label: 'Space inside', line: 'padding: 10px;' },
    { label: 'Centre the text', line: 'text-align: center;' },
    { label: 'Text colour', line: 'color: #1f4e79;' }
];

// valid in a browser, but the PDF engine leaves them out
const NOT_PRINTED = /^(box-shadow|text-shadow|transform|transition|animation.*|flex.*|grid.*|gap|justify-content|align-items|opacity|filter)$/;

const browserSupports = (property, value) => !window.CSS || !window.CSS.supports || window.CSS.supports(property, value);

// Splits at ";" outside quotes and brackets and remembers the line each piece starts on.
function declarations(text) {
    const found = [];
    let current = '';
    let line = 1;
    let startLine = 1;
    let quote = '';
    let depth = 0;
    const push = () => {
        if (current.trim()) {
            found.push({ text: current.trim(), line: startLine, open: !!quote || depth > 0 });
        }
        current = '';
    };
    for (const char of String(text || '')) {
        if (!current.trim() && char.trim()) {
            startLine = line;
        }
        if (char === '\n') {
            line += 1;
        }
        if (quote) {
            quote = char === quote ? '' : quote;
        } else if (char === '"' || char === "'") {
            quote = char;
        } else if (char === '(') {
            depth += 1;
        } else if (char === ')') {
            depth -= 1;
        } else if (char === ';' && depth <= 0) {
            push();
            continue;
        }
        current += char;
    }
    push();
    return found;
}

// saved CSS shown one declaration per line
export function asLines(css) {
    return declarations(css).map(d => `${d.text};`).join('\n');
}

// what is stored: one line, and no double quote because that would end the style attribute
export function asStyle(text) {
    return declarations(text).map(d => `${d.text.replace(/\s*\n\s*/g, ' ').replace(/"/g, "'")};`).join(' ');
}

// an example replaces the line that sets the same property, so clicking it twice adds nothing
export function addExample(text, example) {
    const property = example.split(':')[0];
    const kept = declarations(text)
        .filter(d => d.text.split(':')[0].trim().toLowerCase() !== property)
        .map(d => `${d.text};`);
    return [...kept, example].join('\n');
}

export function checkCss(text, supports = browserSupports) {
    const errors = [];
    const warnings = [];
    declarations(text).forEach(({ text: declaration, line, open }) => {
        const error = message => errors.push(`Line ${line}: ${message}`);
        const warn = message => warnings.push(`Line ${line}: ${message}`);
        const short = declaration.split('\n')[0].slice(0, 40);
        if (/[{}]/.test(declaration)) {
            return error('only styles go here, without { } or class names');
        }
        if (/[<>]/.test(declaration)) {
            return error('the signs < and > are not allowed');
        }
        if (open) {
            return error('a quote or a bracket is not closed');
        }
        const colon = declaration.indexOf(':');
        if (colon < 0) {
            return error(`a ":" is missing in "${short}"`);
        }
        const property = declaration.slice(0, colon).trim().toLowerCase();
        const value = declaration.slice(colon + 1).trim();
        if (!/^-?[a-z][a-z-]*$/.test(property)) {
            return error(`"${short}" does not start with a style name`);
        }
        if (!value) {
            return error(`"${property}" has no value`);
        }
        if (value.replace(/url\([^)]*\)|"[^"]*"|'[^']*'/gi, '').includes(':')) {
            return error(`a ";" is missing after "${property}"`);
        }
        if (property === 'page-break-before') {
            return error('use the New Page box for this');
        }
        if (!property.startsWith('-')) {
            if (!supports(property, 'inherit')) {
                return error(`"${property}" is not a style name, check the spelling`);
            }
            if (!supports(property, value.replace(/\s*!important$/i, ''))) {
                return error(`"${value}" is not a valid value for "${property}"`);
            }
        }
        if (NOT_PRINTED.test(property) || (property === 'display' && /flex|grid/i.test(value))) {
            warn(`"${property}" will not show in the PDF`);
        } else if (/\b(rgba|hsla)\(/i.test(value)) {
            warn('see-through colours are not printed, use a colour such as #f2f2f2');
        } else if (property === 'font-family' && !/\b(sans-serif|serif|monospace)\b/i.test(value)) {
            warn('end the font list with sans-serif, serif or monospace, other names may not print');
        }
        return undefined;
    });
    return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}
