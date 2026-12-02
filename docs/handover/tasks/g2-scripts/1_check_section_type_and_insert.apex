// Phase A script 1: inspect Type__c picklist and test inserting a Context section with positioned HTML.
Schema.DescribeFieldResult dfr = Document_Template_Section__c.Type__c.getDescribe();
System.debug('RESTRICTED_PICKLIST=' + dfr.isRestrictedPicklist());
for (Schema.PicklistEntry pe : dfr.getPicklistValues()) {
    System.debug('PICKLIST_ENTRY=' + pe.getValue() + '|active=' + pe.isActive());
}

Document_Template__c t = new Document_Template__c(
    Name = 'ZZ_G2_PhaseA_Throwaway',
    Related_To_Type__c = 'Account'
);
insert t;

Document_Template_Section__c s = new Document_Template_Section__c(
    Name = 'ZZ_G2_Pin',
    Document_Template__c = t.Id,
    Type__c = 'Context',
    Sequence__c = 1,
    Section_Content__c = '<div style="position:relative; height:0;"><div style="position:absolute; left:10mm; top:20mm; width:50mm;">PIN {!Account.Name}</div></div>'
);
insert s;
System.debug('INSERTED_SECTION_ID=' + s.Id);

delete s;
delete t;
System.debug('CLEANED_UP=true');
