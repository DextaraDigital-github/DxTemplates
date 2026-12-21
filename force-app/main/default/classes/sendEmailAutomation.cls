/* 
* Class			    : sendEmailAutomation
* Developer			: Rahul Bejgam (ASE - Dextara)
* Created Date		: 08/03/2023
* Description		: This class renders the pdf from Document__c record content and generated the pdf version.
* Last Modified Date: 08/10/2023
*/
global class sendEmailAutomation implements Queueable,Database.AllowsCallouts{
   
    String attachmentName;
    Id attachmentParentId;
    String emailStructure;
    String attachmentOrientation;
    String attachmentPageSize;
    Boolean isSpecificToFox;
    String documentRecordInserted;
    private static Savepoint sp1;
    Map<string,Object> inputMap;
    public static Safely safe = new Safely();
    public class SafeClassException extends Exception {}

    /* Deprecated method - removed for Fox Specific Changes. */
    @deprecated
    global sendEmailAutomation(Id docInserted, String attachmentName, String emailStructure) {
    }

    /* Constructor used for the context of general Organizations. */
    @deprecated
    global sendEmailAutomation(Id docInserted, String attachmentName, Id attachmentParentId) { 
    }

    /* Constructor used for the context of general Organizations. */
    global sendEmailAutomation(Id docInserted, String attachmentName, Id attachmentParentId, String ignorethistext) { 
		this.documentRecordInserted = (String) docInserted;
        this.attachmentName = attachmentName;
        this.attachmentParentId = attachmentParentId;
        this.isSpecificToFox = false;
        this.emailStructure = null;
        this.attachmentOrientation = 'Portrait';
        this.attachmentPageSize = 'A4';
    }
    
    global sendEmailAutomation(Id docInserted, String attachmentName, Id attachmentParentId, String attachmentOrientation, String attachmentPageSize) { 
		this.documentRecordInserted = (String) docInserted;
        this.attachmentName = attachmentName;
        this.attachmentParentId = attachmentParentId;
        this.isSpecificToFox = false;
        this.emailStructure = null;
        this.attachmentOrientation = attachmentOrientation;
        this.attachmentPageSize = attachmentPageSize;
    }
    
    /* Constructor used for the context of FOX Organization. */
    global sendEmailAutomation(Id docInserted, String attachmentName, String emailStructure, Boolean isSpecificToFox) {
    }
    
    /* Constructor used for the context of FOX Organization. */
    global sendEmailAutomation(Id docInserted, String attachmentName, Boolean isSpecificToFox) {
    }

    // Constructor used for the context of FOX Organization. 
    global sendEmailAutomation(String methodName,Map<string,Object> inputMap) {
        this.inputMap = inputMap;
        this.isSpecificToFox = (boolean) (inputMap.containsKey('isSpecificToFox')?inputMap.get('isSpecificToFox'):false);
        this.documentRecordInserted = (String) (inputMap.containsKey('insertedDocumentId')?inputMap.get('insertedDocumentId'):null);
        this.attachmentName = (String) (inputMap.containsKey('documentNameAfterGeneration')?inputMap.get('documentNameAfterGeneration'):null);
        this.attachmentOrientation = (String) (inputMap.containsKey('orientation')?inputMap.get('orientation'):'Portrait');
        this.attachmentPageSize = (String) (inputMap.containsKey('pageSize')?inputMap.get('pageSize'):'A4');
        this.emailStructure = (String) (inputMap.containsKey('emailStructure')?inputMap.get('emailStructure'):null);
    }

    @TestVisible private static String handlerClassNameForTest;

    // Calls the class named in the custom metadata record DXTemplates_HandlerClass "HandlerClass", if there is one. A package has no
    // such record of its own: without it (or when its class is gone) the chain simply ends here.
    private static void callHandler(Map<String,Object> input) {
        String className = handlerClassNameForTest;
        if (className == null) {
            List<DXTemplates_HandlerClass__mdt> records = [SELECT HandlerClassName__c FROM DXTemplates_HandlerClass__mdt WHERE Label = 'HandlerClass' LIMIT 1];
            if (!records.isEmpty()) { className = records[0].HandlerClassName__c; }
        }
        if (String.isBlank(className)) { return; }
        Type handlerType = TypeLookup.forName(className, null);
        if (handlerType == null) {
            LogHandler.createLog((Id) null, 'sendEmailAutomation.callHandler()', 'The handler class ' + className + ' was not found.', 'The class named in the custom metadata record HandlerClass does not exist; the chain ends after the PDF was saved.', 'Information');
            return;
        }
        ((DXHandlerInterface) handlerType.newInstance()).execute(input);
    }

    private Integer chartRounds = 0;

    /* Pie and donut charts are images, and a PDF only shows an image saved by an earlier transaction. This job therefore saves
       them first and queues itself once more to render. Documents without such charts are rendered straight away. */
    private Boolean drawChartsFirst() {
        Integer handled = 0;
        try {
            // At most four drawing rounds: Developer and Trial orgs limit how long a chain of jobs may be.
            if (chartRounds < 4 && String.isNotBlank(documentRecordInserted)) {
                for (String documentId : documentRecordInserted.split(',')) {
                    PdfChartService.Result result = PdfChartService.drawCharts(documentId.trim());
                    handled += result.drawn + result.failed;
                    if (handled >= 6) { break; }   // about as many as one job should draw
                }
            }
        } catch (Exception ex) {
            // a chart problem never stops the PDF
            LogHandler.createLog((Id) null, 'sendEmailAutomation.drawChartsFirst()', 'Document Id- ' + documentRecordInserted, ex.getMessage(), 'Exception');
        }
        if (handled == 0) { return false; }
        chartRounds++;
        if (Test.isRunningTest()) { return false; }   // a test cannot chain jobs
        System.enqueueJob(this);
        return true;
    }

    private void removeChartImages() {
        if (chartRounds == 0) { return; }
        for (String documentId : documentRecordInserted.split(',')) {
            PdfChartService.removeImages(documentId.trim());
        }
    }

    // One File for the whole combined PDF, shown on every record that is in it. Viewers only (ShareType V), so that nobody who can
    // edit a record can change the PDF. A record that cannot take the File is logged; the others still get it.
    private void saveCombinedFile(Attachment pdf, List<String> recordIds) {
        ContentVersion version = new ContentVersion(VersionData = pdf.Body, PathOnClient = pdf.Name);
        Database.insert(version, AccessLevel.USER_MODE);
        if (recordIds == null || recordIds.isEmpty()) {
            return;
        }
        Id fileId = [SELECT ContentDocumentId FROM ContentVersion WHERE Id = :version.Id WITH USER_MODE].ContentDocumentId;
        List<ContentDocumentLink> links = new List<ContentDocumentLink>();
        for (String recordId : new Set<String>(recordIds)) {
            links.add(new ContentDocumentLink(ContentDocumentId = fileId, LinkedEntityId = recordId, ShareType = 'V'));
        }
        List<Database.SaveResult> results = Database.insert(links, false, AccessLevel.USER_MODE);
        List<String> problems = new List<String>();
        for (Integer i = 0; i < results.size(); i++) {
            if (!results[i].isSuccess()) {
                problems.add(links[i].LinkedEntityId + ': ' + results[i].getErrors()[0].getMessage());
            }
        }
        if (!problems.isEmpty()) {
            LogHandler.createLog((Id) null, 'sendEmailAutomation.saveCombinedFile()', 'File Id- ' + fileId + '\n' + String.join(problems, '\n'),
                'The combined PDF was saved but not linked to ' + problems.size() + ' record(s).', 'Exception');
        }
    }

    public void execute(QueueableContext context) {
        try {
            // a limit error (CPU, memory, queries) cannot be caught here; the finalizer runs afterwards and records it
            System.attachFinalizer(new DxPdfJobFinalizer(documentRecordInserted, attachmentParentId));
        } catch (Exception ex) {
            System.debug('No finalizer: ' + ex.getMessage()); // execute() was called directly, outside a job
        }
        try {
            if (drawChartsFirst()) { return; }
            List<String> errorList;
            Id insertedAttachmentId;
            List<Messaging.EmailFileAttachment> existingAttachments = new List<Messaging.EmailFileAttachment>();

            /* .pdf version of the Document__c record Content: PdfEngine renders it with the Visualforce page, or directly with Blob.toPdf when the
               admin turned the direct engine on (Custom Metadata DXTemplates_PdfEngine.Default) */

            /* Attachment Generation and Insertion of the generated Document to Parent Record */
            if(!isSpecificToFox && emailStructure==null) {
                Attachment documentAttachment = new Attachment();
                    documentAttachment.Name = attachmentName;
                    documentAttachment.ParentId = attachmentParentId;
                documentAttachment.Body = PdfEngine.render(documentRecordInserted, attachmentPageSize, attachmentOrientation);
                removeChartImages();
                    documentAttachment.IsPrivate = false;
                Savepoint sp1 = Database.setSavepoint();

                Database.SaveResult attachmentDMLStatus = Database.insert(documentAttachment);
                if (attachmentDMLStatus.isSuccess()) {
                    insertedAttachmentId = attachmentDMLStatus.getId();
                }
                errorList = Safely.safeClassExceptionHandlerInsert(new Database.SaveResult[] {attachmentDMLStatus});
                if(errorList.size()>0) {
                    Database.rollback(sp1);
                    throw new SafeClassException(String.join( errorList, ', ' ));
                }

                // the class that continues the chain is told what was made: the record, the saved PDF and the document it came from
                callHandler(new Map<String,Object>{ 'recordId' => attachmentParentId, 'attachmentId' => insertedAttachmentId, 'attachmentName' => attachmentName, 'documentId' => documentRecordInserted });

            } else {
                Attachment documentAttachment = new Attachment();
                documentAttachment.Name = emailStructure == 'MultiRecordPDF' ? documentAutomationController.pdfName(attachmentName) : attachmentName +'.pdf';
                documentAttachment.Body = PdfEngine.render(documentRecordInserted, attachmentPageSize, attachmentOrientation);
                removeChartImages();

                Map<String,Object> outputMap = new Map<String,Object>();
                outputMap.put('PDFAttachment',documentAttachment);
                outputMap.putAll(inputMap);
                if (emailStructure == 'MultiRecordPDF'){
                    saveCombinedFile(documentAttachment, (List<String>) inputMap.get('recordIds'));
                }

                callHandler(outputMap);
            }
        }
        catch(Exception ex) {
            LogHandler.error('sendEmailAutomation.execute', attachmentParentId, ex, 'Document Id- ' + documentRecordInserted);
        }
    }
}