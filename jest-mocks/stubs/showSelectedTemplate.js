// Stand-in for c/dxShowSelectedTemplate in the tests of the runtime panel: it says at once that its template is loaded
// and records the page properties it was asked to generate with.
import { LightningElement, api } from 'lwc';

export default class ShowSelectedTemplateStub extends LightningElement {
    @api templateId;
    @api templateName;
    @api objectRecordId;
    @api objectName;
    @api pageProperties;

    @api handlePDF() {
        globalThis.dxStubGenerated.push({ templateId: this.templateId, pageProperties: this.pageProperties });
    }

    connectedCallback() {
        this.dispatchEvent(new CustomEvent('showgenerate', { bubbles: true, composed: true, detail: 'loaded' }));
    }
}
globalThis.dxStubGenerated = globalThis.dxStubGenerated || [];
