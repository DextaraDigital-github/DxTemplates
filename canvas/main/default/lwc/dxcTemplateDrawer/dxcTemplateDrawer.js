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
                rowClass: current ? 'row current' : 'row',
                title: `${template.name} (v${template.versionNumber || 1}, ${template.active ? 'Active' : 'Draft'}) · ${template.relatedTo || ''}`,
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
        return this.busy || !this.currentId;
    }
    get exportTooltip() {
        return this.currentId ? 'Export the template shown now as a file' : 'Open a template to export it';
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
    handleFull = () => this.dispatchEvent(new CustomEvent('full'));
    handleRow(event) {
        this.dispatchEvent(new CustomEvent('select', { detail: { id: event.currentTarget.dataset.id } }));
    }
    handleOpenImported = () => {
        if (this.importedTemplate) {
            this.dispatchEvent(new CustomEvent('select', { detail: { id: this.importedTemplate.id } }));
        }
    };

    handleExport = async () => {
        if (!this.currentId) {
            return;
        }
        this.error = undefined;
        this.busy = true;
        try {
            await exportTemplates([this.currentId]);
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
