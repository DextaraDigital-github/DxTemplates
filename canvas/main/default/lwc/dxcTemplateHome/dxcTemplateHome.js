import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import LightningConfirm from 'lightning/confirm';
import getCurrentTemplates from '@salesforce/apex/DxcCanvasController.getCurrentTemplates';
import getCanvas from '@salesforce/apex/DxcCanvasController.getCanvas';
import getRelatedToChoices from '@salesforce/apex/DxcCanvasController.getRelatedToChoices';
import deleteTemplate from '@salesforce/apex/SaveDocumentTemplate.deleteTemplate';
import exportData from '@salesforce/apex/TemplateMigration.exportData';
import importData from '@salesforce/apex/TemplateMigration.importData';
import DxcTemplateClone from 'c/dxcTemplateClone';

const reason = (error, fallback) => (error && error.body && error.body.message) || (error && error.message) || fallback;

export default class DxcTemplateHome extends LightningModal {
    @api whenOpen;
    @api whenDeleted;
    @api whenListed;

    templates = [];
    searchText = '';
    selectedObject = '';
    selectedIds = [];
    loading = true;
    busy = false;
    error;
    importSummaryLines = [];
    importWarnings = [];
    importedTemplate;

    connectedCallback() {
        this.refreshTemplates();
    }

    get objectOptions() {
        const objects = [...new Set(this.templates.map(template => template.relatedTo).filter(Boolean))].sort((a, b) => a.localeCompare(b));
        return [{ label: 'All objects', value: '' }, ...objects.map(value => ({ label: value, value }))];
    }

    get visibleTemplates() {
        const query = this.searchText.trim().toLowerCase();
        const newestVersions = {};
        this.templates.forEach(template => {
            const family = `${template.name || ''}|${template.relatedTo || ''}`.toLowerCase();
            newestVersions[family] = Math.max(newestVersions[family] || 0, template.versionNumber || 1);
        });
        const rows = this.templates.filter(template => {
            const matchesSearch = !query || `${template.name || ''} ${template.relatedTo || ''}`.toLowerCase().includes(query);
            return matchesSearch && (!this.selectedObject || template.relatedTo === this.selectedObject);
        });
        return rows
            .map(template => {
                const family = `${template.name || ''}|${template.relatedTo || ''}`.toLowerCase();
                return {
                    ...template,
                    selected: this.selectedIds.includes(template.id),
                    versionLabel: `v${template.versionNumber || 1}`,
                    statusLabel: template.active ? 'Active' : 'Draft',
                    statusClass: template.active ? 'status active' : 'status draft',
                    newest: (template.versionNumber || 1) === newestVersions[family],
                    deleteTitle: template.active ? 'Active templates cannot be deleted' : 'Delete template'
                };
            })
            .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')) || String(a.relatedTo || '').localeCompare(String(b.relatedTo || '')) || (b.versionNumber || 1) - (a.versionNumber || 1));
    }

    get hasTemplates() {
        return this.templates.length > 0;
    }
    get limitReached() {
        return this.templates.length >= 500;
    }
    get hasVisibleTemplates() {
        return this.visibleTemplates.length > 0;
    }
    get hasSelection() {
        return this.selectedIds.length > 0;
    }
    get hasImportSummary() {
        return this.importSummaryLines.length > 0;
    }
    get hasImportWarnings() {
        return this.importWarnings.length > 0;
    }
    get exportDisabled() {
        return this.busy || !this.hasSelection;
    }
    get importSummaryRows() {
        return this.importSummaryLines.map((text, index) => ({ key: `summary-${index}`, text }));
    }
    get importWarningRows() {
        return this.importWarnings.map((text, index) => ({ key: `warning-${index}`, text }));
    }

    async refreshTemplates() {
        this.loading = true;
        this.error = undefined;
        try {
            this.templates = await getCurrentTemplates();
            this.selectedIds = this.selectedIds.filter(id => this.templates.some(template => template.id === id));
            if (typeof this.whenListed === 'function') {
                this.whenListed(this.templates);
            }
        } catch (e) {
            this.error = reason(e, 'The template list could not be loaded.');
        } finally {
            this.loading = false;
        }
    }

    handleSearch(event) {
        this.searchText = (event.detail && event.detail.value !== undefined ? event.detail.value : event.target.value) || '';
    }
    handleObjectFilter(event) {
        this.selectedObject = event.detail.value;
    }
    handleSelection(event) {
        const id = event.target.dataset.id;
        const checked = event.detail.checked;
        this.selectedIds = checked ? [...new Set([...this.selectedIds, id])] : this.selectedIds.filter(selected => selected !== id);
    }
    handleClose() {
        this.close();
    }
    handleRowAction(event) {
        const id = event.currentTarget.dataset.id;
        const action = event.detail.value;
        if (action === 'open') {
            this.close();
            if (typeof this.whenOpen === 'function') {
                this.whenOpen(id);
            }
        } else if (action === 'duplicate') {
            this.duplicateTemplate(id);
        } else if (action === 'delete') {
            this.removeTemplate(id);
        }
    }

