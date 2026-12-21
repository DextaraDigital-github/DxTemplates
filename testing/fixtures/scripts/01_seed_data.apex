// Safe-to-rerun seed script creating Accounts, Contacts, Opportunities + OpportunityLineItems,
// ZZ_Project__c records, and ZZ_Task__c children. Only touches records named 'ZZ ...'.
// Compiles and runs in both the DxCPQ packaging org and subscriber orgs.

// 1. Clean up prior ZZ data in child-to-parent order
delete [SELECT Id FROM ZZ_Task__c WHERE Name LIKE 'ZZ %' OR Project__r.Name LIKE 'ZZ %'];
delete [SELECT Id FROM ZZ_Project__c WHERE Name LIKE 'ZZ %'];
delete [SELECT Id FROM OpportunityLineItem WHERE Opportunity.Name LIKE 'ZZ %'];
delete [SELECT Id FROM Opportunity WHERE Name LIKE 'ZZ %'];
delete [SELECT Id FROM Contact WHERE LastName LIKE 'ZZ %'];
delete [SELECT Id FROM Account WHERE Name LIKE 'ZZ %'];

// 2. Ensure Standard Pricebook is active and reuse/create 10 ZZ Products
Pricebook2 stdPb = [SELECT Id, IsActive FROM Pricebook2 WHERE IsStandard = true LIMIT 1];
if (!stdPb.IsActive) {
    stdPb.IsActive = true;
    update stdPb;
}

Map<String, Product2> existingProds = new Map<String, Product2>();
for (Product2 p : [SELECT Id, Name FROM Product2 WHERE Name LIKE 'ZZ Product %']) {
    existingProds.put(p.Name, p);
}
List<Product2> newProds = new List<Product2>();
for (Integer i = 1; i <= 10; i++) {
    String pName = 'ZZ Product ' + (i < 10 ? '0' + i : String.valueOf(i));
    if (!existingProds.containsKey(pName)) {
        newProds.add(new Product2(
            Name = pName,
            ProductCode = 'ZZ-PRD-' + i,
            Family = Math.mod(i, 2) == 0 ? 'Services' : 'Software',
            IsActive = true,
            Description = 'Fixture product ' + i + ' for DxTemplates testing.'
        ));
    }
}
if (!newProds.isEmpty()) {
    insert newProds;
    for (Product2 p : newProds) { existingProds.put(p.Name, p); }
}

Map<Id, PricebookEntry> pbeByProd = new Map<Id, PricebookEntry>();
for (PricebookEntry pbe : [
    SELECT Id, Product2Id, UnitPrice
    FROM PricebookEntry
    WHERE Pricebook2Id = :stdPb.Id AND Product2Id IN :existingProds.values() AND IsActive = true
]) {
    pbeByProd.put(pbe.Product2Id, pbe);
}
List<PricebookEntry> newPbes = new List<PricebookEntry>();
Integer pIdx = 1;
for (Product2 p : existingProds.values()) {
    if (!pbeByProd.containsKey(p.Id)) {
        newPbes.add(new PricebookEntry(
            Pricebook2Id = stdPb.Id,
            Product2Id = p.Id,
            UnitPrice = 150 * pIdx,
            IsActive = true
        ));
    }
    pIdx++;
}
if (!newPbes.isEmpty()) {
    insert newPbes;
    for (PricebookEntry pbe : newPbes) { pbeByProd.put(pbe.Product2Id, pbe); }
}

