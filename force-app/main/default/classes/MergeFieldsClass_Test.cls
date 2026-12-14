@IsTest
private class MergeFieldsClass_Test {

    private static List<String> activeOrgCurrencies() {
        List<String> codes = new List<String>();
        if (!UserInfo.isMultiCurrencyOrganization()) {
            return codes;
        }
        for (SObject row : Database.query('SELECT IsoCode FROM CurrencyType WHERE IsActive = true ORDER BY IsoCode')) {
            codes.add((String) row.get('IsoCode'));
        }
        return codes;
    }

    private static String expectedZeroCurrency(String isoCode) {
        return MergeValueFormatter.formatCurrency(Opportunity.Amount.getDescribe(), 0, isoCode, false);
    }

    @IsTest
    static void resolveCurrencyHolderWalksRelationshipPathAndFormatsParentCurrency() {
        Account grandParent = new Account(Name = 'GrandParent', AnnualRevenue = 900000);
        Account parent = new Account(Name = 'Parent', AnnualRevenue = 500000, Parent = grandParent);
        Opportunity opp = new Opportunity(Name = 'Child Opp', StageName = 'Prospecting', CloseDate = Date.today(), Amount = 1000, Account = parent);

        System.assertEquals(opp, MergeFieldsClass.resolveCurrencyHolder(opp, 'Amount'));
        System.assertEquals(parent, MergeFieldsClass.resolveCurrencyHolder(opp, 'Account.AnnualRevenue'));
        System.assertEquals(grandParent, MergeFieldsClass.resolveCurrencyHolder(opp, 'Account.Parent.AnnualRevenue'));
        System.assertEquals(null, MergeFieldsClass.resolveCurrencyHolder(null, 'Account.AnnualRevenue'));

        // End-to-end single-record and multi-record merge with {!Opportunity.Account.AnnualRevenue}
        Account dbAcc = new Account(Name = 'Parent Currency Acc', AnnualRevenue = 40000);
        List<String> activeCodes = activeOrgCurrencies();
        String parentCode = UserInfo.getDefaultCurrency();
        String childCode = UserInfo.getDefaultCurrency();
        if (activeCodes.size() >= 2) {
            parentCode = activeCodes[0];
            childCode = activeCodes[1];
            dbAcc.put('CurrencyIsoCode', parentCode);
        }
        insert dbAcc;

        Opportunity dbOpp = new Opportunity(
            Name = 'Child Currency Opp',
            AccountId = dbAcc.Id,
            StageName = 'Prospecting',
            CloseDate = Date.today(),
            Amount = 25000
        );
        if (activeCodes.size() >= 2) {
            dbOpp.put('CurrencyIsoCode', childCode);
        }
        insert dbOpp;

        Document_Template__c tmpl = new Document_Template__c(Name = 'Parent Currency Merge', Related_To_Type__c = 'Opportunity');
        insert tmpl;
        Document_Template_Section__c sec = new Document_Template_Section__c(
            Name = 'Body',
            Document_Template__c = tmpl.Id,
            Type__c = 'Context',
            Sequence__c = 1,
            Section_Content__c = '<p>Opp={!Opportunity.Amount}|Acc={!Opportunity.Account.AnnualRevenue}</p>'
        );
        insert sec;

        String expectedOpp = MergeValueFormatter.formatCurrency(Opportunity.Amount.getDescribe(), 25000, childCode, false);
        String expectedAcc = MergeValueFormatter.formatCurrency(Account.AnnualRevenue.getDescribe(), 40000, parentCode, false);

        List<Document_Template_Section__c> singleResult = MergeFieldsClass.mergefieldsMethod(
            new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
            dbOpp.Id,
            null
        );
        System.assertEquals('<p>Opp=' + expectedOpp + '|Acc=' + expectedAcc + '</p>', singleResult[0].Section_Content__c);

        List<Document_Template_Section__c> multiResult = MergeFieldsClass.mergefieldsMethodMultiple(
            new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
            new List<String>{ dbOpp.Id }
        );
        System.assertEquals('<p>Opp=' + expectedOpp + '|Acc=' + expectedAcc + '</p>', multiResult[0].Section_Content__c);

        Map<Id, List<Document_Template_Section__c>> multiPdfResult = MergeFieldsClass.mergefieldsMethodMultiplePdf(
            new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
            new List<String>{ dbOpp.Id }
        );
        System.assertEquals('<p>Opp=' + expectedOpp + '|Acc=' + expectedAcc + '</p>', multiPdfResult.get(dbOpp.Id)[0].Section_Content__c);
    }

