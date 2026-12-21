import { LightningElement, api } from 'lwc';
import getCurrentTemplates from '@salesforce/apex/DxcCanvasController.getCurrentTemplates';
import { exportTemplates, importTemplates, readFileText } from 'c/dxcTemplateTransfer';

const reason = (error, fallback) => (error && error.body && error.body.message) || (error && error.message) || fallback;
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || '')) || (b.versionNumber || 1) - (a.versionNumber || 1);

const SORTS = [
    { value: 'name', label: 'Name A-Z' },
    { value: 'recent', label: 'Recently changed' },
    { value: 'object', label: 'Object' }
];
const FILTERS = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'draft', label: 'Draft' }
];

// The slide-in list of templates: find one (type to filter), sort, filter by status, create, import and export.
// It only reports what was chosen (events); the canvas does the loading, so its unsaved-changes question stays in one place.
// "15 Dec 2026 · Priya S." for the second line; the title carries the full date, time and name
function changedParts(template) {
    const d = template.lastModified ? new Date(template.lastModified) : undefined;
    if (!d || isNaN(d.getTime())) return { short: '', full: '' };
    const short = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    const who = template.lastModifiedBy || '';
    return { short: who ? short + ' · ' + who : short, full: 'Last changed ' + d.toLocaleString() + (who ? ' by ' + who : '') };
}

export default class DxcTemplateDrawer extends LightningElement {
    @api templates = [];
    @api currentId;
    @api top = '0px';
    @api docked = false; // shown beside the start screen: no dimming layer over the page

    _open = false;
    searchText = '';
    sortKey = 'name';
    statusFilter = 'all';
    sortMenuOpen = false;
    busy = false;
    error;
    importSummaryLines = [];
    importWarnings = [];
    importedTemplate;
    exportMode = false;
    selectedIds = []; // kept across search, sort and filter changes while choosing what to export

    @api
    get open() {
        return this._open;
    }
    set open(value) {
        const next = !!value;
        if (next && !this._open) {
            this.searchText = '';
            this.sortMenuOpen = false;
            this.error = undefined;
            this.importSummaryLines = [];
            this.importWarnings = [];
            this.importedTemplate = undefined;
        }
        if (!next) {
            this.exportMode = false;
            this.selectedIds = [];
        }
        this._open = next;
    }

    // the start screen's Import button uses the one import in this drawer
    @api
    startImport() {
        this.handleImportClick();
    }

    get hasTemplates() {
        return (this.templates || []).length > 0;
    }
    get rows() {
        const query = this.searchText.trim().toLowerCase();
        const list = (this.templates || []).filter(template => {
            const matches = !query || `${template.name || ''} ${template.relatedTo || ''}`.toLowerCase().includes(query);
            const status = this.statusFilter === 'all' || (this.statusFilter === 'active' ? template.active : !template.active);
            return matches && status;
        });
        if (this.sortKey === 'recent') {
            list.sort((a, b) => String(b.lastModified || '').localeCompare(String(a.lastModified || '')) || String(b.id).localeCompare(String(a.id)));
        } else if (this.sortKey === 'object') {
            list.sort((a, b) => String(a.relatedTo || '').localeCompare(String(b.relatedTo || '')) || byName(a, b));
        } else {
            list.sort(byName);
        }
        return list;
    }
    get items() {
        return this.rows.map(template => {
            const current = template.id === this.currentId;
            return {
                id: template.id,
                name: template.name,
                relatedTo: template.relatedTo,
                badge: `v${template.versionNumber || 1} ${template.active ? 'Active' : 'Draft'}`,
                badgeClass: template.active ? 'badge badge-active' : 'badge badge-draft',
                changedText: changedParts(template).short,
                rowClass: (current ? 'row current' : 'row') + (this.exportMode ? ' export-row' : ''),
                role: this.exportMode ? 'checkbox' : 'listitem',
                checked: this.selectedIds.includes(template.id) ? 'true' : 'false',
                isChecked: this.selectedIds.includes(template.id),
                title: `${template.name} (v${template.versionNumber || 1}, ${template.active ? 'Active' : 'Draft'}) · ${template.relatedTo || ''}${changedParts(template).full ? ' · ' + changedParts(template).full : ''}`,
                ariaCurrent: current ? 'true' : 'false'
            };
        });
    }
    get hasItems() {
        return this.rows.length > 0;
    }
    get countLabel() {
        const total = (this.templates || []).length;
        return `${this.rows.length} of ${total} template${total === 1 ? '' : 's'}`;
    }
    get filters() {
        return FILTERS.map(filter => ({
            ...filter,
            css: filter.value === this.statusFilter ? 'chip chip-on' : 'chip',
            pressed: filter.value === this.statusFilter ? 'true' : 'false'
        }));
    }
    get sorts() {
        return SORTS.map(sort => ({
            ...sort,
            css: sort.value === this.sortKey ? 'sort-item sort-on' : 'sort-item',
            checked: sort.value === this.sortKey ? 'true' : 'false'
        }));
    }
    get showScrim() {
        return !this.docked;
    }
    get drawerStyle() {
        return `top:${this.top};`;
    }
    get exportDisabled() {
        return this.busy || !this.hasTemplates || this.exportMode;
    }
    get exportTooltip() {
        return 'Choose templates to export';
    }
    get selectedCount() {
        return this.selectedIds.length;
    }
    get exportRunDisabled() {
        return this.busy || this.selectedIds.length === 0;
    }
    get exportRunLabel() {
        return `Export ${this.selectedIds.length} selected`;
    }
    get selectAllLabel() {
        return `Select all (${this.rows.length} shown)`;
    }
    get allShownSelected() {
        return this.rows.length > 0 && this.rows.every(template => this.selectedIds.includes(template.id));
    }
    get exportModeHint() {
        return 'Export mode: tick the templates to export. Clicking a row does not open it.';
    }
    get hasImportSummary() {
        return this.importSummaryLines.length > 0;
    }
    get importSummaryRows() {
        return this.importSummaryLines.map((text, index) => ({ key: `s${index}`, text }));
    }
    get importWarningRows() {
        return this.importWarnings.map((text, index) => ({ key: `w${index}`, text }));
    }
    get hasImportWarnings() {
        return this.importWarnings.length > 0;
    }

