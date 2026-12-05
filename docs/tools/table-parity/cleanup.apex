List<DxCPQ__Document_Template__c> templates = [
    SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Parity Test'
];
Set<Id> templateIds = new Map<Id, DxCPQ__Document_Template__c>(templates).keySet();
if (!templateIds.isEmpty()) {
    delete [SELECT Id FROM DxCPQ__Document_Template_Section__c WHERE Document_Template__c IN :templateIds AND Name LIKE 'ZZ Parity %'];
    delete templates;
}
System.debug('ZZ_PARITY_CLEANED templates=' + templates.size());
