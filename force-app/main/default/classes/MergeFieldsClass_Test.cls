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

    @IsTest
    static void singleCurrencySettingsApplyPerRecordWithoutLeakingAndEmitWarnings() {
        Account accCad = new Account(Name = 'Acc CAD', AccountNumber = 'cad', AnnualRevenue = 1250);
        Account accJpy = new Account(Name = 'Acc JPY', AccountNumber = 'jpy', AnnualRevenue = 2500);
        Account accInvalid = new Account(Name = 'Acc Bad', AccountNumber = 'INVALID', AnnualRevenue = 500);
        insert new List<Account>{ accCad, accJpy, accInvalid };

        insert new Opportunity(Name = 'Opp CAD', AccountId = accCad.Id, StageName = 'Prospecting', CloseDate = Date.today(), Amount = 1250);

        Document_Template__c tpl = new Document_Template__c(
            Name = 'Per Record Currency',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"AccountNumber","fallback":"EUR","style":"country"}'
        );
        insert tpl;

        String tableHtml = '<table><tbody><tr data-rowvalue="1"><td>{!Opportunity.Name}</td><td>{!Opportunity.Amount}</td></tr></tbody>'
            + '<tfoot><tr><td>Total</td><td>{{total:Amount}}</td></tr></tfoot></table>';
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
                'title' => 'Customer Deals',
                'categoryField' => 'Name',
                'series' => new List<Object>{
                    new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount' }
                }
            }
        });
        List<Document_Template_Section__c> secs = new List<Document_Template_Section__c>{
            new Document_Template_Section__c(Name = 'Header', Document_Template__c = tpl.Id, Type__c = 'Header', Sequence__c = 1,
                Section_Content__c = '{"sectionsContent":[{"value":"<p>{!Account.AnnualRevenue}</p>"}]}'),
            new Document_Template_Section__c(Name = 'Body', Document_Template__c = tpl.Id, Type__c = 'Context', Sequence__c = 2,
                Section_Content__c = '<p>{!Account.AnnualRevenue}</p>'),
            new Document_Template_Section__c(Name = 'Opps', Document_Template__c = tpl.Id, Type__c = 'Table', Sequence__c = 3,
                Section_Content__c = tableHtml, Section_Details__c = tableDetails),
            new Document_Template_Section__c(Name = 'Footer', Document_Template__c = tpl.Id, Type__c = 'Footer', Sequence__c = 4,
                Section_Content__c = '{"sectionsContent":[{"value":"<p>{!Account.AnnualRevenue}</p>"}]}')
        };
        insert secs;

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        DxCurrencyFormat.clearWarnings();
        try {
            List<Document_Template_Section__c> singleRes = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{
                    secs[0].clone(true, true, true, true),
                    secs[1].clone(true, true, true, true),
                    secs[2].clone(true, true, true, true),
                    secs[3].clone(true, true, true, true)
                },
                accCad.Id,
                null
            );
            String expectedCad = DxCurrencyFormat.formatAmount(1250, 'C$', 2);
            // AnnualRevenue has no decimal places, Opportunity Amount has two
            String revenueCad = DxCurrencyFormat.formatAmount(1250, 'C$', 0);
            String expectedJpy = DxCurrencyFormat.formatAmount(2500, 'JP¥', 0);
            String expectedEur = DxCurrencyFormat.formatAmount(500, '€', 0);

            System.assert(singleRes[0].Section_Content__c.contains(revenueCad), singleRes[0].Section_Content__c);
            System.assert(singleRes[1].Section_Content__c.contains(revenueCad), singleRes[1].Section_Content__c);
            System.assert(singleRes[2].Section_Content__c.contains('<td>' + expectedCad + '</td>'), singleRes[2].Section_Content__c);
            System.assert(singleRes[2].Section_Content__c.contains(expectedCad), singleRes[2].Section_Content__c);
            System.assert(singleRes[3].Section_Content__c.contains(revenueCad), singleRes[3].Section_Content__c);

            Map<Id, List<Document_Template_Section__c>> multiPdf = MergeFieldsClass.mergefieldsMethodMultiplePdf(
                new List<Document_Template_Section__c>{
                    secs[0].clone(true, true, true, true),
                    secs[1].clone(true, true, true, true),
                    secs[2].clone(true, true, true, true),
                    secs[3].clone(true, true, true, true)
                },
                new List<String>{ accCad.Id, accJpy.Id, accInvalid.Id }
            );
            System.assert(multiPdf.get(accCad.Id)[1].Section_Content__c.contains(revenueCad));
            System.assert(multiPdf.get(accJpy.Id)[1].Section_Content__c.contains(expectedJpy), multiPdf.get(accJpy.Id)[1].Section_Content__c);
            System.assert(multiPdf.get(accInvalid.Id)[1].Section_Content__c.contains(expectedEur), multiPdf.get(accInvalid.Id)[1].Section_Content__c);
            System.assert(!DxCurrencyFormat.getWarnings().isEmpty(), 'Invalid currency field value must record a warning');

            // Multi-currency mode ignores field/fallback while still applying template style.
            DxCurrencyFormat.multiCurrencyTestOverride = true;
            DxCurrencyFormat.testRecordCurrencies = new Map<Id, String>{ accCad.Id => 'USD' };
            List<Document_Template_Section__c> multiModeRes = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{
                    secs[1].clone(true, true, true, true)
                },
                accCad.Id,
                null
            );
            System.assert(multiModeRes[0].Section_Content__c.contains(DxCurrencyFormat.formatAmount(1250, 'US$', 0)), multiModeRes[0].Section_Content__c);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.testRecordCurrencies = null;
            DxCurrencyFormat.clearWarnings();
        }
    }

    @IsTest
    static void mergefieldsMethodHandlesUnqueriedDocumentTemplateAndWarnsOnDeletedCurrencyField() {
        Account acc = new Account(Name = 'No DocTemplate Query Co', AnnualRevenue = 1250);
        insert acc;

        Document_Template__c tpl = new Document_Template__c(
            Name = 'Unqueried Section Test',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"Deleted_Field__c","fallback":"EUR","style":"symbol"}'
        );
        insert tpl;
        Document_Template_Section__c sec = new Document_Template_Section__c(
            Name = 'Body',
            Document_Template__c = tpl.Id,
            Type__c = 'Context',
            Sequence__c = 1,
            Section_Content__c = '<p>{!Account.AnnualRevenue}</p>'
        );
        insert sec;

        // Deliberately omit Document_Template__c from the section SOQL query.
        List<Document_Template_Section__c> queriedWithoutTemplateField = [
            SELECT Id, Name, Section_Content__c, Section_Details__c, Type__c, New_Page__c, Sequence__c
            FROM Document_Template_Section__c
            WHERE Id = :sec.Id
        ];

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        DxCurrencyFormat.clearWarnings();
        try {
            List<Document_Template_Section__c> merged = MergeFieldsClass.mergefieldsMethod(queriedWithoutTemplateField, acc.Id, null);
            System.assert(merged[0].Section_Content__c.contains('€1,250<'), merged[0].Section_Content__c);
            List<String> warnings = DxCurrencyFormat.getWarnings();
            System.assert(!warnings.isEmpty(), 'Missing currency field should record a warning');
            System.assert(warnings[0].contains('Deleted_Field__c'), 'Warning must name the missing field: ' + warnings);
            System.assertEquals(0, [SELECT COUNT() FROM TransactionLog__c WHERE LogType__c = 'Exception']);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.clearWarnings();
        }
    }

    @IsTest
    static void dynamicTableChartFormatsCurrencyAndRoundsZeroDecimalCurrencies() {
        Account acc = new Account(Name = 'Dynamic Chart Currency Account');
        insert acc;
        insert new List<Opportunity>{
            new Opportunity(
                Name = 'Deal Fractional',
                AccountId = acc.Id,
                StageName = 'Prospecting',
                CloseDate = Date.today().addDays(1),
                Amount = 1250.5,
                Probability = 12.5
            ),
            new Opportunity(
                Name = 'Deal Whole',
                AccountId = acc.Id,
                StageName = 'Qualification',
                CloseDate = Date.today().addDays(2),
                Amount = 1250,
                Probability = 25
            )
        };

        Document_Template__c tpl = new Document_Template__c(
            Name = 'Dynamic Chart Decimal Test',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"","fallback":"EUR","style":"symbol"}'
        );
        insert tpl;

        String tableHtml = '<table><tbody><tr data-rowvalue="1"><td>{!Opportunity.Name}</td><td>{!Opportunity.Amount}</td></tr></tbody></table>';
        Map<String, Object> repeatCfg = new Map<String, Object>{
            'enabled' => true,
            'relationship' => 'Opportunities',
            'templateRowId' => 'row1',
            'sortField' => 'Name',
            'sortDirection' => 'ASC'
        };
        Document_Template_Section__c sec = new Document_Template_Section__c(
            Name = 'Opps Chart Table',
            Document_Template__c = tpl.Id,
            Type__c = 'Table',
            Sequence__c = 1,
            Section_Content__c = tableHtml,
            Section_Details__c = JSON.serialize(new Map<String, Object>{
                'dxTableV1' => new Map<String, Object>{ 'version' => 1, 'repeat' => repeatCfg },
                'dxChartV1' => new Map<String, Object>{
                    'version' => 1,
                    'enabled' => true,
                    'showValues' => true,
                    'type' => 'verticalBar',
                    'title' => 'EUR Deals',
                    'categoryField' => 'StageName',
                    'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount' } }
                }
            })
        );
        insert sec;

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        try {
            List<Document_Template_Section__c> eurRes = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
                acc.Id,
                null
            );
            String eurChart = eurRes[0].Section_Content__c.substringAfter('</table>');
            System.assert(eurChart.contains('>€1,250.50<'), eurChart);
            System.assert(eurChart.contains('>€1,250<'), eurChart);
            System.assert(!eurChart.contains('€1,250.5<'), eurChart);
            System.assert(!eurChart.contains('€1,250.00'), eurChart);

            tpl.Currency_Settings__c = '{"field":"","fallback":"JPY","style":"symbol"}';
            update tpl;
            sec.Section_Details__c = JSON.serialize(new Map<String, Object>{
                'dxTableV1' => new Map<String, Object>{ 'version' => 1, 'repeat' => repeatCfg },
                'dxChartV1' => new Map<String, Object>{
                    'version' => 1,
                    'enabled' => true,
                    'showValues' => true,
                    'type' => 'donut',
                    'title' => 'JPY Deals',
                    'categoryField' => 'StageName',
                    'showPercentages' => false,
                    'showValueLabels' => true,
                    'showLegend' => true,
                    'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Amount', 'label' => 'Amount' } }
                }
            });
            update sec;

            List<Document_Template_Section__c> jpyRes = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
                acc.Id,
                null
            );
            String jpyChart = jpyRes[0].Section_Content__c.substringAfter('</table>');
            System.assert(jpyChart.contains('>¥1,251<'), jpyChart);
            System.assert(jpyChart.contains('>¥1,250<'), jpyChart);
            System.assert(!jpyChart.contains('¥1,250.5'), jpyChart);

            sec.Section_Details__c = JSON.serialize(new Map<String, Object>{
                'dxTableV1' => new Map<String, Object>{ 'version' => 1, 'repeat' => repeatCfg },
                'dxChartV1' => new Map<String, Object>{
                    'version' => 1,
                    'enabled' => true,
                    'showValues' => true,
                    'type' => 'verticalBar',
                    'title' => 'Probabilities',
                    'categoryField' => 'StageName',
                    'series' => new List<Object>{ new Map<String, Object>{ 'field' => 'Probability', 'label' => 'Probability' } }
                }
            });
            update sec;

            List<Document_Template_Section__c> probRes = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
                acc.Id,
                null
            );
            String probChart = probRes[0].Section_Content__c.substringAfter('</table>');
            System.assert(probChart.contains('>25<'), probChart); // whole numbers, no currency formatting
            System.assert(!probChart.contains('25.00'), probChart);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
        }
    }

    @IsTest
    static void currencyTokensResolveAcrossAllPathsStylesCurrencyOnlyTemplatesAndPlaceholders() {
        Account accInr = new Account(Name = 'INR Account', AccountNumber = 'inr', AnnualRevenue = 1000);
        Account accCad = new Account(Name = 'CAD Account', AccountNumber = 'cad', AnnualRevenue = 2000);
        Account accFallback = new Account(Name = 'Fallback Account', AccountNumber = 'N/A', AnnualRevenue = 3000);
        insert new List<Account>{ accInr, accCad, accFallback };

        // 1. Template with NO saved Currency_Settings__c and ONLY {!Currency.*} tokens (no record fields)
        Document_Template__c noSettingsTpl = new Document_Template__c(
            Name = 'Currency Only No Settings',
            Related_To_Type__c = 'Account'
        );
        insert noSettingsTpl;
        Document_Template_Section__c noSettingsSec = new Document_Template_Section__c(
            Name = 'Only Currency',
            Document_Template__c = noSettingsTpl.Id,
            Type__c = 'Context',
            Sequence__c = 1,
            Section_Content__c = '<p>{!Currency.Code}|{! currency . symbol }|{!Currency.Unknown}</p>'
        );
        insert noSettingsSec;

        String defaultIso = DxCurrencyFormat.defaultCurrency();
        String defaultSymTrimmed = DxCurrencyFormat.prefix(defaultIso).trim();

        List<Document_Template_Section__c> singleNoSettings = MergeFieldsClass.mergefieldsMethod(
            new List<Document_Template_Section__c>{ noSettingsSec.clone(true, true, true, true) },
            accInr.Id,
            null
        );
        System.assertEquals('<p>' + defaultIso + '|' + defaultSymTrimmed + '|{!Currency.Unknown}</p>', singleNoSettings[0].Section_Content__c);

        List<Document_Template_Section__c> multiNoSettings = MergeFieldsClass.mergefieldsMethodMultiple(
            new List<Document_Template_Section__c>{ noSettingsSec.clone(true, true, true, true) },
            new List<String>{ accInr.Id, accCad.Id }
        );
        System.assertEquals(2, multiNoSettings.size());
        System.assertEquals('<p>' + defaultIso + '|' + defaultSymTrimmed + '|{!Currency.Unknown}</p>', multiNoSettings[0].Section_Content__c);
        System.assertEquals('<p>' + defaultIso + '|' + defaultSymTrimmed + '|{!Currency.Unknown}</p>', multiNoSettings[1].Section_Content__c);

        Map<Id, List<Document_Template_Section__c>> multiPdfNoSettings = MergeFieldsClass.mergefieldsMethodMultiplePdf(
            new List<Document_Template_Section__c>{ noSettingsSec.clone(true, true, true, true) },
            new List<String>{ accInr.Id, accCad.Id }
        );
        System.assertEquals('<p>' + defaultIso + '|' + defaultSymTrimmed + '|{!Currency.Unknown}</p>', multiPdfNoSettings.get(accInr.Id)[0].Section_Content__c);

        // 2. Single-currency settings across Header, Footer, Context, Clause, Table, Translations, and %%Placeholders%%
        Document_Template__c styledTpl = new Document_Template__c(
            Name = 'Styled Currency Tokens',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"AccountNumber","fallback":"EUR","style":"symbol"}'
        );
        insert styledTpl;
        String userLang = UserInfo.getLanguage();
        insert new Translator__c(
            DocumentTemplate__c = styledTpl.Id,
            Name = 'CUR_TAG',
            Language__c = userLang,
            Translated_Value__c = 'Cur: {!Currency.Code} ({!Currency.Symbol})'
        );
        Document_Template_Section__c hdr = new Document_Template_Section__c(
            Name = 'Hdr', Document_Template__c = styledTpl.Id, Type__c = 'Header', Sequence__c = 1,
            Section_Content__c = '{"sectionsContent":[{"value":"<p>{!CURRENCY.CODE}-{!currency.symbol}</p>"}]}'
        );
        Document_Template_Section__c body = new Document_Template_Section__c(
            Name = 'Body', Document_Template__c = styledTpl.Id, Type__c = 'Context', Sequence__c = 2,
            Section_Content__c = '<p>&lt;&lt;CUR_TAG&gt;&gt;|%%DynCur%%|##EmbTbl##</p>'
        );
        Document_Template_Section__c clauseSec = new Document_Template_Section__c(
            Name = 'ClauseSec', Document_Template__c = styledTpl.Id, Type__c = 'Clause', Sequence__c = 3,
            Section_Content__c = '<p>{! Currency.Code }-{! Currency.Symbol }</p>'
        );
        Document_Template_Section__c embTbl = new Document_Template_Section__c(
            Name = 'EmbTbl', Document_Template__c = styledTpl.Id, Type__c = 'Table', Sequence__c = 4,
            Section_Content__c = '<table><thead><tr><th>{!Currency.Code}</th></tr></thead><tbody><tr><td>{!Currency.Symbol}</td></tr></tbody><tfoot><tr><td>{!Currency.Code}</td></tr></tfoot></table>'
        );
        Document_Template_Section__c ftr = new Document_Template_Section__c(
            Name = 'Ftr', Document_Template__c = styledTpl.Id, Type__c = 'Footer', Sequence__c = 5,
            Section_Content__c = '{"sectionsContent":[{"value":"<p>{!Currency.Code}/{!Currency.Symbol}</p>"}]}'
        );
        List<Document_Template_Section__c> allSecs = new List<Document_Template_Section__c>{ hdr, body, clauseSec, embTbl, ftr };
        insert allSecs;

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        DxCurrencyFormat.clearWarnings();
        try {
            List<Document_Template_Section__c> singleStyled = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{
                    hdr.clone(true, true, true, true),
                    body.clone(true, true, true, true),
                    clauseSec.clone(true, true, true, true),
                    embTbl.clone(true, true, true, true),
                    ftr.clone(true, true, true, true)
                },
                accInr.Id,
                new Map<String, Object>{ 'DynCur' => '{!Currency.Code}' }
            );
            System.assert(singleStyled[0].Section_Content__c.contains('INR-₹'), singleStyled[0].Section_Content__c);
            System.assert(singleStyled[1].Section_Content__c.contains('Cur: INR (₹)|INR|<table>'), singleStyled[1].Section_Content__c);
            System.assert(singleStyled[1].Section_Content__c.contains('<th>INR</th>'), singleStyled[1].Section_Content__c);
            System.assert(singleStyled[1].Section_Content__c.contains('<td>₹</td>'), singleStyled[1].Section_Content__c);
            System.assert(singleStyled[2].Section_Content__c.contains('INR-₹'), singleStyled[2].Section_Content__c);
            System.assert(singleStyled[3].Section_Content__c.contains('INR/₹'), singleStyled[3].Section_Content__c);

            // Switch style to 'country' (CAD -> C$) and 'code' (CAD -> CAD with no trailing space)
            styledTpl.Currency_Settings__c = '{"field":"AccountNumber","fallback":"CHF","style":"country"}';
            update styledTpl;
            Map<Id, List<Document_Template_Section__c>> multiCountryPdf = MergeFieldsClass.mergefieldsMethodMultiplePdf(
                new List<Document_Template_Section__c>{
                    hdr.clone(true, true, true, true),
                    clauseSec.clone(true, true, true, true)
                },
                new List<String>{ accCad.Id, accFallback.Id }
            );
            System.assert(multiCountryPdf.get(accCad.Id)[0].Section_Content__c.contains('CAD-C$'), multiCountryPdf.get(accCad.Id)[0].Section_Content__c);
            System.assert(multiCountryPdf.get(accFallback.Id)[1].Section_Content__c.contains('CHF-CHF'), multiCountryPdf.get(accFallback.Id)[1].Section_Content__c);

            styledTpl.Currency_Settings__c = '{"field":"AccountNumber","fallback":"EUR","style":"code"}';
            update styledTpl;
            List<Document_Template_Section__c> multiCode = MergeFieldsClass.mergefieldsMethodMultiple(
                new List<Document_Template_Section__c>{
                    clauseSec.clone(true, true, true, true)
                },
                new List<String>{ accCad.Id, accInr.Id }
            );
            System.assertEquals('<p>CAD-CAD</p>', multiCode[0].Section_Content__c);
            System.assertEquals('<p>INR-INR</p>', multiCode[1].Section_Content__c);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.clearWarnings();
        }
    }

    @IsTest
    static void currencyTokensResolveInsideRepeatingRowsAndMultiCurrencyOrg() {
        Account acc = new Account(Name = 'Repeat Currency Co', AccountNumber = 'cad', AnnualRevenue = 5000);
        List<String> activeCodes = activeOrgCurrencies();
        String parentIso = activeCodes.size() >= 2 ? activeCodes[0] : UserInfo.getDefaultCurrency();
        String childIsoB = activeCodes.size() >= 2 ? activeCodes[1] : UserInfo.getDefaultCurrency();
        if (activeCodes.size() >= 2) {
            acc.put('CurrencyIsoCode', parentIso);
        }
        insert acc;

        Opportunity opp1 = new Opportunity(Name = 'Alpha', AccountId = acc.Id, StageName = 'Prospecting', CloseDate = Date.today(), Amount = 100);
        Opportunity opp2 = new Opportunity(Name = 'Beta', AccountId = acc.Id, StageName = 'Prospecting', CloseDate = Date.today(), Amount = 200);
        if (activeCodes.size() >= 2) {
            opp1.put('CurrencyIsoCode', parentIso);
            opp2.put('CurrencyIsoCode', childIsoB);
        }
        insert new List<Opportunity>{ opp1, opp2 };

        Document_Template__c tpl = new Document_Template__c(
            Name = 'Repeating Row Currency Tokens',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"AccountNumber","fallback":"USD","style":"country"}'
        );
        insert tpl;

        String tableHtml = '<table><thead><tr><th>Doc:{!Currency.Code}</th><th>DocSym:{!Currency.Symbol}</th></tr></thead>'
            + '<tbody><tr data-rowvalue="1"><td>{!Currency.Code}</td><td>{!Currency.Symbol}</td></tr></tbody>'
            + '<tfoot><tr><td>Footer:{!Currency.Code}</td><td>{!Account.AnnualRevenue}</td></tr></tfoot></table>';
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
            }
        });
        Document_Template_Section__c sec = new Document_Template_Section__c(
            Name = 'Repeat Only Currency',
            Document_Template__c = tpl.Id,
            Type__c = 'Table',
            Sequence__c = 1,
            Section_Content__c = tableHtml,
            Section_Details__c = tableDetails
        );
        insert sec;

        // Single-currency mode: document, header, repeating rows, and footer all follow settings (CAD / C$; AnnualRevenue 0 decimals)
        DxCurrencyFormat.multiCurrencyTestOverride = false;
        try {
            List<Document_Template_Section__c> singleMode = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
                acc.Id,
                null
            );
            String html = singleMode[0].Section_Content__c;
            System.assert(html.contains('<th>Doc:CAD</th><th>DocSym:C$</th>'), html);
            System.assert(html.contains('<td>CAD</td><td>C$</td>'), html);
            System.assert(html.contains('<td>Footer:CAD</td><td>' + DxCurrencyFormat.formatAmount(5000, 'C$', 0) + '</td>'), html);

            List<Document_Template_Section__c> multiMode = MergeFieldsClass.mergefieldsMethodMultiple(
                new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
                new List<String>{ acc.Id }
            );
            System.assert(multiMode[0].Section_Content__c.contains('<td>CAD</td><td>C$</td>'), multiMode[0].Section_Content__c);

            Map<Id, List<Document_Template_Section__c>> multiPdf = MergeFieldsClass.mergefieldsMethodMultiplePdf(
                new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
                new List<String>{ acc.Id }
            );
            System.assert(multiPdf.get(acc.Id)[0].Section_Content__c.contains('<td>CAD</td><td>C$</td>'), multiPdf.get(acc.Id)[0].Section_Content__c);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
        }

        // Multi-currency mode (works via testRecordCurrencies in single-currency orgs AND via real CurrencyIsoCode in multi-currency orgs)
        DxCurrencyFormat.multiCurrencyTestOverride = true;
        String expectedRowA = activeCodes.size() >= 2 ? parentIso : 'INR';
        String expectedRowB = activeCodes.size() >= 2 ? childIsoB : 'CAD';
        String expectedParent = activeCodes.size() >= 2 ? parentIso : 'EUR';
        if (activeCodes.size() < 2) {
            DxCurrencyFormat.testRecordCurrencies = new Map<Id, String>{
                acc.Id => expectedParent,
                opp1.Id => expectedRowA,
                opp2.Id => expectedRowB
            };
        }
        try {
            List<Document_Template_Section__c> mcResult = MergeFieldsClass.mergefieldsMethod(
                new List<Document_Template_Section__c>{ sec.clone(true, true, true, true) },
                acc.Id,
                null
            );
            String mcHtml = mcResult[0].Section_Content__c;
            System.assert(mcHtml.contains('<th>Doc:' + expectedParent + '</th>'), mcHtml);
            System.assert(mcHtml.contains('<td>' + expectedRowA + '</td><td>' + DxCurrencyFormat.symbolForStyle(expectedRowA, 'country') + '</td>'), mcHtml);
            System.assert(mcHtml.contains('<td>' + expectedRowB + '</td><td>' + DxCurrencyFormat.symbolForStyle(expectedRowB, 'country') + '</td>'), mcHtml);
            System.assert(mcHtml.contains('<td>Footer:' + expectedParent + '</td>'), mcHtml);
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.testRecordCurrencies = null;
        }
    }
}
