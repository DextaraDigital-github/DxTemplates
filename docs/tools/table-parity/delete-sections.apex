List<DxCPQ__Document_Template_Section__c> sections = [
    SELECT Id
    FROM DxCPQ__Document_Template_Section__c
    WHERE DxCPQ__Document_Template__r.Name = 'ZZ Parity Test'
    AND Name LIKE 'ZZ Parity %'
];
delete sections;
System.debug('ZZ_PARITY_OLD_SECTIONS_DELETED ' + sections.size());
