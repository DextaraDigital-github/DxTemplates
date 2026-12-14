/**
 * @description Provides org-active currency ISO codes for the currency symbol picker
 *              without introducing a compile-time metadata dependency on CurrencyType.
 */
public with sharing class DxCurrencyController {
    /**
     * @description Represents a single active currency entry from CurrencyType.
     */
    public class ActiveCurrency {
        @AuraEnabled public String isoCode;
        @AuraEnabled public Boolean isCorporate;

        public ActiveCurrency(String isoCode, Boolean isCorporate) {
            this.isoCode = isoCode;
            this.isCorporate = isCorporate;
        }
    }

    /**
     * @description Response wrapper indicating multi-currency status and active currencies.
     */
    public class CurrencyContext {
        @AuraEnabled public Boolean isMultiCurrency;
        @AuraEnabled public List<ActiveCurrency> currencies;

        public CurrencyContext(Boolean isMultiCurrency, List<ActiveCurrency> currencies) {
            this.isMultiCurrency = isMultiCurrency;
            this.currencies = currencies;
        }
    }

    @TestVisible
    private static Boolean multiCurrencyOverride;

    @TestVisible
    private static List<ActiveCurrency> activeCurrenciesOverride;

    /**
     * @description Returns active currency ISO codes ordered with the corporate currency first
     *              when multi-currency is enabled; returns an empty list otherwise.
     * @return CurrencyContext containing multi-currency flag and active ISO codes
     */
    @AuraEnabled(cacheable=true)
    public static CurrencyContext getActiveCurrencies() {
        Boolean isMulti = multiCurrencyOverride != null
            ? multiCurrencyOverride
            : UserInfo.isMultiCurrencyOrganization();
        if (!isMulti) {
            return new CurrencyContext(false, new List<ActiveCurrency>());
        }
        if (activeCurrenciesOverride != null) {
            return new CurrencyContext(true, activeCurrenciesOverride);
        }
        String soql = 'SELECT IsoCode, IsCorporate FROM CurrencyType WHERE IsActive = true WITH USER_MODE ORDER BY IsCorporate DESC, IsoCode ASC';
        return new CurrencyContext(true, toActiveCurrencies(Database.query(soql)));
    }

    @TestVisible
    private static List<ActiveCurrency> toActiveCurrencies(List<SObject> rows) {
        List<ActiveCurrency> currencies = new List<ActiveCurrency>();
        if (rows == null) {
            return currencies;
        }
        for (SObject row : rows) {
            String isoCode = (String) row.get('IsoCode');
            Boolean isCorporate = (Boolean) row.get('IsCorporate');
            if (String.isNotBlank(isoCode)) {
                currencies.add(new ActiveCurrency(isoCode, isCorporate == true));
            }
        }
        return currencies;
    }
}
