// PROOF OF CONCEPT (canvas/, never packaged): a popup that hosts the EXISTING "Save As" component (c-clone-document-cmp: new version or new template, sections
// copied by SaveDocumentTemplate.cloneDocumentTemplate) for the template on the canvas, and tells the canvas which template was made (a function
// property: a popup cannot send events to its opener in the browser).
import { api } from 'lwc';
import LightningModal from 'lightning/modal';

export default class DxcTemplateClone extends LightningModal {
    @api templateInfo; // id, relatedTo, pageProperties
    @api whenCreated; // function: { id, name, templateObj } of the new template

    handleCreated(event) {
        if (this.whenCreated) {
            this.whenCreated(event.detail);
        }
        this.close();
    }
    handleClose() {
        this.close();
    }
}
