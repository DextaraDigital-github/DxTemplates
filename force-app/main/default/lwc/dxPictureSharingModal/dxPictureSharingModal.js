import { api } from 'lwc';
import LightningModal from 'lightning/modal';
import { NavigationMixin } from 'lightning/navigation';
import DOCUMENT_TEMPLATE from '@salesforce/schema/Document_Template__c';

const OPTIONS = [
    { label: 'Everyone who can use this template, including portal users', value: 'ALL' },
    { label: 'Internal users who can use this template', value: 'INTERNAL' },
    { label: 'Do not change', value: 'NONE' }
];
const ACCESS = {
    ALL: 'Everyone using the template',
    INTERNAL: 'Internal users using the template',
    NONE: 'Not shared with the template'
};

export default class DxPictureSharingModal extends NavigationMixin(LightningModal) {
    @api templateId;
    @api templateName;
    @api pictures = [];

    options = OPTIONS;
    audience = 'ALL';
    overrides = {};
    templateUrl;

    connectedCallback() {
        this[NavigationMixin.GenerateUrl]({
            type: 'standard__recordPage',
            attributes: { recordId: this.templateId, objectApiName: DOCUMENT_TEMPLATE.objectApiName, actionName: 'view' }
        }).then(url => {
            this.templateUrl = url;
        });
    }

    get heading() {
        return this.templateName ? `Activate "${this.templateName}"` : 'Activate template';
    }

    get rows() {
        return this.pictures.map((picture, index) => {
            const ready = picture.canShare && picture.access === 'ALL';
            return {
                key: picture.documentId || `unreachable-${index}`,
                documentId: picture.documentId,
                name: picture.canShare ? picture.name : 'Picture you cannot open',
                places: (picture.places || []).join(', '),
                thumbnail: picture.canShare
                    ? `/sfc/servlet.shepherd/version/renditionDownload?rendition=THUMB120BY90&versionId=${picture.versionId}`
                    : undefined,
                access: picture.canShare ? ACCESS[picture.access] : 'Unknown',
                ready,
                unreachable: !picture.canShare,
                choosable: picture.canShare && !ready,
                value: this.overrides[picture.documentId] || this.audience
            };
        });
    }

    // the pictures whose access would really change
    get choices() {
        return this.rows
            .filter(row => row.choosable && row.value !== 'NONE')
            .filter(row => !(row.value === 'INTERNAL' && row.access === ACCESS.INTERNAL))
            .map(row => ({ documentId: row.documentId, audience: row.value }));
    }

    get unreachableCount() {
        return this.pictures.filter(picture => !picture.canShare).length;
    }

    get includesPortal() {
        return this.choices.some(choice => choice.audience === 'ALL');
    }

    get confirmLabel() {
        const count = this.choices.length;
        if (!count) {
            return 'Activate';
        }
        return `Share ${count} ${count === 1 ? 'picture' : 'pictures'} and activate`;
    }

    handleAudience(event) {
        this.audience = event.detail.value;
        this.overrides = {};
    }

    handleOverride(event) {
        this.overrides = { ...this.overrides, [event.target.dataset.id]: event.detail.value };
    }

    // the standard previewer, which has its own Share button
    handlePreview(event) {
        event.preventDefault();
        const documentId = event.target.dataset.id;
        this[NavigationMixin.Navigate]({
            type: 'standard__namedPage',
            attributes: { pageName: 'filePreview' },
            state: { recordIds: documentId, selectedRecordId: documentId }
        });
    }

    handleCancel() {
        this.close();
    }

    handleSkip() {
        this.close({ choices: [], skipped: true });
    }

    handleConfirm() {
        this.close({ choices: this.choices, skipped: false });
    }
}
