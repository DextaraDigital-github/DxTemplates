const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.join(__dirname, '..', 'dxcTableEditor.css'), 'utf8');
const zOf = selector => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = css.match(new RegExp(escaped + '\\s*\\{[^}]*z-index:\\s*(\\d+)'));
    return match ? Number(match[1]) : undefined;
};

describe('table editor popover stacking (NB-TBL-006)', () => {
    it('keeps the open top bar above the formatting bar so the help popover is not covered', () => {
        expect(zOf('.meta-bar.meta-bar-raised')).toBeGreaterThan(zOf('.meta-bar-raised'));
    });

    it('keeps the click-away backdrop below the raised bars', () => {
        expect(zOf('.menu-backdrop')).toBe(40);
        expect(zOf('.meta-bar-raised')).toBe(45);
    });
});
