import { api, LightningElement } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import LightningConfirm from 'lightning/confirm';
import listFonts from '@salesforce/apex/DxFontController.listFonts';
import saveFont from '@salesforce/apex/DxFontController.saveFont';
import deleteFont from '@salesforce/apex/DxFontController.deleteFont';
import getFontUsage from '@salesforce/apex/DxFontController.getFontUsage';
import getFeatures from '@salesforce/apex/DxAdminController.getFeatures';
import { readFontInfo } from './fontReader';
import { previewFacesOf } from './fontSources';

const MAX_FONT_BYTES = 2621440;
const BYTES_PER_MB = 1048576;
const CHUNK_SIZE = 0x8000;

const reason = (error, fallback) => (error && error.body && error.body.message) || (error && error.message) || fallback;

function formatMb(bytes) {
    return `${(Number(bytes || 0) / BYTES_PER_MB).toFixed(1)} MB`;
}

function formatShortDate(value) {
    if (!value) {
        return '';
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return '';
    }
    return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
        const slice = bytes.subarray(i, i + CHUNK_SIZE);
        binary += String.fromCharCode.apply(null, slice);
    }
    return btoa(binary);
}

function readAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('The selected file could not be read.'));
        reader.readAsArrayBuffer(file);
    });
}

const templatesLabel = count => `${count} template${count === 1 ? '' : 's'}`;
const usageKey = name => String(name || '').toLowerCase();

async function fetchUsage() {
    const result = await getFontUsage();
    const families = (result && result.families) || [];
    return {
        complete: Boolean(result && result.complete),
        byFamily: new Map(families.map(item => [usageKey(item.familyName), item]))
    };
}

export default class DxcFontLibrary extends LightningElement {
    // when set, a Back button is shown and the host listens for the back event
    @api closable = false;
    // when set, upload and remove confirmation stay inline (no second modal)
    @api inline = false;
    @api backLabel = 'Back';
    @api backTooltip = 'Back to the start screen';
    handleBack = () => this.dispatchEvent(new CustomEvent('back'));
    families = [];
    // undefined while counting, null when the count failed
    usage;
    loading = true;
    busy = false;
    error;
    pendingRemove;

    uploadOpen = false;
    saving = false;
    selectedFileName = '';
    selectedFileSize = 0;
    selectedBuffer;
    fontInfo;
    // the chosen file, for the preview before it is added
    uploadPreviewFaces;
    readError;
    saveError;
    licenceConfirmed = false;
    _focusPending = false;

    // upload is for DxTemplates administrators; the server refuses everyone else
    canUpload = true;
    async checkAccess() {
        try {
            const features = await getFeatures();
            this.canUpload = !features || features.isAdmin !== false;
        } catch (e) {
            this.canUpload = true; // unknown: leave the button, the server still checks
        }
    }

    connectedCallback() {
        this.checkAccess();
        this.loadFonts();
    }

    renderedCallback() {
        if (this._focusPending && this.uploadOpen) {
            this._focusPending = false;
            const input = this.template.querySelector('.file-input');
            if (input && typeof input.focus === 'function') {
                input.focus();
            }
        }
    }

    async loadFonts() {
        this.loading = true;
        this.error = undefined;
        try {
            const data = await listFonts();
            // built once per load, so the previews keep what they have loaded
            this.families = (Array.isArray(data) ? data : []).map(family => ({ ...family, previewFaces: previewFacesOf(family) }));
        } catch (err) {
            this.error = reason(err, 'Fonts could not be loaded.');
            this.families = [];
        } finally {
            this.loading = false;
        }
        await this.loadUsage();
    }

    async loadUsage() {
        this.usage = undefined;
        try {
            this.usage = await fetchUsage();
        } catch (err) {
            this.usage = null;
        }
    }

    usedByOf(familyName) {
        if (this.usage === undefined) {
            return { label: 'Checking...', title: '' };
        }
        const info = this.usage && this.usage.byFamily.get(usageKey(familyName));
        if (!info) {
            return { label: 'Unknown', title: '' };
        }
        const label = templatesLabel(Number(info.usedBy || 0));
        return {
            label: this.usage.complete ? label : `at least ${label}`,
            title: (info.templateNames || []).join(', ')
        };
    }