// 3. Create Accounts
Account acme = new Account(
    Name = 'ZZ Acme Corp',
    Industry = 'Technology',
    Type = 'Customer - Direct',
    NumberOfEmployees = 4500,
    AnnualRevenue = 125000000,
    Phone = '(555) 010-2000',
    Website = 'https://zz-acme.example.com',
    BillingStreet = '100 Fixture Way',
    BillingCity = 'Austin',
    BillingState = 'TX',
    BillingPostalCode = '78701',
    BillingCountry = 'USA',
    Description = 'Primary ZZ test account with high revenue and full child data.'
);
Account beta = new Account(
    Name = 'ZZ Beta Holdings',
    Industry = 'Finance',
    Type = 'Prospect',
    NumberOfEmployees = 85,
    AnnualRevenue = 4200000,
    Phone = '(555) 010-3000',
    Website = 'https://zz-beta.example.com',
    BillingStreet = '200 Ledger Ave',
    BillingCity = 'Chicago',
    BillingState = 'IL',
    BillingPostalCode = '60601',
    BillingCountry = 'USA',
    Description = 'Secondary ZZ test account for negative visibility-rule evaluation.'
);
Account gamma = new Account(
    Name = 'ZZ Gamma Global',
    Industry = 'Manufacturing',
    Type = 'Customer - Channel',
    NumberOfEmployees = 1200,
    AnnualRevenue = 48000000,
    Phone = '(555) 010-4000',
    BillingCity = 'Munich',
    BillingCountry = 'Germany',
    Description = 'Third ZZ test account for multi-record combined PDF generation.'
);
insert new List<Account>{ acme, beta, gamma };

// 4. Create 120 Contacts (100 on ZZ Acme Corp, 10 each on Beta & Gamma)
List<String> depts = new List<String>{ 'Engineering', 'Finance', 'Legal', 'Operations', 'Sales' };
List<Contact> contacts = new List<Contact>();
for (Integer i = 1; i <= 120; i++) {
    Id accId = i <= 100 ? acme.Id : (i <= 110 ? beta.Id : gamma.Id);
    String num = i < 10 ? '00' + i : (i < 100 ? '0' + i : String.valueOf(i));
    contacts.add(new Contact(
        AccountId = accId,
        FirstName = 'ZZ',
        LastName = 'ZZ Contact ' + num,
        Title = Math.mod(i, 4) == 0 ? 'VP ' + depts[Math.mod(i, depts.size())] : 'Manager ' + depts[Math.mod(i, depts.size())],
        Department = depts[Math.mod(i, depts.size())],
        Email = 'zz.contact.' + num + '@example.com',
        Phone = '(555) 200-' + (1000 + i),
        MailingCity = i <= 100 ? 'Austin' : (i <= 110 ? 'Chicago' : 'Munich'),
        MailingCountry = i <= 110 ? 'USA' : 'Germany'
    ));
}
insert contacts;

// 5. Create 120 Opportunities (100 on ZZ Acme Corp, 10 each on Beta & Gamma)
List<String> stages = new List<String>{
    'Prospecting', 'Qualification', 'Needs Analysis',
    'Proposal/Price Quote', 'Negotiation/Review', 'Closed Won', 'Closed Lost'
};
List<Opportunity> opps = new List<Opportunity>();
for (Integer i = 1; i <= 120; i++) {
    Id accId = i <= 100 ? acme.Id : (i <= 110 ? beta.Id : gamma.Id);
    String num = i < 10 ? '00' + i : (i < 100 ? '0' + i : String.valueOf(i));
    Opportunity opp = new Opportunity(
        AccountId = accId,
        Name = 'ZZ Opp ' + num,
        StageName = i == 1 ? 'Proposal/Price Quote' : stages[Math.mod(i, stages.size())],
        CloseDate = Date.today().addDays(15 + Math.mod(i * 7, 180)),
        Type = Math.mod(i, 2) == 0 ? 'New Customer' : 'Existing Customer - Upgrade',
        LeadSource = Math.mod(i, 3) == 0 ? 'Partner Referral' : 'Web',
        Probability = Math.mod(i, 7) == 6 ? 0 : 20 + Math.mod(i * 10, 80),
        Description = 'ZZ fixture opportunity #' + i + ' for heavy template & chart testing.'
    );
    if (i > 10) {
        opp.Amount = 2500 + (i * 425.50);
    } else {
        opp.Pricebook2Id = stdPb.Id;
    }
    opps.add(opp);
}
insert opps;

