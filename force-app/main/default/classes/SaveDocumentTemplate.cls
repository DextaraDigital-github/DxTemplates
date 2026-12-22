public with sharing class SaveDocumentTemplate {
    public static Safely safe = new Safely();
    private static Savepoint sp1;
    
    @AuraEnabled
    public static String saveDocumentTemplatedetails(Document_Template__c Recorddetails , String hasRecordId){
        String insertedID = '';
        String Updatedrecord = '';
        try{
            Document_Template__c DocTemp = new Document_Template__c();
            if( hasRecordId ==''){
                
                DocTemp.Name = Recorddetails.Name;
                DocTemp.Description__c = Recorddetails.Description__c;
                DocTemp.Related_To_Type__c = Recorddetails.Related_To_Type__c;
                DocTemp.DxCPQ__PDF_Page_Properties__c= Recorddetails.DxCPQ__PDF_Page_Properties__c;
                DocTemp.FlowId__c = Recorddetails.FlowId__c;
                DocTemp.ClassId__c = Recorddetails.ClassId__c;
                if (Recorddetails.isSet('Currency_Settings__c')) {
                    DocTemp.Currency_Settings__c = Recorddetails.Currency_Settings__c;
                }
                List<Document_Template__c> listtobecreated=new List<Document_Template__c>();
                listtobecreated.add(DocTemp);
                if (sp1 == null) sp1 = Database.setSavepoint();
                Database.SaveResult[] urListsave = safe.doInsert(listtobecreated);
                List<String> errorList1 = Safely.safeClassExceptionHandlerInsert(urListsave);
                if(errorList1.size()>0){
                    Database.rollback(sp1);
                    throw new SafeClassException(String.join( errorList1, ', ' ));
                }
                insertedID = DocTemp.ID;
            }
            else if (hasRecordId != null && hasRecordId != ''){
                DocTemp.ID = hasRecordId;
                DocTemp.Description__c = Recorddetails.Description__c;
                DocTemp.DxCPQ__PDF_Page_Properties__c= Recorddetails.DxCPQ__PDF_Page_Properties__c;
                if (Recorddetails.isSet('Currency_Settings__c')) {
                    DocTemp.Currency_Settings__c = Recorddetails.Currency_Settings__c;
                }
                List<Document_Template__c> listtobeupdated=new List<Document_Template__c>();
                listtobeupdated.add(DocTemp);
                if (sp1 == null) sp1 = Database.setSavepoint();
                Database.SaveResult[] urList2 = safe.doUpdate(listtobeupdated);
                List<String> errorList2 = Safely.safeClassExceptionHandlerInsert(urList2);
                if(errorList2.size()>0){
                    Database.rollback(sp1);
                    throw new SafeClassException(String.join( errorList2, ', ' ));
                }
                Updatedrecord = 'Record updated Succesfuly';
            }
            return (insertedID !=null && insertedID !='') ? insertedID : Updatedrecord;
        }
        catch (Exception ex) {
            LogHandler.createLog((Id) null,'SaveDocumentTemplate.saveDocumentTemplatedetails()','Template Id- '+insertedID+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }
    }
        
    @AuraEnabled
    public static Document_Template__c cloneDocumentTemplate(Document_Template__c docTemp, Id docTempId)	{
        try	{
            List<Document_Template_Section__c> docTempSec = [SELECT ID, Name, IsActive__c, New_Page__c, Section_Content__c, Sequence__c, Section_Details__c, Layout_Details__c, Type__c, Document_Clause__c, ruleId__c, Section_Visibility_Rule__c, Header_Content__c FROM Document_Template_Section__c WHERE Document_Template__c=:docTempId WITH SECURITY_ENFORCED limit 50000];
            // "New Version" comes with the parent of the selected template (the family); "New Template" comes with no parent and starts its own family.
            Boolean isNewTemplate = docTemp != null && docTemp.Parent_Template__c == null;
            List<Document_Template__c> docCloneTemplate = isNewTemplate ? new List<Document_Template__c>() : [SELECT ID, Name,Version_Number__c,Watermark_Data__c,PDF_Page_Properties__c, FlowId__c, ClassId__c  FROM Document_Template__c WHERE Parent_Template__c= :docTemp.Parent_Template__c WITH SECURITY_ENFORCED order by Version_Number__c desc limit 1];
            
            if(docTemp!=null){
                // set only when there is something to copy, so that a copy without settings never touches the field
                String sourceSettings = docTemp.isSet('Currency_Settings__c') || docTempId == null ? null : DxCurrencyFormat.loadSettingsJson(docTempId);
                if (String.isNotBlank(sourceSettings)) {
                    docTemp.Currency_Settings__c = sourceSettings;
                }
                if (docTempId != null && docTemp.Edited_In_New_Builder__c != true) {
                    List<Document_Template__c> source = [
                        SELECT Edited_In_New_Builder__c
                        FROM Document_Template__c
                        WHERE Id = :docTempId
                        WITH SECURITY_ENFORCED
                        LIMIT 1
                    ];
                    if (!source.isEmpty() && source[0].Edited_In_New_Builder__c == true) {
                        docTemp.Edited_In_New_Builder__c = true;
                    }
                }
                docTemp.Version_Number__c = docCloneTemplate.isEmpty() ? 1 : docCloneTemplate[0].Version_Number__c + 1;
                if (sp1 == null) sp1 = Database.setSavepoint();
                Database.SaveResult[] urListsave = safe.doInsert(new List<Document_Template__c> {docTemp});

                List<String> errorList1 = Safely.safeClassExceptionHandlerInsert(urListsave);
                if(errorList1.size()>0){
                Database.rollback(sp1);
                    throw new SafeClassException(String.join( errorList1, ', ' ));
                }

                for (Database.SaveResult sr : urListsave) {
                    if (sr.isSuccess()) {
                        docTemp.Id = sr.getId();
                        docTemp.External_ID__c = docTemp.Id;
                        if (isNewTemplate) { docTemp.Parent_Template__c = docTemp.Id; }
                        docTempId = docTemp.Id;
                        if (sp1 == null) sp1 = Database.setSavepoint();
                        Database.UpsertResult[] urList2 = safe.doupsert(docTemp);
                        List<String> errorList = Safely.safeClassExceptionHandlerUpsert(urList2);
                        if(errorList.size()>0){
                            Database.rollback(sp1);
                            throw new SafeClassException(String.join( errorList, ', ' ));
                        }

                    } else {
                        for(Database.Error err : sr.getErrors()) {
                            System.debug('The following error has occurred.');                    
                            System.debug(err.getStatusCode() + ': ' + err.getMessage());
                            System.debug('fields that affected this error: ' + err.getFields());
                        }
                    }
                }
                            }

            List<Document_Template_Section__c> docTempSecCloneList = new List<Document_Template_Section__c>();

            // All rules of all sections are copied together: one query and two inserts, not a few per section.
            // The limit of 100 queries used to stop a copy at about 24 sections that have both kinds of rule.
            List<Id> ruleSources = new List<Id>();
            for(Document_Template_Section__c dts : docTempSec){
                ruleSources.add(dts.ruleId__c);
                ruleSources.add(dts.Section_Visibility_Rule__c);
            }
            if (sp1 == null) sp1 = Database.setSavepoint();
            List<Id> ruleCopies;
            try {
                ruleCopies = RelatedObjectsClass.cloneRules(ruleSources);
            } catch (Exception ruleEx) {
                Database.rollback(sp1);
                throw ruleEx;
            }

            Integer sectionIndex = 0;
            for(Document_Template_Section__c dts : docTempSec){
                Document_Template_Section__c docSec = new Document_Template_Section__c();
                docSec.Name = dts.Name;
                docSec.IsActive__c = dts.IsActive__c;
                docSec.Section_Content__c = dts.Section_Content__c;
                docSec.Sequence__c = dts.Sequence__c;
                docSec.Section_Details__c = dts.Section_Details__c;
                docSec.Type__c = dts.Type__c;
                docSec.Document_Clause__c = dts.Document_Clause__c;                
                docSec.New_Page__c = dts.New_Page__c;                
                docSec.Header_content__c = dts.Header_content__c;
                docSec.Layout_Details__c = dts.Layout_Details__c;
                docSec.Document_Template__c = docTemp.Id;
                docSec.ruleId__c = ruleCopies[sectionIndex * 2];
                docSec.Section_Visibility_Rule__c = ruleCopies[sectionIndex * 2 + 1];
                sectionIndex++;
                docTempSecCloneList.add(docSec);
            }
            
            if(docTempSecCloneList!=null && docTempSecCloneList.size()>0)	{
                if (sp1 == null) sp1 = Database.setSavepoint();
                Database.SaveResult[] urListsave = safe.doInsert(docTempSecCloneList);
                List<String> errorList2 = Safely.safeClassExceptionHandlerInsert(urListsave);
                                if(errorList2.size()>0){
                                    Database.rollback(sp1);
                                    throw new SafeClassException(String.join( errorList2, ', ' ));
                                }
            }
            return docTemp;   
        }
        catch (Exception ex) {
            LogHandler.createLog((Id) null,'SaveDocumentTemplate.cloneDocumentTemplate()','Template Id- '+docTempId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }
    }
    
    @AuraEnabled
    public static List<Document_Template__c> getDocumentTemplates(String filterValue){
        List<Document_Template__c> docTemp = [SELECT Id, Name,isactive__c, Related_To_Type__c, Version_Number__c, Previously_Active__c, Parent_Template__c FROM Document_Template__c WITH SECURITY_ENFORCED order by CreatedDate Desc limit 50000];
        if(filterValue != null && filterValue != ''){
        	docTemp = [SELECT Id, Name,isactive__c, Related_To_Type__c, Version_Number__c, Previously_Active__c, Parent_Template__c FROM Document_Template__c WHERE Related_To_Type__c=:filterValue WITH SECURITY_ENFORCED order by CreatedDate Desc limit 50000];
        }
        return docTemp;
    }
    
    @AuraEnabled
    public static Document_Template__c activateTemplate(Id templateId, String parentId, Boolean isActive){
        try{
            
            List<Document_Template__c> docTempList = new List<Document_Template__c>();
            // The versions of one template share a parent. A template without a parent is a family of its own: asking for
            // "Parent_Template__c = null" would find every other template without a parent and switch them off.
            Document_Template__c selected = [SELECT Id, Parent_Template__c FROM Document_Template__c WHERE Id = :templateId WITH SECURITY_ENFORCED];
            Id familyId = selected.Parent_Template__c != null ? selected.Parent_Template__c : selected.Id;
            Map<Id,Document_Template__c> docTempMap = new Map<Id,Document_Template__c>([SELECT Id, Name, IsActive__c, Previously_Active__c, Version_Number__c, Parent_Template__c FROM Document_Template__c WHERE Id=:templateId OR Parent_Template__c=:familyId OR Id=:familyId WITH SECURITY_ENFORCED limit 50000]);
            Document_Template__c docTemp = docTempMap.get(templateId);
            
                if(isActive){
                docTemp.Previously_Active__c = true;   // once active, the template stays locked for editing (activating again used to unlock it)
                
                for(Document_Template__c dct : docTempMap.values()) {
                    if(dct.Id != templateId) {
                        dct.IsActive__c = false;
                        docTempList.add(dct);
                    }
                }
            }
            docTemp.IsActive__c = isActive;
            docTempList.add(docTemp);
                        
            if (sp1 == null) sp1 = Database.setSavepoint();
            Database.UpsertResult[] urList2 = safe.doupsert(docTempList);
            List<String> errorList = Safely.safeClassExceptionHandlerUpsert(urList2);
                if(errorList.size()>0){
                    Database.rollback(sp1);
                    throw new SafeClassException(String.join( errorList, ', ' ));
                }
            return docTemp;
        }
        catch (Exception ex) {
            LogHandler.createLog((Id) null,'SaveDocumentTemplate.activateTemplate()','Template Id- '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }
    }
    
    // A copy of a template (new version, new template, or copied section/clause/translation) can point at a file
    // published on the deleted template. Keep any referenced file out of documentIds and link it to each template
    // that still references it so it stays visible to that template's users.
    private static void keepSharedFiles(Id templateId, Set<Id> documentIds) {
        if (documentIds.isEmpty()) {
            return;
        }
        List<ContentVersion> versions = [
            SELECT Id, ContentDocumentId
            FROM ContentVersion
            WHERE ContentDocumentId IN :documentIds
            WITH SECURITY_ENFORCED
        ];
        Map<Id, Set<String>> tokensByDocId = new Map<Id, Set<String>>();
        for (ContentVersion version : versions) {
            Set<String> tokens = tokensByDocId.get(version.ContentDocumentId);
            if (tokens == null) {
                tokens = new Set<String>();
                tokensByDocId.put(version.ContentDocumentId, tokens);
            }
            String cvId = String.valueOf(version.Id);
            String cdId = String.valueOf(version.ContentDocumentId);
            tokens.add(cvId);
            tokens.add(cvId.left(15));
            tokens.add(cdId);
            tokens.add(cdId.left(15));
        }
        Set<Id> protectedDocIds = new Set<Id>();
        Set<String> linkKeys = new Set<String>();
        List<ContentDocumentLink> links = new List<ContentDocumentLink>();

        for (Document_Template__c other : [
            SELECT Id, Watermark_Data__c, PDF_Page_Properties__c
            FROM Document_Template__c
            WHERE Id != :templateId
            WITH SECURITY_ENFORCED
            LIMIT 50000
        ]) {
            matchReferencedDocs(other.Watermark_Data__c, other.Id, tokensByDocId, protectedDocIds, linkKeys, links);
            matchReferencedDocs(other.PDF_Page_Properties__c, other.Id, tokensByDocId, protectedDocIds, linkKeys, links);
        }

        Set<Id> checkedClauseIds = new Set<Id>();
        for (Document_Template_Section__c sec : [
            SELECT Id, Document_Template__c, Section_Content__c, Section_Details__c, Header_Content__c, Layout_Details__c,
                   Document_Clause__c, Document_Clause__r.Body__c
            FROM Document_Template_Section__c
            WHERE Document_Template__c != :templateId
              AND Document_Template__c != null
            WITH SECURITY_ENFORCED
            LIMIT 50000
        ]) {
            matchReferencedDocs(sec.Section_Content__c, sec.Document_Template__c, tokensByDocId, protectedDocIds, linkKeys, links);
            matchReferencedDocs(sec.Section_Details__c, sec.Document_Template__c, tokensByDocId, protectedDocIds, linkKeys, links);
            matchReferencedDocs(sec.Header_Content__c, sec.Document_Template__c, tokensByDocId, protectedDocIds, linkKeys, links);
            matchReferencedDocs(sec.Layout_Details__c, sec.Document_Template__c, tokensByDocId, protectedDocIds, linkKeys, links);
            if (sec.Document_Clause__c != null) {
                checkedClauseIds.add(sec.Document_Clause__c);
                matchReferencedDocs(sec.Document_Clause__r.Body__c, sec.Document_Template__c, tokensByDocId, protectedDocIds, linkKeys, links);
            }
        }

        for (Translator__c tr : [
            SELECT Id, DocumentTemplate__c, Translated_Value__c
            FROM Translator__c
            WHERE DocumentTemplate__c != :templateId
              AND DocumentTemplate__c != null
            WITH SECURITY_ENFORCED
            LIMIT 50000
        ]) {
            matchReferencedDocs(tr.Translated_Value__c, tr.DocumentTemplate__c, tokensByDocId, protectedDocIds, linkKeys, links);
        }

        // Also protect any file referenced by standalone clauses not linked to another template's sections.
        if (protectedDocIds.size() < tokensByDocId.size()) {
            for (Document_Clause__c clause : [
                SELECT Id, Body__c
                FROM Document_Clause__c
                WHERE Id NOT IN :checkedClauseIds
                WITH SECURITY_ENFORCED
                LIMIT 50000
            ]) {
                matchReferencedDocs(clause.Body__c, null, tokensByDocId, protectedDocIds, linkKeys, links);
            }
        }

        documentIds.removeAll(protectedDocIds);
        // a file already linked there is fine
        if (!links.isEmpty()) {
            Database.insert(links, false);
        }
    }

    private static void matchReferencedDocs(
        String haystack,
        Id targetTemplateId,
        Map<Id, Set<String>> tokensByDocId,
        Set<Id> protectedDocIds,
        Set<String> linkKeys,
        List<ContentDocumentLink> links
    ) {
        if (String.isBlank(haystack)) {
            return;
        }
        for (Id docId : tokensByDocId.keySet()) {
            for (String token : tokensByDocId.get(docId)) {
                if (haystack.contains(token)) {
                    protectedDocIds.add(docId);
                    if (targetTemplateId != null) {
                        String key = String.valueOf(docId) + ':' + String.valueOf(targetTemplateId);
                        if (!linkKeys.contains(key)) {
                            linkKeys.add(key);
                            links.add(new ContentDocumentLink(
                                ContentDocumentId = docId,
                                LinkedEntityId = targetTemplateId,
                                ShareType = 'V',
                                Visibility = 'AllUsers'
                            ));
                        }
                    }
                    break;
                }
            }
        }
    }

    @AuraEnabled
    public static void deleteTemplate(Id templateId){
        try{

            List<Document_Template__c> family = [SELECT ID, Name,Version_Number__c,Parent_Template__c FROM Document_Template__c WHERE Parent_Template__c= :templateId OR ID=:templateId WITH SECURITY_ENFORCED ORDER BY Version_Number__c limit 50000];
            Document_Template__c delDocTemp;
            List<Document_Template__c> remaining = new List<Document_Template__c>();
            for (Document_Template__c member : family) {
                if (member.Id == templateId) { delDocTemp = member; } else { remaining.add(member); }
            }
            if (delDocTemp == null) {
                // deleted by someone else, or no access: say so instead of failing on an empty record
                AuraHandledException gone = new AuraHandledException('This template no longer exists or you do not have access to it. Refresh the list.');
                gone.setMessage('This template no longer exists or you do not have access to it. Refresh the list.');
                throw gone;
            }

            // the rules of the template's sections (Related Objects filter and visibility) go with it, their conditions follow
            Set<Id> ruleIds = new Set<Id>();
            for (Document_Template_Section__c section : [SELECT RuleId__c, Section_Visibility_Rule__c FROM Document_Template_Section__c WHERE Document_Template__c = :templateId WITH SECURITY_ENFORCED limit 50000]) {
                if (section.RuleId__c != null) { ruleIds.add(section.RuleId__c); }
                if (section.Section_Visibility_Rule__c != null) { ruleIds.add(section.Section_Visibility_Rule__c); }
            }
            list<Rule__c> arrRuletoDelete = [Select Id from Rule__c where Id in: ruleIds WITH SECURITY_ENFORCED limit 50000];
            if(arrRuletoDelete.size() > 0)
            {
                if (sp1 == null) sp1 = Database.setSavepoint();
                List<Database.DeleteResult> deleteResult = safe.doDelete(arrRuletoDelete);
                List<String> errorList = Safely.safeClassExceptionHandlerDelete(deleteResult);
                if(errorList.size()>0){
                    Database.rollback(sp1);
                    throw new SafeClassException(String.join( errorList, ', ' ));
                }
            }

            // its translations and its watermark files (translations only point at the template, they are not deleted with it)
            List<Translator__c> translations = [SELECT Id FROM Translator__c WHERE DocumentTemplate__c = :templateId WITH SECURITY_ENFORCED limit 50000];
            if (!translations.isEmpty()) { delete translations; }
            Set<Id> documentIds = new Set<Id>();
            for (ContentVersion version : [SELECT ContentDocumentId FROM ContentVersion WHERE FirstPublishLocationId = :templateId WITH SECURITY_ENFORCED limit 50000]) { documentIds.add(version.ContentDocumentId); }
            keepSharedFiles(templateId, documentIds);
            if (!documentIds.isEmpty()) { delete [SELECT Id FROM ContentDocument WHERE Id IN :documentIds]; }

            List<Document_Template__c> deletedts = new List<Document_Template__c>();
            deletedts.add(delDocTemp);
            if(deletedts.size()>0){
                if (sp1 == null) sp1 = Database.setSavepoint();
                List<Database.DeleteResult> deleteResult = safe.doDelete(deletedts);
                List<String> errorList = Safely.safeClassExceptionHandlerDelete(deleteResult);
                if(errorList.size()>0){
                    Database.rollback(sp1);
                    throw new SafeClassException(String.join( errorList, ', ' ));
                }
            }

            // deleting the first template of a family: the lowest remaining version becomes its root
            for(Document_Template__c docTemp : remaining){
                docTemp.Parent_Template__c = remaining[0].Id;
            }

            if (sp1 == null) sp1 = Database.setSavepoint();
            Database.UpsertResult[] urList2 = safe.doupsert(remaining);
                List<String> errorList2 = Safely.safeClassExceptionHandlerUpsert(urList2);
                if(errorList2.size()>0){
                Database.rollback(sp1);
                throw new SafeClassException(String.join(errorList2, ', ' ));
            }
        }
        catch (Exception ex) {
            LogHandler.createLog((Id) null,'SaveDocumentTemplate.deleteTemplate()','Template Id- '+templateId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            // the screens show this message: they must not say "deleted" when nothing was
            AuraHandledException shown = new AuraHandledException(ex.getMessage());
            shown.setMessage(ex.getMessage());
            throw shown;
                    }
    }
    
    @AuraEnabled
    public static Document_Template__c createDocumentTemplate(Document_Template__c docTemp){
                String docTempId='';

        try{
            if (sp1 == null) sp1 = Database.setSavepoint();
            Database.SaveResult[] urListsave = safe.doInsert(docTemp);
            List<String> errorList1 = Safely.safeClassExceptionHandlerInsert(urListsave);
            if(errorList1.size()>0){
                Database.rollback(sp1);
                throw new SafeClassException(String.join( errorList1, ', ' ));
            }
            docTemp.Parent_Template__c = docTemp.Id;
            docTemp.Version_Number__c = 1;
            docTemp.External_ID__c = docTemp.Id;
            docTempId = docTemp.Id;
            if (sp1 == null) sp1 = Database.setSavepoint();
            Database.UpsertResult[] urList2 = safe.doupsert(docTemp);
            List<String> errorList = Safely.safeClassExceptionHandlerUpsert(urList2);
            if(errorList.size()>0){
                Database.rollback(sp1);
                throw new SafeClassException(String.join( errorList, ', ' ));
            }
            return docTemp;
        }
        catch (Exception ex) {
            LogHandler.createLog((Id) null,'SaveDocumentTemplate.createDocumentTemplate()','Template Id- '+docTempId+' '+ex.getLineNumber()+ex.getStackTraceString()+ex.getCause(),ex.getMessage(),'Exception');
            return null;
        }
    }
    
    //Filtering by Related to type in Template
    @AuraEnabled
    public static List<AggregateResult> getRelatedToTypeOptions(){
        String queryString = 'SELECT Related_To_Type__c FROM Document_Template__c WITH SECURITY_ENFORCED group by Related_To_Type__c limit 5000';
        List<AggregateResult> relatedTypeOptions = Database.query(queryString);
        return relatedTypeOptions;
    }
    
    /**
    * @description this getClassNames method is used to get
    * the all the interface implemented classes
    * Author : Reethika
    */
    @AuraEnabled
    public static Map<string,string> getClassNames() {      
        List <ApexTypeImplementor> classnames= [SELECT ClassName, ApexClassId FROM ApexTypeImplementor WHERE InterfaceName ='DXHandlerInterface' WITH SECURITY_ENFORCED];
        Map<String,String> classId=new Map<string,string>();
        for(ApexTypeImplementor a:classnames)
        {
            classId.put(a.ApexClassId,a.ClassName);
        }     
        return classId;
    }
    
    /**
    * @description this getFlowNames method is used to get
    * the all the autolaunched flows
    * Author : Reethika
    */
    @AuraEnabled
    public static Map<string,string> getFlowNames() {        
       List <FlowDefinitionView> classnames= [SELECT  Label, ApiName, DurableId, NamespacePrefix, Id FROM FlowDefinitionView WHERE ProcessType='AutoLaunchedFlow' AND NamespacePrefix = '' AND IsActive=True WITH SECURITY_ENFORCED];
       Map<String,String> FlowId=new Map<string,string>();
        for(FlowDefinitionView a:classnames) {
            FlowId.put(a.DurableId,a.Label);
        }             
        return FlowId;
    }  
    
    /**
    * @description this gettemplatedata method is used to get
    * the template data
    * Author : Reethika
    */
    @AuraEnabled
    public static List<Document_Template__c> gettemplatedata(string editrecordid) {
        List<Document_Template__c> d=[SELECT ClassId__c,FlowId__c FROM Document_Template__c WHERE id=:editrecordid WITH SECURITY_ENFORCED];        
        return d;
    }

    /**
    * @description this updateTemplateDetails method is used to update
    * the template data
    * Author : Reethika
    */
    @AuraEnabled
    public static  void updateTemplateDetails(Map<String,String> templateData,string idval) {
        List<Document_Template__c> docTempList=[SELECT ClassId__c,FlowId__c FROM Document_Template__c WHERE id=:idval WITH SECURITY_ENFORCED];
        if(templateData.containsKey('classId')){
            docTempList[0].ClassId__c=templateData.get('classId');
        }
        if(templateData.containsKey('flowId')){
            docTempList[0].FlowId__c=templateData.get('flowId');
        }
        if (sp1 == null) sp1 = Database.setSavepoint();
        Database.SaveResult[] urList2 = safe.doUpdate(docTempList);
        List<String> errorList = Safely.safeClassExceptionHandlerUpdate(urList2);
        if(errorList.size()>0){
            Database.rollback(sp1);
            throw new SafeClassException(String.join( errorList, ', ' ));
        }
    }

    public class SafeClassException extends Exception   { }
}