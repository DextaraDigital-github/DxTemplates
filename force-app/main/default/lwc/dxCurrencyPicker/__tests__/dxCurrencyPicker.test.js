import { createElement } from 'lwc';
import DxCurrencyPicker from 'c/dxCurrencyPicker';
import getActiveCurrencies from '@salesforce/apex/DxCurrencyController.getActiveCurrencies';
import { CURRENCY_CATALOG, filterCurrencyCatalog } from '../currencyCatalog';

jest.mock(
    '@salesforce/apex/DxCurrencyController.getActiveCurrencies',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { __esModule: true, default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);

const flush = async () => {
    for (let i = 0; i < 10; i++) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
    }
};

function mountPicker(props = {}) {
    const el = createElement('c-dx-currency-picker', { is: DxCurrencyPicker });
    Object.assign(el, props);
    document.body.appendChild(el);
    return el;
}

describe('currencyCatalog', () => {
    it('only includes built-in PDF symbols, plain ASCII Latin text, and DisplayPDFController.buildCurrencyFontMap code points', () => {
        const builtIn = new Set([0x0024, 0x00a2, 0x00a3, 0x00a5, 0x20ac]);
        const extraFonts = new Set([0x058f, 0x060b, 0x09f2, 0x09f3, 0x0e3f, 0x17db, 0xfdfc]);
        const ids = new Set();

        for (const entry of CURRENCY_CATALOG) {
            expect(ids.has(entry.id)).toBe(false);
            ids.add(entry.id);

            if (entry.codePoint === null) {
                expect(/^[\x20-\x7e]+$/.test(entry.symbol)).toBe(true);
            } else {
                const cp = entry.symbol.codePointAt(0);
                expect(entry.codePoint).toBe(`U+${cp.toString(16).toUpperCase().padStart(4, '0')}`);
                const inCurrencyBlock = cp >= 0x20a0 && cp <= 0x20c0;
                expect(builtIn.has(cp) || inCurrencyBlock || extraFonts.has(cp)).toBe(true);
            }
        }
    });

    it('matches by symbol, ISO code, name, keyword, and hex code point', () => {
        expect(filterCurrencyCatalog('₹').some(e => e.symbol === '₹')).toBe(true);
        expect(filterCurrencyCatalog('inr').some(e => e.symbol === '₹')).toBe(true);
        expect(filterCurrencyCatalog('Indian Rupee').some(e => e.symbol === '₹')).toBe(true);
        expect(filterCurrencyCatalog('india').some(e => e.symbol === '₹')).toBe(true);
        expect(filterCurrencyCatalog('20b9').some(e => e.symbol === '₹')).toBe(true);
        expect(filterCurrencyCatalog('U+20B9').some(e => e.symbol === '₹')).toBe(true);
        expect(filterCurrencyCatalog('nonexistent-xyz')).toHaveLength(0);
    });
});

