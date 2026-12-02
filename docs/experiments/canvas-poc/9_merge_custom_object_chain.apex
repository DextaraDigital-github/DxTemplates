DxCPQ__ZZ_Merge_Node__c n1 = new DxCPQ__ZZ_Merge_Node__c(Name='Node Grand', DxCPQ__ZZ_Text__c='grand-text', DxCPQ__ZZ_Amount__c=3000.5, DxCPQ__ZZ_Date__c=Date.newInstance(2024,1,15)); insert n1;
DxCPQ__ZZ_Merge_Node__c n2 = new DxCPQ__ZZ_Merge_Node__c(Name='Node Parent', DxCPQ__ZZ_Text__c='parent-text', DxCPQ__ZZ_Amount__c=2000, DxCPQ__ZZ_Date__c=Date.newInstance(2025,6,30), DxCPQ__ZZ_Parent__c=n1.Id); insert n2;
Account a = [SELECT Id FROM Account WHERE Name='ZZ Child Co' LIMIT 1];
DxCPQ__ZZ_Merge_Node__c n3 = new DxCPQ__ZZ_Merge_Node__c(Name='Node Child', DxCPQ__ZZ_Text__c='child-text', DxCPQ__ZZ_Amount__c=1000.25, DxCPQ__ZZ_Date__c=Date.newInstance(2026,12,2), DxCPQ__ZZ_Parent__c=n2.Id, DxCPQ__ZZ_Account__c=a.Id); insert n3;
a.DxCPQ__ZZ_Custom__c = 'acct-custom'; a.DxCPQ__ZZ_Node__c = n3.Id; update a;
DxCPQ__Document_Template__c tN = new DxCPQ__Document_Template__c(Name='ZZ Merge Node', DxCPQ__Related_To_Type__c='DxCPQ__ZZ_Merge_Node__c'); insert tN;
insert new DxCPQ__Document_Template_Section__c(DxCPQ__Document_Template__c = tN.Id, Name='Anchor', DxCPQ__Type__c='Context', DxCPQ__Sequence__c=0, DxCPQ__Section_Content__c='<p></p>');
Id tA = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name='ZZ Canvas Edit Test' LIMIT 1].Id;
List<String> nn = new List<String>{
 'N1 own text {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Text__c}', 'N2 own amount {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Amount__c}', 'N3 own date {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Date__c}',
 'N4 custom parent {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Parent__r.Name}', 'N5 custom parent field {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Text__c}',
 'N6 custom grandparent {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Parent__r.Name}',
 'N7 custom grandparent field {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Text__c}',
 'N8 custom to std account {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Account__r.Name}', 'N9 custom to std to std {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Account__r.Parent.Name}',
 'N10 custom to std to custom field {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Account__r.DxCPQ__ZZ_Custom__c}',
 'N11 custom to std to std to std owner {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Account__r.Parent.Parent.Owner.Name}',
 'N12 grandparent amount {!DxCPQ__ZZ_Merge_Node__c.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Amount__c}', 'N13 owner {!DxCPQ__ZZ_Merge_Node__c.Owner.Name}'
};
List<String> aa = new List<String>{
 'A1 acct custom field {!Account.DxCPQ__ZZ_Custom__c}', 'A2 std to custom node name {!Account.DxCPQ__ZZ_Node__r.Name}', 'A3 std to custom field {!Account.DxCPQ__ZZ_Node__r.DxCPQ__ZZ_Text__c}',
 'A4 std to custom to custom {!Account.DxCPQ__ZZ_Node__r.DxCPQ__ZZ_Parent__r.Name}', 'A5 std to custom grandparent {!Account.DxCPQ__ZZ_Node__r.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Parent__r.Name}',
 'A6 std to custom grand text {!Account.DxCPQ__ZZ_Node__r.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Parent__r.DxCPQ__ZZ_Text__c}', 'A7 std parent to node {!Account.Parent.Name}'
};
for (Integer r = 0; r < 2; r++) {
  List<Object> blocks = new List<Object>(); Integer i = 0;
  for (String s : (r == 0 ? nn : aa)) { blocks.add(new Map<String, Object>{ 'key' => 'k' + i, 'sectionId' => null, 'text' => s, 'newPage' => false }); i++; }
  String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => new List<Object>() });
  try { System.debug('MFDOC' + r + ' ' + DxCPQ.DxcCanvasController.createPreview(r == 0 ? tN.Id : tA, r == 0 ? n3.Id : a.Id, payload)); } catch (Exception e) { System.debug('MFERR' + r + ' ' + e.getMessage() + ' @ ' + e.getStackTraceString()); }
}