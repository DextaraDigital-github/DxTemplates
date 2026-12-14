@IsTest
private class DxCurrencyController_Test {
    @IsTest
    static void returnsExpectedContextForRunningOrg() {
        User testUser = DexUtilTestDataFactory.CreateTestUser();
        System.runAs(testUser) {
            Test.startTest();
            DxCurrencyController.CurrencyContext ctx = DxCurrencyController.getActiveCurrencies();
            Test.stopTest();

            Boolean expectedMulti = UserInfo.isMultiCurrencyOrganization();
            System.assertEquals(expectedMulti, ctx.isMultiCurrency, 'isMultiCurrency should match UserInfo.isMultiCurrencyOrganization()');
            System.assertNotEquals(null, ctx.currencies, 'currencies list should never be null');
            if (!expectedMulti) {
                System.assertEquals(0, ctx.currencies.size(), 'Single-currency org must return no codes');
            } else {
                System.assert(ctx.currencies.size() > 0, 'Multi-currency org should have at least one active currency');
                System.assertEquals(true, ctx.currencies[0].isCorporate, 'Corporate currency must be returned first');
                for (DxCurrencyController.ActiveCurrency curr : ctx.currencies) {
                    System.assert(String.isNotBlank(curr.isoCode), 'Active currency ISO code must be populated');
                }
            }
        }
    }

    @IsTest
    static void singleCurrencyReturnsNoCodes() {
        DxCurrencyController.multiCurrencyOverride = false;
        DxCurrencyController.activeCurrenciesOverride = new List<DxCurrencyController.ActiveCurrency>{
            new DxCurrencyController.ActiveCurrency('USD', true)
        };

        DxCurrencyController.CurrencyContext ctx = DxCurrencyController.getActiveCurrencies();

        System.assertEquals(false, ctx.isMultiCurrency);
        System.assertEquals(0, ctx.currencies.size());
    }

    @IsTest
    static void multiCurrencyReturnsConfiguredCurrenciesWithCorporateFirst() {
        DxCurrencyController.multiCurrencyOverride = true;
        DxCurrencyController.activeCurrenciesOverride = new List<DxCurrencyController.ActiveCurrency>{
            new DxCurrencyController.ActiveCurrency('INR', true),
            new DxCurrencyController.ActiveCurrency('USD', false),
            new DxCurrencyController.ActiveCurrency('EUR', false)
        };

        DxCurrencyController.CurrencyContext ctx = DxCurrencyController.getActiveCurrencies();

        System.assertEquals(true, ctx.isMultiCurrency);
        System.assertEquals(3, ctx.currencies.size());
        System.assertEquals('INR', ctx.currencies[0].isoCode);
        System.assertEquals(true, ctx.currencies[0].isCorporate);
        System.assertEquals('USD', ctx.currencies[1].isoCode);
        System.assertEquals(false, ctx.currencies[1].isCorporate);
    }

    @IsTest
    static void toActiveCurrenciesHandlesNullAndEmptyLists() {
        System.assertEquals(0, DxCurrencyController.toActiveCurrencies(null).size());
        System.assertEquals(0, DxCurrencyController.toActiveCurrencies(new List<SObject>()).size());
    }

    @IsTest
    static void getSettingsAndSaveSettingsRoundTripAndValidate() {
        Document_Template__c tpl = new Document_Template__c(
            Name = 'Currency Settings Test',
            Related_To_Type__c = 'Opportunity'
        );
        insert tpl;

        DxCurrencyController.multiCurrencyOverride = false;
        try {
            DxCurrencyController.SettingsView initialView = DxCurrencyController.getSettings(tpl.Id);
            System.assertEquals(null, initialView.settingsJson);
            System.assertEquals(false, initialView.multiCurrency);
            System.assert(!initialView.currencyOptions.isEmpty(), 'ISO currency options must be populated even in single-currency mode');
            Set<String> fieldValues = new Set<String>();
            Set<String> currencyLabels = new Set<String>();
            for (DxCurrencyController.Option opt : initialView.fieldOptions) {
                fieldValues.add(opt.value);
            }
            for (DxCurrencyController.Option opt : initialView.currencyOptions) {
                currencyLabels.add(opt.label);
            }
            System.assert(fieldValues.contains('Name'), 'Direct text fields must be exposed');
            System.assert(fieldValues.contains('StageName'), 'Direct picklist fields must be exposed');
            System.assert(fieldValues.contains('Account.AccountNumber'), 'Direct parent text fields must be exposed');
            System.assert(currencyLabels.contains('USD - US Dollar'), 'Currency options must use ISO code - name labels');

            String emptyDefaultPayload = '{"field":"","fallback":"","style":"symbol"}';
            DxCurrencyController.saveSettings(tpl.Id, emptyDefaultPayload);
            Document_Template__c reloadedDefault = [SELECT Currency_Settings__c FROM Document_Template__c WHERE Id = :tpl.Id];
            System.assert(String.isNotBlank(reloadedDefault.Currency_Settings__c), 'All-empty field+fallback with style symbol must still save');

            String customPayload = '{"field":"Account.AccountNumber","fallback":"cad","style":"country"}';
            DxCurrencyController.saveSettings(tpl.Id, customPayload);
            DxCurrencyController.SettingsView updatedView = DxCurrencyController.getSettings(tpl.Id);
            DxCurrencyFormat.CurrencySettings parsed = DxCurrencyFormat.parseSettings(updatedView.settingsJson);
            System.assertEquals('Account.AccountNumber', parsed.field);
            System.assertEquals('CAD', parsed.fallback);
            System.assertEquals('country', parsed.style);

            try {
                DxCurrencyController.saveSettings(tpl.Id, '{"field":"Amount","fallback":"USD","style":"symbol"}');
                System.assert(false, 'Non text/picklist field must be rejected');
            } catch (AuraHandledException expected) {
                System.assert(String.isNotBlank(expected.getMessage()));
            }
            try {
                DxCurrencyController.saveSettings(tpl.Id, '{"field":"","fallback":"12","style":"symbol"}');
                System.assert(false, 'Invalid fallback ISO code must be rejected');
            } catch (AuraHandledException expected) {
                System.assert(String.isNotBlank(expected.getMessage()));
            }
            try {
                DxCurrencyController.saveSettings(tpl.Id, '{"field":"","fallback":"USD","style":"invalid"}');
                System.assert(false, 'Invalid style must be rejected');
            } catch (AuraHandledException expected) {
                System.assert(String.isNotBlank(expected.getMessage()));
            }

            tpl.IsActive__c = true;
            update tpl;
            try {
                DxCurrencyController.saveSettings(tpl.Id, emptyDefaultPayload);
                System.assert(false, 'Active templates must reject currency setting saves');
            } catch (AuraHandledException expected) {
                System.assert(expected.getMessage().toLowerCase().contains('cannot be edited'));
            }
        } finally {
            DxCurrencyController.multiCurrencyOverride = null;
        }
    }

