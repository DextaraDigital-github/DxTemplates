// Read-only check of the stored Header/Footer payload after embedding a normal editor-style table.
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Nest Other' LIMIT 1].Id;
DxCPQ__Document__c document = [
    SELECT Document_Content__c FROM DxCPQ__Document__c
    WHERE DxCPQ__Document_Template__c = :templateId
    ORDER BY CreatedDate DESC LIMIT 1
];
try {
    JSON.deserializeUntyped(document.Document_Content__c);
    System.debug('ZZ_NEST_QUOTED_HEADER_JSON_VALID');
} catch (Exception ex) {
    System.debug('ZZ_NEST_QUOTED_HEADER_JSON_INVALID ' + ex.getTypeName() + ': ' + ex.getMessage());
    System.debug('ZZ_NEST_QUOTED_HEADER_JSON_START ' + document.Document_Content__c.left(Math.min(500, document.Document_Content__c.length())));
}
