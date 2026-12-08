import rte_tbl from '@salesforce/resourceUrl/rte_tbl';
import { logError } from 'c/dxError';
import { api, LightningElement, track } from 'lwc';
import {loadStyle } from 'lightning/platformResourceLoader';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import dexcpqcartstylesCSS from '@salesforce/resourceUrl/dexcpqcartstyles';
import pdfObjectdetails from '@salesforce/apex/PdfDisplay.getObjectDetails';
import saveAsRecordAttachment from '@salesforce/apex/DisplayPDFController.savePDFtoQuote';
import { PAGE_SIZE_OPTIONS, resolvePageSize, resolvePageOrientation } from './pageOptions';

export default class DxtemplateSelectorCmp extends LightningElement {

    @api recordId;
    @api objectLabel;
    @api objectApiName;
    @api defaultTemplateName;
    @api defaultPageSize;
    @api defaultPageOrientation;

    @track modifiedPDFName;
    @track pageSize = 'A4';
    @track showSendEmailModal = false;
    @track pageOrientation = 'Portrait';
    @track saveRecordToAttachmentLabel;
    @track pageSizeOptions = PAGE_SIZE_OPTIONS;
    @track  pageOrientationOptions = [
        { label: 'Portrait', value: 'Portrait' },
        { label: 'Landscape', value: 'Landscape' }
    ];
  
    downloadURL;
    recordName = '';
    pdfdocumentid;
    showModal=true;
    isLoaded=false;
    selectedTemplateId;    
    showTemplate=false;
    templateWhereClause2;
    showPreviewButton=false;
    showGenerateButton=false;
    showSaveAttachmentButton=false;
    showTemplateSelectionHolder=true;
    templateWhereClause="IsActive__c = true";
    pageProperties = {'pageSize' : 'A4','pageOrientation' : 'Portrait'};
    // Experience Cloud record pages pass the record id but may leave the object name empty: it is then read from the record.
    recordObjectName;

    get targetObject() {
        return this.objectApiName || this.recordObjectName;
    }

    get showTemplateSearch() {
        return this.showTemplateSelectionHolder && !!this.targetObject;
    }

    setTemplateFilter() {
        this.templateWhereClause2 = ` Related_To_Type__c = '${this.targetObject}'`;
    }

    handlePdfModeSelection(event) {
        this.pageSize = (event.target.label === 'Page Size') ? event.target.value : this.pageSize;
        this.pageOrientation = (event.target.label === 'Page Orientation') ? event.target.value : this.pageOrientation;
        this.pageProperties.pageSize = this.pageSize;
        this.pageProperties.pageOrientation = this.pageOrientation;
    }

    connectedCallbackHandler() {
        this.pageSize = resolvePageSize(this.defaultPageSize);
        this.pageOrientation = resolvePageOrientation(this.defaultPageOrientation);
        this.pageProperties.pageSize = this.pageSize;
        this.pageProperties.pageOrientation = this.pageOrientation;
        this.saveRecordToAttachmentLabel = `Save as Attachment`;
        this.setTemplateFilter();
        this.selectedTemplateId=undefined;
        this.showTemplate=false;
        this.showPreviewButton =false;
        this.showSaveAttachmentButton=false;
        this.showGenerateButton=false;
        this.template.addEventListener('showgenerate', this.handleGeneration.bind(this));
        pdfObjectdetails({recordId : this.recordId})
        .then(data =>{
            this.recordName = data.recordName;
            this.recordObjectName = data.objectName;
            this.setTemplateFilter();
            let dateKey = new Date().toLocaleString().split(', ');
            this.modifiedPDFName = this.recordName + '-' + dateKey[0].replaceAll('/','') + '-' + dateKey[1].split(' ')[0].replaceAll(':','');    
        })
        .catch(error =>{
            console.log('error');
        });
    }

    handleGeneration(event){
        this.showGenerateButton = true;
    }

    connectedCallback() {
        this.connectedCallbackHandler();
        window.clearTimeout(this.delayTimeout);
        this.delayTimeout = setTimeout(() => {}, 0);
    }

    selectItemEventHandler(event){
        this.selectedTemplateId = event.detail.selectedRecord.recordId;
        if(this.selectedTemplateId!=undefined){
            this.showTemplate=true;
            this.showTemplateSelectionHolder=true;
        }
    }

    updateItemEventHandler(event){
        this.showTemplate=false;
        this.showPreviewButton =false;
        this.showGenerateButton=false;
        this.selectedTemplateId=undefined;
        this.showSaveAttachmentButton=false;
        this.pageOrientation = 'Portrait';
        this.pageSize = 'A4';
        this.pageProperties.pageSize = this.pageSize;
        this.pageProperties.pageOrientation = this.pageOrientation;

        let dateKey = new Date().toLocaleString().split(', ');
        this.modifiedPDFName = this.recordName + '-' + dateKey[0].replaceAll('/','') + '-' + dateKey[1].split(' ')[0].replaceAll(':','');    
    }

    closeModal(){
        this.showModal=false;
    }

    handlePDF() {
        this.isLoaded=true;    
        this.template.querySelector('c-dx-show-selected-template').pageProperties = this.pageProperties;     
        this.template.querySelector('c-dx-show-selected-template').handlePDF();
    }

    handlepdfgeneration(event) {
        this.isLoaded=false;
        this.showGenerateButton = false;
        this.showPreviewButton = true;
        this.showSaveAttachmentButton =true;
        this.downloadURL=event.detail.downloadURL;
        this.pdfdocumentid=event.detail.attachmentid;
    }   

    // The PDF could not be made (a very large document, a server error): the spinner must not stay on for ever.
    handlepdfgenerationfailed() {
        this.isLoaded=false;
    }

    previewPDF() {
        this.pageSize = 'A4';
        this.pageOrientation = 'Portrait';
        window.open(this.downloadURL, "_blank");
    }

    saveRecordToAttachment() {
        this.modifiedPDFName = (this.modifiedPDFName==" " || this.modifiedPDFName==null || this.modifiedPDFName.split(' ').length-1 == this.modifiedPDFName.length) ? this.recordId : this.modifiedPDFName;
        saveAsRecordAttachment({documentid : this.pdfdocumentid, quoteId:this.recordId, pdfName:this.modifiedPDFName})
        .then((result) => {            
            this.downloadURL = `/servlet/servlet.FileDownload?file=${result}`;
            this.dispatchEvent(new ShowToastEvent({ title: 'Success', message: `PDF saved as an Attachment successfully.`, variant: 'success'}));
            this.showSaveAttachmentButton =false;     
        })
        .catch((error) => {
            this.dispatchEvent(new ShowToastEvent({ title: 'Error', message: `PDF couldn't be saved as an Attachment, Please contact System Administrator.`, variant: 'error'}));
            logError('dxtemplateSelectorCmp', 'save PDF as attachment', error, { recordId: this.recordId, documentId: this.pdfdocumentid });
        });
    }

    handlePDFRename(event){
        this.modifiedPDFName = event.detail.value;
    }

    renderedCallback() {
        Promise.all([ loadStyle(this, rte_tbl + '/rte_tbl1.css'), loadStyle( this, dexcpqcartstylesCSS )])
        .then(() => { console.log( ''); })
        .catch(error => { console.log( error.body.message ); });
    }
}