    @IsTest
    static void currencyOptionsIncludeExtendedIsoCodesAndOrgDefaultCurrency() {
        Document_Template__c tpl = new Document_Template__c(
            Name = 'Currency Options Test',
            Related_To_Type__c = 'Account'
        );
        insert tpl;

        DxCurrencyController.multiCurrencyOverride = false;
        DxCurrencyFormat.testOrgDefaultCurrency = 'BWP';
        try {
            DxCurrencyController.SettingsView view = DxCurrencyController.getSettings(tpl.Id);
            Set<String> codes = new Set<String>();
            for (DxCurrencyController.Option opt : view.currencyOptions) {
                codes.add(opt.value);
            }
            System.assert(codes.contains('BWP'), 'Org default currency must always be included in currencyOptions');
            for (String code : new List<String>{
                'AMD', 'AZN', 'BDT', 'BHD', 'BGN', 'DZD', 'GEL', 'GHS', 'IQD', 'JOD',
                'KHR', 'KWD', 'KZT', 'LAK', 'LKR', 'MAD', 'MNT', 'NPR', 'OMR', 'PKR',
                'PYG', 'QAR', 'RSD', 'RUB', 'TND', 'UAH', 'CRC', 'XAF', 'XOF'
            }) {
                System.assert(codes.contains(code), 'Expected currency option for ' + code);
            }
        } finally {
            DxCurrencyController.multiCurrencyOverride = null;
            DxCurrencyFormat.testOrgDefaultCurrency = null;
        }
    }

    @IsTest
    static void saveSettingsValidatesRealIsoCodesAndOptionsExcludeNonIsoCodes() {
        Document_Template__c tpl = new Document_Template__c(
            Name = 'ISO 4217 Validation Test',
            Related_To_Type__c = 'Account'
        );
        insert tpl;

        DxCurrencyController.multiCurrencyOverride = true;
        DxCurrencyController.activeCurrenciesOverride = new List<DxCurrencyController.ActiveCurrency>{
            new DxCurrencyController.ActiveCurrency('USD', true),
            new DxCurrencyController.ActiveCurrency('XTS', false),
            new DxCurrencyController.ActiveCurrency('HRK', false)
        };
        DxCurrencyFormat.testOrgDefaultCurrency = 'TBD';
        try {
            DxCurrencyController.SettingsView view = DxCurrencyController.getSettings(tpl.Id);
            Set<String> optionCodes = new Set<String>();
            for (DxCurrencyController.Option opt : view.currencyOptions) {
                optionCodes.add(opt.value);
                System.assert(DxCurrencyFormat.isValidIsoCode(opt.value), 'Unexpected non-ISO option: ' + opt.value);
            }
            System.assert(!optionCodes.contains('TBD'), 'Non-ISO org default must not appear in currencyOptions');
            System.assert(!optionCodes.contains('XTS'), 'Test code XTS must not appear in currencyOptions');
            System.assert(optionCodes.contains('HRK'), 'Withdrawn ISO code HRK should be allowed in options');

            try {
                DxCurrencyController.saveSettings(tpl.Id, '{"field":"","fallback":"TBD","style":"symbol"}');
                System.assert(false, 'Unrecognised 3-letter fallback TBD must be refused');
            } catch (AuraHandledException expected) {
                System.assert(expected.getMessage().contains('TBD'), expected.getMessage());
                System.assert(expected.getMessage().contains('ISO 4217'), expected.getMessage());
            }

            DxCurrencyController.saveSettings(tpl.Id, '{"field":"","fallback":"inr","style":"symbol"}');
            System.assertEquals('INR', DxCurrencyFormat.parseSettings(DxCurrencyController.getSettings(tpl.Id).settingsJson).fallback);

            DxCurrencyController.saveSettings(tpl.Id, '{"field":"","fallback":"HRK","style":"symbol"}');
            System.assertEquals('HRK', DxCurrencyFormat.parseSettings(DxCurrencyController.getSettings(tpl.Id).settingsJson).fallback);
        } finally {
            DxCurrencyController.multiCurrencyOverride = null;
            DxCurrencyController.activeCurrenciesOverride = null;
            DxCurrencyFormat.testOrgDefaultCurrency = null;
        }
    }
}
