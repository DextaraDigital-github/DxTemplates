// Delete only the records created by the ZZ Nest scripts in this directory.
List<DxCPQ__Document_Template__c> templates = [
    SELECT Id, Name FROM DxCPQ__Document_Template__c
    WHERE (Name = 'ZZ Nest Test' AND DxCPQ__Description__c = 'ZZ Nest disposable section embedding matrix')
       OR (Name = 'ZZ Nest Other' AND DxCPQ__Description__c = 'ZZ Nest cross-template isolation fixture')
];
Set<Id> templateIds = new Map<Id, DxCPQ__Document_Template__c>(templates).keySet();
if (!templateIds.isEmpty()) {
    Map<Id, String> templateNames = new Map<Id, String>();
    for (DxCPQ__Document_Template__c template : templates) { templateNames.put(template.Id, template.Name); }
    List<DxCPQ__Document__c> generatedDocuments = [
        SELECT Id, DxCPQ__Document_Template__c
        FROM DxCPQ__Document__c WHERE DxCPQ__Document_Template__c IN :templateIds
    ];
    Set<String> generatedPdfNames = new Set<String>();
    for (DxCPQ__Document__c document : generatedDocuments) {
        String prefix = templateNames.get(document.DxCPQ__Document_Template__c) == 'ZZ Nest Other'
            ? 'ZZ Nest Quoted Bands '
            : 'ZZ Nest Test ';
        generatedPdfNames.add(prefix + document.Id + '.pdf');
    }
    if (!generatedPdfNames.isEmpty()) {
        Account account = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1];
        List<Attachment> testPdfs = [
            SELECT Id FROM Attachment
            WHERE ParentId = :account.Id AND CreatedById = :UserInfo.getUserId() AND Name IN :generatedPdfNames
        ];
        if (!testPdfs.isEmpty()) { delete testPdfs; }
    }
    if (!generatedDocuments.isEmpty()) { delete generatedDocuments; }

    List<DxCPQ__Document_Template_Section__c> sections = [
        SELECT Id, Name, Section_Visibility_Rule__c
        FROM DxCPQ__Document_Template_Section__c WHERE DxCPQ__Document_Template__c IN :templateIds
    ];
    Set<Id> ruleIds = new Set<Id>();
    for (DxCPQ__Document_Template_Section__c section : sections) {
        if (section.Name == 'ZZ Nest Hidden Table' && section.Section_Visibility_Rule__c != null) {
            ruleIds.add(section.Section_Visibility_Rule__c);
        }
    }
    if (!sections.isEmpty()) { delete sections; }

    List<DxCPQ__Translator__c> translations = [
        SELECT Id FROM DxCPQ__Translator__c WHERE DxCPQ__DocumentTemplate__c IN :templateIds AND Name = 'ZZ Nest Translation'
    ];
    if (!translations.isEmpty()) { delete translations; }

    List<ContentVersion> images = [
        SELECT Id, ContentDocumentId FROM ContentVersion
        WHERE Title = 'ZZ Nest Image' AND FirstPublishLocationId IN :templateIds
    ];
    Set<Id> contentDocumentIds = new Set<Id>();
    for (ContentVersion version : images) { contentDocumentIds.add(version.ContentDocumentId); }

    if (!ruleIds.isEmpty()) {
        List<DxCPQ__Rule__c> rules = [
            SELECT Id FROM DxCPQ__Rule__c
            WHERE Id IN :ruleIds AND Name = 'ZZ Nest Hidden Rule'
        ];
        List<DxCPQ__Rule_Condition__c> conditions = [
            SELECT Id FROM DxCPQ__Rule_Condition__c WHERE DxCPQ__Rule__c IN :ruleIds AND Name = 'Condition1'
        ];
        if (!conditions.isEmpty()) { delete conditions; }
        if (!rules.isEmpty()) { delete rules; }
    }
    if (!contentDocumentIds.isEmpty()) {
        List<ContentDocument> documents = [SELECT Id FROM ContentDocument WHERE Id IN :contentDocumentIds];
        if (!documents.isEmpty()) { delete documents; }
    }
    for (DxCPQ__Document_Template__c template : templates) { template.DxCPQ__Parent_Template__c = null; }
    if (!templates.isEmpty()) { update templates; delete templates; }
}

List<DxCPQ__Document_Clause__c> clauses = [SELECT Id FROM DxCPQ__Document_Clause__c WHERE Name = 'ZZ Nest Clause' AND DxCPQ__External_ID__c = 'ZZ Nest Clause'];
if (!clauses.isEmpty()) { delete clauses; }
System.debug('ZZ_NEST_CLEANUP templates=' + templates.size());
