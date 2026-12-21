// PROOF OF CONCEPT (canvas/, never packaged): "Save As" modal (new version or new template, sections copied by
// SaveDocumentTemplate.cloneDocumentTemplate) for the template on the canvas, reporting the created template through a function property.
import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import cloneDocumentTemplate from '@salesforce/apex/SaveDocumentTemplate.cloneDocumentTemplate';

export default class DxcTemplateClone extends LightningModal {
    @api templateInfo; // id, name, relatedTo, description, parentTemplateId, watermarkData, flowId, classId, pageProperties
    @api whenCreated; // function: { id, name, templateObj } of the new template

    cloneType = 'New_Version';
    name = '';
    relatedTo = '';
    description = '';
    saving = false;
    error;

    connectedCallback() {
        const t = this.templateInfo || {};
        this.name = t.name || '';
        this.relatedTo = t.relatedTo || '';
        this.description = t.description || '';
    }

    get newVersionVariant() {
        return this.isNewVersionSelected ? 'brand' : 'neutral';
    }
    get newTemplateVariant() {
        return this.isNewTemplateSelected ? 'brand' : 'neutral';
    }
    get isNewVersionSelected() {
        return this.cloneType === 'New_Version';
    }
    get isNewTemplateSelected() {
        return this.cloneType === 'New_Template';
    }
    get nameLength() {
        return String(this.name || '').length;
    }

    handleCloneTypeSelection(event) {
        const nextType = event.currentTarget.dataset.value || 'New_Version';
        this.cloneType = nextType;
        if (this.isNewVersionSelected && this.templateInfo) {
            this.name = this.templateInfo.name || '';
        }
        this.error = undefined;
    }
    handleName(event) {
        this.name = event.detail.value ?? '';
        // a red 'Complete this field' stays until the field is checked again, so check it once there is text
        if (this.name.trim() && event.target && typeof event.target.reportValidity === 'function') {
            event.target.reportValidity();
        }
        this.error = undefined;
    }
    handleDescription(event) {
        this.description = event.detail.value ?? '';
    }
    async handleSave() {
        if (this.saving) {
            return;
        }
        this.error = undefined;
        const t = this.templateInfo || {};
        const rawName = String(this.name || '');
        if (this.isNewTemplateSelected && !rawName.trim()) {
            this.error = 'Enter a template name.';
            return;
        }
        if (this.isNewTemplateSelected && rawName.length > 80) {
            this.error = 'Template name must be 80 characters or fewer.';
            return;
        }
        const finalName = this.isNewVersionSelected ? (t.name || rawName) : rawName;
        this.saving = true;
        const docTemp = {
            sobjectType: 'DxCPQ__Document_Template__c',
            Name: finalName,
            DxCPQ__Related_To_Type__c: t.relatedTo,
            DxCPQ__Description__c: this.description,
            DxCPQ__Parent_Template__c: this.isNewTemplateSelected ? null : (t.parentTemplateId || t.id),
            DxCPQ__Watermark_Data__c: t.watermarkData || null,
            DxCPQ__FlowId__c: t.flowId || null,
            DxCPQ__ClassId__c: t.classId || null,
            DxCPQ__PDF_Page_Properties__c: t.pageProperties || null
        };
        if (this.isNewTemplateSelected) {
            docTemp.DxCPQ__Version_Number__c = 1;
        }
        try {
            const result = await cloneDocumentTemplate({ docTemp, docTempId: t.id });
            if (result) {
                const detail = { id: result.Id, name: result.Name, templateObj: result };
                this.close();
                if (this.whenCreated) {
                    this.whenCreated(detail);
                }
            } else {
                this.error = 'The copy could not be saved. The reason is in the Transaction Log.';
            }
        } catch (e) {
            this.error = (e && e.body && e.body.message) || (e && e.message) || 'The copy could not be saved.';
        } finally {
            this.saving = false;
        }
    }
    handleClose() {
        this.close();
    }
}
