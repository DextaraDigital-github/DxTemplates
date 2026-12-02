Account a = [SELECT Id, Name, Industry, AnnualRevenue, Phone, NumberOfEmployees, CreatedDate, Owner.Name, Website, BillingCity FROM Account WHERE Name = 'Datamatics' LIMIT 1];
System.debug('MFDATA name=' + a.Name + ' industry=' + a.Industry + ' rev=' + a.AnnualRevenue + ' phone=' + a.Phone + ' emp=' + a.NumberOfEmployees + ' created=' + a.CreatedDate + ' owner=' + a.Owner.Name + ' web=' + a.Website + ' city=' + a.BillingCity);
Id templateId = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Canvas Edit Test' LIMIT 1].Id;
List<String> cases = new List<String>{
 'name:{!Account.Name}', 'industry:{!Account.Industry}', 'revenue:{!Account.AnnualRevenue}', 'phone:{!Account.Phone}',
 'employees:{!Account.NumberOfEmployees}', 'created:{!Account.CreatedDate}', 'owner:{!Account.Owner.Name}', 'web:{!Account.Website}',
 'city:{!Account.BillingCity}', 'twice:{!Account.Name} and {!Account.Name}', 'bad:{!Account.NoSuchField__c}', 'badobj:{!Contact.LastName}',
 'lower:{!account.name}', 'spaces:{! Account.Name }', 'html:<b>{!Account.Name}</b>'
};
List<Object> blocks = new List<Object>();
Integer i = 0;
for (String c : cases) { blocks.add(new Map<String, Object>{ 'key' => 'k' + i, 'sectionId' => null, 'text' => c, 'newPage' => false }); i++; }
String payload = JSON.serialize(new Map<String, Object>{ 'blocks' => blocks, 'pinned' => new List<Object>() });
System.debug('MFDOC ' + DxCPQ.DxcCanvasController.createPreview(templateId, a.Id, payload));