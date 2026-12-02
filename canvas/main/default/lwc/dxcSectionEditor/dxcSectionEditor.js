// PROOF OF CONCEPT (canvas/, never packaged): a popup that hosts the EXISTING section editors for one section, the way templateDesignerCMP does:
// the same properties, the same calls to load a section, the same events back, so everything the editors do (rich text, tables, related lists with
// filters, visibility rules, headers, footers, clauses) is there and saves through the same Apex. The canvas is told when something was saved
// (a function property: a popup cannot send events to its opener in the browser).
import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import { getPDFLinks } from 'c/dxApexCache';

export default class DxcSectionEditor extends LightningModal {
    @api templateInfo; // the template as the canvas has it: id, name, relatedTo, active, versionNumber, previouslyActive, parentTemplateId
    @api section; // { id, type, name, sequence } of a saved section, or undefined for a new one
    @api newType; // for a new section: Context, Clause, Table, Related Objects, Header or Footer
    @api position; // for a new section: its place in the template (the editors save it as Sequence__c)
    @api whenChanged; // function: something was saved or deleted, read the template again
    pdfLinks;
    savedId;
    dirty = false;
    askDiscard = false;
    started = false;

    connectedCallback() {
        getPDFLinks()
            .then(links => {
                this.pdfLinks = links;
            })
            .catch(() => {
                this.pdfLinks = [];
            });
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
    get isRelated() {
        return this.type === 'Related Objects';
    }
    get isHeader() {
        return this.type === 'Header';
    }
    get isFooter() {
        return this.type === 'Footer';
    }
    get heading() {
        return this.section ? `Edit "${this.section.name}" (${this.type})` : `New ${this.type} section`;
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
            DxCPQ__Parent_Template__c: t.parentTemplateId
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
        this.notify();
    }
    handleDeleted() {
        this.notify();
        this.close();
    }
    handleDataSaved(event) {
        this.dirty = event.detail === false;
    }
    notify() {
        if (this.whenChanged) {
            this.whenChanged();
        }
    }

    // ----- leaving -----
    handleClose() {
        if (this.dirty && !this.askDiscard) {
            this.askDiscard = true;
            return;
        }
        this.close();
    }
    handleKeep() {
        this.askDiscard = false;
    }
    handleDiscard() {
        this.close();
    }
}
