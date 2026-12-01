// Makes a throwaway copy of the "Grant Proposal" sample template ("ZZ Canvas Edit Test") for testing the canvas editing without touching the sample.
// Run: sf apex run --file ... -o <canvas dev org>. Delete the copy afterwards from the template list (own throwaway rows only).
DxCPQ__Document_Template__c source = [SELECT Id, Name, DxCPQ__Related_To_Type__c, DxCPQ__Description__c, DxCPQ__PDF_Page_Properties__c FROM DxCPQ__Document_Template__c WHERE Name = 'Grant Proposal' LIMIT 1];
DxCPQ__Document_Template__c copy = new DxCPQ__Document_Template__c(Name = 'ZZ Canvas Edit Test', DxCPQ__Related_To_Type__c = source.DxCPQ__Related_To_Type__c,
    DxCPQ__Description__c = 'throwaway copy for canvas editing tests', DxCPQ__PDF_Page_Properties__c = source.DxCPQ__PDF_Page_Properties__c);
insert copy;
copy.DxCPQ__Parent_Template__c = copy.Id; copy.DxCPQ__Version_Number__c = 1; copy.DxCPQ__External_ID__c = copy.Id;
update copy;
List<DxCPQ__Document_Template_Section__c> sections = new List<DxCPQ__Document_Template_Section__c>();
for (DxCPQ__Document_Template_Section__c s : [SELECT Name, DxCPQ__Type__c, DxCPQ__Sequence__c, DxCPQ__Section_Content__c, DxCPQ__New_Page__c, DxCPQ__DisplaySectionName__c, DxCPQ__Header_Content__c, DxCPQ__Section_Details__c
                                              FROM DxCPQ__Document_Template_Section__c WHERE DxCPQ__Document_Template__c = :source.Id ORDER BY DxCPQ__Sequence__c]) {
    DxCPQ__Document_Template_Section__c c = s.clone(false, true, false, false);
    c.DxCPQ__Document_Template__c = copy.Id;
    sections.add(c);
}
insert sections;
System.debug('THROWAWAY ' + copy.Id + ' sections=' + sections.size());
