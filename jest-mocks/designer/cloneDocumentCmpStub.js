// Stand-in for c/cloneDocumentCmp (Save As: new version or new template). A test makes it report a clone with a "doccreated" event.
import { LightningElement, api } from 'lwc';

export default class CloneDocumentCmpStub extends LightningElement {
    @api recordId;
    @api objectApiName;
    @api parentTemplateRelatedToType;
    @api jsonstr;
}
