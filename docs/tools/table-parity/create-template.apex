if ([SELECT COUNT() FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Parity Test'] > 0) {
    throw new IllegalArgumentException('A template named ZZ Parity Test already exists; refusing to create a duplicate.');
}
DxCPQ__Document_Template__c template = new DxCPQ__Document_Template__c(
    Name = 'ZZ Parity Test',
    DxCPQ__Related_To_Type__c = 'Account',
    DxCPQ__Description__c = 'ZZ Parity Test temporary PDF parity run',
    DxCPQ__IsActive__c = false
);
insert template;
template.DxCPQ__Parent_Template__c = template.Id;
template.DxCPQ__Version_Number__c = 1;
template.DxCPQ__External_ID__c = template.Id;
update template;
System.debug('ZZ_PARITY_TEMPLATE ' + template.Id);
