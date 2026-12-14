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

    @IsTest
    static void prefixForStyleHandlesSymbolCodeCountryAndUnknown() {
        System.assertEquals('$', DxCurrencyFormat.prefixForStyle('USD', 'symbol'));
        System.assertEquals('$', DxCurrencyFormat.prefixForStyle('CAD', 'symbol'));
        System.assertEquals('$', DxCurrencyFormat.prefixForStyle('AUD', 'symbol'));
        System.assertEquals('$', DxCurrencyFormat.prefixForStyle('NZD', 'symbol'));
        System.assertEquals('$', DxCurrencyFormat.prefixForStyle('SGD', 'symbol'));
        System.assertEquals('$', DxCurrencyFormat.prefixForStyle('HKD', 'symbol'));
        System.assertEquals('$', DxCurrencyFormat.prefixForStyle('MXN', 'symbol'));
        System.assertEquals('¥', DxCurrencyFormat.prefixForStyle('CNY', 'symbol'));
        System.assertEquals('€', DxCurrencyFormat.prefixForStyle('EUR', 'symbol'));
        System.assertEquals('XXX ', DxCurrencyFormat.prefixForStyle('XXX', 'symbol'));

        System.assertEquals('CAD ', DxCurrencyFormat.prefixForStyle('cad', 'code'));
        System.assertEquals('US$', DxCurrencyFormat.prefixForStyle('USD', 'country'));
        System.assertEquals('C$', DxCurrencyFormat.prefixForStyle('CAD', 'country'));
        System.assertEquals('A$', DxCurrencyFormat.prefixForStyle('AUD', 'country'));
        System.assertEquals('NZ$', DxCurrencyFormat.prefixForStyle('NZD', 'country'));
        System.assertEquals('S$', DxCurrencyFormat.prefixForStyle('SGD', 'country'));
        System.assertEquals('HK$', DxCurrencyFormat.prefixForStyle('HKD', 'country'));
        System.assertEquals('MX$', DxCurrencyFormat.prefixForStyle('MXN', 'country'));
        System.assertEquals('CN¥', DxCurrencyFormat.prefixForStyle('CNY', 'country'));
        System.assertEquals('JP¥', DxCurrencyFormat.prefixForStyle('JPY', 'country'));
        System.assertEquals('€', DxCurrencyFormat.prefixForStyle('EUR', 'country'));
        System.assertEquals('CHF ', DxCurrencyFormat.prefixForStyle('CHF', 'country'));
    }

    @IsTest
    static void parseSettingsAndResolveEffectiveCurrencyRespectPrecedenceAndWarnings() {
        System.assertEquals(null, DxCurrencyFormat.parseSettings(null));
        System.assertEquals(null, DxCurrencyFormat.parseSettings('   '));
        System.assertEquals(null, DxCurrencyFormat.parseSettings('{invalid'));

        DxCurrencyFormat.CurrencySettings emptySaved = DxCurrencyFormat.parseSettings('{"field":"","fallback":"","style":"symbol"}');
        System.assertNotEquals(null, emptySaved);
        System.assertEquals('', emptySaved.field);
        System.assertEquals('', emptySaved.fallback);
        System.assertEquals('symbol', emptySaved.style);

        DxCurrencyFormat.multiCurrencyTestOverride = false;
        DxCurrencyFormat.testOrgDefaultCurrency = 'GBP';
        DxCurrencyFormat.clearWarnings();
        try {
            Account parentAcc = new Account(Name = 'Parent Co', AccountNumber = 'cad');
            insert parentAcc;
            Account childAcc = new Account(Name = 'Child Co', ParentId = parentAcc.Id, AccountNumber = 'INVALID1');
            insert childAcc;
            Account queried = [SELECT Id, AccountNumber, Parent.AccountNumber FROM Account WHERE Id = :childAcc.Id];

            DxCurrencyFormat.CurrencySettings parentPathSettings = DxCurrencyFormat.parseSettings(
                '{"field":"Parent.AccountNumber","fallback":"EUR","style":"country"}'
            );
            System.assertEquals('CAD', DxCurrencyFormat.resolveEffectiveCurrency(parentPathSettings, queried, null, true));
            System.assertEquals(0, DxCurrencyFormat.getWarnings().size());

            DxCurrencyFormat.CurrencySettings invalidFieldSettings = DxCurrencyFormat.parseSettings(
                '{"field":"AccountNumber","fallback":"EUR","style":"symbol"}'
            );
            System.assertEquals('EUR', DxCurrencyFormat.resolveEffectiveCurrency(invalidFieldSettings, queried, null, true));
            System.assertEquals(1, DxCurrencyFormat.getWarnings().size());
            // Deduplicated when invoked repeatedly for the same invalid field value.
            System.assertEquals('EUR', DxCurrencyFormat.resolveEffectiveCurrency(invalidFieldSettings, queried, null, true));
            System.assertEquals(1, DxCurrencyFormat.getWarnings().size());

            DxCurrencyFormat.CurrencySettings orgFallbackSettings = DxCurrencyFormat.parseSettings(
                '{"field":"Site","fallback":"","style":"symbol"}'
            );
            System.assertEquals('GBP', DxCurrencyFormat.resolveEffectiveCurrency(orgFallbackSettings, queried, null, true));

            // Multi-currency mode ignores field/fallback and uses value holder's currency.
            DxCurrencyFormat.multiCurrencyTestOverride = true;
            DxCurrencyFormat.testRecordCurrencies = new Map<Id, String>{ childAcc.Id => 'JPY' };
            System.assertEquals('JPY', DxCurrencyFormat.resolveEffectiveCurrency(parentPathSettings, queried, queried, true));
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.testOrgDefaultCurrency = null;
            DxCurrencyFormat.testRecordCurrencies = null;
            DxCurrencyFormat.clearWarnings();
        }
    }

    @IsTest
    static void loadSettingsJsonSupportsSectionAndTemplateIdsAndKnownNamesIncludeExtendedIsoCodes() {
        Document_Template__c tpl = new Document_Template__c(
            Name = 'Loader Template',
            Related_To_Type__c = 'Account',
            Currency_Settings__c = '{"field":"","fallback":"UAH","style":"symbol"}'
        );
        insert tpl;
        Document_Template_Section__c sec = new Document_Template_Section__c(
            Name = 'Loader Section',
            Document_Template__c = tpl.Id,
            Type__c = 'Context',
            Sequence__c = 1,
            Section_Content__c = '<p>Hi</p>'
        );
        insert sec;
        Account acc = new Account(Name = 'Not a Template');
        insert acc;

        System.assertEquals(tpl.Currency_Settings__c, DxCurrencyFormat.loadSettingsJson(tpl.Id));
        System.assertEquals(tpl.Currency_Settings__c, DxCurrencyFormat.loadSettingsJson(sec.Id));
        System.assertEquals(null, DxCurrencyFormat.loadSettingsJson(null));
        System.assertEquals(null, DxCurrencyFormat.loadSettingsJson(acc.Id));

        Map<String, String> names = DxCurrencyFormat.getKnownCurrencyNames();
        for (String code : new List<String>{
            'AMD', 'AZN', 'BDT', 'BHD', 'BGN', 'DZD', 'GEL', 'GHS', 'IQD', 'JOD',
            'KHR', 'KWD', 'KZT', 'LAK', 'LKR', 'MAD', 'MNT', 'NPR', 'OMR', 'PKR',
            'PYG', 'QAR', 'RSD', 'RUB', 'TND', 'UAH', 'CRC', 'XAF', 'XOF'
        }) {
            System.assert(names.containsKey(code), 'Missing ISO_CURRENCY_NAMES entry for ' + code);
        }

        System.assertEquals('-C$1,250.00', DxCurrencyFormat.formatAmount(-1250, 'C$', 2));
        System.assertEquals('₲1,250', DxCurrencyFormat.formatAmount(1250, '₲', 0));
    }

    @IsTest
    static void symbolForStyleReturnsTrimmedLabelsAndFallsBackToCodeOrPrefix() {
        System.assertEquals('₹', DxCurrencyFormat.symbolForStyle('INR', 'symbol'));
        System.assertEquals('$', DxCurrencyFormat.symbolForStyle('USD', 'symbol'));
        System.assertEquals('$', DxCurrencyFormat.symbolForStyle('CAD', 'symbol'));
        System.assertEquals('C$', DxCurrencyFormat.symbolForStyle('CAD', 'country'));
        System.assertEquals('US$', DxCurrencyFormat.symbolForStyle('USD', 'country'));
        System.assertEquals('CAD', DxCurrencyFormat.symbolForStyle('cad', 'code'));
        System.assertEquals('CHF', DxCurrencyFormat.symbolForStyle('CHF', 'symbol'));
        System.assertEquals('XYZ', DxCurrencyFormat.symbolForStyle('xyz', 'country'));

        // Without saved settings (null/blank style), trims DxCurrencyFormat.prefix
        System.assertEquals('$', DxCurrencyFormat.symbolForStyle('USD', null));
        System.assertEquals('₹', DxCurrencyFormat.symbolForStyle('INR', ''));
        System.assertEquals('CAD', DxCurrencyFormat.symbolForStyle('CAD', null));
        System.assertEquals('', DxCurrencyFormat.symbolForStyle('', 'symbol'));
    }

    @IsTest
    static void isValidIsoCodeAcceptsRealAndWithdrawnIsoCodesAndRejectsNonIsoThreeLetterValues() {
        System.assertEquals(true, DxCurrencyFormat.isValidIsoCode('USD'));
        System.assertEquals(true, DxCurrencyFormat.isValidIsoCode(' inr '));
        System.assertEquals(true, DxCurrencyFormat.isValidIsoCode('HRK'));
        System.assertEquals(true, DxCurrencyFormat.isValidIsoCode('hrk'));
        System.assertEquals(true, DxCurrencyFormat.isValidIsoCode('XCG'));
        System.assertEquals(true, DxCurrencyFormat.isValidIsoCode('ZWG'));
        System.assertEquals(true, DxCurrencyFormat.isValidIsoCode('BGN'));
        System.assertEquals(true, DxCurrencyFormat.isValidIsoCode('ZWL'));

        System.assertEquals(false, DxCurrencyFormat.isValidIsoCode('TBD'));
        System.assertEquals(false, DxCurrencyFormat.isValidIsoCode('XTS'));
        System.assertEquals(false, DxCurrencyFormat.isValidIsoCode('XAU'));
        System.assertEquals(false, DxCurrencyFormat.isValidIsoCode('XXX'));
        System.assertEquals(false, DxCurrencyFormat.isValidIsoCode('USN'));
        System.assertEquals(false, DxCurrencyFormat.isValidIsoCode('12'));
        System.assertEquals(false, DxCurrencyFormat.isValidIsoCode(''));
        System.assertEquals(false, DxCurrencyFormat.isValidIsoCode(null));
    }

    @IsTest
    static void resolveEffectiveCurrencyRejectsTbdWithWarningAndAcceptsLowercaseInrAndWithdrawnHrk() {
        DxCurrencyFormat.multiCurrencyTestOverride = false;
        DxCurrencyFormat.testOrgDefaultCurrency = 'GBP';
        DxCurrencyFormat.clearWarnings();
        try {
            Account tbdAcc = new Account(Name = 'TBD Acc', AccountNumber = 'TBD');
            Account inrAcc = new Account(Name = 'INR Acc', AccountNumber = ' inr ');
            Account hrkAcc = new Account(Name = 'HRK Acc', AccountNumber = 'HRK');
            insert new List<Account>{ tbdAcc, inrAcc, hrkAcc };

            DxCurrencyFormat.CurrencySettings settings = DxCurrencyFormat.parseSettings(
                '{"field":"AccountNumber","fallback":"EUR","style":"symbol"}'
            );

            System.assertEquals('EUR', DxCurrencyFormat.resolveEffectiveCurrency(settings, tbdAcc, null, true));
            System.assertEquals(1, DxCurrencyFormat.getWarnings().size());
            System.assert(DxCurrencyFormat.getWarnings()[0].contains('TBD'), DxCurrencyFormat.getWarnings()[0]);

            DxCurrencyFormat.clearWarnings();
            System.assertEquals('INR', DxCurrencyFormat.resolveEffectiveCurrency(settings, inrAcc, null, true));
            System.assertEquals('HRK', DxCurrencyFormat.resolveEffectiveCurrency(settings, hrkAcc, null, true));
            System.assertEquals(0, DxCurrencyFormat.getWarnings().size());

            DxCurrencyFormat.CurrencySettings badFallbackSettings = DxCurrencyFormat.parseSettings(
                '{"field":"","fallback":"TBD","style":"symbol"}'
            );
            System.assertEquals('GBP', DxCurrencyFormat.resolveEffectiveCurrency(badFallbackSettings, tbdAcc, null, true));
            System.assertEquals(1, DxCurrencyFormat.getWarnings().size());
        } finally {
            DxCurrencyFormat.multiCurrencyTestOverride = null;
            DxCurrencyFormat.testOrgDefaultCurrency = null;
            DxCurrencyFormat.clearWarnings();
        }
    }
}
