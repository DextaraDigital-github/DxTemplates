// Diagnose the target org's actual merge/visibility order without creating or changing any records.
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Nest Test' LIMIT 1].Id;
Id accountId = [SELECT Id FROM Account WHERE Name = 'Datamatics' LIMIT 1].Id;
List<DxCPQ__Document_Template_Section__c> sections = [
    SELECT Id, Name, Type__c, Sequence__c, Section_Content__c, Section_Visibility_Rule__c
    FROM DxCPQ__Document_Template_Section__c
    WHERE Document_Template__c = :templateId
    ORDER BY Sequence__c
];
List<DxCPQ__Document_Template_Section__c> merged = DxCPQ.MergeFieldsClass.mergefieldsMethod(
    sections,
    accountId,
    new Map<String, Object>()
);
for (DxCPQ__Document_Template_Section__c section : merged) {
    if (new Set<String>{ 'ZZ Nest Hidden Host', 'ZZ Nest Hidden Table', 'ZZ Nest New Page Embed Host', 'ZZ Nest New Page Table', 'ZZ Nest Pinned Child', 'ZZ Nest Pin Host' }.contains(section.Name)) {
        System.debug('ZZ_NEST_MERGED ' + section.Name + ' type=' + section.Type__c + ' content=' + section.Section_Content__c);
    }
}
List<DxCPQ__Document_Template_Section__c> prepared = DxCPQ.DisplayPDFController.getTemplateSectionsForRecord(templateId, accountId);
for (DxCPQ__Document_Template_Section__c section : prepared) {
    if (new Set<String>{ 'ZZ Nest Hidden Host', 'ZZ Nest Hidden Table', 'ZZ Nest New Page Embed Host', 'ZZ Nest New Page Table', 'ZZ Nest Pinned Child', 'ZZ Nest Pin Host' }.contains(section.Name)) {
        System.debug('ZZ_NEST_PREPARED ' + section.Name + ' type=' + section.Type__c + ' content=' + section.Section_Content__c);
    }
}
