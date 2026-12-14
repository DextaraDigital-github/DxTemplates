import { LightningElement, api, wire } from 'lwc';
import getActiveCurrencies from '@salesforce/apex/DxCurrencyController.getActiveCurrencies';
import {
    CURRENCY_CATALOG,
    buildOrgActiveEntries,
    displayNameForIso,
    filterCurrencyCatalog,
    formatCurrencyTooltip,
    getCommonCatalogEntries
} from './currencyCatalog';

const DEFAULT_COLS = 4;
const SEARCH_COLS = 2;

export default class DxCurrencyPicker extends LightningElement {
    @api disabled = false;

    _isOpen = false;
    searchQuery = '';
    activeIndex = 0;
    currencyContext = { isMultiCurrency: false, currencies: [] };
    _shouldFocusSearch = false;
    _pendingFocusTileIndex = null;
    _ignoreNextClick = false;
    _returnFocusEl = null;
    _popoverStyle = '';

    @wire(getActiveCurrencies)
    wiredCurrencies({ data, error }) {
        if (data) {
            this.currencyContext = {
                isMultiCurrency: Boolean(data.isMultiCurrency),
                currencies: Array.isArray(data.currencies) ? data.currencies : []
            };
        } else if (error) {
            this.currencyContext = { isMultiCurrency: false, currencies: [] };
        }
    }

    connectedCallback() {
        this._onWindowClick = event => {
            if (!this._isOpen) {
                return;
            }
            if (this._ignoreNextClick) {
                this._ignoreNextClick = false;
                return;
            }
            const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
            const host = this.template && this.template.host;
            const inside = Boolean(host) && path.includes(host);
            if (!inside) {
                this.close('outside');
            }
        };
        window.addEventListener('click', this._onWindowClick);
    }

    disconnectedCallback() {
        if (this._onWindowClick) {
            window.removeEventListener('click', this._onWindowClick);
        }
    }

    renderedCallback() {
        if (!this._isOpen) {
            return;
        }
        if (this._shouldFocusSearch) {
            this._shouldFocusSearch = false;
            const searchInput = this.template.querySelector('.search-input');
            if (searchInput && typeof searchInput.focus === 'function') {
                searchInput.focus();
            }
        }
        if (this._pendingFocusTileIndex !== null) {
            const idx = this._pendingFocusTileIndex;
            this._pendingFocusTileIndex = null;
            const tileBtn = this.template.querySelector(`.symbol-tile[data-tile-index="${idx}"]`);
            if (tileBtn && typeof tileBtn.focus === 'function') {
                tileBtn.focus();
            }
        }
    }

    @api
    get isOpen() {
        return this._isOpen;
    }

    @api
    open(anchorElement) {
        if (this.disabled) {
            return;
        }
        const active = (this.template && this.template.activeElement) || document.activeElement;
        this._returnFocusEl = anchorElement && typeof anchorElement.focus === 'function' ? anchorElement : active;
        this._popoverStyle = this.computePopoverStyle(anchorElement);
        this._isOpen = true;
        this.searchQuery = '';
        this.activeIndex = 0;
        this._shouldFocusSearch = true;
        this._pendingFocusTileIndex = null;
        this._ignoreNextClick = true;
        // a macrotask, not a microtask: in a browser microtasks run between listeners, before the opening click reaches window
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        setTimeout(() => {
            this._ignoreNextClick = false;
        }, 0);
    }

    @api
    close(reason = 'programmatic') {
        if (!this._isOpen) {
            return;
        }
        this._isOpen = false;
        this._shouldFocusSearch = false;
        this._pendingFocusTileIndex = null;
        this._popoverStyle = '';
        if (reason === 'escape' && this._returnFocusEl && typeof this._returnFocusEl.focus === 'function') {
            this._returnFocusEl.focus();
        }
        this.dispatchEvent(new CustomEvent('close', { detail: { reason } }));
    }

    computePopoverStyle(anchorElement) {
        if (!anchorElement || typeof anchorElement.getBoundingClientRect !== 'function') {
            return '';
        }
        const rect = anchorElement.getBoundingClientRect();
        if (!rect || (rect.width === 0 && rect.height === 0)) {
            return '';
        }
        const width = 340;
        const viewportW = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 1024;
        const viewportH = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 768;
        const left = Math.max(8, Math.min(rect.right - width, viewportW - width - 8));
        const maxTop = Math.max(8, viewportH - 360);
        const top = Math.max(8, Math.min(rect.bottom + 4, maxTop));
        return `position: fixed; top: ${Math.round(top)}px; left: ${Math.round(left)}px; right: auto; max-height: ${Math.round(viewportH - top - 8)}px;`;
    }

