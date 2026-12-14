/**
 * @description Shared currency formatting metadata helpers safe for both single- and multi-currency orgs.
 */
public with sharing class DxCurrencyFormat {

    private static final Map<String, String> SYMBOLS = new Map<String, String>{
        'USD' => '$',
        'EUR' => '€',
        'GBP' => '£',
        'INR' => '₹',
        'JPY' => '¥',
        'THB' => '฿',
        'TRY' => '₺',
        'RUB' => '₽',
        'KRW' => '₩',
        'VND' => '₫',
        'NGN' => '₦',
        'ILS' => '₪',
        'UAH' => '₴',
        'PHP' => '₱',
        'KZT' => '₸',
        'MNT' => '₮',
        'GEL' => '₾',
        'AZN' => '₼',
        'AMD' => '֏',
        'BDT' => '৳',
        'KHR' => '៛',
        'LAK' => '₭',
        'PYG' => '₲',
        'GHS' => '₵',
        'CRC' => '₡'
    };

    private static final Set<String> ZERO_DECIMAL_CURRENCIES = new Set<String>{
        'JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX', 'RWF', 'PYG',
        'XAF', 'XOF', 'XPF', 'KMF', 'GNF', 'DJF', 'BIF', 'VUV'
    };

    @TestVisible
    private static Map<String, Integer> orgDecimalPlaces;
    @TestVisible
    private static Boolean orgDecimalPlacesLoaded = false;
    private static Map<Schema.SObjectType, Boolean> hasCurrencyFieldCache = new Map<Schema.SObjectType, Boolean>();

    /**
     * @description Returns the currency prefix for an ISO 4217 code: unique symbol if mapped,
     *              otherwise the ISO code followed by a space, or empty string when blank.
     */
    public static String prefix(String isoCode) {
        if (String.isBlank(isoCode)) {
            return '';
        }
        String code = isoCode.trim().toUpperCase();
        return SYMBOLS.containsKey(code) ? SYMBOLS.get(code) : code + ' ';
    }

    /**
     * @description Returns 0 when the currency has no minor unit, otherwise fieldScale (default 2).
     */
    public static Integer decimals(String isoCode, Integer fieldScale) {
        Integer fallback = fieldScale == null ? 2 : fieldScale;
        if (String.isBlank(isoCode)) {
            return fallback;
        }
        String code = isoCode.trim().toUpperCase();
        Map<String, Integer> decimalPlaces = getOrgDecimalPlaces();
        if (decimalPlaces != null && decimalPlaces.containsKey(code)) {
            return decimalPlaces.get(code) == 0 ? 0 : fallback;
        }
        return ZERO_DECIMAL_CURRENCIES.contains(code) ? 0 : fallback;
    }

    /**
     * @description Returns the record's CurrencyIsoCode when multi-currency and populated,
     *              otherwise UserInfo.getDefaultCurrency().
     */
    public static String currencyOf(SObject record) {
        if (record != null && UserInfo.isMultiCurrencyOrganization() && hasCurrencyIsoCodeField(record.getSObjectType())) {
            if (record.isSet('CurrencyIsoCode')) {
                String iso = (String) record.get('CurrencyIsoCode');
                if (String.isNotBlank(iso)) {
                    return iso.trim().toUpperCase();
                }
            }
        }
        return UserInfo.getDefaultCurrency();
    }

    /**
     * @description Returns true when the list contains more than one distinct non-blank currency code.
     */
    public static Boolean isMixed(List<String> isoCodes) {
        return isoCodes != null && isMixed(new Set<String>(isoCodes));
    }

    /**
     * @description Returns true when the set contains more than one distinct non-blank currency code.
     */
    public static Boolean isMixed(Set<String> isoCodes) {
        if (isoCodes == null || isoCodes.isEmpty()) {
            return false;
        }
        String first;
        for (String code : isoCodes) {
            if (String.isBlank(code)) {
                continue;
            }
            String normalized = code.trim().toUpperCase();
            if (first == null) {
                first = normalized;
            } else if (first != normalized) {
                return true;
            }
        }
        return false;
    }

    private static Boolean hasCurrencyIsoCodeField(Schema.SObjectType sObjType) {
        if (sObjType == null) {
            return false;
        }
        if (!hasCurrencyFieldCache.containsKey(sObjType)) {
            Boolean hasField = sObjType.getDescribe().fields.getMap().containsKey('currencyisocode');
            hasCurrencyFieldCache.put(sObjType, hasField);
        }
        return hasCurrencyFieldCache.get(sObjType);
    }

    private static Map<String, Integer> getOrgDecimalPlaces() {
        if (orgDecimalPlacesLoaded) {
            return orgDecimalPlaces;
        }
        orgDecimalPlacesLoaded = true;
        if (!UserInfo.isMultiCurrencyOrganization()) {
            return null;
        }
        try {
            Map<String, Integer> loaded = new Map<String, Integer>();
            for (SObject row : Database.query('SELECT IsoCode, DecimalPlaces FROM CurrencyType')) {
                String iso = (String) row.get('IsoCode');
                Object dec = row.get('DecimalPlaces');
                if (String.isNotBlank(iso) && dec != null) {
                    loaded.put(iso.trim().toUpperCase(), Integer.valueOf(String.valueOf(dec)));
                }
            }
            orgDecimalPlaces = loaded;
        } catch (Exception ignored) {
            orgDecimalPlaces = null;
        }
        return orgDecimalPlaces;
    }
}