describe('c-dx-currency-picker', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('hides Org Active Currencies in single-currency orgs and renders Common and All Supported groups', async () => {
        const el = mountPicker();
        getActiveCurrencies.emit({ isMultiCurrency: false, currencies: [] });
        el.open();
        await flush();

        const dialog = el.shadowRoot.querySelector('[role="dialog"]');
        expect(dialog).not.toBeNull();
        expect(dialog.getAttribute('aria-label')).toBe('Insert currency symbol');

        const headings = [...el.shadowRoot.querySelectorAll('.group-heading')].map(h => h.textContent);
        expect(headings).toEqual([
            'Common Currencies',
            `All Supported Symbols (${CURRENCY_CATALOG.length})`
        ]);
    });

    it('shows Org Active Currencies first in multi-currency orgs with corporate badge and tooltip', async () => {
        const el = mountPicker();
        getActiveCurrencies.emit({
            isMultiCurrency: true,
            currencies: [
                { isoCode: 'INR', isCorporate: true },
                { isoCode: 'EUR', isCorporate: false },
                { isoCode: 'CHF', isCorporate: false }
            ]
        });
        el.open();
        await flush();

        const orgGroup = el.shadowRoot.querySelector('[role="group"][aria-label="Org active currencies"]');
        expect(orgGroup).not.toBeNull();
        const orgTiles = [...orgGroup.querySelectorAll('.symbol-tile')];
        expect(orgTiles).toHaveLength(3);
        expect(orgTiles[0].dataset.iso).toBe('INR');
        expect(orgTiles[0].dataset.symbol).toBe('₹');
        expect(orgTiles[0].title).toBe('Indian Rupee (INR) — Org corporate currency — U+20B9');
        expect(orgTiles[0].getAttribute('aria-label')).toBe('Indian Rupee (INR)');
        expect(orgTiles[0].querySelector('.corp-dot')).not.toBeNull();

        expect(orgTiles[1].title).toBe('Euro (EUR) — U+20AC');
        expect(orgTiles[2].dataset.symbol).toBe('Fr');
        expect(orgTiles[2].title).toBe('Swiss Franc (CHF)');
    });

    it('filters symbols across search fields, shows empty state, and clears search', async () => {
        const el = mountPicker();
        getActiveCurrencies.emit({ isMultiCurrency: false, currencies: [] });
        el.open();
        await flush();

        const search = el.shadowRoot.querySelector('.search-input');
        search.value = 'rupee';
        search.dispatchEvent(new CustomEvent('change', { detail: { value: 'rupee' } }));
        await flush();

        const heading = el.shadowRoot.querySelector('.group-heading').textContent;
        expect(heading).toMatch(/^Matching Symbols \(/);
        const tiles = [...el.shadowRoot.querySelectorAll('.symbol-tile')];
        expect(tiles.map(t => t.dataset.symbol)).toContain('₹');
        expect(tiles.map(t => t.dataset.symbol)).toContain('₨');

        search.value = 'zzzz-none';
        search.dispatchEvent(new CustomEvent('change', { detail: { value: 'zzzz-none' } }));
        await flush();
        expect(el.shadowRoot.querySelector('.empty-state').textContent).toContain('No matching currency symbols');

        const clearBtn = el.shadowRoot.querySelector('button[title="Clear search"]');
        clearBtn.click();
        await flush();
        expect(el.shadowRoot.querySelector('.search-input').value).toBe('');
        expect(el.shadowRoot.querySelectorAll('.group-heading')).toHaveLength(2);
    });

    it('navigates with arrow keys, inserts on Enter, and closes on Escape restoring focus', async () => {
        const anchor = document.createElement('button');
        anchor.type = 'button';
        anchor.focus = jest.fn();
        document.body.appendChild(anchor);

        const el = mountPicker();
        getActiveCurrencies.emit({ isMultiCurrency: false, currencies: [] });
        const selected = [];
        const closed = [];
        el.addEventListener('select', e => selected.push(e.detail));
        el.addEventListener('close', e => closed.push(e.detail));

        el.open(anchor);
        await flush();

        const search = el.shadowRoot.querySelector('.search-input');
        search.value = 'inr';
        search.dispatchEvent(new CustomEvent('change', { detail: { value: 'inr' } }));
        await flush();

        // Enter in search inserts first match (₹)
        search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await flush();
        expect(selected).toHaveLength(1);
        expect(selected[0].symbol).toBe('₹');
        expect(el.isOpen).toBe(false);

        // Reopen and use arrows to move to another match before Enter
        el.open(anchor);
        await flush();
        const search2 = el.shadowRoot.querySelector('.search-input');
        search2.value = 'rupee';
        search2.dispatchEvent(new CustomEvent('change', { detail: { value: 'rupee' } }));
        await flush();

        search2.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        await flush();
        const secondRowTile = el.shadowRoot.querySelector('.symbol-tile.is-active');
        expect(secondRowTile.dataset.tileIndex).toBe('2');
        secondRowTile.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        await flush();
        const nextTile = el.shadowRoot.querySelector('.symbol-tile.is-active');
        expect(nextTile.dataset.tileIndex).toBe('3');
        const expectedSymbol = nextTile.dataset.symbol;

        nextTile.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await flush();
        expect(selected).toHaveLength(2);
        expect(selected[1].symbol).toBe(expectedSymbol);

        // Reopen and press Escape -> closes without selecting and restores focus
        el.open(anchor);
        await flush();
        el.shadowRoot.querySelector('[role="dialog"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flush();

        expect(el.isOpen).toBe(false);
        expect(selected).toHaveLength(2);
        expect(closed[closed.length - 1]).toEqual({ reason: 'escape' });
        expect(anchor.focus).toHaveBeenCalled();
    });

    it('closes on outside click and does not open when disabled', async () => {
        const el = mountPicker({ disabled: true });
        el.open();
        await flush();
        expect(el.isOpen).toBe(false);

        el.disabled = false;
        getActiveCurrencies.emit({ isMultiCurrency: false, currencies: [] });
        el.open();
        await flush();
        expect(el.isOpen).toBe(true);

        // Click inside should keep it open
        el.shadowRoot.querySelector('.popover-title').click();
        await flush();
        expect(el.isOpen).toBe(true);

        // Click outside closes it
        document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await flush();
        expect(el.isOpen).toBe(false);
    });
});

describe('search order', () => {
    it('offers the Indian Rupee first for "rupee"', () => {
        const { filterCurrencyCatalog } = require('../currencyCatalog');
        expect(filterCurrencyCatalog('rupee')[0].symbol).toBe('₹');
    });
});