    get popoverStyle() {
        return this._popoverStyle;
    }

    get hasSearchQuery() {
        return Boolean(String(this.searchQuery || '').trim());
    }

    get orgActiveItems() {
        if (!this.currencyContext.isMultiCurrency) {
            return [];
        }
        return buildOrgActiveEntries(this.currencyContext.currencies);
    }

    buildTile({ key, entry, isoLabel, compactIso, isCorporate, flatIndex, gridRow, gridCol }) {
        const name = isCorporate || isoLabel === compactIso
            ? displayNameForIso(entry, compactIso)
            : entry.names[0];
        const title = formatCurrencyTooltip({
            name,
            isoLabel,
            codePoint: entry.codePoint,
            isCorporate
        });
        const active = flatIndex === this.activeIndex;
        return {
            key,
            symbol: entry.symbol,
            primaryIso: compactIso,
            compactIso,
            name,
            codePoint: entry.codePoint,
            isCorporate,
            matchLabel: `${isoLabel} · ${name}`,
            title,
            ariaLabel: `${name} (${isoLabel})`,
            flatIndex,
            gridRow,
            gridCol,
            tabIndex: active ? '0' : '-1',
            buttonClass: active ? 'symbol-tile is-active' : 'symbol-tile'
        };
    }

    get viewModel() {
        let flatIndex = 0;
        let globalRow = 0;
        const flatTiles = [];

        if (this.hasSearchQuery) {
            const matches = filterCurrencyCatalog(this.searchQuery);
            const searchTiles = matches.map((entry, idx) => {
                const col = idx % SEARCH_COLS;
                const row = Math.floor(idx / SEARCH_COLS);
                const isoLabel = entry.isoCodes.join(', ');
                const tile = this.buildTile({
                    key: `match:${entry.id}`,
                    entry,
                    isoLabel,
                    compactIso: entry.isoCodes[0],
                    isCorporate: false,
                    flatIndex: flatIndex++,
                    gridRow: row,
                    gridCol: col
                });
                flatTiles.push(tile);
                return tile;
            });
            return { groups: [], searchTiles, flatTiles };
        }

        const groups = [];
        const addGroup = (groupKey, heading, ariaLabel, rawItems) => {
            if (!rawItems.length) {
                return;
            }
            const tiles = rawItems.map((item, idx) => {
                const col = idx % DEFAULT_COLS;
                const rowInGroup = Math.floor(idx / DEFAULT_COLS);
                const tile = this.buildTile({
                    key: `${groupKey}:${item.keySuffix}`,
                    entry: item.entry,
                    isoLabel: item.isoLabel,
                    compactIso: item.compactIso,
                    isCorporate: Boolean(item.isCorporate),
                    flatIndex: flatIndex++,
                    gridRow: globalRow + rowInGroup,
                    gridCol: col
                });
                flatTiles.push(tile);
                return tile;
            });
            globalRow += Math.ceil(rawItems.length / DEFAULT_COLS);
            groups.push({ key: groupKey, heading, ariaLabel, tiles });
        };

        const orgItems = this.orgActiveItems;
        if (orgItems.length > 0) {
            addGroup(
                'org',
                'Org Active Currencies',
                'Org active currencies',
                orgItems.map(item => ({
                    keySuffix: item.isoCode,
                    entry: item.entry,
                    isoLabel: item.isoCode,
                    compactIso: item.isoCode,
                    isCorporate: item.isCorporate
                }))
            );
        }

        addGroup(
            'common',
            'Common Currencies',
            'Common currencies',
            getCommonCatalogEntries().map(item => ({
                keySuffix: item.isoCode,
                entry: item.entry,
                isoLabel: item.isoCode,
                compactIso: item.isoCode,
                isCorporate: false
            }))
        );

        addGroup(
            'all',
            `All Supported Symbols (${CURRENCY_CATALOG.length})`,
            'All supported symbols',
            CURRENCY_CATALOG.map(entry => ({
                keySuffix: entry.id,
                entry,
                isoLabel: entry.isoCodes.join(', '),
                compactIso: entry.isoCodes[0],
                isCorporate: false
            }))
        );

        return { groups, searchTiles: [], flatTiles };
    }

