import rte_tbl from '@salesforce/resourceUrl/rte_tbl';
import FORM_FACTOR from '@salesforce/client/formFactor';
import { logError } from 'c/dxError';
import { api, LightningElement } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { loadStyle } from 'lightning/platformResourceLoader';
import dexcpqcartstylesCSS from '@salesforce/resourceUrl/dexcpqcartstyles';
import getRuntimeInfo from '@salesforce/apex/DxRuntimeController.getRuntimeInfo';
import saveDocument from '@salesforce/apex/DxRuntimeController.saveDocument';
import checkPreflight from '@salesforce/apex/DxPreflight.check';
import { summarize } from 'c/dxPreflightUtils';
import { resolvePageSize, resolvePageOrientation, PAGE_SIZE_OPTIONS, PAGE_ORIENTATION_OPTIONS } from './pageOptions';
import { buildDocumentName, pickInitialTemplate, readRecentTemplates, rememberTemplate, templateLabel } from './runtimeUtils';

const SEARCH_FROM = 9; // a search box is worth its space from this many templates
const MAX_CHIPS = 3;

// The panel that end users see on a record page, in the Salesforce mobile app and on an Experience Cloud site.
// Choose a template, press Generate, get the result (inline preview, download, saved to the record).
export default class DxtemplateSelectorCmp extends NavigationMixin(LightningElement) {

    @api recordId;
    @api objectLabel;
    @api objectApiName;
    // Admin choices from the page builder: a template to preselect, and (only when filled in) a paper size / orientation
    // that replaces the one of the template. Without them the template decides.
    @api defaultTemplateName;
    @api defaultPageSize;
    @api defaultPageOrientation;
    // Admin choices from the page builder: the title, and whether the user picks the paper size / orientation
    @api headerLabel;
    @api showPageSize = false;
    @api showPageOrientation = false;
    // what the user picked (empty until touched; then the admin default, else A4 / Portrait, applies)
    chosenPageSize;
    chosenPageOrientation;

    loading = true;
    loadError;
    templates = [];
    selectedTemplateId;
    search = '';
    documentName = '';
    nameEdited = false;
    recordName = '';
    // Admin settings (Dx_Runtime_Settings__c) as the server reports them
    saveAs = 'Attachment';
    autoSave = true;
    isSite = false;
    emailEnabled = false;
    // the compose window is open (in place of the result), and what was sent last
    composing = false;
    emailSent;
    serverObjectName;
    serverObjectLabel;

    showTemplate = false;
    templateReady = false;
    isGenerating = false;
    progressMessage = '';

    hasResult = false;
    downloadUrl;
    tempDocumentId;
    // idle | saving | saved | private | failed | ask
    saveState = 'idle';
    saveResult;
    // pre-flight check: asked once per template choice; never holds up Generate
    preflightResult;
    preflightLoading = false;
    preflightSeq = 0;
    stylesLoaded = false;
    remountTimer;
    waitTimer;

    connectedCallback() {
        // the hidden child says it has loaded the template content
        this.template.addEventListener('showgenerate', this.handleTemplateLoaded);
        this.loadPanel();
    }

    disconnectedCallback() {
        clearTimeout(this.remountTimer);
        clearTimeout(this.waitTimer);
    }

    renderedCallback() {
        if (this.stylesLoaded) {
            return;
        }
        this.stylesLoaded = true;
        Promise.all([loadStyle(this, rte_tbl + '/rte_tbl1.css'), loadStyle(this, dexcpqcartstylesCSS)]).catch(() => {});
    }

    // ---- opening ------------------------------------------------------------------------------------------------

    get targetObject() {
        return this.objectApiName || this.serverObjectName;
    }

    get panelObjectLabel() {
        return this.objectLabel || this.serverObjectLabel || 'this object';
    }

    reload() {
        this.loading = true;
        this.loadError = undefined;
        this.loadPanel();
    }

