@IsTest
private class DisplayRelatedObjects_Test {
    // The Related Objects table of the Generate PDF screen. A field of a standard parent (Opportunity > Account.NumberOfEmployees) was
    // looked up on the User object, so its type was unknown and an exception was logged for every table.

    @IsTest
    static void aFieldOfAStandardParentGetsItsOwnType() {
        Map<String, String> types = DisplayRelatedObjects.getObjectFieldTypeMap('Opportunity', new List<String>{ 'Name', 'Account.NumberOfEmployees' });

        System.assertEquals('INTEGER', types.get('Account.NumberOfEmployees'));
        System.assertEquals(0, [SELECT COUNT() FROM TransactionLog__c WHERE LogType__c = 'Exception']);
    }

    @IsTest
    static void theTableShowsTheValueOfAStandardParentField() {
        Account account = new Account(Name = 'Acme', NumberOfEmployees = 4242);
        insert account;
        insert new Opportunity(AccountId = account.Id, Name = 'Deal 1', StageName = 'Prospecting', CloseDate = Date.today().addDays(5), Amount = 100);
        Document_Template__c template = new Document_Template__c(Name = 'RO screen', Related_To_Type__c = 'Account');
        insert template;
        Document_Template_Section__c section = new Document_Template_Section__c(Name = 'Deals', Document_Template__c = template.Id, Type__c = 'Related Objects', Sequence__c = 1,
            Section_Content__c = '{"whereClause":"()","mainChildObject":"Opportunity","childLookupfieldAPIname":"AccountId","mainparentObject":"","SerialNumber":false,"subTotal":[],"newPage":false,"displayChart":false,"tablelistValues":["Name","Account.NumberOfEmployees"],"tablelistLabels":["Name","Employees"],"grouping":"","dateFormat":"654/*","timeFormat":"124","numberFormat":"2","currencyFormat":"2","style":{"category":{"fontcolor":"","backgroundColor":"#e0f0ff","fontfamily":"courier, monospace","fontsize":"10px"},"header":{"fontcolor":"#cc0000","backgroundColor":"#ffcc00","fontfamily":"courier, monospace","fontsize":"10px"}}}');
        insert section;

        String html = DisplayRelatedObjects.getsectionData(account.Id, section.Id);

        System.assert(html.contains('Deal 1'), html);
        System.assert(html.contains('4242'), 'the parent value is printed: ' + html);
        System.assertEquals(0, [SELECT COUNT() FROM TransactionLog__c WHERE LogType__c = 'Exception']);
    }

    @IsTest
    static void singleCurrencyGroupedAndEmptyListsKeepExistingBehaviour() {
        Account account = new Account(Name = 'Single Curr Account', AnnualRevenue = 500);
        insert account;
        insert new Opportunity(AccountId = account.Id, Name = 'Deal A', StageName = 'Prospecting', CloseDate = Date.today().addDays(5), Amount = 100, Probability = 25);
        insert new Opportunity(AccountId = account.Id, Name = 'Deal B', StageName = 'Prospecting', CloseDate = Date.today().addDays(6), Amount = 200, Probability = 75);

        Document_Template__c template = new Document_Template__c(Name = 'Single Curr Template', Related_To_Type__c = 'Account');
        insert template;
        Document_Template_Section__c section = new Document_Template_Section__c(
            Name = 'Deals Grouped',
            Document_Template__c = template.Id,
            Type__c = 'Related Objects',
            Sequence__c = 1,
            Section_Content__c = JSON.serialize(new Map<String, Object>{
                'whereClause' => '()',
                'mainChildObject' => 'Opportunity',
                'childLookupfieldAPIname' => 'AccountId',
                'mainparentObject' => 'Account',
                'SerialNumber' => true,
                'subTotal' => new List<String>{ 'Amount', 'Probability' },
                'displayChart' => true,
                'selGraphvalue' => 'Amount',
                'chartLabel' => 'Pipeline',
                'chartNewPage' => false,
                'chartBarColor' => '#0077b6',
                'newPage' => false,
                'tablelistValues' => new List<String>{ 'Name', 'Probability', 'Amount', 'Account.AnnualRevenue' },
                'tablelistLabels' => new List<String>{ 'Name', 'Probability', 'Amount', 'Account Revenue' },
                'grouping' => 'StageName',
                'dateFormat' => '564/',
                'timeFormat' => '124',
                'numberFormat' => '2',
                'currencyFormat' => '2',
                'style' => new Map<String, Object>{
                    'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#e0f0ff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                    'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffcc00', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
                }
            })
        );
        insert section;

        String rawJson = DisplayRelatedObjects.getsectionData(account.Id, section.Id);
        Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(rawJson);
        System.assertEquals(true, parsed.get('displayChart'));
        System.assertEquals(true, parsed.get('showSlNo'));
        List<Object> rows = (List<Object>) parsed.get('rowWrapperList');
        Map<String, Object> totalRow = (Map<String, Object>) rows[rows.size() - 1];
        List<Object> totalVals = (List<Object>) totalRow.get('values');
        System.assertEquals(Decimal.valueOf(300), Decimal.valueOf(String.valueOf(totalVals[2])));

        // Empty list returns empty records without errors
        Account emptyAccount = new Account(Name = 'No Opps');
        insert emptyAccount;
        String emptyJson = DisplayRelatedObjects.getsectionData(emptyAccount.Id, section.Id);
        System.assert(String.isNotBlank(emptyJson), 'Empty list should still serialize wrapper');
        System.assertEquals(0, [SELECT COUNT() FROM TransactionLog__c WHERE LogType__c = 'Exception']);
    }

