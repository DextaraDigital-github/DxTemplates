// In-page section editor view (canvas/, never packaged) that hosts the EXISTING section editors in place of the page,
// reusing the same properties, load calls, and events back.
import { LightningElement, api } from 'lwc';
import { getPDFLinks } from 'c/dxApexCache';

export default class DxcSectionEditorView extends LightningElement {
    @api templateInfo; // the template as the canvas has it: id, name, relatedTo, active, versionNumber, previouslyActive, parentTemplateId
    @api position; // for a new section: its place in the template (the editors save it as Sequence__c)
    @api sections = [];
    @api useClassicTable = false;
    _section;
    _newType;
    _showClassicTable = false;
    pdfLinks;
    savedId;
    dirty = false;
    askDiscard = false;
    started = false;
    saving = false;

    @api
    get section() {
        return this._section;
    }
    set section(value) {
        if (value !== this._section) {
            this._section = value;
            this.resetEditorState();
        }
    }

    @api
    get newType() {
        return this._newType;
    }
    set newType(value) {
        if (value !== this._newType) {
            this._newType = value;
            this.resetEditorState();
        }
    }

    connectedCallback() {
        getPDFLinks()
            .then(links => {
                this.pdfLinks = links;
            })
            .catch(() => {
                this.pdfLinks = [];
            });
    }

    resetEditorState() {
        this.savedId = undefined;
        this.askDiscard = false;
        this.started = false;
        this.saving = false;
        this._showClassicTable = false;
        this.setDirty(false);
    }

    get type() {
        return this.section ? this.section.type : this.newType;
    }
    get isContent() {
        return this.type === 'Context' || this.type === 'Clause';
    }
    get isClause() {
        return this.type === 'Clause';
    }
    get isTable() {
        return this.type === 'Table';
    }
    get showClassicTable() {
        return Boolean(this.useClassicTable || this._showClassicTable);
    }
    get showNewTable() {
        return this.isTable && !this.showClassicTable;
    }
    get showClassicTableSwitch() {
        return this.isTable && !this.showClassicTable;
    }
    handleUseClassicTable() {
        this._showClassicTable = true;
        this.started = false;
    }
    get isRelated() {
        return this.type === 'Related Objects';
    }
    get isHeader() {
        return this.type === 'Header';
    }
    get isFooter() {
        return this.type === 'Footer';
    }
    get breadcrumb() {
        const templateName = (this.templateInfo && this.templateInfo.name) || '';
        const typeLabel = this.type === 'Context' ? 'Text' : this.type;
        return this.section ? `${templateName} > ${this.section.name} (${typeLabel})` : `${templateName} > New ${typeLabel} section`;
    }
    get sectionId() {
        return this.savedId || (this.section ? this.section.id : `${this.type === 'Related Objects' ? 'Related Objects' : this.type}NotSaved`);
    }
    get rowCount() {
        return this.section ? this.section.sequence : this.position;
    }
    get relatedTo() {
        return this.templateInfo.relatedTo;
    }
    get tableSections() {
        return (Array.isArray(this.sections) ? this.sections : []).filter(section => section && section.type === 'Table');
    }
    // the template as the editors know it (the field names of the designer)
    get record() {
        const t = this.templateInfo;
        return {
            Id: t.id,
            Name: t.name,
            DxCPQ__Related_To_Type__c: t.relatedTo,
            DxCPQ__IsActive__c: !!t.active,
            DxCPQ__Version_Number__c: t.versionNumber,
            // Not the real value on purpose: the text and table editors re-run their lock in every render when this is true, and that lock refreshes their own
            // state, so they would render forever and freeze the page. They are locked once by the call in renderedCallback instead.
            DxCPQ__Previously_Active__c: false,
            DxCPQ__Parent_Template__c: t.parentTemplateId,
            DxCPQ__PDF_Page_Properties__c: t.pageProperties,
            pageSize: t.pageSize,
            pageOrientation: t.pageOrientation
        };
    }

    renderedCallback() {
        const editor = this.template.querySelector('[data-editor]');
        if (this.started || !editor) {
            return;
        }
        this.started = true;
        const header = this.isHeader || this.isFooter;
        const editing = !!this.section;
        if (editing) {
            editor[header ? 'loadsectionvaluesforedit' : 'loadsectionsectionvaluesforedit'](this.section.id);
        } else if (header) {
            editor.loadsectionsvaluesforCreation();
        } else {
            editor.resetvaluesonchildcmp();
            if (this.isTable || this.isRelated) {
                editor.assignDocTempId(this.templateInfo.id);
            }
        }
        if ((this.templateInfo.active || this.templateInfo.previouslyActive) && editor.handleActivateTemplate) {
            editor.handleActivateTemplate(true, this.relatedTo);
        }
    }

    // ----- what the editors tell us -----
    handleSaved(event) {
        const detail = event.detail;
        this.savedId = (detail && detail.Id) || (typeof detail === 'string' ? detail : this.savedId);
        this.askDiscard = false;
        this.setDirty(false);
        this.dispatchEvent(new CustomEvent('sectionsaved', { detail: { savedId: this.savedId } }));
    }
    handleDeleted() {
        this.askDiscard = false;
        this.setDirty(false);
        this.dispatchEvent(new CustomEvent('sectiondeleted'));
    }
    handleDataSaved(event) {
        this.setDirty(event.detail === false);
    }
    setDirty(next) {
        if (this.dirty !== next) {
            this.dirty = next;
            this.dispatchEvent(new CustomEvent('dirtychange', { detail: this.dirty }));
        }
    }

    get saveDisabled() {
        return !!(this.templateInfo && (this.templateInfo.active || this.templateInfo.previouslyActive)) || this.saving;
    }

    async handleSave() {
        const editor = this.template.querySelector('[data-editor]');
        if (!editor || !editor.save || this.saveDisabled) {
            return;
        }
        this.saving = true;
        try {
            await editor.save();
        } finally {
            this.saving = false;
        }
    }

    // ----- leaving -----
    handleBack() {
        if (this.dirty && !this.askDiscard) {
            this.askDiscard = true;
            return;
        }
        this.dispatchEvent(new CustomEvent('back'));
    }
    handleKeep() {
        this.askDiscard = false;
    }
    handleDiscard() {
        this.askDiscard = false;
        this.setDirty(false);
        this.dispatchEvent(new CustomEvent('back'));
    }
}