    // A quick action hands the record Id to the component a moment after it starts, so wait a little for it.
    loadPanel(attempt = 0) {
        if (!this.recordId) {
            if (attempt < 20) {
                clearTimeout(this.waitTimer);
                // eslint-disable-next-line @lwc/lwc/no-async-operation
                this.waitTimer = setTimeout(() => this.loadPanel(attempt + 1), 150);
                return;
            }
            this.loading = false;
            this.loadError = 'No record was given to this panel. Open it from a record.';
            return;
        }
        getRuntimeInfo({ recordId: this.recordId, objectApiName: this.objectApiName })
            .then(info => {
                this.serverObjectName = info.objectName;
                this.serverObjectLabel = info.objectLabel;
                this.recordName = info.recordName || '';
                this.saveAs = info.saveAs === 'File' ? 'File' : 'Attachment';
                this.autoSave = info.autoSave !== false;
                this.isSite = info.isSite === true;
                this.emailEnabled = info.emailEnabled === true;
                this.templates = info.templates || [];
                this.loading = false;
                const initial = pickInitialTemplate(this.templates, this.targetObject, this.defaultTemplateName);
                if (initial) {
                    this.chooseTemplate(initial);
                }
            })
            .catch(error => {
                this.loading = false;
                this.loadError = logError('dxtemplateSelectorCmp', 'open the panel', error, { recordId: this.recordId });
            });
    }

    // ---- state the page reads -----------------------------------------------------------------------------------

    get isMobile() {
        return FORM_FACTOR === 'Small';
    }

    // The mobile app cannot show a PDF inside the panel (and sites keep to plain links); desktop and sites preview inline.
    get showInlinePreview() {
        return !this.isMobile && !!this.previewUrl;
    }

    get cardClass() {
        return 'dx-card' + (this.isMobile ? ' dx-mobile' : '');
    }

    get isBusy() {
        return this.loading || this.isGenerating || this.isSaving;
    }

    get isSaving() {
        return this.saveState === 'saving';
    }

    get headerTitle() {
        if (this.composing) {
            return 'Email this document';
        }
        return this.hasResult && this.selectedTemplate ? this.selectedTemplate.name : String(this.headerLabel || '').trim() || 'Create a document';
    }

    get selectedTemplate() {
        return this.templates.find(t => t.id === this.selectedTemplateId);
    }

    get selectedTemplateName() {
        return this.selectedTemplate ? this.selectedTemplate.name : '';
    }

    get noTemplates() {
        return this.templates.length === 0;
    }

    get showSearch() {
        return this.templates.length >= SEARCH_FROM;
    }

    get templateOptions() {
        const wanted = (this.search || '').trim().toLowerCase();
        return this.templates
            .filter(t => !wanted || t.id === this.selectedTemplateId || t.name.toLowerCase().includes(wanted))
            .map(t => ({ label: templateLabel(t), value: t.id }));
    }

    get recentChips() {
        const ids = readRecentTemplates(this.targetObject);
        return ids
            .filter(id => id !== this.selectedTemplateId)
            .map(id => this.templates.find(t => t.id === id))
            .filter(t => !!t)
            .slice(0, MAX_CHIPS)
            .map(t => ({ id: t.id, name: t.name, title: 'Use ' + t.name }));
    }

    get hasRecent() {
        return this.recentChips.length > 0;
    }

    get generateLabel() {
        if (this.isGenerating) {
            return 'Generating…';
        }
        return summarize(this.preflightResult).count > 0 ? 'Generate anyway' : 'Generate';
    }

    get generateDisabled() {
        return !this.selectedTemplateId || !this.templateReady || this.isGenerating;
    }

    // ---- choosing -----------------------------------------------------------------------------------------------

    handleSearch(event) {
        this.search = event.detail.value;
    }

    handleTemplateChange(event) {
        this.chooseTemplate(event.detail.value);
    }

    handleChip(event) {
        this.chooseTemplate(event.currentTarget.dataset.id);
    }

    handleNameChange(event) {
        this.documentName = event.detail.value;
        this.nameEdited = true;
    }

    chooseTemplate(templateId) {
        if (!templateId || templateId === this.selectedTemplateId) {
            return;
        }
        this.selectedTemplateId = templateId;
        if (!this.nameEdited) {
            this.documentName = buildDocumentName(this.selectedTemplateName, this.recordName, new Date());
        }
        this.mountTemplate();
        this.runPreflight();
    }

    // What would be empty, skipped or missing in this document for this record. A failed check is silent.
    runPreflight() {
        const seq = ++this.preflightSeq;
        this.preflightResult = undefined;
        this.preflightLoading = true;
        checkPreflight({ templateId: this.selectedTemplateId, recordId: this.recordId, language: null })
            .then(result => {
                if (seq === this.preflightSeq) {
                    this.preflightResult = result;
                }
            })
            .catch(() => {})
            .then(() => {
                if (seq === this.preflightSeq) {
                    this.preflightLoading = false;
                }
            });
    }

