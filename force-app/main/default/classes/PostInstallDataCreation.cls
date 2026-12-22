/* 
* Class			    : PostInstallDataCreation
* Developer			: Rahul Bejgam        
* Created Date		: 17/09/2024
* Description		: This class is for running Apex after the package Installation for a default record creation on the Document Template and sending the status of theis apex transaction eiforther failure/success of the Apex transaction.
                      The template and record data is created from the StaticResource with the name - TemplatesAndSectionData.json
* Test Class        : PostInstallDataCreation_test.apxc
* Last Modified Date: 10/09/2023
*/

global class PostInstallDataCreation implements InstallHandler {
    public static Safely safe = new Safely();

    global void onInstall(InstallContext context) {
        /* Org details for the mail body*/
        Organization orgInfo = [Select Id,Name,IsSandbox,OrganizationType from Organization WITH SECURITY_ENFORCED];
        String orgDetails = ' in the org - ' + URL.getOrgDomainURL().toExternalForm() + ' (' + orgInfo.Id + ' - ' + orgInfo.OrganizationType + '). ';
        
        try {
            if(!context.isUpgrade()) {
                List<Database.SaveResult> sResult;

                /* Launch the scheduled Apex Class for clearing the 30 days back Attachments related to Document__c on the last day of the month*/
                System.Schedule('Attachments Clearence', '0 0 23 L * ?', new AttachmentDeletionBatch());

                /* New installs save generated PDFs as Files; an upgraded org with no row keeps the classic Attachment. */
                try {
                    insert new Dx_Runtime_Settings__c(SetupOwnerId = UserInfo.getOrganizationId(), Save_As__c = 'File', Auto_Save__c = true, Preflight_Enabled__c = true, Email_Enabled__c = true, New_Builder_Enabled__c = true, Cleanup_After_Days__c = 30);
                } catch (Exception settingError) {
                    System.debug(LoggingLevel.WARN, 'Runtime settings row not created: ' + settingError.getMessage());
                }

                /* Create the Templates and Template Sections records from the Static Resource. */
                Boolean templateAndSectionDataCreatedFromStaticResource = createSampleTemplateAndTemplateSection();

                if( !templateAndSectionDataCreatedFromStaticResource ){
                    Document_Template__c newDocTemplate = new Document_Template__c (
                        Name = 'Template 1.0', 
                        Description__c = 'This is a default template created on package installation.',
                        Related_To_Type__c = 'Account',
                        Version_Number__c = 1
                    );
                    sResult = safe.doInsert(new Document_Template__c[] {newDocTemplate});
                }

                if (templateAndSectionDataCreatedFromStaticResource || sResult?.get(0).isSuccess()) {
                    String successBody = 'Hello Team,\nDXTemplates Package Installation was successful' + orgDetails +  ' \nThis mail is for the confirmation purpose.';
                    statusOfTheInstallation('Post Install Script run was Successful - DXTemplates Package',successBody,context.installerId());
                }  else  {
                    String errorBody = 'Hello Team, an error occured when creating a Template record through Apex transaction' + orgDetails;
                    statusOfTheInstallation('Post Install Script run was unsuccessful.',errorBody,context.installerId());
                }
            } else {
                Dx_Runtime_Settings__c existing = Dx_Runtime_Settings__c.getOrgDefaults();
                if (existing == null || existing.Id == null) {
                    try {
                        insert new Dx_Runtime_Settings__c(
                            SetupOwnerId = UserInfo.getOrganizationId(),
                            New_Builder_Enabled__c = false,
                            Save_As__c = 'Attachment',
                            Email_Enabled__c = false,
                            Cleanup_After_Days__c = 30,
                            Preflight_Enabled__c = true,
                            Auto_Save__c = true,
                            Translations_Disabled__c = false
                        );
                    } catch (Exception settingError) {
                        System.debug(LoggingLevel.WARN, 'Runtime settings row not created: ' + settingError.getMessage());
                    }
                }
            }
        } catch(Exception error) {
            String errorDetails = '\nCause : ' + error.getCause() + '\nLine Number :' + error.getLineNumber() + '\nError Message :' + error.getMessage() + '\nError Stack : ' + error.getStackTraceString();
            String errorBody = 'Hello Team,\n An error occured while running an Apex transaction ' + orgDetails + 'Please review the following error details and contact the Package Manager for more details. \n Error : ' + error + '\nDebug Log :' + errorDetails;
            statusOfTheInstallation('Error - Post Install Apex Transaction - DXTemplates Package',errorBody,context.installerId());            
        }
    }

    global void statusOfTheInstallation(String mailSubject,String messageBody, Id userId) {
        try {
            String installerEmailAddress = [Select Email from User where Id =: userId WITH SECURITY_ENFORCED].Email;
            Messaging.SingleEmailMessage emailDraft = new Messaging.SingleEmailMessage();
            emailDraft.toAddresses = new String[] { installerEmailAddress };
            emailDraft.subject = mailSubject;
            emailDraft.plainTextBody = messageBody;
            Messaging.sendEmail(new List<Messaging.SingleEmailMessage> { emailDraft });
        } catch (Exception ex) {
            // the notice is a courtesy: an org that cannot send email must still install and upgrade
            System.debug(LoggingLevel.ERROR, 'Install notice not sent: ' + ex.getMessage());
        }
    }

    private Boolean createSampleTemplateAndTemplateSection(){
        Boolean hasRecordDataToLoad = false;
        List<StaticResource> templateRelatedData = [SELECT Id,Body from StaticResource WHERE Name = 'TemplatesAndSectionData' AND ContentType = 'application/json' LIMIT 1];
		StaticResource logoImg = [SELECT Name, Body FROM StaticResource WHERE Name = 'DextaraDatamaticsLogo' LIMIT 1];
        List<EntityDefinition> objNames= [select id,QualifiedApiName from EntityDefinition where QualifiedApiName IN ('Quote','Case','Account','Opportunity','Lead','Knowledge__kav')];
        List<String> validObjectNames = new List<String>();
        for (EntityDefinition obj : objNames) {
            validObjectNames.add(obj.QualifiedApiName);
        }
		Blob imgBlob = logoImg.Body;
        ContentVersion cv = new ContentVersion();
        cv.Title = logoImg.Name;
        cv.PathOnClient = logoImg.Name + '.png';
        cv.VersionData = imgBlob;
        insert cv;
        
        if(templateRelatedData.size() == 1){
            hasRecordDataToLoad = true;
            String jsonContent = templateRelatedData[0]?.Body.toString();
            JSONDataForTemplateAndSections formattedDataMaping = (JSONDataForTemplateAndSections) JSON.deserialize(jsonContent, JSONDataForTemplateAndSections.class);
			List<Document_Template__c> filteredTemplates = new List<Document_Template__c>();
            for (Document_Template__c template : formattedDataMaping.Templates) {
                if (validObjectNames.contains(template.DxCPQ__Related_to_Type__c)) {
                    filteredTemplates.add(template);
                }
            }
            formattedDataMaping.Templates = filteredTemplates;
            List<Map<String,String>> templateClausesDataMapping  = ImportExportData.createImportedClauses(JSON.serialize(formattedDataMaping.Document_Clauses));
            List<Map<String,String>> templateRecordsDataMapping =  ImportExportData.createImportedTemplates(JSON.serialize(formattedDataMaping.Templates));
            
            for (Map<String,String> tempIdEx: templateClausesDataMapping){
                for(Document_Template_Section__c eachDocTempSection : formattedDataMaping.Template_Sections){
                    if (eachDocTempSection.DxCPQ__Document_Clause__c == tempIdEx.get('ExternalId')){
                        eachDocTempSection.Document_Clause__c = tempIdEx.get('Id');
                    }
                }
            }
            List<Document_Template_Section__c> filteredTemplateSections = new List<Document_Template_Section__c>();
            for (Map<String,String> tempIdEx: templateRecordsDataMapping){
                for(Document_Template_Section__c eachDocTempSection : formattedDataMaping.Template_Sections){
                    if (eachDocTempSection.Type__c == 'Header'){
                        eachDocTempSection.Section_Content__c = eachDocTempSection.Section_Content__c.replace('<contentversionid>',cv.id);
                    }
                    if (eachDocTempSection.DxCPQ__External_Document_Template__c == tempIdEx.get('ExternalId')){
                        eachDocTempSection.Document_Template__c = tempIdEx.get('Id');
                        filteredTemplateSections.add(eachDocTempSection);
                    }
                }
            }
            formattedDataMaping.Template_Sections = filteredTemplateSections;
            List<String> sectionRecordsToInsert =  ImportExportData.createImportedTemplateSections(JSON.serialize(formattedDataMaping.Template_Sections));   
        }
        return hasRecordDataToLoad;
    }

    private class JSONDataForTemplateAndSections {
        private List<Document_Template__c> Templates;
        private List<Document_Template_Section__c> Template_Sections;
        private List<DxCPQ__Document_Clause__c> Document_Clauses;
    }
}