    @IsTest
    static void formatCurrencyTotalHandlesMixedSingleNullAndEmptyLists() {
        Schema.DescribeFieldResult amountField = Opportunity.Amount.getDescribe();

        // Mixed currencies sorted alphabetically; null rows contribute nothing.
        String mixed = MergeFieldsClass.formatCurrencyTotal(
            amountField,
            new List<Decimal>{ 60000, null, 25000, 15000 },
            new List<String>{ 'THB', 'USD', 'EUR', 'EUR' },
            'USD'
        );
        System.assertEquals('EUR 40,000.00<br/>THB 60,000.00', mixed);

        // Zero-decimal currency in mixed total.
        String mixedWithJpy = MergeFieldsClass.formatCurrencyTotal(
            amountField,
            new List<Decimal>{ 5000, 40000 },
            new List<String>{ 'JPY', 'EUR' },
            'USD'
        );
        System.assertEquals('EUR 40,000.00<br/>JPY 5,000', mixedWithJpy);

        // All null values in mixed list contribute nothing.
        System.assertEquals(
            '',
            MergeFieldsClass.formatCurrencyTotal(amountField, new List<Decimal>{ null, null }, new List<String>{ 'EUR', 'THB' }, 'USD')
        );

        // Single currency uses symbol style.
        System.assertEquals(
            '€40,000.00',
            MergeFieldsClass.formatCurrencyTotal(amountField, new List<Decimal>{ 15000, null, 25000 }, new List<String>{ 'EUR', 'EUR', 'EUR' }, 'USD')
        );

        // Empty list uses parent's currency in symbol style.
        System.assertEquals('€0.00', MergeFieldsClass.formatCurrencyTotal(amountField, new List<Decimal>(), new List<String>(), 'EUR'));
        System.assertEquals('¥0', MergeFieldsClass.formatCurrencyTotal(amountField, new List<Decimal>(), new List<String>(), 'JPY'));
    }

    @IsTest
    static void chartCurrencyResolutionOmitsMixedAndUsesPrefixOtherwise() {
        System.assertEquals(null, MergeFieldsClass.resolveChartCurrencySymbol(true, new List<String>{ 'EUR', 'THB' }));
        System.assertEquals('฿', MergeFieldsClass.resolveChartCurrencySymbol(true, new List<String>{ 'THB', 'THB' }));
        System.assertEquals('CAD ', MergeFieldsClass.resolveChartCurrencySymbol(true, new List<String>{ 'CAD' }));
        System.assertEquals('', MergeFieldsClass.resolveChartCurrencySymbol(false, new List<String>{ 'EUR', 'THB' }));
        System.assertEquals('', MergeFieldsClass.resolveChartCurrencySymbol(true, new List<String>()));
    }