    get groups() {
        return this.viewModel.groups;
    }

    get searchTiles() {
        return this.viewModel.searchTiles;
    }

    get flatTiles() {
        return this.viewModel.flatTiles;
    }

    get matchCount() {
        return this.searchTiles.length;
    }

    get hasMatches() {
        return this.searchTiles.length > 0;
    }

    get activeTile() {
        const tiles = this.flatTiles;
        if (!tiles.length) {
            return null;
        }
        const idx = Math.max(0, Math.min(this.activeIndex, tiles.length - 1));
        return tiles[idx];
    }

    handleCloseClick() {
        this.close('button');
    }

    handleClearSearch() {
        this.searchQuery = '';
        this.activeIndex = 0;
        this._shouldFocusSearch = true;
    }

    handleSearchChange(event) {
        const value = event.detail && event.detail.value !== undefined
            ? event.detail.value
            : (event.target ? event.target.value : '');
        const nextQuery = value === undefined || value === null ? '' : String(value);
        if (nextQuery !== this.searchQuery) {
            this.searchQuery = nextQuery;
            this.activeIndex = 0;
        }
    }

    handleTileClick(event) {
        const idx = Number(event.currentTarget.dataset.tileIndex);
        const tile = this.flatTiles[idx];
        if (tile) {
            this.selectTile(tile);
        }
    }

    selectTile(tile) {
        if (this.disabled || !tile) {
            return;
        }
        this._isOpen = false;
        this._shouldFocusSearch = false;
        this._pendingFocusTileIndex = null;
        this._popoverStyle = '';
        this.dispatchEvent(new CustomEvent('select', {
            detail: {
                symbol: tile.symbol,
                isoCode: tile.primaryIso,
                name: tile.name,
                codePoint: tile.codePoint
            }
        }));
    }

    handleKeyDown(event) {
        const key = event.key;
        if (key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.close('escape');
            return;
        }

        const target = event.target;
        const isControlBtn = target && target.classList && (
            target.classList.contains('close-btn') || target.classList.contains('clear-search-btn')
        );
        if (key === 'Enter') {
            if (isControlBtn) {
                return;
            }
            const tile = this.activeTile;
            if (tile) {
                event.preventDefault();
                event.stopPropagation();
                this.selectTile(tile);
            }
            return;
        }

        if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(key)) {
            return;
        }

        const tiles = this.flatTiles;
        if (!tiles.length) {
            return;
        }

        const inSearch = target && target.classList && target.classList.contains('search-input');
        if (inSearch && (key === 'ArrowLeft' || key === 'ArrowRight') && this.hasSearchQuery) {
            return;
        }

        event.preventDefault();
        const currentIdx = Math.max(0, Math.min(this.activeIndex, tiles.length - 1));
        const currentTile = tiles[currentIdx];
        let nextIdx = currentIdx;

        if (key === 'ArrowRight') {
            nextIdx = Math.min(tiles.length - 1, currentIdx + 1);
        } else if (key === 'ArrowLeft') {
            nextIdx = Math.max(0, currentIdx - 1);
        } else if (key === 'ArrowDown') {
            const nextRowTiles = tiles.filter(t => t.gridRow === currentTile.gridRow + 1);
            if (nextRowTiles.length > 0) {
                const chosen = nextRowTiles[Math.min(currentTile.gridCol, nextRowTiles.length - 1)];
                nextIdx = chosen.flatIndex;
            } else if (inSearch && currentIdx < tiles.length - 1) {
                nextIdx = currentIdx + 1;
            }
        } else if (key === 'ArrowUp') {
            if (currentTile.gridRow === 0 && !inSearch) {
                this.activeIndex = 0;
                this._shouldFocusSearch = true;
                return;
            }
            const prevRowTiles = tiles.filter(t => t.gridRow === currentTile.gridRow - 1);
            if (prevRowTiles.length > 0) {
                const chosen = prevRowTiles[Math.min(currentTile.gridCol, prevRowTiles.length - 1)];
                nextIdx = chosen.flatIndex;
            }
        }

        this.activeIndex = nextIdx;
        this._pendingFocusTileIndex = nextIdx;
    }
}
