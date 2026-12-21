// Safe cleanup script: deletes ONLY fixture records named 'ZZ ...' (and their dependent documents,
// attachments, files, rules, sections, translations, clauses, tasks, projects, opps, contacts, accounts).

// 1. Delete Documents, Translators, Sections, Rules, and Templates named 'ZZ %'
List<DxCPQ__Document_Template__c> tpls = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name LIKE 'ZZ %'];
if (!tpls.isEmpty()) {
    Set<Id> tplIds = new Map<Id, DxCPQ__Document_Template__c>(tpls).keySet();
    delete [SELECT Id FROM DxCPQ__Document__c WHERE DxCPQ__Document_Template__c IN :tplIds];
    delete [SELECT Id FROM DxCPQ__Translator__c WHERE DxCPQ__DocumentTemplate__c IN :tplIds];
    List<DxCPQ__Document_Template_Section__c> secs = [
        SELECT Id, DxCPQ__RuleId__c, DxCPQ__Section_Visibility_Rule__c
        FROM DxCPQ__Document_Template_Section__c
        WHERE DxCPQ__Document_Template__c IN :tplIds
    ];
    Set<Id> ruleIds = new Set<Id>();
    for (DxCPQ__Document_Template_Section__c s : secs) {
        if (s.DxCPQ__RuleId__c != null) { ruleIds.add(s.DxCPQ__RuleId__c); }
        if (s.DxCPQ__Section_Visibility_Rule__c != null) { ruleIds.add(s.DxCPQ__Section_Visibility_Rule__c); }
    }
    if (!secs.isEmpty()) { delete secs; }
    if (!ruleIds.isEmpty()) { delete [SELECT Id FROM DxCPQ__Rule__c WHERE Id IN :ruleIds]; }
    delete tpls;
}

// 2. Delete Clauses, Files, and Attachments named 'ZZ %'
delete [SELECT Id FROM DxCPQ__Document_Clause__c WHERE Name LIKE 'ZZ %'];
delete [SELECT Id FROM ContentDocument WHERE Title LIKE 'ZZ %'];
delete [SELECT Id FROM Attachment WHERE Name LIKE 'ZZ %'];

// 3. Delete ZZ Tasks, Projects, OpportunityLineItems, Opportunities, Contacts, Accounts
delete [SELECT Id FROM ZZ_Task__c WHERE Name LIKE 'ZZ %' OR Project__r.Name LIKE 'ZZ %'];
delete [SELECT Id FROM ZZ_Project__c WHERE Name LIKE 'ZZ %'];
delete [SELECT Id FROM OpportunityLineItem WHERE Opportunity.Name LIKE 'ZZ %'];
delete [SELECT Id FROM Opportunity WHERE Name LIKE 'ZZ %'];
delete [SELECT Id FROM Contact WHERE LastName LIKE 'ZZ %'];
delete [SELECT Id FROM Account WHERE Name LIKE 'ZZ %'];

// 4. Remove ZZ_Project__c language field mapping
delete [SELECT Id FROM DxCPQ__Dx_Language_Field__c WHERE DxCPQ__Object_API_Name__c = 'ZZ_Project__c'];

System.debug('ZZ FIXTURES CLEANUP COMPLETE.');
