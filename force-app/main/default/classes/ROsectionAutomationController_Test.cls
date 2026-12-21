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
        System.assert(Pattern.compile('<td[^>]*white-space:\\s*nowrap[^>]*>' + Pattern.quote(codeA + '\u00A0100.00') + '</td>').matcher(autoHtml).find(), autoHtml);
        System.assert(Pattern.compile('<td[^>]*white-space:\\s*nowrap[^>]*>' + Pattern.quote(codeA + '\u00A0100.00<br/>' + codeB + '\u00A0200.00') + '</td>').matcher(autoHtml).find(), autoHtml);
        System.assert(!Pattern.compile('<td[^>]*white-space:\\s*nowrap[^>]*>Deal 1</td>').matcher(autoHtml).find(), autoHtml);

        String rawJson = DisplayRelatedObjects.getsectionData(parent.Id, section.Id);
        Map<String, Object> parsed = (Map<String, Object>) JSON.deserializeUntyped(rawJson);
        System.assertEquals(true, parsed.get('displayChart'), 'Non-currency chart must stay on interactive path too');
    }

    @IsTest
    static void classicListsFormatWithSavedCurrencySettingsAndLeaveUnconfiguredUnchanged() {
        Account parent = new Account(Name = 'Classic RO Parent', AccountNumber = 'cad');
        insert parent;
        Opportunity opp = new Opportunity(
            AccountId = parent.Id, Name = 'Deal RO', StageName = 'Prospecting',
            CloseDate = Date.today().addDays(1), Amount = 1250
        );
        insert opp;

        String contentJson = JSON.serialize(new Map<String, Object>{
            'whereClause' => '()',
            'mainChildObject' => 'Opportunity',
            'childLookupfieldAPIname' => 'AccountId',
            'mainparentObject' => 'Account',
            'SerialNumber' => false,
            'subTotal' => new List<String>{ 'Amount' },
            'displayChart' => true,
            'selGraphvalue' => 'Amount',
            'chartLabel' => 'Revenue Chart',
            'chartNewPage' => false,
            'chartBarColor' => '#0077b6',
            'newPage' => false,
            'tablelistValues' => new List<String>{ 'Name', 'Amount' },
            'tablelistLabels' => new List<String>{ 'Name', 'Amount' },
            'grouping' => 'StageName',
            'dateFormat' => '564/',
            'timeFormat' => '124',
            'numberFormat' => '2',
            'currencyFormat' => '2',
            'style' => new Map<String, Object>{
                'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
            }
        });

        Document_Template__c unconfigured = new Document_Template__c(Name = 'Unconfigured RO', Related_To_Type__c = 'Account');
        Document_Template__c configured = new Document_Template__c(
            Name = 'Configured RO',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"AccountNumber","fallback":"EUR","style":"country"}'
        );
        insert new List<Document_Template__c>{ unconfigured, configured };

        Document_Template_Section__c unconfSec = new Document_Template_Section__c(
            Name = 'RO Unconf', Document_Template__c = unconfigured.Id, Type__c = 'Related Objects', Sequence__c = 1, Section_Content__c = contentJson
        );
        Document_Template_Section__c confSec = new Document_Template_Section__c(
            Name = 'RO Conf', Document_Template__c = configured.Id, Type__c = 'Related Objects', Sequence__c = 1, Section_Content__c = contentJson
        );
        insert new List<Document_Template_Section__c>{ unconfSec, confSec };

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        try {
            String unconfHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, unconfSec.Id);
            System.assert(unconfHtml.contains('>1250.00<'), 'Unconfigured classic list must remain unprefixed: ' + unconfHtml);
            System.assert(!unconfHtml.contains('C$'), unconfHtml);

            String confHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, confSec.Id);
            String expected = DxCurrencyFormat.formatAmount(1250, 'C$', 2);
            System.assert(confHtml.contains(expected), 'Configured classic list and totals must use template currency/style: ' + confHtml);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
        }
    }

    @IsTest
    static void generationIgnoresCurrencySettingsFlsAndFailsOnUnreadableCurrencySourceField() {
        User restricted;
        System.runAs(new User(Id = UserInfo.getUserId())) {
            Profile minProfile = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce' LIMIT 1];
            String unique = String.valueOf(Crypto.getRandomInteger()).replace('-', '');
            restricted = new User(
                Alias = 'rstrc',
                Email = 'restricted.curr.' + unique + '@example.com',
                EmailEncodingKey = 'UTF-8',
                LastName = 'RestrictedCurr',
                LanguageLocaleKey = 'en_US',
                LocaleSidKey = 'en_US',
                ProfileId = minProfile.Id,
                TimeZoneSidKey = 'America/Los_Angeles',
                UserName = 'restricted.curr.' + unique + '@dxtemplates.test'
            );
            insert restricted;

            PermissionSet ps = new PermissionSet(Name = 'GenNoCurrFls' + unique, Label = 'GenNoCurrFls' + unique);
            insert ps;

            String tplObj = Document_Template__c.SObjectType.getDescribe().getName();
            String secObj = Document_Template_Section__c.SObjectType.getDescribe().getName();
            String logObj = TransactionLog__c.SObjectType.getDescribe().getName();
            String trnObj = Translator__c.SObjectType.getDescribe().getName();
            insert new List<ObjectPermissions>{
                new ObjectPermissions(ParentId = ps.Id, SobjectType = 'Account', PermissionsRead = true, PermissionsViewAllRecords = true),
                new ObjectPermissions(ParentId = ps.Id, SobjectType = 'Opportunity', PermissionsRead = true, PermissionsViewAllRecords = true),
                new ObjectPermissions(ParentId = ps.Id, SobjectType = tplObj, PermissionsRead = true, PermissionsCreate = true, PermissionsEdit = true, PermissionsViewAllRecords = true),
                new ObjectPermissions(ParentId = ps.Id, SobjectType = secObj, PermissionsRead = true, PermissionsCreate = true, PermissionsEdit = true, PermissionsViewAllRecords = true),
                new ObjectPermissions(ParentId = ps.Id, SobjectType = trnObj, PermissionsRead = true, PermissionsViewAllRecords = true),
                new ObjectPermissions(ParentId = ps.Id, SobjectType = logObj, PermissionsRead = true, PermissionsCreate = true)
            };

            String currSettingsField = Document_Template__c.Currency_Settings__c.getDescribe().getName();
            List<FieldPermissions> fps = new List<FieldPermissions>();
            for (Schema.SObjectField f : Document_Template__c.SObjectType.getDescribe().fields.getMap().values()) {
                Schema.DescribeFieldResult dfr = f.getDescribe();
                if (dfr.isPermissionable() && dfr.getName() != currSettingsField) {
                    fps.add(new FieldPermissions(
                        ParentId = ps.Id,
                        SobjectType = tplObj,
                        Field = tplObj + '.' + dfr.getName(),
                        PermissionsRead = true,
                        PermissionsEdit = dfr.isUpdateable()
                    ));
                }
            }
            for (Schema.SObjectField f : Document_Template_Section__c.SObjectType.getDescribe().fields.getMap().values()) {
                Schema.DescribeFieldResult dfr = f.getDescribe();
                if (dfr.isPermissionable()) {
                    fps.add(new FieldPermissions(
                        ParentId = ps.Id,
                        SobjectType = secObj,
                        Field = secObj + '.' + dfr.getName(),
                        PermissionsRead = true,
                        PermissionsEdit = dfr.isUpdateable()
                    ));
                }
            }
            for (Schema.SObjectField f : Account.SObjectType.getDescribe().fields.getMap().values()) {
                Schema.DescribeFieldResult dfr = f.getDescribe();
                // parts of an address cannot be granted one by one
                if (dfr.isPermissionable() && dfr.getCompoundFieldName() == null && dfr.getName() != 'AccountNumber') {
                    fps.add(new FieldPermissions(
                        ParentId = ps.Id,
                        SobjectType = 'Account',
                        Field = 'Account.' + dfr.getName(),
                        PermissionsRead = true,
                        PermissionsEdit = false
                    ));
                }
            }
            for (Schema.SObjectField f : Opportunity.SObjectType.getDescribe().fields.getMap().values()) {
                Schema.DescribeFieldResult dfr = f.getDescribe();
                if (dfr.isPermissionable()) {
                    fps.add(new FieldPermissions(
                        ParentId = ps.Id,
                        SobjectType = 'Opportunity',
                        Field = 'Opportunity.' + dfr.getName(),
                        PermissionsRead = true,
                        PermissionsEdit = false
                    ));
                }
            }
            for (Schema.SObjectField f : Translator__c.SObjectType.getDescribe().fields.getMap().values()) {
                Schema.DescribeFieldResult dfr = f.getDescribe();
                if (dfr.isPermissionable()) {
                    fps.add(new FieldPermissions(ParentId = ps.Id, SobjectType = trnObj, Field = trnObj + '.' + dfr.getName(), PermissionsRead = true));
                }
            }
            insert fps;
            insert new PermissionSetAssignment(AssigneeId = restricted.Id, PermissionSetId = ps.Id);
        }

        Account acc = new Account(Name = 'Restricted Source Parent', AccountNumber = 'CAD', AnnualRevenue = 1250);
        insert acc;
        insert new Opportunity(AccountId = acc.Id, Name = 'Deal R', StageName = 'Prospecting', CloseDate = Date.today().addDays(1), Amount = 1250);

        Document_Template__c fallbackTpl = new Document_Template__c(
            Name = 'Fallback Only Template',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"","fallback":"EUR","style":"country"}'
        );
        Document_Template__c sourceFieldTpl = new Document_Template__c(
            Name = 'Unreadable Field Template',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"AccountNumber","fallback":"EUR","style":"country"}'
        );
        insert new List<Document_Template__c>{ fallbackTpl, sourceFieldTpl };

        String roContent = JSON.serialize(new Map<String, Object>{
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
        Document_Template_Section__c fallbackBody = new Document_Template_Section__c(
            Name = 'Fallback Body', Document_Template__c = fallbackTpl.Id, Type__c = 'Context', Sequence__c = 1, Section_Content__c = '<p>{!Account.AnnualRevenue}</p>'
        );
        Document_Template_Section__c fallbackRo = new Document_Template_Section__c(
            Name = 'Fallback RO', Document_Template__c = fallbackTpl.Id, Type__c = 'Related Objects', Sequence__c = 2, Section_Content__c = roContent
        );
        Document_Template_Section__c sourceRo = new Document_Template_Section__c(
            Name = 'Source RO', Document_Template__c = sourceFieldTpl.Id, Type__c = 'Related Objects', Sequence__c = 1, Section_Content__c = roContent
        );
        insert new List<Document_Template_Section__c>{ fallbackBody, fallbackRo, sourceRo };

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        DxCurrencyFormat.clearWarnings();
        try {
            // Missing/deleted field falls back and warns naming the field.
            DxCurrencyFormat.CurrencySettings deletedSettings = DxCurrencyFormat.parseSettings(
                '{"field":"NoSuchField__c","fallback":"EUR","style":"symbol"}'
            );
            System.assertEquals('EUR', ROsectionAutomationController.resolveSectionCurrencyIso(deletedSettings, acc.Id));
            System.assert(DxCurrencyFormat.getWarnings()[0].contains('NoSuchField__c'), DxCurrencyFormat.getWarnings().toString());

            System.runAs(restricted) {
                // Without FLS on Currency_Settings__c, the generation paths still load Currency_Settings__c.
                // AnnualRevenue has no decimal places; the related list uses the section's two
                String revenueEur = DxCurrencyFormat.formatAmount(1250, '€', 0);
                String expectedEur = DxCurrencyFormat.formatAmount(1250, '€', 2);
                List<Document_Template_Section__c> singleMerged = MergeFieldsClass.mergefieldsMethod(
                    new List<Document_Template_Section__c>{ fallbackBody.clone(true, true, true, true) },
                    acc.Id,
                    null
                );
                System.assert(singleMerged[0].Section_Content__c.contains(revenueEur), singleMerged[0].Section_Content__c);

                String roJson = DisplayRelatedObjects.getsectionData(acc.Id, fallbackRo.Id);
                System.assert(roJson.contains(expectedEur), roJson);

                ROsectionAutomationController.sectionFailure = null;
                String roHtml = ROsectionAutomationController.getSectionDataAsHTML(acc.Id, fallbackRo.Id);
                System.assert(roHtml.contains(expectedEur), roHtml);
                System.assertEquals(null, ROsectionAutomationController.sectionFailure);

                // Unreadable currency source field (Account.AccountNumber) must fail SECURITY_ENFORCED instead of falling back.
                DxCurrencyFormat.CurrencySettings unreadableSettings = DxCurrencyFormat.parseSettings(sourceFieldTpl.Currency_Settings__c);
                try {
                    ROsectionAutomationController.resolveSectionCurrencyIso(unreadableSettings, acc.Id);
                    System.assert(false, 'Expected QueryException for unreadable currency source field');
                } catch (System.QueryException expectedEx) {
                    System.assert(true);
                }

                ROsectionAutomationController.sectionFailure = null;
                String failedHtml = ROsectionAutomationController.getSectionDataAsHTML(acc.Id, sourceRo.Id);
                System.assertEquals('', failedHtml);
                System.assertNotEquals(null, ROsectionAutomationController.sectionFailure);
            }
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.clearWarnings();
            ROsectionAutomationController.sectionFailure = null;
        }
    }

    @IsTest
    static void classicListAppliesNowrapOnlyToSettingsAndMixedCurrencyCells() {
        Account parent = new Account(Name = 'Nowrap RO Parent');
        insert parent;
        insert new Opportunity(
            AccountId = parent.Id,
            Name = 'Big Deal',
            StageName = 'Prospecting',
            CloseDate = Date.today().addDays(1),
            Amount = 2000000,
            Probability = 50
        );

        Map<String, Object> baseContent = new Map<String, Object>{
            'whereClause' => '()',
            'mainChildObject' => 'Opportunity',
            'childLookupfieldAPIname' => 'AccountId',
            'mainparentObject' => 'Account',
            'SerialNumber' => false,
            'subTotal' => new List<String>{ 'Amount', 'Probability' },
            'displayChart' => false,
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
        };
        Map<String, Object> ungroupedContent = new Map<String, Object>(baseContent);
        ungroupedContent.put('grouping', '');

        Document_Template__c unconfigured = new Document_Template__c(Name = 'Unconf Nowrap', Related_To_Type__c = 'Account');
        Document_Template__c configured = new Document_Template__c(
            Name = 'Conf Nowrap',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"","fallback":"EUR","style":"symbol"}'
        );
        insert new List<Document_Template__c>{ unconfigured, configured };

        Document_Template_Section__c unconfGrouped = new Document_Template_Section__c(
            Name = 'RO Unconf Grp', Document_Template__c = unconfigured.Id, Type__c = 'Related Objects', Sequence__c = 1,
            Section_Content__c = JSON.serialize(baseContent)
        );
        Document_Template_Section__c unconfFlat = new Document_Template_Section__c(
            Name = 'RO Unconf Flat', Document_Template__c = unconfigured.Id, Type__c = 'Related Objects', Sequence__c = 2,
            Section_Content__c = JSON.serialize(ungroupedContent)
        );
        Document_Template_Section__c confGrouped = new Document_Template_Section__c(
            Name = 'RO Conf Grp', Document_Template__c = configured.Id, Type__c = 'Related Objects', Sequence__c = 1,
            Section_Content__c = JSON.serialize(baseContent)
        );
        Document_Template_Section__c confFlat = new Document_Template_Section__c(
            Name = 'RO Conf Flat', Document_Template__c = configured.Id, Type__c = 'Related Objects', Sequence__c = 2,
            Section_Content__c = JSON.serialize(ungroupedContent)
        );
        insert new List<Document_Template_Section__c>{ unconfGrouped, unconfFlat, confGrouped, confFlat };

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        try {
            String unconfGroupedHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, unconfGrouped.Id);
            String unconfFlatHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, unconfFlat.Id);
            System.assert(!unconfGroupedHtml.contains('white-space: nowrap'), unconfGroupedHtml);
            System.assert(!unconfFlatHtml.contains('white-space: nowrap'), unconfFlatHtml);

            String confGroupedHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, confGrouped.Id);
            System.assertEquals(3, confGroupedHtml.countMatches('white-space: nowrap'), confGroupedHtml);
            Matcher groupedMatches = Pattern.compile('<td[^>]*white-space:\\s*nowrap[^>]*>€2,000,000\\.00</td>').matcher(confGroupedHtml);
            Integer groupedHits = 0;
            while (groupedMatches.find()) { groupedHits++; }
            System.assertEquals(3, groupedHits, confGroupedHtml);
            System.assert(!Pattern.compile('<td[^>]*white-space:\\s*nowrap[^>]*>Big Deal</td>').matcher(confGroupedHtml).find(), confGroupedHtml);

            String confFlatHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, confFlat.Id);
            System.assertEquals(2, confFlatHtml.countMatches('white-space: nowrap'), confFlatHtml);
            Matcher flatMatches = Pattern.compile('<td[^>]*white-space:\\s*nowrap[^>]*>€2,000,000\\.00</td>').matcher(confFlatHtml);
            Integer flatHits = 0;
            while (flatMatches.find()) { flatHits++; }
            System.assertEquals(2, flatHits, confFlatHtml);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
        }
    }

    @IsTest
    static void classicListChartFormatsCurrencyAndRoundsZeroDecimalCurrencies() {
        Account parent = new Account(Name = 'Chart Decimal Parent');
        insert parent;
        insert new List<Opportunity>{
            new Opportunity(AccountId = parent.Id, Name = 'Deal A', StageName = 'Prospecting', CloseDate = Date.today().addDays(1), Amount = 1250.5),
            new Opportunity(AccountId = parent.Id, Name = 'Deal B', StageName = 'Qualification', CloseDate = Date.today().addDays(2), Amount = 1250)
        };

        String sectionJson = JSON.serialize(new Map<String, Object>{
            'whereClause' => '()',
            'mainChildObject' => 'Opportunity',
            'childLookupfieldAPIname' => 'AccountId',
            'mainparentObject' => 'Account',
            'SerialNumber' => false,
            'subTotal' => new List<String>{ 'Amount' },
            'displayChart' => true,
            'selGraphvalue' => 'Amount',
            'chartLabel' => 'Stage Revenue',
            'chartNewPage' => false,
            'chartBarColor' => '#0077b6',
            'newPage' => false,
            'tablelistValues' => new List<String>{ 'Name', 'Amount' },
            'tablelistLabels' => new List<String>{ 'Name', 'Amount' },
            'grouping' => 'StageName',
            'dateFormat' => '564/',
            'timeFormat' => '124',
            'numberFormat' => '2',
            'currencyFormat' => '2',
            'style' => new Map<String, Object>{
                'category' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' },
                'header' => new Map<String, Object>{ 'fontcolor' => '#000000', 'backgroundColor' => '#ffffff', 'fontfamily' => 'Verdana', 'fontsize' => '10px' }
            }
        });

        Document_Template__c unconfTpl = new Document_Template__c(Name = 'Unconf Chart RO', Related_To_Type__c = 'Account');
        Document_Template__c eurTpl = new Document_Template__c(
            Name = 'EUR Chart RO',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"","fallback":"EUR","style":"symbol"}'
        );
        Document_Template__c jpyTpl = new Document_Template__c(
            Name = 'JPY Chart RO',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"","fallback":"JPY","style":"symbol"}'
        );
        insert new List<Document_Template__c>{ unconfTpl, eurTpl, jpyTpl };

        Document_Template_Section__c unconfSec = new Document_Template_Section__c(
            Name = 'Unconf Chart Sec', Document_Template__c = unconfTpl.Id, Type__c = 'Related Objects', Sequence__c = 1, Section_Content__c = sectionJson
        );
        Document_Template_Section__c eurSec = new Document_Template_Section__c(
            Name = 'EUR Chart Sec', Document_Template__c = eurTpl.Id, Type__c = 'Related Objects', Sequence__c = 1, Section_Content__c = sectionJson
        );
        Document_Template_Section__c jpySec = new Document_Template_Section__c(
            Name = 'JPY Chart Sec', Document_Template__c = jpyTpl.Id, Type__c = 'Related Objects', Sequence__c = 1, Section_Content__c = sectionJson
        );
        insert new List<Document_Template_Section__c>{ unconfSec, eurSec, jpySec };

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        try {
            String unconfHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, unconfSec.Id);
            String unconfChartPart = unconfHtml.substringAfter('</tbody>');
            System.assert(unconfChartPart.contains('>1,250.5<'), unconfChartPart);
            System.assert(!unconfChartPart.contains('1,250.50'), unconfChartPart);

            String eurHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, eurSec.Id);
            String eurChartPart = eurHtml.substringAfter('</tbody>');
            System.assert(eurChartPart.contains('>€1,250.50<'), eurChartPart);
            System.assert(!eurChartPart.contains('€1,250.5<'), eurChartPart);
            System.assert(eurChartPart.contains('>€1,250<'), eurChartPart);
            System.assert(!eurChartPart.contains('€1,250.00'), eurChartPart);

            String jpyHtml = ROsectionAutomationController.getSectionDataAsHTML(parent.Id, jpySec.Id);
            String jpyChartPart = jpyHtml.substringAfter('</tbody>');
            System.assert(jpyChartPart.contains('>¥1,251<'), jpyChartPart);
            System.assert(jpyChartPart.contains('>¥1,250<'), jpyChartPart);
            System.assert(!jpyChartPart.contains('¥1,250.5'), jpyChartPart);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
        }
    }

    @IsTest
    static void mixedListAmountsFollowTheDecimalsOfTheirCurrency() {
        System.assertEquals('JPY\u00A05000', ROsectionAutomationController.formatMixedCurrencyValue('JPY', 5000, 2));
        System.assertEquals('EUR\u00A05000.00', ROsectionAutomationController.formatMixedCurrencyValue('EUR', 5000, 2));
        System.assertEquals(
            new List<String>{ 'EUR\u00A01.50', 'JPY\u00A02' },
            ROsectionAutomationController.formatMixedTotalLines(new Map<String, Decimal>{ 'JPY' => 1.5, 'EUR' => 1.5 }, 2)
        );
    }

    @isTest
    static void noonAndMidnightAreShownCorrectly() {
        Assert.areEqual('12:05 AM', ROsectionAutomationController.toTwelveHour('00:05:09', false));
        Assert.areEqual('09:05:09 AM', ROsectionAutomationController.toTwelveHour('09:05:09', true));
        Assert.areEqual('12:05 PM', ROsectionAutomationController.toTwelveHour('12:05:09', false));
        Assert.areEqual('1:05:09 PM', ROsectionAutomationController.toTwelveHour('13:05:09', true));
    }
}