    async duplicateTemplate(id) {
        this.error = undefined;
        this.busy = true;
        try {
            const canvas = await getCanvas({ templateId: id });
            await DxcTemplateClone.open({
                size: 'medium',
                templateInfo: canvas.template,
                whenCreated: made => {
                    this.close();
                    if (typeof this.whenOpen === 'function') {
                        this.whenOpen(made.id);
                    }
                }
            });
        } catch (e) {
            this.error = reason(e, 'The template could not be duplicated.');
        } finally {
            this.busy = false;
        }
    }

    async removeTemplate(id) {
        const row = this.templates.find(template => template.id === id);
        if (!row || row.active) {
            return;
        }
        this.error = undefined;
        try {
            const confirmed = await LightningConfirm.open({
                message: `Delete "${row.name}" ${row.versionLabel}? This cannot be undone.`,
                label: 'Delete template',
                theme: 'warning'
            });
            if (!confirmed) {
                return;
            }
            this.busy = true;
            await deleteTemplate({ templateId: id });
            this.templates = this.templates.filter(template => template.id !== id);
            this.selectedIds = this.selectedIds.filter(selected => selected !== id);
            if (typeof this.whenDeleted === 'function') {
                this.whenDeleted(id);
            }
        } catch (e) {
            this.error = reason(e, 'The template could not be deleted.');
        } finally {
            this.busy = false;
        }
    }

    async handleExport() {
        this.error = undefined;
        this.busy = true;
        try {
            const result = await exportData({ templateIds: this.selectedIds });
            const formatted = JSON.stringify(JSON.parse(result), null, 2);
            const link = document.createElement('a');
            const url = URL.createObjectURL(new Blob([formatted], { type: 'application/json' }));
            link.href = url;
            const today = new Date();
            link.download = `ExportedTemplates_${today.getDate()}_${today.getMonth() + 1}_${today.getFullYear()}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (e) {
            this.error = reason(e, 'The export failed.');
        } finally {
            this.busy = false;
        }
    }

    handleImportClick() {
        this.error = undefined;
        this.template.querySelector('.import-file').click();
    }
    handleFileChange(event) {
        const file = event.target.files && event.target.files[0];
        event.target.value = '';
        if (!file) {
            return;
        }
        this.error = undefined;
        this.importSummaryLines = [];
        this.importWarnings = [];
        this.importedTemplate = undefined;
        const reader = new FileReader();
        reader.onload = () => this.importFile(String(reader.result || ''));
        reader.onerror = () => {
            this.error = 'The file could not be read. Please try again.';
        };
        reader.readAsText(file);
    }

    async importFile(fileContent) {
        let parsed;
        try {
            parsed = JSON.parse(fileContent);
        } catch (e) {
            this.error = 'Data is not in JSON format. Please try again';
            return;
        }
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.Templates)) {
            this.error = 'Data is not in JSON format or does not contain Templates. Please check the data and try again';
            return;
        }
        this.busy = true;
        this.error = undefined;
        try {
            const choices = await getRelatedToChoices();
            const allowedTypes = new Set(choices.map(option => option.value));
            const invalidType = parsed.Templates.find(template => !allowedTypes.has(template.DxCPQ__Related_To_Type__c));
            if (invalidType) {
                this.error = `${invalidType.Name} has the "Related to Type" value - ${invalidType.DxCPQ__Related_To_Type__c}. Please check if the value has been added in the picklist options.`;
                return;
            }
            const result = await importData({ fileContent: JSON.stringify(parsed) });
            const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
            this.importSummaryLines = [
                ...result.templates.map(created => `${created.name} (version ${created.version})`),
                [plural(result.sections, 'section'), plural(result.rules, 'rule'), plural(result.conditions, 'condition'), plural(result.clauses, 'clause'),
                    plural(result.translations, 'translation'), plural(result.files, 'file')].join(', ')
            ];
            this.importWarnings = result.warnings || [];
            this.importedTemplate = result.templates[0] || undefined;
            await this.refreshTemplates();
        } catch (e) {
            this.error = reason(e, 'The import failed and nothing was created. Please check the file and try again.');
        } finally {
            this.busy = false;
        }
    }
    handleOpenImported() {
        const id = this.importedTemplate && this.importedTemplate.id;
        if (id) {
            this.close();
            if (typeof this.whenOpen === 'function') {
                this.whenOpen(id);
            }
        }
    }
}