    get hasRows() {
        return this.rows.length > 0;
    }

    get cardClass() {
        return this.inline ? 'library-card library-card-inline' : 'library-card';
    }

    get showTitle() {
        return !this.inline;
    }

    get showListContent() {
        return !(this.inline && this.uploadOpen);
    }

    get showUploadBackdrop() {
        return !this.inline;
    }

    get uploadRole() {
        return this.inline ? 'region' : 'dialog';
    }

    get uploadAriaModal() {
        return this.inline ? undefined : 'true';
    }

    get uploadContainerClass() {
        return this.inline ? 'upload-inline' : 'slds-modal slds-fade-in-open';
    }

    get uploadDialogClass() {
        return this.inline ? 'upload-inline-container' : 'slds-modal__container';
    }

    get uploadHeaderClass() {
        return this.inline ? 'upload-inline-header' : 'slds-modal__header';
    }

    get uploadContentClass() {
        return this.inline ? 'upload-inline-content slds-is-relative' : 'slds-modal__content slds-p-around_medium slds-is-relative';
    }

    get uploadFooterClass() {
        return this.inline ? 'upload-inline-footer' : 'slds-modal__footer';
    }

    get rows() {
        return this.families.map(family => {
            const faces = Array.isArray(family.faces) ? family.faces : [];
            const firstFace = faces[0] || {};
            const uploadedDate = formatShortDate(firstFace.uploadedOn);
            const sourceLabel = family.source === 'Included'
                ? 'Included'
                : `Uploaded by ${firstFace.uploadedBy || 'Admin'}${uploadedDate ? `, ${uploadedDate}` : ''}`;
            const usedBy = this.usedByOf(family.familyName);
            const isWarn = family.status === 'noBoldItalic';
            return {
                ...family,
                facesLabel: faces.map(f => f.face).join(', '),
                sourceLabel,
                sizeLabel: formatMb(family.totalSize),
                usedByLabel: usedBy.label,
                usedByTitle: usedBy.title,
                statusLabel: isWarn ? 'no bold or italic' : 'ready',
                statusClass: isWarn ? 'pill pill-warn' : 'pill pill-ok'
            };
        });
    }

    get selectedFileSizeLabel() {
        return formatMb(this.selectedFileSize);
    }

    get embeddingRestricted() {
        return Boolean(this.fontInfo && this.fontInfo.embeddingAllowed === false);
    }

    get addDisabled() {
        return this.saving || !this.fontInfo || !this.licenceConfirmed || Boolean(this.readError);
    }

    handleOpenUpload = () => {
        this.pendingRemove = undefined;
        this.resetUploadState();
        this.uploadOpen = true;
        this._focusPending = true;
    };

    handleCloseUpload = () => {
        if (this.saving) {
            return;
        }
        this.uploadOpen = false;
        this.resetUploadState();
    };

    handleDialogKeydown(event) {
        if (event.key === 'Escape') {
            this.handleCloseUpload();
        }
    }

    resetUploadState() {
        this.selectedFileName = '';
        this.selectedFileSize = 0;
        this.selectedBuffer = undefined;
        this.fontInfo = undefined;
        this.uploadPreviewFaces = undefined;
        this.readError = undefined;
        this.saveError = undefined;
        this.licenceConfirmed = false;
    }

    async handleFileChange(event) {
        const files = event.detail && event.detail.files ? event.detail.files : event.target.files;
        const file = files && files[0];
        this.fontInfo = undefined;
        this.uploadPreviewFaces = undefined;
        this.readError = undefined;
        this.saveError = undefined;
        this.selectedBuffer = undefined;

        if (!file) {
            this.selectedFileName = '';
            this.selectedFileSize = 0;
            return;
        }

        this.selectedFileName = file.name;
        this.selectedFileSize = file.size;

        if (file.size > MAX_FONT_BYTES) {
            this.readError = 'This file is larger than 2.5 MB.';
            return;
        }

        try {
            const buffer = await readAsArrayBuffer(file);
            const parsed = readFontInfo(buffer);
            if (!parsed.ok) {
                this.readError = parsed.message;
                return;
            }
            this.selectedBuffer = buffer;
            this.fontInfo = parsed;
            this.uploadPreviewFaces = [{ face: parsed.face, buffer }];
        } catch (err) {
            this.readError = reason(err, 'The selected file could not be read.');
        }
    }

