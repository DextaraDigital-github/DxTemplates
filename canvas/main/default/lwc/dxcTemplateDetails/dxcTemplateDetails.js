// Template details and settings dialog opened from the canvas top bar: read-only template summary, version switcher, and template-level actions.
import { api } from 'lwc';
import LightningModal from 'lightning/modal';

export default class DxcTemplateDetails extends LightningModal {
    @api templateInfo;
    @api versions = [];
    @api whenProperties;
    @api whenPageSettings;
    @api whenWatermark;
    @api whenClone;
    @api whenActivate;
    @api whenDelete;
    @api whenSelectVersion;

    confirmingDelete = false;

    get modalTitle() {
        return (this.templateInfo && this.templateInfo.name) || 'Template details';
    }
    get templateName() {
        return (this.templateInfo && this.templateInfo.name) || '';
    }
    get relatedTo() {
        return (this.templateInfo && this.templateInfo.relatedTo) || '';
    }
    get descriptionText() {
        return (this.templateInfo && this.templateInfo.description) || '—';
    }
    get versionText() {
        const num = this.templateInfo && this.templateInfo.versionNumber;
        return `v${num || 1}`;
    }
    get statusText() {
        return this.templateInfo && this.templateInfo.active ? 'Active' : 'Inactive';
    }
    get processTypeText() {
        return (this.templateInfo && this.templateInfo.processType) || 'None';
    }
    get apexClassText() {
        const t = this.templateInfo;
        return t && t.processType === 'Apex class' ? (t.processName || t.classId || 'None') : 'None';
    }
    get flowText() {
        const t = this.templateInfo;
        return t && t.processType === 'Flow' ? (t.processName || t.flowId || 'None') : 'None';
    }
    get watermarkText() {
        return this.templateInfo && this.templateInfo.hasWatermark ? 'Yes' : 'No';
    }
    get hasVersions() {
        return Array.isArray(this.versions) && this.versions.length > 0;
    }
    get activateLabel() {
        return this.templateInfo && this.templateInfo.active ? 'Deactivate' : 'Activate';
    }
    get deleteDisabled() {
        return !!(this.templateInfo && this.templateInfo.active);
    }

    handleVersion(event) {
        const id = event.currentTarget.dataset.id;
        if (this.whenSelectVersion) {
            this.whenSelectVersion(id);
        }
        this.close();
    }
    handleProperties() {
        if (this.whenProperties) {
            this.whenProperties();
        }
        this.close();
    }
    handlePageSettings() {
        if (this.whenPageSettings) {
            this.whenPageSettings();
        }
        this.close();
    }
    handleWatermark() {
        if (this.whenWatermark) {
            this.whenWatermark();
        }
        this.close();
    }
    handleClone() {
        if (this.whenClone) {
            this.whenClone();
        }
        this.close();
    }
    handleActivate() {
        if (this.whenActivate) {
            this.whenActivate();
        }
        this.close();
    }
    handleDelete() {
        this.confirmingDelete = true;
    }
    handleCancelDelete() {
        this.confirmingDelete = false;
    }
    handleConfirmDelete() {
        if (this.whenDelete) {
            this.whenDelete();
        }
        this.close();
    }
    handleClose() {
        this.close();
    }
}