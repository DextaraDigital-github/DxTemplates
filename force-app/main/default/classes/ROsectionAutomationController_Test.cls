@IsTest
private class ROsectionAutomationController_Test {
    @IsTest
    static void formatsMixedCurrencyValuesAndSortedTotalLinesConsistently() {
        System.assertEquals('USD\u00A0100.50', ROsectionAutomationController.formatMixedCurrencyValue('USD', 100.5, 2));
        System.assertEquals('JPY\u00A01500', ROsectionAutomationController.formatMixedCurrencyValue('JPY', 1500, 0));
        System.assertEquals(null, ROsectionAutomationController.formatMixedCurrencyValue('USD', null, 2));

        Map<String, Map<String, Decimal>> totals = new Map<String, Map<String, Decimal>>{
            'Amount' => new Map<String, Decimal>()
        };
        ROsectionAutomationController.addMixedTotal(totals, 'Amount', 'USD', 100);
        ROsectionAutomationController.addMixedTotal(totals, 'Amount', 'EUR', 50.25);
        ROsectionAutomationController.addMixedTotal(totals, 'Amount', 'USD', 25.5);
        ROsectionAutomationController.addMixedTotal(totals, 'Amount', 'GBP', null);

        List<String> lines = ROsectionAutomationController.formatMixedTotalLines(totals.get('Amount'), 2);
        System.assertEquals(new List<String>{ 'EUR\u00A050.25', 'USD\u00A0125.50' }, lines);
    }

    @IsTest
    static void identifiesCurrencyChartFieldsAndLookupMetadataSafely() {
        Map<String, String> fieldTypes = ROsectionAutomationController.getObjectFieldTypeMap(
            'Opportunity',
            new List<String>{ 'Name', 'Amount', 'Probability', 'Account.AnnualRevenue', 'Account.NumberOfEmployees' }
        );
        System.assertEquals('CURRENCY', fieldTypes.get('Amount'));
        System.assertEquals('CURRENCY', fieldTypes.get('Account.AnnualRevenue'));
        System.assertEquals('INTEGER', fieldTypes.get('Account.NumberOfEmployees'));

        List<String> fields = new List<String>{ 'Name', 'Probability', 'Amount', 'Account.AnnualRevenue' };
        List<String> labels = new List<String>{ 'Opp Name', 'Prob %', 'Total Amount', 'Parent Revenue' };

        System.assertEquals(true, ROsectionAutomationController.isChartCurrencyField('Amount', 'Opportunity', fields, labels, fieldTypes));
        System.assertEquals(true, ROsectionAutomationController.isChartCurrencyField('Total Amount', 'Opportunity', fields, labels, fieldTypes));
        System.assertEquals(true, ROsectionAutomationController.isChartCurrencyField('Account.AnnualRevenue', 'Opportunity', fields, labels, fieldTypes));
        System.assertEquals(false, ROsectionAutomationController.isChartCurrencyField('Probability', 'Opportunity', fields, labels, fieldTypes));
        System.assertEquals(false, ROsectionAutomationController.isChartCurrencyField('Prob %', 'Opportunity', fields, labels, fieldTypes));

        Set<String> extraFields = ROsectionAutomationController.currencyQueryFields('Opportunity', fields, fieldTypes);
        if (UserInfo.isMultiCurrencyOrganization()) {
            System.assert(extraFields.contains('currencyisocode'), extraFields.toString());
            System.assert(extraFields.contains('account.currencyisocode'), extraFields.toString());
        } else {
            System.assertEquals(0, extraFields.size());
        }
    }

