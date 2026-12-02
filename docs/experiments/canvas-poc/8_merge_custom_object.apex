Id lockId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Canvas Lock Test' LIMIT 1].Id;
DxCPQ__Document_Template__c tD = new DxCPQ__Document_Template__c(Name='ZZ Merge Doc', DxCPQ__Related_To_Type__c='DxCPQ__Document__c'); insert tD;
insert new DxCPQ__Document_Template_Section__c(DxCPQ__Document_Template__c = tD.Id, Name='Anchor', DxCPQ__Type__c='Context', DxCPQ__Sequence__c=0, DxCPQ__Section_Content__c='<p></p>');
DxCPQ__Document__c d = new DxCPQ__Document__c(DxCPQ__Document_Template__c = lockId, DxCPQ__Document_Body__c = 'ZZ merge record body');
insert d;
List<String> dd = new List<String>{
 'D1 custom field {!DxCPQ__Document__c.DxCPQ__Document_Body__c}',
 'D2 custom lookup parent {!DxCPQ__Document__c.DxCPQ__Document_Template__r.Name}',
 'D3 custom grandparent {!DxCPQ__Document__c.DxCPQ__Document_Template__r.DxCPQ__Parent_Template__r.Name}',
 'D4 custom parent to std owner {!DxCPQ__Document__c.DxCPQ__Document_Template__r.Owner.Name}',
 'D5 std lookup {!DxCPQ__Document__c.CreatedBy.Name}',
 'D6 custom parent custom field {!DxCPQ__Document__c.DxCPQ__Document_Template__r.DxCPQ__Related_To_Type__c}',
 'D7 custom grandparent custom field {!DxCPQ__Document__c.DxCPQ__Document_Template__r.DxCPQ__Parent_Template__r.DxCPQ__Related_To_Type__c}',
 'D8 custom grandparent to std owner profile {!DxCPQ__Document__c.DxCPQ__Document_Template__r.DxCPQ__Parent_Template__r.Owner.Profile.Name}',
 'D9 custom field of parent (description) {!DxCPQ__Document__c.DxCPQ__Document_Template__r.DxCPQ__Description__c}',
 'D10 wrong rel {!DxCPQ__Document__c.DxCPQ__Document_Template__c.Name}'
};
List<Object> blocks = new List<Object>(); Integer i = 0;
for (String s : dd) { blocks.add(new Map<String, Object>{ 'key' => 'k' + i, 'sectionId' => null, 'text' => s, 'newPage' => false }); i++; }
String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => new List<Object>() });
try { System.debug('MFDOC9 ' + DxCPQ.DxcCanvasController.createPreview(tD.Id, d.Id, payload)); } catch (Exception e) { System.debug('MFERR ' + e.getMessage() + ' @ ' + e.getStackTraceString()); }