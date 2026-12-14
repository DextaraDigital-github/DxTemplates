@IsTest
private class DxCurrencyFormat_Test {

    @IsTest
    static void prefixMapsDistinctSymbolsAndFallsBackToIsoWithSpace() {
        Map<String, String> expectedSymbols = new Map<String, String>{
            'USD' => '$', 'EUR' => '€', 'GBP' => '£', 'INR' => '₹', 'JPY' => '¥',
            'THB' => '฿', 'TRY' => '₺', 'RUB' => '₽', 'KRW' => '₩', 'VND' => '₫',
            'NGN' => '₦', 'ILS' => '₪', 'UAH' => '₴', 'PHP' => '₱', 'KZT' => '₸',
            'MNT' => '₮', 'GEL' => '₾', 'AZN' => '₼', 'AMD' => '֏', 'BDT' => '৳',
            'KHR' => '៛', 'LAK' => '₭', 'PYG' => '₲', 'GHS' => '₵', 'CRC' => '₡'
        };
        for (String code : expectedSymbols.keySet()) {
            System.assertEquals(expectedSymbols.get(code), DxCurrencyFormat.prefix(code), code);
        }
        System.assertEquals('$', DxCurrencyFormat.prefix(' usd '));

        for (String shared : new List<String>{ 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'CNY', 'CHF' }) {
            System.assertEquals(shared + ' ', DxCurrencyFormat.prefix(shared), shared);
        }
        System.assertEquals('', DxCurrencyFormat.prefix(null));
        System.assertEquals('', DxCurrencyFormat.prefix(''));
        System.assertEquals('', DxCurrencyFormat.prefix('   '));
    }

    @IsTest
    static void decimalsUsesZeroForNoMinorUnitCurrenciesAndFieldScaleOtherwise() {
        List<String> zeroDecimalCodes = new List<String>{
            'JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX', 'RWF', 'PYG',
            'XAF', 'XOF', 'XPF', 'KMF', 'GNF', 'DJF', 'BIF', 'VUV'
        };
        for (String code : zeroDecimalCodes) {
            System.assertEquals(0, DxCurrencyFormat.decimals(code, 2), code);
            System.assertEquals(0, DxCurrencyFormat.decimals(code, null), code);
        }

        System.assertEquals(2, DxCurrencyFormat.decimals('USD', null));
        System.assertEquals(4, DxCurrencyFormat.decimals('EUR', 4));
        System.assertEquals(2, DxCurrencyFormat.decimals('CAD', 2));
        System.assertEquals(2, DxCurrencyFormat.decimals('', null));
        System.assertEquals(3, DxCurrencyFormat.decimals(null, 3));

        // Simulate cached CurrencyType metadata override in a transaction.
        DxCurrencyFormat.orgDecimalPlacesLoaded = true;
        DxCurrencyFormat.orgDecimalPlaces = new Map<String, Integer>{ 'CUSTOM0' => 0, 'USD' => 2 };
        try {
            System.assertEquals(0, DxCurrencyFormat.decimals('CUSTOM0', 2));
            System.assertEquals(4, DxCurrencyFormat.decimals('USD', 4));
            System.assertEquals(0, DxCurrencyFormat.decimals('JPY', 2));
        } finally {
            DxCurrencyFormat.orgDecimalPlacesLoaded = false;
            DxCurrencyFormat.orgDecimalPlaces = null;
        }
    }

    @IsTest
    static void currencyOfHandlesUnqueriedObjectsNullAndMultiCurrency() {
        String defaultCode = UserInfo.getDefaultCurrency();
        System.assertEquals(defaultCode, DxCurrencyFormat.currencyOf(null));

        Account unpopulated = new Account(Name = 'No Currency Queried');
        System.assertEquals(defaultCode, DxCurrencyFormat.currencyOf(unpopulated));

        // Attachment does not have CurrencyIsoCode in any org type.
        Attachment noFieldObj = new Attachment(Name = 'a.txt');
        System.assertEquals(defaultCode, DxCurrencyFormat.currencyOf(noFieldObj));

        if (UserInfo.isMultiCurrencyOrganization()) {
            Account eurAcc = new Account(Name = 'EUR Acc');
            eurAcc.put('CurrencyIsoCode', 'EUR');
            System.assertEquals('EUR', DxCurrencyFormat.currencyOf(eurAcc));

            Account inserted = new Account(Name = 'Inserted Without Currency Query');
            insert inserted;
            Account queriedWithoutCurrency = [SELECT Id, Name FROM Account WHERE Id = :inserted.Id LIMIT 1];
            System.assertEquals(defaultCode, DxCurrencyFormat.currencyOf(queriedWithoutCurrency));
        }
    }

    @IsTest
    static void isMixedDetectsDistinctNonBlankCurrencyCodes() {
        System.assertEquals(false, DxCurrencyFormat.isMixed((List<String>) null));
        System.assertEquals(false, DxCurrencyFormat.isMixed((Set<String>) null));
        System.assertEquals(false, DxCurrencyFormat.isMixed(new List<String>()));
        System.assertEquals(false, DxCurrencyFormat.isMixed(new List<String>{ null, '', '   ' }));
        System.assertEquals(false, DxCurrencyFormat.isMixed(new List<String>{ 'USD', 'usd', null, '' }));
        System.assertEquals(false, DxCurrencyFormat.isMixed(new Set<String>{ 'EUR' }));

        System.assertEquals(true, DxCurrencyFormat.isMixed(new List<String>{ 'EUR', 'THB' }));
        System.assertEquals(true, DxCurrencyFormat.isMixed(new List<String>{ null, 'USD', '', 'CAD' }));
        System.assertEquals(true, DxCurrencyFormat.isMixed(new Set<String>{ 'USD', 'EUR' }));
    }
}