    // The template content is loaded by a hidden child; a new template needs a new child.
    mountTemplate() {
        this.showTemplate = false;
        this.templateReady = false;
        clearTimeout(this.remountTimer);
        // eslint-disable-next-line @lwc/lwc/no-async-operation
        this.remountTimer = setTimeout(() => {
            this.showTemplate = true;
        }, 0);
    }

    // The hidden child tells that the template content is loaded (the event bubbles from the child).
    handleTemplateLoaded = () => {
        this.templateReady = true;
    };

    // ---- generating ---------------------------------------------------------------------------------------------

    get pageProperties() {
        // Only what the page builder explicitly sets; the template decides the rest.
        const props = {};
        if (this.showPageSize || String(this.defaultPageSize || '').trim()) {
            props.pageSize = this.pageSizeValue;
        }
        if (this.showPageOrientation || String(this.defaultPageOrientation || '').trim()) {
            props.pageOrientation = this.pageOrientationValue;
        }
        return props;
    }

    // ---- paper size and orientation pickers (shown only when the admin switches them on) -------------------------------

    get pageSizeValue() {
        return this.chosenPageSize || resolvePageSize(this.defaultPageSize);
    }

    get pageOrientationValue() {
        return this.chosenPageOrientation || resolvePageOrientation(this.defaultPageOrientation);
    }

    get pageSizeOptions() {
        return PAGE_SIZE_OPTIONS;
    }

    get pageOrientationOptions() {
        return PAGE_ORIENTATION_OPTIONS;
    }

    get showPagePickers() {
        return !!(this.showPageSize || this.showPageOrientation);
    }

    handlePageSizeChange(event) {
        this.chosenPageSize = event.detail.value;
    }

    handlePageOrientationChange(event) {
        this.chosenPageOrientation = event.detail.value;
    }

    handleGenerate() {
        const child = this.template.querySelector('c-dx-show-selected-template');
        if (!child || !this.templateReady) {
            return;
        }
        this.isGenerating = true;
        this.progressMessage = 'Generating your document…';
        child.pageProperties = this.pageProperties;
        child.handlePDF();
    }

    handlepdfgeneration(event) {
        this.isGenerating = false;
        this.downloadUrl = event.detail.downloadURL;
        this.tempDocumentId = event.detail.attachmentid;
        this.saveResult = undefined;
        this.hasResult = true;
        rememberTemplate(this.targetObject, this.selectedTemplateId);
        this.dispatchEvent(new CustomEvent('documentgenerated', {
            bubbles: true, composed: true,
            detail: { recordId: this.recordId, templateId: this.selectedTemplateId, templateName: this.selectedTemplateName, documentName: this.documentName }
        }));
        if (this.autoSave) {
            this.save();
        } else {
            this.saveState = 'ask';
        }
    }

    // The PDF could not be made (a very large document, a server error): the child already told the user.
    handlepdfgenerationfailed() {
        this.isGenerating = false;
    }

    handleGenerateAgain() {
        this.fullPageOpen = false;
        this.composing = false;
        this.emailSent = undefined;
        this.hasResult = false;
        this.saveState = 'idle';
        this.saveResult = undefined;
        this.downloadUrl = undefined;
        this.nameEdited = false;
        this.documentName = buildDocumentName(this.selectedTemplateName, this.recordName, new Date());
        this.mountTemplate();
        this.runPreflight();
    }

    // ---- email --------------------------------------------------------------------------------------------------

    // The saved PDF of this record: a File, or the classic Attachment. A File that could not be linked is not offered.
    get emailDocumentId() {
        const result = this.saveResult;
        if (this.saveState !== 'saved' || !result) {
            return undefined;
        }
        return result.savedAs === 'File' ? result.contentDocumentId : result.attachmentId;
    }

    get showEmailButton() {
        return this.emailEnabled && (!!this.emailDocumentId || this.saveState === 'ask');
    }

    get emailButtonLabel() {
        return this.emailSent ? 'Email again…' : 'Email…';
    }

    get showReadyBadge() {
        return this.hasResult && !this.composing;
    }

    get emailSentMessage() {
        return this.emailSent ? `Email sent to ${this.emailSent.recipients.join(', ')}` : '';
    }

    get emailSentDetail() {
        const saved = this.emailSent && this.emailSent.activitySaved ? "Saved in the record's activity. " : '';
        return `${saved}Delivery to the inbox is not confirmed by Salesforce.`;
    }

