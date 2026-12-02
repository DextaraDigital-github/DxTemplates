Account g = new Account(Name='ZZ Grand Co', Industry='Energy', Phone='111-GRAND'); insert g;
Account p = new Account(Name='ZZ Parent Co', Industry='Finance', ParentId=g.Id, Phone='222-PARENT'); insert p;
Account ch = new Account(Name='ZZ Child Co', Industry='Retail', ParentId=p.Id); insert ch;
Opportunity o = new Opportunity(Name='ZZ Merge Opp 1', AccountId=ch.Id, StageName='Prospecting', CloseDate=Date.today().addDays(30), Amount=12345.67); insert o;
Id tA = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name='ZZ Canvas Edit Test' LIMIT 1].Id;
Id tO = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name='ZZ Merge Opp' LIMIT 1].Id;
List<String> aa = new List<String>{
 'A1 parent {!Account.Parent.Name}', 'A2 grandparent {!Account.Parent.Parent.Name}', 'A3 grandparent industry {!Account.Parent.Parent.Industry}',
 'A4 parent phone {!Account.Parent.Phone}', 'A5 grandparent owner {!Account.Parent.Parent.Owner.Name}', 'A6 four levels up (none) [{!Account.Parent.Parent.Parent.Name}]',
 'A7 parent owner profile {!Account.Parent.Owner.Profile.Name}'
};
List<String> oo = new List<String>{
 'O1 {!Opportunity.Name}', 'O2 stage {!Opportunity.StageName}', 'O3 amount {!Opportunity.Amount}', 'O4 close {!Opportunity.CloseDate}',
 'O5 account {!Opportunity.Account.Name}', 'O6 acct parent {!Opportunity.Account.Parent.Name}', 'O7 acct grandparent {!Opportunity.Account.Parent.Parent.Name}',
 'O8 grandparent phone {!Opportunity.Account.Parent.Parent.Phone}', 'O9 owner {!Opportunity.Owner.Name}', 'O10 acct owner profile {!Opportunity.Account.Owner.Profile.Name}'
};
for (Integer r = 0; r < 2; r++) {
  List<Object> blocks = new List<Object>(); Integer i = 0;
  for (String s : (r == 0 ? aa : oo)) { blocks.add(new Map<String, Object>{ 'key' => 'k' + i, 'sectionId' => null, 'text' => s, 'newPage' => false }); i++; }
  String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => new List<Object>() });
  System.debug('MFDOC' + r + ' ' + DxCPQ.DxcCanvasController.createPreview(r == 0 ? tA : tO, r == 0 ? ch.Id : o.Id, payload));
}