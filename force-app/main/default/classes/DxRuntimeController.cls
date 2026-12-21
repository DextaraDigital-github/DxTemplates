/**
 * @description Server side of the document panel that end users see (lwc dxtemplateSelectorCmp): what the panel needs to
 *              open (record name, templates of the object, the admin settings) and the final save of a generated PDF,
 *              as a Salesforce File or as a classic Attachment. The PDF itself is still made by DisplayPDFController.
 */
public with sharing class DxRuntimeController {

    public static final String SAVE_AS_FILE = 'File';
    public static final String SAVE_AS_ATTACHMENT = 'Attachment';
    private static final Set<String> PORTAL_USER_TYPES = new Set<String>{ 'CustomerSuccess', 'PowerCustomerSuccess', 'PowerPartner', 'CspLitePortal' };

    // Tests cannot count on a portal licence, so they say who is asking.
    @TestVisible private static Boolean portalUserInTest;

    /** @description What the panel needs to open. */
    public class RuntimeInfo {
        @AuraEnabled public String objectName;
        @AuraEnabled public String objectLabel;
        @AuraEnabled public String recordName;
        @AuraEnabled public Boolean isSite;
        @AuraEnabled public String saveAs;
        @AuraEnabled public Boolean autoSave;
        @AuraEnabled public Boolean emailEnabled;
        @AuraEnabled public List<TemplateOption> templates = new List<TemplateOption>();
    }

    /** @description One template the user may pick. */
    public class TemplateOption {
        @AuraEnabled public String id;
        @AuraEnabled public String name;
        @AuraEnabled public Decimal version;
        @AuraEnabled public String description;
    }

    /** @description Result of a save: enough for the panel (open the file) and for the generated-document history. */
    public class SaveResult {
        @AuraEnabled public String savedAs;
        @AuraEnabled public String attachmentId;
        @AuraEnabled public String contentDocumentId;
        @AuraEnabled public String contentVersionId;
        @AuraEnabled public Boolean linked;
        @AuraEnabled public String fileName;
        @AuraEnabled public String recordId;
        @AuraEnabled public String templateId;
        @AuraEnabled public String templateName;
        @AuraEnabled public Decimal templateVersion;
        @AuraEnabled public String language;
        @AuraEnabled public String generatedById;
        @AuraEnabled public Datetime generatedAt;
    }

    /**
     * @description Where saved PDFs go and whether saving is automatic. No settings row at all (an upgraded org that never
     *              opened the setting) means the classic Attachment with automatic saving.
     * @return Map with 'saveAs' (File or Attachment) and 'autoSave' ('true' or 'false').
     */
    public static Map<String, String> readSettings() {
        Dx_Runtime_Settings__c row = Dx_Runtime_Settings__c.getOrgDefaults();
        Boolean hasRow = row != null && (row.Id != null || String.isNotBlank(row.Save_As__c));
        String saveAs = SAVE_AS_ATTACHMENT;
        if (hasRow && String.isNotBlank(row.Save_As__c) && row.Save_As__c.trim().equalsIgnoreCase(SAVE_AS_FILE)) {
            saveAs = SAVE_AS_FILE;
        }
        Boolean autoSave = hasRow ? row.Auto_Save__c == true : true;
        return new Map<String, String>{ 'saveAs' => saveAs, 'autoSave' => String.valueOf(autoSave) };
    }

    /**
     * @description Opens the panel: object and record name, the active templates of the object and the admin settings.
     * @param recordId       The record the panel sits on.
     * @param objectApiName  The object of the page; blank on sites that do not pass it (taken from the record id).
     * @return RuntimeInfo
     */
    @AuraEnabled
    public static RuntimeInfo getRuntimeInfo(Id recordId, String objectApiName) {
        if (recordId == null) {
            throw new AuraHandledException('No record was given to this panel. Open it from a record.');
        }
        RuntimeInfo info = new RuntimeInfo();
        try {
            Schema.DescribeSObjectResult describe = recordId.getSObjectType().getDescribe();
            info.objectName = describe.getName();
            info.objectLabel = describe.getLabel();
            info.isSite = Network.getNetworkId() != null;
            info.recordName = recordName(describe, recordId);
            Map<String, String> settings = readSettings();
            info.saveAs = settings.get('saveAs');
            info.autoSave = settings.get('autoSave') == 'true';
            info.emailEnabled = DxEmailController.isAllowed();
            String objectForTemplates = String.isNotBlank(objectApiName) ? objectApiName : info.objectName;
            for (Document_Template__c t : [
                SELECT Id, Name, Version_Number__c, Description__c
                FROM Document_Template__c
                WHERE IsActive__c = true AND Related_To_Type__c = :objectForTemplates
                WITH USER_MODE ORDER BY Name LIMIT 200
            ]) {
                TemplateOption option = new TemplateOption();
                option.id = t.Id;
                option.name = t.Name;
                option.version = t.Version_Number__c;
                option.description = t.Description__c;
                info.templates.add(option);
            }
        } catch (Exception ex) {
            LogHandler.createLog((Id) null, 'DxRuntimeController.getRuntimeInfo()', 'recordId : ' + recordId + ' ' + ex.getLineNumber() + ex.getStackTraceString(), ex.getMessage(), 'Exception');
            throw new AuraHandledException(ex.getMessage());
        }
        return info;
    }

    private static String recordName(Schema.DescribeSObjectResult describe, Id recordId) {
        for (Schema.SObjectField f : describe.fields.getMap().values()) {
            Schema.DescribeFieldResult fd = f.getDescribe();
            if (fd.isNameField() && fd.isAccessible()) {
                try {
                    String query = 'SELECT ' + String.escapeSingleQuotes(fd.getName()) + ' FROM ' + String.escapeSingleQuotes(describe.getName()) + ' WHERE Id = :recordId WITH USER_MODE';
                    List<SObject> rows = Database.query(query);
                    return rows.isEmpty() ? null : String.valueOf(rows[0].get(fd.getName()));
                } catch (Exception ex) {
                    return null;
                }
            }
        }
        return null;
    }

    /**
     * @description Final save of a generated PDF. With the Attachment setting this is exactly the classic save
     *              (DisplayPDFController.savePDFtoQuote). With the File setting the PDF becomes a File linked to the record;
     *              if the user may not link it, the File stays private to the user and linked = false tells the panel.
     *              A portal user whose classic Attachment is refused (it needs edit access to the record) gets the File
     *              save instead; internal users do not.
     * @param documentid   Id of the temporary Attachment made by the generation.
     * @param recordId     The record the document belongs to.
     * @param pdfName      File name without extension.
     * @param templateId   Template used (returned for the document history).
     * @param language     Language used, if any (returned for the document history).
     * @return SaveResult
     */
    @AuraEnabled
    public static SaveResult saveDocument(Id documentid, Id recordId, String pdfName, Id templateId, String language) {
        SaveResult result = new SaveResult();
        result.recordId = recordId;
        result.templateId = templateId;
        result.language = language;
        result.generatedById = UserInfo.getUserId();
        result.generatedAt = Datetime.now();
        String name = cleanName(pdfName, recordId);
        result.fileName = name + '.pdf';
        fillTemplate(result, templateId);
        if (readSettings().get('saveAs') == SAVE_AS_FILE) {
            saveAsFile(result, documentid, recordId, name);
        } else if (isPortalUser()) {
            saveAsAttachmentOrFile(result, documentid, recordId, name);
        } else {
            saveAsAttachment(result, documentid, recordId, name);
        }
        return result;
    }

    private static Boolean isPortalUser() {
        return portalUserInTest != null ? portalUserInTest : PORTAL_USER_TYPES.contains(UserInfo.getUserType());
    }

    private static void saveAsAttachment(SaveResult result, Id documentid, Id recordId, String name) {
        result.attachmentId = DisplayPDFController.savePDFtoQuote(documentid, String.valueOf(recordId), null, name);
        result.savedAs = SAVE_AS_ATTACHMENT;
        result.linked = true;
    }

    private static void saveAsAttachmentOrFile(SaveResult result, Id documentid, Id recordId, String name) {
        Savepoint beforeSave = Database.setSavepoint();
        try {
            saveAsAttachment(result, documentid, recordId, name);
        } catch (Exception ex) {
            // the classic save removes the temporary PDF first: bring it back before making the File from it
            Database.rollback(beforeSave);
            LogHandler.createLog((Id) null, 'DxRuntimeController.saveDocument()', 'Attachment refused, saving as File. recordId -> ' + recordId, ex.getMessage(), 'Information');
            saveAsFile(result, documentid, recordId, name);
        }
    }

    private static String cleanName(String pdfName, Id recordId) {
        String name = String.isBlank(pdfName) ? String.valueOf(recordId) : pdfName.trim();
        name = name.replaceAll('[\\\\/:*?"<>|]', '-');
        return name.length() > 240 ? name.substring(0, 240) : name;
    }

    private static void fillTemplate(SaveResult result, Id templateId) {
        if (templateId == null) {
            return;
        }
        for (Document_Template__c t : [SELECT Name, Version_Number__c FROM Document_Template__c WHERE Id = :templateId WITH USER_MODE LIMIT 1]) {
            result.templateName = t.Name;
            result.templateVersion = t.Version_Number__c;
        }
    }

    private static void saveAsFile(SaveResult result, Id documentid, Id recordId, String name) {
        try {
            if (!Schema.sObjectType.ContentVersion.isCreateable()) {
                throw new AuraHandledException('You do not have permission to create Files.');
            }
            List<Attachment> temp = [SELECT Id, Body, ParentId FROM Attachment WHERE Id = :documentid WITH SECURITY_ENFORCED];
            if (temp.isEmpty() || temp[0].ParentId.getSObjectType() != Document__c.SObjectType) {
                throw new AuraHandledException('The generated document was not found. Generate it again.');
            }
            // Private to the user first; linking to the record is a second step that may be refused.
            ContentVersion version = new ContentVersion(Title = name, PathOnClient = name + '.pdf', VersionData = temp[0].Body);
            insert version;
            result.savedAs = SAVE_AS_FILE;
            result.contentVersionId = version.Id;
            result.contentDocumentId = [SELECT ContentDocumentId FROM ContentVersion WHERE Id = :version.Id LIMIT 1].ContentDocumentId;
            result.linked = link(result.contentDocumentId, recordId);
        } catch (AuraHandledException ex) {
            throw ex;
        } catch (Exception ex) {
            LogHandler.createLog((Id) null, 'DxRuntimeController.saveDocument()', 'documentid -> ' + documentid + ' ' + ex.getLineNumber() + ex.getStackTraceString(), ex.getMessage(), 'Exception');
            throw new AuraHandledException(ex.getMessage());
        }
    }

    // ShareType V: everyone who can see the record can view the File; only its owner and file admins change it.
    // I (inherited) would let everyone who can edit the record also edit or delete the PDF, which a record of what was sent must not allow.
    private static Boolean link(Id contentDocumentId, Id recordId) {
        try {
            ContentDocumentLink cdl = new ContentDocumentLink(ContentDocumentId = contentDocumentId, LinkedEntityId = recordId, ShareType = 'V');
            Database.SaveResult saved = Database.insert(cdl, false);
            if (!saved.isSuccess()) {
                LogHandler.createLog((Id) null, 'DxRuntimeController.link()', 'recordId -> ' + recordId, String.valueOf(saved.getErrors()[0]), 'Information');
            }
            return saved.isSuccess();
        } catch (Exception ex) {
            LogHandler.createLog((Id) null, 'DxRuntimeController.link()', 'recordId -> ' + recordId + ' ' + ex.getStackTraceString(), ex.getMessage(), 'Information');
            return false;
        }
    }
}