    @IsTest
    static void handlesNullStandardParentAndEmptyUngroupedListWithoutErrors() {
        Account account = new Account(Name = 'Parent A');
        insert account;
        insert new Opportunity(AccountId = account.Id, Name = 'Deal No Parent', StageName = 'Prospecting', CloseDate = Date.today().addDays(5), Amount = 100);
        // Query Opportunity with a null 2-level parent relationship (Account.ParentId is null)
        Document_Template__c template = new Document_Template__c(Name = 'Auto Test Template', Related_To_Type__c = 'Account');
        insert template;
        Document_Template_Section__c section = new Document_Template_Section__c(
            Name = 'Auto Deals',
            Document_Template__c = template.Id,
            Type__c = 'Related Objects',
            Sequence__c = 1,
            Section_Content__c = JSON.serialize(new Map<String, Object>{
                'whereClause' => '()',
                'mainChildObject' => 'Opportunity',
                'childLookupfieldAPIname' => 'AccountId',
                'mainparentObject' => 'Account',
                'SerialNumber' => true,
                'subTotal' => new List<String>{ 'Amount' },
                'displayChart' => false,
                'newPage' => false,
                'tablelistValues' => new List<String>{ 'Name', 'Account.Parent.Name', 'Amount' },
                'tablelistLabels' => new List<String>{ 'Name', 'Parent Account', 'Amount' },
                'grouping' => '',
                'dateFormat' => '564/',
                'timeFormat' => '124',
                'numberFormat' => '2',
                'currencyFormat' => '2',
                'style' => new Map<String, Object>{
                    'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                    'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
                }
            })
        );
        insert section;

        String html = ROsectionAutomationController.getSectionDataAsHTML(account.Id, section.Id);
        System.assert(html.contains('Deal No Parent'), html);
        System.assert(html.contains('100.00'), html);
        System.assertEquals(0, [SELECT COUNT() FROM TransactionLog__c WHERE LogType__c = 'Exception']);

        Account emptyAccount = new Account(Name = 'Empty Parent');
        insert emptyAccount;
        String emptyHtml = ROsectionAutomationController.getSectionDataAsHTML(emptyAccount.Id, section.Id);
        System.assert(emptyHtml.contains('Grand Total'), emptyHtml);
        System.assertEquals(0, [SELECT COUNT() FROM TransactionLog__c WHERE LogType__c = 'Exception']);
    }

    @IsTest
    static void preservesNonCurrencyChartInMixedCurrencyOrgWhenMultiCurrencyAvailable() {
        if (!UserInfo.isMultiCurrencyOrganization()) {
            return;
        }
        List<SObject> activeCurrencies = Database.query('SELECT IsoCode FROM CurrencyType WHERE IsActive = true ORDER BY IsoCode');
        if (activeCurrencies.size() < 2) {
            return;
        }
        String codeA = String.valueOf(activeCurrencies[0].get('IsoCode'));
        String codeB = String.valueOf(activeCurrencies[1].get('IsoCode'));

        Account parent = new Account(Name = 'Mixed Chart Keep');
        insert parent;
        Opportunity opp1 = new Opportunity(AccountId = parent.Id, Name = 'Deal 1', StageName = 'Prospecting', CloseDate = Date.today().addDays(1), Amount = 100, Probability = 40);
        opp1.put('CurrencyIsoCode', codeA);
        Opportunity opp2 = new Opportunity(AccountId = parent.Id, Name = 'Deal 2', StageName = 'Prospecting', CloseDate = Date.today().addDays(2), Amount = 200, Probability = 60);
        opp2.put('CurrencyIsoCode', codeB);
        insert new List<Opportunity>{ opp1, opp2 };

        Document_Template__c template = new Document_Template__c(Name = 'Non-Currency Chart Template', Related_To_Type__c = 'Account');
        insert template;
        Document_Template_Section__c section = new Document_Template_Section__c(
            Name = 'Mixed Non-Currency Chart',
            Document_Template__c = template.Id,
            Type__c = 'Related Objects',
            Sequence__c = 1,
            Section_Content__c = JSON.serialize(new Map<String, Object>{
                'whereClause' => '()',
                'mainChildObject' => 'Opportunity',
                'childLookupfieldAPIname' => 'AccountId',
                'mainparentObject' => 'Account',
                'SerialNumber' => false,
                'subTotal' => new List<String>{ 'Amount', 'Probability' },
                'displayChart' => true,
                'selGraphvalue' => 'Probability',
                'chartLabel' => 'Win Probabilities',
                'chartNewPage' => false,
                'chartBarColor' => '#0077b6',
                'newPage' => false,
                'tablelistValues' => new List<String>{ 'Name', 'Probability', 'Amount' },
                'tablelistLabels' => new List<String>{ 'Name', 'Probability', 'Amount' },
                'grouping' => 'StageName',
                'dateFormat' => '564/',
                'timeFormat' => '124',
                'numberFormat' => '2',
                'currencyFormat' => '2',
                'style' => new Map<String, Object>{
                    'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                    'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
                }
            })
        );
        insert section;

        String autoHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, section.Id);
        System.assert(autoHtml.contains('Win Probabilities'), 'Non-currency chart must stay on mixed list: ' + autoHtml);
        System.assert(autoHtml.contains(codeA + '\u00A0100.00<br/>' + codeB + '\u00A0200.00'), autoHtml);

        String rawJson = DisplayRelatedObjects.getsectionData(parent.Id, section.Id);
        Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(rawJson);
        System.assertEquals(true, parsed.get('displayChart'), 'Non-currency chart must stay on interactive path too');
    }
}