    @IsTest
    static void mixedCurrencyEndToEndWhenMultiCurrencyOrgAvailable() {
        if (!UserInfo.isMultiCurrencyOrganization()) {
            return;
        }
        List<SObject> activeCurrencies = Database.query('SELECT IsoCode FROM CurrencyType WHERE IsActive = true ORDER BY IsoCode');
        if (activeCurrencies.size() < 2) {
            return;
        }
        String codeA = String.valueOf(activeCurrencies[0].get('IsoCode'));
        String codeB = String.valueOf(activeCurrencies[1].get('IsoCode'));

        Account parent = new Account(Name = 'Mixed Parent', AnnualRevenue = 5000);
        parent.put('CurrencyIsoCode', codeB);
        insert parent;

        Opportunity opp1 = new Opportunity(AccountId = parent.Id, Name = 'Deal A', StageName = 'Prospecting', CloseDate = Date.today().addDays(1), Amount = 100, Probability = 20);
        opp1.put('CurrencyIsoCode', codeA);
        Opportunity opp2 = new Opportunity(AccountId = parent.Id, Name = 'Deal B', StageName = 'Prospecting', CloseDate = Date.today().addDays(2), Amount = 250.5, Probability = 30);
        opp2.put('CurrencyIsoCode', codeB);
        Opportunity oppNull = new Opportunity(AccountId = parent.Id, Name = 'Deal Null', StageName = 'Closed', CloseDate = Date.today().addDays(3), Amount = null, Probability = 50);
        oppNull.put('CurrencyIsoCode', codeA);
        insert new List<Opportunity>{ opp1, opp2, oppNull };

        Document_Template__c template = new Document_Template__c(Name = 'Mixed Template', Related_To_Type__c = 'Account');
        insert template;
        Document_Template_Section__c section = new Document_Template_Section__c(
            Name = 'Mixed Deals',
            Document_Template__c = template.Id,
            Type__c = 'Related Objects',
            Sequence__c = 1,
            Section_Content__c = JSON.serialize(new Map<String, Object>{
                'whereClause' => '()',
                'mainChildObject' => 'Opportunity',
                'childLookupfieldAPIname' => 'AccountId',
                'mainparentObject' => 'Account',
                'SerialNumber' => true,
                'subTotal' => new List<String>{ 'Amount', 'Probability' },
                'displayChart' => true,
                'selGraphvalue' => 'Amount',
                'chartLabel' => 'Pipeline',
                'chartNewPage' => false,
                'chartBarColor' => '#0077b6',
                'newPage' => false,
                'tablelistValues' => new List<String>{ 'Name', 'Probability', 'Amount', 'Account.AnnualRevenue' },
                'tablelistLabels' => new List<String>{ 'Name', 'Probability', 'Amount', 'Account Revenue' },
                'grouping' => 'StageName',
                'dateFormat' => '564/',
                'timeFormat' => '124',
                'numberFormat' => '2',
                'currencyFormat' => '2',
                'style' => new Map<String, Object>{
                    'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#e0f0ff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                    'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffcc00', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
                }
            })
        );
        insert section;

        String rawJson = DisplayRelatedObjects.getsectionData(parent.Id, section.Id);
        Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(rawJson);
        System.assertEquals(false, parsed.get('displayChart'), 'Currency chart must be hidden on mixed list');
        List<Object> headers = (List<Object>) parsed.get('headers');
        System.assert(!headers.contains('CurrencyIsoCode'), 'CurrencyIsoCode must not appear as a column');
        System.assert(rawJson.contains(codeA + '\u00A0100.00'), rawJson);
        System.assert(rawJson.contains(codeB + '\u00A0250.50'), rawJson);
        System.assert(rawJson.contains(codeB + '\u00A05000.00'), rawJson);

        String autoHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, section.Id);
        System.assert(autoHtml.contains(codeA + '\u00A0100.00<br/>' + codeB + '\u00A0250.50'), autoHtml);
        System.assert(autoHtml.contains(codeB + '\u00A05000.00'), autoHtml);
        System.assert(!autoHtml.contains('Pipeline'), 'Currency chart must be suppressed in automation path');
        System.assertEquals(0, [SELECT COUNT() FROM TransactionLog__c WHERE LogType__c = 'Exception']);
    }

    @IsTest
    static void settingsAddNumbersToTotalRowsWithoutChangingUnconfiguredJson() {
        Account account = new Account(Name = 'Numbers Chart Account', AccountNumber = 'cad', AnnualRevenue = 500);
        insert account;
        insert new Opportunity(AccountId = account.Id, Name = 'Deal A', StageName = 'Prospecting', CloseDate = Date.today().addDays(5), Amount = 100, Probability = 25);
        insert new Opportunity(AccountId = account.Id, Name = 'Deal B', StageName = 'Prospecting', CloseDate = Date.today().addDays(6), Amount = 200, Probability = 75);

        String contentJson = JSON.serialize(new Map<String, Object>{
            'whereClause' => '()',
            'mainChildObject' => 'Opportunity',
            'childLookupfieldAPIname' => 'AccountId',
            'mainparentObject' => 'Account',
            'SerialNumber' => true,
            'subTotal' => new List<String>{ 'Amount', 'Probability' },
            'displayChart' => true,
            'selGraphvalue' => 'Amount',
            'chartLabel' => 'Pipeline',
            'chartNewPage' => false,
            'chartBarColor' => '#0077b6',
            'newPage' => false,
            'tablelistValues' => new List<String>{ 'Name', 'Probability', 'Amount', 'Account.AnnualRevenue' },
            'tablelistLabels' => new List<String>{ 'Name', 'Probability', 'Amount', 'Account Revenue' },
            'grouping' => 'StageName',
            'dateFormat' => '564/',
            'timeFormat' => '124',
            'numberFormat' => '2',
            'currencyFormat' => '2',
            'style' => new Map<String, Object>{
                'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#e0f0ff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffcc00', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
            }
        });

        Document_Template__c unconfigured = new Document_Template__c(Name = 'No Settings RO', Related_To_Type__c = 'Account');
        Document_Template__c configured = new Document_Template__c(
            Name = 'With Settings RO',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"AccountNumber","fallback":"EUR","style":"country"}'
        );
        insert new List<Document_Template__c>{ unconfigured, configured };

        Document_Template_Section__c unconfSec = new Document_Template_Section__c(
            Name = 'Unconf Deals', Document_Template__c = unconfigured.Id, Type__c = 'Related Objects', Sequence__c = 1, Section_Content__c = contentJson
        );
        Document_Template_Section__c confSec = new Document_Template_Section__c(
            Name = 'Conf Deals', Document_Template__c = configured.Id, Type__c = 'Related Objects', Sequence__c = 1, Section_Content__c = contentJson
        );
        insert new List<Document_Template_Section__c>{ unconfSec, confSec };

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        try {
            String unconfJson = DisplayRelatedObjects.getsectionData(account.Id, unconfSec.Id);
            Map<String, Object> unconfParsed = (Map<String, Object>) JSON.deserializeUntyped(unconfJson);
            List<Object> unconfRows = (List<Object>) unconfParsed.get('rowWrapperList');
            Map<String, Object> unconfSub = (Map<String, Object>) unconfRows[unconfRows.size() - 2];
            Map<String, Object> unconfTotal = (Map<String, Object>) unconfRows[unconfRows.size() - 1];
            System.assertEquals(false, unconfSub.containsKey('numbers'), 'Without settings SubTotal must not carry numbers');
            System.assertEquals(false, unconfTotal.containsKey('numbers'), 'Without settings Total must not carry numbers');

            String confJson = DisplayRelatedObjects.getsectionData(account.Id, confSec.Id);
            Map<String, Object> confParsed = (Map<String, Object>) JSON.deserializeUntyped(confJson);
            System.assertEquals(true, confParsed.get('displayChart'), 'Single-currency chart with settings must remain enabled');
            List<Object> confRows = (List<Object>) confParsed.get('rowWrapperList');
            Map<String, Object> confSub = (Map<String, Object>) confRows[confRows.size() - 2];
            Map<String, Object> confTotal = (Map<String, Object>) confRows[confRows.size() - 1];
            System.assertEquals(true, confSub.containsKey('numbers'), 'With settings SubTotal must carry numbers');
            System.assertEquals(true, confTotal.containsKey('numbers'), 'With settings Total must carry numbers');

            List<Object> totalVals = (List<Object>) confTotal.get('values');
            List<Object> totalNums = (List<Object>) confTotal.get('numbers');
            System.assertEquals('Empty', totalVals[0]);
            System.assertEquals('Empty', totalNums[0]);
            System.assertEquals(Decimal.valueOf(100), Decimal.valueOf(String.valueOf(totalNums[1])));
            System.assertEquals(DxCurrencyFormat.formatAmount(300, 'C$', 2), totalVals[2]);
            System.assertEquals(Decimal.valueOf(300), Decimal.valueOf(String.valueOf(totalNums[2])));
            System.assertEquals('Empty', totalVals[3]);
            System.assertEquals('Empty', totalNums[3]);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
        }
    }

    @IsTest
    static void emptyClassicListWithSettingsUsesParentCurrencyInMultiCurrencyMode() {
        Account parent = new Account(Name = 'Empty Multi Parent');
        String expectedIso = 'EUR';
        if (UserInfo.isMultiCurrencyOrganization()) {
            List<SObject> activeCurrencies = Database.query('SELECT IsoCode FROM CurrencyType WHERE IsActive = true ORDER BY IsoCode');
            for (SObject row : activeCurrencies) {
                String code = String.valueOf(row.get('IsoCode'));
                if (code != UserInfo.getDefaultCurrency()) {
                    expectedIso = code;
                    break;
                }
            }
            parent.put('CurrencyIsoCode', expectedIso);
        }
        insert parent;

        Document_Template__c template = new Document_Template__c(
            Name = 'Empty Multi RO',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"","fallback":"","style":"code"}'
        );
        insert template;

        String contentJson = JSON.serialize(new Map<String, Object>{
            'whereClause' => '()',
            'mainChildObject' => 'Opportunity',
            'childLookupfieldAPIname' => 'AccountId',
            'mainparentObject' => 'Account',
            'SerialNumber' => false,
            'subTotal' => new List<String>{ 'Amount' },
            'displayChart' => false,
            'newPage' => false,
            'tablelistValues' => new List<String>{ 'Name', 'Amount' },
            'tablelistLabels' => new List<String>{ 'Name', 'Amount' },
            'grouping' => '',
            'dateFormat' => '564/',
            'timeFormat' => '124',
            'numberFormat' => '2',
            'currencyFormat' => '2',
            'style' => new Map<String, Object>{
                'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
            }
        });
        Document_Template_Section__c section = new Document_Template_Section__c(
            Name = 'Empty Multi Deals',
            Document_Template__c = template.Id,
            Type__c = 'Related Objects',
            Sequence__c = 1,
            Section_Content__c = contentJson
        );
        insert section;

        DxCurrencyFormat.multiCurrencyTestOverride = true;
        DxCurrencyFormat.testOrgDefaultCurrency = 'USD';
        if (!UserInfo.isMultiCurrencyOrganization()) {
            DxCurrencyFormat.testRecordCurrencies = new Map<Id, String>{ parent.Id => expectedIso };
        }
        try {
            Integer expectedDec = DxCurrencyFormat.decimals(expectedIso, 2);
            String expectedZero = DxCurrencyFormat.formatAmount(0, expectedIso + ' ', expectedDec);

            String interactiveJson = DisplayRelatedObjects.getsectionData(parent.Id, section.Id);
            Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(interactiveJson);
            List<Object> rows = (List<Object>) parsed.get('rowWrapperList');
            Map<String, Object> totalRow = (Map<String, Object>) rows[rows.size() - 1];
            List<Object> totalVals = (List<Object>) totalRow.get('values');
            System.assertEquals(expectedZero, totalVals[1], 'Interactive zero total must use parent currency');

            String headlessHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, section.Id);
            System.assert(headlessHtml.contains(expectedZero), 'Headless zero total must use parent currency: ' + headlessHtml);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.testOrgDefaultCurrency = null;
            DxCurrencyFormat.testRecordCurrencies = null;
        }
    }
}