    handleSearch(event) {
        this.searchText = (event.detail && event.detail.value !== undefined ? event.detail.value : event.target.value) || '';
    }
    handleFilter(event) {
        this.statusFilter = event.currentTarget.dataset.value;
    }
    handleToggleSort = () => {
        this.sortMenuOpen = !this.sortMenuOpen;
    };
    handleSort(event) {
        this.sortKey = event.currentTarget.dataset.value;
        this.sortMenuOpen = false;
    }
    // a click anywhere in the drawer outside the sort menu closes the menu
    handleDrawerClick() {
        if (this.sortMenuOpen && !this._sortClick) {
            this.sortMenuOpen = false;
        }
        this._sortClick = false;
    }
    handleSortAreaClick() {
        this._sortClick = true;
    }
    handleClose = () => this.dispatchEvent(new CustomEvent('close'));
    handleNew = () => this.dispatchEvent(new CustomEvent('new'));
    handleFonts = () => this.dispatchEvent(new CustomEvent('fonts'));
    handleFull = () => this.dispatchEvent(new CustomEvent('full'));
    handleRow(event) {
        if (this.exportMode) {
            this.toggleSelected(event.currentTarget.dataset.id);
            return;
        }
        this.dispatchEvent(new CustomEvent('select', { detail: { id: event.currentTarget.dataset.id } }));
    }
    handleOpenImported = () => {
        if (this.importedTemplate) {
            this.dispatchEvent(new CustomEvent('select', { detail: { id: this.importedTemplate.id } }));
        }
    };

    toggleSelected(id) {
        this.selectedIds = this.selectedIds.includes(id) ? this.selectedIds.filter(x => x !== id) : [...this.selectedIds, id];
    }
    handleExport = () => {
        if (!this.hasTemplates) {
            return;
        }
        this.error = undefined;
        this.exportMode = true;
        this.sortMenuOpen = false;
        this.selectedIds = this.currentId && (this.templates || []).some(t => t.id === this.currentId) ? [this.currentId] : [];
    };
    handleExportCancel = () => {
        this.exportMode = false;
        this.selectedIds = [];
    };
    handleSelectAll(event) {
        const shown = this.rows.map(template => template.id);
        this.selectedIds = event.target.checked
            ? [...this.selectedIds, ...shown.filter(id => !this.selectedIds.includes(id))]
            : this.selectedIds.filter(id => !shown.includes(id));
    }
    // Esc leaves export mode first; the canvas then does not close the drawer on the same key press
    handleDrawerKeydown(event) {
        if (event.key === 'Escape' && this.exportMode) {
            event.stopPropagation();
            this.handleExportCancel();
        }
    }
    handleExportRun = async () => {
        if (this.selectedIds.length === 0) {
            return;
        }
        this.error = undefined;
        this.busy = true;
        try {
            await exportTemplates([...this.selectedIds]);
            this.exportMode = false;
            this.selectedIds = [];
        } catch (e) {
            this.error = reason(e, 'The export failed.');
        } finally {
            this.busy = false;
        }
    };
    handleImportClick = () => {
        this.error = undefined;
        this.template.querySelector('.import-file').click();
    };
    async handleFileChange(event) {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) {
            return;
        }
        this.error = undefined;
        this.importSummaryLines = [];
        this.importWarnings = [];
        this.importedTemplate = undefined;
        this.busy = true;
        try {
            const result = await importTemplates(await readFileText(file));
            this.importSummaryLines = result.summaryLines;
            this.importWarnings = result.warnings;
            this.importedTemplate = result.imported;
            const list = await getCurrentTemplates();
            this.dispatchEvent(new CustomEvent('listed', { detail: { templates: list } }));
        } catch (e) {
            this.error = reason(e, 'The import failed and nothing was created. Please check the file and try again.');
        } finally {
            this.busy = false;
        }
    }
}
