// Throwaway data for the PDF regression run. Safe to run again: existing ZZ Regression data is reused.
// Bump the template name when the sections below change.
String templateName = 'ZZ Regression v2';
List<DxCPQ__Document_Template__c> found = [SELECT Id FROM DxCPQ__Document_Template__c WHERE Name = :templateName LIMIT 1];
DxCPQ__Document_Template__c t;
if (found.isEmpty()) {
    t = new DxCPQ__Document_Template__c(Name = templateName, DxCPQ__Related_To_Type__c = 'Account', DxCPQ__IsActive__c = false);
    insert t;
    ContentVersion picture = new ContentVersion(Title = 'ZZ regression picture', PathOnClient = 'zz-regression.png',
        VersionData = EncodingUtil.base64Decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpHwwAAAABJRU5ErkJggg=='));
    insert picture;
    String chart = '{"dxTableV1":{"version":1,"repeat":{"enabled":true,"relationship":"Opportunities","templateRowId":"row1","sortField":"Name","sortDirection":"ASC","limit":10}},'
        + '"dxChartV1":{"version":1,"enabled":true,"type":"donut","title":"ZZREG Chart","categoryField":"Name","palette":"brand","colors":["#2A76CA","#0E2F56","#89AEF8","#1F5DA0","#08182F","#17457A"],'
        + '"series":[{"field":"Amount","label":"Amount","color":"#2A76CA"}]}}';
    // A section with a visibility rule: it belongs to account A only.
    DxCPQ__Rule__c rule = new DxCPQ__Rule__c(DxCPQ__Rule_Expression__c = 'ZZ1');
    insert rule;
    insert new DxCPQ__Rule_Condition__c(Name = 'ZZ1', DxCPQ__Rule__c = rule.Id, DxCPQ__Condition_Field__c = 'Name', DxCPQ__Operator__c = '==',
        DxCPQ__Value__c = 'ZZ Regression Account A');
    insert new List<DxCPQ__Document_Template_Section__c>{
        new DxCPQ__Document_Template_Section__c(Name = 'ZZ only A', DxCPQ__Document_Template__c = t.Id, DxCPQ__Sequence__c = 4, DxCPQ__Type__c = 'Context',
            DxCPQ__Section_Visibility_Rule__c = rule.Id, DxCPQ__Section_Content__c = '<p>ZZREG only for A</p>'),
        new DxCPQ__Document_Template_Section__c(Name = 'ZZ text', DxCPQ__Document_Template__c = t.Id, DxCPQ__Sequence__c = 1, DxCPQ__Type__c = 'Context',
            DxCPQ__Section_Content__c = '<p>Customer: {!Account.Name}</p><p>Revenue: {!Account.AnnualRevenue}</p><p>&lt;&lt;zzgreeting&gt;&gt;</p>'
                + '<p><img src="/sfc/servlet.shepherd/version/download/' + picture.Id + '" width="40" height="40"></p>'),
        new DxCPQ__Document_Template_Section__c(Name = 'ZZ rows', DxCPQ__Document_Template__c = t.Id, DxCPQ__Sequence__c = 2, DxCPQ__Type__c = 'Table',
            DxCPQ__Section_Content__c = '<div><table border="1"><tbody><tr data-rowvalue="1"><td>{!Opportunity.Name}</td><td>{!Opportunity.Amount}</td></tr></tbody></table></div>',
            DxCPQ__Section_Details__c = chart),
        new DxCPQ__Document_Template_Section__c(Name = 'Footer', DxCPQ__Document_Template__c = t.Id, DxCPQ__Sequence__c = 3, DxCPQ__Type__c = 'Footer',
            DxCPQ__Section_Content__c = '{"sectionsCount":"1","displaypagesequence":false,"sectionsContent":[{"value":"<p>ZZREG footer {!Account.Name}</p>","indexvar":0,"key":"b:0"}]}')
    };
    insert new DxCPQ__Translator__c(Name = 'zzgreeting', DxCPQ__FieldValue__c = 'zzgreeting', DxCPQ__Language__c = 'en_US',
        DxCPQ__Translated_Value__c = 'ZZREG translated greeting', DxCPQ__DocumentTemplate__c = t.Id);
    t.DxCPQ__IsActive__c = true;
    update t;
} else {
    t = found[0];
}
List<Id> accounts = new List<Id>();
for (String letter : new List<String>{ 'A', 'B' }) {
    String name = 'ZZ Regression Account ' + letter;
    List<Account> existing = [SELECT Id FROM Account WHERE Name = :name LIMIT 1];
    if (existing.isEmpty()) {
        Account a = new Account(Name = name, AnnualRevenue = 1250000);
        insert a;
        insert new List<Opportunity>{
            new Opportunity(Name = 'ZZREG Opp ' + letter + '1', AccountId = a.Id, Amount = 40000, StageName = 'Prospecting', CloseDate = Date.today()),
            new Opportunity(Name = 'ZZREG Opp ' + letter + '2', AccountId = a.Id, Amount = 60000, StageName = 'Prospecting', CloseDate = Date.today())
        };
        existing.add(a);
    }
    accounts.add(existing[0].Id);
}
System.debug(LoggingLevel.ERROR, 'ZZREG,' + t.Id + ',' + String.join(accounts, ',') + ',');