// 6. Create 140 OpportunityLineItems (50 on ZZ Opp 001, 10 each on ZZ Opp 002..010)
List<Product2> prodList = existingProds.values();
List<OpportunityLineItem> olis = new List<OpportunityLineItem>();
for (Integer o = 0; o < 10; o++) {
    Integer itemCount = (o == 0) ? 50 : 10;
    for (Integer k = 0; k < itemCount; k++) {
        Product2 prod = prodList[Math.mod(k, prodList.size())];
        PricebookEntry pbe = pbeByProd.get(prod.Id);
        Integer qty = Math.mod(k, 8) + 1;
        Decimal unitPrice = pbe.UnitPrice + (k * 25);
        olis.add(new OpportunityLineItem(
            OpportunityId = opps[o].Id,
            PricebookEntryId = pbe.Id,
            Quantity = qty,
            UnitPrice = unitPrice,
            Description = 'ZZ Line Item ' + (k + 1) + ' (' + prod.Name + ')'
        ));
    }
}
insert olis;

// 7. Create 5 ZZ_Project__c records
List<ZZ_Project__c> projects = new List<ZZ_Project__c>{
    new ZZ_Project__c(
        Name = 'ZZ Alpha Project',
        Account__c = acme.Id,
        Status__c = 'In Progress',
        Priority__c = 'Critical',
        Budget__c = 450000.00,
        Actual_Cost__c = 182500.50,
        Completion_Pct__c = 42.50,
        Team_Size__c = 18,
        Start_Date__c = Date.today().addDays(-45),
        Kickoff_At__c = Datetime.now().addDays(-45),
        Is_Billable__c = true,
        Tags__c = 'Compliance;Security;Performance',
        Project_Code__c = 'ZZ-ALPHA-001',
        Document_Language__c = 'fr',
        Contact_Email__c = 'zz.alpha@example.com',
        Project_Url__c = 'https://zz-alpha.example.com',
        Summary__c = 'Primary ZZ custom object record with 160 child tasks, French translation trigger, and rich notes.',
        Executive_Notes__c = '<p><strong>ZZ Alpha Governance:</strong> Milestones &amp; SLAs tracked across 5 delivery phases.</p><ul><li>Phase 1-2 complete</li><li>Phase 3 active</li></ul>'
    ),
    new ZZ_Project__c(
        Name = 'ZZ Beta Project',
        Account__c = beta.Id,
        Status__c = 'Planned',
        Priority__c = 'Low',
        Budget__c = 18000.00,
        Actual_Cost__c = 2500.00,
        Completion_Pct__c = 10.00,
        Team_Size__c = 4,
        Start_Date__c = Date.today().addDays(14),
        Kickoff_At__c = Datetime.now().addDays(14),
        Is_Billable__c = false,
        Tags__c = 'UI',
        Project_Code__c = 'ZZ-BETA-002',
        Document_Language__c = 'de',
        Contact_Email__c = 'zz.beta@example.com',
        Project_Url__c = 'https://zz-beta.example.com',
        Summary__c = 'Secondary non-billable ZZ project for negative rule evaluation and German translation.',
        Executive_Notes__c = '<p>Internal non-billable initiative.</p>'
    ),
    new ZZ_Project__c(
        Name = 'ZZ Gamma Project',
        Account__c = gamma.Id,
        Status__c = 'In Progress',
        Priority__c = 'High',
        Budget__c = 165000.00,
        Actual_Cost__c = 74000.00,
        Completion_Pct__c = 55.00,
        Team_Size__c = 11,
        Start_Date__c = Date.today().addDays(-20),
        Kickoff_At__c = Datetime.now().addDays(-20),
        Is_Billable__c = true,
        Tags__c = 'Migration;Performance',
        Project_Code__c = 'ZZ-GAMMA-003',
        Document_Language__c = 'es',
        Contact_Email__c = 'zz.gamma@example.com',
        Summary__c = 'Spanish translation test project.'
    ),
    new ZZ_Project__c(
        Name = 'ZZ Delta Project',
        Account__c = acme.Id,
        Status__c = 'Completed',
        Priority__c = 'Medium',
        Budget__c = 92000.00,
        Actual_Cost__c = 89500.00,
        Completion_Pct__c = 100.00,
        Team_Size__c = 7,
        Start_Date__c = Date.today().addDays(-120),
        Kickoff_At__c = Datetime.now().addDays(-120),
        Is_Billable__c = true,
        Tags__c = 'Compliance',
        Project_Code__c = 'ZZ-DELTA-004',
        Document_Language__c = 'en_US',
        Summary__c = 'Completed English baseline project.'
    ),
    new ZZ_Project__c(
        Name = 'ZZ Epsilon Project',
        Account__c = acme.Id,
        Status__c = 'On Hold',
        Priority__c = 'High',
        Budget__c = 120000.00,
        Actual_Cost__c = 15000.00,
        Completion_Pct__c = 15.00,
        Team_Size__c = 9,
        Start_Date__c = Date.today().addDays(-10),
        Kickoff_At__c = Datetime.now().addDays(-10),
        Is_Billable__c = true,
        Tags__c = 'Security;UI',
        Project_Code__c = 'ZZ-EPSILON-005',
        Document_Language__c = 'en_US',
        Summary__c = 'On-hold high-priority project.'
    )
};
insert projects;