    handleLicenceChange(event) {
        this.licenceConfirmed = Boolean(event.detail ? event.detail.checked : event.target.checked);
    }

    async handleAddFont() {
        if (this.addDisabled || !this.selectedBuffer || !this.fontInfo) {
            return;
        }
        this.saving = true;
        this.saveError = undefined;
        try {
            const base64Data = arrayBufferToBase64(this.selectedBuffer);
            const metadataJson = JSON.stringify({
                family: this.fontInfo.cssFamily,
                typographicFamily: this.fontInfo.typographicFamily,
                subfamily: this.fontInfo.subfamily,
                face: this.fontInfo.face,
                weight: this.fontInfo.weight,
                isBold: this.fontInfo.isBold,
                isItalic: this.fontInfo.isItalic,
                embeddingAllowed: this.fontInfo.embeddingAllowed,
                licenceConfirmed: this.licenceConfirmed
            });
            await saveFont({
                fileName: this.selectedFileName,
                base64Data,
                metadataJson
            });
            this.uploadOpen = false;
            this.resetUploadState();
            this.dispatchEvent(new ShowToastEvent({
                title: 'Font added',
                variant: 'success'
            }));
            this.dispatchEvent(new CustomEvent('fontschange'));
            await this.loadFonts();
        } catch (err) {
            this.saveError = reason(err, 'The font could not be saved.');
        } finally {
            this.saving = false;
        }
    }

    // Why the family may not be removed now (checked again at the click), or nothing when no template uses it.
    async removalBlock(familyName) {
        try {
            this.usage = await fetchUsage();
        } catch (err) {
            return reason(err, 'Could not check which templates use this font, so it was not removed.');
        }
        const info = this.usage.byFamily.get(usageKey(familyName));
        const count = Number((info && info.usedBy) || 0);
        if (count > 0) {
            return `${familyName} cannot be removed. It is used by ${templatesLabel(count)}: ${(info.templateNames || []).join(', ')}.`;
        }
        if (!info || !this.usage.complete) {
            return `${familyName} cannot be removed: it could not be checked that no template uses it.`;
        }
        return undefined;
    }

    // Remove operates per family row and deletes all uploaded faces in that family sequentially.
    async handleRemove(event) {
        const familyName = event.currentTarget.dataset.family;
        const family = this.families.find(item => item.familyName === familyName);
        if (!family || !family.canRemove) {
            return;
        }
        const faces = Array.isArray(family.faces) ? family.faces : [];
        const label = faces.length === 1 ? `${family.familyName} - ${faces[0].face}` : family.familyName;
        this.busy = true;
        this.error = undefined;
        const blocked = await this.removalBlock(family.familyName);
        if (blocked) {
            this.error = blocked;
            this.busy = false;
            return;
        }
        if (this.inline) {
            this.pendingRemove = { familyName: family.familyName, label, faces };
            this.busy = false;
            return;
        }
        const confirmed = await LightningConfirm.open({
            message: `Remove the font ${label}? No template uses it.`,
            label: 'Remove font',
            theme: 'warning'
        });
        if (!confirmed) {
            this.busy = false;
            return;
        }

        await this.deleteFaces(faces);
    }

    handleCancelRemove = () => {
        this.pendingRemove = undefined;
    };

    async handleConfirmRemove() {
        const pending = this.pendingRemove;
        if (!pending) {
            return;
        }
        this.pendingRemove = undefined;
        this.busy = true;
        this.error = undefined;
        await this.deleteFaces(pending.faces);
    }

    async deleteFaces(faces) {
        try {
            for (const face of faces) {
                await deleteFont({ fontId: face.id });
            }
            this.dispatchEvent(new CustomEvent('fontschange'));
            await this.loadFonts();
        } catch (err) {
            this.error = reason(err, 'The font could not be removed.');
        } finally {
            this.busy = false;
        }
    }
}