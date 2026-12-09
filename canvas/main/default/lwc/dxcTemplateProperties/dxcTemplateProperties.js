// PROOF OF CONCEPT (canvas/, never packaged): the template's own properties in a popup, the way the current designer's "Edit properties" does them:
// name and description are saved by the record form, the Apex class or autolaunched Flow that supplies values at generation by updateTemplateDetails
// (the designer clears a choice by sending a single space). A template that was active stays locked.
import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import updateTemplateDetails from '@salesforce/apex/SaveDocumentTemplate.updateTemplateDetails';
import { getClassNames, getFlowNames } from 'c/dxApexCache';

const CLEAR = ' ';
const optionsOf = byId => Object.keys(byId || {}).map(value => ({ label: byId[value], value }));
const reason = error => (error && error.body && error.body.message) || (error && error.message) || String(error);

export default class DxcTemplateProperties extends LightningModal {
    @api templateInfo; // id, name, relatedTo, active, previouslyActive, classId, flowId
    @api whenChanged; // function: something was saved, read the template again
    name = '';
    processType = 'none';
    classId;
    flowId;
    classOptions = [];
    flowOptions = [];
    error;
    busy = false;

    connectedCallback() {
        const t = this.templateInfo || {};
        this.name = t.name || '';
        this.classId = t.classId || undefined;
        this.flowId = t.flowId || undefined;
        this.processType = t.classId ? 'class' : t.flowId ? 'flow' : 'none';
        getClassNames().then(byId => {
            this.classOptions = optionsOf(byId);
        });
        getFlowNames().then(byId => {
            this.flowOptions = optionsOf(byId);
        });
    }

    get locked() {
        return !!(this.templateInfo.previouslyActive || this.templateInfo.active);
    }
    get lockedMessage() {
        const verb = this.templateInfo && this.templateInfo.active ? 'is' : 'was';
        return `This template ${verb} active, so it cannot be changed. Make a new version with Save as.`;
    }
    get editable() {
        return !this.locked;
    }
    get processOptions() {
        return [
            { label: 'None', value: 'none' },
            { label: 'Apex class', value: 'class' },
            { label: 'Flow', value: 'flow' }
        ];
    }
    get isClass() {
        return this.processType === 'class';
    }
    get isFlow() {
        return this.processType === 'flow';
    }

    get nameLength() {
        return String(this.name || '').length;
    }

    handleName(event) {
        this.name = event.detail.value ?? '';
        // a red 'Complete this field' stays until the field is checked again, so check it once there is text
        if (this.name.trim() && event.target && typeof event.target.reportValidity === 'function') {
            event.target.reportValidity();
        }
        this.error = undefined;
    }
    handleProcessType(event) {
        this.processType = event.detail.value;
    }
    handleClass(event) {
        this.classId = event.detail.value;
    }
    handleFlow(event) {
        this.flowId = event.detail.value;
    }

    // what is to be saved: only the chosen kind keeps a value, the other one is cleared
    get chosen() {
        return {
            classId: this.isClass ? this.classId : undefined,
            flowId: this.isFlow ? this.flowId : undefined
        };
    }
    get processChanged() {
        const was = { classId: this.templateInfo.classId || undefined, flowId: this.templateInfo.flowId || undefined };
        return was.classId !== this.chosen.classId || was.flowId !== this.chosen.flowId;
    }

    // an emptied name renamed the template to its record id
    handleSubmit(event) {
        event.preventDefault();
        const rawName = String(this.name || '');
        if (!rawName.trim()) {
            this.error = 'Enter a template name.';
            return;
        }
        if (rawName.length > 80) {
            this.error = 'Template name must be 80 characters or fewer.';
            return;
        }
        this.error = undefined;
        const fields = { ...(event.detail && event.detail.fields ? event.detail.fields : {}), Name: rawName };
        const form = this.template.querySelector('lightning-record-edit-form');
        if (form && typeof form.submit === 'function') {
            form.submit(fields);
        }
    }

    async handleSuccess() {
        this.busy = true;
        this.error = undefined;
        try {
            if (this.processChanged) {
                const now = this.chosen;
                await updateTemplateDetails({ templateData: { classId: now.classId || CLEAR, flowId: now.flowId || CLEAR }, idval: this.templateInfo.id });
            }
            if (this.whenChanged) {
                this.whenChanged();
            }
            this.close();
        } catch (e) {
            this.error = reason(e);
        } finally {
            this.busy = false;
        }
    }
    handleError(event) {
        this.error = reason(event.detail);
    }
    handleClose() {
        this.close();
    }
}
