/**
 * @description Shared currency formatting metadata helpers safe for both single- and multi-currency orgs.
 */
public with sharing class DxCurrencyFormat {

    // SIX List One (dated 2026-09-17) active codes excluding funds/metals/test codes, plus recently withdrawn codes.
    private static final Set<String> VALID_ISO_CODES = new Set<String>{
        'AED', 'AFN', 'ALL', 'AMD', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN',
        'BAM', 'BBD', 'BDT', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BRL', 'BSD', 'BTN', 'BWP', 'BYN', 'BZD',
        'CAD', 'CDF', 'CHF', 'CLP', 'CNY', 'COP', 'CRC', 'CUP', 'CVE', 'CZK',
        'DJF', 'DKK', 'DOP', 'DZD',
        'EGP', 'ERN', 'ETB', 'EUR',
        'FJD', 'FKP',
        'GBP', 'GEL', 'GHS', 'GIP', 'GMD', 'GNF', 'GTQ', 'GYD',
        'HKD', 'HNL', 'HTG', 'HUF',
        'IDR', 'ILS', 'INR', 'IQD', 'IRR', 'ISK',
        'JMD', 'JOD', 'JPY',
        'KES', 'KGS', 'KHR', 'KMF', 'KPW', 'KRW', 'KWD', 'KYD', 'KZT',
        'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'LYD',
        'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR', 'MVR', 'MWK', 'MXN', 'MYR', 'MZN',
        'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD',
        'OMR',
        'PAB', 'PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'PYG',
        'QAR',
        'RON', 'RSD', 'RUB', 'RWF',
        'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP', 'SLE', 'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL',
        'THB', 'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS',
        'UAH', 'UGX', 'USD', 'UYU', 'UZS',
        'VED', 'VES', 'VND', 'VUV',
        'WST',
        'XAF', 'XCD', 'XCG', 'XOF', 'XPF',
        'YER',
        'ZAR', 'ZMW', 'ZWG',
        // Withdrawn ISO 4217 codes that older records may still hold
        'ANG', 'BGN', 'BYR', 'CUC', 'HRK', 'MRO', 'SLL', 'STD', 'VEF', 'ZWL'
    };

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

    private static final Set<String> SYMBOL_DOLLAR_CODES = new Set<String>{
        'USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'MXN'
    };

    private static final Map<String, String> COUNTRY_PREFIXES = new Map<String, String>{
        'USD' => 'US$',
        'CAD' => 'C$',
        'AUD' => 'A$',
        'NZD' => 'NZ$',
        'SGD' => 'S$',
        'HKD' => 'HK$',
        'MXN' => 'MX$',
        'CNY' => 'CN¥',
        'JPY' => 'JP¥'
    };

    private static final Map<String, String> ISO_CURRENCY_NAMES = new Map<String, String>{
        'AED' => 'UAE Dirham',
        'AMD' => 'Armenian Dram',
        'ARS' => 'Argentine Peso',
        'AUD' => 'Australian Dollar',
        'AZN' => 'Azerbaijani Manat',
        'BDT' => 'Bangladeshi Taka',
        'BGN' => 'Bulgarian Lev',
        'BHD' => 'Bahraini Dinar',
        'BRL' => 'Brazilian Real',
        'CAD' => 'Canadian Dollar',
        'CHF' => 'Swiss Franc',
        'CLP' => 'Chilean Peso',
        'CNY' => 'Chinese Yuan',
        'COP' => 'Colombian Peso',
        'CRC' => 'Costa Rican Colon',
        'CZK' => 'Czech Koruna',
        'DKK' => 'Danish Krone',
        'DZD' => 'Algerian Dinar',
        'EGP' => 'Egyptian Pound',
        'EUR' => 'Euro',
        'GBP' => 'British Pound',
        'GEL' => 'Georgian Lari',
        'GHS' => 'Ghanaian Cedi',
        'HKD' => 'Hong Kong Dollar',
        'HUF' => 'Hungarian Forint',
        'IDR' => 'Indonesian Rupiah',
        'ILS' => 'Israeli New Shekel',
        'INR' => 'Indian Rupee',
        'IQD' => 'Iraqi Dinar',
        'ISK' => 'Icelandic Krona',
        'JOD' => 'Jordanian Dinar',
        'JPY' => 'Japanese Yen',
        'KES' => 'Kenyan Shilling',
        'KHR' => 'Cambodian Riel',
        'KRW' => 'South Korean Won',
        'KWD' => 'Kuwaiti Dinar',
        'KZT' => 'Kazakhstani Tenge',
        'LAK' => 'Lao Kip',
        'LKR' => 'Sri Lankan Rupee',
        'MAD' => 'Moroccan Dirham',
        'MNT' => 'Mongolian Tugrik',
        'MXN' => 'Mexican Peso',
        'MYR' => 'Malaysian Ringgit',
        'NGN' => 'Nigerian Naira',
        'NOK' => 'Norwegian Krone',
        'NPR' => 'Nepalese Rupee',
        'NZD' => 'New Zealand Dollar',
        'OMR' => 'Omani Rial',
        'PEN' => 'Peruvian Sol',
        'PHP' => 'Philippine Peso',
        'PKR' => 'Pakistani Rupee',
        'PLN' => 'Polish Zloty',
        'PYG' => 'Paraguayan Guarani',
        'QAR' => 'Qatari Riyal',
        'RON' => 'Romanian Leu',
        'RSD' => 'Serbian Dinar',
        'RUB' => 'Russian Ruble',
        'SAR' => 'Saudi Riyal',
        'SEK' => 'Swedish Krona',
        'SGD' => 'Singapore Dollar',
        'THB' => 'Thai Baht',
        'TND' => 'Tunisian Dinar',
        'TRY' => 'Turkish Lira',
        'TWD' => 'New Taiwan Dollar',
        'UAH' => 'Ukrainian Hryvnia',
        'USD' => 'US Dollar',
        'VND' => 'Vietnamese Dong',
        'XAF' => 'Central African CFA Franc',
        'XOF' => 'West African CFA Franc',
        'ZAR' => 'South African Rand'
    };

    @TestVisible
    private static Map<String, Integer> orgDecimalPlaces;
    @TestVisible
    private static Boolean orgDecimalPlacesLoaded = false;
    @TestVisible
    private static Boolean multiCurrencyTestOverride;
    @TestVisible
    private static Map<Id, String> testRecordCurrencies;
    @TestVisible
    private static String testOrgDefaultCurrency;
    private static Map<Schema.SObjectType, Boolean> hasCurrencyFieldCache = new Map<Schema.SObjectType, Boolean>();
    private static final List<String> warnings = new List<String>();

    /**
     * @description Parsed per-template currency settings stored on Document_Template__c.Currency_Settings__c.
     */
    public class CurrencySettings {
        public String field;
        public String fallback;
        public String style;
    }

    /**
     * @description Clears the transaction-level list of currency formatting warnings.
     */
    public static void clearWarnings() {
        warnings.clear();
    }

    /**
     * @description Records a unique non-blank currency warning for the current transaction.
     */
    public static void addWarning(String message) {
        if (String.isBlank(message) || warnings.contains(message)) {
            return;
        }
        warnings.add(message);
    }

    /**
     * @description Returns a copy of all currency warnings collected in this transaction.
     */
    public static List<String> getWarnings() {
        return new List<String>(warnings);
    }

    /**
     * @description Returns whether multi-currency org behavior is active (honoring test overrides).
     */
    public static Boolean isMultiCurrency() {
        return multiCurrencyTestOverride != null
            ? multiCurrencyTestOverride
            : UserInfo.isMultiCurrencyOrganization();
    }

    /**
     * @description Validates whether a value is a recognized ISO 4217 currency code (case-insensitive, trimmed).
     */
    public static Boolean isValidIsoCode(String code) {
        return String.isNotBlank(code) && VALID_ISO_CODES.contains(code.trim().toUpperCase());
    }

    /**
     * @description Normalizes a currency display style to 'symbol', 'code', or 'country'; returns null if unknown.
     */
    public static String normalizeStyle(String style) {
        if (String.isBlank(style)) {
            return 'symbol';
        }
        String normalized = style.trim().toLowerCase();
        return (normalized == 'symbol' || normalized == 'code' || normalized == 'country') ? normalized : null;
    }

    /**
     * @description Loads raw Currency_Settings__c JSON for a template or section id without FLS enforcement
     *              so document generation does not depend on user FLS on Currency_Settings__c.
     */
    public static String loadSettingsJson(Id sectionOrTemplateId) {
        if (sectionOrTemplateId == null) {
            return null;
        }
        Schema.SObjectType sObjType = sectionOrTemplateId.getSObjectType();
        if (sObjType == Document_Template_Section__c.SObjectType) {
            List<Document_Template_Section__c> rows = [
                SELECT Document_Template__r.Currency_Settings__c
                FROM Document_Template_Section__c
                WHERE Id = :sectionOrTemplateId
                LIMIT 1
            ];
            return (rows.isEmpty() || rows[0].Document_Template__r == null)
                ? null
                : rows[0].Document_Template__r.Currency_Settings__c;
        }
        if (sObjType == Document_Template__c.SObjectType) {
            List<Document_Template__c> rows = [
                SELECT Currency_Settings__c
                FROM Document_Template__c
                WHERE Id = :sectionOrTemplateId
                LIMIT 1
            ];
            return rows.isEmpty() ? null : rows[0].Currency_Settings__c;
        }
        return null;
    }

    /**
     * @description Parses Document_Template__c.Currency_Settings__c JSON; returns null when blank or invalid.
     */
    public static CurrencySettings parseSettings(String rawJson) {
        if (String.isBlank(rawJson)) {
            return null;
        }
        try {
            Object parsedObj = JSON.deserializeUntyped(rawJson);
            if (!(parsedObj instanceof Map<String, Object>)) {
                return null;
            }
            Map<String, Object> raw = (Map<String, Object>) parsedObj;
            CurrencySettings settings = new CurrencySettings();
            settings.field = raw.get('field') == null ? '' : String.valueOf(raw.get('field')).trim();
            settings.fallback = raw.get('fallback') == null ? '' : String.valueOf(raw.get('fallback')).trim().toUpperCase();
            String parsedStyle = normalizeStyle(raw.get('style') == null ? null : String.valueOf(raw.get('style')));
            settings.style = parsedStyle == null ? 'symbol' : parsedStyle;
            return settings;
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * @description Returns a map of standard ISO 4217 currency codes to display names.
     */
    public static Map<String, String> getKnownCurrencyNames() {
        return new Map<String, String>(ISO_CURRENCY_NAMES);
    }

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
     * @description Returns the currency prefix formatted according to template style ('symbol', 'code', or 'country').
     */
    public static String prefixForStyle(String isoCode, String style) {
        if (String.isBlank(isoCode)) {
            return '';
        }
        String code = isoCode.trim().toUpperCase();
        String effectiveStyle = normalizeStyle(style);
        if (effectiveStyle == null) {
            effectiveStyle = 'symbol';
        }
        if (effectiveStyle == 'code') {
            return code + ' ';
        }
        if (effectiveStyle == 'country' && COUNTRY_PREFIXES.containsKey(code)) {
            return COUNTRY_PREFIXES.get(code);
        }
        if (SYMBOL_DOLLAR_CODES.contains(code)) {
            return '$';
        }
        if (code == 'CNY') {
            return '¥';
        }
        return prefix(code);
    }

    /**
     * @description Returns the currency label matching a template style without trailing whitespace
     *              ('symbol' -> '$', 'country' -> 'C$', 'code' -> 'CAD'; when style is blank,
     *              uses DxCurrencyFormat.prefix trimmed).
     */
    public static String symbolForStyle(String isoCode, String style) {
        if (String.isBlank(isoCode)) {
            return '';
        }
        String raw = String.isNotBlank(style) ? prefixForStyle(isoCode, style) : prefix(isoCode);
        return raw == null ? '' : raw.trim();
    }

    /**
     * @description Resolves the effective ISO currency code for an amount based on org mode and template settings.
     */
    public static String resolveEffectiveCurrency(
        CurrencySettings settings,
        SObject docRecord,
        SObject valueHolder,
        Boolean recordWarnings
    ) {
        if (isMultiCurrency()) {
            SObject holder = valueHolder != null ? valueHolder : docRecord;
            return currencyOf(holder);
        }
        if (settings == null) {
            return defaultCurrency();
        }
        if (String.isNotBlank(settings.field) && docRecord != null) {
            String rawVal = readFieldPathValue(docRecord, settings.field);
            if (String.isNotBlank(rawVal)) {
                String trimmed = rawVal.trim();
                if (isValidIsoCode(trimmed)) {
                    return trimmed.toUpperCase();
                }
                if (recordWarnings == true) {
                    addWarning('Invalid currency code "' + trimmed + '" in field ' + settings.field + '; using fallback.');
                }
            }
        }
        if (String.isNotBlank(settings.fallback)) {
            String trimmedFallback = settings.fallback.trim();
            if (isValidIsoCode(trimmedFallback)) {
                return trimmedFallback.toUpperCase();
            }
            if (recordWarnings == true) {
                addWarning('Invalid fallback currency code "' + trimmedFallback + '"; using org default currency.');
            }
        }
        return defaultCurrency();
    }

    /**
     * @description Reads a leaf field value across dot-separated parent relationships on an SObject.
     */
    public static String readFieldPathValue(SObject record, String fieldPath) {
        if (record == null || String.isBlank(fieldPath)) {
            return null;
        }
        List<String> parts = fieldPath.trim().split('\\.');
        SObject cursor = record;
        for (Integer i = 0; i < parts.size() - 1; i++) {
            String rel = parts[i];
            if (String.isBlank(rel) || cursor == null) {
                return null;
            }
            try {
                cursor = cursor.getSObject(rel);
            } catch (Exception e) {
                return null;
            }
        }
        if (cursor == null) {
            return null;
        }
        String leaf = parts[parts.size() - 1];
        try {
            Object val = cursor.get(leaf);
            return val == null ? null : String.valueOf(val);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * @description Formats a currency amount with the supplied prefix and decimal scale, placing '-' before the prefix.
     */
    public static String formatAmount(Decimal amount, String prefixStr, Integer scale) {
        if (amount == null) {
            return '';
        }
        Integer effectiveScale = (scale == null || scale < 0) ? 2 : scale;
        Decimal rounded = amount.setScale(effectiveScale, System.RoundingMode.HALF_UP);
        Boolean isNegative = rounded < 0;
        String formatted = MergeValueFormatter.formatDecimal(rounded.abs(), effectiveScale);
        String pfx = prefixStr == null ? '' : prefixStr;
        return (isNegative ? '-' : '') + pfx + formatted;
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
        if (isMultiCurrency() && testRecordCurrencies != null && record != null && record.Id != null && testRecordCurrencies.containsKey(record.Id)) {
            String overrideIso = testRecordCurrencies.get(record.Id);
            if (String.isNotBlank(overrideIso)) {
                return overrideIso.trim().toUpperCase();
            }
        }
        if (record != null && UserInfo.isMultiCurrencyOrganization() && hasCurrencyIsoCodeField(record.getSObjectType())) {
            if (record.isSet('CurrencyIsoCode')) {
                String iso = (String) record.get('CurrencyIsoCode');
                if (String.isNotBlank(iso)) {
                    return iso.trim().toUpperCase();
                }
            }
        }
        return defaultCurrency();
    }

    /**
     * @description Returns the org's default currency ISO code (honoring test overrides).
     */
    public static String defaultCurrency() {
        return String.isNotBlank(testOrgDefaultCurrency)
            ? testOrgDefaultCurrency.trim().toUpperCase()
            : UserInfo.getDefaultCurrency();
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
