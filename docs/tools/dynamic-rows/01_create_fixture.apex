// Create only ZZ Dyn Test records. 04_cleanup.apex deletes these exact records.
if ([SELECT COUNT() FROM Account WHERE Name = 'ZZ Dyn Test'] != 0
    || [SELECT COUNT() FROM DxCPQ__Document_Template__c WHERE Name = 'ZZ Dyn Test'] != 0
    || [SELECT COUNT() FROM Opportunity WHERE Name IN ('ZZ Dyn Test A & Sons', 'ZZ Dyn Test B')] != 0) {
    throw new IllegalArgumentException('A ZZ Dyn Test fixture already exists; run 04_cleanup.apex before recreating it.');
}

Account parent = new Account(Name = 'ZZ Dyn Test');
insert parent;
insert new List<Opportunity>{
    new Opportunity(Name='ZZ Dyn Test A & Sons', AccountId=parent.Id, StageName='Prospecting', CloseDate=Date.today().addDays(1), Amount=12.50),
    new Opportunity(Name='ZZ Dyn Test B', AccountId=parent.Id, StageName='Prospecting', CloseDate=Date.today().addDays(2), Amount=99.00)
};

DxCPQ__Document_Template__c template = new DxCPQ__Document_Template__c(
    Name='ZZ Dyn Test',
    DxCPQ__Related_To_Type__c='Account',
    DxCPQ__Description__c='ZZ Dyn disposable dynamic rows PDF verification'
);
insert template;
template.DxCPQ__Parent_Template__c = template.Id;
template.DxCPQ__Version_Number__c = 1;
template.DxCPQ__External_ID__c = template.Id;
update template;

String content = '<div style=""><table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif; font-size: large; table-layout: auto; width: 100%; border: none;">'
    + '<thead><tr class="myclass1" style="font-size:14px;"><th scope="col" style="font-size: 12px; color: #000000; background-color: #efefef; border: 1px solid #000000;"><div>Name</div></th>'
    + '<th scope="col" style="font-size: 12px; color: #000000; background-color: #efefef; border: 1px solid #000000;"><div>Amount</div></th></tr></thead><tbody>'
    + '<tr data-rowvalue="1"><td scope="col" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div data-id="row1col1div" class="hiddencells">{!Opportunity.Name}</div></td>'
    + '<td scope="col" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div data-id="row1col2div" class="hiddencells">{!Opportunity.Amount}</div></td></tr>'
    + '<tr data-rowvalue="2"><td scope="col" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div>Selected total</div></td>'
    + '<td scope="col" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div>{{total:Amount}}</div></td></tr>'
    + '</tbody></table></div>';
String details = JSON.serialize(new Map<String, Object>{
    'rownumber' => 2,
    'colnumber' => 2,
    'serialNumberColumn' => false,
    'headersIncluded' => true,
    'newPage' => false,
    'dxTableV1' => new Map<String, Object>{
        'version' => 1,
        'repeat' => new Map<String, Object>{
            'enabled' => true,
            'relationship' => 'Opportunities',
            'templateRowId' => 'row1',
            'sortField' => 'Name',
            'sortDirection' => 'ASC',
            'limit' => 1
        }
    }
});
insert new DxCPQ__Document_Template_Section__c(
    Name='ZZ Dyn Rows',
    DxCPQ__Document_Template__c=template.Id,
    DxCPQ__Type__c='Table',
    DxCPQ__Sequence__c=0,
    DxCPQ__Section_Content__c=content,
    DxCPQ__Section_Details__c=details
);
System.debug('ZZ_DYN_TEMPLATE ' + template.Id);
System.debug('ZZ_DYN_PARENT ' + parent.Id);
