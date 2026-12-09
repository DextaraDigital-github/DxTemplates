import { LightningElement, api } from 'lwc';

export default class TemplateDesignerCMPStub extends LightningElement {
    @api recordId;
    @api relatedtoTypeObjName;
    @api isSaved;

    @api resetallvaluesonAllcmp() {}
    @api handleConnectedCallback() {}
    @api passingObject() {}
}
