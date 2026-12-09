// "New template" dialog opened from the canvas top bar: name, the object the template is for and an optional description. It creates an empty first
// version (a draft) and tells the canvas which template was made through a function property (a popup cannot send events to its opener).
import { api, wire } from 'lwc';
import LightningModal from 'lightning/modal';
import getRelatedToChoices from '@salesforce/apex/DxcCanvasController.getRelatedToChoices';
import createTemplate from '@salesforce/apex/DxcCanvasController.createTemplate';

export default class DxcTemplateNew extends LightningModal {
    @api whenCreated; // function: (templateId) after the template was created

    name = '';
    relatedTo = '';
    description = '';
    options = [];
    error;
    busy = false;

    @wire(getRelatedToChoices)
    wiredChoices({ data, error }) {
        if (error) {
            // eslint-disable-next-line no-console
            console.error('[DxTemplates] dxcTemplateNew | load object choices failed', JSON.stringify(error));
            this.error = `The object list could not be loaded. ${(error.body && error.body.message) || ''}`.trim();
        }
        if (data) {
            this.options = data.map(c => ({ value: c.value, label: c.label }));
        }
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
        this.error = undefined; // the message was about what is being corrected now
    }
    handleRelated(event) {
        this.relatedTo = event.detail.value;
        this.error = undefined;
    }
    handleDescription(event) {
        this.description = event.detail.value;
    }
    handleCancel() {
        this.close();
    }

    async handleCreate() {
        this.error = undefined;
        const rawName = String(this.name || '');
        if (!rawName.trim()) {
            this.error = 'Enter a template name.';
            return;
        }
        if (rawName.length > 80) {
            this.error = 'Template name must be 80 characters or fewer.';
            return;
        }
        if (!this.relatedTo) {
            this.error = 'Choose the object the template is for.';
            return;
        }
        this.busy = true;
        try {
            const id = await createTemplate({ name: this.name, relatedTo: this.relatedTo, description: this.description });
            this.close();
            if (typeof this.whenCreated === 'function') {
                this.whenCreated(id);
            }
        } catch (e) {
            this.error = (e && e.body && e.body.message) || (e && e.message) || 'The template could not be created.';
        } finally {
            this.busy = false;
        }
    }
}
