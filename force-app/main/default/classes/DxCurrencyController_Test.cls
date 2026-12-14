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
}