// 8. Create 220 ZZ_Task__c children (160 on ZZ Alpha Project, 15 each on the other 4)
List<String> phases = new List<String>{ 'Discovery', 'Design', 'Build', 'Test', 'Deploy' };
List<String> taskStatuses = new List<String>{ 'Open', 'In Progress', 'Blocked', 'Done' };
List<ZZ_Task__c> tasks = new List<ZZ_Task__c>();
Integer taskSeq = 1;
for (Integer p = 0; p < projects.size(); p++) {
    Integer count = (p == 0) ? 160 : 15;
    for (Integer t = 1; t <= count; t++) {
        String num = taskSeq < 10 ? '00' + taskSeq : (taskSeq < 100 ? '0' + taskSeq : String.valueOf(taskSeq));
        String st = taskStatuses[Math.mod(t, taskStatuses.size())];
        tasks.add(new ZZ_Task__c(
            Name = 'ZZ Task ' + num,
            Project__c = projects[p].Id,
            Phase__c = phases[Math.mod(t, phases.size())],
            Status__c = st,
            Estimated_Hours__c = 4 + Math.mod(t * 3, 40),
            Estimated_Cost__c = 450 + (t * 115.25),
            Progress__c = st == 'Done' ? 100 : Math.mod(t * 15, 90),
            Due_Date__c = Date.today().addDays(t * 2),
            Completed_At__c = st == 'Done' ? Datetime.now().addDays(-Math.mod(t, 15)) : null,
            Is_Milestone__c = Math.mod(t, 4) == 0,
            Sequence__c = t,
            Notes__c = 'Fixture task #' + num + ' in phase ' + phases[Math.mod(t, phases.size())]
        ));
        taskSeq++;
    }
}
insert tasks;

// 9. Register ZZ_Project__c.Document_Language__c in DxCPQ__Dx_Language_Field__c
delete [SELECT Id FROM DxCPQ__Dx_Language_Field__c WHERE DxCPQ__Object_API_Name__c = 'ZZ_Project__c'];
insert new DxCPQ__Dx_Language_Field__c(
    Name = 'ZZ_Project__c',
    DxCPQ__Object_API_Name__c = 'ZZ_Project__c',
    DxCPQ__Field_API_Name__c = 'Document_Language__c'
);

System.debug('ZZ DATA SEEDED: accounts=3, contacts=' + contacts.size() + ', opps=' + opps.size()
    + ', olis=' + olis.size() + ', projects=' + projects.size() + ', tasks=' + tasks.size());