    @IsTest
    static void dynamicTableExpandsMixedAndEmptyListsEndToEnd() {
        Account acc = new Account(Name = 'Dynamic Table Account');
        List<String> activeCodes = activeOrgCurrencies();
        String parentCode = UserInfo.getDefaultCurrency();
        if (activeCodes.size() >= 2) {
            // Pick a non-default currency for the parent when available to verify empty total uses parent's currency.
            parentCode = activeCodes[0] == UserInfo.getDefaultCurrency() ? activeCodes[1] : activeCodes[0];
            acc.put('CurrencyIsoCode', parentCode);
        }
        insert acc;

        Document_Template__c tmpl = new Document_Template__c(Name = 'Dynamic Table Currency Test', Related_To_Type__c = 'Account');
        insert tmpl;

        String tableHtml = '<table><tbody>'
            + '<tr data-rowvalue="1"><td>{!Opportunity.Name}</td><td>{!Opportunity.Amount}</td><td>{!Opportunity.Account.AnnualRevenue}</td></tr>'
            + '<tr><td>Total</td><td>{{total:Amount}}</td><td>{{total:Probability}}</td></tr>'
            + '</tbody></table>';
        String tableDetails = JSON.serialize(new Map<String, Object>{
            'dxTableV1' => new Map<String, Object>{
                'version' => 1,
                'repeat' => new Map<String, Object>{
                    'enabled' => true,
                    'relationship' => 'Opportunities',
                    'templateRowId' => 'row1',
                    'sortField' => 'Name',
                    'sortDirection' => 'ASC'
                }
            },
            'dxChartV1' => new Map<String, Object>{
                'version' => 1,
                'enabled' => true,
                'type' => 'verticalBar',
                'title' => 'Deals By Stage',
                'categoryField' => 'StageName',
                'series' => new List<Object>{
                    new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount' }
                }
            }
        });
        Document_Template_Section__c sec = new Document_Template_Section__c(
            Name = 'Opps Table',
            Document_Template__c = tmpl.Id,
            Type__c = 'Table',
            Sequence__c = 1,
            Section_Content__c = tableHtml,
            Section_Details__c = tableDetails
        );
        insert sec;

        // 1. Empty child list: zero total uses parent's currency; chart renders "No data".
        List<Document_Template_Section__c> emptyResult = MergeFieldsClass.mergefieldsMethod(
            new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
            acc.Id,
            null
        );
        String emptyContent = emptyResult[0].Section_Content__c;
        System.assert(emptyContent.contains('<td>' + expectedZeroCurrency(parentCode) + '</td>'), emptyContent);
        System.assert(emptyContent.contains('No data'), emptyContent);

        // 2. Single-currency child row: symbol style in rows, total, and chart.
        Opportunity opp1 = new Opportunity(
            Name = 'Deal A',
            AccountId = acc.Id,
            StageName = 'Prospecting',
            CloseDate = Date.today(),
            Amount = 40000,
            Probability = 50
        );
        if (activeCodes.size() >= 2) {
            opp1.put('CurrencyIsoCode', activeCodes[0]);
        }
        insert opp1;

        List<Document_Template_Section__c> singleResult = MergeFieldsClass.mergefieldsMethod(
            new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
            acc.Id,
            null
        );
        String singleContent = singleResult[0].Section_Content__c;
        String firstCode = activeCodes.size() >= 2 ? activeCodes[0] : UserInfo.getDefaultCurrency();
        String expectedSingle = MergeValueFormatter.formatCurrency(Opportunity.Amount.getDescribe(), 40000, firstCode, false);
        System.assert(singleContent.contains('<td>' + expectedSingle + '</td>'), singleContent);
        System.assert(singleContent.contains('Deals By Stage'), singleContent);
        System.assert(singleContent.contains('50%'), singleContent);

        // 3. Multi-currency mixed rows: ISO-code style in rows, per-currency sorted totals, chart omitted (no "Chart unavailable").
        if (activeCodes.size() >= 2) {
            Opportunity opp2 = new Opportunity(
                Name = 'Deal B',
                AccountId = acc.Id,
                StageName = 'Qualification',
                CloseDate = Date.today(),
                Amount = 60000,
                Probability = 30
            );
            opp2.put('CurrencyIsoCode', activeCodes[1]);
            insert opp2;

            List<Document_Template_Section__c> mixedResult = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
                acc.Id,
                null
            );
            String mixedContent = mixedResult[0].Section_Content__c;
            String iso1 = MergeValueFormatter.formatCurrency(Opportunity.Amount.getDescribe(), 40000, activeCodes[0], true);
            String iso2 = MergeValueFormatter.formatCurrency(Opportunity.Amount.getDescribe(), 60000, activeCodes[1], true);
            System.assert(mixedContent.contains('<td>' + iso1 + '</td>'), mixedContent);
            System.assert(mixedContent.contains('<td>' + iso2 + '</td>'), mixedContent);
            System.assert(mixedContent.contains(iso1 + '<br/>' + iso2), mixedContent);
            System.assert(mixedContent.contains('80%'), mixedContent);
            System.assert(!mixedContent.contains('Deals By Stage'), 'Mixed-currency chart must be omitted: ' + mixedContent);
            System.assert(!mixedContent.contains('Chart unavailable'), 'Omitted chart must not render unavailable text: ' + mixedContent);
        }
    }
}