    get emailWarning() {
        return this.emailSent && this.emailSent.warning;
    }

    // With "ask before saving", Email saves first: only a document on the record can be sent.
    handleEmail() {
        const saving = this.saveState === 'ask' ? this.save() : Promise.resolve();
        return saving.then(() => {
            if (this.emailDocumentId) {
                this.fullPageOpen = false;
                this.composing = true;
            }
        });
    }

    handleEmailCancel() {
        this.composing = false;
    }

    handleEmailSent(event) {
        this.composing = false;
        this.emailSent = event.detail;
    }

    // ---- saving -------------------------------------------------------------------------------------------------

    handleSave() {
        this.save();
    }

    save() {
        this.saveState = 'saving';
        return saveDocument({
            documentid: this.tempDocumentId,
            recordId: this.recordId,
            pdfName: this.documentName,
            templateId: this.selectedTemplateId,
            language: null
        })
            .then(result => {
                this.saveResult = result;
                if (result.savedAs === 'Attachment' && result.attachmentId) {
                    // the classic save replaces the temporary attachment, so the links move to the saved one
                    this.downloadUrl = `/servlet/servlet.FileDownload?file=${result.attachmentId}`;
                }
                this.saveState = result.linked === false ? 'private' : 'saved';
                this.dispatchEvent(new CustomEvent('documentsaved', { bubbles: true, composed: true, detail: result }));
            })
            .catch(error => {
                this.saveState = 'failed';
                logError('dxtemplateSelectorCmp', 'save the document', error, { recordId: this.recordId, documentId: this.tempDocumentId });
            });
    }

    // ---- result -------------------------------------------------------------------------------------------------

    get previewUrl() {
        return this.downloadUrl;
    }

    get previewTitle() {
        return this.selectedTemplateName || 'Document preview';
    }

    get downloadName() {
        return (this.documentName || 'document') + '.pdf';
    }

    get fileSaved() {
        return !!(this.saveResult && this.saveResult.savedAs === 'File' && this.saveResult.contentDocumentId);
    }

    // Only the Salesforce mobile app opens the File viewer; sites keep to plain download links.
    get showViewDocument() {
        return this.isMobile && !this.isSite && this.fileSaved;
    }

    get showDownload() {
        return !!this.downloadUrl && !this.showViewDocument;
    }

    get downloadClass() {
        return 'slds-button dx-download dx-action ' + (this.showSaveButton ? 'slds-button_neutral' : 'slds-button_brand');
    }

    get showSaveButton() {
        return this.saveState === 'ask' || this.saveState === 'failed';
    }

    get saveButtonLabel() {
        return this.saveState === 'failed' ? 'Try saving again' : 'Save to record';
    }

    get saveMessage() {
        const name = this.saveResult ? this.saveResult.fileName : this.downloadName;
        switch (this.saveState) {
            case 'saving':
                return 'Saving to this record…';
            case 'saved':
                return this.fileSaved ? `Saved to this record's Files as ${name}` : `Saved to this record as ${name}`;
            case 'private':
                // site visitors may have no place to browse their own files, so point them at the download
                if (this.isSite) {
                    return 'We could not add the document to this record. A copy was saved as your own file. Download it to keep it.';
                }
                return 'Saved to your files, not linked to the record. You may not be allowed to add files to this record.';
            case 'failed':
                return 'We could not save the document to this record. You can still download it.';
            case 'ask':
                return 'The document is ready but not saved to the record yet.';
            default:
                return '';
        }
    }

    get saveNoteClass() {
        const kind = { saved: ' dx-note_ok', private: ' dx-note_warn', failed: ' dx-note_error', ask: ' dx-note_warn' }[this.saveState] || '';
        return 'dx-note' + kind;
    }

    // ---- big views of the document (desktop only; the mobile app uses View document) ---------------------------------

    fullPageOpen = false;

    handleOpenNewWindow() {
        if (this.previewUrl) {
            window.open(this.previewUrl, '_blank', 'noopener');
        }
    }

    handleOpenFullPage() {
        this.fullPageOpen = true;
    }

    handleCloseFullPage() {
        this.fullPageOpen = false;
    }

    handleViewDocument() {
        const id = this.saveResult && this.saveResult.contentDocumentId;
        if (!id) {
            return;
        }
        this[NavigationMixin.Navigate]({
            type: 'standard__namedPage',
            attributes: { pageName: 'filePreview' },
            state: { recordIds: id, selectedRecordId: id }
        });
    }
}
