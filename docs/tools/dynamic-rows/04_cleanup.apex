// Delete only the ZZ Dyn Test template, generated preview and child rows created by this fixture.
List<DxCPQ__Document_Template__c> templates = [
    SELECT Id FROM DxCPQ__Document_Template__c
    WHERE Name = 'ZZ Dyn Test' AND DxCPQ__Description__c = 'ZZ Dyn disposable dynamic rows PDF verification'
    AND CreatedById = :UserInfo.getUserId()
];
Set<Id> templateIds = new Map<Id, DxCPQ__Document_Template__c>(templates).keySet();
if (!templateIds.isEmpty()) {
    List<DxCPQ__Document__c> previewDocuments = [
        SELECT Id FROM DxCPQ__Document__c WHERE DxCPQ__Document_Template__c IN :templateIds
    ];
    Set<String> attachmentNames = new Set<String>();
    for (DxCPQ__Document__c document : previewDocuments) {
        attachmentNames.add('ZZ Dyn Test ' + document.Id + '.pdf');
    }
    Account parent = [SELECT Id FROM Account WHERE Name = 'ZZ Dyn Test' AND CreatedById = :UserInfo.getUserId() LIMIT 1];
    List<Attachment> previews = [
        SELECT Id FROM Attachment
        WHERE ParentId = :parent.Id AND CreatedById = :UserInfo.getUserId() AND Name IN :attachmentNames
    ];
    if (!previews.isEmpty()) { delete previews; }
    if (!previewDocuments.isEmpty()) { delete previewDocuments; }
    List<DxCPQ__Document_Template_Section__c> sections = [
        SELECT Id FROM DxCPQ__Document_Template_Section__c WHERE DxCPQ__Document_Template__c IN :templateIds
    ];
    if (!sections.isEmpty()) { delete sections; }
    for (DxCPQ__Document_Template__c template : templates) { template.DxCPQ__Parent_Template__c = null; }
    update templates;
    delete templates;
}

List<Account> parents = [
    SELECT Id FROM Account WHERE Name = 'ZZ Dyn Test' AND CreatedById = :UserInfo.getUserId()
];
if (!parents.isEmpty()) {
    Set<Id> parentIds = new Map<Id, Account>(parents).keySet();
    List<Opportunity> children = [
        SELECT Id FROM Opportunity
        WHERE AccountId IN :parentIds
        AND CreatedById = :UserInfo.getUserId()
        AND Name IN ('ZZ Dyn Test A & Sons', 'ZZ Dyn Test B')
    ];
    if (!children.isEmpty()) { delete children; }
    delete parents;
}
System.debug('ZZ_DYN_CLEANUP templates=' + templates.size());
